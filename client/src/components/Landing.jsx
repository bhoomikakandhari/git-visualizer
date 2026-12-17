import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { startRepo, watchJob } from '../api.js';
import clouds from '../assets/cloud-landing.jpeg';
import './Landing.css';

export default function Landing() {
  const navigate = useNavigate();
  const [url, setUrl] = useState('');
  const [stage, setStage] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);
  const activeRequest = useRef(null);
  const stopWatch = useRef(null);
  const busy = Boolean(stage);

  useEffect(() => () => {
    activeRequest.current = null;
    stopWatch.current?.();
  }, []);

  useEffect(() => {
    if (error) input.current?.focus();
  }, [error]);

  async function submitRepo(event) {
    event.preventDefault();
    const target = url.trim();
    if (!target || activeRequest.current) return;

    const request = {};
    activeRequest.current = request;
    const isCurrent = () => activeRequest.current === request;
    const fail = (message) => {
      if (!isCurrent()) return;
      activeRequest.current = null;
      setError(message || 'We could not load that repository. Try again.');
      setStage('');
    };

    setError('');
    setStage('Checking repository…');
    try {
      const result = await startRepo(target);
      if (!isCurrent()) return;
      const openReplay = () => {
        if (!isCurrent()) return;
        activeRequest.current = null;
        navigate('/r/' + result.key);
      };
      if (result.ready) {
        openReplay();
        return;
      }
      setStage('Waiting for the worker…');
      stopWatch.current = watchJob(result.jobId, {
        onProgress: (progress) => {
          if (isCurrent() && typeof progress?.stage === 'string' && progress.stage.trim()) {
            setStage(progress.stage.trim());
          }
        },
        onDone: openReplay,
        onError: fail,
      });
    } catch (reason) {
      fail(reason?.message);
    }
  }

  return (
    <main className="landing">
      <img className="landing-art" src={clouds} alt="" aria-hidden="true" fetchPriority="high" />
      <div className="landing-content">
        <h1>See a repository come to life.</h1>
        <p className="landing-intro">Turn any public GitHub repository into a map you can replay, one commit at a time.</p>

        <form className="landing-composer" onSubmit={submitRepo} aria-label="Visualize a GitHub repository">
          <div className="landing-entry">
            <input
              ref={input}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              disabled={busy}
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Paste a public repository"
              aria-label="GitHub repository URL"
            />
            <div role="status" aria-live="polite" aria-atomic="true" className="landing-progress">
              {busy && <><span className="landing-spinner" aria-hidden="true" /><span className="landing-stage" key={stage}>{stage}</span></>}
            </div>
          </div>
          <button type="submit" aria-busy={busy} disabled={busy || !url.trim()}>
            {busy ? 'Working…' : 'Visualize'}
          </button>
        </form>
        {error && <p role="alert" className="landing-error">{error}</p>}
      </div>
    </main>
  );
}
