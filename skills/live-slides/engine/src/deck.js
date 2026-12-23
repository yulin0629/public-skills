// Deck controller: scene registry, beat state machine, transitions, render loop, input, headless test API.
import * as THREE from 'three';
import { createGfx, createView } from './gfx.js';
import { Layer } from './layer.js';
import { makeBg, makeShader, makeParticles, makeTransition, TRANSITIONS } from './fx.js';
import { loadFonts } from './type.js';
import { theme } from './theme.js';
import * as util from './util.js';
import { ease, clamp } from './util.js';
import { mountUi } from './ui.js';
import { diag, warn } from './diag.js';
import { makeWorld } from './world.js';

const defs = [];
const customTransitions = {};
/** Register a scene (one "slide"). See references/api.md. */
export function scene(def) {
  if (!def || !def.id) throw new Error('Deck.scene: `id` is required');
  if (!/^[a-z][a-z0-9]*$/.test(def.id)) throw new Error(`Deck.scene: id "${def.id}" must be lowercase letters/digits, starting with a letter`);
  if (defs.some((d) => d.id === def.id)) throw new Error(`Deck.scene: duplicate id "${def.id}"`);
  def._src = (document.currentScript && document.currentScript.dataset.src) || '';
  defs.push(def);
}
/** Register a custom transition: Deck.transition('name', { dur, glsl: 'vec4 tr(vec2 uv,float p){...}' }). */
export function transition(name, def) { customTransitions[name] = def; }

const declaredBeats = (def) => (Array.isArray(def.beats) ? def.beats.length : typeof def.beats === 'number' ? def.beats : 0);

