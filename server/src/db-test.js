import mongoose from 'mongoose';
import { config } from './config.js';
import { saveProcessed, loadProcessed, Repo, CommitChunk } from './models/Repo.js';

console.log('db-test started, Mongo URL set:', Boolean(process.env.MONGO_URL));

await mongoose.connect(config.mongoUrl, { serverSelectionTimeoutMS: 8000 });
console.log('connected to Mongo');

const meta = { key: 'test/demo', headSha: 'abc123', owner: 'test', name: 'demo' };
const commits = Array.from({ length: 4500 }, (_, i) => ({ t: 1000 + i, a: 0, f: [[0, 1, 0]] }));
await saveProcessed(meta, {
  authors: ['Ann'],
  files: [{ path: 'a.js', commits: 4500, lines: 4500, churn: 1, hot: true, cluster: -1, co: [] }],
  clusters: [],
  commits,
});

const back = await loadProcessed('test/demo');
console.log('saved 4500 commits, loaded', back.commits.length, '(should be 4500)');

const doc = await Repo.findOne({ key: 'test/demo' });
console.log('chunks used:', await CommitChunk.countDocuments({ repoId: doc._id }), '(should be 3)');

await CommitChunk.deleteMany({ repoId: doc._id });
await Repo.deleteOne({ _id: doc._id });
console.log('test data removed');
await mongoose.disconnect();