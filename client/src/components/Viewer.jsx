import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getRepo } from '../api.js';
import { fmtDate } from '../lib.js';
import { useReplay } from './useReplay.js';
import { buildChangeIndex } from '../replay-review.js';
import Graph from './Graph.jsx';
import ReviewPanel from './ReviewPanel.jsx';
import CommitContributor from './CommitContributor.jsx';
import { validCommit } from '../github-replay.js';

export default function Viewer() {
  const { owner, name } = useParams();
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
  return <Loaded key={owner + '/' + name} data={data} owner={owner} name={name} />;
}

function Loaded({ data, owner, name }) {
  const n = data.commits.length;
  const replay = useReplay(data);
  const [params] = useSearchParams();
  const frameParam = params.get('i');
  const sharedFrame = Number(frameParam);
  const startAt = frameParam?.trim() && Number.isSafeInteger(sharedFrame)
    ? Math.min(n - 1, Math.max(0, sharedFrame))
    : n - 1;

  const [pos, setPos] = useState(startAt); // opens at the shared moment, or the latest commit
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [selected, setSelected] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(true);
  const [jumpMessage, setJumpMessage] = useState('');
  const reviewId = useId();
  const changeIndex = useMemo(() => buildChangeIndex(data.commits, data.files.length), [data]);
  const exportRef = useRef(null);
  const [colorMode, setColorMode] = useState('lang');
  const [copied, setCopied] = useState(false);
  const idx = Math.floor(pos);
  const frame = data.commits[idx];
  const avatarBudget = useRef(new Map());
  const firstCommitByAuthor = useMemo(() => {
    const map = new Map();
    for (const commit of data.commits) {
      if (validCommit(commit.sha) && !map.has(commit.a)) map.set(commit.a, commit.sha);
    }
    return map;
  }, [data.commits]);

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

  const selectGraphFile = useCallback((fileIndex) => {
    setSelected(fileIndex);
    if (fileIndex !== null) setReviewOpen(true);
  }, []);

  const seek = (frame) => {
    setPlaying(false);
    setPos(frame);
  };

  const jumpToChange = (frame) => {
    seek(frame);
    setJumpMessage(`Paused at commit ${frame + 1} of ${n}, ${fmtDate(data.commits[frame].t)}.`);
  };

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
        <h1 className="min-w-0 break-all font-medium">{owner}/{name}</h1>
        <span className="text-sm text-mute">
          {n.toLocaleString()} commits, {data.files.length.toLocaleString()} files, {data.authors.length} contributors
        </span>
        <div className="ml-auto flex flex-wrap gap-2 text-sm">
          <button
            type="button"
            aria-expanded={reviewOpen}
            aria-controls={reviewId}
            onClick={() => setReviewOpen(!reviewOpen)}
            className="rounded-full border border-line px-3 py-1.5 hover:border-ember"
          >
            {reviewOpen ? 'Hide review' : 'Show review'}
          </button>
          <button
            onClick={() => setColorMode(colorMode === 'lang' ? 'cluster' : 'lang')}
            className="rounded-full border border-line px-3 py-1.5 hover:border-ember"
          >
            Color by {colorMode === 'lang' ? 'co-change cluster' : 'language'}
          </button>
          <button
            onClick={() => exportRef.current?.(`${owner}-${name}.png`)}
            className="rounded-full border border-line px-3 py-1.5 hover:border-ember"
          >
            Download image
          </button>
          <button onClick={share} className="rounded-full bg-ember px-3 py-1.5 text-ink">
            {copied ? 'Link copied' : 'Copy share link'}
          </button>
        </div>
      </header>

      <div className={`grid min-h-0 flex-1 ${reviewOpen
        ? 'grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-1'
        : 'grid-rows-[minmax(0,1fr)]'}`}>
        <div className="relative min-h-0">
          <Graph
            data={data}
            replay={replay}
            idx={idx}
            selected={selected}
            onSelect={selectGraphFile}
            colorMode={colorMode}
            exportRef={exportRef}
          />
          <div className="absolute left-4 top-3 max-w-[70%] space-y-1">
            <p className="pointer-events-none text-lg font-semibold sm:text-2xl">{fmtDate(frame.t)}</p>
            <CommitContributor
              key={frame.a}
              owner={owner}
              repo={name}
              sha={firstCommitByAuthor.get(frame.a)}
              name={data.authors[frame.a] || 'Unknown contributor'}
              avatarBudget={avatarBudget}
            />
          </div>
        </div>

        <ReviewPanel
          id={reviewId}
          open={reviewOpen}
          owner={owner}
          repo={name}
          playing={playing}
          data={data}
          idx={idx}
          selected={selected}
          changeIndex={changeIndex}
          onSelect={setSelected}
          onJump={jumpToChange}
        />
      </div>

      <footer className="flex items-center gap-3 border-t border-line bg-panel px-4 py-3">
        <button onClick={togglePlay} className="w-16 rounded-full bg-ember py-1.5 font-medium text-ink">
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min={0}
          max={n - 1}
          value={idx}
          aria-label="Timeline"
          aria-valuetext={`Commit ${idx + 1} of ${n}`}
          onChange={(e) => seek(Number(e.target.value))}
          className="min-w-0 flex-1 accent-[#ffb347]"
        />
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          aria-label="Playback speed"
          className="rounded-full border border-line bg-ink px-2 py-1 text-sm"
        >
          {[1, 2, 4, 8].map((s) => (
            <option key={s} value={s}>{s}x</option>
          ))}
        </select>
      </footer>
      <p role="status" className="sr-only">{jumpMessage}</p>
    </div>
  );
}