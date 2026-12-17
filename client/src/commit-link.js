/** Return an immutable GitHub commit URL only while a complete frame is paused. */
export function replayCommitHref(owner, name, frame, playing) {
  const sha = frame?.sha;
  if (playing || typeof owner !== 'string' || typeof name !== 'string' || typeof sha !== 'string') return null;
  if (owner.trim() !== owner || name.trim() !== name ||
      !/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(owner) ||
      !/^[a-z0-9_.-]{1,100}$/i.test(name) || name === '.' || name === '..' ||
      sha.length !== 40 || /[^a-f0-9]/i.test(sha)) return null;

  // Route segments, not an artifact-provided URL, supply the repository.
  return `https://github.com/${owner}/${name}/commit/${sha.toLowerCase()}`;
}
