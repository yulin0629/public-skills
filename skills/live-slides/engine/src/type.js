// Text: fonts, inline markup, CJK-aware layout, Canvas-2D painting, and the layout used by the GPU Text element.
import { theme } from './theme.js';
import { diag, warn, clip } from './diag.js';

const CJK_SANS = '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC","Noto Sans CJK TC",system-ui,-apple-system,"Segoe UI",sans-serif';
export const FONTS = {
  sans: { family: CJK_SANS, weight: 400 },
  medium: { family: CJK_SANS, weight: 500 },
  bold: { family: CJK_SANS, weight: 700 },
  black: { family: CJK_SANS, weight: 900 },
  display: { family: CJK_SANS, weight: 800 },
  light: { family: CJK_SANS, weight: 300 },
  mono: { family: '"JetBrains Mono","SF Mono",Menlo,Consolas,"Noto Sans TC","PingFang TC",monospace', weight: 500 },
  monoBold: { family: '"JetBrains Mono","SF Mono",Menlo,Consolas,"Noto Sans TC","PingFang TC",monospace', weight: 700 },
  serif: { family: '"Noto Serif TC","Songti TC",Georgia,"Times New Roman",serif', weight: 600 },
};
export const fontCss = (f, px) => {
  const d = typeof f === 'string' ? (FONTS[f] || FONTS.sans) : f;
  return `${d.style || 'normal'} ${d.weight || 400} ${px}px ${d.family}`;
};

/** Load embedded fonts: window.__FONTS = [{family, weight, style, url}] (filled by the build script from deck/fonts). */
export async function loadFonts() {
  const list = window.__FONTS || [];
  await Promise.all(list.map(async (f) => {
    try { const ff = new FontFace(f.family, `url(${f.url})`, { weight: String(f.weight || '400'), style: f.style || 'normal' }); await ff.load(); document.fonts.add(ff); }
    catch (e) { console.warn('font failed', f.family, e.message); }
  }));
  // Make sure system fonts used by default stacks are resolved before the first measureText.
  try { await Promise.all([document.fonts.load(fontCss('bold', 32), '簡報A'), document.fonts.load(fontCss('mono', 32), 'A')]); } catch { /* ignore */ }
}

