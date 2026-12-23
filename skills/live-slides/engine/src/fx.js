// Backgrounds (full-screen shaders), particles (morphing point clouds) and scene-to-scene transitions.
import * as THREE from 'three';
import { NOISE, COLOR } from './glsl.js';
import { BLEND } from './gfx.js';
import { rgba, clamp, rng, TAU } from './util.js';
import { theme } from './theme.js';
import { fontCss } from './type.js';

const c3 = (c) => { const v = rgba((c && theme[c]) || c); return new THREE.Vector3(v[0], v[1], v[2]); };

// ------------------------------------------------------------------ backgrounds
// Each: { frag, defaults }. Common uniforms: uA,uB,uC (colours), uK (intensity 0..1+), uP (free "progress" knob), uAsp.
const BG_HEAD = NOISE + COLOR + 'uniform vec3 uA,uB,uC; uniform float uK,uP,uAsp,uSpeed; uniform vec2 uMouse;\n';
export const BACKGROUNDS = {
  /** Flat colour. colors:[a] */
  solid: { frag: 'void main(){ o=vec4(uA,1.); }' },
  /** Soft diagonal gradient with a slow breathing glow. colors:[base, glow, glow2] */
  gradient: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; float t=uTime*.05*uSpeed; float g1=smoothstep(1.2,0.,length(p-vec2(.25*uAsp+.1*sin(t*3.),.85+.05*cos(t*2.)))); float g2=smoothstep(1.1,0.,length(p-vec2(.85*uAsp+.08*cos(t*2.3),.1))); vec3 c=uA+uB*g1*g1*.55*uK+uC*g2*g2*.45*uK; o=vec4(c,1.); }` },
  /** Flowing aurora ribbons. colors:[base, ribbon1, ribbon2] */
  aurora: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; float t=uTime*.06*uSpeed; float n=fbm(vec3(p*vec2(1.2,2.2)+vec2(t,0.),t*.7)); float m=fbm(vec3(p*vec2(.9,1.6)-vec2(t*.7,.3),t*.5+4.));
    float r1=smoothstep(.12,0.,abs(p.y-.35-.35*n+.08*sin(p.x*2.+t*4.)))+.35*smoothstep(.4,0.,abs(p.y-.35-.35*n));
    float r2=smoothstep(.10,0.,abs(p.y-.72+.3*m))+.3*smoothstep(.45,0.,abs(p.y-.72+.3*m));
    vec3 c=uA+uB*r1*.55*uK*(.6+.8*m)+uC*r2*.45*uK*(.6+.8*n); o=vec4(c,1.); }` },
  /** Perspective grid floor receding to a horizon. colors:[base, line, horizon glow]. uP scrolls faster. */
  grid: { frag: `void main(){ vec2 p=vUv*2.-1.; p.x*=uAsp; float hz=.12; vec3 c=uA; float y=hz-p.y;
    if(y>0.){ float z=1./y; vec2 g=vec2(p.x*z*1.3,z*1.6+uTime*.35*uSpeed+uP*6.); vec2 f=abs(fract(g)-.5); vec2 w=fwidth(g)*1.4; float l=max(smoothstep(.5-w.x,.5,f.x),smoothstep(.5-w.y,.5,f.y)); c+=uB*l*exp(-z*.16)*.85*uK; }
    c+=uC*exp(-abs(p.y-hz)*5.5)*.6*uK; c+=uC*smoothstep(1.4,0.,length(p-vec2(0.,hz)))*.18*uK; o=vec4(c,1.); }` },
  /** Slow drifting star field with depth. colors:[base, star, nebula]. uP adds warp streaks. */
  stars: { frag: `void main(){ vec2 p=vUv-.5; p.x*=uAsp; vec3 c=uA+uC*fbm(vec3(p*1.6,uTime*.02*uSpeed))*.35*uK;
    for(int i=0;i<3;i++){ float fi=float(i); float sc=mix(26.,70.,fi/2.); vec2 q=p*sc+vec2(uTime*.015*uSpeed*(fi+1.),fi*7.3); vec2 id=floor(q); vec2 f=fract(q)-.5; vec2 h=hash22(id+fi*31.); float on=step(.86,h.x);
      vec2 d=f-(h-.5)*.7; float tw=.6+.4*sin(uTime*(1.+h.y*3.)+h.x*40.); float r=length(d*vec2(1.,1.+uP*8.)); c+=uB*on*tw*smoothstep(.09,0.,r)*(.5+fi*.25)*uK; }
    o=vec4(c,1.); }` },
  /** Halftone dot grid that pulses from a point. colors:[base, dot, accent]. uMouse = focus (0..1 uv). */
  dots: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; vec2 g=p*34.; vec2 f=fract(g)-.5; vec2 id=floor(g); vec2 fc=vec2(uMouse.x*uAsp,uMouse.y); float d=length((id+.5)/34.-fc);
    float w=.5+.5*sin(d*9.-uTime*.9*uSpeed); float r=.06+.16*w*smoothstep(1.3,0.,d); float a=smoothstep(r,r-.06,length(f));
    vec3 c=uA+mix(uB,uC,w*smoothstep(.9,0.,d))*a*.55*uK; o=vec4(c,1.); }` },
  /** Liquid domain-warped flow (ink / smoke). colors:[base, mid, highlight] */
  flow: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; float t=uTime*.05*uSpeed; vec2 q=vec2(fbm(p*1.7+vec2(t,0.)),fbm(p*1.7+vec2(5.2,t*1.3))); vec2 r=vec2(fbm(p*1.5+3.*q+vec2(1.7,9.2)+t),fbm(p*1.5+3.*q+vec2(8.3,2.8)-t)); float n=fbm(p*1.3+3.2*r);
    vec3 c=mix(uA,uB,clamp(n*n*2.4,0.,1.)*uK); c=mix(c,uC,clamp(length(q)-.55,0.,1.)*.6*uK*smoothstep(.3,.9,r.x)); o=vec4(c,1.); }` },
  /** Paper / light background with subtle fibre noise. colors:[paper, shade, accent wash] */
  paper: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; float n=fbm(p*5.)*.6+vnoise(p*240.)*.25+vnoise(p*vec2(8.,480.))*.15; vec3 c=uA-uB*(n-.5)*.14*uK; c=mix(c,uC,smoothstep(.75,.1,length(vUv-vec2(.85,.9)))*.10*uK); c*=1.-.25*smoothstep(.4,1.1,length(vUv-.5)); o=vec4(c,1.); }` },
  /** CRT / terminal: scanlines, faint glow, drifting noise band. colors:[base, phosphor, band] */
  terminal: { frag: `void main(){ vec2 p=vUv; float sl=.5+.5*sin(p.y*uRes.y*1.2); float band=smoothstep(.12,0.,abs(fract(p.y-uTime*.07*uSpeed)-.5)); float n=hash12(floor(p*uRes/3.)+floor(uTime*24.));
    vec3 c=uA+uB*(.035+.03*sl)*uK+uC*band*.05*uK+uB*(n-.5)*.03*uK; c+=uB*smoothstep(1.,0.,length((p-.5)*vec2(uAsp,1.)))*.10*uK; o=vec4(c,1.); }` },
  /** Radial spotlight on a dark stage. colors:[base, light, rim]. uMouse = spot centre (uv). uP = spot radius 0..1 */
  spotlight: { frag: `void main(){ vec2 p=(vUv-uMouse)*vec2(uAsp,1.); float r=mix(.25,1.3,uP); float l=smoothstep(r,0.,length(p)); float fl=.96+.04*sin(uTime*1.7*uSpeed)*sin(uTime*2.9); vec3 c=uA+uB*l*l*.6*uK*fl+uC*smoothstep(r*1.15,r*.8,length(p))*smoothstep(r*.55,r*.95,length(p))*.12*uK; o=vec4(c,1.); }` },
  /** Topographic contour lines drifting slowly. colors:[base, line, accent line] */
  contour: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; float h=fbm(vec3(p*1.5,uTime*.025*uSpeed))*9.; float f=abs(fract(h)-.5); float w=fwidth(h)*1.2; float l=smoothstep(w,0.,f); float major=step(.5,fract(floor(h)*.25+.1)); vec3 c=uA+mix(uB,uC,1.-major)*l*(.22+.3*(1.-major))*uK; o=vec4(c,1.); }` },
  /** Rising bokeh circles. colors:[base, bokeh1, bokeh2] */
  bokeh: { frag: `void main(){ vec2 p=vUv; p.x*=uAsp; vec3 c=uA; for(int i=0;i<26;i++){ float fi=float(i); vec2 h=hash22(vec2(fi,fi*1.7+3.)); float sp=.012+.03*hash11(fi*5.1); vec2 q=vec2(h.x*uAsp,fract(h.y-uTime*sp*uSpeed)); q.x+=.03*sin(uTime*.3+fi); float r=.03+.09*hash11(fi*9.7); float d=length(p-q); float a=smoothstep(r,r*.82,d)*(.25+.75*smoothstep(r*.6,r,d)); c+=mix(uB,uC,hash11(fi*3.3))*a*.11*uK; } o=vec4(c,1.); }` },
};

