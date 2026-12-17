import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { colorFor, clusterColor } from '../lib.js';

const MAX_FILES = 1500;
const GLYPHS = {
  file: 'M-.32-.47H.08L.34-.21V.4Q.34.47.27.47H-.27Q-.34.47-.34.4V-.4Q-.34-.47-.27-.47Z',
  folder: 'M-.48-.31Q-.48-.38-.4-.38H-.12L.02-.23H.4Q.48-.23.48-.15V.31Q.48.39.40.39H-.4Q-.48.39-.48.31Z',
};
const GLYPH_DETAILS = {
  file: 'M.06-.42V-.19H.30 M-.18.02H.18 M-.18.20H.13',
  folder: 'M-.41-.09H.41',
};
const FOLDER_COLOR = '#8d93ad';

function drawGlyph(ctx, paths, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = 'rgba(0,0,0,.30)';
  ctx.translate(0, .1);
  ctx.fill(paths.body);
  ctx.translate(0, -.1);
  ctx.fillStyle = color;
  ctx.fill(paths.body);
  ctx.strokeStyle = 'rgba(14,18,32,.65)';
  ctx.lineWidth = .075;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(paths.detail);
  ctx.restore();
}

function GlyphLegend() {
  return (
    <ul aria-label="Map legend" className="pointer-events-none absolute bottom-3 left-3 flex gap-3 rounded-full border border-line bg-panel/90 px-3 py-1.5 text-xs text-mute">
      {Object.entries(GLYPHS).map(([kind, path]) => (
        <li key={kind} className="flex items-center gap-1.5">
          <svg aria-hidden="true" viewBox="-.55 -.55 1.1 1.1" className={`size-4 ${kind === 'file' ? 'text-ember' : 'text-mute'}`}>
            <path d={path} fill="currentColor" />
            <path d={GLYPH_DETAILS[kind]} fill="none" stroke="var(--color-ink)" strokeWidth=".075" />
          </svg>
          {kind === 'file' ? 'File' : 'Folder'}
        </li>
      ))}
    </ul>
  );
}
const parentOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '');

function buildLayout(data, firstIdx) {
  const order = data.files
    .map((_, i) => i)
    .filter((i) => firstIdx[i] >= 0)
    .sort((a, b) => data.files[b].commits - data.files[a].commits)
    .slice(0, MAX_FILES);

  const root = { id: '', kind: 'dir', r: 3, first: Infinity };
  const nodes = [root];
  const byId = new Map([['', root]]);
  const links = [];

  const ensureDir = (path) => {
    if (byId.has(path)) return byId.get(path);
    const parent = ensureDir(parentOf(path));
    const n = { id: path, kind: 'dir', r: 2.5, first: Infinity };
    nodes.push(n);
    byId.set(path, n);
    links.push({ source: parent.id, target: n.id });
    return n;
  };

  for (const fi of order) {
    const f = data.files[fi];
    const parent = ensureDir(parentOf(f.path));
    const n = { id: 'f:' + fi, kind: 'file', file: fi, r: 3, first: firstIdx[fi] };
    nodes.push(n);
    links.push({ source: parent.id, target: n.id });
    let p = parentOf(f.path);
    for (;;) {
      const d = byId.get(p);
      d.first = Math.min(d.first, n.first);
      if (p === '') break;
      p = parentOf(p);
    }
  }

  const sim = d3
    .forceSimulation(nodes)
    .force('link', d3.forceLink(links).id((d) => d.id).distance((l) => (l.target.kind === 'dir' ? 26 : 12)).strength(0.9))
    .force('charge', d3.forceManyBody().strength((d) => (d.kind === 'dir' ? -60 : -10)).distanceMax(250))
    .force('collide', d3.forceCollide((d) => (d.kind === 'file' ? 4 : d.r) + 0.8))
    .stop();
  for (let i = 0; i < 260; i++) sim.tick();

  const R = d3.max(nodes, (n) => Math.hypot(n.x, n.y)) || 100;
  const tree = d3.quadtree().x((n) => n.x).y((n) => n.y).addAll(nodes);
  const fileNode = new Map(nodes.filter((n) => n.kind === 'file').map((n) => [n.file, n]));
  return { nodes, links, R, tree, fileNode };
}

