import { fetchFileSnapshot, fileSnapshotTarget } from './github-replay.js';
import { buildAiRepositoryContext } from './repo-guide.js';

export function framePaths(data, idx, changeIndex) {
  return data.files.flatMap(({ path }, index) => (changeIndex[index]?.[0] ?? Infinity) <= idx ? [path] : []);
}
export async function copyContext({owner, repo, sha, description, paths, selected}) {
  const readme = paths.find(path => /^readme(?:\.[\w.-]+)?$/i.test(path));
  const primary = selected || ['src/index.js', 'src/main.ts', 'main.py', 'app.py', 'package.json', 'pyproject.toml']
    .find(path => paths.includes(path));
  const read = async path => {
    const target = fileSnapshotTarget(owner, repo, sha, path);
    if (!target || /(?:^|\/)(?:\.env(?:\.|$)|\.npmrc$|credentials(?:\.|$)|secrets?(?:\.|$)|id_(?:rsa|ed25519)(?:\.|$))|\.(?:pem|key|p12|pfx)$/i.test(path)) return null;
    try {
      const result = await fetchFileSnapshot(target, { signal: AbortSignal.timeout(5000) });
      return result.kind === 'text' ? { path, sha, content: result.text } : null;
    } catch { return null; }
  };
  const [readmeFile, source] = await Promise.all([read(readme), primary !== readme ? read(primary) : null]);
  return buildAiRepositoryContext({repoUrl: `https://github.com/${owner}/${repo}`, sha, description, paths, readme: readmeFile, source});
}
