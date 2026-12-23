// Film toolkit: a 3D world with sky, light, fog and a keyframed camera; paper/screen props that carry 2D content;
// story-time keyframes; captions. This is what turns a slide into a shot.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { NOISE, COLOR } from './glsl.js';
import { ease as E, clamp, lerp, rgba } from './util.js';
import { theme } from './theme.js';
import { diag } from './diag.js';

const lin = (css) => { const c = rgba((css && theme[css]) || css); const f = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return [f(c[0]), f(c[1]), f(c[2])]; };
const mixV = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], t)) : lerp(a, b, t));

// ------------------------------------------------------------------ story-time keyframes
/**
 * Keyframe track on the story timeline. keys: [{ beat, at, v, ease }] - `at` is seconds into that beat, `v` a number or
 * an array, `ease` (name in Deck.ease, default 'io2') shapes the move ARRIVING at that key.
 * Returns fn(s) -> interpolated value. Works backwards too (stepping back replays in reverse).
 */
export function keys(list) {
  const K = list.map((k) => ({ ...k }));
  return (s) => {
    const T = s.T;
    let a = K[0], b = K[0];
    for (let i = 0; i < K.length; i++) { K[i]._t = s.abs(K[i].beat || 0, K[i].at || 0); if (K[i]._t <= T) { a = K[i]; b = K[i + 1] || K[i]; } }
    if (T <= K[0]._t) return K[0].v;
    if (a === b) return a.v;
    const bt = b._t ?? s.abs(b.beat || 0, b.at || 0), u = clamp((T - a._t) / Math.max(1e-4, bt - a._t));
    return mixV(a.v, b.v, (E[b.ease] || E.io2)(u));
  };
}

// ------------------------------------------------------------------ sky
const SKY = {
  // colours are linear RGB (not CSS): top, horizon, ground, sun colour; numbers are intensities
  day: { top: [0.10, 0.28, 0.72], hor: [0.62, 0.78, 0.95], gnd: [0.30, 0.32, 0.36], sun: [1.0, 0.95, 0.85], sunI: 6, glow: 0.25, stars: 0, clouds: 0.5, cloudCol: [1, 1, 1], exp: 0.55 },
  dusk: { top: [0.05, 0.07, 0.22], hor: [0.95, 0.42, 0.20], gnd: [0.05, 0.04, 0.06], sun: [1.0, 0.55, 0.25], sunI: 5, glow: 0.6, stars: 0.25, clouds: 0.45, cloudCol: [0.9, 0.45, 0.35], exp: 0.5 },
  dawn: { top: [0.06, 0.10, 0.26], hor: [0.62, 0.34, 0.24], gnd: [0.05, 0.05, 0.07], sun: [1.0, 0.7, 0.45], sunI: 3, glow: 0.32, stars: 0.08, clouds: 0.4, cloudCol: [1.0, 0.7, 0.6], exp: 0.5 },
  night: { top: [0.004, 0.006, 0.02], hor: [0.02, 0.035, 0.09], gnd: [0.004, 0.005, 0.01], sun: [0.75, 0.82, 1.0], sunI: 1.6, glow: 0.05, stars: 1, clouds: 0.12, cloudCol: [0.08, 0.1, 0.18], exp: 0.6 },
  studio: { top: [0.035, 0.04, 0.05], hor: [0.11, 0.12, 0.14], gnd: [0.05, 0.05, 0.06], sun: [1, 1, 1], sunI: 0, glow: 0, stars: 0, clouds: 0, cloudCol: [1, 1, 1], exp: 0.8 },
  void: { top: [0, 0, 0], hor: [0.004, 0.004, 0.006], gnd: [0, 0, 0], sun: [1, 1, 1], sunI: 0, glow: 0, stars: 0, clouds: 0, cloudCol: [1, 1, 1], exp: 1 },
};
const SKY_FRAG = NOISE + COLOR + `uniform mat3 uRot; uniform float uTan,uAsp2,uSunI,uGlow,uStars,uClouds,uExp; uniform vec3 uTop,uHor,uGnd,uSun,uSunDir,uCloudCol;
void main(){ vec2 n=vUv*2.-1.; vec3 d=normalize(uRot*vec3(n.x*uAsp2*uTan,n.y*uTan,-1.)); float h=d.y;
 vec3 c=mix(uHor,uTop,pow(clamp(h,0.,1.),uExp)); c=mix(c,uGnd,smoothstep(0.,-.12,h));
 float sd=max(dot(d,uSunDir),0.); c+=uSun*(smoothstep(.9994,.9998,sd)*uSunI+pow(sd,24.)*uGlow*.9+pow(sd,4.)*uGlow*.18);
 if(uStars>0.&&h>-.02){ vec3 q=d*190.; vec3 id=floor(q); float st=hash13(id); float r=length(fract(q)-.5); float tw=.65+.35*sin(uTime*(1.+st*4.)+st*90.); c+=vec3(.9,.95,1.)*step(.9965,st)*smoothstep(.32,.0,r)*tw*uStars*1.4*smoothstep(-.02,.25,h); }
 if(uClouds>0.&&h>0.){ vec2 uv=d.xz/(h+.22)*.55+vec2(uTime*.006,0.); float f=fbm(uv*1.6); c=mix(c,uCloudCol,smoothstep(.48,.82,f)*uClouds*smoothstep(0.,.16,h)); }
 o=vec4(c,1.); }`;

