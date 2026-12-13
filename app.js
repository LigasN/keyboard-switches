'use strict';

// ---------- config ----------
const FONT = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

const PRESETS = [
  { id: '8k',  label: '8K UHD: 7680 × 4320',        w: 7680, h: 4320 },
  { id: '4k',  label: '4K UHD: 3840 × 2160',        w: 3840, h: 2160 },
  { id: 'a1',  label: 'A1 @ 300 dpi: 9933 × 7016',  w: 9933, h: 7016, dpi: 300 },
  { id: 'a2',  label: 'A2 @ 300 dpi: 7016 × 4961',  w: 7016, h: 4961, dpi: 300 },
  { id: 'a3',  label: 'A3 @ 300 dpi: 4961 × 3508',  w: 4961, h: 3508, dpi: 300 },
  { id: 'a4',  label: 'A4 @ 300 dpi: 3508 × 2480',  w: 3508, h: 2480, dpi: 300 },
  { id: 'fhd', label: 'Full HD: 1920 × 1080',        w: 1920, h: 1080 },
  { id: 'custom', label: 'Custom size' },
];

const THEMES = {
  light: { bg: '#ffffff', card: '#f4f5f7', line: '#dde1e7', text: '#14161a', muted: '#5b6472', track: '#e3e6eb' },
  dark:  { bg: '#0f1115', card: '#181b22', line: '#2a2f3a', text: '#eef0f4', muted: '#9aa3b2', track: '#252a33' },
  // used automatically by the cyberpunk backgrounds: glassy cards with neon edges
  neon:  { bg: '#07060f', card: 'rgba(14, 11, 30, 0.80)', line: '#3b2d6e', text: '#f4f0ff', muted: '#a9a1d0', track: 'rgba(60, 45, 120, 0.55)', glow: true },
};
const CYBER_BACKGROUNDS = ['synthwave', 'circuit', 'rgb', 'rain'];

const TYPES = {
  linear:  { label: 'LINEAR',  color: '#d9434b' },
  tactile: { label: 'TACTILE', color: '#a8693a' },
  clicky:  { label: 'CLICKY',  color: '#2f6fde' },
};
const SILENT = { label: 'SILENT', color: '#7c5cd6' };
const UNKNOWN = { label: '?', color: '#8a929e' };

const SPEC_FIELDS = [
  { key: 'actuationForce', label: 'Actuation force',  unit: 'gf' },
  { key: 'tactileForce',   label: 'Tactile / click force', unit: 'gf' },
  { key: 'bottomOutForce', label: 'Bottom-out force',    unit: 'gf' },
  { key: 'preTravel',      label: 'Pre-travel',      unit: 'mm' },
  { key: 'totalTravel',    label: 'Total travel',  unit: 'mm' },
  { key: 'spring',         label: 'Spring' },
  { key: 'stem',           label: 'Stem' },
  { key: 'housing',        label: 'Housing' },
  { key: 'pins',           label: 'Pins' },
  { key: 'lifespan',       label: 'Lifespan' },
];
const CARD_FIELDS = ['actuationForce', 'bottomOutForce', 'preTravel', 'totalTravel', 'tactileForce', 'stem'];
const COMPARE_METRICS = ['actuationForce', 'bottomOutForce', 'preTravel', 'totalTravel'];

// ---------- state ----------
const $ = (id) => document.getElementById(id);
let switches = [];
const images = new Map(); // url -> HTMLImageElement | null
const saved = JSON.parse(localStorage.getItem('teeboo-switches') || '{}');
let selected = new Set(saved.selected || []);

// ---------- data ----------
async function loadSwitches() {
  setStatus('Loading switches…');
  const res = await fetch('api/switches', { cache: 'no-store' });
  if (!res.ok) throw new Error('No /api/switches. Start the project with start.bat (python server.py).');
  switches = await res.json();
  const known = new Set(switches.map((s) => s.folder));
  if (!saved.selected) selected = new Set(known);
  else selected = new Set([...selected].filter((f) => known.has(f)));
  await Promise.all(switches.flatMap((s) => [s.avatar, s.chart]).filter(Boolean).map(loadImage));
  buildPickers();
  const errors = switches.filter((s) => s.error).map((s) => `${s.folder}: ${s.error}`);
  setStatus(errors.length ? '⚠ ' + errors.join('\n') : `Loaded ${switches.length} switches.`, errors.length > 0);
}

function loadImage(url) {
  if (images.has(url)) return Promise.resolve(images.get(url));
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images.set(url, img); resolve(img); };
    img.onerror = () => { images.set(url, null); resolve(null); };
    img.src = url;
  });
}
const img = (url) => (url ? images.get(url) || null : null);

const typeOf = (s) => TYPES[String(s.type || '').toLowerCase()] || UNKNOWN;
const accentOf = (s) => s.accent || typeOf(s).color;
const specVal = (s, key) => (s.specs || {})[key];
const isEmpty = (v) => v === null || v === undefined || v === '';
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
function fmt(s, field) {
  const v = specVal(s, field.key);
  if (isEmpty(v)) return '—';
  if (field.unit && num(v) !== null && /^[\d.,\s]+$/.test(String(v))) return `${v} ${field.unit}`;
  return String(v);
}

// ---------- drawing helpers ----------
function setFont(ctx, size, weight = 400) { ctx.font = `${weight} ${size}px ${FONT}`; }