export function makeBg(ctx, name, o = {}) {
  const def = BACKGROUNDS[name] || BACKGROUNDS.gradient;
  if (!BACKGROUNDS[name]) console.warn(`unknown background "${name}", using "gradient". Available: ${Object.keys(BACKGROUNDS).join(', ')}`);
  const cs = o.colors || [theme.bg, theme.accent, theme.accent2];
  const pass = ctx.gfx.pass(BG_HEAD + def.frag, { uA: c3(cs[0] ?? theme.bg), uB: c3(cs[1] ?? theme.accent), uC: c3(cs[2] ?? cs[1] ?? theme.accent2), uK: o.intensity ?? 1, uP: o.p ?? 0, uAsp: 1, uSpeed: o.speed ?? 1, uMouse: new THREE.Vector2(...(o.focus || [0.5, 0.5])) });
  const bg = {
    pass, intensity: o.intensity ?? 1, p: o.p ?? 0, speed: o.speed ?? 1, focus: o.focus || [0.5, 0.5],
    /** Change colours at runtime: bg.colors(['#000', 'accent', '#f0f']) */
    colors(list) { ['uA', 'uB', 'uC'].forEach((k, i) => { if (list[i] != null) pass.u[k].value.copy(c3(list[i])); }); return bg; },
    render(target, s) {
      const u = pass.u; u.uTime.value = s ? s.t : 0; u.uK.value = bg.intensity; u.uP.value = bg.p; u.uSpeed.value = bg.speed; u.uAsp.value = ctx.gfx.aspect; u.uMouse.value.set(bg.focus[0], bg.focus[1]);
      pass.render(target);
    },
    dispose() { pass.dispose(); },
  };
  return bg;
}

