import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getRepo } from '../api.js';
import { fmtDate } from '../lib.js';
import { replayCommitHref } from '../commit-link.js';
import { useReplay } from './useReplay.js';
import Graph from './Graph.jsx';
import Heatmap from './Heatmap.jsx';
import FilePanel from './FilePanel.jsx';

export default function Viewer() {
  const { owner, name } = useParams();
  return <RepositoryViewer key={JSON.stringify([owner, name])} owner={owner} name={name} />;
}

function RepositoryViewer({ owner, name }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getRepo(owner, name).then(setData).catch((e) => setError(e.message));
  }, [owner, name]);

  if (error) {
    return (
      <main className="flex h-full flex-col items-center justify-center">
        <p role="alert" className="text-red-300">{error}</p>
        <Link to="/" className="mt-3 text-ember">Back to start</Link>
      </main>
    );
  }
  if (!data) {
    return <main className="flex h-full items-center justify-center text-mute">Loading {owner}/{name}…</main>;
  }
  if (!data.commits.length) {
    return <main className="flex h-full items-center justify-center text-mute">No commits found.</main>;
  }
  return <Loaded data={data} owner={owner} name={name} />;
}

function Loaded({ data, owner, name }) {
  const n = data.commits.length;
  const replay = useReplay(data);
  const [params] = useSearchParams();
  const startAt = Math.min(n - 1, Math.max(0, Number(params.get('i')) || n - 1));

  const [pos, setPos] = useState(startAt); // opens at the shared moment, or the latest commit
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState(null);
  const exportRef = useRef(null);
  const [colorMode, setColorMode] = useState('lang');
  const [copied, setCopied] = useState(false);
  const idx = Math.floor(pos);
  const commitHref = replayCommitHref(owner, name, data.commits[idx], playing);

  // playback: about 30 seconds from start to end at 1x
  useEffect(() => {
    if (!playing) return;
    const step = (n / 600) * speed;
    const id = setInterval(() => {
      setPos((p) => {
        if (p + step >= n - 1) {
          setPlaying(false);
          return n - 1;
        }
        return p + step;
      });
    }, 50);
    return () => clearInterval(id);
  }, [playing, speed, n]);

  const hotspots = useMemo(
    () =>
      data.files
        .map((f, i) => ({ ...f, i }))
        .filter((f) => f.hot)
        .sort((a, b) => b.churn - a.churn)
        .slice(0, 10),
    [data]
  );

  const togglePlay = () => {
    if (!playing && idx >= n - 1) setPos(0); // replay from the start
    setPlaying(!playing);
  };

  const share = () => {
    const url = `${window.location.origin}/r/${owner}/${name}?i=${idx}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-2">
        <Link to="/" className="text-mute hover:text-bone">Git-Visualizer</Link>
        <h1 className="font-medium">{owner}/{name}</h1>
        <span className="text-sm text-mute">
          {n.toLocaleString()} commits, {data.files.length.toLocaleString()} files, {data.authors.length} contributors
        </span>
        <div className="ml-auto flex gap-2 text-sm">
          <button
            onClick={() => setColorMode(colorMode === 'lang' ? 'cluster' : 'lang')}
            className="rounded border border-line px-3 py-1 hover:border-ember"
          >
            Color by {colorMode === 'lang' ? 'co-change cluster' : 'language'}
          </button>
          <button
            onClick={() => exportRef.current?.(`${owner}-${name}.png`)}
            className="rounded border border-line px-3 py-1 hover:border-ember"
          >
            Download image
          </button>
          <button onClick={share} className="rounded bg-ember px-3 py-1 text-ink">
            {copied ? 'Link copied' : 'Copy share link'}
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-1">
        <div className="relative min-h-[300px]">
          <Graph
            data={data}
            replay={replay}
            idx={idx}
            selected={selected}
            onSelect={setSelected}
            colorMode={colorMode}
            exportRef={exportRef}
          />
          <div className="pointer-events-none absolute left-4 top-3 text-3xl font-bold">
            {fmtDate(data.commits[idx].t)}
          </div>
        </div>

        <aside className="max-h-[40vh] overflow-y-auto border-t border-line bg-panel p-4 lg:max-h-none lg:border-l lg:border-t-0">
          {selected != null ? (
            <>
              <button onClick={() => setSelected(null)} className="mb-3 text-sm text-mute hover:text-bone">
                Back to hotspots
              </button>
              <FilePanel data={data} fileIdx={selected} idx={idx} onSelect={setSelected} />
            </>
          ) : (
            <>
              <p className="mb-2 text-sm text-mute">Hotspots: the most-changed files, where bugs tend to live</p>
              <ol className="space-y-1">
                {hotspots.map((f) => (
                  <li key={f.i}>
                    <button
                      onClick={() => setSelected(f.i)}
                      className="flex w-full justify-between gap-2 text-left text-sm hover:text-ember"
                    >
                      <span className="truncate">{f.path}</span>
                      <span className="text-mute">{f.commits}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <div className="mt-6">
                <Heatmap commits={data.commits} idx={idx} />
              </div>
            </>
          )}
        </aside>
      </div>

      <footer className="flex flex-wrap items-center gap-3 border-t border-line bg-panel px-4 py-3">
        <button onClick={togglePlay} className="w-16 rounded bg-ember py-1 font-medium text-ink">
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min={0}
          max={n - 1}
          value={idx}
          aria-label="Timeline"
          onChange={(e) => {
            setPlaying(false);
            setPos(Number(e.target.value));
          }}
          className="min-w-24 flex-1 accent-[#ffb347]"
        />
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          aria-label="Playback speed"
          className="rounded border border-line bg-ink px-2 py-1 text-sm"
        >
          {[1, 2, 4, 8].map((s) => (
            <option key={s} value={s}>{s}x</option>
          ))}
        </select>
        {commitHref && (
          <a
            href={commitHref}
            target="_blank"
            rel="noopener noreferrer"
            title="Opens in a new tab"
            className="rounded px-2 py-1 text-sm text-ember underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember"
          >
            View commit on GitHub
          </a>
        )}
      </footer>
    </div>
  );
}