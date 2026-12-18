import { config } from './config.js';

export const httpError = (status, message) => Object.assign(new Error(message), { status });

/* Accepts https://github.com/owner/repo, github.com/owner/repo(.git) or just owner/repo. */
export function parseRepoUrl(input) {
  const text = String(input).trim();
  const m =
    text.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/i) ||
    text.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (!m) throw httpError(400, 'Enter a GitHub URL like https://github.com/owner/repo');
  return { owner: m[1], name: m[2] };
}

async function gh(path) {
  let res;
  try {
    res = await fetch(`https://api.github.com${path}`, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'git-visualizer',
        ...(config.githubToken && { Authorization: `Bearer ${config.githubToken}` }),
      },
    });
  } catch {
    throw httpError(502, 'Unable to reach the GitHub API. Check server network connectivity.');
  }
  if (res.status === 404) throw httpError(404, 'Repository not found, or it is private.');
  if (res.status === 403 || res.status === 429) {
    const reset = res.headers.get('x-ratelimit-reset');
    const mins = reset ? Math.max(1, Math.ceil((reset * 1000 - Date.now()) / 60000)) : '?';
    throw httpError(429, `GitHub rate limit reached. Try again in about ${mins} min.`);
  }
  if (!res.ok) throw httpError(502, `GitHub API error (${res.status}).`);
  return res.json();
}

/** Repo info (size, stars, default branch) plus the head commit SHA. Rejects oversized repos. */
export async function fetchRepoMeta({ owner, name }) {
  const r = await gh(`/repos/${owner}/${name}`);
  if (r.size > config.maxRepoKb) {
    throw httpError(
      413,
      `This repository is ${(r.size / 1024).toFixed(0)} MB. The limit is ${(config.maxRepoKb / 1024).toFixed(0)} MB.`
    );
  }
  const head = await gh(`/repos/${owner}/${name}/commits/${encodeURIComponent(r.default_branch)}`);
  return {
    owner: r.owner.login,
    name: r.name,
    key: `${r.owner.login}/${r.name}`.toLowerCase(),
    stars: r.stargazers_count,
    description: r.description,
    branch: r.default_branch,
    sizeKb: r.size,
    headSha: head.sha,
    cloneUrl: r.clone_url,
  };
}