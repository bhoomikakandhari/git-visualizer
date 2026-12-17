import { useCallback, useEffect, useRef, useState } from 'react';
import ReplayIcon from './ReplayIcon.jsx';
import { replayCopy } from './replay-ui.js';
import { fetchFileSnapshot, fileSnapshotTarget } from '../github-replay.js';

const messages = {
  missing: 'sourceMissing', 'rate-limited': 'sourceRate', 'too-large': 'sourceLarge',
  'not-text': 'sourceBinary', unavailable: 'sourceError',
};

export default function FileSnapshot({ owner, repo, sha, path, auto = false, locale = 'en' }) {
  const target = fileSnapshotTarget(owner, repo, sha, path);
  const copy = replayCopy(locale);
  const request = useRef(null);
  const [result, setResult] = useState(null);
  useEffect(() => () => request.current?.abort(), []);

  const show = useCallback(async () => {
    const target = fileSnapshotTarget(owner, repo, sha, path);
    if (!target) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResult({ kind: 'loading' });
    try {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
      const value = await fetchFileSnapshot(target, { signal });
      if (!controller.signal.aborted) setResult(value);
    } catch {
      if (!controller.signal.aborted) setResult({ kind: 'unavailable' });
    }
  }, [owner, repo, sha, path]);

  useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(show, 0);
    return () => clearTimeout(timer);
  }, [auto, show]);

  return (
    <section className="space-y-2 border-t border-line pt-3" aria-label={copy.fileContent}>
      <h3 className="text-sm font-medium">{copy.fileContent}</h3>
      {!target ? (
        <p className="text-xs text-mute">{copy.sourceLegacy}</p>
      ) : (
        <>
          <p className="break-all text-xs text-mute">{path} · {sha.slice(0, 8)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="replay-button text-xs disabled:opacity-50" disabled={result?.kind === 'loading'} onClick={show}>
              {result?.kind === 'loading' ? copy.loading : result ? copy.reloadFile : copy.loadFile}
            </button>
            <a href={target.web} className="replay-button" aria-label="Open file on GitHub" target="_blank" rel="noopener noreferrer"><ReplayIcon type="github" />Open</a>
          </div>
          {result?.kind === 'text' ? (
            <pre tabIndex={0} className="replay-source max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl p-3 text-xs">
              {result.text || copy.emptyFile}
            </pre>
          ) : result?.kind === 'loading' ? (
            <p role="status" className="text-xs text-mute">{copy.loading}</p>
          ) : messages[result?.kind] ? (
            <p role="status" className="text-xs text-mute">{copy[messages[result.kind]]}</p>
          ) : null}
        </>
      )}
    </section>
  );
}
