Deck.meta({ title: '急診等候，時間花在哪裡' });
Deck.theme({ bg: '#ece8df', ink: '#1c2a3a', dim: '#2c3947', accent: '#2766b8', good: '#16886a', bad: '#dd4427', post: { bloom: 0, vignette: 0.1, grain: 0.02 } });

const T3 = Deck.THREE, U = Deck.util;
const noise = (() => { let t; return () => { if (t) return t; t = document.createElement('canvas'); t.width = t.height = 256; const c = t.getContext('2d'), d = c.createImageData(256, 256), r = U.rng(7); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); return t; }; })();
const skin = (c, w, h, { grain = 0.1, light = 0.22 } = {}) => {
  c.save(); c.setTransform(c.getTransform()); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = grain; c.fillStyle = c.createPattern(noise(), 'repeat'); c.fillRect(0, 0, w, h);
  c.globalAlpha = 1; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, `rgba(255,250,235,${light})`); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(24,34,66,${light})`); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
};
const rr = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill(); } };
const el = (c, x, y, a, b, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, a, b, rot, 0, 7); c.fillStyle = fill; c.fill(); };
const rgb = (h) => U.rgba(h).slice(0, 3);

// ---- meshes drawn by their own small shader (tape, roll)
const VS = 'precision highp float; uniform mat4 projectionMatrix,modelViewMatrix; in vec3 position; uniform vec4 uBox; out vec2 vP; void main(){ vP=uBox.xy+(position.xy+.5)*uBox.zw; gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,0.,1.); }';
const HEAD = `precision highp float; in vec2 vP; out vec4 o; uniform float uS,uOff,uL,uH,uA,uPpm,uGhost,uRot,uD; uniform vec3 uC;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float bx(vec2 p,vec2 a,vec2 b,float e){ vec2 s=smoothstep(a-e,a+e,p)*(1.-smoothstep(b-e,b+e,p)); return s.x*s.y; }
`;
const TAPE = HEAD + `void main(){ vec2 p=vP; float aa=max(fwidth(p.x),.6)*.8;
  float zig=abs(fract(p.y/11.)-.5)*9.-2.; float L=max(0.,uL+(uPpm>0.?zig:zig*.4));
  float m=bx(p,vec2(0.),vec2(L,uH),aa); if(uL<1.) m=0.; float from=smoothstep(uS-aa,uS+aa,p.x); m*=from;
  if(uGhost>.5){ float rim=m-bx(p,vec2(3.5),vec2(L-3.5,uH-3.5),2.); float d=vn(p*.09)*.6+vn(p*.4)*.4; vec4 g=vec4(1.,.995,.97,1.)*m*(.36+.12*d); float r=max(rim,0.)*(.35+.65*d)*.5; g=g*(1.-r)+vec4(.36,.38,.42,1.)*r; float hat=smoothstep(.42,.5,abs(fract((p.x+p.y)/22.)-.5))*m*.1; g=g*(1.-hat)+vec4(.3,.35,.42,1.)*hat; o=g*uA; return; }
  float sh=uL<1.?0.:bx(p,vec2(4.,6.),vec2(L+5.,uH+7.),6.)*.34*from;
  vec3 c=uC*(.93+.13*vn(p*vec2(.012,.9))+.05*vn(p*1.3)); c+=.07*smoothstep(.55,.9,vn(p*vec2(.006,.03)+4.));
  float scr=smoothstep(.93,.99,vn(vec2(p.x*.02+p.y*.05,p.y*1.1+p.x*.03)+9.)); c=mix(c,vec3(1.),scr*.16);
  float e1=1.-smoothstep(0.,3.,p.y), e2=smoothstep(uH-3.5,uH,p.y); c+=.2*e1; c*=1.-.28*e2; c*=1.-.25*smoothstep(L-4.,L,p.x);
  if(uPpm>0.){ float q=p.x/uPpm+uOff, n=floor(q+.5), dx=abs(q-n)*uPpm; float ten=step(abs(mod(n+.5,10.)-.5),.4), five=step(abs(mod(n+.5,5.)-.5),.4); float hh=mix(mix(.17,.27,five),.46,ten)*uH; float w=mix(1.,1.7,ten); float t=(1.-smoothstep(w-aa,w+aa,dx))*step(uH-hh,p.y)*step(.5,n-uOff)*step(p.x,L-3.); c=mix(c,vec3(1.,.99,.95),t*.9); }
  o=(vec4(0.09,.11,.2,1.)*sh*(1.-m)+vec4(c,1.)*m)*uA; }`;
const ROLL = HEAD + `void main(){ vec2 p=vP; float aa=max(fwidth(p.x),.6); float R=uD*.5; float m=bx(p,vec2(-R,-5.),vec2(R,uH+5.),aa);
  float n=clamp(p.x/R,-1.,1.); float a=asin(n)+uRot; float lit=.62+.5*pow(max(0.,dot(normalize(vec2(n,sqrt(max(0.,1.-n*n)))),normalize(vec2(-.55,.8)))),1.4);
  float k=a/6.2832*12.; float ln=1.-smoothstep(.05,.12,abs(fract(k)-.5)); float long1=step(.5,fract(floor(k)*.5));
  vec3 c=uC*(.95+.1*vn(vec2(a*6.,p.y*.8))); c=mix(c,vec3(1.,.99,.95),ln*.75*step(uH*mix(.78,.56,long1),p.y)); c*=lit; c+=.22*exp(-pow((n+.42)*5.,2.));
  float cap=1.-smoothstep(0.,2.,min(p.y+5.,uH+5.-p.y)-3.); c=mix(c,vec3(.74,.6,.42)*lit,cap);
  vec2 q=p-vec2(R*.95+10.,20.); float sh=bx(q,vec2(-R,0.),vec2(R+6.,uH),16.)*.42;
  o=(vec4(.09,.11,.2,1.)*sh*(1.-m)+vec4(c,1.)*m)*uA; }`;
const quad = new T3.PlaneGeometry(1, 1);
function mesh(L, frag, o) {
  const u = { uBox: { value: new T3.Vector4() }, uS: { value: -99 }, uOff: { value: o.off || 0 }, uL: { value: 0 }, uH: { value: o.h }, uA: { value: 1 }, uPpm: { value: o.ppm || 0 }, uGhost: { value: o.ghost ? 1 : 0 }, uRot: { value: 0 }, uD: { value: 60 }, uC: { value: new T3.Vector3(...rgb(o.color || '#888888')) } };
  const mat = new T3.RawShaderMaterial({ glslVersion: T3.GLSL3, vertexShader: VS, fragmentShader: frag, uniforms: u, transparent: true, depthTest: false, depthWrite: false, side: T3.DoubleSide, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, blendSrcAlpha: T3.OneFactor, blendDstAlpha: T3.OneMinusSrcAlphaFactor });
  const m = new T3.Mesh(quad, mat); m.frustumCulled = false;
  const e = { mesh: m, x: o.x, y: o.y, len: o.len || 0, from: -99, d: 60, rot: 0, alpha: 1, _auto() {}, dispose() { mat.dispose(); }, _sync() {
    m.position.set(e.x, e.y, 0); u.uA.value = e.alpha; m.visible = e.alpha > 0.003 && (frag === ROLL || e.len >= 1);
    if (frag === ROLL) { const R = e.d / 2; u.uBox.value.set(-R - 6, -10, e.d + R + 60, o.h + 60); u.uD.value = e.d; u.uRot.value = e.rot; } else { u.uBox.value.set(-14, -14, e.len + 40, o.h + 36); u.uL.value = e.len; u.uS.value = e.from; }
  } };
  return L.add(e);
}
const SUN = 0.62;   // every shadow falls towards the lower right at this angle

function paintBody(c, o) {   // seen from above, facing +x, origin at the centre, shoulders +-60
  const cl = o.cloth, dk = U.mixColor(cl, '#101a30', 0.35), lt = U.mixColor(cl, '#ffffff', 0.28), sk = o.skin || '#e6b592';
  const arm = (y, x1, y1) => { c.lineCap = 'round'; c.strokeStyle = dk; c.lineWidth = 27; c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(12, y * 1.12, x1, y1); c.stroke(); c.strokeStyle = cl; c.lineWidth = 22; c.stroke(); el(c, x1 + 9, y1, 11, 10, sk); };
  if (o.legs) for (const y of [-19, 19]) { rr(c, 6, y - 15, 74, 30, 14, o.pants || '#465266'); rr(c, 66, y - 13, 34, 26, 12, '#2a2f3a'); rr(c, 14, y - 12, 50, 6, 3, 'rgba(255,255,255,.14)'); }
  if (o.arms === 'push') { arm(-46, 72, -34); arm(46, 72, 34); } else if (o.arms === 'lap') { arm(-50, 40, -16); arm(50, 40, 16); } else { arm(-52, 22, -58); arm(52, -14, 58); }
  const g = c.createRadialGradient(-8, -16, 6, 0, 0, 68); g.addColorStop(0, lt); g.addColorStop(0.55, cl); g.addColorStop(1, dk);
  c.beginPath(); c.moveTo(-24, -52); c.quadraticCurveTo(-34, 0, -24, 52); c.quadraticCurveTo(0, 70, 22, 48); c.quadraticCurveTo(36, 0, 22, -48); c.quadraticCurveTo(0, -70, -24, -52); c.fillStyle = g; c.fill();
  c.strokeStyle = 'rgba(16,24,48,.22)'; c.lineWidth = 2; for (const k of [-1, 1]) { c.beginPath(); c.moveTo(-26, 30 * k); c.quadraticCurveTo(0, 38 * k, 22, 30 * k); c.stroke(); }
  if (o.coat) { c.strokeStyle = '#c9d3dc'; c.lineWidth = 3; c.beginPath(); c.moveTo(8, 0); c.lineTo(31, 0); c.stroke(); c.strokeStyle = '#2d3c50'; c.lineWidth = 5; c.beginPath(); c.arc(4, 0, 31, -1.9, 1.9); c.stroke(); el(c, 32, 12, 6, 6, '#8d9aa8'); }
  if (o.bag) { rr(c, -50, -30, 32, 60, 12, U.mixColor(o.bag, '#10182c', 0.2)); rr(c, -48, -27, 26, 54, 10, o.bag); rr(c, -42, -16, 6, 32, 3, 'rgba(255,255,255,.3)'); }
  el(c, 6, 5, 33, 32, 'rgba(12,18,36,.28)');                                         // head shadow on the shoulders
  el(c, 27, 0, 7, 6, sk); el(c, 4, -28, 6, 5, sk); el(c, 4, 28, 6, 5, sk); el(c, 4, 0, 28, 27, sk);
  const h = o.hair; const hg = c.createRadialGradient(-8, -11, 3, 0, 0, 31); hg.addColorStop(0, U.mixColor(h, '#ffffff', 0.34)); hg.addColorStop(0.5, h); hg.addColorStop(1, U.mixColor(h, '#05070f', 0.35));
  if (o.bun) el(c, -29, 2, 13, 12, U.mixColor(h, '#05070f', 0.15));
  if (o.long) { c.beginPath(); c.roundRect(-34, -25, 34, 50, 17); c.fillStyle = h; c.fill(); }
  el(c, -1, 0, 27, 27.5, hg);
  c.save(); c.beginPath(); c.ellipse(-1, 0, 27, 27.5, 0, 0, 7); c.clip(); const r = U.rng((o.seed || 1) * 13 + 5); c.lineWidth = 1.3;
  for (let i = 0; i < 26; i++) { const a = r() * 6.283; c.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.16)'; c.beginPath(); c.moveTo(-6, -2); c.quadraticCurveTo(-6 + Math.cos(a) * 14, Math.sin(a) * 14 + 4, Math.cos(a + 0.3) * 30, Math.sin(a + 0.3) * 30); c.stroke(); } c.restore();
  if (o.cap) { el(c, 0, 0, 29, 29, o.cap); c.strokeStyle = 'rgba(0,30,30,.25)'; c.lineWidth = 2; for (const k of [-10, 2, 13]) { c.beginPath(); c.arc(-34, k, 36, -0.7, 0.7); c.stroke(); } el(c, -8, -10, 9, 7, 'rgba(255,255,255,.28)', 0.7); }
}
const HAIR = ['#23211f', '#2f2622', '#4a3728', '#8d8b89', '#bdbab5', '#1b2029', '#5b4634'], CLOTH = ['#c9886a', '#7f94a8', '#d9c7a0', '#8aa58f', '#b9a3b5', '#5f7387', '#e2dccf', '#c7a24f', '#94736a', '#a8bcc6'], SKIN = ['#e8b996', '#dba582', '#f0c8a6', '#c98f6c'];

// movement with weight. glide: speed ramps up over a, holds, ramps down over b to e of full speed, so there is momentum left at the stop
const cl = (x) => U.clamp(x), lin = (x) => x;
const area = (a, b, e) => 1 - a / 2 - b * (1 - e) / 2;
const glide = (x, a = 0.22, b = 0.3, e = 0.35) => { x = cl(x); const u = x - (1 - b); return (x < a ? x * x / (2 * a) : u < 0 ? x - a / 2 : 1 - b - a / 2 + u - (1 - e) * u * u / (2 * b)) / area(a, b, e); };
// push: step back (wind-up), go, roll on a little past the stop and rock back. `ov` belongs to the thing pushed, `who` to the person
const push = (s, beat, t0, t1, dist, { a = 0.22, b = 0.3, e = 0.35, w = 11, d = 5, wind = 0.45, back = 24 } = {}) => {
  const x = s.k(beat, t0, t1, lin), q = s.k(beat, t1, t1 + 1, lin), z = wind ? s.k(beat, t0 - wind, t0, lin) : 0, hit = Math.sin(w * q) * Math.exp(-d * q) * (1 - q);
  const ov = dist / (t1 - t0) * e / area(a, b, e) / w * hit, bk = -Math.sign(dist) * back * Math.sin(Math.PI * Math.pow(z, 1.4));
  return { k: glide(x, a, b, e), ov, who: bk + ov * 0.4, back: bk, amt: Math.max(cl(Math.min(x, 1 - x) * 9), 0.45 * Math.sin(Math.PI * z)), tilt: 0.06 * hit };
};

Deck.my = {
  glide, push,
  slip: (L, seed) => L.sprite(130, 150, (c) => { c.translate(18, 14); c.save(); c.filter = 'blur(5px)'; rr(c, 8, 9, 92, 116, 4, 'rgba(26,34,66,.4)'); c.restore();   // a printed lab report
    rr(c, 0, 0, 92, 116, 3, '#fdfcf8'); c.fillStyle = '#dd4427'; c.fillRect(9, 10, 40, 8); const r = U.rng(seed + 60); for (let i = 0; i < 7; i++) { c.fillStyle = '#8c97a1'; c.fillRect(9, 28 + i * 12, 22 + r() * 12, 4); c.fillStyle = '#3d4b59'; c.fillRect(56, 28 + i * 12, 14 + r() * 13, 4); } skin(c, 130, 150, { grain: 0.04, light: 0.08 }); }, { in: false }),
  noise, skin, rr, el, SUN,
  tape: (L, x, y, h, color, o = {}) => mesh(L, TAPE, { x, y, h, color, ...o }),
  roll: (L, y, h, color) => mesh(L, ROLL, { x: 0, y, h, color }),
  shadow(L, s, k = 1) {   // long human shadow, thrown from the feet
    const S = 520 * s; return L.sprite(S, S, (c, w) => { c.translate(w / 2, w / 2); c.scale(s, s); c.rotate(SUN); c.filter = `blur(${5 * s}px)`; const g = c.createLinearGradient(0, 0, 215 * k, 0); g.addColorStop(0, 'rgba(26,34,66,.5)'); g.addColorStop(1, 'rgba(26,34,66,.17)'); c.fillStyle = g; c.beginPath(); c.roundRect(-14, -24, 90 * k, 48, 20); c.roundRect(60 * k, -40, 98 * k, 80, 30); c.ellipse(184 * k, 0, 32, 23, 0, 0, 7); c.fill(); }, { in: false, raster: 0.6 });
  },
  look(seed) { const r = U.rng(seed * 97 + 11); const p = (a) => a[Math.floor(r() * a.length)]; return { seed, hair: p(HAIR), cloth: p(CLOTH), skin: p(SKIN), bun: r() < 0.2, long: r() < 0.3, bag: r() < 0.22 ? p(['#3f5a78', '#a5523c', '#6b7a55']) : 0 }; },
  person(L, s, o, { feet = true, raster = 1, shade = 1 } = {}) {
    const sh = Deck.my.shadow(L, s, shade), S = 250 * s;
    const f = feet ? [-1, 1].map(() => L.rect({ w: 40 * s, h: 21 * s, radius: 10 * s, fill: o.shoe || '#2b3140' })) : [];
    const b = L.sprite(S, S, (c, w) => { c.translate(w / 2, w / 2); c.scale(s, s); paintBody(c, o); c.setTransform(1, 0, 0, 1, 0, 0); }, { in: false, raster });
    const all = [sh, b, ...f];
    return { body: b, place(x, y, a = 0, ph = 0, amt = 0, alpha = 1) {
      sh.x = x - sh.w / 2; sh.y = y - sh.h / 2; const sw = Math.sin(ph) * amt, bob = Math.abs(Math.cos(ph)) * amt;
      b.x = x - S / 2; b.y = y - S / 2; b.rotation = a + sw * 0.07; b.scale = 1 + 0.018 * bob;
      f.forEach((e, i) => { const k = i ? 1 : -1, dx = (k * sw * 46 + 4) * s, dy = k * 21 * s; e.x = x + Math.cos(a) * dx - Math.sin(a) * dy - e.w / 2; e.y = y + Math.sin(a) * dx + Math.cos(a) * dy - e.h / 2; e.rotation = a; });
      for (const e of all) e.alpha = alpha;
    } };
  },
  chairs(L, x, y, n) {   // linked waiting-room seats, backs at the top
    return L.sprite(n * 104 + 80, 200, (c) => { c.translate(30, 20);
      c.save(); c.filter = 'blur(9px)'; c.fillStyle = 'rgba(26,34,66,.36)'; c.beginPath(); c.roundRect(30, 40, n * 104, 100, 24); c.fill(); c.restore();
      rr(c, 0, 58, n * 104, 14, 6, '#98a3ab'); rr(c, 0, 59, n * 104, 4, 2, '#dfe6ea');
      for (let i = 0; i < n; i++) { c.save(); c.translate(i * 104 + 5, 0); const g = c.createLinearGradient(0, 0, 94, 110); g.addColorStop(0, '#a9cbcb'); g.addColorStop(1, '#6d9a9d'); rr(c, 0, 14, 94, 100, 20, g); rr(c, 9, 32, 76, 74, 16, 'rgba(20,60,70,.12)'); rr(c, 2, 4, 90, 24, 11, '#5c8b8f'); rr(c, 6, 6, 80, 7, 4, 'rgba(255,255,255,.4)');
        for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) el(c, 23 + a * 12, 48 + b * 13, 2.2, 2.2, 'rgba(18,50,60,.4)'); c.restore(); }
      skin(c, n * 104, 130, { grain: 0.05, light: 0.05 }); }, { x, y, in: false });
  },
  tube(L, cap, seed) {   // a blood sample tube lying on its side, cap to the right; 120 x 34
    return L.sprite(150, 62, (c) => { c.translate(10, 10);
      c.save(); c.filter = 'blur(4px)'; rr(c, 10, 10, 122, 28, 14, 'rgba(26,34,66,.42)'); c.restore();
      const g = c.createLinearGradient(0, 2, 0, 30); g.addColorStop(0, '#d5dde0'); g.addColorStop(0.3, '#ffffff'); g.addColorStop(1, '#a9b5bd'); rr(c, 0, 3, 104, 26, 13, g);
      const b = c.createLinearGradient(0, 4, 0, 28); b.addColorStop(0, '#b5303a'); b.addColorStop(0.35, '#8c1722'); b.addColorStop(1, '#5a0c16'); rr(c, 3, 5, 80, 22, 11, b);
      rr(c, 34, 3, 44, 26, 2, '#f8f6ef'); const r = U.rng(seed + 3); for (let x = 39; x < 72; x += 2 + r() * 3) { c.fillStyle = '#2a2f38'; c.fillRect(x, 8, 1 + r() * 1.6, 12); } rr(c, 6, 7, 92, 4, 2, 'rgba(255,255,255,.6)');
      const h = c.createLinearGradient(0, 0, 0, 32); h.addColorStop(0, U.mixColor(cap, '#ffffff', 0.45)); h.addColorStop(0.5, cap); h.addColorStop(1, U.mixColor(cap, '#0a1020', 0.4)); rr(c, 90, 0, 30, 32, 6, h); c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1.2; for (let x = 95; x < 117; x += 4) { c.beginPath(); c.moveTo(x, 3); c.lineTo(x, 29); c.stroke(); } }, { in: false });
  },
  cart(L) {   // stainless trolley, 170 x 560, open tray
    return L.sprite(260, 640, (c) => { c.translate(30, 20);
      c.save(); c.filter = 'blur(12px)'; rr(c, 34, 40, 170, 540, 20, 'rgba(26,34,66,.42)'); c.restore();
      for (const [x, y] of [[-6, 20], [160, 20], [-6, 510], [160, 510]]) rr(c, x, y, 17, 34, 7, '#2d333d');
      const g = c.createLinearGradient(0, 0, 170, 560); g.addColorStop(0, '#f4f7f8'); g.addColorStop(0.4, '#c5ced3'); g.addColorStop(0.6, '#e6ecee'); g.addColorStop(1, '#98a5ad'); rr(c, 0, 0, 172, 560, 18, g);
      const q = c.createLinearGradient(0, 0, 0, 540); q.addColorStop(0, '#aab6bc'); q.addColorStop(0.5, '#d7dfe2'); q.addColorStop(1, '#bfc9ce'); rr(c, 12, 12, 148, 536, 10, q);
      const r = U.rng(4); for (let y = 16; y < 544; y += 2) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,75,85'},${0.02 + r() * 0.07})`; c.fillRect(14, y, 144, 1); }
      c.strokeStyle = 'rgba(40,55,65,.4)'; c.lineWidth = 2; rr(c, 12, 12, 148, 536, 10); c.stroke(); rr(c, 4, 4, 164, 4, 2, 'rgba(255,255,255,.8)'); }, { in: false });
  },
};
