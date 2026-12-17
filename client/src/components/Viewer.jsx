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
import { copyContext, framePaths } from '../replay-context.js';
import { useReplayRefresh } from './useReplayRefresh.js';
import { fileDate, replayCopy } from './replay-ui.js';
import './Viewer.css';

export default function Viewer() {
  const { owner, name } = useParams();
  return <RepoView key={owner + '/' + name} owner={owner} name={name} />;
}

function RepoView({owner, name}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const request = new AbortController();
    getRepo(owner, name, {signal: request.signal}).then((next) => {
      if (!request.signal.aborted) { setError(''); setData(next); }
    }).catch((e) => { if (!request.signal.aborted) setError(e.message); });
    return () => request.abort();
  }, [owner, name]);
  const notice = useReplayRefresh({owner, name, data, onData: setData});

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
  return <Loaded key={data.meta?.headSha || owner + '/' + name} data={data} owner={owner} name={name} notice={notice} />;
}

function Loaded({ data, owner, name, notice }) {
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
  const locale = 'en';
  const [started, setStarted] = useState(false);
  const [focusRequest, setFocusRequest] = useState(0);
  const [contextState, setContextState] = useState('');
  const exportBusy = useRef(false);
  const contextTimer = useRef(null);
  useEffect(() => () => clearTimeout(contextTimer.current), []);
  const t = replayCopy(locale);
  const [jumpMessage, setJumpMessage] = useState('');
  const changeIndex = useMemo(() => buildChangeIndex(data.commits, data.files.length), [data]);
  const [shareState, setShareState] = useState('');
  const shareTimer = useRef(null);
  useEffect(() => () => clearTimeout(shareTimer.current), []);
  const idx = Math.min(n - 1, Math.floor(pos));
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
    setFocusRequest(value => value + 1);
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
    if (view === 'source') {
      setAutoFrame(frame);
      setFocusRequest(value => value + 1);
    }
    setJumpMessage(`#${frame + 1} / ${n} · ${fileDate(data.commits[frame].t, locale)}`);
  };

  const togglePlay = () => {
    setStarted(true);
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

  async function copyForAi() {
    if (exportBusy.current) return;
    exportBusy.current = true;
    clearTimeout(contextTimer.current);
    setContextState('Preparing context…');
    const make = () => copyContext({
      owner, repo: name, sha: frame.sha, description: data.meta?.description,
      paths: framePaths(data, idx, changeIndex), selected: data.files[selected]?.path,
    });
    try {
      if (!validCommit(frame.sha)) throw new Error('No exact commit');
      if (typeof ClipboardItem === 'function' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({'text/plain': make().then(value => new Blob([value], { type: 'text/plain' }))})]);
      } else {
        const value = await make();
        if (!value) throw new Error('No exact commit');
        await navigator.clipboard.writeText(value);
      }
      setContextState('AI context copied');
    } catch {
      setContextState(validCommit(frame.sha) ? 'Could not copy AI context' : 'This replay has no exact commit SHA');
    } finally {
      exportBusy.current = false;
      contextTimer.current = setTimeout(() => setContextState(''), 2800);
    }
  }

  return (
    <main className="replay-workspace" lang={locale}>
      <header className="replay-topbar">
        <Link to="/" className="replay-wordmark">GIT VISUALIZER</Link>
        <a className="replay-repo-link" href={`https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`}
          aria-label="Open repository on GitHub" title={`${owner}/${name}`} target="_blank" rel="noopener noreferrer">
          <ReplayIcon type="github" className="size-5 shrink-0" />
        </a>
        <div className="replay-header-actions">
          <button type="button" onClick={share} aria-label={t.share}
            className={`replay-button replay-share ${shareState === 'copied' ? 'replay-share-copied' : ''}`}>
            <span>{t.share}</span><ReplayIcon type="link" />
          </button>
          <button type="button" className="replay-button" onClick={copyForAi}
            aria-busy={contextState === 'Preparing context…'}>Copy for AI</button>
          <span role="status" className="sr-only">{contextState}</span>
          {contextState && !shareState && <span className="replay-copy-note" aria-hidden="true">{contextState}</span>}
          <span role="status" className="sr-only">{t[shareState] || ''}</span>
          {shareState && <span className="replay-copy-note" aria-hidden="true">{t[shareState]}</span>}
        </div>
      </header>
      {notice && <p className="replay-live-note" role="status">{notice}</p>}
      <div className="replay-main">
        <div className="replay-map-wrap">
          <Graph repoName={name} data={data} replay={replay} idx={idx} selected={selected} focusRequest={focusRequest} onSelect={selectFile} labels={t} />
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
        {started && <div className="replay-footer-date">
          <p>{fileDate(frame.t, locale)}</p>
          <CommitContributor key={frame.a} owner={owner} repo={name} sha={firstCommitByAuthor.get(frame.a)}
            name={data.authors[frame.a] || t.unknown} avatarBudget={avatarBudget} />
        </div>}
      </footer>
      <p role="status" className="sr-only">{jumpMessage}</p>
    </main>
  );
}
