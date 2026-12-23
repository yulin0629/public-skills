// Brand kit for one deck. Everything visual lives here, derived from DESIGN.md — the engine itself has no look you should rely on.
// Copy this file into a new deck and change BRAND (colours, frame geometry, chapters, logo); the helpers below adapt.
Deck.meta({ title: 'Harbor Dev Day｜範例：品牌外框 + 章節 + 平移轉場' });

const CJK = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
Deck.font('sans', { family: `system-ui,${CJK}`, weight: 400 });
Deck.font('medium', { family: `system-ui,${CJK}`, weight: 500 });
Deck.font('bold', { family: `system-ui,${CJK}`, weight: 700 });
Deck.font('mono', { family: `ui-monospace,"SF Mono",Menlo,Consolas,${CJK}`, weight: 400 });
Deck.font('monoBold', { family: `ui-monospace,"SF Mono",Menlo,Consolas,${CJK}`, weight: 700 });

const G = { ink: '#1f2430', paper: '#f4f1ea', gray: '#667085', line: '#c9c5bb', blue: '#2f6fed', orange: '#f2a63b', pBlue: '#cfe1ff', pOrange: '#ffe4bd', good: '#2e9d62', bad: '#d9473f' };
Deck.theme({ bg: G.paper, ink: G.ink, dim: G.gray, accent: G.blue, accent2: G.orange, good: G.good, bad: G.bad, warn: G.orange, code: G.blue, post: { bloom: 0, vignette: 0, grain: 0 } });

const BRAND = {
  // the fixed frame, in 1920x1080 units: card box, corner radius, and the notch (bottom-right) that holds the logo
  CARD: { x0: 75, y0: 78, x1: 1845, y1: 1002, nx: 1300, ny: 896, r: 52 },
  // chapters: background colour, number, title. 0 = opening / closing.
  CH: { 0: { bg: G.paper }, 1: { bg: G.pBlue, no: '01', title: '第一章的名稱' } },
};

// ---- transitions generated from the frame geometry, so the frame, notch and logo stay perfectly still --------------
const K = BRAND.CARD, ux = (x) => (x / 1920).toFixed(4), uy = (y) => (1 - y / 1080).toFixed(4);   // uv origin is bottom-left
const corners = [[K.x0, K.y0], [K.x1, K.y0], [K.x0, K.y1], [K.x1, K.ny], [K.nx, K.ny], [K.nx, K.y1]];
const CZ = corners.map(([x, y]) => `q=min(q,abs(u-vec2(${ux(x)},${uy(y)})));`).join('');
const RX = ((K.r + 8) / 1920).toFixed(4), RY = ((K.r + 8) / 1080).toFixed(4), IN = 5;                // inner edge sits 5 units inside the outline
const W = ((K.x1 - K.x0 - 2 * IN) / 1920).toFixed(4);
Deck.transition('pan', { dur: 1.1, glsl:
  `bool cz(vec2 u){ vec2 q=vec2(9.); ${CZ} return q.x<${RX}&&q.y<${RY}; }` +
  `bool nz(vec2 u){ return u.x>${ux(K.nx - 8)}&&u.y<${uy(K.ny - 5)}; }` +
  `vec4 tr(vec2 uv,float p){ float e=1.-pow(1.-clamp(p,0.,1.),4.);` +
  ` bool inner=uv.x>${ux(K.x0 + IN)}&&uv.x<${ux(K.x1 - IN)}&&uv.y>${uy(K.y1 - IN)}&&uv.y<${uy(K.y0 + IN)}&&!nz(uv);` +
  ` if(!inner||cz(uv)) return mix(A(uv),B(uv),ss(p*2.));` +                                         // frame, notch, logo: never move
  ` float xa=uv.x+e*${W}; if(xa<${ux(K.x1 - IN)}){ vec2 a=vec2(xa,uv.y); return (cz(a)||nz(a))?vec4(1.):A(a); }` +
  ` vec2 b=vec2(xa-${W},uv.y); return (cz(b)||nz(b))?vec4(1.):B(b); }` });