// Lens pass (only built when the world asks for ao or dof): depth of field, then contact darkening, then tone mapping.
const LENS_FRAG = COLOR + `uniform sampler2D tA,tD; uniform float uExp,uNear,uFar,uTan,uAsp2,uFocus,uAper,uAO,uAORad;
float lz(vec2 uv){ float z=texture(tD,uv).r*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
vec3 vp(vec2 uv,float z){ vec2 n=uv*2.-1.; return vec3(n.x*uAsp2*uTan*z,n.y*uTan*z,-z); }
float coc(float z){ return clamp(uAper*abs(z-uFocus)/max(z,1e-3),0.,1.)*.022; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float z=lz(vUv); vec3 c=texture(tA,vUv).rgb; float rot=ign(gl_FragCoord.xy)*6.2832;
 if(uAper>0.){ float R=coc(z); if(R*uRes.y>.7){ vec3 acc=c; float ws=1.;
   for(int i=0;i<40;i++){ float f=(float(i)+.5)/40., rr=sqrt(f), a=float(i)*2.39996+rot; vec2 u=vUv+vec2(cos(a)/uAsp2,sin(a))*rr*R;
     float zs=lz(u), w=zs>=z?1.:clamp(coc(zs)/max(R*rr,1e-5),0.,1.); acc+=texture(tA,u).rgb*w; ws+=w; }
   c=acc/ws; } }
 if(uAO>0.&&z<uFar*.4){ vec3 P=vp(vUv,z), N=normalize(cross(dFdx(P),dFdy(P))); float R=uAORad/(z*uTan*2.), occ=0.;
   for(int i=0;i<16;i++){ float f=(float(i)+.5)/16., a=float(i)*2.39996+rot; vec2 u=vUv+vec2(cos(a)/uAsp2,sin(a))*sqrt(f)*R;
     vec3 v=vp(u,lz(u))-P; float d2=dot(v,v); occ+=max(dot(v,N)-.02*z*uTan,0.)/(d2+uAORad*uAORad*.05)*step(d2,uAORad*uAORad*4.); }
   c*=mix(1.,clamp(1.-occ*uAORad*.11,0.,1.),uAO); }
 o=vec4(toSrgb(aces(c*uExp)),1.); }`;
let envCache = null;   // one prefiltered studio environment per renderer

