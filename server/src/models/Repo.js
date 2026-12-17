import mongoose from 'mongoose';

const { Schema } = mongoose;

// One document per repo@sha: metadata plus the small arrays.
const RepoSchema = new Schema(
  {
    key: { type: String, index: true }, // "owner/name", lowercase
    headSha: String,
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
    meta: Schema.Types.Mixed, // stars, description, branch...
    authors: [String],
    files: [Schema.Types.Mixed], // { path, commits, lines, churn, hot, cluster, co }
    clusters: [[Number]],
    commitCount: Number,
    error: String,
  },
  { timestamps: true }
);
RepoSchema.index({ key: 1, headSha: 1 }, { unique: true });

// Commits are stored in chunks of 2,000 so no document gets too big.
const ChunkSchema = new Schema({
  repoId: { type: Schema.Types.ObjectId, index: true },
  seq: Number,
  commits: [Schema.Types.Mixed], // { sha, t, a, f: [[fileIdx, add, del]] }
});

export const Repo = mongoose.model('Repo', RepoSchema);
export const CommitChunk = mongoose.model('CommitChunk', ChunkSchema);

const CHUNK = 2000;

/** Saves a processed repo. Keeps only the latest snapshot per repo. */
export async function saveProcessed(meta, data) {
  const doc = await Repo.findOneAndUpdate(
    { key: meta.key, headSha: meta.headSha },
    { status: 'processing', meta, error: null },
    { upsert: true, new: true }
  );

  await CommitChunk.deleteMany({ repoId: doc._id });
  for (let i = 0; i < data.commits.length; i += CHUNK) {
    await CommitChunk.create({
      repoId: doc._id,
      seq: i / CHUNK,
      commits: data.commits.slice(i, i + CHUNK),
    });
  }

  Object.assign(doc, {
    authors: data.authors,
    files: data.files,
    clusters: data.clusters,
    commitCount: data.commits.length,
    status: 'ready',
  });
  await doc.save();

  // remove older snapshots of the same repo
  const old = await Repo.find({ key: meta.key, _id: { $ne: doc._id } }, '_id');
  if (old.length) {
    const ids = old.map((o) => o._id);
    await CommitChunk.deleteMany({ repoId: { $in: ids } });
    await Repo.deleteMany({ _id: { $in: ids } });
  }
  return doc;
}

/** Loads a ready repo with all its commits stitched back together. */
export async function loadProcessed(key) {
  const repo = await Repo.findOne({ key, status: 'ready' }).sort({ updatedAt: -1 }).lean();
  if (!repo) return null;
  const chunks = await CommitChunk.find({ repoId: repo._id }).sort({ seq: 1 }).lean();
  return {
    meta: repo.meta,
    authors: repo.authors,
    files: repo.files,
    clusters: repo.clusters,
    commits: chunks.flatMap((c) => c.commits),
  };
}