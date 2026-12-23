// Kits: ready-made slide building blocks. Every kit takes a Layer first, lays itself out in the 1920x1080 space,
// and reveals itself declaratively through { beat, at, each } so scenes need no update() code for them.
import { theme, tone as toneOf } from './theme.js';
import { layoutText, paintLayout, paintText } from './type.js';
import { path } from './layer.js';
import { withAlpha, mixColor, ease, lerp, clamp } from './util.js';
import { warn, clip } from './diag.js';

const spec = (o, i = 0, extra = {}) => (o.perBeat
  ? { beat: (o.beat ?? 0) + i, at: o.at ?? 0.1, dur: o.dur ?? 0.7, style: o.style, ...extra }
  : { beat: o.beat ?? 0, at: (o.at ?? 0.2) + i * (o.each ?? 0.12), dur: o.dur ?? 0.7, style: o.style, ...extra });
const itemSpec = (o, it, i, extra) => { const s = spec(o, i, extra); if (it && typeof it === 'object') { if (it.beat != null) { s.beat = it.beat; if (it.at == null) s.at = o.at ?? 0.2; } if (it.at != null) s.at = it.at; } return s; };
/** `out` for a kit: number = beat, or { beat, at, dur }. Items may override with their own `out`. */
const outSpec = (o, it) => { const v = it && typeof it === 'object' && it.out != null ? it.out : o.out; if (v == null) return undefined; return typeof v === 'number' ? { beat: v, at: 0, dur: 0.45, style: 'fade' } : { at: 0, dur: 0.45, style: 'fade', ...v }; };

// ------------------------------------------------------------------ canvas drawing helpers (Deck.draw)
function measureBody(body, o, size) {
  const list = Array.isArray(body), items = list ? body : [body], marker = o.marker || (list ? 'dot' : 'none');
  const indent = list && marker !== 'none' ? size * 1.25 : 0; let y = 0; const blocks = [];
  for (const it of items) { const L = layoutText(String(it), { size, font: o.font || 'sans', color: o.color || theme.dim, maxWidth: Math.max(40, o.w - indent), leading: o.leading || 1.42 }); blocks.push({ L, y }); y += L.height + (list ? size * 0.34 : 0); }
  return { blocks, h: y - (list ? size * 0.34 : 0), indent, size, marker, list };
}
function paintBody(c, m, o) {
  const size = m.size;
  m.blocks.forEach((b, i) => {
    const my = o.y + b.y + (b.L.lines[0] ? b.L.lines[0].h / 2 : size * 0.7), mx = o.x + size * 0.42, mc = o.markerColor;
    if (m.marker === 'dot') draw.dot(c, mx, my, size * 0.14, mc || theme.accent);
    else if (m.marker === 'check') draw.check(c, mx, my, size * 0.95, mc || theme.good);
    else if (m.marker === 'cross') draw.cross(c, mx, my, size * 0.95, mc || theme.bad);
    else if (m.marker === 'num') paintText(c, String(i + 1), { x: o.x + size * 0.5, y: o.y + b.y, size: size * 0.9, font: 'monoBold', color: mc || theme.accent, align: 'center', leading: 1.42 / 0.9, markup: false, noCheck: true });
    paintLayout(c, b.L, o.x + m.indent, o.y + b.y);
  });
}
export const draw = {
  /** Rounded panel with border; `accent` adds a colour bar (bar: 'left' | 'top' | 'none') and a faint wash. */
  panel(c, x, y, w, h, { fill = theme.panel, stroke = theme.panelStroke, radius = theme.radius, accent = null, bar = 'left', wash = 0.13, lineWidth = 1.5 } = {}) {
    c.save(); c.beginPath(); c.roundRect(x, y, w, h, radius); c.fillStyle = fill; c.fill();
    const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fill();
    if (accent) {
      c.save(); c.clip();
      const g2 = c.createLinearGradient(x, y, x + w * 0.8, y + h); g2.addColorStop(0, withAlpha(accent, wash)); g2.addColorStop(1, withAlpha(accent, 0)); c.fillStyle = g2; c.fillRect(x, y, w, h);
      c.fillStyle = accent; if (bar === 'top') c.fillRect(x, y, w, 5); else if (bar === 'left') c.fillRect(x, y, 5, h);
      c.restore();
    }
    if (stroke && lineWidth) { c.lineWidth = lineWidth; c.strokeStyle = stroke; c.beginPath(); c.roundRect(x + lineWidth / 2, y + lineWidth / 2, w - lineWidth, h - lineWidth, Math.max(0, radius - lineWidth / 2)); c.stroke(); }
    c.restore();
  },
  text: paintText,
  check(c, x, y, s, color = theme.good) { c.save(); c.strokeStyle = color; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - s * 0.36, y + s * 0.02); c.lineTo(x - s * 0.1, y + s * 0.28); c.lineTo(x + s * 0.38, y - s * 0.28); c.stroke(); c.restore(); },
  cross(c, x, y, s, color = theme.bad) { c.save(); c.strokeStyle = color; c.lineWidth = s * 0.16; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - s * 0.28, y - s * 0.28); c.lineTo(x + s * 0.28, y + s * 0.28); c.moveTo(x + s * 0.28, y - s * 0.28); c.lineTo(x - s * 0.28, y + s * 0.28); c.stroke(); c.restore(); },
  dot(c, x, y, r, color = theme.accent) { c.save(); c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); },
  /**
   * Body text: a string, or an array of strings drawn as a list. Shrinks the font to fit `h` when given.
   * o: x, y, w, h, size, min, color, font, marker ('dot'|'num'|'check'|'cross'|'none'), markerColor, leading. Returns used height.
   */
  body(c, body, o) {
    let size = o.size || 28, m = measureBody(body, o, size), guard = 0; const min = o.min || 15;
    while (o.h && m.h > o.h && size > min && guard++ < 40) { size = Math.max(min, size - 1); m = measureBody(body, o, size); }
    if (size < 26 && size < (o.size || 28)) warn(`body text shrunk to ${size}px to fit: "${clip(Array.isArray(body) ? body[0] : body)}" - enlarge the box or cut words`);
    paintBody(c, m, o); return m.h;
  },
};