function fitFont(ctx, text, maxW, size, weight = 400) {
  setFont(ctx, size, weight);
  const w = ctx.measureText(text).width;
  if (w > maxW) { size *= maxW / w; setFont(ctx, size, weight); }
  return size;
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW || !line) line = t;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// Text in at most `maxLines` lines, shrunk until it fits the box.
function drawTextBlock(ctx, text, x, y, w, h, { size, weight = 700, color, maxLines = 2, align = 'left', lineHeight = 1.12 }) {
  let lines;
  for (let i = 0; i < 40; i++) {
    setFont(ctx, size, weight);
    lines = wrap(ctx, text, w);
    const tooWide = lines.some((l) => ctx.measureText(l).width > w);
    if (lines.length <= maxLines && lines.length * size * lineHeight <= h && !tooWide) break;
    size *= 0.92;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const ax = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
  lines.forEach((l, i) => ctx.fillText(l, ax, y + i * size * lineHeight));
  ctx.textAlign = 'left';
  return lines.length * size * lineHeight;
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
}

function drawContain(ctx, image, x, y, w, h) {
  const s = Math.min(w / image.naturalWidth, h / image.naturalHeight);
  const dw = image.naturalWidth * s, dh = image.naturalHeight * s;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function placeholder(ctx, x, y, w, h, label, T) {
  const m = Math.min(w, h);
  rrect(ctx, x, y, w, h, m * 0.06);
  ctx.save();
  ctx.setLineDash([m * 0.03, m * 0.02]);
  ctx.lineWidth = Math.max(1, m * 0.006);
  ctx.strokeStyle = T.muted;
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = T.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(ctx, label, w * 0.85, m * 0.08, 600);
  ctx.fillText(label, x + w / 2, y + h / 2);
  ctx.textAlign = 'left';
}

function drawAvatar(ctx, s, x, y, w, h, T) {
  const m = Math.min(w, h);
  const cx = x + w / 2, cy = y + h / 2;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, m * 0.55);
  g.addColorStop(0, hexA(accentOf(s), 0.28));
  g.addColorStop(1, hexA(accentOf(s), 0));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  const a = img(s.avatar);
  if (a) {
    // photos that keep their own background get rounded corners; cut-outs are unaffected
    const bx = x + m * 0.04, by = y + m * 0.04, bw = w - m * 0.08, bh = h - m * 0.08;
    const s = Math.min(bw / a.naturalWidth, bh / a.naturalHeight);
    const dw = a.naturalWidth * s, dh = a.naturalHeight * s;
    ctx.save();
    rrect(ctx, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh, Math.min(dw, dh) * 0.08);
    ctx.clip();
    drawContain(ctx, a, bx, by, bw, bh);
    ctx.restore();
  }
  else placeholder(ctx, cx - m * 0.4, cy - m * 0.4, m * 0.8, m * 0.8, 'avatar.png', T);
}

function drawChart(ctx, s, x, y, w, h, T) {
  const m = Math.min(w, h);
  const c = img(s.chart);
  if (!c) return placeholder(ctx, x, y, w, h, 'chart.png: force curve from the datasheet', T);
  rrect(ctx, x, y, w, h, m * 0.04);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = Math.max(1, m * 0.004);
  ctx.strokeStyle = T.line;
  ctx.stroke();
  const p = m * 0.04;
  drawContain(ctx, c, x + p, y + p, w - 2 * p, h - 2 * p);
}

function badges(s) {
  const b = [typeOf(s)];
  if (s.silent) b.push(SILENT);
  return b;
}

function drawBadges(ctx, s, x, y, h, maxW, align = 'left') {
  const list = badges(s);
  setFont(ctx, h * 0.55, 700);
  const pad = h * 0.5, gap = h * 0.3;
  const widths = list.map((b) => ctx.measureText(b.label).width + pad * 2);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (list.length - 1);
  let k = total > maxW ? maxW / total : 1;
  let cx = align === 'center' ? x + (maxW - total * k) / 2 : x;
  list.forEach((b, i) => {
    const bw = widths[i] * k;
    rrect(ctx, cx, y, bw, h, h / 2);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(ctx, h * 0.55 * k, 700);
    ctx.fillText(b.label, cx + bw / 2, y + h / 2 + h * 0.03);
    cx += bw + gap * k;
  });
  ctx.textAlign = 'left';
}

function drawSpecs(ctx, s, keys, x, y, w, h, cols, T) {
  const fields = keys.map((k) => SPEC_FIELDS.find((f) => f.key === k));
  const rows = Math.ceil(fields.length / cols);
  const cw = w / cols, chh = h / rows;
  fields.forEach((f, i) => {
    const cx = x + (i % cols) * cw, cy = y + Math.floor(i / cols) * chh;
    const ls = Math.min(chh * 0.3, cw * 0.1);
    const vs = Math.min(chh * 0.46, cw * 0.16);
    ctx.textBaseline = 'top';
    ctx.fillStyle = T.muted;
    fitFont(ctx, f.label.toUpperCase(), cw * 0.92, ls, 600);
    ctx.fillText(f.label.toUpperCase(), cx, cy + chh * 0.08);
    const v = fmt(s, f);
    const vy = cy + chh * 0.08 + ls * 1.35;
    setFont(ctx, vs, 700);
    if (ctx.measureText(v).width > cw * 0.92 * 1.5) {
      // long text values (stem, housing…) wrap onto two lines instead of shrinking to nothing
      drawTextBlock(ctx, v, cx, vy, cw * 0.92, cy + chh - vy, { size: vs * 0.8, color: T.text, maxLines: 2, lineHeight: 1.08 });
    } else {
      ctx.fillStyle = v === '—' ? T.muted : T.text;
      fitFont(ctx, v, cw * 0.92, vs, 700);
      ctx.fillText(v, cx, vy);
    }
  });
}

function hexA(hex, a) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawHeader(ctx, x, y, w, h, T, title, right) {
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = T.text;
  fitFont(ctx, title, w * 0.7, h * 0.62, 800);
  if (T.glow) {
    ctx.save();
    ctx.shadowColor = '#ff2bd6';
    ctx.shadowBlur = h * 0.35;
    ctx.fillText(title, x, y + h * 0.7);
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = h * 0.12;
    ctx.fillText(title, x, y + h * 0.7);
    ctx.restore();
  }
  ctx.fillText(title, x, y + h * 0.7);
  ctx.fillStyle = T.muted;
  setFont(ctx, h * 0.24, 500);
  ctx.textAlign = 'right';
  ctx.fillText(right, x + w, y + h * 0.7);
  ctx.textAlign = 'left';
  ctx.fillStyle = T.line;
  ctx.fillRect(x, y + h * 0.92, w, Math.max(1, h * 0.03));
}

function drawLegend(ctx, x, y, h, T) {
  setFont(ctx, h * 0.6, 600);
  ctx.textBaseline = 'middle';
  let cx = x;
  for (const t of [...Object.values(TYPES), SILENT]) {
    ctx.fillStyle = t.color;
    ctx.beginPath();
    ctx.arc(cx + h * 0.35, y + h / 2, h * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = T.muted;
    ctx.fillText(t.label, cx + h, y + h / 2);
    cx += h * 1.6 + ctx.measureText(t.label).width;
  }
}

const today = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

// Documentation links: the "docs" field in switch.json (a string or a list).
const docLinks = (s) => [].concat(s.docs || []).filter(Boolean).map(String);
const shortUrl = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

function drawDocLine(ctx, docs, x, y, w, h, T, prefix = 'Datasheet: ') {
  const text = prefix + docs.map(shortUrl).join('  ·  ');
  ctx.fillStyle = T.muted;
  ctx.textBaseline = 'top';
  fitFont(ctx, text, w, h, 500);
  ctx.fillText(text, x, y);
}

// ---------- layout: poster with cards ----------
function drawCard(ctx, s, x, y, w, h, T) {
  const m = Math.min(w, h);
  rrect(ctx, x, y, w, h, m * 0.05);
  ctx.fillStyle = T.card;
  ctx.fill();
  ctx.lineWidth = Math.max(1, m * 0.004);
  ctx.strokeStyle = T.line;
  ctx.stroke();
  if (T.glow) {
    // neon edge in the switch's colour
    ctx.save();
    rrect(ctx, x, y, w, h, m * 0.05);
    glowStroke(ctx, accentOf(s), m * 0.05, Math.max(1, m * 0.006), 0.9);
    ctx.stroke();
    ctx.restore();
  }
  // type colour strip
  ctx.save();
  rrect(ctx, x, y, w, h, m * 0.05);
  ctx.clip();
  ctx.fillStyle = accentOf(s);
  ctx.fillRect(x, y, w, m * 0.018);
  ctx.restore();

  const p = m * 0.06;
  const ix = x + p, iy = y + p, iw = w - 2 * p;
  let ih = h - 2 * p;
  const docs = docLinks(s);
  if (docs.length) {
    const fh = Math.min(ih * 0.045, iw * 0.03);
    drawDocLine(ctx, docs, ix, y + h - p * 0.55 - fh, iw, fh, T);
    ih -= fh + p * 0.15;
  }

  // the same content as the single switch card: avatar, name, maker, badges, notes, chart, every spec
  const fields = specFields(s);
  if (w / h > 0.95) {
    // wide card: left column identity + notes, right column chart + specs
    const lw = iw * 0.34, gap = p * 0.8;
    let cy = iy;
    drawAvatar(ctx, s, ix, cy, lw, ih * 0.4, T);
    cy += ih * 0.42;
    cy += drawIdentity(ctx, s, ix, cy, lw, ih, T);
    if (s.notes) drawNotes(ctx, s.notes, ix, cy, lw, iy + ih - cy, ih * 0.03, T);
    const rx = ix + lw + gap, rw = iw - lw - gap;
    const chartH = ih * 0.48;
    drawChart(ctx, s, rx, iy, rw, chartH, T);
    drawSpecs(ctx, s, fields, rx, iy + chartH + ih * 0.03, rw, ih - chartH - ih * 0.03, 3, T);
  } else {
    let cy = iy;
    drawAvatar(ctx, s, ix, cy, iw, ih * 0.2, T);
    cy += ih * 0.21;
    cy += drawIdentity(ctx, s, ix, cy, iw, ih * 0.75, T, 'center');
    const chartH = ih * 0.26;
    drawChart(ctx, s, ix, cy, iw, chartH, T);
    cy += chartH + ih * 0.02;
    const rows = Math.ceil(fields.length / 3);
    const sh = Math.min(ih * 0.065 * rows, iy + ih - cy);
    drawSpecs(ctx, s, fields, ix, cy, iw, sh, 3, T);
    cy += sh + ih * 0.01;
    if (s.notes && iy + ih - cy > ih * 0.04) drawNotes(ctx, s.notes, ix, cy, iw, iy + ih - cy, ih * 0.024, T);
  }
}

// every spec that has a value, plus the core ones (shown as "—" when missing)
const specFields = (s) => SPEC_FIELDS.filter((f) => !isEmpty(specVal(s, f.key)) || CARD_FIELDS.includes(f.key)).map((f) => f.key);

// name, manufacturer and badges; returns the height used
function drawIdentity(ctx, s, x, y, w, h, T, align = 'left') {
  let cy = y;
  cy += drawTextBlock(ctx, s.name, x, cy, w, h * 0.17, { size: h * 0.075, color: T.text, align, maxLines: 2 }) + h * 0.008;
  if (s.manufacturer) {
    ctx.fillStyle = T.muted;
    ctx.textBaseline = 'top';
    ctx.textAlign = align;
    fitFont(ctx, s.manufacturer, w, h * 0.036, 500);
    ctx.fillText(s.manufacturer, align === 'center' ? x + w / 2 : x, cy);
    ctx.textAlign = 'left';
    cy += h * 0.05;
  }
  const bh = h * 0.045;
  drawBadges(ctx, s, x, cy, bh, w, align);
  return cy + bh + h * 0.03 - y;
}

function drawNotes(ctx, text, x, y, w, h, size, T) {
  drawTextBlock(ctx, text, x, y, w, h, { size, weight: 400, color: T.muted, maxLines: 30, lineHeight: 1.3 });
}

function bestGrid(n, gw, gh, gap, aspect) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const cw = (gw - gap * (cols - 1)) / cols;
    const ch = (gh - gap * (rows - 1)) / rows;
    const score = Math.min(cw, ch * aspect); // how big a card with the target aspect ratio would be
    if (!best || score > best.score) best = { cols, rows, cw, ch, score };
  }
  return best;
}