const mctx = document.createElement('canvas').getContext('2d');
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
const graphemes = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s));
const isCJK = (ch) => /[⺀-鿿豈-﫿︰-﹏＀-￯　-〿]/.test(ch);
const NO_START = new Set('，。、；：！？）」』】》〉％,.;:!?)]}%…'.split(''));
const NO_END = new Set('（「『【《〈([{'.split(''));
const CLOSE_B = new Set('」』）】》〉'.split('')), OPEN_B = new Set('「『（【《〈'.split('')), MID_P = new Set('，。、；：！？'.split(''));
const isEmoji = (ch) => /\p{Extended_Pictographic}/u.test(ch) && !/^[0-9#*©®™]$/.test(ch);

const col = (c) => (c && theme[c]) || c;

/**
 * Inline markup -> runs.
 *   `code`          mono font, theme.code colour
 *   **strong**      bold, theme.strong colour (if set)
 *   {accent:text}   colour by theme key or css colour ({#f80:text}, {good:text}, {dim:text})
 */
export function parseMarkup(str, base = {}, inherit = {}) {
  const runs = []; const re = /`([^`]+)`|\*\*((?:[^*]|\*(?!\*))+)\*\*|\{([#\w(),.% -]+?):((?:[^{}]|\{[^{}]*\})*)\}/g;
  let last = 0, m;
  const push = (t, o) => { if (t) runs.push({ t, ...o }); };
  while ((m = re.exec(str))) {
    push(str.slice(last, m.index), inherit);
    if (m[1] != null) push(m[1], { ...inherit, font: base.codeFont || 'mono', color: inherit.color || base.codeColor || theme.code });
    else if (m[2] != null) runs.push(...parseMarkup(m[2], base, { ...inherit, font: base.strongFont || 'bold', color: inherit.color || base.strongColor || theme.strong || undefined }));
    else runs.push(...parseMarkup(m[4], base, { ...inherit, color: col(m[3]) }));
    last = re.lastIndex;
  }
  push(str.slice(last), inherit);
  return runs;
}

/**
 * Lay out text. `text` is a string (with markup unless o.markup === false) or runs [{t, size, font, color}].
 * Returns { glyphs, lines, width, height, box } in block-local coordinates relative to the anchor (0,0).
 */
export function layoutText(text, o = {}) {
  const s = { size: 40, font: 'sans', color: theme.ink, align: 'left', valign: 'top', leading: 1.32, tracking: 0, maxWidth: 0, markup: true, ...o };
  s.color = col(s.color);
  const runs = typeof text === 'string' ? (s.markup ? parseMarkup(text, s) : [{ t: text }]) : (text || []).flatMap((r) => (typeof r === 'string' ? (s.markup ? parseMarkup(r, s) : [{ t: r }]) : [r]));
  // chars
  const chars = []; let ci = 0;
  for (const r of runs) for (const ch of graphemes(String(r.t))) chars.push({ ch, size: r.size || s.size, font: r.font || s.font, color: col(r.color) || s.color, i: ci++ });
  // paragraphs -> tokens
  const paras = [[]];
  for (const c of chars) { if (c.ch === '\n') paras.push([]); else paras[paras.length - 1].push(c); }
  const measure = (tok) => { // same font/size inside one token
    mctx.font = fontCss(tok[0].font, tok[0].size);
    let str = '', base = 0, x = 0, prevCh = '';
    for (const c of tok) {
      if (isCJK(c.ch) || isEmoji(c.ch)) {
        const w = mctx.measureText(c.ch).width;
        // punctuation squeeze: a closing bracket leaves its right half empty, an opening bracket its left half
        if (prevCh && CLOSE_B.has(prevCh)) { if (CLOSE_B.has(c.ch) || OPEN_B.has(c.ch)) x -= w * 0.5; else if (MID_P.has(c.ch)) x -= w * 0.3; }
        else if (prevCh && OPEN_B.has(prevCh) && OPEN_B.has(c.ch)) x -= w * 0.5;
        else if (prevCh && MID_P.has(prevCh) && OPEN_B.has(c.ch)) x -= w * 0.3;
        c.dx = x; c.w = w; x += w; str = ''; base = x;
      }
      else { str += c.ch; const w = mctx.measureText(str).width; c.dx = x; c.w = base + w - x; x = base + w; }
      prevCh = c.ch;
    }
    return x + tok.length * s.tracking * tok[0].size;
  };
  const tokenize = (p) => {
    const toks = []; let cur = null;
    const flush = () => { if (cur) { toks.push(cur); cur = null; } };
    for (const c of p) {
      if (c.ch === ' ') { flush(); toks.push(Object.assign([c], { space: true })); }
      else if (isCJK(c.ch) || isEmoji(c.ch)) {
        const glueToCur = cur && NO_START.has(c.ch) && cur[0].font === c.font && cur[0].size === c.size;
        if (glueToCur) { cur.push(c); continue; }
        flush();
        const last = toks.length ? toks[toks.length - 1] : null;
        // keep closing punctuation with the previous token, opening punctuation with the next one
        if (last && !last.space && last[0].font === c.font && last[0].size === c.size && (NO_START.has(c.ch) || NO_END.has(last[last.length - 1].ch))) last.push(c);
        else toks.push([c]);
      } else {
        if (cur && (cur[0].font !== c.font || cur[0].size !== c.size)) flush();
        const lastTok = toks.length ? toks[toks.length - 1] : null;
        if (!cur && lastTok && !lastTok.space && NO_END.has(lastTok[lastTok.length - 1].ch) && lastTok[0].font === c.font && lastTok[0].size === c.size) { cur = toks.pop(); }
        (cur = cur || []).push(c);
      }
    }
    flush();
    for (const t of toks) t.w = measure(t);
    return toks;
  };
  let lines = [];
  for (const p of paras) {
    const toks = tokenize(p);
    if (!s.maxWidth) { lines.push(toks); continue; }
    let line = [], w = 0;
    for (const t of toks) {
      if (line.length && w + t.w > s.maxWidth && !t.space) {
        while (line.length && line[line.length - 1].space) w -= line.pop().w;
        lines.push(line); line = []; w = 0;
      }
      if (t.space && !line.length) continue;
      // a single token wider than the box: hard-split by character
      if (!line.length && t.w > s.maxWidth && t.length > 1) {
        let part = [];
        for (const c of t) {
          part.push(c);
          const pw = measure(part);
          if (pw > s.maxWidth && part.length > 1) { part.pop(); const done = part; done.w = measure(done); lines.push([done]); part = [c]; }
        }
        part.w = measure(part); line = [part]; w = part.w; continue;
      }
      line.push(t); w += t.w;
    }
    while (line.length && line[line.length - 1].space) line.pop();
    lines.push(line);
  }
  // positions
  const out = { glyphs: [], lines: [], width: 0, height: 0 };
  const lineW = lines.map((l) => l.reduce((a, t) => a + t.w, 0));
  const lineH = lines.map((l) => Math.max(s.size * (l.length ? 0 : 1), ...l.map((t) => t[0].size), 0) * s.leading);
  out.width = Math.max(0, ...lineW); out.height = lineH.reduce((a, b) => a + b, 0);
  const y0 = s.valign === 'middle' ? -out.height / 2 : s.valign === 'bottom' ? -out.height : 0;
  let y = y0, n = 0, word = 0;
  lines.forEach((l, li) => {
    const lx = s.align === 'center' ? -lineW[li] / 2 : s.align === 'right' ? -lineW[li] : 0;
    const maxSize = Math.max(s.size * (l.length ? 0 : 1), ...l.map((t) => t[0].size), 0);
    const base = y + lineH[li] * 0.5 + maxSize * 0.35;
    out.lines.push({ x: lx, y, w: lineW[li], h: lineH[li], base });
    let x = lx;
    for (const t of l) {
      if (!t.space) {
        let k = 0;
        for (const c of t) {
          out.glyphs.push({ ch: c.ch, n: n++, ci: c.i, line: li, word, x: x + c.dx + k * s.tracking * c.size, y: base, w: c.w, size: c.size, font: c.font, color: c.color, top: y, bot: y + lineH[li], emoji: isEmoji(c.ch) });
          k++;
        }
        word++;
      }
      x += t.w;
    }
    y += lineH[li];
  });
  out.n = n; out.words = word;
  out.box = { x: s.align === 'center' ? -out.width / 2 : s.align === 'right' ? -out.width : 0, y: y0, w: out.width, h: out.height };
  out.style = s;
  return out;
}

/**
 * Paint text into a Canvas 2D context (for sprites / cards). Coordinates are in the context's current space.
 * opts: x, y, + all layoutText options. `fit: {h}` shrinks the font until the block is at most h tall.
 * Returns the layout (use .height to stack blocks).
 */
export function paintText(c, text, opts = {}) {
  let o = { x: 0, y: 0, ...opts };
  let L = layoutText(text, o);
  if (o.fit && o.fit.h) {
    let guard = 0;
    const min = o.fit.min || 14;
    while (L.height > o.fit.h && o.size > min && guard++ < 24) {
      const k = Math.max(0.86, Math.min(0.96, Math.sqrt(o.fit.h / L.height)));
      const size = Math.max(min, Math.floor((o.size || 40) * k));
      const scaleRuns = (t) => (typeof t === 'string' ? t : t.map((r) => (typeof r === 'string' || !r.size ? r : { ...r, size: Math.max(min, Math.floor(r.size * size / o.size)) })));
      text = scaleRuns(text); o = { ...o, size }; L = layoutText(text, o);
    }
  }
  if (o.fit && L.style.size < (o.warnBelow ?? 24) && L.style.size < (opts.size || 40)) warn(`text shrunk to ${L.style.size}px to fit: "${clip(text)}" - give it more room or fewer words`);
  if (diag.box && !o.noCheck) {
    const l = o.x + L.box.x, r = l + L.width, b = o.y + L.box.y + L.height;
    if (r > diag.box.w + 4 || l < -4 || b > diag.box.h + 4) warn(`text "${clip(text)}" overflows its ${Math.round(diag.box.w)}x${Math.round(diag.box.h)} sprite (clipped) - set maxWidth or enlarge the sprite`);
  }
  paintLayout(c, L, o.x, o.y);
  return L;
}
/** Paint an existing layoutText() result at (x, y). */
export function paintLayout(c, L, x = 0, y = 0) {
  c.save(); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  let font = null, color = null;
  for (const g of L.glyphs) {
    const f = fontCss(g.font, g.size);
    if (f !== font) { c.font = f; font = f; }
    if (g.color !== color) { c.fillStyle = g.color; color = g.color; }
    c.fillText(g.ch, x + g.x, y + g.y);
  }
  c.restore();
}
