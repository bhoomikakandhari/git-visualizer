import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
const FULL_SHA = /^[a-f0-9]{40}$/i;

/** Bare clone: history only, no working files. */
export async function cloneBare(url, dir) {
  // No --filter=blob:none: `git log --numstat` needs file contents to count lines.
  await run('git', ['clone', '--bare', '--single-branch', '--quiet', url, dir], {
    timeout: 10 * 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
}

/** Yield a field at a time without storing git's complete history in memory. */
async function* fields(stream) {
  stream.setEncoding('utf8');
  let pending = '';
  for await (const chunk of stream) {
    const parts = (pending + chunk).split('\0');
    pending = parts.pop();
    yield* parts;
  }
  if (pending) throw new Error('Incomplete record in git log');
}

/**
 * Returns oldest-to-newest frames {sha, t, a, f}, where f indexes exact paths.
 * In the worker, headSha pins the analysis to the request snapshot, not a later
 * branch tip that might have appeared between metadata lookup and cloning.
 */
export async function parseLog(dir, { maxCommits = 30000, headSha, onProgress } = {}) {
  if (headSha !== undefined && (typeof headSha !== 'string' ||
      headSha.length !== 40 || !FULL_SHA.test(headSha))) {
    throw new Error('Expected a full GitHub commit SHA for replay');
  }
  const args = [
    '--git-dir', dir, 'log', '--no-merges', '--no-renames', '--numstat', '-z',
    `--max-count=${maxCommits}`, '--format=%x00%H%x00%an%x00%ae%x00%at',
    headSha?.toLowerCase() ?? 'HEAD', '--',
  ];
  const child = spawn('git', args, { stdio: ['ignore', 'pipe', 'inherit'] });
  const exited = new Promise((resolve) => {
    child.once('error', (error) => resolve({ error }));
    child.once('close', (code, signal) => resolve({ code, signal }));
  });

  const authorIdx = new Map();
  const fileIdx = new Map();
  const authors = [];
  const files = [];
  const commits = [];
  let cur = null;
  let header = null;

  const indexOf = (map, arr, key, label) => {
    let i = map.get(key);
    if (i === undefined) {
      i = arr.length;
      map.set(key, i);
      arr.push(label ?? key);
    }
    return i;
  };

  try {
    for await (const field of fields(child.stdout)) {
      if (header !== null) {
        header.push(field);
        if (header.length === 4) {
          const [sha, name, email, at] = header;
          const time = Number(at);
          if (sha.length !== 40 || !FULL_SHA.test(sha) ||
              !/^-?\d+$/.test(at) || !Number.isSafeInteger(time)) {
            throw new Error('Invalid commit provenance in git log');
          }
          cur = { sha: sha.toLowerCase(), t: time, a: indexOf(authorIdx, authors, email.toLowerCase(), name), f: [] };
          commits.push(cur);
          header = null;
          if (commits.length % 500 === 0) onProgress?.(commits.length);
        }
        continue;
      }
      if (field === '') {
        header = [];
        continue;
      }
      // Git separates the first numstat from the header with LF, even with -z.
      const match = /^(?:\n)?(\d+|-)\t(\d+|-)\t([\s\S]+)$/.exec(field);
      if (!cur || !match) throw new Error('Invalid file record in git log');
      const [, added, deleted, path] = match;
      if (added === '-' || deleted === '-') continue; // existing text-only timeline
      const add = Number(added);
      const del = Number(deleted);
      if (!Number.isSafeInteger(add) || !Number.isSafeInteger(del)) {
        throw new Error('Invalid change counts in git log');
      }
      cur.f.push([indexOf(fileIdx, files, path), add, del]);
    }
    const status = await exited;
    if (status.error) throw status.error;
    if (status.code !== 0) {
      throw new Error(`git log failed (${status.signal || status.code})`);
    }
    if (header !== null) throw new Error('Incomplete commit provenance in git log');
  } catch (error) {
    child.kill();
    await exited;
    throw error;
  }
  return { authors, files, commits: commits.reverse() };
}