// ------------------------------------------------------------------ world
export function makeWorld(ctx, o = {}) {
  const gfx = ctx.gfx, r = gfx.r;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(o.fov || 38, 16 / 9, 0.05, 2000);
  camera.position.set(0, 1.5, 8);
  const target = ctx.target({ samples: 4, depth: true });
  const lensOn = o.ao != null || o.dof != null;
  if (lensOn) { target.depthTexture = new THREE.DepthTexture(target.width, target.height); target.depthTexture.type = THREE.UnsignedIntType; target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter; }
  const lens = lensOn ? gfx.pass(LENS_FRAG, { tA: null, tD: null, uExp: 1, uNear: 0.05, uFar: 2000, uTan: 1, uAsp2: 1, uFocus: 5, uAper: 0, uAO: 0, uAORad: 0.5 }) : null;
  const sky = { ...SKY[o.sky || 'studio'], sunDir: [0.3, 0.45, -0.85] };
  const skyPass = gfx.pass(SKY_FRAG, { uRot: new THREE.Matrix3(), uTan: 1, uAsp2: 1, uSunI: 0, uGlow: 0, uStars: 0, uClouds: 0, uExp: 0.6, uTop: new THREE.Vector3(), uHor: new THREE.Vector3(), uGnd: new THREE.Vector3(), uSun: new THREE.Vector3(), uSunDir: new THREE.Vector3(0, 1, 0), uCloudCol: new THREE.Vector3() });
  const tone = gfx.pass(COLOR + 'uniform sampler2D tA; uniform float uExp; void main(){ vec3 c=texture(tA,vUv).rgb; o=vec4(toSrgb(aces(c*uExp)),1.); }', { tA: null, uExp: 1 });
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222230, 1.2), key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(4, 8, 6); scene.add(hemi, key, key.target);
  const disposables = [skyPass, tone]; if (lens) disposables.push(lens);
  let shadowType = THREE.PCFShadowMap;
  let track = null, enterPose = null, exitPose = null, look = new THREE.Vector3();
  const tmpM = new THREE.Matrix4(), expoU = { value: 1 };

  const W = {
    THREE, scene, camera, key, hemi, exposure: o.exposure ?? 1,
    /** Contact darkening where surfaces meet, 0..1 (needs ctx.world({ ao }) at creation). aoRadius is in world units. */
    ao: o.ao ?? 0, aoRadius: o.aoRadius ?? 0.5,
    /** Depth of field strength, 0 = everything sharp (needs ctx.world({ dof }) at creation). focus = distance in world units; null = the camera's look point. */
    dof: o.dof ?? 0, focus: o.focus ?? null,
    /** Handheld drift amplitude in world units (0 = locked-off camera). */
    drift: o.drift ?? 0.012,
    add(...objs) { scene.add(...objs); return objs[0]; },
    /** Track anything with dispose() (geometries, materials, textures you create yourself). */
    own(x) { disposables.push(x); return x; },

    // ---- environment
    /**
     * Sky. W.sky('night') switches preset; W.sky('night', 'dawn', 0.4) blends two; W.sky({ stars: 0.3, sunDir: [x,y,z] })
     * overrides values. Presets: day, dusk, dawn, night, studio, void.
     */
    sky(a, b, t) {
      if (typeof a === 'string' && typeof b === 'string') { const A = SKY[a], B = SKY[b]; for (const k in A) sky[k] = mixV(A[k], B[k], clamp(t)); }
      else if (typeof a === 'string') Object.assign(sky, SKY[a] || SKY.studio, b && typeof b === 'object' ? b : {});
      else Object.assign(sky, a);
      return W;
    },
    /** Exponential fog; colour defaults to the sky horizon so distant things melt into it. */
    fog(density = 0.02, color = null) { scene.fog = new THREE.FogExp2(0x000000, density); W._fogColor = color ? lin(color) : null; return W; },
    /**
     * Lighting. key: { dir: [x,y,z] (towards the light), color, intensity, shadow: true, area: 12 } ; fill: { sky, ground, intensity }
     */
    light({ key: k = {}, fill = {} } = {}) {
      if (k.dir) key.position.set(k.dir[0], k.dir[1], k.dir[2]).normalize().multiplyScalar(30);
      if (k.color) key.color.setRGB(...lin(k.color));
      if (k.intensity != null) key.intensity = k.intensity;
      if (k.shadow) {
        r.shadowMap.enabled = true; shadowType = k.soft ? THREE.VSMShadowMap : THREE.PCFShadowMap; key.castShadow = true; if (k.soft) { key.shadow.radius = k.soft; key.shadow.blurSamples = 16; } const a = k.area || 12, c = key.shadow.camera;
        c.left = -a; c.right = a; c.top = a; c.bottom = -a; c.near = 1; c.far = 80; c.updateProjectionMatrix(); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.02;
      }
      if (fill.sky) hemi.color.setRGB(...lin(fill.sky));
      if (fill.ground) hemi.groundColor.setRGB(...lin(fill.ground));
      if (fill.intensity != null) hemi.intensity = fill.intensity;
      return W;
    },
    /**
     * Soft studio environment: every lit material picks up gentle all-round light and reflections, so shapes read as
     * objects instead of flat-shaded blocks. intensity 0.3-1; change it later with W.scene.environmentIntensity.
     */
    env(intensity = 0.6) {
      if (!envCache || envCache.r !== r) { const pm = new THREE.PMREMGenerator(r), room = new RoomEnvironment(); envCache = { r, rt: pm.fromScene(room, 0.04) }; pm.dispose(); room.dispose && room.dispose(); r.setRenderTarget(null); }
      scene.environment = envCache.rt.texture; scene.environmentIntensity = intensity; return W;
    },
    /** Large floor plane at y=0. opts: color, roughness, metalness, size. */
    ground(g = {}) {
      const m = new THREE.Mesh(W.own(new THREE.PlaneGeometry(g.size || 400, g.size || 400)), W.own(new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...lin(g.color || '#2a2c33')), roughness: g.roughness ?? 0.9, metalness: g.metalness ?? 0 })));
      m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m); return m;
    },

    // ---- props
    /** Standard lit material from a CSS colour. opts: roughness, metalness, emissive (css), emissiveIntensity. */
    mat(color = '#cccccc', m = {}) {
      const mt = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...lin(color)), roughness: m.roughness ?? 0.75, metalness: m.metalness ?? 0, transparent: m.opacity != null, opacity: m.opacity ?? 1 });
      if (m.emissive) { mt.emissive.setRGB(...lin(m.emissive)); mt.emissiveIntensity = m.emissiveIntensity ?? 1; }
      return W.own(mt);
    },
    /**
     * Turned shape (vase, cup, lamp shade, pawn-like figure): a profile spun around the Y axis.
     * profile: [[radius, y], ...] from bottom to top. opts: pos, segments=48, smooth=true (run a curve through the points)
     */
    lathe(profile, material, l = {}) {
      let pts = profile.map((q) => new THREE.Vector2(Math.max(0, q[0]), q[1]));
      if (l.smooth !== false && pts.length > 2) pts = new THREE.SplineCurve(pts).getPoints(pts.length * 8).map((q) => new THREE.Vector2(Math.max(0, q.x), q.y));
      const m = new THREE.Mesh(W.own(new THREE.LatheGeometry(pts, l.segments || 48)), material || W.mat()); if (material) material.side = THREE.DoubleSide;
      if (l.pos) m.position.set(...l.pos); m.castShadow = m.receiveShadow = true; scene.add(m); return m;
    },
    /**
     * Thick cut-out of a vector drawing (a logo, an icon, a brand sticker): every filled path of the SVG becomes a solid
     * with a bevelled edge. svg: SVG source text or a data URI (ctx.asset('icon.svg')).
     * opts: height=1 (world units; width follows), depth=0.15, bevel=0.02, color (css; default = each path's own fill),
     *       side (css colour of the edge wall; default = same as the face), stroke=true (draw the SVG's stroked outlines on the front face),
     *       anchor: 'bottom' | 'center', pos, rot, roughness
     * Returns a Group whose origin is the bottom centre (or centre) of the drawing, facing +Z.
     */
    extrude(svg, x = {}) {
      let src = String(svg);
      if (/^data:/.test(src)) { const i = src.indexOf(','); src = /;base64/.test(src.slice(0, i)) ? new TextDecoder().decode(Uint8Array.from(atob(src.slice(i + 1)), (ch) => ch.charCodeAt(0))) : decodeURIComponent(src.slice(i + 1)); }
      const data = new SVGLoader().parse(src), inner = new THREE.Group(), outer = new THREE.Group(), box = new THREE.Box3();
      const depth = x.depth ?? 0.15, bevel = x.bevel ?? 0.02, parts = [];
      for (const path of data.paths) {
        const st = path.userData.style || {};
        if (st.fill && st.fill !== 'none') { const shapes = path.toShapes(true); if (shapes.length) parts.push({ fill: true, shapes, color: path.color }); }
        if (x.stroke !== false && st.stroke && st.stroke !== 'none') for (const sp of path.subPaths) { const g = SVGLoader.pointsToStroke(sp.getPoints(24), st); if (g) parts.push({ geo: g, color: new THREE.Color().setStyle(st.stroke) }); }
      }
      for (const q of parts) if (q.fill) for (const sh of q.shapes) box.expandByPoint(new THREE.Vector3(...sh.getPoints(8).reduce((a, v) => [Math.min(a[0], v.x), Math.min(a[1], v.y), 0], [1e9, 1e9, 0]))).expandByPoint(new THREE.Vector3(...sh.getPoints(8).reduce((a, v) => [Math.max(a[0], v.x), Math.max(a[1], v.y), 0], [-1e9, -1e9, 0])));
      if (box.isEmpty()) { console.error('[deck] W.extrude: the SVG has no filled path'); return outer; }
      const hS = box.max.y - box.min.y, k = (x.height ?? 1) / hS, cx = (box.min.x + box.max.x) / 2, by = x.anchor === 'center' ? (box.min.y + box.max.y) / 2 : box.max.y;
      const sideMat = x.side ? W.mat(x.side, { roughness: x.roughness ?? 0.6 }) : null;
      for (const q of parts) {
        if (q.fill) {
          const geo = W.own(new THREE.ExtrudeGeometry(q.shapes, { depth: depth / k, bevelEnabled: bevel > 0, bevelThickness: bevel / k, bevelSize: bevel / k, bevelSegments: 3, curveSegments: 20 }));
          const face = W.own(new THREE.MeshStandardMaterial({ color: x.color ? new THREE.Color().setRGB(...lin(x.color)) : q.color, roughness: x.roughness ?? 0.6 }));
          const m = new THREE.Mesh(geo, [face, sideMat || face]); m.castShadow = m.receiveShadow = true; inner.add(m);
        } else {
          const m = new THREE.Mesh(W.own(q.geo), W.own(new THREE.MeshStandardMaterial({ color: q.color, roughness: 0.6, side: THREE.DoubleSide }))); m.position.z = (depth + bevel) / k + 0.002 / k; m.receiveShadow = true; inner.add(m);
        }
      }
      inner.scale.set(k, -k, k); inner.position.set(-cx * k, by * k, -depth / 2);   // SVG y points down
      outer.add(inner); if (x.pos) outer.position.set(...x.pos); if (x.rot) outer.rotation.set(...x.rot);
      scene.add(outer); return outer;
    },
    /** Box mesh. size [w,h,d], pos [x,y,z] (centre). opts: round (corner radius in world units). */
    box(size, pos, material, b = {}) { const m = new THREE.Mesh(W.own(b.round ? new RoundedBoxGeometry(size[0], size[1], size[2], 4, Math.min(b.round, Math.min(...size) / 2 - 1e-4)) : new THREE.BoxGeometry(size[0], size[1], size[2])), material || W.mat()); m.position.set(pos[0], pos[1], pos[2]); m.castShadow = m.receiveShadow = true; scene.add(m); return m; },
    /**
     * Flat sheet that carries 2D content painted with Canvas 2D (a note, a sign, a page, a screen).
     * opts: w, h (world units), px: [W, H] (the canvas coordinate space your paint function uses), paint(c, W, H),
     *       glow (0 = paper lit by the scene, >0 = self-lit screen), color (paper tint), pos, rot, shadow
     * Returns the Mesh; mesh.repaint(fn) redraws; mesh.glow = x changes self-illumination.
     */
    paper(p = {}) {
      const w = p.w ?? 1, h = p.h ?? 1, px = p.px || [512, Math.round(512 * h / w)], res = Math.min(2048 / px[0], p.res ?? 2);
      const cv = document.createElement('canvas'); cv.width = Math.round(px[0] * res); cv.height = Math.round(px[1] * res);
      const tex = W.own(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const mt = W.own(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide, color: new THREE.Color().setRGB(...lin(p.color || '#ffffff')), transparent: !!p.transparent }));
      mt.emissiveMap = tex; mt.emissive.setRGB(1, 1, 1); mt.emissiveIntensity = p.glow ?? 0;
      const mesh = new THREE.Mesh(W.own(new THREE.PlaneGeometry(w, h)), mt); mesh.castShadow = p.shadow ?? true; mesh.receiveShadow = true;
      mesh.repaint = (fn) => { const c = cv.getContext('2d'); c.setTransform(res, 0, 0, res, 0, 0); c.clearRect(0, 0, px[0], px[1]); diag.box = { w: px[0], h: px[1] }; try { (fn || p.paint)(c, px[0], px[1]); } catch (e) { console.error('paper paint failed:', e); } diag.box = null; tex.needsUpdate = true; return mesh; };
      Object.defineProperty(mesh, 'glow', { get: () => mt.emissiveIntensity, set: (v) => { mt.emissiveIntensity = v; } });
      if (p.paint) mesh.repaint();
      if (p.pos) mesh.position.set(...p.pos); if (p.rot) mesh.rotation.set(...p.rot);
      scene.add(mesh); return mesh;
    },
    /**
     * A sheet showing a texture (ctx.prev = the previous scene's last frame). Self-lit so it reads like a screen/photo.
     * opts: w, h, pos, rot, glow=1, exact (true = same colours as the flat page; use it for any plate that fills the frame at a cut). Use with W.enterFrom(plate) for a match cut.
     */
    plate(tex, p = {}) {
      const w = p.w ?? 1.6, h = p.h ?? 0.9;
      const mt = W.own(new THREE.MeshBasicMaterial({ map: tex.texture || tex, side: THREE.DoubleSide, toneMapped: false }));
      // the frame is display-space; decode to linear so the world's tone mapping brings it back close to the original
      // exact: undo the world's tone mapping per pixel, so the plate shows its picture with the very same colours a flat page has
      // (needed when the plate is a page the camera zooms into or pulls out of); otherwise a rough decode scaled by glow.
      const body = p.exact
        ? ' vec3 pY = clamp(diffuseColor.rgb, 0., .999); pY = mix(pY / 12.92, pow((pY + .055) / 1.055, vec3(2.4)), step(.04045, pY)); vec3 pA = 2.43 * pY - 2.51, pB = .59 * pY - .03, pC = .14 * pY; diffuseColor.rgb = (-pB - sqrt(max(pB * pB - 4. * pA * pC, 0.))) / (2. * pA) / max(uExpo, 1e-3) * uPlate;'
        : ' diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2)) * uPlate;';
      mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + body).replace('void main() {', 'uniform float uPlate; uniform float uExpo;\nvoid main() {'); sh.uniforms.uPlate = mt.userData.u; sh.uniforms.uExpo = expoU; };
      mt.userData.u = { value: p.exact ? 1 : (p.glow ?? 1) }; if (p.exact) mt.fog = false;
      const mesh = new THREE.Mesh(W.own(new THREE.PlaneGeometry(w, h)), mt);
      Object.defineProperty(mesh, 'glow', { get: () => mt.userData.u.value, set: (v) => { mt.userData.u.value = v; } });
      if (p.pos) mesh.position.set(...p.pos); if (p.rot) mesh.rotation.set(...p.rot);
      scene.add(mesh); return mesh;
    },
    /**
     * Many copies of one shape. geometry: THREE geometry (or [w,h,d] for a box). Returns an InstancedMesh with
     * .put(i, { pos, rot, scale, color }) and .commit() (call once after a batch of put()).
     */
    instances(geometry, material, count) {
      const g = Array.isArray(geometry) ? W.own(new THREE.BoxGeometry(...geometry)) : geometry;
      const im = new THREE.InstancedMesh(g, material || W.mat(), count); im.castShadow = im.receiveShadow = true; im.frustumCulled = false;
      const d = new THREE.Object3D(), col = new THREE.Color();
      im.put = (i, t = {}) => { d.position.set(...(t.pos || [0, 0, 0])); d.rotation.set(...(t.rot || [0, 0, 0])); const sc = t.scale ?? 1; Array.isArray(sc) ? d.scale.set(...sc) : d.scale.setScalar(sc); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (t.color) im.setColorAt(i, col.setRGB(...lin(t.color))); return im; };
      im.commit = () => { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; return im; };
      scene.add(im); return im;
    },

    // ---- camera
    /**
     * Camera keyframes on the story timeline: [{ beat, at, pos: [x,y,z], look: [x,y,z], fov, ease }].
     * Give at least one key per beat; a move plays between consecutive keys.
     */
    shots(list) {
      const fov0 = camera.fov;
      track = { pos: keys(list.map((k) => ({ beat: k.beat, at: k.at, v: k.pos, ease: k.ease }))), look: keys(list.map((k) => ({ beat: k.beat, at: k.at, v: k.look || [0, 0, 0], ease: k.ease }))), fov: keys(list.map((k) => ({ beat: k.beat, at: k.at, v: k.fov ?? fov0, ease: k.ease }))) };
      return W;
    },
    /**
     * Match cut: start with `mesh` (a plate/paper) filling the frame, then move to the shots() camera as the scene
     * enters (s.enter 0 -> 1). Set the scene's enterWith: 'match'.
     */
    enterFrom(mesh) { enterPose = mesh; return W; },
    /**
     * Exit move: while the NEXT scene's transition runs (s.exit 0 -> 1) the camera travels from wherever it is to the
     * pose where `mesh` (a plate/paper showing the next page) fills the frame. One key press = travel + zoom + next page.
     * opts.via: [{ pos, look }, ...] waypoints, so the camera visibly moves across the world before it closes in.
     * Give the next scene a transition that shows this scene until the very end (see film.md).
     */
    exitTo(mesh, x = {}) { exitPose = { mesh, via: x.via || [] }; return W; },
    /**
     * Camera pose from which a flat mesh fills the frame: { pos, look }. fit 'cover' (default) leaves no gap on any
     * window shape; 'contain' shows the whole mesh at the same scale as the 1920x1080 stage (use it when the mesh shows the next page).
     */
    fill(mesh, fit = 'cover') {
      mesh.updateMatrixWorld(true);
      const c = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld), n = new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
      const g = mesh.geometry.parameters, sc = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld), hw = g.width * sc.x / 2, hh = g.height * sc.y / 2;
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), d = (fit === 'contain' ? Math.max : Math.min)(hh / tan, hw / (tan * gfx.aspect));
      return { pos: c.clone().addScaledVector(n, d).toArray(), look: c.toArray() };
    },
    update(s) {
      let p = [camera.position.x, camera.position.y, camera.position.z], l = look.toArray(), fov = camera.fov;
      if (track) { p = track.pos(s); l = track.look(s); fov = track.fov(s); }
      if (enterPose && s.enter < 1) { const f = W.fill(enterPose), e = E.io3(s.enter); p = mixV(f.pos, p, e); l = mixV(f.look, l, e); }
      let ex = 0;
      if (exitPose && s.exit > 0) {
        ex = clamp(s.exit * 8); const e = E.io2(clamp(s.exit)), f = W.fill(exitPose.mesh, 'contain'), V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
        if (exitPose.via.length) {
          const cp = new THREE.CatmullRomCurve3([V(p), ...exitPose.via.map((q) => V(q.pos)), V(f.pos)], false, 'centripetal'), cl = new THREE.CatmullRomCurve3([V(l), ...exitPose.via.map((q) => V(q.look)), V(f.look)], false, 'centripetal');
          p = cp.getPoint(e).toArray(); l = cl.getPoint(e).toArray();
        } else {
          // straight line, but spaced so the target grows by the same ratio every frame (distance shrinks geometrically):
          // moving at an even pace in world units makes the picture crawl at first and lurch at the end
          const C = V(f.look), r0 = V(p).distanceTo(C), r1 = V(f.pos).distanceTo(C), u = r0 > r1 * 1.01 ? (r0 - r0 * Math.pow(r1 / r0, e)) / (r0 - r1) : e;
          p = mixV(p, f.pos, u); l = mixV(l, f.look, u);
        }
      }
      const t = s.t, dr = W.drift * (enterPose && s.enter < 1 ? E.io3(s.enter) : 1) * (1 - ex);
      camera.position.set(p[0] + Math.sin(t * 0.31) * dr, p[1] + Math.sin(t * 0.43 + 1.3) * dr * 0.7, p[2] + Math.cos(t * 0.27) * dr);
      look.set(l[0], l[1], l[2]); camera.fov = fov; camera.aspect = gfx.aspect; camera.updateProjectionMatrix(); camera.lookAt(look);
    },
    render(out, s) {
      W.update(s);
      camera.updateMatrixWorld(true); const u = skyPass.u;
      tmpM.extractRotation(camera.matrixWorld); u.uRot.value.setFromMatrix4(tmpM); u.uTan.value = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); u.uAsp2.value = gfx.aspect; u.uTime.value = s.t;
      u.uTop.value.set(...sky.top); u.uHor.value.set(...sky.hor); u.uGnd.value.set(...sky.gnd); u.uSun.value.set(...sky.sun); u.uCloudCol.value.set(...sky.cloudCol);
      u.uSunDir.value.set(...sky.sunDir).normalize(); u.uSunI.value = sky.sunI; u.uGlow.value = sky.glow; u.uStars.value = sky.stars; u.uClouds.value = sky.clouds; u.uExp.value = sky.exp;
      if (scene.fog) scene.fog.color.setRGB(...(W._fogColor || sky.hor));
      skyPass.render(target); expoU.value = W.exposure;
      if (r.shadowMap.type !== shadowType) { r.shadowMap.type = shadowType; scene.traverse((ob) => { if (ob.material) (Array.isArray(ob.material) ? ob.material : [ob.material]).forEach((mm) => { mm.needsUpdate = true; }); }); }
      r.setRenderTarget(target); r.clearDepth(); r.render(scene, camera);
      r.setRenderTarget(null);
      if (lens && (W.ao > 0 || W.dof > 0)) {
        const lu = lens.u; lu.tA.value = target.texture; lu.tD.value = target.depthTexture; lu.uExp.value = W.exposure; lu.uNear.value = camera.near; lu.uFar.value = camera.far;
        lu.uTan.value = u.uTan.value; lu.uAsp2.value = gfx.aspect; lu.uFocus.value = W.focus ?? camera.position.distanceTo(look); lu.uAper.value = W.dof; lu.uAO.value = W.ao; lu.uAORad.value = W.aoRadius; lens.render(out);
      } else { tone.u.tA.value = target.texture; tone.u.uExp.value = W.exposure; tone.render(out); }
      r.shadowMap.needsUpdate = true;
    },
    dispose() { for (const d of disposables) d.dispose && d.dispose(); },
  };
  return W;
}

