const configuredBase = String(import.meta.env.VITE_API_URL || '').trim();
const BASE = configuredBase === '/' ? '' : configuredBase.replace(/\/+$/, ''); // empty in dev: Vite proxies /api

async function json(res) {
  const text = await res.text();
  let body = {};
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      if (res.ok) throw new Error('The API returned an invalid response.');
    }
  }
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

async function apiFetch(path, options) {
  try {
    return await fetch(`${BASE}${path}`, options).then(json);
  } catch (e) {
    if (e instanceof TypeError) {
      throw new Error(
        `Unable to reach the API server${BASE ? ` at ${BASE}` : ''}. Check VITE_API_URL and server availability.`,
        { cause: e }
      );
    }
    throw e;
  }
}

export const startRepo = (url) =>
  apiFetch('/api/repos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });

export const getRepo = (owner, name) => apiFetch(`/api/repos/${owner}/${name}`);

// Listens to the server's progress stream. Returns a function that stops listening.
export const watchJob = (jobId, { onProgress, onDone, onError }) => {
  const es = new EventSource(`${BASE}/api/jobs/${jobId}/events`);
  es.addEventListener('progress', (e) => onProgress(JSON.parse(e.data)));
  es.addEventListener('done', () => {
    es.close();
    onDone();
  });
  es.addEventListener('error', (e) => {
    es.close();
    if (e.data) {
      try {
        onError(JSON.parse(e.data).message);
        return;
      } catch {
      }
    }
    onError('Lost connection to the server.');
  });
  return () => es.close();
};