export async function start({ canvas = document.getElementById('stage'), ui = document.getElementById('ui') } = {}) {
  const qs = new URLSearchParams(location.search);
  const headless = qs.has('headless');
  const fail = (msg) => { const d = document.createElement('div'); d.className = 'cd-fatal'; d.textContent = msg; ui.append(d); };
  if (!defs.length) { fail('No scenes registered. Add files to scenes/ that call Deck.scene({...}).'); window.ready = true; return null; }
  let gfx;
  try { gfx = createGfx(canvas, { headless }); } catch (e) { console.error(e); fail('This presentation needs WebGL 2. Open it in a current Chrome, Edge, Safari or Firefox.'); window.ready = true; return null; }
  await loadFonts();
  const view = createView();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0, px: 960, py: 540, down: false };
  const raw = gfx.target({ depth: true }), A = gfx.target({ type: THREE.UnsignedByteType }), B = gfx.target({ type: THREE.UnsignedByteType }), OUT = gfx.target({ type: THREE.UnsignedByteType });
  const thumbT = gfx.target({ w: 384, h: 216, type: THREE.UnsignedByteType });
  let prevOf = -1;                                              // the scene prevT was filled for
  const prevT = gfx.target({ type: THREE.UnsignedByteType });   // last frame of the previous scene, for match cuts (ctx.prev)
  const listeners = {};
  const emit = (n, v) => (listeners[n] || []).forEach((f) => f(v));
  const errors = [];
  /** Reduced motion: every beat shows its finished picture. Set by the system preference or ?motion=full|reduced, toggled with M. Screenshots (headless) always play in full. */
  let reduced = !headless && (qs.has('motion') ? qs.get('motion') === 'reduced' : matchMedia('(prefers-reduced-motion: reduce)').matches);
  const report = (where, e) => { const msg = `[deck] ${where}: ${e && e.message ? e.message : e}`; errors.push(msg); console.error(msg, e && e.stack ? '\n' + e.stack : ''); };

  class Runner {
    constructor(def, i) {
      this.def = def; this.i = i; this.inst = null; this.ready = false; this.ctx = null; this.beats = null; this.enterDelay = 0;
      const self = this;
      this.s = {
        t: 0, dt: 0, beat: 0, p: [0], n: 1, dir: 1, enter: 1, exit: 0, mouse, view, _since: [0],
        /** Seconds into beat i (0..dur). */
        at(i) { return i < this.n ? this.p[i] * self.beats[i].dur : 0; },
        /** Eased 0..1 progress of the window [t0,t1] seconds inside beat i. */
        k(i, t0 = 0, t1 = null, e = ease.io3) { if (i >= this.n || i < 0) return 0; const d = self.beats[i].dur; if (t1 == null) t1 = d; return e(clamp((this.p[i] * d - t0) / Math.max(1e-4, t1 - t0))); },
        /** true once beat i has started. */
        on(i) { return i < this.n && this.p[i] > 0; },
        /** Story time: seconds of animation played so far across all beats (monotonic; runs backwards when stepping back). */
        get T() { let t = 0; for (let i = 0; i < this.n; i++) t += this.p[i] * self.beats[i].dur; return t; },
        /** Story time of the moment `at` seconds into beat i. */
        abs(i, at = 0) { let t = 0; for (let j = 0; j < Math.min(i, this.n); j++) t += self.beats[j].dur; return t + at; },
        /** Length of beat i in seconds. */
        dur(i) { return i < this.n ? self.beats[i].dur : 0; },
      };
    }
    count() { return this.beats ? this.beats.length : Math.max(1, declaredBeats(this.def), (this.def.notes || []).length); }
    async init() {
      if (this.ready) return;
      if (this._init) return this._init;
      this._init = (async () => {
        const drawables = [], layers = [], res = [];
        const ctx = this.ctx = {
          THREE, gfx, view, theme, ease, util, mouse, deck: api, headless, drawables, layers,
          /** New 2D layer (1920x1080 space). */
          layer(o) { const L = new Layer(ctx, o); layers.push(L); drawables.push(L); return L; },
          /** Animated full-screen background preset. */
          bg(name, o) { const b = makeBg(ctx, name, o); drawables.push(b); return b; },
          /** Custom full-screen fragment shader drawable. */
          shader(frag, u, o) { const p = makeShader(ctx, frag, u, o); drawables.push(p); return p; },
          /** 3D world with sky, light, fog, props and a keyframed camera (see references/film.md). */
          world(o) { const w = makeWorld(ctx, o); drawables.push(w); return w; },
          /** The previous scene's last frame as a texture, for match cuts: W.plate(ctx.prev, ...). */
          prev: prevT,
          /** Morphing particle cloud (additive). */
          particles(o) { const p = makeParticles(ctx, o); drawables.push(p); return p; },
          /** Render target owned by this scene. */
          target(o) { const t = gfx.target(o); res.push({ dispose: () => gfx.free(t) }); return t; },
          /** Register anything with dispose() to be freed with the scene. */
          track(x) { res.push(x); return x; },
          asset(name) { const a = window.__ASSETS || {}; if (a[name]) return a[name]; if (!/^(data:|https?:|blob:|\.|\/)/.test(name)) console.error(`[deck] asset "${name}" not found in assets/`); return name; },
        };
        ctx._res = res;
        let inst = null; diag.scene = this.def.id;
        try { inst = this.def.create ? this.def.create(ctx) : null; if (inst && typeof inst.then === 'function') inst = await inst; }
        catch (e) {
          report(`scene "${this.def.id}" create() failed (${this.def._src})`, e);
          for (const d of drawables) d.dispose && d.dispose(); drawables.length = 0; layers.length = 0;
          const L = ctx.layer();
          L.rect({ x: 0, y: 0, w: 1920, h: 1080, fill: '#2a0b0b' });
          L.text(`場景「${this.def.id}」建立失敗`, { x: 120, y: 380, size: 64, font: 'bold', color: '#ff8a8a', markup: false });
          L.text(String(e && e.message ? e.message : e), { x: 120, y: 500, size: 34, font: 'mono', color: '#ffd0d0', maxWidth: 1680, markup: false });
          inst = null;
        }
        this.inst = inst || {};
        // ---- beats: declared + inferred from declarative in/out specs
        const d = this.def.beats, decl = Array.isArray(d) ? d.map((b) => ({ ...b })) : Array.from({ length: typeof d === 'number' ? d : 0 }, () => ({}));
        let n = Math.max(1, decl.length, (this.def.notes || []).length); const ends = [];
        for (const L of layers) for (const el of L.els) for (const sp of [el.in, el.out]) if (sp) { n = Math.max(n, sp.beat + 1); ends[sp.beat] = Math.max(ends[sp.beat] || 0, sp.at + sp.dur); }
        for (const L of layers) for (const sp of [L.in, L.out]) if (sp) { n = Math.max(n, sp.beat + 1); ends[sp.beat] = Math.max(ends[sp.beat] || 0, sp.at + sp.dur); }
        // static bounds check (elements that start outside the canvas on purpose can ignore the warning)
        for (const L of layers) for (const el of L.els) {
          if (L.world) continue;
          let b = null;
          if (el.box && el.L) b = [el.x + el.box.x, el.y + el.box.y, el.box.w, el.box.h]; else if (el.w != null && el.h != null) b = [el.x, el.y, el.w, el.h];
          if (b && b[2] > 0 && (b[0] < -6 || b[1] < -6 || b[0] + b[2] > 1926 || b[1] + b[3] > 1086)) warn(`an element at x=${Math.round(b[0])} y=${Math.round(b[1])} w=${Math.round(b[2])} h=${Math.round(b[3])} extends beyond the 1920x1080 canvas`);
        }
        for (const L of layers) for (const sp of L.spans || []) { n = Math.max(n, sp.beat + 1); ends[sp.beat] = Math.max(ends[sp.beat] || 0, sp.at + sp.dur); }
        this.beats = Array.from({ length: n }, (_, i) => { const b = decl[i] || {}; return { hold: 3, delay: 0, ...b, dur: Math.max(b.dur || 0, ends[i] || 0, 0.4) }; });
        const s = this.s; s.n = n; s.p = new Array(n).fill(0); s._since = new Array(n).fill(0);
        this.ready = true;
      })();
      return this._init;
    }
    release() {
      if (!this.ready) return;
      try { this.inst.dispose && this.inst.dispose(); } catch (e) { report(`scene "${this.def.id}" dispose()`, e); }
      for (const d of this.ctx.drawables) d.dispose && d.dispose();
      for (const r of this.ctx._res) r.dispose && r.dispose();
      this.inst = null; this.ctx = null; this.ready = false; this._init = null; this._bad = false;
    }
    reset(beat = 0, complete = false) {
      const s = this.s; beat = clamp(beat, 0, s.n - 1); s.t = 0; s.beat = beat; s.enter = 1; s.exit = 0; s.dir = 1;
      for (let i = 0; i < s.n; i++) { const done = i < beat || (complete && i <= beat); s.p[i] = done ? 1 : 0; s._since[i] = done ? 30 : 0; }
      if (this.inst.enter) try { this.inst.enter(s); } catch (e) { report(`scene "${this.def.id}" enter()`, e); }
    }
    step(dt) {
      const s = this.s, bs = this.beats; s.dt = dt; s.t += dt;
      // reduced motion: started beats are complete and s.t stands still at the scene's total length, so looping motion stops and is not at its first frame
      if (reduced) { s.dt = 1e-4; s.t = s.abs(s.n); }
      for (let i = 0; i < s.n; i++) {
        if (reduced) { s._since[i] = i <= s.beat ? s._since[i] + dt : 0; s.p[i] = i <= s.beat ? 1 : 0; continue; }
        if (i <= s.beat) { s._since[i] += dt; const delay = (bs[i].delay || 0) + (i === 0 ? this.enterDelay : 0); if (s._since[i] >= delay) s.p[i] = Math.min(1, s.p[i] + (dt / bs[i].dur) * (i < s.beat ? 3 : 1)); }
        else { s._since[i] = 0; s.p[i] = Math.max(0, s.p[i] - (dt / bs[i].dur) * 2.4); }
      }
      for (const L of this.ctx.layers) L.auto(s);
      if (this.inst.update && !this._bad) try { this.inst.update(s); } catch (e) { this._bad = true; report(`scene "${this.def.id}" update() threw (${this.def._src})`, e); }
    }
    render(out) {
      const s = this.s; gfx.clear(raw, new THREE.Color(...util.rgba(theme.bg).slice(0, 3)), 1);
      try { if (this.inst.render) this.inst.render(raw, s); else for (const d of this.ctx.drawables) d.render(raw, s); }
      catch (e) { if (!this._badR) { this._badR = true; report(`scene "${this.def.id}" render() threw (${this.def._src})`, e); } }
      const po = typeof this.def.post === 'function' ? this.def.post(s) : this.def.post;
      gfx.post(raw, out, { ...theme.post, ...(po || {}), time: s.t });
    }
  }

  const R = defs.map((d, i) => new Runner(d, i));
  let shown = A, hold = null, holdT = -1, holdFade = null;   // reduced motion: crossfade from `hold` (a copy of the last picture) to the live scene; holdT < 0 = no crossfade
  const HOLD_DUR = 0.35;
  let cur = -1, tr = null, auto = false, black = 0, blackT = 0, time = 0, last = 0, paused = false, queued = 0;
  const thumbs = new Array(R.length).fill(null);
  const trCache = {};
  const getTr = (name) => {
    const def = customTransitions[name] || TRANSITIONS[name];
    if (!def) { if (name && name !== 'fade') console.warn(`[deck] unknown transition "${name}", using "fade". Available: ${Object.keys({ ...TRANSITIONS, ...customTransitions }).join(', ')}`); name = 'fade'; }
    const d = customTransitions[name] || TRANSITIONS[name];
    if (!trCache[name]) { try { trCache[name] = { def: d, inst: makeTransition(gfx, d) }; } catch (e) { report(`transition "${name}"`, e); return getTr('fade'); } }
    return trCache[name];
  };

  // ---- adaptive resolution. Judges the median frame gap of 1.5 s windows (a few long gaps from loading or a hidden tab do not
  // count); a slow window lowers the render size one step. It never climbs back: redrawing all text for each change is a hitch
  // of its own, and climbing would swing between two sizes. One exception: if the lowest step is not faster than before (the
  // display itself runs at 30 Hz, or the CPU is the limit), the original size returns and the check ends. Only times of the same
  // page are compared: after a page change the comparison starts again (one step up, then down).
  const STEPS = [1, 0.8, 0.65, 0.5], SLOW = 27;   // SLOW: ms per frame, about 37 fps
  const speed = { on: !headless && !qs.get('px'), lvl: 0, from: 0, base: 0, page: -1, gaps: [], sum: 0, skip: 500 };
  function watchSpeed(ms) {
    if (!speed.on) return;
    if (ms > 1000 || document.hidden) { speed.gaps = []; speed.sum = 0; speed.skip = 500; return; }
    if (speed.skip > 0) { speed.skip -= ms; return; }   // the first frames after a size change or a pause
    speed.gaps.push(ms); speed.sum += ms;
    if (speed.sum < 1500 || speed.gaps.length < 8) return;
    const med = speed.gaps.sort((a, b) => a - b)[speed.gaps.length >> 1]; speed.gaps = []; speed.sum = 0;
    if (speed.base && speed.page !== cur) speed.base = -1;   // -1: measured on another page, take a new one but keep `from`
    if (speed.lvl === STEPS.length - 1) {
      if (speed.base < 0) { speed.lvl--; resize(); return; }
      speed.on = false; if (med > speed.base * 0.9) { speed.lvl = speed.from; resize(); } return;
    }
    if (med <= SLOW) { speed.base = 0; return; }
    if (speed.base <= 0) { if (!speed.base) speed.from = speed.lvl; speed.base = med; speed.page = cur; }
    speed.lvl++; resize();
  }
  function resize() {
    const cw = canvas.clientWidth || innerWidth, ch = canvas.clientHeight || innerHeight;
    let dpr = Math.min(devicePixelRatio || 1, 2); if (qs.get('px')) dpr = +qs.get('px');
    let pw = cw * dpr, ph = ch * dpr; const k = Math.min(1, Math.sqrt((2560 * 1440) / (pw * ph))); pw = Math.round(pw * k); ph = Math.round(ph * k);
    pw = Math.round(pw * STEPS[speed.lvl]); ph = Math.round(ph * STEPS[speed.lvl]);
    // these two pictures are not redrawn every frame, so carry them over (resizing a target empties it)
    const keep = cur < 0 ? [] : [prevT, hold].filter(Boolean).map((t) => { const c = gfx.target({ w: t.width, h: t.height, type: THREE.UnsignedByteType }); gfx.copy(t, c); return [t, c]; });
    view.resize(pw, ph); gfx.resize(Math.max(2, pw), Math.max(2, ph));
    for (const [t, c] of keep) { gfx.copy(c, t); gfx.free(c); }
    speed.gaps = []; speed.sum = 0; speed.skip = 500;
    for (const r of R) if (r.ready) { for (const L of r.ctx.layers) L.refresh(); if (r.inst.resize) try { r.inst.resize(); } catch (e) { report(`scene "${r.def.id}" resize()`, e); } }
  }

  function snap(i) {
    try {
      R[i].render(A); gfx.copy(A, thumbT);
      const px = new Uint8Array(384 * 216 * 4); gfx.r.readRenderTargetPixels(thumbT, 0, 0, 384, 216, px);
      const c = document.createElement('canvas'); c.width = 384; c.height = 216; const x = c.getContext('2d'); const img = x.createImageData(384, 216);
      for (let y = 0; y < 216; y++) img.data.set(px.subarray((215 - y) * 384 * 4, (216 - y) * 384 * 4), y * 384 * 4);
      x.putImageData(img, 0, 0); thumbs[i] = c.toDataURL('image/jpeg', 0.8);
    } catch { /* ignore */ }
  }
  /** Render scene i-1 in its final state into prevT so scene i can start a match cut from it. */
  async function fillPrev(i) {
    const a = R[i - 1], live = cur === i - 1 && a.ready, beat = live && a.s.beat < a.s.n - 1 ? a.s.beat : -1;   // beat: jumped away before its last beat
    try {
      if (!live || beat >= 0) { await a.init(); a.reset(a.s.n - 1, true); a.step(1e-4); }
      a.render(A); gfx.copy(A, prevT); prevOf = i;
      if (beat >= 0) { a.reset(beat, true); a.step(1e-4); }
      if (!live && !paused && Math.abs(i - 1 - cur) > 1) a.release();
    } catch (e) { report(`match cut: could not render previous scene "${a.def.id}"`, e); }
  }
  function housekeeping() {
    R.forEach((r, i) => { if (Math.abs(i - cur) > 1 && !(tr && (tr.from === i || tr.to === i))) r.release(); });
    const next = R[cur + 1];
    if (next && !headless) setTimeout(() => { if (cur + 1 === next.i) next.init().then(() => getTr(next.def.enterWith || 'fade')); }, 250);
  }
  function finish() {
    if (!tr) return;
    const { to } = tr; R[tr.from].s.exit = 0; R[to].s.enter = 1; R[to].enterDelay = 0;
    const from = tr.from; tr = null; cur = to;
    try { R[from].inst.exit && R[from].inst.exit(R[from].s); } catch { /* ignore */ }
    emit('move'); housekeeping();
    if (queued) { queued = 0; api.advance(); }
  }

  /** Reduced motion: keep a copy of the picture on screen and crossfade from it. Call before the state changes. */
  function holdPicture() {
    hold = hold || gfx.target({ type: THREE.UnsignedByteType }); holdFade = holdFade || makeTransition(gfx, TRANSITIONS.fade);
    gfx.copy(shown, hold); holdT = 0;
  }

  const api = {
    gfx, view, theme, scenes: defs, errors, warnings: diag.warnings,
    get cur() { return cur; }, get auto() { return auto; }, get transitioning() { return !!tr; }, get reduced() { return reduced; },
    on(n, f) { (listeners[n] = listeners[n] || []).push(f); return api; },
    thumb: (i) => thumbs[i],
    advance() {
      if (cur < 0) return;
      if (tr) { tr.speed = 3.5; queued = 1; return; }
      const r = R[cur];
      if (r.s.beat < r.s.n - 1) { if (reduced) holdPicture(); r.s.beat++; r.s.dir = 1; emit('move'); }
      else if (cur < R.length - 1) api.go(cur + 1, { with: defs[cur + 1].enterWith || 'fade' });
    },
    back() {
      if (cur < 0) return;
      if (tr) { tr.speed = 3.5; return; }
      const r = R[cur]; r.s.dir = -1;
      if (r.s.beat > 0) { if (reduced) holdPicture(); r.s.beat--; emit('move'); }
      else if (cur > 0) api.go(cur - 1, { with: defs[cur].enterWith || 'fade', reverse: true, beat: Infinity });
    },
    async go(i, { with: name = 'fade', reverse = false, beat = 0 } = {}) {
      if (i === cur || i < 0 || i >= R.length || api._busy) return;
      api._busy = true;
      try {
        const r = R[i]; await r.init();
        if (beat === Infinity) beat = r.s.n - 1;
        if (reduced && cur >= 0) holdPicture();
        // a page that shows the previous one (ctx.prev) needs it however it is reached: match cut, direct jump, first page opened
        if (r.def.enterWith === 'match' && i > 0 && (reduced || !reverse || prevOf !== i)) await fillPrev(i);
        if (reduced && cur >= 0) {   // no transition: the new scene's finished picture fades in over the old one
          const from = cur;
          if (!thumbs[from]) snap(from);
          r.enterDelay = 0; r.reset(beat, reverse); cur = i;
          try { R[from].inst.exit && R[from].inst.exit(R[from].s); } catch { /* ignore */ }
          emit('move'); housekeeping(); return;
        }
        const T = getTr(name), isMatch = name === 'match', tdur = r.def.enterDur ?? T.def.dur;
        r.enterDelay = reverse || cur < 0 ? 0 : (isMatch || T.def.wait) ? tdur : T.def.dur * 0.12;   // wait: the entering scene starts its first beat only when the transition has finished
        r.reset(beat, reverse);
        if (cur < 0) { cur = i; emit('move'); housekeeping(); return; }
        if (!thumbs[cur]) snap(cur);
        holdT = -1; tr = { from: cur, to: i, T, name, p: 0, t: 0, dur: tdur * (reverse ? 0.6 : 1), speed: 1, reverse };
        emit('move');
      } finally { api._busy = false; }
    },
    /** Jump to a scene (index or id) and beat without the scene's own transition. */
    jump(target, beat = 0) {
      const i = typeof target === 'number' ? target : defs.findIndex((d) => d.id === target);
      if (i < 0 || i >= R.length) return;
      if (tr) finish();
      if (i === cur) { if (reduced) holdPicture(); R[i].reset(beat); emit('move'); return; }
      api.go(i, { with: 'fade', beat });
    },
    setAuto(v) { auto = v; emit('auto'); },
    /** Reduced motion on or off; crossfades from the picture on screen. */
    setReduced(v) { if (cur >= 0) holdPicture(); reduced = !!v; if (reduced && tr) finish(); },
    toggleBlack() { black = black ? 0 : 1; },
    info() {
      const r = R[tr ? tr.to : cur];
      return { scene: r.def.id, index: r.i, total: R.length, beat: r.s.beat, beats: r.count(), title: r.def.title || r.def.id, notes: (r.def.notes || [])[r.s.beat] || '' };
    },
  };

  function tick(dt) {
    if (!reduced) time += dt;
    if (holdT >= 0) { holdT += dt; if (holdT >= HOLD_DUR) holdT = -1; }
    const m = 1 - Math.exp(-5 * dt); mouse.x += (mouse.tx - mouse.x) * m; mouse.y += (mouse.ty - mouse.y) * m;
    blackT += (black - blackT) * (1 - Math.exp(-6 * dt));
    if (tr) {
      tr.t += dt * tr.speed; tr.p = clamp(tr.t / tr.dur);
      const a = R[tr.from], b = R[tr.to]; const q = tr.reverse ? 1 - tr.p : tr.p;
      (tr.reverse ? b : a).s.exit = q; (tr.reverse ? a : b).s.enter = q;
      a.step(dt); b.step(dt);
      if (tr.p >= 1) finish();
    } else if (cur >= 0) {
      const r = R[cur]; r.step(dt);
      if (auto) {
        const b = r.beats[r.s.beat];
        if (r.s._since[r.s.beat] > (b.delay || 0) + b.dur + (b.hold ?? 3)) { if (cur === R.length - 1 && r.s.beat === r.s.n - 1) api.setAuto(false); else api.advance(); }
      }
    }
  }
  function draw() {
    if (cur < 0) return;
    let out = A;
    if (tr) {
      const a = R[tr.from], b = R[tr.to];
      if (tr.reverse) { b.render(A); a.render(B); tr.T.inst.render(A, B, 1 - tr.p, OUT, time); }
      else { a.render(A); if (!(tr.T.def.wait && tr.p < 0.9)) b.render(B); tr.T.inst.render(A, B, tr.p, OUT, time); }   // wait: the entering scene is not on screen until the end, so do not draw it twice over
      out = OUT;
    } else {
      R[cur].render(A);
      if (holdT >= 0) { holdFade.render(hold, A, holdT / HOLD_DUR, OUT, time); out = OUT; }
    }
    shown = out; gfx.present(out, time, blackT);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (paused) return;
    const gap = Math.max(0, now - last), dt = Math.min(0.05, gap / 1000); last = now;
    watchSpeed(gap);
    tick(dt); draw();
  }

  // ---- input
  if (!headless) {
    addEventListener('resize', resize);
    const loc = (e) => { const r = canvas.getBoundingClientRect(); const cx = ((e.clientX - r.left) / r.width) * 2 - 1, cy = 1 - ((e.clientY - r.top) / r.height) * 2; return [cx, cy, ...view.fromClip(cx, cy)]; };
    const hook = (type, e) => { const r = R[cur]; if (cur < 0 || !r.ready || !r.inst.pointer) return false; const [, , px, py] = loc(e); try { return !!r.inst.pointer(type, px, py, r.s); } catch { return false; } };
    addEventListener('pointermove', (e) => { const [cx, cy, px, py] = loc(e); mouse.tx = cx; mouse.ty = cy; mouse.px = px; mouse.py = py; hook('move', e); });
    let sx = 0, sy = 0, st = 0, captured = false;
    canvas.addEventListener('pointerdown', (e) => { mouse.down = true; sx = e.clientX; sy = e.clientY; st = performance.now(); captured = hook('down', e); if (captured) canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointerup', (e) => {
      mouse.down = false; const was = captured; captured = false; hook('up', e); if (was) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? api.advance() : api.back(); return; }
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12 && performance.now() - st < 600 && e.button !== 2) api.advance();
    });
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); api.back(); });
  }

  // ---- headless / test API (used by scripts/shot.mjs)
  api.test = {
    resize, draw,
    list: () => R.map((r) => ({ id: r.def.id, title: r.def.title || r.def.id, enterWith: r.def.enterWith || 'fade', beats: r.count(), src: r.def._src })),
    /** Beat durations (seconds) of a scene that has been created. */
    durs: (id) => { const r = R[defs.findIndex((d) => d.id === id)]; return r && r.beats ? r.beats.map((b) => b.dur) : []; },
    /** Put scene `id` at `beat`, `t` seconds into that beat (default: finished), and draw one frame. */
    async seek(id, beat = 0, t = null) {
      paused = true; const i = defs.findIndex((d) => d.id === id); if (i < 0) throw new Error('no scene ' + id);
      const r = R[i]; await r.init(); tr = null; if ((r.def.enterWith || '') === 'match' && i > 0) { cur = -9; await fillPrev(i); }
      cur = i; r.enterDelay = 0; r.reset(0);
      beat = clamp(beat, 0, r.s.n - 1); const h = 1 / 60;
      for (let b = 0; b <= beat; b++) {
        r.s.beat = b; const bb = r.beats[b];
        const span = b < beat ? (bb.delay || 0) + bb.dur + 0.5 : t == null ? (bb.delay || 0) + bb.dur + 0.5 : t;
        for (let x = 0; x < span; x += h) { time += h; r.step(Math.min(h, span - x)); }
      }
      draw();
      R.forEach((o, j) => { if (j !== i && j !== i - 1) o.release(); });
      return { beats: r.s.n, errors: errors.slice() };
    },
    /** After seek(): play the current scene on by `seconds` without replaying it, and draw one frame. t = seconds since the beat started. */
    async step(seconds) {
      paused = true; const r = R[cur], h = 1 / 60;
      for (let x = 0; x < seconds - 1e-9; x += h) { time += h; r.step(Math.min(h, seconds - x)); }
      draw(); return { beat: r.s.beat, t: r.s._since[r.s.beat] };
    },
    /** Draw the transition into scene `id` at progress p (0..1). */
    async trans(id, p = 0.5) {
      paused = true; const i = defs.findIndex((d) => d.id === id); if (i < 1) return false;
      await api.test.seek(defs[i - 1].id, Infinity);
      const a = R[i - 1], b = R[i]; await a.init(); await b.init(); a.reset(a.s.n - 1, true); a.step(1e-4);
      const name = defs[i].enterWith || 'fade', T = getTr(name), isMatch = name === 'match', tdur = defs[i].enterDur ?? T.def.dur;
      if (isMatch) { a.render(A); gfx.copy(A, prevT); prevOf = i; }
      b.enterDelay = (isMatch || T.def.wait) ? tdur : T.def.dur * 0.12; b.reset(0); b.s.enter = 0;
      const h = 1 / 60; let tt = 0; while (tt < p * tdur) { tt += h; time += h; b.s.enter = a.s.exit = clamp(tt / tdur); a.step(h); b.step(h); }
      a.render(A); b.render(B); T.inst.render(A, B, p, OUT, time); gfx.present(OUT, time, 0); cur = i;
      return true;
    },
  };

  // ---- boot
  resize();
  if (!headless && !qs.has('quick')) {
    const bar = document.createElement('div'); bar.className = 'cd-load'; bar.innerHTML = '<p>Opening presentation</p><div><i></i></div>'; ui.append(bar);
    await new Promise((r) => requestAnimationFrame(r));
    for (let i = 0; i < R.length; i++) {
      await R[i].init(); R[i].reset(R[i].s.n - 1, true); R[i].step(1e-4); snap(i); R[i].release();
      bar.querySelector('i').style.width = Math.round(((i + 1) / R.length) * 100) + '%';
      await new Promise((r) => setTimeout(r, 0));
    }
    bar.remove();
  }
  const m = /^#([a-z][a-z0-9]*)(?:-(\d+))?$/.exec(location.hash || '');
  const first = m ? Math.max(0, defs.findIndex((d) => d.id === m[1])) : 0;
  await api.go(first, { beat: m && m[2] ? +m[2] - 1 : 0 });
  if (!headless) { mountUi(api, ui); last = performance.now(); requestAnimationFrame(frame); }
  else draw();
  window.__deck = api; window.ready = true;
  return api;
}
