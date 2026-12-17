import { useMemo } from 'react';
import { colorFor, fmtDate } from '../lib.js';

export default function FilePanel({ data, fileIdx, idx, onSelect }) {
  const f = data.files[fileIdx];

  // lines changed over time (48 buckets) and the most active authors for this file
  const { spark, authors } = useMemo(() => {
    const t0 = data.commits[0].t;
    const t1 = data.commits[data.commits.length - 1].t;
    const B = 48;
    const bins = new Array(B).fill(0);
    const au = new Map();
    for (const c of data.commits) {
      for (const [fi, add, del] of c.f) {
        if (fi !== fileIdx) continue;
        bins[Math.min(B - 1, Math.floor(((c.t - t0) / (t1 - t0 + 1)) * B))] += add + del;
        au.set(c.a, (au.get(c.a) || 0) + 1);
      }
    }
    return { spark: bins, authors: [...au].sort((x, y) => y[1] - x[1]).slice(0, 4) };
  }, [data, fileIdx]);

  const max = Math.max(...spark, 1);
  const points = spark.map((v, i) => `${(i / (spark.length - 1)) * 200},${40 - (v / max) * 38}`).join(' ');

  return (
    <div className="space-y-4">
      <div>
        <p className="break-all text-lg font-medium" style={{ color: colorFor(f.path) }}>
          {f.path.split('/').pop()}
        </p>
        <p className="break-all text-xs text-mute">{f.path}</p>
        {f.hot && (
          <span className="mt-2 inline-block rounded bg-ember/15 px-2 py-0.5 text-xs text-ember">
            Hotspot: top 5% by churn
          </span>
        )}
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ['Churn', f.churn],
          ['Commits', f.commits],
          ['Lines changed', f.lines.toLocaleString()],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg bg-ink p-2">
            <dd className="text-lg font-medium">{value}</dd>
            <dt className="text-[11px] text-mute">{label}</dt>
          </div>
        ))}
      </dl>

      <div>
        <p className="mb-1 text-sm text-mute">Lines changed over time</p>
        <svg viewBox="0 0 200 40" className="w-full" role="img" aria-label="Change history">
          <polyline points={points} fill="none" stroke="#ffb347" strokeWidth="1.5" />
        </svg>
        <p className="text-xs text-mute">Replay is at {fmtDate(data.commits[idx].t)}</p>
      </div>

      {authors.length > 0 && (
        <div>
          <p className="mb-1 text-sm text-mute">Most active authors</p>
          {authors.map(([a, count]) => (
            <p key={a} className="flex justify-between text-sm">
              <span>{data.authors[a]}</span>
              <span className="text-mute">{count}</span>
            </p>
          ))}
        </div>
      )}

      {f.co.length > 0 && (
        <div>
          <p className="mb-1 text-sm text-mute">Usually changes together with</p>
          {f.co.map(([j, score]) => (
            <button
              key={j}
              onClick={() => onSelect(j)}
              className="flex w-full justify-between gap-2 py-0.5 text-left text-sm hover:text-ember"
            >
              <span className="truncate">{data.files[j].path}</span>
              <span className="text-mute">{Math.round(score * 100)}%</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}