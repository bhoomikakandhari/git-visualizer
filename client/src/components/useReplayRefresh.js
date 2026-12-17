import { useEffect, useState } from 'react';
import { getRepo, startRepo, watchJob } from '../api.js';
import { validCommit } from '../github-replay.js';

export function useReplayRefresh({owner, name, data, onData}) {
  const [notice, setNotice] = useState('');
  const head = data?.meta?.headSha;
  const branch = data?.meta?.branch;
  useEffect(() => {
    if (!validCommit(head) || !branch || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(name)) return;
    let closed = false;
    let checking = false;
    let cleanup;
    let noticeTimer;
    const controller = new AbortController();
    const say = (message) => {
      if (closed) return;
      clearTimeout(noticeTimer);
      setNotice(message);
      if (message) noticeTimer = setTimeout(() => setNotice(''), 8000);
    };
    async function check() {
      if (document.hidden || checking || closed) return;
      checking = true;
      try {
        const stopSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
        const response = await fetch(`https://api.github.com/repos/${owner}/${name}/commits/${encodeURIComponent(branch)}`, {
          signal: stopSignal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/vnd.github.sha' },
        });
        if (!response.ok || closed) return;
        const sha = (await response.text()).trim();
        if (!validCommit(sha) || sha.toLowerCase() === head.toLowerCase() || closed) return;
        say('New GitHub commit detected. Updating the replay…');
        const result = await startRepo(`https://github.com/${owner}/${name}`);
        if (closed) return;
        if (!result.ready) {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(() => finish(reject, new Error('Import timed out')), 120_000);
            const stop = watchJob(result.jobId, { onProgress() {}, onDone: () => finish(resolve), onError: finishError });
            function finishError() { finish(reject, new Error('Import failed')); }
            function finish(callback, value) {
              clearTimeout(timer); stop(); cleanup = undefined; callback(value);
            }
            cleanup = () => finish(resolve);
          });
        }
        if (closed) return;
        const next = await getRepo(owner, name, { cache: 'no-store' });
        if (!closed && next.meta?.headSha !== head) {
          say('Replay updated with new GitHub commits.');
          onData(next);
        }
      } catch { /* GitHub or import unavailable: keep the current replay intact. */ }
      finally { checking = false; }
    }
    const timer = setInterval(check, 90_000);
    return () => { closed = true; controller.abort(); cleanup?.(); clearTimeout(noticeTimer); clearInterval(timer); };
  }, [branch, head, name, onData, owner]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 8000);
    return () => clearTimeout(timer);
  }, [notice]);
  return notice;
}
