import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { colorFor } from '../lib.js';

const MAX_FILES = 1500;
const GLYPHS = {
  file: 'M-.32-.47H.08L.34-.21V.4Q.34.47.27.47H-.27Q-.34.47-.34.4V-.4Q-.34-.47-.27-.47Z',
  folder: 'M-.48-.31Q-.48-.38-.4-.38H-.12L.02-.23H.4Q.48-.23.48-.15V.31Q.48.39.40.39H-.4Q-.48.39-.48.31Z',
};
const DETAILS = { file: 'M.06-.42V-.19H.30 M-.18.02H.18 M-.18.20H.13', folder: 'M-.41-.09H.41' };

function buildLayout(data, firstIdx) {
  const root = { kind: 'folder', name: '', first: Infinity, children: [], dirs: new Map() };
  const order = data.files.map((_, i) => i).filter((i) => firstIdx[i] >= 0)
    .sort((a, b) => data.files[b].commits - data.files[a].commits || a - b).slice(0, MAX_FILES);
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
  // Folder depth determines columns; leaves are grouped by their immediate parent.
  d3.tree().nodeSize([21, 92]).separation((a, b) => a.parent === b.parent ? 1 : 1.4)(h);
  const nodes = h.descendants().map((n) => ({ x: n.y, y: n.x, ...n.data }));
  const items = new Map(h.descendants().map((n, i) => [n, nodes[i]]));
  const links = h.links().map(({ source, target }) => [items.get(source), items.get(target)]);
  const files = nodes.filter((n) => n.kind === 'file');
  const bounds = [d3.min(nodes, (n) => n.x), d3.max(nodes, (n) => n.x),
    d3.min(nodes, (n) => n.y), d3.max(nodes, (n) => n.y)];
  return { nodes, links, bounds, tree: d3.quadtree().x((n) => n.x).y((n) => n.y).addAll(files) };
}

function glyph(ctx, paths, node, size, fill, strength) {
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.scale(size, size);
  ctx.translate(.04, .12);
  ctx.fillStyle = 'rgba(31,71,100,.20)';
  ctx.fill(paths.body);
  ctx.translate(-.04, -.12);
  ctx.fillStyle = fill;
  ctx.fill(paths.body);
  ctx.strokeStyle = strength ? '#0b4e70' : 'rgba(16,54,79,.72)';
  ctx.lineWidth = strength ? .095 : .055;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke(paths.body);
  ctx.stroke(paths.detail);
  ctx.restore();
}