const lineCount = (B) => B.parts.reduce((a, p) => a + (p.L ? p.L.lines.length : p.m.blocks.reduce((x, b) => x + b.L.lines.length, 0)), 0);
/** Last line of a multi-line block holding a single character. */
const orphan = (L) => { const n = L.lines.length; if (n < 2) return false; let k = 0; for (const g of L.glyphs) if (g.line === n - 1) k++; return k === 1; };
function buildCard(it, box, o, k) {
  const tc = o.tc, center = o.align === 'center', ax = center ? box.x + box.w / 2 : box.x, al = center ? 'center' : 'left';
  const parts = []; let y = 0;
  if (it.tag) { const L = layoutText(String(it.tag), { size: o.tagSize * Math.min(k, 1.25), font: 'monoBold', color: tc, tracking: 0.06, maxWidth: box.w, align: al }); parts.push({ L, y, x: ax }); y += L.height + 8 * k; }
  if (it.title) { const L = layoutText(it.title, { size: o.titleSize * k, font: 'bold', color: theme.ink, maxWidth: box.w, leading: 1.25, align: al }); parts.push({ L, y, x: ax }); y += L.height + 14 * k; }
  if (it.body) { const m = measureBody(it.body, { w: box.w, marker: o.marker, color: o.bodyColor }, o.bodySize * k); parts.push({ m, y }); y += m.h; } else y -= 14 * k;
  return { parts, h: y, k };
}
/**
 * Scale factor for one card: shrinks when the content does not fit; grows (up to `grow`, default 1.5x) when the box is
 * much taller than the content - but never so far that a line wraps that did not wrap at the base size.
 */
function planCard(it, box, o) {
  let k = 1, B = buildCard(it, box, o, 1), guard = 0;
  if (B.h > box.h) { while (B.h > box.h && k > 0.5 && guard++ < 30) { k -= 0.04; B = buildCard(it, box, o, k); } return k; }
  const maxK = o.grow === false ? 1 : (typeof o.grow === 'number' ? o.grow : 1.5), lines = lineCount(B);
  while (k + 0.05 <= maxK + 1e-6 && guard++ < 20) { const N = buildCard(it, box, o, k + 0.05); if (N.h > box.h * 0.9 || lineCount(N) > lines) break; k += 0.05; }
  return k;
}
/** Paint tag + title + body at scale k (use the same k for every card of a group so their type matches). */
function cardContent(c, it, box, o, k) {
  if (k == null) k = planCard(it, box, o);
  const B = buildCard(it, box, o, k), name = clip(it.title || it.tag || (Array.isArray(it.body) ? it.body[0] : it.body) || '');
  if (it.body && o.bodySize * k < 26) warn(`card "${name}" text shrunk to ${Math.round(o.bodySize * k)}px - make the card taller or cut words`);
  for (const p of B.parts) { if (p.L ? orphan(p.L) : p.m.blocks.some((b) => orphan(b.L))) { warn(`card "${name}": a line wraps leaving a single character on its last line - reword, or change the card width`); break; } }
  const y0 = box.y + (o.valign === 'middle' ? Math.max(0, (box.h - B.h) / 2) : 0);
  for (const p of B.parts) { if (p.L) paintLayout(c, p.L, p.x, y0 + p.y); else paintBody(c, p.m, { x: box.x, y: y0 + p.y, markerColor: o.markerColor }); }
  return B;
}

// ------------------------------------------------------------------ header
/**
 * Slide heading. content: { kicker, title, sub }. opts: x=120, y=76, size=62, beat=0, at=0, maxWidth=1680, out.
 * Returns { kicker, title, sub, bottom } - start your content at `bottom` (about 230 with kicker + one-line title, 290 with sub).
 */
export function header(L, content = {}, o = {}) {
  const x = o.x ?? 120, mw = o.maxWidth ?? 1680, beat = o.beat ?? 0, at = o.at ?? 0, out2 = outSpec(o); let y = o.y ?? 76; const res = {};
  if (content.kicker) { const ks = o.kickerSize ?? 26; res.kicker = L.text(content.kicker, { x, y, size: ks, font: 'monoBold', color: o.kickerColor || theme.accent, tracking: 0.08, markup: false, in: { beat, at, dur: 0.6, style: 'fade' }, out: out2 }); y += ks * 1.9; }
  if (content.title) {
    let size = o.size ?? 62; let t = layoutText(content.title, { size, font: 'bold', maxWidth: mw, leading: 1.2 });
    while (t.lines.length > 2 && size > 40) { size -= 4; t = layoutText(content.title, { size, font: 'bold', maxWidth: mw, leading: 1.2 }); }
    res.title = L.text(content.title, { x, y, size, font: 'bold', color: o.color || theme.ink, maxWidth: mw, leading: 1.2, in: { beat, at: at + 0.08, dur: 0.9, style: 'rise', by: 'glyph', stagger: 0.45 }, out: out2 }); y += res.title.height + 10;
  }
  if (content.sub) { res.sub = L.text(content.sub, { x, y: y + 4, size: o.subSize ?? 32, color: theme.dim, maxWidth: mw, leading: 1.4, in: { beat, at: at + 0.35, dur: 0.7, style: 'fade' }, out: out2 }); y += res.sub.height + 14; }
  res.bottom = y + 18;
  return res;
}

// ------------------------------------------------------------------ cards
/**
 * Grid of cards. items: [{ tag, title, body (string | string[]), tone, marker, beat, at, out }]
 * opts: x=120, y, w=1680, h (total grid height, default to y=1000), cols, gap=28, titleSize=38, bodySize=28, pad=32,
 *       bar ('left'|'top'|'none'), align, valign ('top'|'middle'), grow (max scale-up, default 1.5; false to disable),
 *       beat=0, at=0.2, each=0.12, perBeat=false, style='rise', out
 * Returns the sprites (each has .x .y .w .h).
 */
