import { useMemo } from 'react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Commits by weekday and hour (in your local time) up to the current point in the replay.
export default function Heatmap({ commits, idx }) {
  const { grid, max } = useMemo(() => {
    const g = Array.from({ length: 7 }, () => new Array(24).fill(0));
    let m = 1;
    for (let i = 0; i <= idx; i++) {
      const d = new Date(commits[i].t * 1000);
      m = Math.max(m, ++g[d.getDay()][d.getHours()]);
    }
    return { grid: g, max: m };
  }, [commits, idx]);

  return (
    <div>
      <p className="mb-2 text-sm text-mute">When commits happen</p>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: 'auto repeat(24, minmax(0, 1fr))' }}>
        {grid.map((row, d) => (
          <div key={d} className="contents">
            <span className="pr-2 text-[10px] text-mute">{DAYS[d]}</span>
            {row.map((v, h) => (
              <div
                key={h}
                title={`${DAYS[d]} ${h}:00, ${v} commits`}
                className="aspect-square rounded-[2px]"
                style={{ background: v ? `rgba(255,179,71,${0.15 + (0.85 * v) / max})` : '#1b2138' }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}