/** Custom full-screen shader drawable. frag body gets NOISE + COLOR helpers and `uAsp`. Write to `o`. */
export function makeShader(ctx, frag, uniforms = {}, { blend = 'none' } = {}) {
  const pass = ctx.gfx.pass(NOISE + COLOR + 'uniform float uAsp;\n' + frag, { uAsp: 1, ...uniforms }, { blend });
  return {
    pass, u: pass.u, set: (o) => { pass.set(o); },
    render(target, s) { pass.u.uTime.value = s ? s.t : 0; pass.u.uAsp.value = ctx.gfx.aspect; pass.render(target); },
    dispose() { pass.dispose(); },
  };
}

// ------------------------------------------------------------------ particles
const P_VS = `precision highp float; uniform mat4 projectionMatrix,modelViewMatrix; in vec3 position; in vec3 aTo; in float aSeed;
uniform float uMix,uTime,uSize,uTurb,uPx; out float vSeed; out float vFade;
vec3 wob(float s,float t){ return vec3(sin(t*.7+s*31.),cos(t*.9+s*17.),sin(t*.5+s*53.)); }
void main(){ float m=clamp(uMix*1.35-aSeed*.35,0.,1.); m=m*m*(3.-2.*m); vec3 p=mix(position,aTo,m);
 p+=wob(aSeed,uTime)*uTurb*(.25+1.6*sin(m*3.14159)); vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
 gl_PointSize=uSize*uPx*3.2*(.55+.9*fract(aSeed*7.13))/max(.2,-mv.z); vSeed=aSeed; vFade=clamp(1.5-(-mv.z)*.02,.2,1.); }`;