export function cards(L, items, o = {}) {
  const n = items.length, cols = o.cols || (n <= 4 ? n : n <= 6 ? 3 : 4), rows = Math.ceil(n / cols), gap = o.gap ?? 28;
  const x0 = o.x ?? 120, y0 = o.y ?? 300, W = o.w ?? 1680, H = o.h ?? (1000 - y0);
  const cw = (W - gap * (cols - 1)) / cols, ch = (H - gap * (rows - 1)) / rows, pad = o.pad ?? Math.min(32, Math.max(16, ch * 0.16));
  if (ch < 110) warn(`cards: each card is only ${Math.round(ch)}px tall - give the grid more height or fewer rows`);
  const bar = o.bar ?? 'left', ix = pad + (bar === 'left' ? 4 : 0), iy = pad + (bar === 'top' ? 3 : 0), box = { x: ix, y: iy, w: cw - ix - pad, h: ch - iy - pad };
  const optsOf = (it) => { const tc = toneOf(it.tone || o.tone, theme.accent); return { tc, tagSize: o.tagSize ?? 24, titleSize: o.titleSize ?? 38, bodySize: o.bodySize ?? 28, marker: it.marker || o.marker, markerColor: it.marker === 'check' || it.marker === 'cross' ? undefined : tc, align: o.align, valign: o.valign, grow: o.grow }; };
  const k = Math.min(...items.map((it) => planCard(it, box, optsOf(it))));   // one scale for the whole grid
  return items.map((it, i) => {
    const op = optsOf(it), cx = x0 + (i % cols) * (cw + gap), cy = y0 + Math.floor(i / cols) * (ch + gap);
    return L.sprite(cw, ch, (c, w, h) => {
      draw.panel(c, 0, 0, w, h, { accent: op.tc, bar, fill: it.fill || o.fill || theme.panel });
      cardContent(c, it, box, op, k);
    }, { x: cx, y: cy, in: itemSpec(o, it, i), out: outSpec(o, it) });
  });
}

// ------------------------------------------------------------------ bullets
/**
 * Bullet list of animated Text lines. items: string | { text, sub, tone, marker, beat, at, out }
 * opts: x=120, y, w=1680, size=40, gap=26, marker ('dot'|'num'|'check'|'cross'|'none'), beat, at, each=0.18, perBeat=false, out
 * Returns { items: [Text], bottom }.
 */
export function bullets(L, items, o = {}) {
  const x = o.x ?? 120, size = o.size ?? 40, gap = o.gap ?? 26, w = o.w ?? 1680; let y = o.y ?? 300; const res = [];
  items.forEach((raw, i) => {
    const it = typeof raw === 'string' ? { text: raw } : raw, sp = itemSpec({ each: 0.18, ...o }, it, i, { dur: 0.8 }), tc = toneOf(it.tone || o.tone, theme.accent), ou = outSpec(o, it);
    const marker = it.marker || o.marker || 'dot', indent = marker === 'none' ? 0 : size * 1.3;
    if (marker !== 'none') {
      L.sprite(size * 1.1, size * 1.4, (c, sw, sh) => {
        if (marker === 'dot') draw.dot(c, sw / 2, sh / 2, size * 0.15, tc); else if (marker === 'check') draw.check(c, sw / 2, sh / 2, size, toneOf(it.tone, theme.good)); else if (marker === 'cross') draw.cross(c, sw / 2, sh / 2, size, toneOf(it.tone, theme.bad));
        else paintText(c, String(i + 1).padStart(2, '0'), { x: sw / 2, y: sh / 2, size: size * 0.62, font: 'monoBold', color: tc, align: 'center', valign: 'middle', markup: false });
      }, { x: x - size * 0.1, y: y - size * 0.03, in: { ...sp, style: 'pop', dur: 0.5 }, out: ou });
    }
    const t = L.text(it.text, { x: x + indent, y, size, color: o.color || theme.ink, maxWidth: w - indent, leading: 1.35, in: { ...sp, style: o.style || 'rise', by: 'word', stagger: 0.4 }, out: ou });
    res.push(t); y += t.height;
    if (it.sub) { const s2 = L.text(it.sub, { x: x + indent, y: y + 2, size: Math.max(26, size * 0.68), color: theme.dim, maxWidth: w - indent, leading: 1.4, in: { ...sp, at: sp.at + 0.2, style: 'fade' }, out: ou }); y += s2.height + 4; }
    y += gap;
  });
  return { items: res, bottom: y - gap };
}

// ------------------------------------------------------------------ pill / chips
/**
 * A single rounded label. opts: x, y (top-left; align 'center'|'right' changes what x means), h, size, font, tone,
 * filled, padX, minW, in, out. Width is automatic: read sprite.w / sprite.h.
 */
export function pill(L, label, o = {}) {
  const size = o.size ?? 28, font = o.font || 'bold', padX = o.padX ?? size * 0.75, h = o.h ?? size * 2, tc = toneOf(o.tone, theme.accent);
  const lay = layoutText(label, { size, font, markup: o.markup ?? true }), w = Math.max(o.minW || 0, Math.ceil(lay.width + padX * 2));
  return L.sprite(w, h, (c, sw, sh) => {
    draw.panel(c, 0, 0, sw, sh, { radius: o.radius ?? sh / 2, fill: o.filled ? tc : withAlpha(tc, 0.12), stroke: o.filled ? null : withAlpha(tc, 0.75), accent: null });
    paintText(c, label, { x: sw / 2, y: sh / 2, size, font, color: o.color || (o.filled ? (o.inkOn || '#0a0c11') : theme.ink), align: 'center', valign: 'middle', markup: o.markup ?? true, codeColor: o.filled ? (o.inkOn || '#0a0c11') : undefined });
  }, { x: (o.x ?? 0) - (o.align === 'center' ? w / 2 : o.align === 'right' ? w : 0), y: o.y ?? 0, in: o.in, out: o.out, z: o.z });
}
/**
 * Wrapping row of pills. items: string | { label, tone, filled, beat, at }. opts: x, y, w, size=28, gap=14, tone, filled,
 * font, beat, at, each=0.06, out. Returns { items: [Sprite], bottom }.
 */
export function chips(L, items, o = {}) {
  const x0 = o.x ?? 120, W = o.w ?? 1680, size = o.size ?? 28, gap = o.gap ?? 14, h = size * 2; let x = x0, y = o.y ?? 300; const res = [];
  items.forEach((raw, i) => {
    const it = typeof raw === 'string' ? { label: raw } : raw;
    const sp = pill(L, it.label, { size, tone: it.tone || o.tone, filled: it.filled ?? o.filled, font: o.font || 'medium', x, y, in: itemSpec({ each: 0.06, style: 'pop', dur: 0.5, ...o }, it, i), out: outSpec(o, it) });
    if (x + sp.w > x0 + W && x > x0) { x = x0; y += h + gap; sp.x = x; sp.y = y; }
    x += sp.w + gap; res.push(sp);
  });
  return { items: res, bottom: y + h };
}

// ------------------------------------------------------------------ flow
/**
 * Boxes joined by arrows that draw themselves. nodes: string | { label, sub, tone, beat, at }
 * opts: x=120, y, w=1680, h=150 (node height), dir='h'|'v', gap=64, size=32, subSize, mono (label in mono font),
 *       widths ('equal' | 'content'), pulse (true: dots keep flowing along the arrows), beat, at, each=0.35, perBeat, out
 * For dir 'v', `h` is the total height. Returns { nodes: [Sprite], arrows: [Path], bottom }.
 */
