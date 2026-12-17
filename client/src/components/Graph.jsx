import { useEffect, useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { colorFor, clusterColor } from '../lib.js';

const MAX_FILES = 1500;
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
  live.current = { selected, data, layout, idx, replay, colorMode };
  const tf = useRef(d3.zoomIdentity);

  // lets the page ask this component for a PNG of the canvas
  if (exportRef) {
    exportRef.current = (filename) =>
      canvas.current?.toBlob((blob) => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      });
  }

  useEffect(() => {
    const cv = canvas.current;
    const box = wrap.current;
    let w = 0;
    let h = 0;
    let raf;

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
        let r = n.r;
        let color = '#2b3354';
        if (n.kind === 'file') {
          const f = data.files[n.file];
          r = Math.min(12, 2 + Math.sqrt(s.lines[n.file]) * 0.12);
          color = colorMode === 'cluster' ? clusterColor(f.cluster) : colorFor(f.path);
        }
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();

        if (n.kind === 'file') {
          const age = idx - s.last[n.file];
          if (age >= 0 && age < pulseWindow) {
            ctx.strokeStyle = `rgba(255,255,255,${1 - age / pulseWindow})`;
            ctx.lineWidth = 1.5 / t.k;
            ctx.beginPath();
            ctx.arc(n.x, n.y, r + 2 + (age / pulseWindow) * 4, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (data.files[n.file].hot) {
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
          ctx.font = `${11 / t.k}px "Bricolage Grotesque", sans-serif`;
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
    <div ref={wrap} className="h-full w-full">
      <canvas ref={canvas} className="block" aria-label="Repository file graph" />
    </div>
  );
}