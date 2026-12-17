const LOCKFILES = new Set([
  'package-lock.json', 'npm-shrinkwrap.json', 'yarn.lock', 'pnpm-lock.yaml',
  'bun.lock', 'bun.lockb', 'poetry.lock', 'uv.lock', 'pipfile.lock',
  'composer.lock', 'gemfile.lock', 'cargo.lock',
]);
const GENERATED_DIRS = new Set(['node_modules', 'dist', 'coverage', '.next', '__pycache__']);

export function isGeneratedPath(path) {
  const parts = String(path).toLowerCase().split('/');
  const name = parts.pop();
  return LOCKFILES.has(name) || parts.some((part) => GENERATED_DIRS.has(part));
}

export function buildChangeIndex(commits, fileCount) {
  const byFile = Array.from({ length: fileCount }, () => []);
  commits.forEach(({ f }, index) => {
    for (const [file] of f) {
      const indices = byFile[file];
      if (indices && indices.at(-1) !== index) indices.push(index);
    }
  });
  return byFile;
}

function boundary(indices, value, inclusive) {
  let lo = 0;
  let hi = indices.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (indices[mid] < value || (inclusive && indices[mid] === value)) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function findChangeNeighbors(indices, currentIndex) {
  return {
    previous: indices[boundary(indices, currentIndex, false) - 1] ?? null,
    next: indices[boundary(indices, currentIndex, true)] ?? null,
    first: indices[0] ?? null,
    last: indices.at(-1) ?? null,
    total: indices.length,
  };
}

export function getReviewHotspots(files, { excludeGenerated = false, query = '', limit = 10 } = {}) {
  const search = query.trim().toLowerCase();
  return files
    .map((file, i) => ({ ...file, i }))
    .filter((file) => {
      if (excludeGenerated && isGeneratedPath(file.path)) return false;
      if (search) return file.path.toLowerCase().includes(search);
      // Re-rank the remaining source files when the original top list was mostly generated files.
      return excludeGenerated ? file.commits > 0 : file.hot;
    })
    .sort((a, b) => b.churn - a.churn || a.i - b.i)
    .slice(0, limit);
}

export function countFileChangesThroughFrame(changeIndices, currentIndex) {
  return boundary(changeIndices, currentIndex, true);
}

export function getFileActivity(data, fileIndex, changeIndices, currentIndex, limit = 5, offset = 0) {
  const end = Math.max(0, countFileChangesThroughFrame(changeIndices, currentIndex) - offset);
  return changeIndices.slice(Math.max(0, end - limit), end).reverse().map((index) => {
    const { a, f, t } = data.commits[index];
    let added = 0;
    let deleted = 0;
    for (const [file, add, del] of f) {
      if (file !== fileIndex) continue;
      added += add;
      deleted += del;
    }
    return { index, t, author: data.authors[a] || 'Unknown author', added, deleted };
  });
}