export function flow(L, nodes, o = {}) {
  const n = nodes.length, dir = o.dir || 'h', gap = o.gap ?? 64, x0 = o.x ?? 120, y0 = o.y ?? 420, W = o.w ?? 1680, size = o.size ?? 32, font = o.mono ? 'monoBold' : 'bold';
  const H = o.h ?? (dir === 'h' ? 150 : 600), nh = dir === 'h' ? H : (H - gap * (n - 1)) / n, ou = outSpec(o);
  const items = nodes.map((raw) => (typeof raw === 'string' ? { label: raw } : raw));
  let widths = items.map(() => (dir === 'h' ? (W - gap * (n - 1)) / n : W));
  if (dir === 'h' && o.widths === 'content') {
    const nat = items.map((it) => Math.max(layoutText(it.label, { size, font }).width, it.sub ? layoutText(it.sub, { size: o.subSize ?? Math.max(22, size * 0.74) }).width : 0) + 56);
    const total = nat.reduce((a, b) => a + b, 0), avail = W - gap * (n - 1); widths = nat.map((v) => (v / total) * avail);
  }
  // one label size for the whole flow: fit every node, then use the smallest result
  const pad = 20, subSize = (z) => o.subSize ?? Math.max(22, z * 0.74);
  const lay = (it, w, z) => layoutText(it.label, { size: z, font, maxWidth: w - pad * 2, align: 'center', leading: 1.25 });
  const subLay = (it, w, z) => (it.sub ? layoutText(it.sub, { size: subSize(z), color: theme.dim, maxWidth: w - pad * 2, align: 'center', leading: 1.3 }) : null);
  const total = (it, w, z) => { const t = lay(it, w, z), sl = subLay(it, w, z); return { t, sl, h: t.height + (sl ? sl.height + 6 : 0) }; };
  const fit = (it, w) => {
    let z = size, r = total(it, w, z);
    while ((r.h > nh - pad * 2 || r.t.width > w - pad * 2 + 1) && z > 15) { z -= 1; r = total(it, w, z); }
    if (z === size && o.grow !== false) { const n0 = r.t.lines.length; for (let g = 0; g < 12; g++) { const r2 = total(it, w, z + 2); if (r2.t.lines.length > n0 || r2.h > (nh - pad * 2) * 0.62 || z + 2 > size * 1.5) break; z += 2; } }
    return z;
  };
  const fs = Math.min(...items.map((it, i) => fit(it, widths[i])));
  if (fs < 24 && fs < size) warn(`flow labels shrunk to ${fs}px (longest: "${clip(items.reduce((a, it) => (it.label.length > a.length ? it.label : a), ''))}") - fewer nodes, a taller h, shorter labels, or dir:'v'`);
  const res = { nodes: [], arrows: [] }; let cx = x0;
  items.forEach((it, i) => {
    const tc = toneOf(it.tone || o.tone, theme.accent), sp = itemSpec({ each: 0.35, ...o }, it, i), nw = widths[i];
    const nx = dir === 'h' ? cx : x0, ny = dir === 'h' ? y0 : y0 + i * (nh + gap); cx += nw + gap;
    if (i > 0) {
      const pts = dir === 'h' ? path.line(nx - gap + 8, ny + nh / 2, nx - 8, ny + nh / 2) : path.line(nx + nw / 2, ny - gap + 8, nx + nw / 2, ny - 8);
      const ar = L.path(pts, { width: 3, color: withAlpha(tc, 0.9), arrow: 16, in: { ...sp, at: Math.max(0, sp.at - 0.15), dur: 0.45, style: 'draw' }, out: ou });
      res.arrows.push(ar); if (o.pulse) pulse(L, ar, { count: 2, size: 9, color: tc });
    }
    res.nodes.push(L.sprite(nw, nh, (c, w, h) => {
      draw.panel(c, 0, 0, w, h, { accent: tc, bar: 'top', radius: o.radius ?? 18 });
      const r = total(it, w, fs), ty = (h - r.h) / 2 + 3;
      paintLayout(c, r.t, w / 2, ty); if (r.sl) paintLayout(c, r.sl, w / 2, ty + r.t.height + 6);
    }, { x: nx, y: ny, in: { ...sp, style: o.style || 'pop' }, out: ou }));
  });
  res.bottom = dir === 'h' ? y0 + nh : y0 + H;
  return res;
}

// ------------------------------------------------------------------ pulse
/**
 * Dots that keep travelling along a Path (data flowing through a pipe, a cursor on a state machine).
 * opts: count=3, size=10, color, speed=0.35 (path lengths per second), beat/at (when they appear; default: after the
 *       path has drawn), progress (fn(s) -> 0..1: drive ONE dot by hand instead of looping). Returns the dot rects.
 */
export function pulse(L, pathEl, o = {}) {
  const n = o.progress ? 1 : (o.count ?? 3), size = o.size ?? 10, speed = o.speed ?? 0.35;
  const beat = o.beat ?? (pathEl.in ? pathEl.in.beat : 0), at = o.at ?? (pathEl.in ? pathEl.in.at + pathEl.in.dur : 0);
  const dots = Array.from({ length: n }, () => L.rect({ w: size, h: size, radius: size / 2, fill: o.color || theme.accent, glow: o.glow ?? 0, in: false, z: o.z }));
  L.span(beat, at + 0.4);
  L.onFrame((s) => {
    const on = s.k(beat, at, at + 0.4, ease.lin) * (pathEl.fx ? pathEl.fx.a : 1) * pathEl.alpha;
    dots.forEach((d, i) => {
      const raw = o.progress ? o.progress(s) : (s.t * speed + (o.phase || 0) + i / n) % 1, t = clamp(raw), p = pathEl.pointAt(t);
      d.x = pathEl.x + p.x - size / 2; d.y = pathEl.y + p.y - size / 2;
      d.alpha = on * (o.progress ? (raw < 0 || raw > 1 ? 0 : 1) : Math.min(1, t * 8, (1 - t) * 8));
    });
  });
  return dots;
}