// chapter change: an ink line sweeps across, the next chapter's colour arrives behind it
Deck.transition('chapter', { dur: 1.3, glsl: 'vec4 tr(vec2 uv,float p){ float x=ss(p)*1.06-.03; if(abs(uv.x-x)<.004) return vec4(.122,.141,.188,1.); return uv.x<x?B(uv):A(uv); }' });

// ---- every image asset decoded up front: sprites that draw them never flash a placeholder ---------------------------
const IMG = {};
for (const [n, uri] of Object.entries(window.__ASSETS || {})) { if (/^data:image\//.test(uri)) { const im = new Image(); im.src = uri; IMG[n] = im; } }

Deck.my = {
  G, IMG, BRAND,
  /** Start a page of chapter `ch`: chapter background, one layer, the fixed card + logo, and the chapter tag. Returns the layer. */
  page(ctx, ch, o = {}) {
    ctx.bg('solid', { colors: [BRAND.CH[ch].bg] });
    const L = ctx.layer(); Deck.my.card(L);
    if (BRAND.CH[ch].no && o.tag !== false) L.text(BRAND.CH[ch].no + '  ' + BRAND.CH[ch].title, { x: 150, y: 118, size: 28, font: 'mono', color: G.gray, markup: false });
    return L;
  },
  /** The fixed frame. No `in` animation on purpose: it must exist from the first frame of every page so transitions never break it. */
  card(L) {
    const pts = Deck.path.poly([[K.x0, K.y0], [K.x1, K.y0], [K.x1, K.ny], [K.nx, K.ny], [K.nx, K.y1], [K.x0, K.y1]], K.r, true);
    L.sprite(1920, 1080, (c) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = '#ffffff'; c.fill(); }, { x: 0, y: 0, z: -6 });
    L.path(pts, { width: 4, color: G.ink, z: -5 });
    Deck.my.logo(L);
  },
  /** Logo in the notch. Here it is drawn in code so the example has no brand files; a real deck draws its logo asset with art(). */
  logo(L) {
    L.sprite(480, 64, (c, w, h) => {
      c.fillStyle = G.blue; c.beginPath(); c.arc(32, h / 2, 22, 0, 7); c.fill(); c.fillStyle = G.orange; c.beginPath(); c.arc(64, h / 2, 22, 0, 7); c.fill();
      c.fillStyle = G.ink; c.font = `700 34px system-ui,${CJK}`; c.textBaseline = 'middle'; c.fillText('Harbor Dev Day', 104, h / 2 + 2);
    }, { x: K.nx + 44, y: K.ny + 22, z: -4 });
  },
  /** A preloaded image asset as a sprite (logos, stickers, icons). Keep the asset's own aspect ratio in w/h. */
  art(L, name, w, h, o = {}) {
    const im = IMG[name]; if (!im) console.error('art: asset not found: ' + name);
    const sp = L.sprite(w, h, (c, sw, sh) => { if (im && im.complete && im.naturalWidth) c.drawImage(im, 0, 0, sw, sh); }, o);
    if (im && !im.complete) im.addEventListener('load', () => sp.raster());
    return sp;
  },
  /** Photo / screenshot / QR code in a rounded outlined box. o: x, y, w, h, r, fit 'cover'|'contain', stroke, bg, pos, in, out. */
  pic(L, name, o = {}) {
    const im = IMG[name], r = o.r ?? 24, sw = o.stroke === false ? 0 : 4; if (!im) console.error('pic: asset not found: ' + name);
    const sp = L.sprite(o.w, o.h, (c, w, h) => {
      c.save(); c.beginPath(); c.roundRect(sw / 2, sw / 2, w - sw, h - sw, r); c.clip(); c.fillStyle = o.bg || '#ffffff'; c.fillRect(0, 0, w, h);
      if (im && im.complete && im.naturalWidth) { const s = (o.fit || 'cover') === 'cover' ? Math.max(w / im.naturalWidth, h / im.naturalHeight) : Math.min(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s, pos = o.pos || [0.5, 0.5]; c.drawImage(im, (w - dw) * pos[0], (h - dh) * pos[1], dw, dh); }
      c.restore(); if (sw) { c.lineWidth = sw; c.strokeStyle = G.ink; c.beginPath(); c.roundRect(sw / 2, sw / 2, w - sw, h - sw, r); c.stroke(); }
    }, o);
    if (im && !im.complete) im.addEventListener('load', () => sp.raster());
    return sp;
  },
  /** Muted looping video in a sprite; shows `poster` (an image asset) until frames arrive and in headless screenshots.
   *  Returns { sp, play(), pause(), tick() }: call play() on the beat that shows it and tick() every frame from update(). */
  video(L, name, poster, o = {}) {
    const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = (window.__ASSETS || {})[name] || name;
    const pim = IMG[poster], r = o.r ?? 20;
    const sp = L.sprite(o.w, o.h, (c, w, h) => {
      c.save(); c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r); c.clip();
      const src = v.readyState >= 2 ? v : (pim && pim.complete && pim.naturalWidth ? pim : null);
      if (src) { const iw = src.videoWidth || src.naturalWidth, ih = src.videoHeight || src.naturalHeight, s = Math.max(w / iw, h / ih); c.drawImage(src, (w - iw * s) / 2, (h - ih * s) / 2, iw * s, ih * s); } else { c.fillStyle = G.ink; c.fillRect(0, 0, w, h); }
      c.restore(); c.lineWidth = 4; c.strokeStyle = G.ink; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, r); c.stroke();
    }, { raster: 0.75, ...o });
    let on = false;
    return { sp, el: v, play() { if (!on) { on = true; v.play().catch(() => {}); } }, pause() { if (on) { on = false; v.pause(); } }, tick() { if (on && v.readyState >= 2) sp.raster(); } };
  },
  /** Black pill label. o: x, y, w, h, size, fill, color, in. (No `out`: draw a rect + text yourself when it has to leave.) */
  pill(L, label, o = {}) {
    const h = o.h || 56, i = o.in;
    L.rect({ x: o.x, y: o.y, w: o.w, h, radius: h / 2, fill: o.fill || G.ink, in: i ? { ...i, style: 'pop', dur: 0.45 } : undefined });
    L.text(label, { x: o.x + o.w / 2, y: o.y + h / 2, size: o.size || 30, font: 'bold', color: o.color || '#ffffff', align: 'center', valign: 'middle', markup: false, in: i ? { ...i, at: (i.at || 0) + 0.15, dur: 0.4, style: 'fade' } : undefined });
  },
  /** One caption per beat: plain sentence, leaves when the next beat starts. Pass last = true for the final beat. */
  caption(L, text, beat, at, last) {
    return L.text(text, { x: 150, y: 770, size: 60, font: 'bold', color: G.ink, in: { beat, at, dur: 0.9 }, out: last ? undefined : { beat: beat + 1, at: 0, dur: 0.4 } });
  },
  /** Register the opener scene of chapter `ch`: the audience must see that the topic changed. */
  chapterScene(ch, o = {}) {
    const c = BRAND.CH[ch];
    Deck.scene({
      id: 'ch' + c.no, title: c.no + ' ' + c.title, enterWith: 'chapter', beats: [{ dur: 4 }], notes: [o.note || ''],
      create(ctx) {
        const L = Deck.my.page(ctx, ch, { tag: false });
        L.text(c.no, { x: 150, y: 170, size: 330, font: 'bold', color: G.ink, markup: false, in: { beat: 0, at: 0.5, dur: 0.6, style: 'type' } });
        L.path(Deck.path.line(160, 600, 1100, 600), { width: 5, color: G.ink, in: { beat: 0, at: 1.0, dur: 0.8 } });
        L.text(c.title, { x: 150, y: 640, size: 104, font: 'bold', color: G.ink, markup: false, in: { beat: 0, at: 1.3, dur: 0.9 } });
        if (o.sub) L.text(o.sub, { x: 156, y: 790, size: 36, font: 'mono', color: G.gray, markup: false, in: { beat: 0, at: 2.0, dur: 1.0, style: 'type' } });
        return {};
      },
    });
  },
};
