import { useEffect, useState } from 'react';
import { fetchCommitAuthor, validCommit } from '../github-replay.js';

export default function CommitContributor({ owner, repo, sha, name, avatarBudget }) {
  const [account, setAccount] = useState(null);
  const [broken, setBroken] = useState(false);
  const identityKey = `${owner}/${repo}@${sha}`;
  useEffect(() => {
    if (!validCommit(sha)) return;
    const cache = avatarBudget.current;
    if (!cache.has(identityKey) && cache.size >= 16) return;
    // Wait briefly when scrubbing; completed per-author lookups are reused on later frames.
    let active = true;
    const timer = setTimeout(() => {
      if (!cache.has(identityKey)) {
        cache.set(identityKey, fetchCommitAuthor(owner, repo, sha, {
          signal: AbortSignal.timeout(4500),
        }).catch(() => null));
      }
      cache.get(identityKey).then((result) => {
        if (active) setAccount(result);
      });
    }, cache.has(identityKey) ? 0 : 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [avatarBudget, identityKey, owner, repo, sha]);

  const avatar = account?.avatar && !broken
    ? <img src={account.avatar} alt="" width="24" height="24" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="size-6 rounded-full" />
    : <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full border border-line bg-panel text-[10px]">{name.slice(0, 2).toUpperCase()}</span>;
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-bone">
      {avatar}
      {account
        ? <a href={account.link} target="_blank" rel="noopener noreferrer" title={`GitHub: @${account.login}`} className="truncate underline underline-offset-2">{name}</a>
        : <span className="truncate">{name}</span>}
    </div>
  );
}