// ------------------------------------------------------------------ graph
/**
 * Node-and-edge diagram (architecture, state machine). You place the boxes; edges attach to box borders by themselves.
 * data.nodes: [{ id, label, sub, x, y, w=280, h=110, tone, filled, mono, beat, at }]   (x, y = top-left)
 * data.edges: [{ from, to, label, tone, dash, curve ('auto'|'line'), arrow=true, pulse, beat, at }]
 * opts: size=30, subSize, beat=0, at=0.2, each=0.12, out
 * Returns { nodes: { id: Sprite }, edges: [Path], labels: [Text] }.
 */
export function graph(L, data, o = {}) {
  const size = o.size ?? 30, ou = outSpec(o), res = { nodes: {}, edges: [], labels: [] }, info = {};
  (data.nodes || []).forEach((nd, i) => {
    const w = nd.w ?? 280, h = nd.h ?? 110, tc = toneOf(nd.tone || o.tone, theme.accent), sp = itemSpec(o, nd, i);
    info[nd.id] = { x: nd.x, y: nd.y, w, h, sp, tc };
    res.nodes[nd.id] = L.sprite(w, h, (c, sw, sh) => {
      draw.panel(c, 0, 0, sw, sh, { accent: tc, bar: nd.filled ? 'none' : 'top', radius: nd.radius ?? 18, fill: nd.filled ? withAlpha(tc, 0.22) : theme.panel, stroke: nd.filled ? withAlpha(tc, 0.8) : theme.panelStroke });
      const pad = 16, font = nd.mono ? 'monoBold' : 'bold', lay = (s) => layoutText(nd.label, { size: s, font, maxWidth: sw - pad * 2, align: 'center', leading: 1.22 });
      const subLay = (s) => (nd.sub ? layoutText(nd.sub, { size: nd.subSize ?? o.subSize ?? Math.max(22, s * 0.74), color: theme.dim, maxWidth: sw - pad * 2, align: 'center', leading: 1.28 }) : null);
      let s = nd.size ?? size, t = lay(s), sl = subLay(s);
      while ((t.height + (sl ? sl.height + 4 : 0) > sh - pad * 1.6 || t.width > sw - pad * 2 + 1) && s > 15) { s -= 1; t = lay(s); sl = subLay(s); }
      if (s < 24 && s < (nd.size ?? size)) warn(`graph node "${clip(nd.label)}" shrunk to ${s}px - enlarge the node (w/h) or shorten the label`);
      const total = t.height + (sl ? sl.height + 4 : 0), ty = (sh - total) / 2 + (nd.filled ? 0 : 2);
      paintLayout(c, t, sw / 2, ty); if (sl) paintLayout(c, sl, sw / 2, ty + t.height + 4);
    }, { x: nd.x, y: nd.y, in: { ...sp, style: o.style || 'pop' }, out: outSpec(o, nd), z: 20 });
  });
  (data.edges || []).forEach((e) => {
    const a = info[e.from], b = info[e.to]; if (!a || !b) { warn(`graph edge ${e.from} -> ${e.to}: unknown node id`); return; }
    const ac = [a.x + a.w / 2, a.y + a.h / 2], bc = [b.x + b.w / 2, b.y + b.h / 2], dx = bc[0] - ac[0], dy = bc[1] - ac[1];
    let horiz = Math.abs(dx) - (a.w + b.w) / 2 >= Math.abs(dy) - (a.h + b.h) / 2; const g = 6;
    const port = (nd, c, side) => (side === 'left' ? [c[0] - nd.w / 2 - g, c[1]] : side === 'right' ? [c[0] + nd.w / 2 + g, c[1]] : side === 'top' ? [c[0], c[1] - nd.h / 2 - g] : [c[0], c[1] + nd.h / 2 + g]);
    const dirOf = (side) => (side === 'left' ? [-1, 0] : side === 'right' ? [1, 0] : side === 'top' ? [0, -1] : [0, 1]);
    let p0, p1, pts;
    if (e.fromSide || e.toSide) {
      // explicit ports: leave / arrive perpendicular to the chosen sides
      const fs = e.fromSide || (horiz ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'bottom' : 'top')), ts = e.toSide || (horiz ? (dx >= 0 ? 'left' : 'right') : (dy >= 0 ? 'top' : 'bottom'));
      p0 = port(a, ac, fs); p1 = port(b, bc, ts); const d0 = dirOf(fs), d1 = dirOf(ts), len = Math.max(60, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * (e.bend ?? 0.45));
      pts = path.bezier(p0, [p0[0] + d0[0] * len, p0[1] + d0[1] * len], [p1[0] + d1[0] * len, p1[1] + d1[1] * len], p1); horiz = d0[0] !== 0;
    }
    else if (horiz) { const sgn = dx >= 0 ? 1 : -1; p0 = [ac[0] + sgn * (a.w / 2 + g), ac[1]]; p1 = [bc[0] - sgn * (b.w / 2 + g), bc[1]]; pts = e.curve === 'line' || Math.abs(dy) < 4 ? path.line(...p0, ...p1) : path.curveH(...p0, ...p1); }
    else { const sgn = dy >= 0 ? 1 : -1; p0 = [ac[0], ac[1] + sgn * (a.h / 2 + g)]; p1 = [bc[0], bc[1] - sgn * (b.h / 2 + g)]; pts = e.curve === 'line' || Math.abs(dx) < 4 ? path.line(...p0, ...p1) : path.curveV(...p0, ...p1); }
    const later = a.sp.beat > b.sp.beat || (a.sp.beat === b.sp.beat && a.sp.at > b.sp.at) ? a.sp : b.sp, tc = toneOf(e.tone, theme.dim);
    const sp = { beat: e.beat ?? later.beat, at: e.at ?? (e.beat != null && e.beat !== later.beat ? 0.1 : later.at + 0.25), dur: 0.5, style: 'draw' };
    const p = L.path(pts, { width: e.width ?? 3, color: tc, arrow: e.arrow === false ? 0 : 15, dash: e.dash ? 12 : 0, gap: 9, in: sp, out: ou, z: 10 });
    res.edges.push(p); if (e.pulse) pulse(L, p, { count: 2, size: 9, color: toneOf(e.tone, theme.accent) });
    if (e.label) { const m = p.pointAt(0.5); res.labels.push(L.text(e.label, { x: m.x + (horiz ? 0 : 14), y: m.y - (horiz ? 14 : 0), size: e.labelSize ?? 24, color: toneOf(e.tone, theme.dim), align: horiz ? 'center' : 'left', valign: horiz ? 'bottom' : 'middle', in: { ...sp, at: sp.at + 0.2, style: 'fade' }, out: ou, z: 30 })); }
  });
  return res;
}

