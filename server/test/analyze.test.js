import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, coChange, labelPropagation } from '../src/worker/analyze.js';

// Fake history: a.js + b.js always change together, c.js + d.js always change together.
const commits = [];
for (let i = 0; i < 5; i++) commits.push({ t: 1000 + i, a: 0, f: [[0, 10, 2], [1, 5, 5]] });
for (let i = 0; i < 4; i++) commits.push({ t: 2000 + i, a: 1, f: [[2, 3, 1], [3, 4, 0]] });
commits.push({ t: 3000, a: 0, f: [[0, 1, 1]] });
const files = ['a.js', 'b.js', 'c.js', 'd.js'];

test('finds two co-change pairs', () => {
  const edges = coChange({ commits, nFiles: 4 });
  assert.equal(edges.length, 2);
  assert.ok(edges.every((e) => e[2] > 0.5));
});

test('groups them into two clusters', () => {
  const groups = labelPropagation(4, coChange({ commits, nFiles: 4 }));
  assert.equal(groups.length, 2);
});

test('flags the most-changed file as the hotspot', () => {
  const out = analyze({ authors: ['x', 'y'], files, commits });
  assert.deepEqual(out.files.filter((f) => f.hot).map((f) => f.path), ['a.js']);
});