function renderPoster(ctx, W, H, T, list, opts) {
  const u = Math.min(W, H) / 100;
  const m = u * 4;
  drawHeader(ctx, m, m * 0.7, W - 2 * m, u * 9, T, opts.title, `${list.length} switches · ${today()}`);
  const top = m * 0.7 + u * 11.5;
  const legendH = u * 2;
  const gw = W - 2 * m, gh = H - top - m - legendH * 2;
  if (!list.length) return emptyMsg(ctx, W, H, T);
  const gap = u * 1.6;
  const g = bestGrid(list.length, gw, gh, gap, 0.62);
  // don't stretch cards that would come out very wide
  const cw = Math.min(g.cw, g.ch * 2.4);
  const offX = m + (gw - (cw * g.cols + gap * (g.cols - 1))) / 2;
  list.forEach((s, i) => {
    const c = i % g.cols, r = Math.floor(i / g.cols);
    // centre the last, incomplete row
    const inRow = r === g.rows - 1 ? list.length - r * g.cols : g.cols;
    const rowOff = ((g.cols - inRow) * (cw + gap)) / 2;
    drawCard(ctx, s, offX + rowOff + c * (cw + gap), top + r * (g.ch + gap), cw, g.ch, T);
  });
  drawLegend(ctx, m, H - m * 0.5 - legendH, legendH, T);
}