// ------------------------------------------------------------------ captions
/**
 * One line of on-screen narration per beat, like subtitles. lines[i] belongs to beat i: a string, { t, sub, at, hold },
 * or null for no caption on that beat. Each caption appears `at` seconds into its beat and leaves when the next beat starts.
 * opts: pos ('tl' | 'bl' | 'center' | 'bc'), size=76, subSize=30, color, maxWidth, font, shadow=true
 */
export function captions(L, lines, o = {}) {
  const pos = o.pos || 'tl', size = o.size ?? 76, mw = o.maxWidth ?? (pos === 'center' || pos === 'bc' ? 1500 : 1400);
  const x = pos === 'center' || pos === 'bc' ? 960 : 120, align = pos === 'center' || pos === 'bc' ? 'center' : 'left';
  if (o.scrim !== false && pos !== 'center') {
    // soft dark band behind the captions so they stay readable over a bright or busy world
    const bottom = pos === 'bl' || pos === 'bc', k = typeof o.scrim === 'number' ? o.scrim : 0.55;
    L.sprite(1920, 460, (c, w, h) => { const g = c.createLinearGradient(0, bottom ? h : 0, 0, bottom ? 0 : h); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(0.55, `rgba(0,0,0,${k * 0.45})`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, { x: 0, y: bottom ? 620 : 0, in: false, z: 880, raster: 0.25 });
  }
  const out = [];
  lines.forEach((raw, i) => {
    if (raw == null) { out.push(null); return; }
    const it = typeof raw === 'string' ? { t: raw } : raw, p = it.pos || pos, at = it.at ?? o.at ?? 0.6;
    const y = p === 'tl' ? 110 : p === 'bl' || p === 'bc' ? 0 : 540, bottom = p === 'bl' || p === 'bc';
    const outSpec = i < lines.length - 1 && it.keep !== true ? { beat: i + 1, at: 0, dur: 0.45 } : undefined;
    const mk = (txt, sz, yy, extra, style) => L.text(txt, { x: it.x ?? x, y: yy, size: sz, font: o.font || 'black', color: it.color || o.color || theme.ink, align, valign: p === 'center' ? 'middle' : 'top', maxWidth: mw, leading: 1.22, tracking: -0.01, in: { beat: i, at: at + extra, dur: 1.0, style, by: 'glyph', stagger: 0.5 }, out: outSpec, z: 900 });
    let main, sub;
    if (bottom) {
      const subH = it.sub ? (o.subSize ?? 30) * 1.5 : 0, probe = L.text(it.t, { x: 0, y: -4000, size: it.size ?? size, font: o.font || 'black', maxWidth: mw, leading: 1.22, in: false, alpha: 0 });
      const top = 970 - probe.height - subH; L.remove(probe);
      main = mk(it.t, it.size ?? size, it.y ?? top, 0, 'rise'); if (it.sub) sub = L.text(it.sub, { x: it.x ?? x, y: (it.y ?? top) + main.height + 8, size: o.subSize ?? 30, font: 'medium', color: o.subColor || theme.dim, align, maxWidth: mw, in: { beat: i, at: at + 0.5, dur: 0.8, style: 'fade' }, out: outSpec, z: 900 });
    } else {
      main = mk(it.t, it.size ?? size, it.y ?? y, 0, 'rise');
      if (it.sub) sub = L.text(it.sub, { x: it.x ?? x, y: (it.y ?? y) + (p === 'center' ? main.height / 2 + 16 : main.height + 10), size: o.subSize ?? 30, font: 'medium', color: o.subColor || theme.dim, align, maxWidth: mw, in: { beat: i, at: at + 0.5, dur: 0.8, style: 'fade' }, out: outSpec, z: 900 });
    }
    out.push({ main, sub });
  });
  return out;
}
