const DAY = 86400;

/**
 * Churn = commitsTouching * log(1 + recencyWeightedLines).
 * Recent changes count more (half-life of one year).
 * The top 5% of files are flagged as hotspots.
 */
export function computeChurn({ files, commits }) {
  const n = files.length;
  const count = new Float64Array(n);
  const lines = new Float64Array(n);
  const weighted = new Float64Array(n);
  const last = commits.length ? commits[commits.length - 1].t : 0;

  for (const c of commits) {
    const w = Math.pow(0.5, (last - c.t) / (365 * DAY));
    for (const [fi, add, del] of c.f) {
      count[fi]++;
      lines[fi] += add + del;
      weighted[fi] += (add + del) * w;
    }
  }

  const churn = Array.from({ length: n }, (_, i) => count[i] * Math.log(1 + weighted[i]));
  const sorted = [...churn].sort((a, b) => b - a);
  const cutoff = sorted[Math.max(0, Math.floor(n * 0.05) - 1)] ?? Infinity;

  return Array.from({ length: n }, (_, i) => ({
    commits: count[i],
    lines: lines[i],
    churn: churn[i],
    hot: churn[i] > 0 && churn[i] >= cutoff,
  }));
}

/**
 * Co-change edges: pairs of files edited in the same commit.
 * Commits touching fewer than 2 or more than 20 files are skipped
 * (huge commits like mass renames add noise).
 * score = pairCount / min(commitsA, commitsB); pairs seen fewer than minCount times are dropped.
 */
export function coChange({ commits, nFiles }, { minCount = 3, minFiles = 2, maxFiles = 20 } = {}) {
  const per = new Uint32Array(nFiles);
  const pairs = new Map();

  for (const c of commits) {
    const ids = [...new Set(c.f.map((x) => x[0]))];
    ids.forEach((i) => per[i]++);
    if (ids.length < minFiles || ids.length > maxFiles) continue;
    ids.sort((a, b) => a - b);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const key = ids[i] * nFiles + ids[j];
        pairs.set(key, (pairs.get(key) || 0) + 1);
      }
    }
  }

  const edges = [];
  for (const [key, cnt] of pairs) {
    if (cnt < minCount) continue;
    const a = Math.floor(key / nFiles);
    const b = key % nFiles;
    edges.push([a, b, cnt / Math.min(per[a], per[b])]);
  }
  return edges;
}

/**
 * Label propagation: every file starts in its own group, then repeatedly
 * adopts the group that its strongest neighbours belong to.
 */
export function labelPropagation(nNodes, edges, { minScore = 0.3, iterations = 15 } = {}) {
  const adj = new Map();
  const link = (a, b, s) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push([b, s]);
  };
  for (const [a, b, s] of edges) {
    if (s >= minScore) {
      link(a, b, s);
      link(b, a, s);
    }
  }

  const label = Int32Array.from({ length: nNodes }, (_, i) => i);
  const ids = [...adj.keys()].sort((a, b) => a - b);

  for (let it = 0; it < iterations; it++) {
    let changed = false;
    for (const v of ids) {
      const weight = new Map();
      for (const [u, s] of adj.get(v)) weight.set(label[u], (weight.get(label[u]) || 0) + s);
      let best = label[v];
      let bestW = -1;
      for (const [l, w] of weight) {
        if (w > bestW || (w === bestW && l < best)) {
          best = l;
          bestW = w;
        }
      }
      if (best !== label[v]) {
        label[v] = best;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const groups = new Map();
  for (const v of ids) {
    if (!groups.has(label[v])) groups.set(label[v], []);
    groups.get(label[v]).push(v);
  }
  return [...groups.values()].filter((g) => g.length >= 2).sort((a, b) => b.length - a.length);
}

/** Runs everything and returns the shape we will store and send to the client. */
export function analyze({ authors, files, commits }) {
  const churn = computeChurn({ files, commits });
  const edges = coChange({ commits, nFiles: files.length });
  const clusters = labelPropagation(files.length, edges);

  const cluster = new Int32Array(files.length).fill(-1);
  clusters.forEach((group, ci) => group.forEach((f) => (cluster[f] = ci)));

  // top 5 co-changed partners per file
  const partners = new Map();
  const add = (k, v) => {
    if (!partners.has(k)) partners.set(k, []);
    partners.get(k).push(v);
  };
  for (const [a, b, s] of edges) {
    add(a, [b, +s.toFixed(2)]);
    add(b, [a, +s.toFixed(2)]);
  }

  const outFiles = files.map((path, i) => ({
    path,
    commits: churn[i].commits,
    lines: churn[i].lines,
    hot: churn[i].hot,
    churn: +churn[i].churn.toFixed(2),
    cluster: cluster[i],
    co: (partners.get(i) || []).sort((x, y) => y[1] - x[1]).slice(0, 5),
  }));

  return { authors, files: outFiles, commits, clusters: clusters.slice(0, 50) };
}