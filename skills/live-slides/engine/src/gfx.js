// Renderer wrapper: render targets, full-screen shader passes, post-processing, present.
import * as THREE from 'three';
import { NOISE, COLOR, HASH, VS_FULL, FS_HEAD } from './glsl.js';

export const BLEND = {
  none: { blending: THREE.NoBlending, transparent: false },
  // premultiplied alpha over
  alpha: { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, transparent: true },
  add: { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true },
  // light and shade over what is already drawn: 1 keeps the colour, below 1 darkens
  multiply: { blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true },
};

export function createGfx(canvas, { headless = false } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: headless });
  r.autoClear = false;
  r.debug.checkShaderErrors = true;
  const gl = r.getContext();
  if (!(gl instanceof WebGL2RenderingContext)) throw new Error('WebGL 2 required');
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const cam = new THREE.Camera();
  const targets = new Set();
  const size = (v) => Math.max(2, Math.round(v));

  const g = {
    THREE, r, gl, W: 2, H: 2, aspect: 1,
    target({ scale = 1, w = 0, h = 0, samples = 0, depth = false, type = THREE.HalfFloatType, filter = THREE.LinearFilter } = {}) {
      const t = new THREE.WebGLRenderTarget(w || size(g.W * scale), h || size(g.H * scale), { samples, depthBuffer: depth, type, minFilter: filter, magFilter: filter, generateMipmaps: false });
      t._scale = scale; t._fixed = !!w; targets.add(t); return t;
    },
    free(t) { if (!t) return; targets.delete(t); t.dispose(); },
    resize(w, h) {
      g.W = w; g.H = h; g.aspect = w / h; r.setPixelRatio(1); r.setSize(w, h, false);
      for (const t of targets) if (!t._fixed) t.setSize(size(w * t._scale), size(h * t._scale));
    },
    /** Full-screen fragment pass. frag is the body after the standard header (must write `o`). */
    pass(frag, uniforms = {}, { blend = 'none' } = {}) {
      const u = { uRes: { value: new THREE.Vector2() }, uTime: { value: 0 } };
      for (const k in uniforms) u[k] = uniforms[k] && typeof uniforms[k] === 'object' && 'value' in uniforms[k] && !uniforms[k].isTexture ? uniforms[k] : { value: uniforms[k] };
      const material = new THREE.RawShaderMaterial({ vertexShader: VS_FULL, fragmentShader: FS_HEAD + frag, uniforms: u, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, ...BLEND[blend] });
      const mesh = new THREE.Mesh(tri, material); mesh.frustumCulled = false;
      const scene = new THREE.Scene(); scene.add(mesh); scene.matrixWorldAutoUpdate = false;
      return {
        u, material,
        set(o) { for (const k in o) if (u[k]) { const v = u[k].value; if (v && v.isVector2 && Array.isArray(o[k])) v.set(...o[k]); else if (v && v.isVector3 && Array.isArray(o[k])) v.set(...o[k]); else if (v && v.isVector4 && Array.isArray(o[k])) v.set(...o[k]); else u[k].value = o[k]; } return this; },
        render(target, clear = false) {
          u.uRes.value.set(target ? target.width : g.W, target ? target.height : g.H);
          r.setRenderTarget(target || null); if (clear) r.clear();
          r.render(scene, cam);
        },
        dispose() { material.dispose(); },
      };
    },
    /** Render a three.js scene into a target. */
    draw(scene, camera, target, { clear = false, color = null, alpha = 1 } = {}) {
      r.setRenderTarget(target || null);
      if (clear) { r.setClearColor(color ?? 0x000000, alpha); r.clear(true, true, false); }
      else r.clearDepth();
      r.render(scene, camera);
    },
    clear(target, color = 0x000000, alpha = 1) { r.setRenderTarget(target || null); r.setClearColor(color, alpha); r.clear(true, true, false); },
    copy(src, dst) { copy.u.tA.value = src.texture || src; copy.render(dst); },
  };

  const copy = g.pass('uniform sampler2D tA; void main(){ o=texture(tA,vUv); }', { tA: null });

  // ---- bloom chain
  const LEVELS = 5; const down = [], up = [];
  for (let i = 0; i < LEVELS; i++) { const s = 1 / (2 << i); down.push(g.target({ scale: s })); up.push(g.target({ scale: s })); }
  const pDown = g.pass(`uniform sampler2D tA; uniform vec2 uPx; uniform float uThr,uFirst;
    vec3 s(vec2 d){ vec3 c=texture(tA,vUv+d*uPx).rgb; c=min(max(c,0.),vec3(40.)); if(uFirst>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uThr-.15,uThr+.25,l); } return c; }
    void main(){ vec3 c=s(vec2(0))*.25; c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125; c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; o=vec4(c,1.); }`, { tA: null, uPx: new THREE.Vector2(), uThr: 0.8, uFirst: 0 });
  const pUp = g.pass(`uniform sampler2D tA,tB; uniform vec2 uPx; uniform float uR;
    void main(){ vec3 c=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); c+=w*texture(tA,vUv+vec2(x,y)*uPx).rgb; } o=vec4(texture(tB,vUv).rgb+c/16.*uR,1.); }`, { tA: null, tB: null, uPx: new THREE.Vector2(), uR: 1 });
  const pFinal = g.pass(COLOR + HASH + `
    uniform sampler2D tA,tB; uniform float uExp,uBloom,uTone,uCon,uSat,uVig,uGrain,uCA,uFade; uniform vec3 uFadeC,uTint;
    void main(){ vec2 d=vUv-.5; vec3 c;
      if(uCA>0.){ vec2 k=d*dot(d,d)*uCA; c=vec3(texture(tA,vUv-k).r,texture(tA,vUv).g,texture(tA,vUv+k).b); } else c=texture(tA,vUv).rgb;
      c=max(c,0.); c+=texture(tB,vUv).rgb*uBloom; c*=uExp;
      if(uTone>.5){ c=toSrgb(aces(c)); }
      c=(c-.5)*uCon+.5; c=mix(vec3(luma(c)),c,uSat); c*=uTint;
      c*=1.-uVig*smoothstep(.55,1.15,length(d*vec2(uRes.x/uRes.y,1.)*1.05));
      c=mix(c,uFadeC,uFade);
      if(uGrain>0.){ float n=hash13(vec3(gl_FragCoord.xy,fract(uTime*7.3)*97.)); c+=(n-.5)*uGrain; }
      o=vec4(clamp(c,0.,1.),1.); }`, { tA: null, tB: null, uExp: 1, uBloom: 0, uTone: 0, uCon: 1, uSat: 1, uVig: 0, uGrain: 0, uCA: 0, uFade: 0, uFadeC: new THREE.Vector3(), uTint: new THREE.Vector3(1, 1, 1) });

  /**
   * Post-process src -> dst.
   * opts: exposure, bloom (0..2), threshold, radius, tone ('none' | 'aces' for linear 3D input), contrast, saturation,
   *       vignette, grain, ca (chromatic aberration), fade, fadeColor [r,g,b], tint [r,g,b], time
   */
  g.post = (src, dst, opts = {}) => {
    const { exposure = 1, bloom = 0, threshold = 0.8, radius = 0.85, tone = 'none', contrast = 1, saturation = 1, vignette = 0, grain = 0, ca = 0, fade = 0, fadeColor = [0, 0, 0], tint = [1, 1, 1], time = 0 } = opts;
    if (bloom > 0) {
      let s = src;
      for (let i = 0; i < LEVELS; i++) { pDown.u.tA.value = s.texture; pDown.u.uPx.value.set(1 / s.width, 1 / s.height); pDown.u.uFirst.value = i ? 0 : 1; pDown.u.uThr.value = threshold; pDown.render(down[i]); s = down[i]; }
      let t = down[LEVELS - 1];
      for (let i = LEVELS - 2; i >= 0; i--) { pUp.u.tA.value = t.texture; pUp.u.tB.value = down[i].texture; pUp.u.uPx.value.set(1 / t.width, 1 / t.height); pUp.u.uR.value = radius; pUp.render(up[i]); t = up[i]; }
    }
    const B = pFinal.u;
    B.tA.value = src.texture; B.tB.value = up[0].texture; B.uExp.value = exposure; B.uBloom.value = bloom > 0 ? bloom / LEVELS * 1.4 : 0; B.uTone.value = tone === 'aces' ? 1 : 0;
    B.uCon.value = contrast; B.uSat.value = saturation; B.uVig.value = vignette; B.uGrain.value = grain; B.uCA.value = ca; B.uFade.value = fade; B.uFadeC.value.set(...fadeColor); B.uTint.value.set(...tint); B.uTime.value = time;
    pFinal.render(dst);
  };

  const pPresent = g.pass(HASH + 'uniform sampler2D tA; uniform float uBlack; void main(){ vec3 c=texture(tA,vUv).rgb*(1.-uBlack); float n=hash13(vec3(gl_FragCoord.xy,fract(uTime)*61.))+hash13(vec3(gl_FragCoord.xy,fract(uTime)*61.+7.))-1.; o=vec4(c+n/255.,1.); }', { tA: null, uBlack: 0 });
  g.present = (src, time = 0, black = 0) => { pPresent.u.tA.value = src.texture; pPresent.u.uTime.value = time; pPresent.u.uBlack.value = black; pPresent.render(null); };

  // ---- 3D helper: render a three.js scene (built-in lit materials, linear output) with MSAA + depth,
  // tone-map it to display space and composite over whatever is already in `out`.
  let t3 = null;
  const pTone = g.pass(COLOR + 'uniform sampler2D tA; uniform float uExp; void main(){ vec4 c=texture(tA,vUv); vec3 rgb=c.a>0.?c.rgb/c.a:vec3(0.); rgb=toSrgb(aces(rgb*uExp)); o=vec4(rgb*c.a,c.a); }', { tA: null, uExp: 1 }, { blend: 'alpha' });
  g.draw3D = (scene, camera, out, { exposure = 1 } = {}) => {
    if (!t3) t3 = g.target({ samples: 4, depth: true });
    if (camera.isPerspectiveCamera) { camera.aspect = g.aspect; camera.updateProjectionMatrix(); }
    r.setRenderTarget(t3); r.setClearColor(0x000000, 0); r.clear(true, true, false); r.render(scene, camera);
    pTone.u.tA.value = t3.texture; pTone.u.uExp.value = exposure; pTone.render(out);
  };

  g.NOISE = NOISE; g.COLOR = COLOR; g.HASH = HASH;
  return g;
}

/** Virtual 1920x1080 stage, letterbox-free: on other aspect ratios the visible area extends (x0..x1, y0..y1). */
export function createView() {
  const v = {
    x0: 0, y0: 0, x1: 1920, y1: 1080, w: 1920, h: 1080, scale: 1,
    resize(pw, ph) { const s = Math.min(pw / 1920, ph / 1080); v.scale = s; v.w = pw / s; v.h = ph / s; v.x0 = (1920 - v.w) / 2; v.y0 = (1080 - v.h) / 2; v.x1 = v.x0 + v.w; v.y1 = v.y0 + v.h; },
    fromClip(cx, cy) { return [v.x0 + (cx * 0.5 + 0.5) * v.w, v.y0 + (0.5 - cy * 0.5) * v.h]; },
  };
  return v;
}