// ------------------------------------------------------------------ mindmap
/**
 * Left-to-right tree: root -> branches -> chips. data: { root, branches: [{ label, tone, children: [string] }] }
 * opts: x=110, y=170, w=1700, h=800, beat=0 (root + branches), rootBeat (set lower than beat to show the root first),
 *       childBeat=beat+1, size=32, childSize=27, tones:[...], align ('center' | 'left': where the tree sits inside w), out
 * Returns { root, branches, children, links }.
 */
export function mindmap(L, data, o = {}) {
  const W = o.w ?? 1700, y0 = o.y ?? 170, H = o.h ?? 800, beat = o.beat ?? 0, rb = o.rootBeat ?? beat, cb = o.childBeat ?? beat + 1, size = o.size ?? 32, ou = outSpec(o);
  const B = data.branches, n = B.length, rowH = H / n, tones = o.tones || ['accent', 'good', 'warn', 'bad', 'accent2', 'accent'];
  const rs = o.rootSize ?? 46, rootW = Math.ceil(layoutText(data.root, { size: rs, font: 'black' }).width + rs * 1.5), bgap = o.branchGap ?? 150;
  const bw = Math.max(...B.map((b) => layoutText(b.label, { size, font: 'bold' }).width)) + size * 1.5, cgap = 12;
  let cs = o.childSize ?? 27; const cAvail = W - rootW - bgap - bw - 56;
  const rowW = (s) => Math.max(0, ...B.map((b) => (b.children || []).reduce((a, t) => a + Math.ceil(layoutText(t, { size: s, font: 'medium' }).width + s * 1.5) + cgap, -cgap)));
  while (rowW(cs) > cAvail && cs > 15) cs -= 1;
  if (cs < 22) warn(`mindmap children shrunk to ${cs}px - shorten the child labels or give the tree more width`);
  const used = rootW + bgap + bw + 56 + rowW(cs), x0 = (o.x ?? 110) + (o.align === 'left' ? 0 : Math.max(0, (W - used) / 2));
  const res = { branches: [], children: [], links: [] };
  const sameBeat = rb === beat, t0 = sameBeat ? 0.45 : 0.1;
  res.root = pill(L, data.root, { size: rs, font: 'black', filled: true, tone: o.rootTone || 'ink', inkOn: theme.bg, h: rs * 2.2, x: x0, y: y0 + H / 2 - rs * 1.1, in: { beat: rb, at: 0.1, dur: 0.7, style: 'pop' }, out: ou, z: 50 });
  const bx = x0 + rootW + bgap, cx0 = bx + bw + 56;
  B.forEach((b, i) => {
    const tc = toneOf(b.tone || tones[i % tones.length]), cy = y0 + rowH * (i + 0.5), h = size * 2;
    res.links.push(L.path(path.curveH(x0 + rootW - 6, y0 + H / 2, bx, cy, 0.55), { width: 3, color: withAlpha(tc, 0.8), z: 1, in: { beat, at: t0 + i * 0.09, dur: 0.6, style: 'draw' }, out: ou }));
    res.branches.push(pill(L, b.label, { size, tone: tc, x: bx, y: cy - h / 2, minW: bw, in: { beat, at: t0 + 0.3 + i * 0.09, dur: 0.6, style: 'pop' }, out: ou, z: 40 }));
    let x = cx0; const row = [];
    if ((b.children || []).length) res.links.push(L.path(path.line(bx + bw, cy, cx0 - 6, cy), { width: 2, color: withAlpha(tc, 0.55), z: 1, in: { beat: cb, at: 0.05 + i * 0.07, dur: 0.35, style: 'draw' }, out: ou }));
    (b.children || []).forEach((t, j) => {
      const sp = pill(L, t, { size: cs, font: 'medium', tone: tc, x, y: cy - cs, h: cs * 2, in: { beat: cb, at: 0.15 + i * 0.07 + j * 0.06, dur: 0.5, style: 'right', dist: 14 }, out: ou, z: 30 });
      x += sp.w + cgap; row.push(sp);
    });
    res.children.push(row);
  });
  return res;
}

// ------------------------------------------------------------------ compare
/**
 * Before / after (or A vs B) panels. data: { left: { label, title, items: [string], tone='bad', marker }, right: {...tone='good'} }
 * opts: x=120, y, w=1680, h, gap=72, beat=0, rightBeat=beat (set beat+1 to reveal the fix on the next click),
 *       size=30, titleSize=40, grow, out
 * Returns { left, right, arrow }.
 */
export function compare(L, data, o = {}) {
  const x0 = o.x ?? 120, y0 = o.y ?? 300, W = o.w ?? 1680, H = o.h ?? (1000 - y0), gap = Math.max(56, o.gap ?? 72), beat = o.beat ?? 0, rb = o.rightBeat ?? beat, pw = (W - gap) / 2, ou = outSpec(o);
  const pad = Math.min(36, Math.max(18, H * 0.12)), box = { x: pad, y: pad + 4, w: pw - pad * 2, h: H - pad * 2 - 4 };
  const itemOf = (d) => ({ tag: d.label, title: d.title, body: d.items });
  const optsOf = (d, isRight) => { const tc = toneOf(d.tone, isRight ? theme.good : theme.bad); return { tc, tagSize: 24, titleSize: o.titleSize ?? 40, bodySize: o.size ?? 30, marker: d.marker || (isRight ? 'check' : 'cross'), markerColor: tc, bodyColor: mixColor(theme.ink, theme.dim, 0.35), grow: o.grow, valign: o.valign }; };
  const k = Math.min(planCard(itemOf(data.left), box, optsOf(data.left, false)), planCard(itemOf(data.right), box, optsOf(data.right, true)));
  const side = (d, isRight) => {
    const op = optsOf(d, isRight);
    return L.sprite(pw, H, (c, w, h) => {
      draw.panel(c, 0, 0, w, h, { accent: op.tc, bar: 'top', wash: 0.16 });
      cardContent(c, itemOf(d), box, op, k);
    }, { x: x0 + (isRight ? pw + gap : 0), y: y0, in: { beat: isRight ? rb : beat, at: (o.at ?? 0.2) + (isRight && rb === beat ? 0.45 : 0), dur: 0.8, style: isRight ? 'left' : 'right', dist: 30 }, out: ou });
  };
  const left = side(data.left, false), right = side(data.right, true), ay = y0 + H / 2;
  const arrow = L.path(path.line(x0 + pw + 10, ay, x0 + pw + gap - 10, ay), { width: 4, color: theme.ink, arrow: 20, in: { beat: rb, at: (o.at ?? 0.2) + (rb === beat ? 0.3 : 0), dur: 0.4, style: 'draw' }, out: ou });
  return { left, right, arrow };
}

