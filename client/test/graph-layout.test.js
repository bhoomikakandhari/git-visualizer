import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLayout, mapFit } from '../src/graph-layout.js';

const dataset = (paths) => ({ files: paths.map((path) => ({ path, commits: 1 })) });

test('repository is at the centered top and nested files connect to their parent', () => {
  const { nodes, links, byFile } = buildLayout(dataset(['README.md', 'src/demo.py', 'src/lib/util.py']), [0, 3, 5]);
  const root = nodes[0];
  assert.deepEqual([root.x, root.y, root.depth], [0, 0, 0]);
  assert.ok(links.every(([parent, child]) => child.y > parent.y));
  const demo = byFile.get(1);
  assert.equal(demo.name, 'demo.py');
  assert.equal(demo.first, 3);
  assert.ok(links.some(([parent, child]) => parent.name === 'src' && child === demo));
});

test('an exact history target can be mapped even outside the overview cap', () => {
  const paths = Array.from({ length: 1502 }, (_, i) => 'src/f' + i + '.js');
  const first = paths.map(() => 0);
  assert.equal(buildLayout(dataset(paths), first).byFile.has(1501), false);
  assert.equal(buildLayout(dataset(paths), first, 1501).byFile.get(1501).name, 'f1501.js');
});

test('Fit keeps all bounds in view; initial camera favors legibility on large trees', () => {
  const bounds = [-4000, 3000, 0, 540];
  const fit = mapFit(bounds, 800, 460, true);
  assert.ok(fit.scale * 4000 < 400);
  assert.ok(fit.scale * 540 < 460 - 42);
  assert.ok(mapFit(bounds, 800, 460).scale > fit.scale);
});
