import { useEffect, useRef, useState } from 'react';
import { fetchFileSnapshot, fileSnapshotTarget } from '../github-replay.js';

const messages = {
  missing: 'This file is not available at this commit. It may not have existed yet, or may have been deleted.',
  'rate-limited': 'GitHub is limiting requests. Try again later or open the file on GitHub.',
  'too-large': 'The file is too large for the 100 KB inline preview.',
  'not-text': 'This file is not a supported UTF-8 text file.',
  unavailable: 'Could not read this file from GitHub.',
};

export default function FileSnapshot({ owner, repo, sha, path }) {
  const target = fileSnapshotTarget(owner, repo, sha, path);
  const request = useRef(null);
  const [result, setResult] = useState(null);
  useEffect(() => () => request.current?.abort(), []);

  async function show() {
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
  }

  return (
    <section className="space-y-2 border-t border-line pt-3" aria-label="File content at this commit">
      <h3 className="text-sm font-medium">File content at this commit</h3>
      {!target ? (
        <p className="text-xs text-mute">This replay has no exact commit reference for the file preview.</p>
      ) : (
        <>
          <p className="break-all text-xs text-mute">{path} · {sha.slice(0, 8)}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="rounded-full border border-line px-3 py-1.5 text-xs disabled:opacity-50" disabled={result?.kind === 'loading'} onClick={show}>
              {result?.kind === 'loading' ? 'Loading…' : result ? 'Reload content' : 'Load file content'}
            </button>
            <a href={target.web} className="text-xs text-ember underline" target="_blank" rel="noopener noreferrer">Open on GitHub ↗</a>
          </div>
          {result?.kind === 'text' ? (
            <pre tabIndex={0} className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line p-2 font-sans text-xs">
              {result.text || '(empty file)'}
            </pre>
          ) : messages[result?.kind] ? (
            <p role="status" className="text-xs text-mute">{messages[result.kind]}</p>
          ) : null}
        </>
      )}
    </section>
  );
}