const P_FS = `precision highp float; in float vSeed; in float vFade; out vec4 o; uniform vec3 uA,uB; uniform float uAlpha;
void main(){ vec2 d=gl_PointCoord-.5; float r=length(d); float a=smoothstep(.5,.05,r); a=a*(.35+.65*a); vec3 c=mix(uA,uB,fract(vSeed*3.7)); o=vec4(c*a*uAlpha*vFade,a*uAlpha*vFade); }`;

/** Point-cloud generators. Coordinates: roughly -1..1 units, y up, camera sits at z=+3.2 looking at the origin. */
export const points = {
  sphere(n, r = 1, seed = 1) { const R = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const u = R() * 2 - 1, t = R() * TAU, s = Math.sqrt(1 - u * u); a.set([s * Math.cos(t) * r, u * r, s * Math.sin(t) * r], i * 3); } return a; },
  cloud(n, r = 2.2, seed = 2) { const R = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([(R() * 2 - 1) * r * 1.6, (R() * 2 - 1) * r, (R() * 2 - 1) * r], i * 3); return a; },
  ring(n, r = 1.1, thick = 0.05, seed = 3) { const R = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = R() * TAU, k = r + (R() - 0.5) * thick; a.set([Math.cos(t) * k, Math.sin(t) * k, (R() - 0.5) * thick], i * 3); } return a; },
  grid(n, w = 2.6, h = 1.5, seed = 4) { const a = new Float32Array(n * 3), cols = Math.ceil(Math.sqrt(n * w / h)), rows = Math.ceil(n / cols); for (let i = 0; i < n; i++) a.set([((i % cols) / (cols - 1) - 0.5) * w, (Math.floor(i / cols) / Math.max(1, rows - 1) - 0.5) * h, 0], i * 3); return a; },
  helix(n, r = 0.6, h = 2, turns = 4, seed = 5) { const R = rng(seed), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? Math.PI : 0, an = t * turns * TAU + s; a.set([Math.cos(an) * r + (R() - 0.5) * 0.03, (t - 0.5) * h, Math.sin(an) * r + (R() - 0.5) * 0.03], i * 3); } return a; },
  wave(n, w = 3.4, d = 2.2, seed = 6) { const a = new Float32Array(n * 3), cols = Math.ceil(Math.sqrt(n * w / d)); for (let i = 0; i < n; i++) { const x = ((i % cols) / (cols - 1) - 0.5) * w, z = (Math.floor(i / cols) / Math.max(1, Math.ceil(n / cols) - 1) - 0.5) * d; a.set([x, Math.sin(x * 2.2) * 0.22 + Math.cos(z * 3.1) * 0.16 - 0.5, z], i * 3); } return a; },
  /** Sample points from rendered text (or any paint function). width = world width of the text. */
  text(n, str, { font = 'black', width = 2.8, seed = 7, depth = 0.04 } = {}) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d', { willReadFrequently: true });
    let size = 300; x.font = fontCss(font, size); const lines = String(str).split('\n');
    const mw = Math.max(...lines.map((l) => x.measureText(l).width)); size = Math.min(size * 960 / mw, 440 / lines.length / 1.15); x.font = fontCss(font, size);
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    lines.forEach((l, i) => x.fillText(l, 512, 256 + (i - (lines.length - 1) / 2) * size * 1.15));
    const d = x.getImageData(0, 0, 1024, 512).data, pts = [];
    for (let py = 0; py < 512; py += 2) for (let px = 0; px < 1024; px += 2) if (d[(py * 1024 + px) * 4 + 3] > 128) pts.push(px, py);
    const R = rng(seed), a = new Float32Array(n * 3), m = pts.length / 2 || 1; let minx = 1e9, maxx = -1e9;
    for (let i = 0; i < pts.length; i += 2) { minx = Math.min(minx, pts[i]); maxx = Math.max(maxx, pts[i]); }
    const k = width / Math.max(1, maxx - minx), cx = (minx + maxx) / 2;
    for (let i = 0; i < n; i++) { const j = Math.floor(R() * m) * 2; a.set([(pts[j] + R() * 2 - cx) * k, -(pts[j + 1] + R() * 2 - 256) * k, (R() - 0.5) * depth], i * 3); }
    return a;
  },
};

