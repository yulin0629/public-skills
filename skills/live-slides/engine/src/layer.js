// 2D layer in the virtual 1920x1080 space and its elements: Text (per-glyph animated), Sprite (canvas-painted,
// GPU-animated), Rect (SDF rounded box), Path (trimmed stroke with optional arrow head).
import * as THREE from 'three';
import { BLEND } from './gfx.js';
import { layoutText, fontCss } from './type.js';
import { ease, clamp, lerp, hash, rgba } from './util.js';
import { theme } from './theme.js';
import { diag } from './diag.js';

const QUAD = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
})();
const MAT = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...BLEND.alpha };
const PRE = 'precision highp float; uniform mat4 projectionMatrix,modelViewMatrix;\n';
const col = (c) => (c && theme[c]) || c;

/** Normalise an `in` / `out` spec: number = beat index. */
function spec(v, defStyle) {
  if (v == null || v === false) return null;
  if (typeof v === 'number') v = { beat: v };
  return { beat: 0, at: 0, dur: 0.7, style: defStyle, ...v };
}

/** Generic reveal for sprites / rects / paths. p in 0..1. */
function reveal(style, p, o = {}) {
  const d = o.dist ?? 46, e = ease.out4(p), a = ease.out2(clamp(p * 1.6));
  const f = { a: 1, dx: 0, dy: 0, s: 1, w: 1, sx: 1, sy: 1 };
  switch (style) {
    case 'none': f.a = p > 0 ? 1 : 0; break;
    case 'fade': f.a = ease.out2(p); break;
    case 'drop': f.a = a; f.dy = -(1 - e) * d; break;
    case 'left': f.a = a; f.dx = (1 - e) * d * 2.4; break;
    case 'right': f.a = a; f.dx = -(1 - e) * d * 2.4; break;
    case 'pop': f.a = clamp(p * 3); f.s = p <= 0 ? 0.001 : lerp(0.6, 1, ease.outBack(p, 1.8)); break;
    case 'zoom': f.a = a; f.s = lerp(1.18, 1, e); break;
    case 'wipe': f.a = p > 0 ? 1 : 0; f.w = ease.io3(p); break;
    case 'growX': f.a = p > 0 ? 1 : 0; f.sx = ease.out4(p); break;
    case 'growY': f.a = p > 0 ? 1 : 0; f.sy = ease.out4(p); break;
    case 'draw': f.a = p > 0 ? 1 : 0; f.w = ease.io3(p); break;
    case 'rise': default: f.a = a; f.dy = (1 - e) * d; break;
  }
  return f;
}

class El {
  constructor(layer, o, defStyle) {
    this.layer = layer; this.o = o;
    this.x = o.x || 0; this.y = o.y || 0; this.alpha = o.alpha ?? 1; this.scale = o.scale ?? 1; this.rotation = o.rotation || 0;
    this.in = spec(o.in, defStyle); this.out = spec(o.out, defStyle);
    this.fx = { a: 1, dx: 0, dy: 0, s: 1, w: 1, sx: 1, sy: 1 };
    this.z = o.z;
  }
  /** Reveal progress p (0 hidden .. 1 shown). opts: { style, dist, q } (q = hide progress 0..1). */
  show(p, opts = {}) {
    const q = opts.q || 0;
    this.fx = reveal(opts.style || (this.in && this.in.style) || this._defStyle, clamp(p) * (1 - clamp(q)), opts);
    return this;
  }
  _auto(s) {
    const i = this.in, o = this.out;
    if (!i && !o) return;
    const p = i ? s.k(i.beat, i.at, i.at + i.dur, ease.lin) : 1;
    const q = o ? s.k(o.beat, o.at, o.at + o.dur, ease.lin) : 0;
    this.show(p, { ...(i || { style: 'fade' }), q });
  }
}

