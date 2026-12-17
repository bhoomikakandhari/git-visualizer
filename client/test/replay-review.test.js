import test from 'node:test';
import assert from 'node:assert/strict';
import { buildChangeIndex, findChangeNeighbors, getFileActivity, getReviewHotspots, isGeneratedPath } from '../src/replay-review.js';
const data = {
  authors: ['Ari', 'Sam'],
  commits: [
    { t: 100, a: 0, f: [[0, 2, 1], [0, 1, 0], [1, 8, 0]] },
    { t: 200, a: 0, f: [[1, 3, 1]] },
    { t: 300, a: 1, f: [[0, 0, 4]] },
  ],
};
const files = [
  { path: 'src/Search.jsx', hot: false, churn: 7, commits: 2 },
  { path: 'client/package-lock.json', hot: true, churn: 10, commits: 2 },
  { path: 'src/Graph.jsx', hot: true, churn: 6, commits: 1 },
  { path: 'notes.md', hot: false, churn: 0, commits: 0 },
];
test('indexes changes once per commit and skips unrelated frames', () => {
  const index = buildChangeIndex(data.commits, 3);
  assert.deepEqual(index, [[0, 2], [0, 1], []]);
  assert.deepEqual(findChangeNeighbors(index[0], 0), {previous:null,next:2,first:0,last:2,total:2});
  assert.deepEqual(findChangeNeighbors(index[0], 1), {previous:0,next:2,first:0,last:2,total:2});
  assert.deepEqual(findChangeNeighbors(index[0], 2), {previous:0,next:null,first:0,last:2,total:2});
  assert.deepEqual(findChangeNeighbors([], 0), {previous:null,next:null,first:null,last:null,total:0});
});
test('shows only changes at and before the replay frame with author and counts', () => {
  const [indices] = buildChangeIndex(data.commits, 2);
  const earlier = {index:0,t:100,author:'Ari',added:3,deleted:1};
  const latest = {index:2,t:300,author:'Sam',added:0,deleted:4};
  assert.deepEqual(getFileActivity(data, 0, indices, -1), []);
  assert.deepEqual(getFileActivity(data, 0, indices, 1), [earlier]);
  assert.deepEqual(getFileActivity(data, 0, indices, 2), [latest,earlier]);
  assert.deepEqual(getFileActivity(data, 0, indices, 2, 1), [latest]);
  assert.deepEqual(getFileActivity(data, 0, indices, 2, 1, 1), [earlier]);
  assert.deepEqual(getFileActivity(data, 0, indices, 2, 1, 2), []);
});
test('keeps original hotspots, then recomputes source rankings when noise is excluded', () => {
  assert.deepEqual(getReviewHotspots(files).map(f => f.i), [1, 2]);
  assert.deepEqual(getReviewHotspots(files, {excludeGenerated:true}).map(f => f.i), [0, 2]);
  assert.deepEqual(getReviewHotspots(files, {excludeGenerated:true, limit:1}).map(f => f.i), [0]);
});
test('search finds non-hotspot files, supports case-insensitive paths, and respects the filter', () => {
  assert.deepEqual(getReviewHotspots(files, {query:' SRC/sear '}).map(f => f.i), [0]);
  assert.deepEqual(getReviewHotspots(files, {query:'notes'}).map(f => f.i), [3]);
  assert.deepEqual(getReviewHotspots(files, {query:'package-lock',excludeGenerated:true}), []);
  assert.equal(isGeneratedPath('web/dist/site.js'), true);
  assert.equal(isGeneratedPath('web/distribution/site.js'), false);
});