// ---------- layout: comparison chart ----------
function renderCompare(ctx, W, H, T, list, opts) {
  const u = Math.min(W, H) / 100;
  const m = u * 4;
  drawHeader(ctx, m, m * 0.7, W - 2 * m, u * 9, T, opts.title, `spec comparison · ${today()}`);
  if (!list.length) return emptyMsg(ctx, W, H, T);
  const top = m * 0.7 + u * 11.5;
  const legendH = u * 2;
  const gw = W - 2 * m, gh = H - top - m - legendH * 2;
  const gap = u * 2;
  const landscape = W >= H;
  const cols = landscape ? 2 : 1, rows = landscape ? 2 : 4;
  const pw = (gw - gap * (cols - 1)) / cols, ph = (gh - gap * (rows - 1)) / rows;
  COMPARE_METRICS.forEach((key, i) => {
    const px = m + (i % cols) * (pw + gap), py = top + Math.floor(i / cols) * (ph + gap);
    drawMetricPanel(ctx, list, SPEC_FIELDS.find((f) => f.key === key), px, py, pw, ph, T);
  });
  drawLegend(ctx, m, H - m * 0.5 - legendH, legendH, T);
}

function drawMetricPanel(ctx, list, field, x, y, w, h, T) {
  const mm = Math.min(w, h);
  rrect(ctx, x, y, w, h, mm * 0.04);
  ctx.fillStyle = T.card;
  ctx.fill();
  const p = mm * 0.06;
  const ix = x + p, iw = w - 2 * p;
  const th = h * 0.11;
  ctx.fillStyle = T.text;
  ctx.textBaseline = 'top';
  fitFont(ctx, `${field.label} (${field.unit})`, iw, th * 0.75, 700);
  ctx.fillText(`${field.label} (${field.unit})`, ix, y + p * 0.8);
  const vals = list.map((s) => num(specVal(s, field.key)));
  const max = Math.max(...vals.filter((v) => v !== null), 0);
  const by = y + p * 0.8 + th * 1.15, bh = y + h - p * 0.8 - by;
  const rh = bh / list.length;
  const nameW = iw * 0.34, avW = Math.min(rh * 0.9, iw * 0.06);
  const trackX = ix + avW * 1.25 + nameW, trackW = iw - (trackX - ix) - iw * 0.11;
  list.forEach((s, i) => {
    const ry = by + i * rh, cy = ry + rh / 2;
    const a = img(s.avatar);
    if (a) drawContain(ctx, a, ix, cy - avW / 2, avW, avW);
    else { ctx.fillStyle = accentOf(s); ctx.beginPath(); ctx.arc(ix + avW / 2, cy, avW * 0.3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = T.text;
    ctx.textBaseline = 'middle';
    fitFont(ctx, s.name, nameW * 0.95, rh * 0.36, 600);
    ctx.fillText(s.name, ix + avW * 1.25, cy);
    const barH = rh * 0.5;
    rrect(ctx, trackX, cy - barH / 2, trackW, barH, barH / 2);
    ctx.fillStyle = T.track;
    ctx.fill();
    const v = vals[i];
    setFont(ctx, rh * 0.36, 700);
    if (v === null || max === 0) {
      ctx.fillStyle = T.muted;
      ctx.fillText('no data', trackX + barH * 0.6, cy);
      return;
    }
    const bw = Math.max(barH, (trackW * v) / (max * 1.05));
    rrect(ctx, trackX, cy - barH / 2, bw, barH, barH / 2);
    ctx.fillStyle = accentOf(s);
    ctx.fill();
    ctx.fillStyle = T.text;
    ctx.fillText(String(v), trackX + bw + barH * 0.4, cy);
  });
}

// ---------- layout: single switch card ----------
function renderSingle(ctx, W, fullH, T, s) {
  if (!s) return emptyMsg(ctx, W, fullH, T);
  const u = Math.min(W, fullH) / 100;
  const m = u * 5;
  ctx.fillStyle = accentOf(s);
  ctx.fillRect(0, 0, W, u * 1.2);
  // datasheet links strip at the very bottom; the rest of the layout ends above it
  const docs = docLinks(s);
  const H = docs.length ? fullH - u * 4 : fullH;
  if (docs.length) {
    ctx.fillStyle = T.line;
    ctx.fillRect(m, fullH - m - u * 3, W - 2 * m, Math.max(1, u * 0.12));
    drawDocLine(ctx, docs, m, fullH - m - u * 2.1, W - 2 * m, u * 2, T);
  }
  const filled = specFields(s);

  if (W >= H) {
    const lw = (W - 2 * m) * 0.36;
    drawAvatar(ctx, s, m, m, lw, (H - 2 * m) * 0.6, T);
    let cy = m + (H - 2 * m) * 0.63;
    cy += drawTextBlock(ctx, s.name, m, cy, lw, u * 16, { size: u * 7, color: T.text, maxLines: 2 }) + u * 1;
    if (s.manufacturer) {
      ctx.fillStyle = T.muted; ctx.textBaseline = 'top'; setFont(ctx, u * 3, 500);
      ctx.fillText(s.manufacturer, m, cy); cy += u * 4.5;
    }
    drawBadges(ctx, s, m, cy, u * 3.6, lw);
    cy += u * 5.5;
    if (s.notes) drawTextBlock(ctx, s.notes, m, cy, lw, H - m - cy, { size: u * 2.4, weight: 400, color: T.muted, maxLines: 8, lineHeight: 1.3 });
    const rx = m + lw + m, rw = W - rx - m;
    const chartH = (H - 2 * m) * 0.62;
    drawChart(ctx, s, rx, m, rw, chartH, T);
    drawSpecs(ctx, s, filled, rx, m + chartH + u * 3, rw, H - 2 * m - chartH - u * 3, 4, T);
  } else {
    const iw = W - 2 * m;
    let cy = m;
    drawAvatar(ctx, s, m, cy, iw, H * 0.28, T);
    cy += H * 0.29;
    cy += drawTextBlock(ctx, s.name, m, cy, iw, u * 16, { size: u * 8, color: T.text, align: 'center' }) + u;
    drawBadges(ctx, s, m, cy, u * 4, iw, 'center');
    cy += u * 7;
    const chartH = H * 0.3;
    drawChart(ctx, s, m, cy, iw, chartH, T);
    cy += chartH + u * 3;
    drawSpecs(ctx, s, filled, m, cy, iw, H - m - cy, 3, T);
  }
}

function emptyMsg(ctx, W, H, T) {
  ctx.fillStyle = T.muted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  setFont(ctx, Math.min(W, H) * 0.04, 600);
  ctx.fillText('No switches selected', W / 2, H / 2);
  ctx.textAlign = 'left';
}

// ---------- backgrounds ----------
// Procedural, so they are drawn at the target resolution and stay sharp at any size.
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawBackground(ctx, W, H, T, style, accents) {
  ctx.fillStyle = T.bg;
  ctx.fillRect(0, 0, W, H);
  const u = Math.min(W, H) / 100;
  const dark = T === THEMES.dark;
  const rand = rng(1337);

  if (style === 'aurora') {
    // soft glows in the switches' colours
    const n = Math.max(4, accents.length);
    for (let i = 0; i < n; i++) {
      const c = accents[i % accents.length];
      const x = W * (0.05 + rand() * 0.9), y = H * (0.05 + rand() * 0.9);
      const r = Math.max(W, H) * (0.25 + rand() * 0.25);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, hexA(c, dark ? 0.28 : 0.2));
      g.addColorStop(1, hexA(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
  } else if (style === 'keycaps') {
    // tilted field of keycap outlines, a few tinted with switch colours
    const size = u * 7, step = u * 8.2;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-0.21);
    const span = Math.hypot(W, H) / 2 + step;
    ctx.lineWidth = Math.max(1, u * 0.12);
    for (let gy = -span; gy < span; gy += step) {
      const row = Math.round(gy / step);
      for (let gx = -span + (row % 2) * step * 0.5; gx < span; gx += step) {
        const k = rand();
        rrect(ctx, gx, gy, size, size, size * 0.18);
        if (k < 0.12) {
          ctx.fillStyle = hexA(accents[Math.floor(rand() * accents.length)], dark ? 0.22 : 0.14);
          ctx.fill();
        }
        ctx.strokeStyle = hexA(dark ? '#ffffff' : '#000000', dark ? 0.06 : 0.05);
        ctx.stroke();
        // inner top surface of the keycap
        rrect(ctx, gx + size * 0.16, gy + size * 0.1, size * 0.68, size * 0.62, size * 0.12);
        ctx.stroke();
      }
    }
    ctx.restore();
  } else if (style === 'blueprint') {
    // engineering-drawing grid, like a switch datasheet
    const minor = u * 2, major = minor * 5;
    const ink = dark ? '#7fb0ff' : '#2f6fde';
    ctx.strokeStyle = hexA(ink, dark ? 0.08 : 0.07);
    ctx.lineWidth = Math.max(1, u * 0.05);
    ctx.beginPath();
    for (let x = 0; x <= W; x += minor) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += minor) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    ctx.strokeStyle = hexA(ink, dark ? 0.16 : 0.13);
    ctx.lineWidth = Math.max(1, u * 0.1);
    ctx.beginPath();
    for (let x = 0; x <= W; x += major) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += major) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  } else if (style === 'synthwave') {
    drawSynthwave(ctx, W, H, u, rand);
  } else if (style === 'circuit') {
    drawCircuit(ctx, W, H, u, rand, accents);
  } else if (style === 'rgb') {
    drawRgbGlow(ctx, W, H, u);
  } else if (style === 'rain') {
    drawDataRain(ctx, W, H, u, rand);
  }

  if (style && style !== 'plain') {
    // gentle vignette so the edges don't compete with the cards
    const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    v.addColorStop(0, hexA(T.bg, 0));
    v.addColorStop(1, hexA(T.bg, 0.55));
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- cyberpunk backgrounds ----------
const NEON = ['#ff2bd6', '#00e5ff', '#8a5cff', '#39ff88', '#ffd319'];

function glowStroke(ctx, color, blur, width, alpha = 1) {
  ctx.strokeStyle = hexA(color, alpha);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.lineWidth = width;
}

// retro-futurist sunset over a neon grid floor
function drawSynthwave(ctx, W, H, u, rand) {
  const horizon = H * 0.58;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#07041a');
  sky.addColorStop(0.65, '#1d0838');
  sky.addColorStop(1, '#4a0f5e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);
  const floor = ctx.createLinearGradient(0, horizon, 0, H);
  floor.addColorStop(0, '#1a0630');
  floor.addColorStop(1, '#05020d');
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizon, W, H - horizon);

  for (let i = 0; i < 260; i++) { // stars
    ctx.fillStyle = `rgba(255,255,255,${0.2 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * horizon * 0.9, u * (0.04 + rand() * 0.12), 0, Math.PI * 2);
    ctx.fill();
  }

  // striped sun
  const r = Math.min(W, H) * 0.3, cx = W / 2, cy = horizon - r * 0.35;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, horizon);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, cy - r, 0, cy + r);
  sun.addColorStop(0, '#ffd319');
  sun.addColorStop(0.5, '#ff2975');
  sun.addColorStop(1, '#8c1eff');
  ctx.globalAlpha = 0.75;
  ctx.shadowColor = '#ff2975';
  ctx.shadowBlur = r * 0.35;
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 7; k++) {
    const t = k / 7;
    const y = cy + r * (0.05 + t * 0.95);
    ctx.fillRect(cx - r, y, r * 2, r * (0.02 + t * 0.07));
  }
  ctx.restore();
  // refill the cut stripes with the sky colour
  ctx.save();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizon);
  ctx.restore();

  // perspective grid
  ctx.save();
  glowStroke(ctx, '#ff2bd6', u * 0.8, Math.max(1, u * 0.14), 0.75);
  ctx.beginPath();
  for (let i = 1; i <= 18; i++) {
    const t = i / 18;
    const y = horizon + (H - horizon) * t * t;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  for (let i = -24; i <= 24; i++) {
    ctx.moveTo(cx + i * u * 1.2, horizon);
    ctx.lineTo(cx + i * W * 0.09, H);
  }
  ctx.stroke();
  glowStroke(ctx, '#00e5ff', u * 1.2, Math.max(1, u * 0.2), 0.9);
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(W, horizon);
  ctx.stroke();
  ctx.restore();
}

// glowing PCB traces with vias and pads
function drawCircuit(ctx, W, H, u, rand, accents) {
  ctx.fillStyle = '#04070f';
  ctx.fillRect(0, 0, W, H);
  const step = u * 2.4;
  const colors = [...NEON.slice(0, 3), ...accents];
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1]];
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const traces = Math.round((W * H) / (step * step) / 14);
  for (let t = 0; t < traces; t++) {
    const color = colors[Math.floor(rand() * colors.length)];
    const bright = rand() < 0.25;
    glowStroke(ctx, color, bright ? u * 0.9 : u * 0.3, Math.max(1, u * (bright ? 0.18 : 0.11)), bright ? 0.85 : 0.28);
    let x = Math.round((rand() * W) / step) * step;
    let y = Math.round((rand() * H) / step) * step;
    let [dx, dy] = dirs[Math.floor(rand() * 4)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 2 + Math.floor(rand() * 4);
    for (let s = 0; s < segs; s++) {
      const len = (1 + Math.floor(rand() * 5)) * step;
      x += dx * len;
      y += dy * len;
      ctx.lineTo(x, y);
      // turn by 45° left or right, like routed traces
      const i = dirs.findIndex((d) => d[0] === dx && d[1] === dy);
      [dx, dy] = rand() < 0.5 ? dirs[(i + 1) % 4] || dirs[0] : dirs[(i + 3) % 4] || dirs[1];
    }
    ctx.stroke();
    ctx.fillStyle = hexA(color, bright ? 0.95 : 0.4);
    ctx.beginPath();
    ctx.arc(x, y, u * (bright ? 0.35 : 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  // a few via rings
  for (let i = 0; i < traces / 6; i++) {
    const color = colors[Math.floor(rand() * colors.length)];
    glowStroke(ctx, color, u * 0.5, Math.max(1, u * 0.1), 0.5);
    ctx.beginPath();
    ctx.arc(Math.round((rand() * W) / step) * step, Math.round((rand() * H) / step) * step, u * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// RGB underglow like a lit keyboard: rainbow light bleeding from the top and bottom edges
function drawRgbGlow(ctx, W, H, u) {
  ctx.fillStyle = '#06050c';
  ctx.fillRect(0, 0, W, H);
  const band = (y0, h, flip) => {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `hsla(${(i * 30 + (flip ? 180 : 0)) % 360}, 100%, 58%, 0.55)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, y0, W, h);
    const fade = ctx.createLinearGradient(0, y0, 0, y0 + h);
    fade.addColorStop(flip ? 0 : 1, 'rgba(6,5,12,0)');
    fade.addColorStop(flip ? 1 : 0, 'rgba(6,5,12,1)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, y0, W, h);
  };
  band(0, H * 0.32, true);
  band(H * 0.62, H * 0.38, false);
  // diagonal light streaks
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const x = W * (i / 6 + 0.05);
    const g = ctx.createLinearGradient(x, 0, x + W * 0.25, H);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, `hsla(${i * 60}, 100%, 60%, 0.07)`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + u * 6, 0);
    ctx.lineTo(x + W * 0.25 + u * 6, H);
    ctx.lineTo(x + W * 0.25, H);
    ctx.fill();
  }
  ctx.restore();
  // scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < H; y += u * 0.5) ctx.fillRect(0, y, W, Math.max(1, u * 0.12));
}

// falling columns of glyphs
function drawDataRain(ctx, W, H, u, rand) {
  ctx.fillStyle = '#020806';
  ctx.fillRect(0, 0, W, H);
  const glyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF<>{}[]=+*';
  const size = u * 1.5, colW = size * 1.15;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  setFont(ctx, size, 600);
  for (let x = colW / 2; x < W; x += colW) {
    const streams = 1 + Math.floor(rand() * 2);
    for (let k = 0; k < streams; k++) {
      const len = 6 + Math.floor(rand() * 22);
      const head = rand() * (H + len * size);
      const hue = rand() < 0.8 ? '#39ff88' : '#00e5ff';
      for (let i = 0; i < len; i++) {
        const y = head - i * size;
        if (y < -size || y > H) continue;
        const a = i === 0 ? 1 : Math.max(0, 0.75 - i / len);
        ctx.fillStyle = i === 0 ? '#e9fff2' : hexA(hue, a * 0.6);
        ctx.shadowColor = hue;
        ctx.shadowBlur = i === 0 ? size * 0.8 : 0;
        ctx.fillText(glyphs[Math.floor(rand() * glyphs.length)], x, y);
      }
    }
  }
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
}

// ---------- main render ----------
function render(ctx, W, H, opts) {
  const T = CYBER_BACKGROUNDS.includes(opts.bg) ? THEMES.neon : THEMES[opts.theme] || THEMES.light;
  const list = switches.filter((s) => selected.has(s.folder));
  const single = switches.find((s) => s.folder === opts.single);
  const accents = (opts.layout === 'single' && single ? [single] : list).map(accentOf);
  drawBackground(ctx, W, H, T, opts.bg, accents.length ? accents : ['#2f6fde']);
  if (opts.layout === 'compare') renderCompare(ctx, W, H, T, list, opts);
  else if (opts.layout === 'single') renderSingle(ctx, W, H, T, switches.find((s) => s.folder === opts.single));
  else renderPoster(ctx, W, H, T, list, opts);
}

function getOpts() {
  const preset = PRESETS.find((p) => p.id === $('preset').value) || PRESETS[0];
  let w = preset.id === 'custom' ? +$('cw').value : preset.w;
  let h = preset.id === 'custom' ? +$('ch').value : preset.h;
  w = Math.max(200, Math.min(16384, Math.round(w || 0)));
  h = Math.max(200, Math.min(16384, Math.round(h || 0)));
  const portrait = $('orient').value === 'portrait';
  if ((portrait && w > h) || (!portrait && h > w)) [w, h] = [h, w];
  return {
    W: w, H: h,
    dpi: Math.max(72, +$('dpi').value || 300),
    title: $('title').value.trim() || 'Teeboo Switches',
    layout: $('layout').value,
    single: $('single').value,
    theme: $('theme').value,
    bg: $('bg').value,
    preset: preset.id,
    orient: $('orient').value,
  };
}

function persist() {
  const o = getOpts();
  localStorage.setItem('teeboo-switches', JSON.stringify({
    selected: [...selected], title: o.title, layout: o.layout, single: o.single, theme: o.theme, bg: o.bg,
    preset: o.preset, orient: o.orient, dpi: o.dpi, cw: $('cw').value, ch: $('ch').value,
  }));
}

let raf = 0;
function refresh() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    const o = getOpts();
    $('customWrap').hidden = o.preset !== 'custom';
    $('singleWrap').hidden = o.layout !== 'single';
    $('exportAll').hidden = o.layout !== 'single';
    $('pickWrap').hidden = o.layout === 'single';
    const cmW = ((o.W / o.dpi) * 2.54).toFixed(1), cmH = ((o.H / o.dpi) * 2.54).toFixed(1);
    $('info').textContent = `${o.W} × ${o.H} px · ${(o.W * o.H / 1e6).toFixed(1)} Mpx · print ${cmW} × ${cmH} cm at ${o.dpi} dpi`;

    const stage = document.querySelector('.stage');
    const sw = stage.clientWidth - 48, sh = stage.clientHeight - 48;
    const k = Math.min(sw / o.W, sh / o.H);
    const cssW = Math.floor(o.W * k), cssH = Math.floor(o.H * k);
    const dpr = window.devicePixelRatio || 1;
    const cv = $('preview');
    cv.style.width = cssW + 'px';
    cv.style.height = cssH + 'px';
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    render(cv.getContext('2d'), cv.width, cv.height, o);
    persist();
  });
}

