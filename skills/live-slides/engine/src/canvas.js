// One long take over a canvas larger than the screen: mount ordinary 1920x1080 page definitions onto it and move a 2D camera.
import { keys } from './world.js';

/** Camera view that shows the rectangle (x0,y0)-(x1,y1): [centre x, centre y, log(zoom)]. pad > 1 leaves a margin. */
export function fit(x0, y0, x1, y1, pad = 1) { return [(x0 + x1) / 2, (y0 + y1) / 2, Math.log(Math.min(1920 / ((x1 - x0) * pad), 1080 / ((y1 - y0) * pad)))]; }

/**
 * Camera keyframes for a canvas layer: [{ beat, at, v: Deck.fit(...) or [x, y, Math.log(zoom)], ease }].
 * Zoom is interpolated on a log scale, so the picture grows by the same ratio every frame.
 * Returns apply(s, ...layers): sets layer.cam and returns { x, y, zoom }.
 */
export function camKeys(list) {
  const f = keys(list);
  return (s, ...layers) => { const c = f(s), cam = { x: c[0], y: c[1], zoom: Math.exp(c[2]) }; for (const L of layers) { L.cam.x = cam.x; L.cam.y = cam.y; L.cam.zoom = cam.zoom; } return cam; };
}

/**
 * Put a page on the canvas. def has the same shape as a scene ({ beats, notes, create(ctx) }) and is written in its own
 * 1920x1080 coordinates and its own beat numbers; o = { x, y, w } is where it sits on the canvas, o.beat0 the scene beat
 * its first beat is, o.travel the seconds the camera needs to reach it (the page's first beat starts after that).
 * The page stays hidden until the camera sets off towards it, then stays on the canvas.
 * Inside the page ctx.canvas is true (skip per-page frames and logos) and ctx.bg() does nothing.
 * Returns { rect: [x, y, w, h], layers, update(s, cam) } - call update every frame with the canvas camera.
 */
export function mount(ctx, def, o) {
  const sc = o.w / 1920, off = o.beat0 || 0, tr = o.travel ?? 0, layers = [];
  const sh = (sp) => { if (typeof sp === 'number') sp = { beat: sp }; if (!sp || typeof sp !== 'object') return sp; const b = sp.beat || 0; return { ...sp, beat: b + off, at: (sp.at || 0) + (b === 0 ? tr : 0) }; };
  const wrap = (L) => {
    for (const n of ['text', 'sprite', 'rect', 'path', 'image']) { const f = L[n].bind(L); L[n] = (...a) => { const i = a.length - 1; if (a[i] && typeof a[i] === 'object' && !Array.isArray(a[i])) a[i] = { ...a[i], in: sh(a[i].in), out: sh(a[i].out) }; return f(...a); }; }
    const sp = L.span.bind(L); L.span = (b, t) => sp(b + off, t + (b === 0 ? tr : 0)); L.canvas = true; return L;
  };
  const pctx = Object.create(ctx); pctx.bg = () => ({}); pctx.canvas = true;
  pctx.layer = (lo = {}) => { const L = wrap(ctx.layer({ ...lo, world: true, in: sh(lo.in), out: sh(lo.out) })); layers.push(L); return L; };
  const inst = def.create(pctx) || {};
  // the page reads its own beat numbers and seconds (its beat 0 counts from the camera's arrival)
  const sub = (s) => { const q = Object.create(s);
    q.k = (b, t0 = 0, t1, e) => s.k(b + off, t0 + (b === 0 ? tr : 0), t1 == null ? t1 : t1 + (b === 0 ? tr : 0), e);
    q.abs = (b, at = 0) => s.abs(b + off, at + (b === 0 ? tr : 0)); q.at = (b = 0) => s.at(b + off) - (b === 0 ? tr : 0);
    q.on = (b = 0) => s.on(b + off) && (b !== 0 || s.at(off) >= tr); q.off = off;
    Object.defineProperty(q, 'beat', { get: () => s.beat - off }); Object.defineProperty(q, 'p', { get: () => s.p.slice(off) }); return q; };
  return { rect: [o.x, o.y, o.w, o.w * 9 / 16], layers,
    update(s, cam) { const vis = s.k(off, 0, Math.max(0.3, tr * 0.5)); for (const L of layers) { L.cam.zoom = cam.zoom * sc; L.cam.x = (cam.x - o.x) / sc; L.cam.y = (cam.y - o.y) / sc; L.alpha = vis; } if (inst.update) inst.update(sub(s)); } };
}
