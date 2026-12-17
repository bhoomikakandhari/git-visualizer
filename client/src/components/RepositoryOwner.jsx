import { useEffect, useState } from 'react';
import { replayCopy } from './replay-ui.js';
import { fetchGitHubOwner, githubOwnerLink } from '../github-owner.js';

export default function RepositoryOwner({ owner, locale = 'en' }) {
  const link = githubOwnerLink(owner);
  return link ? <OwnerCard key={owner} owner={owner} link={link} locale={locale} /> : null;
}

function OwnerCard({ owner, link, locale }) {
  const copy = replayCopy(locale);
  const [result, setResult] = useState(null);
  const [failedImage, setFailedImage] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    fetchGitHubOwner(owner, { signal: controller.signal })
      .then((profile) => {
        if (!controller.signal.aborted) setResult({ profile });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ profile: null });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [owner]);

  const profile = result?.profile;
  return (
    <section aria-label={copy.owner} className="replay-owner">
      <div className="flex min-w-0 items-center gap-3">
        {profile?.avatar && !failedImage ? (
          <img
            src={profile.avatar}
            alt=""
            width={44}
            height={44}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setFailedImage(true)}
            className="h-11 w-11 shrink-0 rounded-full object-cover"
          />
        ) : (
          <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ember/15 font-medium text-ember">
            {owner.slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs text-mute">{copy.owner}{profile?.type === 'Organization' ? ' · ' + copy.org : ''}</p>
          <p className="break-words font-medium">{profile?.name ?? owner}</p>
          <a href={link} target="_blank" rel="noopener noreferrer" className="break-all text-xs text-ember underline underline-offset-2">
            @{profile?.login ?? owner} <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>
      {profile?.bio && <p className="mt-2 break-words text-sm text-mute">{profile.bio}</p>}
      {profile?.location && <p className="mt-1 break-words text-xs text-mute">{profile.location}</p>}
    </section>
  );
}
