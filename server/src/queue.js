import { Queue, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
import { config } from './config.js';

// BullMQ requires maxRetriesPerRequest: null. A rediss:// URL turns on TLS automatically.
export const makeConnection = () => new IORedis(config.redisUrl, { maxRetriesPerRequest: null });

export const QUEUE = 'repo-process';

export const queue = new Queue(QUEUE, {
  connection: makeConnection(),
  defaultJobOptions: {
    attempts: 1,
    removeOnComplete: { age: 3600 },
    removeOnFail: { age: 3600 },
  },
});

// Same repo at the same commit always gets the same job id, so duplicates are shared.
export const jobIdFor = (key, sha) => `${key.replace('/', '__')}__${sha.slice(0, 12)}`;

export const newQueueEvents = () => new QueueEvents(QUEUE, { connection: makeConnection() });