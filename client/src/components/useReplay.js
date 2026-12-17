import { useCallback, useMemo, useRef } from 'react';

export function useReplay(data) {
  const state = useRef(null);

  const firstIdx = useMemo(() => {
    const first = new Int32Array(data.files.length).fill(-1);
    data.commits.forEach((c, i) =>
      c.f.forEach(([f]) => {
        if (first[f] < 0) first[f] = i;
      })
    );
    return first;
  }, [data]);

  const at = useCallback((idx) => {
    let s = state.current;
    if (!s || idx < s.idx || s.data !== data) {
      s = state.current = {
        data,
        idx: -1,
        lines: new Float32Array(data.files.length),
        last: new Int32Array(data.files.length).fill(-1),
        authorCommits: new Int32Array(data.authors.length),
        authorLast: new Int32Array(data.authors.length).fill(-1),
      };
    }
    for (let i = s.idx + 1; i <= idx; i++) {
      const c = data.commits[i];
      s.authorCommits[c.a]++;
      if (c.f.length) s.authorLast[c.a] = c.f[0][0];
      for (const [f, add, del] of c.f) {
        s.lines[f] += add + del;
        s.last[f] = i;
      }
    }
    s.idx = Math.max(s.idx, idx);
    return s;
  }, [data]);

  return useMemo(() => ({ firstIdx, at }), [firstIdx, at]);
}