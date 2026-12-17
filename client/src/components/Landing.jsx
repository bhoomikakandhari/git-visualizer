import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { startRepo, watchJob } from '../api.js';

const DEMOS = ['expressjs/express', 'sindresorhus/got', 'pallets/flask', 'tj/commander.js'];

export default function Landing() {
  const nav = useNavigate();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const stop = useRef(null);

  useEffect(() => () => stop.current?.(), []); // close the stream if the page is left

  async function go(value = url) {
    setError('');
    setBusy(true);
    setProgress({ stage: 'Checking repository', pct: 2 });
    try {
      const r = await startRepo(value);
      if (r.ready) return nav(`/r/${r.key}`); // already processed: go straight in
      stop.current = watchJob(r.jobId, {
        onProgress: setProgress,
        onDone: () => nav(`/r/${r.key}`),
        onError: (m) => {
          setError(m);
          setBusy(false);
        },
      });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-6 py-16">
      <h1 className="text-5xl font-bold leading-tight tracking-tight sm:text-6xl">
        Watch any repo
        <br />
        grow up.
      </h1>
      <p className="mt-4 max-w-md text-lg text-mute">
        Paste a public GitHub repository. Its commits become a map you can replay, from the first file to today.
      </p>

      <form
        className="mt-8 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
      >
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
          placeholder="https://github.com/owner/repo"
          aria-label="GitHub repository URL"
          className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-4 py-3 text-base placeholder:text-mute"
        />
        <button
          disabled={busy || !url.trim()}
          className="rounded-lg bg-ember px-5 py-3 font-medium text-ink disabled:opacity-40"
        >
          Visualize
        </button>
      </form>

      {busy && progress && (
        <div className="mt-6" role="status">
          <div className="h-1.5 overflow-hidden rounded bg-line">
            <div className="h-full bg-ember transition-all duration-500" style={{ width: `${progress.pct}%` }} />
          </div>
          <p className="mt-2 text-sm text-mute">{progress.stage}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-300">
          {error}
        </p>
      )}

      <div className="mt-10">
        <p className="text-sm text-mute">Or try one of these:</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMOS.map((d) => (
            <button
              key={d}
              disabled={busy}
              onClick={() => go(d)}
              className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-ember disabled:opacity-40"
            >
              {d}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}