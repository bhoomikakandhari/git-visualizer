import { parseRepoUrl, fetchRepoMeta } from './github.js';

try {
  const meta = await fetchRepoMeta(parseRepoUrl(process.argv[2] || ''));
  console.log(meta);
} catch (e) {
  console.error(`Error ${e.status || ''}: ${e.message}`);
}