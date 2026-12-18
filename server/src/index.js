import { rateLimit } from 'express-rate-limit';

import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { config } from './config.js';
import { parseRepoUrl, fetchRepoMeta } from './github.js';
import { queue, jobIdFor, newQueueEvents } from './queue.js';
import { Repo, loadProcessed } from './models/Repo.js';

await mongoose.connect(config.mongoUrl);

const app = express();
const allowedOrigins = config.clientOrigin
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin?.replace(/\/+$/, '');
      callback(null, !normalizedOrigin || allowedOrigins.includes('*') || allowedOrigins.includes(normalizedOrigin));
    },
  })
);
app.use(express.json());
app.set('trust proxy', 1);
app.use(
  '/api/repos',
  rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.method !== 'POST',
    message: { error: 'Too many requests. Try again in an hour.' },
  })
);

app.get('/api/health', (_req, res) => res.json({ ok: true }));

app.post('/api/repos', async (req, res, next) => {
  try {
    const meta = await fetchRepoMeta(parseRepoUrl(req.body.url));

    const cached = await Repo.exists({ key: meta.key, headSha: meta.headSha, status: 'ready' });
    if (cached) return res.json({ ready: true, key: meta.key });

    // Same repo + same commit shares one job, even if many people ask at once.
    const jobId = jobIdFor(meta.key, meta.headSha);
    if (!(await queue.getJob(jobId))) await queue.add('process', { meta }, { jobId });
    res.status(202).json({ ready: false, key: meta.key, jobId });
  } catch (e) {
    next(e);
  }
});

// Server-Sent Events: stream progress for one job.
const events = newQueueEvents();

app.get('/api/jobs/:jobId/events', async (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  const send = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  const { jobId } = req.params;

  // The job may already be finished by the time the browser connects.
  const job = await queue.getJob(jobId);
  if (!job) {
    send('done', {});
    return res.end();
  }
  const state = await job.getState();
  if (state === 'completed') {
    send('done', job.returnvalue);
    return res.end();
  }
  if (state === 'failed') {
    send('error', { message: job.failedReason });
    return res.end();
  }
  if (job.progress?.stage) send('progress', job.progress);

  const handlers = {
    progress: ({ jobId: id, data }) => id === jobId && send('progress', data),
    completed: ({ jobId: id, returnvalue }) => {
      if (id === jobId) {
        send('done', returnvalue);
        res.end();
      }
    },
    failed: ({ jobId: id, failedReason }) => {
      if (id === jobId) {
        send('error', { message: failedReason });
        res.end();
      }
    },
  };
  Object.entries(handlers).forEach(([name, fn]) => events.on(name, fn));

  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    clearInterval(ping);
    Object.entries(handlers).forEach(([name, fn]) => events.off(name, fn));
  });
});

// Processed data for the visualizer.
app.get('/api/repos/:owner/:name', async (req, res, next) => {
  try {
    const key = `${req.params.owner}/${req.params.name}`.toLowerCase();
    const data = await loadProcessed(key);
    if (!data) return res.status(404).json({ error: 'Not processed yet. Submit the repo URL first.' });
    res.set('Cache-Control', 'public, max-age=300').json(data);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, next) => {
  void next;
  console.error(err.message);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

if (process.env.RUN_WORKER === 'true') await import('./worker/index.js');