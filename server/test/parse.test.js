import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { analyze } from '../src/worker/analyze.js';
import { cloneBare, parseLog } from '../src/worker/parse.js';

async function repository(t) {
  const dir = await mkdtemp(join(tmpdir(), 'git-visualizer-fixture-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Demo Author');
  git('config', 'user.email', 'demo@example.invalid');
  git('config', 'commit.gpgSign', 'false');
  return { dir, git, gitDir: join(dir, '.git') };
}

test('parsed replay keeps full commit IDs, exact file paths, empty commits, and timeline ordering', async (t) => {
  const { dir, git, gitDir } = await repository(t);
  const name = process.platform === 'win32' ? 'résumé #1.txt' : 'résumé #1\tline\n.txt';
  await writeFile(join(dir, name), 'first\n');
  git('add', '--', name);
  git('commit', '-qm', 'Create one text file');
  const first = git('rev-parse', 'HEAD');
  git('commit', '--allow-empty', '-qm', 'Empty frame');
  const empty = git('rev-parse', 'HEAD');
  await writeFile(join(dir, name), 'first\nsecond\n');
  git('add', '--', name);
  git('commit', '-qm', 'Edit one text file');
  const last = git('rev-parse', 'HEAD');

  const replay = analyze(await parseLog(gitDir));
  assert.deepEqual(replay.commits.map(({ sha, a, f }) => ({ sha, a, f })), [
    { sha: first, a: 0, f: [[0, 1, 0]] },
    { sha: empty, a: 0, f: [] },
    { sha: last, a: 0, f: [[0, 1, 0]] },
  ]);
  assert.deepEqual(replay.authors, ['Demo Author']);
  assert.equal(replay.files[0].path, name);
});

test('worker parser pins analysis to metadata SHA even if clone has moved ahead', async (t) => {
  const { dir, git } = await repository(t);
  await writeFile(join(dir, 'story.txt'), 'first\n');
  git('add', 'story.txt');
  git('commit', '-qm', 'Original head');
  const headSha = git('rev-parse', 'HEAD');
  await writeFile(join(dir, 'future.txt'), 'new on branch\n');
  git('add', 'future.txt');
  git('commit', '-qm', 'A newer commit after API lookup');
  const clone = await mkdtemp(join(tmpdir(), 'git-visualizer-bare-'));
  t.after(() => rm(clone, { recursive: true, force: true }));
  await cloneBare(dir, clone);
  const replay = await parseLog(clone, { headSha });
  assert.deepEqual(replay.commits.map((c) => c.sha), [headSha]);
  assert.deepEqual(replay.files, ['story.txt']);
  await assert.rejects(parseLog(clone, { headSha: 'HEAD' }), /full GitHub commit SHA/);
  await assert.rejects(parseLog(clone, { headSha: '1'.repeat(40) }), /git log failed/);
});
