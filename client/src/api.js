const BASE = import.meta.env.VITE_API_URL || ''; // empty in dev: the Vite proxy forwards /api to port 4000

async function json(res) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

export const startRepo = (url) =>
  fetch(`${BASE}/api/repos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  }).then(json);

export const getRepo = (owner, name, options) => fetch(`${BASE}/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, options).then(json);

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
    onError(e.data ? JSON.parse(e.data).message : 'Lost connection to the server.');
  });
  return () => es.close();
};