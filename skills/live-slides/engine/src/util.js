// Small math / easing / colour helpers shared by the engine and by scenes (exposed as Deck.util, Deck.ease).
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 0 below a, 1 above b, linear in between. */
export const ramp = (a, b, x) => clamp((x - a) / (b - a || 1e-6));
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

export const ease = {
  lin: (x) => clamp(x),
  in2: (x) => { x = clamp(x); return x * x; },
  out2: (x) => { x = clamp(x); return 1 - (1 - x) * (1 - x); },
  io2: (x) => { x = clamp(x); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; },
  in3: (x) => { x = clamp(x); return x * x * x; },
  out3: (x) => 1 - Math.pow(1 - clamp(x), 3),
  io3: (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; },
  out4: (x) => 1 - Math.pow(1 - clamp(x), 4),
  io4: (x) => { x = clamp(x); return x < 0.5 ? 8 * x ** 4 : 1 - Math.pow(-2 * x + 2, 4) / 2; },
  out5: (x) => 1 - Math.pow(1 - clamp(x), 5),
  outExpo: (x) => { x = clamp(x); return x === 1 ? 1 : 1 - Math.pow(2, -10 * x); },
  ioExpo: (x) => { x = clamp(x); return x === 0 ? 0 : x === 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2; },
  outBack: (x, k = 1.4) => { x = clamp(x) - 1; return 1 + (k + 1) * x * x * x + k * x * x; },
  spring: (x, f = 1.6, d = 5) => { x = clamp(x, 0, 10); return 1 - Math.exp(-d * x) * Math.cos(TAU * f * x); },
};

/** Deterministic PRNG: const r = rng(7); r() -> [0,1). */
export function rng(seed = 1) {
  let t = seed >>> 0;
  return () => {
    t |= 0; t = (t + 0x6d2b79f5) | 0;
    let e = Math.imul(t ^ (t >>> 15), 1 | t);
    e = (e + Math.imul(e ^ (e >>> 7), 61 | e)) ^ e;
    return ((e ^ (e >>> 14)) >>> 0) / 4294967296;
  };
}
/** Stateless hash of a number -> [0,1). */
export const hash = (i) => { const t = Math.sin(i * 127.1 + 311.7) * 43758.5453; return t - Math.floor(t); };

let _cc = null;
const _cache = new Map();
/** Any CSS colour -> [r,g,b,a] in 0..1. */
export function rgba(css) {
  if (Array.isArray(css)) return css.length === 3 ? [...css, 1] : css;
  let v = _cache.get(css);
  if (v) return v;
  if (!_cc) { const c = document.createElement('canvas'); c.width = c.height = 1; _cc = c.getContext('2d', { willReadFrequently: true }); }
  _cc.clearRect(0, 0, 1, 1);
  _cc.fillStyle = '#000'; _cc.fillStyle = css; _cc.fillRect(0, 0, 1, 1);
  const d = _cc.getImageData(0, 0, 1, 1).data;
  const m = /rgba?\(([^)]+)\)/.exec(_cc.fillStyle);
  if (m) { const p = m[1].split(',').map(Number); v = [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1]; }
  else if (_cc.fillStyle[0] === '#') { const n = parseInt(_cc.fillStyle.slice(1), 16); v = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, 1]; }
  else v = [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
  _cache.set(css, v);
  return v;
}
/** rgba() with alpha multiplied: withAlpha('#fff', .2) -> 'rgba(255,255,255,0.2)'. */
export function withAlpha(css, a) {
  const c = rgba(css);
  return `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${+(c[3] * a).toFixed(3)})`;
}
/** Mix two CSS colours, returns css string. */
export function mixColor(a, b, t) {
  const x = rgba(a), y = rgba(b);
  return `rgba(${Math.round(lerp(x[0], y[0], t) * 255)},${Math.round(lerp(x[1], y[1], t) * 255)},${Math.round(lerp(x[2], y[2], t) * 255)},${+lerp(x[3], y[3], t).toFixed(3)})`;
}