export default function Graph({ data, replay, idx, selected, onSelect, labels }) {
  const canvas = useRef(null);
  const wrapper = useRef(null);
  const live = useRef({});
  const controls = useRef({});
  const layout = useMemo(() => buildLayout(data, replay.firstIdx), [data, replay.firstIdx]);
  useLayoutEffect(() => { live.current = { idx, selected, onSelect }; }, [idx, selected, onSelect]);

  useEffect(() => {
    const cv = canvas.current;
    const box = wrapper.current;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const paths = Object.fromEntries(Object.entries(GLYPHS).map(([key, path]) => [
      key, { body: new Path2D(path), detail: new Path2D(DETAILS[key]) },
    ]));
    let w = 0, h = 0, raf, hovered, hoverStart, layoutScale, lastDpr;
    let transform = d3.zoomIdentity;
    const behavior = d3.zoom().on('zoom', (event) => { transform = event.transform; });
    const sel = d3.select(cv).call(behavior).on('dblclick.zoom', null);
    const home = () => {
      const [x0, x1, y0, y1] = layout.bounds;
      // Start at a usable reading scale; zoom out to see the entire tree in giant repos.
      const fit = Math.min((w - 34) / (x1 - x0 + 90), (h - 86) / (y1 - y0 + 70), 1.4);
      layoutScale = Math.max(.08, fit);
      behavior.scaleExtent([Math.min(.045, Math.max(.002, fit)), 5]);
      sel.call(behavior.transform, d3.zoomIdentity.translate(w / 2, h / 2)
        .scale(layoutScale).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    };
    controls.current = { home, in: () => sel.call(behavior.scaleBy, 1.35), out: () => sel.call(behavior.scaleBy, 1 / 1.35) };
    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      if (w === box.clientWidth && h === box.clientHeight && dpr === lastDpr) return;
      w = box.clientWidth; h = box.clientHeight; lastDpr = dpr;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      home();
    };
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    fit();

    function hit(event) {
      const r = cv.getBoundingClientRect();
      const [x, y] = transform.invert([event.clientX - r.left, event.clientY - r.top]);
      const node = layout.tree.find(x, y, 12 / transform.k);
      return node && node.first <= live.current.idx ? node : null;
    }
    function onMove(event) {
      const next = hit(event);
      if (next !== hovered) { hovered = next; hoverStart = performance.now(); }
      cv.style.cursor = hovered ? 'pointer' : 'grab';
    }
    function onLeave() { hovered = null; }
    function onClick(event) {
      const node = hit(event);
      if (node) live.current.onSelect(node.file);
    }
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerleave', onLeave);
    cv.addEventListener('click', onClick);

    const curve = d3.linkHorizontal().context(ctx).x((n) => n.x).y((n) => n.y);
    let replayFrame, state, lastPaint;
    function draw(now) {
      raf = requestAnimationFrame(draw);
      const { idx: frame, selected: selectedFile } = live.current;
      const t = transform;
      const pulse = hovered && !motion?.matches ? Math.max(0, 1 - (now - hoverStart) / 220) : 0;
      const paintKey = [frame, selectedFile, hovered?.file, pulse, t.x, t.y, t.k, w, h, lastDpr].join('/');
      if (lastPaint === paintKey) return;
      lastPaint = paintKey;
      if (replayFrame !== frame) { state = replay.at(frame); replayFrame = frame; }
      ctx.setTransform(lastDpr, 0, 0, lastDpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (!w || !h) return;
      ctx.translate(t.x, t.y);
      ctx.scale(t.k, t.k);
      const visible = (n) => n.first <= frame;
      const within = (n) => {
        const [x, y] = t.apply([n.x, n.y]);
        return x > -35 && x < w + 35 && y > -30 && y < h + 30;
      };
      ctx.strokeStyle = 'rgba(41,101,135,.27)';
      ctx.lineWidth = .8 / t.k;
      ctx.beginPath();
      for (const [source, target] of layout.links) {
        if (visible(target)) curve({ source, target });
      }
      ctx.stroke();
      for (const n of layout.nodes) {
        if (!visible(n) || !within(n)) continue;
        const isFile = n.kind === 'file';
        const active = isFile && (n === hovered || n.file === selectedFile);
        const recent = isFile && state.last[n.file] === frame;
        const size = Math.min(20, Math.max(t.k < .18 ? 3 : 6, 11 * t.k)) / t.k * (active ? 1.22 + .13 * pulse : recent ? 1.13 : 1);
        glyph(ctx, paths[n.kind], n, size, active ? '#8ddcf3' : isFile ? colorFor(data.files[n.file].path) : '#92bcd7', active);
      }
      // Render the active file label in screen space so it stays small at every zoom.
      const label = hovered && visible(hovered) ? hovered : layout.nodes.find((n) => n.file === selectedFile);
      if (label && visible(label) && within(label)) {
        const [x, y] = t.apply([label.x, label.y]);
        ctx.setTransform(lastDpr, 0, 0, lastDpr, 0, 0);
        ctx.fillStyle = '#103b53';
        ctx.font = '600 12px "DM Sans", system-ui, sans-serif';
        ctx.save();
        ctx.shadowColor = '#f4fbff'; ctx.shadowBlur = 4;
        ctx.fillText(label.name, Math.max(6, Math.min(x + 13, w - ctx.measureText(label.name).width - 8)), Math.max(14, y - 9), Math.max(20, w - 20));
        ctx.restore();
      }
    }
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerleave', onLeave);
      cv.removeEventListener('click', onClick);
      sel.on('.zoom', null);
    };
  }, [layout, replay, data]);

  return (
    <div ref={wrapper} className="replay-graph relative h-full w-full">
      <canvas ref={canvas} className="block size-full touch-none" aria-label={labels.map} />
      <div className="replay-map-controls">
        <button type="button" className="replay-button replay-icon-button" aria-label={labels.zoomOut} onClick={() => controls.current.out?.()}>−</button>
        <button type="button" className="replay-button" onClick={() => controls.current.home?.()}>{labels.reset}</button>
        <button type="button" className="replay-button replay-icon-button" aria-label={labels.zoomIn} onClick={() => controls.current.in?.()}>+</button>
      </div>
    </div>
  );
}