export function makeParticles(ctx, o = {}) {
  const n = o.count || 6000;
  const geo = new THREE.BufferGeometry();
  const A = new THREE.BufferAttribute(new Float32Array(n * 3), 3), B = new THREE.BufferAttribute(new Float32Array(n * 3), 3), S = new Float32Array(n);
  const R = rng(o.seed || 11); for (let i = 0; i < n; i++) S[i] = R();
  A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', A); geo.setAttribute('aTo', B); geo.setAttribute('aSeed', new THREE.BufferAttribute(S, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const cs = o.colors || [theme.accent, theme.accent2];
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: P_VS, fragmentShader: P_FS, depthTest: false, depthWrite: false, ...BLEND.add, uniforms: { uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: o.size ?? 5 }, uTurb: { value: o.turbulence ?? 0.05 }, uPx: { value: 1 }, uAlpha: { value: 1 }, uA: { value: c3(cs[0]) }, uB: { value: c3(cs[1] ?? cs[0]) } } });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const scene = new THREE.Scene(); const group = new THREE.Group(); group.add(pts); scene.add(group);
  const camera = new THREE.PerspectiveCamera(o.fov || 40, 1, 0.1, 100); camera.position.set(0, 0, o.distance || 3.2);
  const shapes = {}; let from = null, to = null;
  const P = {
    count: n, scene, camera, group, mat, alpha: o.alpha ?? 1, size: o.size ?? 5, turbulence: o.turbulence ?? 0.05, spin: o.spin ?? 0.08,
    /** Register a named shape: Float32Array(n*3) from Deck.points.* */
    shape(name, arr) { shapes[name] = arr; if (!from) { from = to = name; A.array.set(arr); B.array.set(arr); A.needsUpdate = B.needsUpdate = true; } return P; },
    /** Morph between two registered shapes. t in 0..1. */
    morph(a, b, t) {
      if (a !== from && shapes[a]) { A.array.set(shapes[a]); A.needsUpdate = true; from = a; }
      if (b !== to && shapes[b]) { B.array.set(shapes[b]); B.needsUpdate = true; to = b; }
      mat.uniforms.uMix.value = clamp(t); return P;
    },
    /** Chain morphs over several shapes: P.sequence(['a','b','c'], x) with x in 0..(len-1). */
    sequence(names, x) { const i = clamp(Math.floor(x), 0, names.length - 2); return P.morph(names[i], names[i + 1], x - i); },
    render(target, s) {
      const t = s ? s.t : 0, u = mat.uniforms;
      camera.aspect = ctx.gfx.aspect; camera.updateProjectionMatrix();
      u.uTime.value = t; u.uSize.value = P.size; u.uTurb.value = P.turbulence; u.uAlpha.value = P.alpha; u.uPx.value = ctx.gfx.H / 1080;
      if (P.spin) group.rotation.y = Math.sin(t * P.spin * 2) * 0.35;
      if (P.alpha > 0.002) ctx.gfx.draw(scene, camera, target, { clear: false });
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
  return P;
}

// ------------------------------------------------------------------ transitions
// Body defines: vec4 tr(vec2 uv, float p). Helpers: A(uv), B(uv) sample outgoing / incoming scene; uAsp; uTime; NOISE.
const TR_HEAD = NOISE + 'uniform sampler2D tA,tB; uniform float uP,uAsp; vec4 A(vec2 u){ return texture(tA,clamp(u,0.,1.)); } vec4 B(vec2 u){ return texture(tB,clamp(u,0.,1.)); }\nfloat ss(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }\n';
export const TRANSITIONS = {
  /** Match cut: the incoming scene starts on the outgoing scene's last frame (W.plate(ctx.prev) + W.enterFrom) and moves away from it itself. */
  match: { dur: 2.6, glsl: 'vec4 tr(vec2 uv,float p){ return mix(A(uv),B(uv),smoothstep(0.,.16,p)); }' },
  /** Plain cross-fade. */
  fade: { dur: 0.7, glsl: 'vec4 tr(vec2 uv,float p){ return mix(A(uv),B(uv),ss(p)); }' },
  /** Soft diagonal wipe with a bright leading edge. */
  wipe: { dur: 1.1, glsl: 'vec4 tr(vec2 uv,float p){ float d=(uv.x*.8+(1.-uv.y)*.2); float e=ss(p)*1.3-.15; float k=smoothstep(e-.06,e,d); vec4 c=mix(B(uv),A(uv),k); float edge=smoothstep(.02,0.,abs(d-e+.03))*sin(p*3.14159); return c+vec4(vec3(edge*.10),0.); }' },
  /** Circle opening from the centre. */
  iris: { dur: 1.2, glsl: 'vec4 tr(vec2 uv,float p){ vec2 q=(uv-.5)*vec2(uAsp,1.); float r=ss(p)*(length(vec2(uAsp,1.))*.52); float d=length(q)-r; float k=smoothstep(-.004,.004,d); vec4 c=mix(B(uv),A(uv+normalize(q+1e-5)*.03*ss(p)),k); return c+vec4(vec3(smoothstep(.03,0.,abs(d))*.5*sin(p*3.14159)),0.); }' },
  /** Vertical blinds flipping one after another. */
  blinds: { dur: 1.3, glsl: 'vec4 tr(vec2 uv,float p){ float n=14.; float i=floor(uv.x*n); float f=fract(uv.x*n); float k=clamp(p*1.7-i/n*.7,0.,1.); k=ss(k); float w=abs(cos(k*3.14159)); float x=(f-.5)/max(w,.02)+.5; if(x<0.||x>1.) return vec4(0.,0.,0.,1.); vec2 u=vec2((i+x)/n,uv.y); vec4 c=k<.5?A(u):B(u); return c*(.45+.55*w); }' },
  /** Noisy dissolve with a glowing burn line. */
  dissolve: { dur: 1.4, glsl: 'vec4 tr(vec2 uv,float p){ float n=fbm(uv*vec2(uAsp,1.)*4.)*.8+vnoise(uv*90.)*.2; float e=p*1.1-.05; float k=smoothstep(e-.012,e+.012,n); float burn=smoothstep(.022,0.,abs(n-e))*sin(p*3.14159); return mix(B(uv),A(uv),k)+vec4(vec3(1.,.8,.55)*burn*.55,0.); }' },
  /** Fly through: the old scene rushes past the camera, the new one arrives from depth. */
  zoom: { dur: 1.3, glsl: 'vec4 tr(vec2 uv,float p){ float e=ss(p); vec2 c=uv-.5; vec4 a=vec4(0.); for(int i=0;i<8;i++){ float s=1.+e*e*(2.2+float(i)*.09); a+=A(c/s+.5); } a/=8.; vec4 b=vec4(0.); for(int i=0;i<8;i++){ float s=.35+.65*e+(1.-e)*float(i)*.012; b+=B(c/s+.5)*step(abs(c.x/s),.5)*step(abs(c.y/s),.5); } b/=8.; float k=smoothstep(.35,.75,p); return mix(a*(1.-e*.6),b,k); }' },
  /** New scene pushes the old one out to the left. */
  push: { dur: 1.0, glsl: 'vec4 tr(vec2 uv,float p){ float e=1.-pow(1.-clamp(p,0.,1.),4.); float x=uv.x+e; return x<1.?A(vec2(x,uv.y))*(1.-e*.35):B(vec2(x-1.,uv.y)); }' },
  /** New scene pushes the old one up. */
  pushUp: { dur: 1.0, glsl: 'vec4 tr(vec2 uv,float p){ float e=1.-pow(1.-clamp(p,0.,1.),4.); float y=uv.y-e; return y>0.?A(vec2(uv.x,y))*(1.-e*.35):B(vec2(uv.x,y+1.)); }' },
  /** Digital glitch: blocks tear and RGB channels split. */
  glitch: { dur: 0.9, glsl: 'vec4 tr(vec2 uv,float p){ float t=floor(uTime*24.); float s=sin(p*3.14159); float row=floor(uv.y*(8.+16.*hash11(t))); float off=(hash12(vec2(row,t))-.5)*.35*s*step(.45,hash12(vec2(row,t+3.))); float sw=step(hash12(vec2(row*1.7,floor(p*9.))),p); vec2 u=vec2(uv.x+off,uv.y); float ca=.02*s; vec4 a=vec4(A(u+vec2(ca,0.)).r,A(u).g,A(u-vec2(ca,0.)).b,1.); vec4 b=vec4(B(u+vec2(ca,0.)).r,B(u).g,B(u-vec2(ca,0.)).b,1.); return mix(a,b,sw)+vec4(vec3(.06*s*step(.92,hash12(vec2(row,t+9.)))),0.); }' },
  /** Flash to white, then the new scene. */
  flash: { dur: 1.0, glsl: 'vec4 tr(vec2 uv,float p){ float w=smoothstep(0.,.45,p)*smoothstep(1.,.5,p); vec4 c=p<.5?A(uv):B(uv); return mix(c,vec4(1.),ss(w)*.96); }' },
  /** Ink wash sweeping down the frame. */
  wash: { dur: 1.6, glsl: 'vec4 tr(vec2 uv,float p){ float n=fbm(vec2(uv.x*uAsp*2.5,uv.y*1.2+p))*.45; float e=ss(p)*1.6-.3; float d=(1.-uv.y)+n; float k=smoothstep(e-.08,e+.02,d); float ink=smoothstep(.16,0.,abs(d-e))*sin(p*3.14159); vec4 b=B(uv+vec2(0.,.03)*(1.-ss(p))); return mix(b,A(uv),k)*(1.-ink*.55); }' },
  /** Pixelate down, switch, pixelate back up. */
  pixel: { dur: 1.0, glsl: 'vec4 tr(vec2 uv,float p){ float s=sin(p*3.14159); float n=mix(420.,14.,s*s); vec2 g=vec2(n*uAsp,n); vec2 u=(floor(uv*g)+.5)/g; return p<.5?A(u):B(u); }' },
  /** Two doors sliding apart. */
  doors: { dur: 1.2, glsl: 'vec4 tr(vec2 uv,float p){ float e=ss(p)*.52; float x=uv.x; if(x<.5-e) return A(vec2(x+e,uv.y)); if(x>.5+e) return A(vec2(x-e,uv.y)); float sh=smoothstep(0.,.08,min(x-(.5-e),(.5+e)-x)); return B(uv)*(.55+.45*sh)*(.4+.6*ss(p*1.6)); }' },
  /** Spin and zoom blur. */
  swirl: { dur: 1.3, glsl: 'vec4 tr(vec2 uv,float p){ vec2 c=(uv-.5)*vec2(uAsp,1.); float r=length(c); float s=sin(p*3.14159); float a=s*s*(2.4-r*2.); c=rot2(a)*c; vec2 u=c/vec2(uAsp,1.)*(1.-.25*s)+.5; return mix(A(u),B(u),smoothstep(.3,.7,p)); }' },
  /** Horizontal bars sliding in alternately. */
  shutter: { dur: 1.1, glsl: 'vec4 tr(vec2 uv,float p){ float n=9.; float i=floor(uv.y*n); float k=clamp(p*1.6-i/n*.6,0.,1.); k=1.-pow(1.-k,4.); float dir=mod(i,2.)<.5?1.:-1.; float x=uv.x+dir*(1.-k); return (x<0.||x>1.)?A(uv)*(1.-k*.5):B(vec2(x,uv.y)); }' },
  /** Camera whips sideways with motion blur. */
  whip: { dur: 0.8, glsl: 'vec4 tr(vec2 uv,float p){ float e=ss(p); float s=sin(p*3.14159); vec4 c=vec4(0.); for(int i=0;i<12;i++){ float o2=(float(i)/11.-.5)*.5*s; float x=uv.x+e+o2; c+=x<1.?A(vec2(fract(x),uv.y)):B(vec2(fract(x),uv.y)); } return c/12.; }' },
};

export function makeTransition(gfx, def) {
  const pass = gfx.pass(TR_HEAD + def.glsl + '\nvoid main(){ vec4 c=tr(vUv,clamp(uP,0.,1.)); o=vec4(c.rgb,1.); }', { tA: null, tB: null, uP: 0, uAsp: 1 });
  return {
    render(A, B, p, out, time) { const u = pass.u; u.tA.value = A.texture; u.tB.value = B.texture; u.uP.value = p; u.uAsp.value = gfx.aspect; u.uTime.value = time; pass.render(out); },
    dispose() { pass.dispose(); },
  };
}
