import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { startRepo, watchJob } from '../api.js';

export default function Landing() {
  const nav = useNavigate();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');
  const stop = useRef(null);

  useEffect(() => () => stop.current?.(), []); // close the stream if the page is left

  async function go(value) {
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
        Paste any public GitHub repository URL to turn its commit history into a map you can replay.
      </p>

      <form
        className="repo-composer mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && url.trim()) void go(url.trim());
        }}
      >
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={busy}
          type="text"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="https://github.com/owner/repo"
          aria-label="GitHub repository URL"
          className="repo-composer-input placeholder:text-mute"
        />
        <button
          type="submit"
          disabled={busy || !url.trim()}
          className="repo-composer-submit bg-ember font-medium text-ink disabled:opacity-40"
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

    </main>
  );
}