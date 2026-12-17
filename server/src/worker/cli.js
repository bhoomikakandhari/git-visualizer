// Usage: npm run parse -- <git url or local path>
import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cloneBare, parseLog } from './parse.js';
import { analyze } from './analyze.js';

const url = process.argv[2];
if (!url) {
  console.error('Usage: npm run parse -- https://github.com/owner/repo');
  process.exit(1);
}

const dir = join(tmpdir(), `gv-cli-${Date.now()}`);
try {
  console.time('clone');
  await cloneBare(url, dir);
  console.timeEnd('clone');

  console.time('parse');
  const { authors, files, commits } = await parseLog(dir, {
    onProgress: (n) => process.stdout.write(`\r${n} commits read`),
  });
  console.timeEnd('parse');

  console.log(`\n${commits.length} commits, ${files.length} files, ${authors.length} authors`);
  const first = commits[0];
  const last = commits[commits.length - 1];
  console.log('first commit:', new Date(first.t * 1000).toDateString(), 'by', authors[first.a]);
  console.log('last commit: ', new Date(last.t * 1000).toDateString(), 'by', authors[last.a]);

  const counts = new Array(files.length).fill(0);
  for (const c of commits) for (const [f] of c.f) counts[f]++;
  console.log('most-changed files:');
  counts
    .map((n, i) => [n, files[i]])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5)
    .forEach(([n, path]) => console.log(`  ${String(n).padStart(5)}  ${path}`));

  const out = analyze({ authors, files, commits });
  console.log('hotspots (top 5% by churn):');
  out.files
    .filter((f) => f.hot)
    .sort((a, b) => b.churn - a.churn)
    .slice(0, 8)
    .forEach((f) => console.log(`  ${f.churn.toFixed(1).padStart(8)}  ${f.path}`));
  console.log('co-change clusters:', out.clusters.length);
  out.clusters.slice(0, 3).forEach((g, i) =>
    console.log(`  cluster ${i + 1}:`, g.slice(0, 4).map((f) => files[f]).join(', ')));

} finally {
  await rm(dir, { recursive: true, force: true });
}