export default function Graph({ data, replay, idx, selected, onSelect, colorMode, exportRef }) {
  const canvas = useRef(null);
  const wrap = useRef(null);
  const layout = useMemo(() => buildLayout(data, replay.firstIdx), [data, replay.firstIdx]);
  const live = useRef({});
  const tf = useRef(d3.zoomIdentity);

  useLayoutEffect(() => {
    live.current = { selected, data, layout, idx, replay, colorMode };
  }, [selected, data, layout, idx, replay, colorMode]);

  // Let the page export the live canvas (including the glyphs) as a PNG.
  useEffect(() => {
    if (!exportRef) return;
    const exportPng = (filename) => canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    exportRef.current = exportPng;
    return () => {
      if (exportRef.current === exportPng) exportRef.current = null;
    };
  }, [exportRef]);

  useEffect(() => {
    const cv = canvas.current;
    const box = wrap.current;
    let w = 0;
    let h = 0;
    let raf;
    const paths = Object.fromEntries(Object.entries(GLYPHS).map(([kind, shape]) => [
      kind, { body: new Path2D(shape), detail: new Path2D(GLYPH_DETAILS[kind]) },
    ]));

    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      w = box.clientWidth;
      h = box.clientHeight;
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
    };

    const zoom = d3.zoom().scaleExtent([0.2, 12]).on('zoom', (e) => (tf.current = e.transform));
    const sel = d3.select(cv).call(zoom).on('dblclick.zoom', null);
    const home = () => {
      const k = Math.min(w, h) / 2 / (layout.R * 1.2 + 20);
      sel.call(zoom.transform, d3.zoomIdentity.translate(w / 2, h / 2).scale(k));
    };

    const ro = new ResizeObserver(() => {
      fit();
      home();
    });
    ro.observe(box);
    fit();
    home();

    const onClick = (e) => {
      const r = cv.getBoundingClientRect();
      const t = tf.current;
      const x = (e.clientX - r.left - t.x) / t.k;
      const y = (e.clientY - r.top - t.y) / t.k;
      const n = layout.tree.find(x, y, 14 / t.k);
      const now = live.current.idx;
      onSelect(n && n.kind === 'file' && n.first <= now ? n.file : null);
    };
    cv.addEventListener('click', onClick);

    const draw = (now) => {
      const { selected, data, layout, idx, replay, colorMode } = live.current;
      const s = replay.at(idx);
      const t = tf.current;
      const dpr = window.devicePixelRatio || 1;
      const ctx = cv.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#0e1220';
      ctx.fillRect(0, 0, w, h);
      ctx.translate(t.x, t.y);
      ctx.scale(t.k, t.k);

      const visible = (n) => n.first <= idx;
      const pulseWindow = Math.max(3, data.commits.length / 80);

      ctx.strokeStyle = 'rgba(160,170,210,0.13)';
      ctx.lineWidth = 0.6 / t.k;
      ctx.beginPath();
      for (const l of layout.links) {
        if (!visible(l.target)) continue;
        ctx.moveTo(l.source.x, l.source.y);
        ctx.lineTo(l.target.x, l.target.y);
      }
      ctx.stroke();

      for (const n of layout.nodes) {
        if (!visible(n)) continue;
        const file = n.kind === 'file' ? data.files[n.file] : null;
        const radius = file ? Math.min(12, 2 + Math.sqrt(s.lines[n.file]) * 0.12) : n.r;
        // Leave shapes recognizable when zoomed out without oversized marks at high zoom.
        const scale = Math.max(t.k, .001);
        const size = Math.max(8, Math.min(22, radius * 2.9 * scale)) / scale;
        const color = file
          ? (colorMode === 'cluster' ? clusterColor(file.cluster) : colorFor(file.path))
          : FOLDER_COLOR;
        drawGlyph(ctx, paths[n.kind === 'file' ? 'file' : 'folder'], n.x, n.y, size, color);

        if (file) {
          const r = size * .51;
          const age = idx - s.last[n.file];
          if (age >= 0 && age < pulseWindow) {
            ctx.strokeStyle = `rgba(255,255,255,${1 - age / pulseWindow})`;
            ctx.lineWidth = 1.5 / t.k;
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 2 + (age / pulseWindow) * 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (file.hot) {
            ctx.strokeStyle = '#ffb347';
            ctx.lineWidth = 1.2 / t.k;
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 1.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      // Contributor orbits
      const top = [...s.authorCommits.keys()]
        .filter((a) => s.authorCommits[a] > 0)
        .sort((a, b) => s.authorCommits[b] - s.authorCommits[a])
        .slice(0, 12);
      top.forEach((a, i) => {
        const ang = (i / top.length) * Math.PI * 2 + now * 0.00012;
        const rr = layout.R * 1.12 + (i % 2) * 14;
        const x = Math.cos(ang) * rr;
        const y = Math.sin(ang) * rr;
        const target = layout.fileNode.get(s.authorLast[a]);
        if (target && visible(target)) {
          ctx.strokeStyle = 'rgba(255,179,71,0.22)';
          ctx.lineWidth = 0.8 / t.k;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffb347';
        ctx.beginPath();
        ctx.arc(x, y, 2.5 + Math.sqrt(s.authorCommits[a]) * 0.35, 0, Math.PI * 2);
        ctx.fill();
        if (i < 5) {
          ctx.fillStyle = '#e9e5da';
          ctx.font = `${11 / t.k}px "Google Sans", ui-sans-serif, system-ui, sans-serif`;
          ctx.fillText(data.authors[a], x + 8 / t.k, y + 3 / t.k);
        }
      });

      if (selected != null) {
        const n = layout.nodes.find((q) => q.file === selected);
        if (n && visible(n)) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2 / t.k;
          ctx.beginPath();
          ctx.arc(n.x, n.y, 12 / Math.sqrt(t.k) + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cv.removeEventListener('click', onClick);
      sel.on('.zoom', null);
    };
  }, [layout, onSelect]);

  return (
    <div ref={wrap} className="relative h-full w-full">
      <canvas ref={canvas} className="block" aria-label="Repository map of file and folder changes" />
      <GlyphLegend />
    </div>
  );
}