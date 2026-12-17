const LOGIN = /^[a-z\d][a-z\d-]{0,38}$/i;
const AVATAR_HOSTS = new Set(['avatars.githubusercontent.com', 'avatars.github.com']);

export function githubOwnerLink(login) {
  return typeof login === 'string' && LOGIN.test(login) ? `https://github.com/${login}` : null;
}

function safeAvatar(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password &&
      !url.port && AVATAR_HOSTS.has(url.hostname) ? url.href : null;
  } catch {
    return null;
  }
}

export async function fetchGitHubOwner(login, { signal, request = globalThis.fetch } = {}) {
  if (!githubOwnerLink(login)) return null;
  const response = await request(`https://api.github.com/users/${login}`, {
    headers: { Accept: 'application/vnd.github+json' },
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    signal,
  });
  if (!response.ok) return null;
  const data = await response.json();
  if (typeof data?.login !== 'string' || data.login.toLowerCase() !== login.toLowerCase()) return null;
  const optionalText = (value) => typeof value === 'string' ? value.trim() : '';
  return {
    login: data.login,
    name: optionalText(data.name) || data.login,
    type: data.type === 'Organization' ? 'Organization' : 'User',
    bio: optionalText(data.bio || data.description),
    location: optionalText(data.location),
    avatar: safeAvatar(data.avatar_url),
  };
}
