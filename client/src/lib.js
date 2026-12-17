import * as d3 from 'd3';
export const LANG = {
  js: '#f1e05a', jsx: '#f1e05a', mjs: '#f1e05a', ts: '#3b82f6', tsx: '#3b82f6',
  py: '#4b8bbe', go: '#00add8', rs: '#dea584', java: '#e76f00', c: '#9aa3b2',
  h: '#9aa3b2', cpp: '#f34b7d', cs: '#7bd88f', rb: '#cc342d', php: '#8892bf',
  html: '#e34c26', css: '#a855f7', scss: '#c6538c', md: '#7dd3fc', json: '#9ca3af',
  yml: '#9ca3af', yaml: '#9ca3af', sh: '#89e051', swift: '#fb923c', kt: '#a97bff',
};

export const colorFor = (path) => LANG[path.split('.').pop().toLowerCase()] || '#6b7390';

export const fmtDate = (t) =>
  new Date(t * 1000).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

export const clusterColor = (c) => (c < 0 ? '#4a5170' : d3.schemeTableau10[c % 10]);