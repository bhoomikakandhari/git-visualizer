import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { analyze } from '../src/worker/analyze.js';
import { parseLog } from '../src/worker/parse.js';

test('parsed replay frames keep their own full commit IDs, oldest first', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'git-visualizer-fixture-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Demo Author');
  git('config', 'user.email', 'demo@example.invalid');
  git('config', 'commit.gpgSign', 'false');
  const ids = [];
  for (const content of ['first\n', 'first\nsecond\n']) {
    await writeFile(join(dir, 'demo.txt'), content);
    git('add', 'demo.txt');
    git('commit', '-qm', 'Edit demo');
    ids.push(git('rev-parse', 'HEAD'));
  }
  const parsed = await parseLog(join(dir, '.git'));
  const replay = analyze(parsed);
  assert.deepEqual(replay.commits.map(({ sha, a, f }) => ({ sha, a, f })), [
    { sha: ids[0], a: 0, f: [[0, 1, 0]] },
    { sha: ids[1], a: 0, f: [[0, 1, 0]] },
  ]);
  assert.deepEqual(replay.authors, ['Demo Author']);
  assert.equal(replay.files[0].path, 'demo.txt');
});
