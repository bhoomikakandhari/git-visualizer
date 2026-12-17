import mongoose from 'mongoose';
import { Worker } from 'bullmq';
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from '../config.js';
import { QUEUE, makeConnection } from '../queue.js';
import { cloneBare, parseLog } from './parse.js';
import { analyze } from './analyze.js';
import { saveProcessed, Repo } from '../models/Repo.js';

await mongoose.connect(config.mongoUrl);

const worker = new Worker(
  QUEUE,
  async (job) => {
    const { meta } = job.data;
    const dir = join(tmpdir(), `gv-${job.id}`);
    const step = (stage, pct) => job.updateProgress({ stage, pct });

    try {
      step('Cloning repository', 5);
      await cloneBare(meta.cloneUrl, dir);

      step('Reading commit history', 30);
      const parsed = await parseLog(dir, {
        maxCommits: config.maxCommits,
        headSha: meta.headSha ?? '',
        onProgress: (n) =>
          step(`Read ${n.toLocaleString()} commits`, Math.min(30 + (n / config.maxCommits) * 40, 70)),
      });

      step('Finding hotspots and co-change clusters', 75);
      const data = analyze(parsed);

      step('Saving', 90);
      await saveProcessed(meta, data);

      step('Done', 100);
      return { key: meta.key };
    } catch (err) {
      await Repo.updateOne(
        { key: meta.key, headSha: meta.headSha },
        { status: 'failed', error: err.message }
      );
      throw err;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
  { connection: makeConnection(), concurrency: 2 }
);

worker.on('completed', (job) => console.log('completed', job.id));
worker.on('failed', (job, err) => console.log('failed', job?.id, err.message));
console.log('worker ready, waiting for jobs');