// ------------------------------------------------------------------ Sprite
const SPRITE_VS = PRE + 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy+.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const SPRITE_FS = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tA; uniform float uA,uWipe,uAng,uSoft,uGain;
void main(){ vec4 c=texture(tA,vUv); float m=1.; if(uWipe<1.){ vec2 d=vec2(cos(uAng),sin(uAng)); float t=dot(vUv-.5,d)/(abs(d.x)+abs(d.y))+.5; m=smoothstep(0.,uSoft,uWipe*(1.+uSoft)-t); } o=c*(uA*m); o.rgb*=uGain; }`;

export class Sprite extends El {
  /** paint(c2d, w, h, sprite): draw in a w x h box (virtual units). */
  constructor(layer, w, h, paint, o = {}) {
    super(layer, o, 'rise'); this._defStyle = 'rise';
    this.w = w; this.h = h; this.paint = paint; this.gain = o.gain ?? 1; this.wipeAngle = o.wipeAngle ?? 0;
    this.canvas = document.createElement('canvas');
    this.tex = new THREE.CanvasTexture(this.canvas);
    { const mip = !!(this.layer && this.layer.world); Object.assign(this.tex, { colorSpace: THREE.NoColorSpace, premultiplyAlpha: true, flipY: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (mip) this.tex.anisotropy = 4; }   // world layers are seen zoomed far out: without mipmaps the minified edges alias
    this.mat = new THREE.RawShaderMaterial({ ...MAT, vertexShader: SPRITE_VS, fragmentShader: SPRITE_FS, uniforms: { tA: { value: this.tex }, uA: { value: 1 }, uWipe: { value: 1 }, uAng: { value: 0 }, uSoft: { value: 0.12 }, uGain: { value: 1 } } });
    this.mesh = new THREE.Mesh(QUAD, this.mat); this.mesh.frustumCulled = false;
    this.raster();
  }
  raster() {
    const k = clamp(this.layer.ppu() * (this.o.raster || 1), 0.5, 3);
    const cw = Math.min(4096, Math.max(2, Math.ceil(this.w * k))), ch = Math.min(4096, Math.max(2, Math.ceil(this.h * k)));
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; this.tex.dispose(); }
    const c = this.canvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch); c.setTransform(cw / this.w, 0, 0, ch / this.h, 0, 0);
    diag.box = { w: this.w, h: this.h };
    try { this.paint && this.paint(c, this.w, this.h, this); } catch (e) { console.error('sprite paint failed:', e); }
    diag.box = null;
    this.tex.needsUpdate = true;
  }
  /** Re-run the paint function (optionally a new one). */
  repaint(paint) { if (paint) this.paint = paint; this.raster(); return this; }
  _sync() {
    const f = this.fx, m = this.mesh, s = this.scale * f.s;
    m.position.set(this.x + this.w / 2 + f.dx, this.y + this.h / 2 + f.dy, 0);
    m.scale.set(this.w * s, this.h * s, 1); m.rotation.z = this.rotation;
    const u = this.mat.uniforms, a = this.alpha * f.a * this.layer._a;
    u.uA.value = a; u.uWipe.value = f.w; u.uAng.value = this.wipeAngle; u.uGain.value = this.gain; m.visible = a > 0.002;
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); }
}

// ------------------------------------------------------------------ Rect
const RECT_VS = PRE + 'in vec3 position; uniform vec2 uSize; uniform float uPad; out vec2 vP; void main(){ vP=position.xy*(uSize+2.*uPad); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const RECT_FS = `precision highp float; in vec2 vP; out vec4 o; uniform vec2 uSize; uniform float uRad,uSW,uGlow,uA; uniform vec4 uFill,uStroke;
float sdR(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){ float d=sdR(vP,uSize*.5,min(uRad,min(uSize.x,uSize.y)*.5)); float aa=fwidth(d)*1.1+1e-4; float inside=(1.-smoothstep(-aa,aa,d));
 vec4 c=vec4(uFill.rgb*uFill.a,uFill.a)*inside;
 if(uSW>0.){ float s=(1.-smoothstep(-aa,aa,abs(d+uSW*.5)-uSW*.5)); vec4 sc=vec4(uStroke.rgb*uStroke.a,uStroke.a)*s; c=sc+c*(1.-sc.a); }
 if(uGlow>0.){ vec3 gc=uSW>0.?uStroke.rgb:uFill.rgb; float g=uGlow*exp(-max(d,0.)/16.)*(1.-inside); c+=vec4(gc*g,g*.55); }
 o=c*uA; }`;

export class Rect extends El {
  /** o: x,y,w,h, radius, fill, stroke, strokeWidth, glow. Animate by assigning x/y/w/h/alpha/glow. */
  constructor(layer, o = {}) {
    super(layer, o, 'fade'); this._defStyle = 'fade';
    this.w = o.w ?? 100; this.h = o.h ?? 100; this.radius = o.radius ?? 0; this.fill = o.fill ?? 'transparent'; this.stroke = o.stroke ?? 'transparent';
    this.strokeWidth = o.strokeWidth ?? (o.stroke ? 2 : 0); this.glow = o.glow ?? 0; this.anchor = o.anchor || 'left-bottom';
    this.mat = new THREE.RawShaderMaterial({ ...MAT, vertexShader: RECT_VS, fragmentShader: RECT_FS, uniforms: { uSize: { value: new THREE.Vector2() }, uPad: { value: 0 }, uRad: { value: 0 }, uSW: { value: 0 }, uGlow: { value: 0 }, uA: { value: 1 }, uFill: { value: new THREE.Vector4() }, uStroke: { value: new THREE.Vector4() } } });
    this.mesh = new THREE.Mesh(QUAD, this.mat); this.mesh.frustumCulled = false;
  }
  _sync() {
    const f = this.fx, u = this.mat.uniforms, s = this.scale * f.s;
    const w = Math.max(0.001, this.w * f.sx), h = Math.max(0.001, this.h * f.sy);
    const pad = this.glow > 0 ? 70 : Math.max(2, this.layer.upp() * 2.5);   // margin for the anti-aliased edge, in screen pixels: a fixed 2 units is a fraction of a pixel when the camera is zoomed far out
    const x = this.x + f.dx, y = this.y + f.dy + (this.h - h); // growY keeps the bottom edge fixed
    this.mesh.position.set(x + w / 2, y + h / 2, 0); this.mesh.scale.set((w + 2 * pad) * s, (h + 2 * pad) * s, 1); this.mesh.rotation.z = this.rotation;
    u.uSize.value.set(w, h); u.uPad.value = pad; u.uRad.value = this.radius; u.uSW.value = this.strokeWidth; u.uGlow.value = this.glow;
    u.uFill.value.set(...rgba(col(this.fill))); u.uStroke.value.set(...rgba(col(this.stroke)));
    const a = this.alpha * f.a * this.layer._a; u.uA.value = a; this.mesh.visible = a > 0.002;
  }
  dispose() { this.mat.dispose(); }
}

// ------------------------------------------------------------------ Path
const PATH_VS = PRE + 'in vec3 position; in vec2 aN; in float aSide,aLen; uniform float uW,uPx; out float vS,vL; void main(){ float h=uW*.5+max(1.5,uPx*2.5); vec2 p=position.xy+aN*aSide*h; vS=aSide*h; vL=aLen; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }';
const PATH_FS = `precision highp float; in float vS,vL; out vec4 o; uniform float uW,uA,uT0,uT1,uDash,uGap,uOff; uniform vec4 uC;
void main(){ float aw=max(.75,fwidth(vS)*1.1); float a=1.-smoothstep(uW*.5-aw,uW*.5+aw,abs(vS)); a*=smoothstep(uT0-1.,uT0+1.,vL)*(1.-smoothstep(uT1-1.,uT1+1.,vL)); if(uDash>0.) a*=step(mod(vL-uOff,uDash+uGap),uDash); a*=uA*uC.a; o=vec4(uC.rgb*a,a); }`;
const FLAT_VS = PRE + 'in vec3 position; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const FLAT_FS = 'precision highp float; out vec4 o; uniform vec4 uC; uniform float uA; void main(){ float a=uA*uC.a; o=vec4(uC.rgb*a,a); }';
const TRI = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, -1, 0.48, 0, -1, -0.48, 0]), 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; })();

export class Path extends El {
  /** points: [[x,y],...] (use Deck.path.* helpers). o: width, color, arrow (bool|size), dash, gap, trim. */
  constructor(layer, points, o = {}) {
    super(layer, o, 'draw'); this._defStyle = 'draw';
    this.width = o.width ?? 3; this.color = o.color ?? theme.dim; this.trim = o.trim ?? 1; this.trimStart = 0; this.dash = o.dash || 0; this.gap = o.gap ?? this.dash; this.dashOffset = 0;
    this.arrow = o.arrow === true ? Math.max(14, this.width * 5) : (o.arrow || 0);
    this.mat = new THREE.RawShaderMaterial({ ...MAT, vertexShader: PATH_VS, fragmentShader: PATH_FS, uniforms: { uW: { value: 3 }, uPx: { value: 1 }, uA: { value: 1 }, uT0: { value: -10 }, uT1: { value: 1e5 }, uDash: { value: 0 }, uGap: { value: 0 }, uOff: { value: 0 }, uC: { value: new THREE.Vector4() } } });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false;
    if (this.arrow) {
      this.headMat = new THREE.RawShaderMaterial({ ...MAT, vertexShader: FLAT_VS, fragmentShader: FLAT_FS, uniforms: { uC: { value: new THREE.Vector4() }, uA: { value: 1 } } });
      this.head = new THREE.Mesh(TRI, this.headMat); this.head.frustumCulled = false; this.mesh.add(this.head);
    }
    this.set(points);
  }
  set(points) {
    const P = (points || []).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-3);
    this.pts = P; const n = P.length; this.len = [0];
    for (let i = 1; i < n; i++) this.len.push(this.len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    this.total = this.len[n - 1] || 0;
    const pos = new Float32Array(n * 6), nor = new Float32Array(n * 4), side = new Float32Array(n * 2), len = new Float32Array(n * 2), idx = [];
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
      for (let k = 0; k < 2; k++) { const j = i * 2 + k; pos[j * 3] = P[i][0]; pos[j * 3 + 1] = P[i][1]; nor[j * 2] = -ty; nor[j * 2 + 1] = tx; side[j] = k ? 1 : -1; len[j] = this.len[i]; }
      if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aN', new THREE.BufferAttribute(nor, 2)); g.setAttribute('aSide', new THREE.BufferAttribute(side, 1)); g.setAttribute('aLen', new THREE.BufferAttribute(len, 1));
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    this.mesh.geometry.dispose(); this.mesh.geometry = g; return this;
  }
  /** Point on the path at t in 0..1 -> {x, y, angle}. */
  pointAt(t) {
    const P = this.pts, L = this.len; if (P.length < 2) return { x: P[0] ? P[0][0] : 0, y: P[0] ? P[0][1] : 0, angle: 0 };
    const d = clamp(t) * this.total; let i = 1; while (i < P.length - 1 && L[i] < d) i++;
    const k = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1);
    return { x: lerp(P[i - 1][0], P[i][0], k), y: lerp(P[i - 1][1], P[i][1], k), angle: Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]) };
  }
  _sync() {
    const f = this.fx, u = this.mat.uniforms, t = clamp(this.trim * f.w);
    this.mesh.position.set(this.x + f.dx, this.y + f.dy, 0); this.mesh.scale.setScalar(this.scale); this.mesh.rotation.z = this.rotation;
    const a = this.alpha * f.a * this.layer._a, c = rgba(col(this.color));
    u.uW.value = this.width; u.uPx.value = this.layer.upp(); u.uA.value = a; u.uC.value.set(...c); u.uDash.value = this.dash; u.uGap.value = this.gap; u.uOff.value = this.dashOffset;
    u.uT0.value = this.trimStart > 0 ? this.trimStart * this.total : -10;
    // fully drawn: park the trim just past the end. (It used to be 1e9, where float32 cannot tell uT1-1 from uT1+1: smoothstep with equal edges is undefined and some GPUs returned 0, so the line vanished the moment its draw-in finished.)
    u.uT1.value = t >= 1 && !this.arrow ? this.total + 1000 : t * this.total - (this.arrow ? this.arrow * 0.8 : 0);
    this.mesh.visible = a > 0.002 && t > 0.001;
    if (this.head) {
      const p = this.pointAt(t); this.head.position.set(p.x, p.y, 0); this.head.rotation.z = p.angle; this.head.scale.set(this.arrow, this.arrow, 1);
      this.headMat.uniforms.uC.value.set(...c); this.headMat.uniforms.uA.value = a * clamp(t * this.total / (this.arrow * 1.2)); this.head.visible = t > 0.01;
    }
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.headMat && this.headMat.dispose(); }
}

/** Point-list builders for Path. All return [[x,y],...]. */
export const path = {
  line: (x0, y0, x1, y1) => [[x0, y0], [x1, y1]],
  /** Cubic bezier, flattened. */
  bezier(p0, p1, p2, p3, n = 40) {
    const out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]); }
    return out;
  },
  /** S-curve leaving and arriving horizontally (mind maps, left-to-right flows). */
  curveH(x0, y0, x1, y1, k = 0.5) { const dx = (x1 - x0) * k; return path.bezier([x0, y0], [x0 + dx, y0], [x1 - dx, y1], [x1, y1]); },
  /** S-curve leaving and arriving vertically. */
  curveV(x0, y0, x1, y1, k = 0.5) { const dy = (y1 - y0) * k; return path.bezier([x0, y0], [x0, y0 + dy], [x1, y1 - dy], [x1, y1]); },
  arc(cx, cy, r, a0, a1, n = 64) { const out = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return out; },
  circle: (cx, cy, r, n = 96) => path.arc(cx, cy, r, -Math.PI / 2, Math.PI * 1.5, n),
  /** Polyline through points with rounded corners. */
  poly(points, r = 0, closed = false) {
    if (!r) return closed ? [...points, points[0]] : points.slice();
    const P = closed ? [...points, points[0], points[1]] : points, out = [];
    if (!closed) out.push(P[0]);
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1];
      const la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), rr = Math.min(r, la / 2, lc / 2);
      const s = [b[0] + (a[0] - b[0]) / la * rr, b[1] + (a[1] - b[1]) / la * rr], e = [b[0] + (c[0] - b[0]) / lc * rr, b[1] + (c[1] - b[1]) / lc * rr];
      for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
    }
    if (!closed) out.push(P[P.length - 1]); else out.push(out[0]);
    return out;
  },
  rect: (x, y, w, h, r = 0) => path.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r, true),
};

// ------------------------------------------------------------------ Text
const TEXT_VS = PRE + `in vec3 position; in vec4 iRect,iUv,iT,iF,iC; out vec2 vUv,vP; out vec4 vC,vF;
void main(){ vec2 c=iRect.xy+iRect.zw*.5; vec2 q=position.xy*iRect.zw*iT.z; float s=sin(iT.w),k=cos(iT.w); q=vec2(q.x*k-q.y*s,q.x*s+q.y*k); vec2 p=c+q+iT.xy; vP=p; vUv=iUv.xy+(position.xy+.5)*iUv.zw; vC=iC; vF=iF; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,0.,1.); }`;
const TEXT_FS = `precision highp float; in vec2 vUv,vP; in vec4 vC,vF; out vec4 o; uniform sampler2D tA; uniform float uA,uGain;
void main(){ if(vF.y>.5&&(vP.y<vF.z||vP.y>vF.w)) discard; vec4 t=texture(tA,vUv); float a=t.a*vF.x*uA; vec3 c=mix(vC.rgb,t.rgb/max(t.a,1e-4),vC.a)*uGain; o=vec4(c*a,a); }`;

export class Text extends El {
  /**
   * o: x, y, size, font, color, align ('left'|'center'|'right'), valign ('top'|'middle'|'bottom'), leading, tracking,
   *    maxWidth, markup (default true), in / out.
   * (x, y) is the anchor: with align:'center' the block is centred on x.
   */
  constructor(layer, text, o = {}) {
    super(layer, o, 'rise'); this._defStyle = 'rise';
    this.gain = o.gain ?? 1; this.max = 0; this._fn = null; this._k = 0;
    this.canvas = document.createElement('canvas');
    this.tex = new THREE.CanvasTexture(this.canvas);
    { const mip = !!(this.layer && this.layer.world); Object.assign(this.tex, { colorSpace: THREE.NoColorSpace, premultiplyAlpha: true, flipY: false, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter }); if (mip) this.tex.anisotropy = 4; }   // world layers are seen zoomed far out: without mipmaps the minified edges alias
    this.mat = new THREE.RawShaderMaterial({ ...MAT, vertexShader: TEXT_VS, fragmentShader: TEXT_FS, uniforms: { tA: { value: this.tex }, uA: { value: 1 }, uGain: { value: 1 } } });
    this.mesh = new THREE.Mesh(new THREE.InstancedBufferGeometry(), this.mat); this.mesh.frustumCulled = false;
    this.set(text);
  }
  /** Change the text (re-lays out and re-rasterises; cheap for short strings). */
  set(text) {
    if (text === this.text && this.L) return this;
    this.text = text; this.L = layoutText(text, this.o);
    this.glyphs = this.L.glyphs; this.n = this.L.n; this.words = this.L.words; this.lines = this.L.lines;
    this.width = this.L.width; this.height = this.L.height; this.box = this.L.box;
    const n = this.n;
    if (n > this.max || !this.attr) {
      this.max = Math.max(16, n);
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(QUAD.index.clone()); g.setAttribute('position', QUAD.getAttribute('position').clone());
      this.attr = {};
      for (const k of ['iRect', 'iUv', 'iT', 'iF', 'iC']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); this.attr[k] = a; }
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      this.mesh.geometry.dispose(); this.mesh.geometry = g;
    }
    this.mesh.geometry.instanceCount = n;
    this._k = 0; this.raster(); this.animate(this._fn);
    return this;
  }
  /** Change layout options (size, color, maxWidth, ...). */
  style(o) { Object.assign(this.o, o); if ('x' in o) this.x = o.x; if ('y' in o) this.y = o.y; const t = this.text; this.text = null; return this.set(t); }
  raster() {
    const k = clamp(this.layer.ppu() * (this.o.raster || 1), 0.5, 3);
    if (Math.abs(k - this._k) < 1e-3) return;
    this._k = k;
    const pad = (g) => g.size * 0.25 + 3;
    const area = this.glyphs.reduce((a, g) => a + (g.w + 2 * pad(g)) * (g.size * 1.5 + 2 * pad(g)), 0) * k * k;
    const W = Math.min(4096, Math.max(64, Math.ceil(Math.sqrt(area) * 1.2 + 64)));
    let x = 1, y = 1, rowH = 0; const cells = [];
    for (const g of this.glyphs) {
      const cw = Math.ceil((g.w + 2 * pad(g)) * k), ch = Math.ceil((g.size * 1.5 + 2 * pad(g)) * k);
      if (x + cw + 1 > W) { x = 1; y += rowH + 1; rowH = 0; }
      cells.push([x, y, cw, ch]); x += cw + 1; rowH = Math.max(rowH, ch);
    }
    const H = Math.min(8192, Math.max(4, y + rowH + 1));
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; this.tex.dispose(); }
    const c = this.canvas.getContext('2d'); c.clearRect(0, 0, W, H); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    const R = this.attr.iRect.array, U = this.attr.iUv.array;
    this.glyphs.forEach((g, i) => {
      const [cx, cy, cw, ch] = cells[i], p = pad(g);
      c.font = fontCss(g.font, g.size * k); c.fillText(g.ch, cx + p * k, cy + (p + g.size * 1.1) * k);
      R.set([g.x - p, g.y - p - g.size * 1.1, cw / k, ch / k], i * 4); U.set([cx / W, cy / H, cw / W, ch / H], i * 4);
    });
    this.attr.iRect.needsUpdate = true; this.attr.iUv.needsUpdate = true; this.tex.needsUpdate = true;
  }
  /**
   * Per-glyph animation. fn(glyph, out, text): mutate out {dx, dy, scale, rot, alpha, clip, r, g, b}.
   * glyph: {ch, n, line, word, x, y, w, size, color}. Called once per call (not every frame) - call again when it changes.
   */
  animate(fn) {
    this._fn = fn || null;
    const T = this.attr.iT.array, F = this.attr.iF.array, C = this.attr.iC.array, o = {};
    for (let i = 0; i < this.glyphs.length; i++) {
      const g = this.glyphs[i]; const c = g._rgb || (g._rgb = rgba(g.color));
      o.dx = o.dy = o.rot = o.clip = 0; o.scale = o.alpha = 1; o.r = c[0]; o.g = c[1]; o.b = c[2];
      if (fn) fn(g, o, this);
      const j = i * 4;
      T[j] = o.dx; T[j + 1] = o.dy; T[j + 2] = o.scale; T[j + 3] = o.rot;
      F[j] = o.alpha * c[3]; F[j + 1] = o.clip; F[j + 2] = g.top; F[j + 3] = g.bot;
      C[j] = o.r; C[j + 1] = o.g; C[j + 2] = o.b; C[j + 3] = g.emoji ? 1 : 0;
    }
    this.attr.iT.needsUpdate = this.attr.iF.needsUpdate = this.attr.iC.needsUpdate = true;
    return this;
  }
  /**
   * Reveal. p in 0..1. opts: style 'rise'|'fade'|'type'|'drop'|'pop'|'scatter'|'soft'|'none', by 'glyph'|'word'|'line',
   * stagger 0..0.9 (how spread out the units are), q (hide progress), seed.
   */
  show(p, opts = {}) {
    const style = opts.style || (this.in && this.in.style) || 'rise', by = opts.by || 'glyph', q = clamp(opts.q || 0), seed = opts.seed || 1;
    let stagger = opts.stagger ?? 0.5; p = clamp(p);
    const N = by === 'word' ? this.words : by === 'line' ? this.lines.length : this.n;
    if (p <= 0 || q >= 1) { this._hidden = true; return this; }
    this._hidden = false;
    if (p >= 1 && q <= 0) { if (this._state !== 'full') { this._state = 'full'; this.animate(null); } return this; }
    this._state = 'anim';
    if (style === 'type') stagger = 0.999;
    return this.animate((g, o) => {
      const i = by === 'word' ? g.word : by === 'line' ? g.line : g.n;
      const x0 = N > 1 ? (i / (N - 1)) * stagger : 0;
      const v = clamp((p - x0) / (1 - stagger)), m = clamp((q - x0) / (1 - stagger));
      const e = ease.out4(v), b = ease.in3(m);
      switch (style) {
        case 'none': o.alpha = 1; break;
        case 'fade': o.alpha = ease.out2(v) * (1 - b); break;
        case 'type': o.alpha = v > 0 && m < 1 ? 1 : 0; break;
        case 'drop': { const k = ease.outBack(v, 1.9); o.dy = (1 - k) * -g.size * 0.9 + b * g.size; o.rot = (1 - k) * (hash(g.n + seed) - 0.5) * 0.8; o.alpha = ease.out2(v * 2) * (1 - b); break; }
        case 'pop': o.scale = v <= 0 ? 0.001 : lerp(0.4, 1, ease.outBack(v, 2.2)); o.alpha = clamp(v * 3) * (1 - b); break;
        case 'scatter': { const a = hash(g.n + seed * 17) * 6.283, d = (1 - e) * (200 + 500 * hash(g.n * 3 + seed)) + b * 600; o.dx = Math.cos(a) * d; o.dy = Math.sin(a) * d; o.rot = (1 - e + b) * (hash(g.n + 5) - 0.5) * 5; o.alpha = ease.out2(v * 2) * (1 - b); break; }
        case 'soft': o.alpha = ease.out2(v) * (1 - b); o.dx = (1 - e) * g.size * 0.35; o.scale = 1 + (1 - e) * 0.08; break;
        case 'rise': default: o.dy = (1 - e) * g.size * 1.25 - b * g.size * 1.25; o.clip = 1; o.alpha = v > 0 ? 1 : 0; break;
      }
    });
  }
  _sync() {
    this.raster();
    const m = this.mesh; m.position.set(this.x, this.y, 0); m.scale.setScalar(this.scale); m.rotation.z = this.rotation;
    const a = this._hidden ? 0 : this.alpha * this.layer._a; this.mat.uniforms.uA.value = a; this.mat.uniforms.uGain.value = this.gain; m.visible = a > 0.002 && this.n > 0;
  }
  dispose() { this.tex.dispose(); this.mat.dispose(); this.mesh.geometry.dispose(); }
}

// ------------------------------------------------------------------ Layer
export class Layer {
  constructor(ctx, o = {}) {
    this.ctx = ctx; this.scene = new THREE.Scene(); this.camera = new THREE.OrthographicCamera(-1, 1, -1, 1, -100, 100);
    this.els = []; this.alpha = o.alpha ?? 1; this.raster = o.raster || 1; this._order = 0;
    /** world: true = this layer is a canvas larger than the screen that the 2D camera travels over; the 1920x1080 bounds check is skipped. */
    this.world = !!o.world;
    /** Whole-layer fade: ctx.layer({ in: { beat, at, dur }, out: { beat, at, dur } }). */
    this.in = spec(o.in, 'fade'); this.out = spec(o.out, 'fade'); this._auto = 1; this._a = this.alpha;
    /** 2D camera: look at (x,y) with zoom and rotation. Animate for push-ins / pans. */
    this.cam = { x: 960, y: 540, zoom: 1, rotation: 0 };
  }
  ppu() { return (this.ctx.gfx.W / this.ctx.view.w) * this.raster; }
  /** Layer units per screen pixel at the current camera zoom. */
  upp() { return this.ctx.view.w / Math.max(1, this.ctx.gfx.W) / Math.max(1e-4, this.cam.zoom); }
  add(el) { const ro = el.z ?? this._order++; el.mesh.traverse((m) => { m.renderOrder = ro; }); this.els.push(el); this.scene.add(el.mesh); return el; }
  remove(el) { const i = this.els.indexOf(el); if (i >= 0) this.els.splice(i, 1); this.scene.remove(el.mesh); el.dispose && el.dispose(); }
  text(text, o) { return this.add(new Text(this, text, o)); }
  sprite(w, h, paint, o) { return this.add(new Sprite(this, w, h, paint, o)); }
  rect(o) { return this.add(new Rect(this, o)); }
  path(points, o) { return this.add(new Path(this, points, o)); }
  /** Image from deck/assets (name) or any URL. fit: 'cover' | 'contain'. */
  image(name, o = {}) {
    const img = new Image(); let ok = false;
    const sp = this.sprite(o.w || 400, o.h || 300, (c, w, h) => {
      const r = o.radius ?? 0;
      c.save(); c.beginPath(); c.roundRect(0, 0, w, h, r); c.clip();
      if (ok) {
        const s = (o.fit || 'cover') === 'cover' ? Math.max(w / img.width, h / img.height) : Math.min(w / img.width, h / img.height);
        const dw = img.width * s, dh = img.height * s; c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      } else { c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(0, 0, w, h); }
      c.restore();
      if (o.stroke) { c.strokeStyle = col(o.stroke); c.lineWidth = o.strokeWidth || 2; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, r); c.stroke(); }
    }, o);
    img.onload = () => { ok = true; sp.raster(); }; img.onerror = () => console.error('image not found:', name);
    img.src = this.ctx.asset(name);
    sp.img = img; return sp;
  }
  /** Called by the engine every frame before the scene's own update(). Applies declarative in/out specs. */
  auto(s) {
    if (this.in || this.out) { const p = this.in ? s.k(this.in.beat, this.in.at, this.in.at + this.in.dur, ease.out2) : 1, q = this.out ? s.k(this.out.beat, this.out.at, this.out.at + this.out.dur, ease.out2) : 0; this._auto = p * (1 - q); }
    for (const el of this.els) el._auto(s); if (this.hooks) for (const h of this.hooks) h(s); }
  /** Tell the engine that beat `beat` needs to last at least `seconds` (for animation driven from update()/onFrame). */
  span(beat, seconds) { (this.spans = this.spans || []).push({ beat, at: 0, dur: seconds }); return this; }
  /** Run fn(s) every frame with this layer (used by kits that need per-frame logic). */
  onFrame(fn) { (this.hooks = this.hooks || []).push(fn); return this; }
  render(target) {
    const v = this.ctx.view, c = this.cam, cam = this.camera, hw = v.w / 2 / c.zoom, hh = v.h / 2 / c.zoom;
    cam.left = -hw; cam.right = hw; cam.top = -hh; cam.bottom = hh; cam.position.set(c.x, c.y, 0); cam.rotation.z = c.rotation; cam.updateProjectionMatrix();
    this._a = this.alpha * this._auto; if (this._a <= 0.002) return;
    for (const el of this.els) el._sync();
    this.ctx.gfx.draw(this.scene, cam, target, { clear: false });
  }
  refresh() { diag.mute = true; for (const el of this.els) { if (el instanceof Text) { el._k = 0; el.raster(); } else if (el.raster) el.raster(); } diag.mute = false; }
  dispose() { for (const el of this.els) el.dispose && el.dispose(); this.els.length = 0; }
}