// ------------------------------------------------------------------ terminal / command
/**
 * Terminal window with lines that type themselves. lines: string | { t, color, typed, beat }
 * A string starting with "$ " or "> " is typed as a command; other lines appear as output. `beat` on a line starts a new click.
 * opts: x, y, w, h, title, size=28, cps=38, beat=0, at=0.3. Returns { window, lines: [Text] }.
 */
export function terminal(L, lines, o = {}) {
  const x = o.x ?? 120, y = o.y ?? 300, w = o.w ?? 1000, h = o.h ?? 520, pad = 30, bar = 50, beat0 = o.beat ?? 0, ou = outSpec(o);
  const win = L.sprite(w, h, (c, sw, sh) => {
    draw.panel(c, 0, 0, sw, sh, { fill: o.fill || 'rgba(8,10,14,0.92)', radius: 16 });
    c.fillStyle = 'rgba(255,255,255,.05)'; c.beginPath(); c.roundRect(0, 0, sw, bar, [16, 16, 0, 0]); c.fill();
    ['#ff5f57', '#febc2e', '#28c840'].forEach((k, i) => draw.dot(c, 28 + i * 24, bar / 2, 7, k));
    if (o.title) paintText(c, o.title, { x: sw / 2, y: bar / 2, size: 20, font: 'mono', color: theme.faint, align: 'center', valign: 'middle', markup: false });
  }, { x, y, in: { beat: beat0, at: o.at ?? 0.1, dur: 0.6, style: 'zoom' }, out: ou });
  const norm = lines.map((l) => (typeof l === 'string' ? { t: l } : l));
  let size = o.size ?? 28; const want = size;
  const fits = () => norm.reduce((a, l) => a + Math.max(size * 1.55, layoutText(l.t, { size, font: 'mono', maxWidth: w - pad * 2, markup: false, leading: 1.55 }).height), 0) <= h - bar - pad * 1.6;
  while (!fits() && size > 14) size -= 1;
  if (size < 22 && size < want) warn(`terminal text shrunk to ${size}px - fewer lines or a taller window`);
  let ty = y + bar + pad * 0.8, beat = beat0, cur = (o.at ?? 0.1) + 0.5; const res = [];
  for (const l of norm) {
    if (l.beat != null && l.beat !== beat) { beat = l.beat; cur = 0.1; }
    const m = /^([$>#] )(.*)$/.exec(l.t), typed = l.typed ?? !!m, cps = o.cps ?? 38;
    const runs = m ? [{ t: m[1], color: theme.good }, { t: m[2], color: l.color ? toneOf(l.color) : theme.ink }] : [{ t: l.t, color: l.color ? toneOf(l.color) : theme.dim }];
    const dur = typed ? Math.max(0.25, l.t.length / cps) : 0.3;
    const t = L.text(runs, { x: x + pad, y: ty, size, font: 'mono', maxWidth: w - pad * 2, markup: false, leading: 1.55, in: { beat, at: cur, dur, style: typed ? 'type' : 'fade' }, out: ou });
    cur += typed ? dur + 0.2 : 0.14; ty += Math.max(size * 1.55, t.height); res.push(t);
  }
  return { window: win, lines: res };
}
/** One-line command box with a prompt, typed in. opts: x, y, w, size=30, beat, at, prompt='$', tone, out. Returns { box, text, w, h, bottom }. */
export function command(L, cmd, o = {}) {
  const size = o.size ?? 30, x = o.x ?? 120, y = o.y ?? 300, h = o.h ?? size * 2.5, pad = size * 0.9, ou = outSpec(o);
  let s = size; const avail = (o.w ?? 1680) - pad * 2 - s * 1.3;
  while (layoutText(cmd, { size: s, font: 'mono', markup: false }).width > avail && s > 15) s -= 1;
  if (s < 22) warn(`command "${clip(cmd)}" shrunk to ${s}px - give it more width`);
  const w = o.w ?? Math.ceil(layoutText(cmd, { size: s, font: 'mono', markup: false }).width + pad * 2 + s * 1.3);
  const box = L.sprite(w, h, (c, sw, sh) => { draw.panel(c, 0, 0, sw, sh, { fill: 'rgba(8,10,14,0.88)', radius: 14, accent: toneOf(o.tone, theme.good), bar: 'left', wash: 0.08 }); paintText(c, o.prompt ?? '$', { x: pad, y: sh / 2, size: s, font: 'monoBold', color: toneOf(o.tone, theme.good), valign: 'middle', markup: false }); }, { x, y, in: { beat: o.beat ?? 0, at: o.at ?? 0.2, dur: 0.5, style: 'rise' }, out: ou });
  const text = L.text(cmd, { x: x + pad + s * 1.3, y: y + h / 2, size: s, font: 'mono', color: theme.ink, valign: 'middle', markup: false, in: { beat: o.beat ?? 0, at: (o.at ?? 0.2) + 0.35, dur: Math.max(0.4, cmd.length / 45), style: 'type' }, out: ou });
  return { box, text, w, h, bottom: y + h };
}

// ------------------------------------------------------------------ stat / bars
/**
 * Big number that counts up. data: { value, from=0, decimals=0, prefix, suffix, label, format(v) }
 * opts: x, y (centre of the number), size=170, align='center', color, labelSize, labelWidth=700, beat, at, dur=1.4, out.
 * The label sits centred at y + size*0.62. Returns { number, label, bottom }.
 */
export function stat(L, d, o = {}) {
  const size = o.size ?? 170, x = o.x ?? 960, y = o.y ?? 500, beat = o.beat ?? 0, at = o.at ?? 0.2, dur = o.dur ?? 1.4, align = o.align || 'center', ou = outSpec(o);
  const fmt = d.format || ((v) => (d.prefix || '') + v.toLocaleString('en-US', { minimumFractionDigits: d.decimals || 0, maximumFractionDigits: d.decimals || 0 }) + (d.suffix || ''));
  const number = L.text(typeof d.value === 'number' ? fmt(d.value) : String(d.value), { x, y, size, font: o.font || 'black', color: o.color || theme.ink, align, valign: 'middle', markup: false, in: { beat, at, dur: Math.min(0.8, dur), style: 'rise', stagger: 0.3 }, out: ou });
  const ls = o.labelSize ?? Math.max(28, size * 0.2);
  const label = d.label ? L.text(d.label, { x, y: y + size * 0.62, size: ls, color: theme.dim, align, maxWidth: o.labelWidth ?? 700, in: { beat, at: at + 0.4, dur: 0.6, style: 'fade' }, out: ou }) : null;
  if (typeof d.value === 'number' && !d.static) {
    let lastStr = null; L.span(beat, at + dur + 0.05);
    L.onFrame((s) => { const p = s.k(beat, at, at + dur, ease.out4); const str = fmt(lerp(d.from ?? 0, d.value, p)); if (str !== lastStr) { lastStr = str; number.set(str); number._state = null; } });
  }
  return { number, label, bottom: y + size * 0.62 + (label ? label.height : 0) };
}
/**
 * Bar chart whose bars grow. data: [{ label, value, display, tone }]
 * opts: x, y, w, h, min=0, max, highlight (index), barRatio=0.56, size=30, beat, at, each=0.14. Returns { bars, values, labels }.
 */
export function bars(L, data, o = {}) {
  const x0 = o.x ?? 200, y0 = o.y ?? 320, W = o.w ?? 1520, H = o.h ?? 560, n = data.length, size = o.size ?? 30, min = o.min ?? 0;
  const max = o.max ?? Math.max(...data.map((d) => d.value)) * 1.12, slot = W / n, bw = slot * (o.barRatio ?? 0.56), plotH = H - size * 2.2, base = y0 + plotH;
  const res = { bars: [], values: [], labels: [] };
  L.path(path.line(x0, base + 1, x0 + W, base + 1), { width: 2, color: theme.panelStroke, in: { beat: o.beat ?? 0, at: o.at ?? 0.1, dur: 0.6, style: 'draw' } });
  data.forEach((d, i) => {
    const hi = o.highlight == null || o.highlight === i, tc = toneOf(d.tone, hi ? theme.accent : theme.faint), sp = itemSpec({ each: 0.14, ...o }, d, i);
    const bh = Math.max(4, ((d.value - min) / (max - min)) * plotH), bx = x0 + slot * i + (slot - bw) / 2;
    res.bars.push(L.rect({ x: bx, y: base - bh, w: bw, h: bh, radius: Math.min(12, bw / 4), fill: hi ? tc : withAlpha(tc, 0.55), glow: hi && o.highlight != null ? 0.35 : 0, in: { ...sp, dur: 1.0, style: 'growY' } }));
    res.values.push(L.text(d.display ?? String(d.value), { x: bx + bw / 2, y: base - bh - size * 0.5, size: hi ? size * 1.25 : size, font: 'bold', color: hi ? theme.ink : theme.dim, align: 'center', valign: 'bottom', markup: false, in: { ...sp, at: sp.at + 0.55, dur: 0.6, style: 'rise' } }));
    res.labels.push(L.text(d.label, { x: bx + bw / 2, y: base + size * 0.55, size, color: hi ? theme.ink : theme.dim, align: 'center', markup: false, in: { ...sp, dur: 0.5, style: 'fade' } }));
  });
  return res;
}

// ------------------------------------------------------------------ placeholder / quote
/**
 * Dashed box standing in for an asset that is not ready yet (screenshot, photo, video).
 * opts: x, y, w, h, size=28 (label), hint (small file-name caption), beat, at, out.
 */
export function placeholder(L, label, o = {}) {
  const w = o.w ?? 600, h = o.h ?? 400;
  return L.sprite(w, h, (c, sw, sh) => {
    c.save(); c.fillStyle = 'rgba(255,255,255,.035)'; c.beginPath(); c.roundRect(2, 2, sw - 4, sh - 4, 18); c.fill();
    c.setLineDash([14, 10]); c.lineWidth = 2.5; c.strokeStyle = withAlpha(theme.dim, 0.6); c.stroke(); c.restore();
    let size = Math.min(o.size ?? 28, Math.max(18, sw / 9));
    const lay = () => layoutText(label, { size, color: theme.dim, align: 'center', maxWidth: sw - 48, leading: 1.35 });
    let t = lay(); while (t.height > sh * 0.5 && size > 16) { size -= 1; t = lay(); }
    const icon = sh > 190 && sw > 220, s = Math.min(sw, sh) * 0.1, hintH = o.hint ? 30 : 0, total = (icon ? s * 1.5 + 22 : 0) + t.height, top = (sh - hintH - total) / 2;
    if (icon) {
      c.save(); c.strokeStyle = withAlpha(theme.dim, 0.55); c.lineWidth = 3; const cx = sw / 2, cy = top + s * 0.75;
      c.beginPath(); c.roundRect(cx - s, cy - s * 0.75, s * 2, s * 1.5, 6); c.stroke(); c.beginPath(); c.moveTo(cx - s * 0.7, cy + s * 0.45); c.lineTo(cx - s * 0.15, cy - s * 0.1); c.lineTo(cx + s * 0.2, cy + s * 0.2); c.lineTo(cx + s * 0.45, cy); c.lineTo(cx + s * 0.75, cy + s * 0.45); c.stroke(); c.restore();
    }
    paintLayout(c, t, sw / 2, top + (icon ? s * 1.5 + 22 : 0));
    if (o.hint) paintText(c, o.hint, { x: sw / 2, y: sh - 40, size: 18, font: 'mono', color: theme.faint, align: 'center', markup: false, noCheck: true });
  }, { x: o.x ?? 0, y: o.y ?? 0, in: { beat: o.beat ?? 0, at: o.at ?? 0.3, dur: 0.7, style: o.style || 'zoom' }, out: outSpec(o) });
}
/** Large centred statement revealed glyph by glyph. opts: x=960, y=540, size=76, maxWidth=1500, font, color, beat, at, by, out. */
export function quote(L, text, o = {}) {
  return L.text(text, { x: o.x ?? 960, y: o.y ?? 540, size: o.size ?? 76, font: o.font || 'bold', color: o.color || theme.ink, align: o.align || 'center', valign: 'middle', maxWidth: o.maxWidth ?? 1500, leading: o.leading ?? 1.35, in: { beat: o.beat ?? 0, at: o.at ?? 0.2, dur: o.dur ?? 1.4, style: o.style || 'rise', by: o.by || 'glyph', stagger: 0.6 }, out: outSpec(o) });
}
