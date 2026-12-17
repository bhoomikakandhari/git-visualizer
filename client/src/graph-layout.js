import * as d3 from 'd3';

const MAX_FILES = 1500;

export function buildLayout(data, firstIdx, extraFile) {
  const root = { kind: 'folder', name: '', first: Infinity, children: [], dirs: new Map() };
  const order = data.files.map((_, i) => i).filter((i) => firstIdx[i] >= 0)
    .sort((a, b) => data.files[b].commits - data.files[a].commits || a - b).slice(0, MAX_FILES);
  if (Number.isInteger(extraFile) && firstIdx[extraFile] >= 0 && !order.includes(extraFile)) order.push(extraFile);
  for (const file of order) {
    const parts = data.files[file].path.split('/');
    const name = parts.pop();
    const first = firstIdx[file];
    let dir = root;
    dir.first = Math.min(dir.first, first);
    for (const segment of parts) {
      if (!dir.dirs.has(segment)) {
        const branch = { kind: 'folder', name: segment, first, children: [], dirs: new Map() };
        dir.dirs.set(segment, branch);
        dir.children.push(branch);
      }
      dir = dir.dirs.get(segment);
      dir.first = Math.min(dir.first, first);
    }
    dir.children.push({ kind: 'file', name, file, first });
  }
  const h = d3.hierarchy(root).sort((a, b) =>
    Number(a.data.kind === 'file') - Number(b.data.kind === 'file') || a.data.name.localeCompare(b.data.name, 'en'));
  // Keep the repository root centered, then branch downward by directory depth.
  d3.tree().nodeSize([30, 70]).separation((a, b) => a.parent === b.parent ? 1 : 1.35)(h);
  const nodes = h.descendants().map((n) => ({ x: n.x, y: n.y, depth: n.depth, ...n.data }));
  const items = new Map(h.descendants().map((n, i) => [n, nodes[i]]));
  const links = h.links().map(({ source, target }) => [items.get(source), items.get(target)]);
  const files = nodes.filter((n) => n.kind === 'file');
  const bounds = [d3.min(nodes, (n) => n.x), d3.max(nodes, (n) => n.x),
    d3.min(nodes, (n) => n.y), d3.max(nodes, (n) => n.y)];
  return { nodes, links, bounds, byFile: new Map(files.map((n) => [n.file, n])), tree: d3.quadtree().x((n) => n.x).y((n) => n.y).addAll(files) };
}

export function mapFit([x0, x1, , y1], width, height, overview = false) {
  const halfSpan = Math.max(Math.abs(x0), Math.abs(x1), 40);
  const fit = Math.max(.002, Math.min((width - 32) / (2 * halfSpan + 40), (height - 84) / (y1 + 36), 1.25));
  // Large trees start at a readable scale. Fit can still show the full overview.
  return { fit, scale: overview ? fit : Math.max(.62, fit) };
}
