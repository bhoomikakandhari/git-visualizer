import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getRepo } from '../api.js';
import { useReplay } from './useReplay.js';
import { buildChangeIndex } from '../replay-review.js';
import Graph from './Graph.jsx';
import ReviewPanel from './ReviewPanel.jsx';
import CommitContributor from './CommitContributor.jsx';
import { validCommit } from '../github-replay.js';
import ReplayIcon from './ReplayIcon.jsx';
import { fileDate, languages, replayCopy } from './replay-ui.js';
import './Viewer.css';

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
  const [view, setView] = useState('menu');
  const [returnView, setReturnView] = useState('menu');
  const [autoFrame, setAutoFrame] = useState(null);
  const [locale, setLocale] = useState(() => {
    try { const value = localStorage.getItem('gitviz-replay-language'); if (Object.hasOwn(languages, value)) return value; } catch { /* optional preference */ }
    return 'en';
  });
  const t = replayCopy(locale);
  const [jumpMessage, setJumpMessage] = useState('');
  const changeIndex = useMemo(() => buildChangeIndex(data.commits, data.files.length), [data]);
  const [shareState, setShareState] = useState('');
  const shareTimer = useRef(null);
  useEffect(() => () => clearTimeout(shareTimer.current), []);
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

  const selectFile = useCallback((fileIndex) => {
    if (fileIndex == null) return;
    setPlaying(false);
    setReturnView(view === 'source' ? returnView : view);
    setSelected(fileIndex);
    setAutoFrame(idx);
    setView('source');
  }, [idx, view, returnView]);

  const changeView = (next) => {
    setSelected(null);
    setAutoFrame(null);
    setView(next);
  };

  const seek = (frame) => {
    setPlaying(false);
    setAutoFrame(null);
    setPos(frame);
  };

  const jumpToChange = (frame) => {
    seek(frame);
    setJumpMessage(`#${frame + 1} / ${n} · ${fileDate(data.commits[frame].t, locale)}`);
  };

  const togglePlay = () => {
    setAutoFrame(null);
    if (!playing && idx >= n - 1) setPos(0);
    setPlaying(!playing);
  };

  async function share() {
    const url = new URL(window.location.href);
    url.searchParams.set('i', String(idx));
    clearTimeout(shareTimer.current);
    try {
      await navigator.clipboard.writeText(url.href);
      setShareState('copied');
    } catch {
      setShareState('copyError');
    }
    shareTimer.current = setTimeout(() => setShareState(''), 1800);
  }

  function changeLanguage(value) {
    setLocale(value);
    try { localStorage.setItem('gitviz-replay-language', value); } catch { /* optional preference */ }
  }

  return (
    <main className="replay-workspace" lang={locale}>
      <header className="replay-topbar">
        <Link to="/" className="replay-wordmark">GIT VISUALIZER</Link>
        <a className="replay-repo-link" href={`https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`}
          title={`${owner}/${name}`} target="_blank" rel="noopener noreferrer">
          <ReplayIcon type="github" className="size-5 shrink-0" /><span>{t.repo}</span>
        </a>
        <span className="replay-ready"><i aria-hidden="true" />{t.ready}</span>
        <div className="replay-header-actions">
          <nav className="replay-languages" aria-label="Language">
            {Object.entries(languages).map(([code, label]) => <button key={code} type="button"
              lang={code} aria-pressed={locale === code} onClick={() => changeLanguage(code)}>{label}</button>)}
          </nav>
          <button type="button" onClick={share} aria-label={t.share}
            className={`replay-button replay-share ${shareState === 'copied' ? 'replay-share-copied' : ''}`}>
            <span>{t.share}</span><ReplayIcon type="link" />
          </button>
          <span role="status" className="sr-only">{t[shareState] || ''}</span>
          {shareState && <span className="replay-copy-note" aria-hidden="true">{t[shareState]}</span>}
        </div>
      </header>
      <div className="replay-main">
        <div className="replay-map-wrap">
          <Graph data={data} replay={replay} idx={idx} selected={selected} onSelect={selectFile} labels={t} />
          <div className="replay-commit">
            <p className="text-lg font-semibold sm:text-xl">{fileDate(frame.t, locale)}</p>
            <CommitContributor key={frame.a} owner={owner} repo={name} sha={firstCommitByAuthor.get(frame.a)}
              name={data.authors[frame.a] || t.unknown} avatarBudget={avatarBudget} />
          </div>
        </div>
        <ReviewPanel owner={owner} repo={name} playing={playing} data={data} idx={idx}
          selected={selected} changeIndex={changeIndex} view={view} autoFrame={autoFrame} onSelect={selectFile}
          onJump={jumpToChange} onView={changeView} onBack={() => changeView(view === 'source' ? returnView : 'menu')} locale={locale} />
      </div>
      <footer className="replay-footer">
        <button type="button" onClick={togglePlay} className="replay-button replay-play">{playing ? t.pause : t.play}</button>
        <input type="range" min={0} max={n - 1} value={idx} aria-label={t.timeline}
          aria-valuetext={`${idx + 1} / ${n}`} onChange={(e) => seek(Number(e.target.value))}
          className="min-w-0 flex-1 accent-[#16728c]" />
        <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label={t.speed} className="replay-button">
          {[1, 2, 4, 8].map((s) => <option key={s} value={s}>{s}x</option>)}
        </select>
      </footer>
      <p role="status" className="sr-only">{jumpMessage}</p>
    </main>
  );
}
