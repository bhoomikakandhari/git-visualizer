import mongoose from 'mongoose';
import { config } from './config.js';
import { parseRepoUrl, fetchRepoMeta } from './github.js';
import { queue, jobIdFor, newQueueEvents } from './queue.js';
import { loadProcessed } from './models/Repo.js';

const meta = await fetchRepoMeta(parseRepoUrl(process.argv[2] || 'sindresorhus/is-plain-obj'));
const jobId = jobIdFor(meta.key, meta.headSha);
await queue.add('process', { meta }, { jobId });
console.log('queued', jobId);

const events = newQueueEvents();
events.on('progress', ({ jobId: id, data }) => id === jobId && console.log(`  ${data.pct}%  ${data.stage}`));

await events.waitUntilReady();
const job = await queue.getJob(jobId);
await job.waitUntilFinished(events);

await mongoose.connect(config.mongoUrl);
const saved = await loadProcessed(meta.key);
console.log(`saved in Mongo: ${saved.commits.length} commits, ${saved.files.length} files`);

await mongoose.disconnect();
await events.close();
await queue.close();
process.exit(0);