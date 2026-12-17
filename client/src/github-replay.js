const part = /^[\w.-]{1,100}$/;
const shaPattern = /^[0-9a-f]{40}$/i;
const maxFileBytes = 100 * 1024;
const accept = 'application/vnd.github+json';

function validPart(value) {
  return typeof value === 'string' && part.test(value) && value !== '.' && value !== '..';
}
export function validCommit(sha) {
  return typeof sha === 'string' && shaPattern.test(sha);
}
function repoPath(owner, repo) {
  return validPart(owner) && validPart(repo) ? `${owner}/${repo}` : null;
}
function options(signal) {
  return { headers: { Accept: accept }, signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' };
}
function avatarUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname === 'avatars.githubusercontent.com' &&
      !u.username && !u.password && !u.port ? u.href : null;
  } catch {
    return null;
  }
}
export async function fetchCommitAuthor(owner, repo, sha, { signal, request = fetch } = {}) {
  const slug = repoPath(owner, repo);
  if (!slug || !validCommit(sha)) return null;
  const res = await request(`https://api.github.com/repos/${slug}/commits/${sha}`, options(signal));
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.sha?.toLowerCase() !== sha.toLowerCase()) return null;
  const account = data.author;
  if (!validPart(account?.login)) return null;
  return { login: account.login, avatar: avatarUrl(account.avatar_url), link: `https://github.com/${account.login}` };
}

export function fileSnapshotTarget(owner, repo, sha, path) {
  const slug = repoPath(owner, repo);
  if (!slug || !validCommit(sha) || typeof path !== 'string') return null;
  const parts = path.split('/');
  if (parts.some(p => !p || p === '.' || p === '..' || p.includes('\\') || Array.from(p).some(c => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127))) return null;
  try {
    const target = parts.map(encodeURIComponent).join('/');
    return {
      api: `https://api.github.com/repos/${slug}/contents/${target}?ref=${sha}`,
      web: `https://github.com/${slug}/blob/${sha}/${target}`,
    };
  } catch {
    return null;
  }
}

async function readLimitedJson(res) {
  const reader = res.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(chunks.join('') + decoder.decode());
      total += value.byteLength;
      if (total > 180 * 1024) {
        await reader.cancel();
        return null;
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
  } finally {
    reader.releaseLock();
  }
}

export async function fetchFileSnapshot(target, { signal, request = fetch } = {}) {
  if (!target || new URL(target.api).origin !== 'https://api.github.com') return { kind: 'unavailable' };
  const res = await request(target.api, options(signal));
  if (res.status === 404) return { kind: 'missing' };
  if (res.status === 403 || res.status === 429) return { kind: 'rate-limited' };
  if (!res.ok) return { kind: 'unavailable' };
  const data = await readLimitedJson(res);
  if (!data || data.size > maxFileBytes) return { kind: 'too-large' };
  if (data.type !== 'file' || data.encoding !== 'base64' || typeof data.content !== 'string') {
    return { kind: 'not-text' };
  }
  try {
    const bytes = Uint8Array.from(atob(data.content.replace(/\s/g, '')), char => char.charCodeAt(0));
    if (bytes.length > maxFileBytes) return { kind: 'too-large' };
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return bytes.some(code => code < 32 && code !== 9 && code !== 10 && code !== 13) ? { kind: 'not-text' } : { kind: 'text', text };
  } catch {
    return { kind: 'not-text' };
  }
}
