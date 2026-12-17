import { spawn, execFile } from 'node:child_process';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';
const run = promisify(execFile);

/** Bare clone: history only, no working files. */
export async function cloneBare(url, dir) {
  // No --filter=blob:none: `git log --numstat` needs file contents to count lines.
  await run('git', ['clone', '--bare', '--single-branch', '--quiet', url, dir], {
    timeout: 10 * 60_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
}

/**
 * Reads `git log --numstat` and returns:
 *  authors: [name]
 *  files:   [path]
 *  commits: [{ sha: fullCommitId, t: unixTime, a: authorIndex, f: [[fileIndex, added, deleted], ...] }]
 * Commits are sorted oldest to newest.
 */
export async function parseLog(dir, { maxCommits = 30000, onProgress } = {}) {
  const args = [
    '--git-dir', dir, 'log', '--no-merges', '--no-renames', '--numstat',
    `--max-count=${maxCommits}`, '--format=%x01%H%x1f%an%x1f%ae%x1f%at',
  ];
  const child = spawn('git', args, { stdio: ['ignore', 'pipe', 'inherit'] });
  const rl = createInterface({ input: child.stdout, crlfDelay: Infinity });

  const authorIdx = new Map();
  const fileIdx = new Map();
  const authors = [];
  const files = [];
  const commits = [];
  let cur = null;

  const indexOf = (map, arr, key, label) => {
    let i = map.get(key);
    if (i === undefined) {
      i = arr.length;
      map.set(key, i);
      arr.push(label ?? key);
    }
    return i;
  };

  for await (const line of rl) {
    if (line.charCodeAt(0) === 1) {
      // commit header line
      const [sha, name, email, at] = line.slice(1).split('\x1f');
      cur = { sha, t: Number(at), a: indexOf(authorIdx, authors, email.toLowerCase(), name), f: [] };
      commits.push(cur);
      if (commits.length % 500 === 0) onProgress?.(commits.length);
    } else if (line && cur) {
      // file line: added <tab> deleted <tab> path
      const [add, del, ...rest] = line.split('\t');
      if (add === '-') continue; // binary file
      cur.f.push([indexOf(fileIdx, files, rest.join('\t')), Number(add), Number(del)]);
    }
  }
  await new Promise((resolve) => child.on('close', resolve));
  commits.reverse(); // git prints newest first
  return { authors, files, commits };
}