// ---------- export ----------
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Inserts a pHYs chunk so print software knows the DPI (e.g. 300 dpi → correct size in cm).
async function withDpi(blob, dpi) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));
  const ihdrEnd = 8 + 4 + 4 + 13 + 4;
  return new Blob([buf.subarray(0, ihdrEnd), chunk, buf.subarray(ihdrEnd)], { type: 'image/png' });
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const slug = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function exportOne(o, name) {
  const cv = document.createElement('canvas');
  cv.width = o.W;
  cv.height = o.H;
  const ctx = cv.getContext('2d');
  if (!ctx) throw new Error('The browser could not create a canvas this large.');
  render(ctx, o.W, o.H, o);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  cv.width = cv.height = 0; // free memory
  if (!blob) throw new Error('Could not encode the PNG (size too large?).');
  download(await withDpi(blob, o.dpi), name);
}

async function runExport(all) {
  const o = getOpts();
  const buttons = [$('export'), $('exportAll')];
  buttons.forEach((b) => (b.disabled = true));
  try {
    const dims = `${o.W}x${o.H}-${o.dpi}dpi`;
    if (all) {
      const list = switches.filter((s) => selected.has(s.folder));
      for (const [i, s] of list.entries()) {
        setStatus(`Rendering ${i + 1}/${list.length}: ${s.name}…`);
        await new Promise((r) => setTimeout(r, 30));
        await exportOne({ ...o, single: s.folder }, `switch-${slug(s.name)}-${dims}.png`);
      }
    } else {
      setStatus(`Rendering ${o.W} × ${o.H}…`);
      await new Promise((r) => setTimeout(r, 30));
      const what = o.layout === 'single' ? `switch-${slug(switches.find((s) => s.folder === o.single)?.name || 'none')}` : `switches-${o.layout}`;
      await exportOne(o, `${what}-${dims}.png`);
    }
    setStatus('Done. The file is in your Downloads folder.');
  } catch (e) {
    setStatus('⚠ ' + e.message, true);
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

// ---------- UI ----------
function setStatus(text, warn = false) {
  $('status').textContent = text;
  $('status').classList.toggle('warn', warn);
}

function buildPickers() {
  const pick = $('pick');
  pick.innerHTML = '';
  const single = $('single');
  const prev = single.value || saved.single;
  single.innerHTML = '';
  for (const s of switches) {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selected.has(s.folder);
    cb.onchange = () => { cb.checked ? selected.add(s.folder) : selected.delete(s.folder); refresh(); };
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = accentOf(s);
    const missing = [!s.avatar && 'avatar', !s.chart && 'chart'].filter(Boolean);
    label.append(cb, dot, document.createTextNode(s.name + (missing.length ? `  (missing: ${missing.join(', ')})` : '')));
    pick.append(label);
    single.append(new Option(s.name, s.folder));
  }
  if (switches.some((s) => s.folder === prev)) single.value = prev;
  refresh();
}

function init() {
  for (const p of PRESETS) $('preset').append(new Option(p.label, p.id));
  for (const [id, key] of [['title', 'title'], ['layout', 'layout'], ['theme', 'theme'], ['bg', 'bg'], ['preset', 'preset'], ['orient', 'orient'], ['dpi', 'dpi'], ['cw', 'cw'], ['ch', 'ch']]) {
    if (saved[key] !== undefined) $(id).value = saved[key];
  }
  // an older default title saved in the browser: bring it up to date
  if ($('title').value === 'Teeboo switches') $('title').value = 'Teeboo Switches';
  // URL parameters, e.g. ?layout=compare&theme=dark, take precedence
  for (const [k, v] of new URLSearchParams(location.search)) if ($(k)) $(k).value = v;
  for (const id of ['title', 'layout', 'single', 'theme', 'bg', 'preset', 'orient', 'dpi', 'cw', 'ch']) {
    $(id).addEventListener('input', refresh);
  }
  $('preset').addEventListener('change', () => {
    const p = PRESETS.find((x) => x.id === $('preset').value);
    if (p && p.dpi) $('dpi').value = p.dpi;
    refresh();
  });
  $('toggleAll').onclick = () => {
    selected = selected.size === switches.length ? new Set() : new Set(switches.map((s) => s.folder));
    buildPickers();
  };
  $('export').onclick = () => runExport(false);
  $('exportAll').onclick = () => runExport(true);
  $('reload').onclick = () => { images.clear(); loadSwitches().catch((e) => setStatus('⚠ ' + e.message, true)); };
  window.addEventListener('resize', refresh);
  loadSwitches().catch((e) => { setStatus('⚠ ' + e.message, true); refresh(); });
}

init();

