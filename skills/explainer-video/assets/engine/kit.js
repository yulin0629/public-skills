// kit.js：畫圖和時間的元件庫。座標就是影片的像素。用法見 references/scenes.md。
// 每個元件都只看傳進來的時間 t：draw(t) 每次都要把會動的屬性全部設一遍，因為算圖時 t 不保證照順序來。
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const C = {
    bg: '#F5F3EE',
    ink: '#15201B',
    mute: '#66726C',
    line: '#D8D5CA',
    card: '#FFFFFF',
    acc: '#0B7A55',
    accM: '#12B777',
    accL: '#DDF1E7',
    bad: '#C8402F',
    badL: '#F9E1DC',
    warn: '#B8770B',
    warnL: '#FBEBCB',
    alt: '#3B4A5A',
    altL: '#E3E8ED',
    info: '#2C6DB0',
    infoL: '#DCE9F7',
  };
  Object.assign(C, (window.TL || {}).theme || {}); // video.json 的 theme 可以換色
  // 畫面大小，和場景可以放東西的上下界（避開標題列、來源註記、字幕帶）
  const [W, H] = (window.TL || {}).size || [1920, 1080], TOP = H >= W ? 220 : 165, BOTTOM = H - (H >= W ? 270 : 180);
  const BAND = (window.TL || {}).captions === 'band' ? (H >= W ? 200 : 112) : 0; // 字幕條佔掉的高度
  const F = {
    sans: '"NEV Sans","Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif',
    mono: '"JetBrains Mono",Menlo,Consolas,"DejaVu Sans Mono","NEV Sans",monospace',
  };
  const cl = (v, a, b) => Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v));
  const lerp = (a, b, p) => a + (b - a) * p;
  const E = {
    lin: (x) => cl(x),
    io: (x) => {
      x = cl(x);
      return x * x * (3 - 2 * x);
    },
    out: (x) => 1 - Math.pow(1 - cl(x), 3),
    in: (x) => Math.pow(cl(x), 3),
    back: (x) => {
      x = cl(x);
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    },
    expo: (x) => {
      x = cl(x);
      return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    },
  };
  const seg = (t, a, b) => cl((t - a) / ((b - a) || 1e-6));
  const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, p) => {
    const A = hex(a), B = hex(b);
    return '#' + A.map((v, i) => Math.round(lerp(v, B[i], cl(p))).toString(16).padStart(2, '0')).join('');
  };
  // 底色上看不見的字，換成黑或白。深色主題改了 ink 之後，白底標籤上的字才不會消失
  const lum = (c) => hex(c).reduce((s, v, i) => s + [0.2126, 0.7152, 0.0722][i] * (v / 255) ** 2.2, 0);
  const legible = (fg, ground) => {
    const bg = ground.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
    if (![fg, bg].every((c) => /^#[0-9a-f]{6}$/i.test(c))) return fg;
    const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    return (a + 0.05) / (b + 0.05) >= 2.5 ? fg : lum(bg) > 0.3 ? '#15201B' : '#FFFFFF';
  };
  const set = (e, a) => {
    for (const k in a) if (a[k] !== undefined && a[k] !== null) e.setAttribute(k, a[k]);
    return e;
  };
  const el = (p, tag, a, txt) => {
    const e = document.createElementNS(NS, tag);
    if (a) set(e, a);
    if (txt !== undefined) e.textContent = txt;
    if (p) p.appendChild(e);
    return e;
  };
  const g = (p, a) => el(p, 'g', a);
  const cv = document.createElement('canvas').getContext('2d');
  const tw = (s, size, weight, mono) => {
    cv.font = (weight || 700) + ' ' + size + 'px ' + (mono ? F.mono : F.sans);
    return cv.measureText(String(s)).width;
  };
  const wrap = (s, size, maxW, weight) => {
    const out = [];
    for (const para of String(s).split('\n')) {
      let cur = '';
      const toks = para.match(/[A-Za-z0-9#._%+\-\/:]+|\s+|[^\sA-Za-z0-9]/g) || [];
      for (const tk of toks) {
        if (cur && !/^[，。、：；！？）」』]$/.test(tk) && tw(cur + tk, size, weight) > maxW) {
          out.push(cur.trim());
          cur = tk.trim() ? tk : '';
        } else cur += tk;
      }
      out.push(cur.trim());
    }
    return out;
  };
  const text = (p, x, y, str, o) => {
    o = o || {};
    const size = o.size || 30,
      t = el(p, 'text', {
        x,
        y,
        'font-size': size,
        'font-weight': o.weight || 700,
        fill: o.fill || C.ink,
        'text-anchor': o.anchor || 'start',
        'font-family': o.mono ? F.mono : F.sans,
        'dominant-baseline': 'central',
        'letter-spacing': o.ls,
      });
    const lines = String(str).split('\n'), lh = (o.lh || 1.4) * size;
    if (lines.length === 1) t.textContent = str;
    else lines.forEach((ln, i) => el(t, 'tspan', { x, dy: i ? lh : -(lines.length - 1) * lh / 2 }, ln));
    t._o = [x, y];
    return t;
  };
  // ---- 時間
  const fade = (t, tin, tout, din, dout) => {
    din = din === undefined ? 0.4 : din;
    dout = dout === undefined ? 0.3 : dout;
    const a = E.io(seg(t, tin, tin + din));
    return tout === undefined || tout === null ? a : Math.min(a, 1 - E.io(seg(t, tout, tout + dout)));
  };
  // op、put、show 可以直接收元件（node、tag、mark…回傳的物件），也可以收 SVG 元素
  const op = (e, o) => {
    e = e.g || e;
    o = cl(o);
    e.setAttribute('opacity', o.toFixed(3));
    e.style.display = o <= 0.001 ? 'none' : '';
    return e;
  };
  const put = (e, x, y, s, rot) => {
    e = e.g || e;
    e.setAttribute(
      'transform',
      'translate(' + x.toFixed(2) + ',' + y.toFixed(2) + ')' +
        (rot ? ' rotate(' + rot.toFixed(2) + ')' : '') +
        (s !== undefined && s !== 1 ? ' scale(' + s.toFixed(4) + ')' : ''),
    );
    return e;
  };
  // show(元素, t, 進場, 退場或 null, o)：一個物件從進場到退場。o.kind：up | down | fromLeft | fromRight | pop | zoom | drop | fade。
  // o.keep：退場時淡到這個不透明度留著，不消失。
  const show = (e, t, tin, tout, o) => {
    e = e.g || e;
    o = o || {};
    if (window.__showRec) window.__showRec(tin, o.kind); /* 自動進場音效靠這裡收集 */
    const din = o.din || 0.5,
      dout = o.dout || 0.35,
      a = seg(t, tin, tin + din),
      hasOut = tout !== undefined && tout !== null,
      d = hasOut ? seg(t, tout, tout + dout) : 0,
      keep = o.keep === undefined ? 0 : o.keep;
    let alpha = E.io(Math.min(1, a * 1.6)) * (1 - (1 - keep) * E.io(d));
    if (o.max !== undefined) alpha *= o.max;
    const kind = o.kind || 'up',
      dist = o.dist === undefined ? 30 : o.dist,
      pe = 1 - (kind === 'pop' ? E.back(a) : E.out(a));
    let dx = 0, dy = 0, s = 1;
    if (kind === 'up') dy = dist * pe;
    else if (kind === 'down') dy = -dist * pe;
    else if (kind === 'drop') dy = -dist * 4 * pe;
    else if (kind === 'fromLeft') dx = -dist * pe;
    else if (kind === 'fromRight') dx = dist * pe;
    else if (kind === 'pop') s = 1 - 0.45 * pe;
    else if (kind === 'zoom') s = 1 + 0.25 * pe;
    if (!keep && hasOut) {
      const q = E.in(d);
      dy -= 22 * q;
      s *= 1 - 0.05 * q;
    }
    if (o.scale) s *= o.scale;
    const c = o.at || e._o || [0, 0];
    e.setAttribute(
      'transform',
      'translate(' + (c[0] + dx).toFixed(2) + ',' + (c[1] + dy).toFixed(2) + ') scale(' + s.toFixed(4) +
        ') translate(' + (-c[0]) + ',' + (-c[1]) + ')',
    );
    return +op(e, alpha).getAttribute('opacity');
  };
  // look(群組, t, [[秒, 中心x, 中心y, 倍率], …])：鏡頭。到了那一秒就移過去，把 (x, y) 放到畫面正中央
  const look = (e, t, keys, { dur = 1 } = {}) => {
    let [, x, y, z] = keys[0];
    for (const [a, X, Y, Z] of keys.slice(1)) {
      const p = E.io(seg(t, a, a + dur));
      x = lerp(x, X, p), y = lerp(y, Y, p), z = lerp(z, Z, p);
    }
    (e.g || e).setAttribute('transform', 'translate(' + W / 2 + ',' + (H - BAND) / 2 + ') scale(' + z.toFixed(4) + ') translate(' + (-x).toFixed(2) + ',' + (-y).toFixed(2) + ')');
  };
  // ---- 元件
  // 種類寫錯時說出有哪些可以用
  const kindOf = (table, kind, who) => {
    if (table[kind]) return table[kind];
    throw new Error(who + ' 沒有 kind「' + kind + '」，可以用：' + Object.keys(table).join('、'));
  };
  const NK = {
    plain: [C.card, C.ink],
    main: [C.accL, C.acc],
    ext: [C.altL, C.alt],
    ghost: ['none', C.mute],
    bad: [C.badL, C.bad],
    warn: [C.warnL, C.warn],
    hot: [C.acc, C.acc],
  };
  const node = (p, o) => {
    const w = o.w || 270, h = o.h || 104, x = o.x, y = o.y, k = kindOf(NK, o.kind || 'plain', 'K.node'), G = g(p);
    G._o = [x, y];
    el(G, 'rect', {
      x: x - w / 2,
      y: y - h / 2 + 7,
      width: w,
      height: h,
      rx: 16,
      fill: C.ink,
      opacity: o.kind === 'ghost' ? 0 : 0.08,
    });
    const r = el(G, 'rect', {
      x: x - w / 2,
      y: y - h / 2,
      width: w,
      height: h,
      rx: 16,
      fill: k[0],
      stroke: k[1],
      'stroke-width': o.sw || 3.5,
      'stroke-dasharray': o.kind === 'ghost' ? '10 8' : undefined,
    });
    const lb = text(G, x, o.sub ? y - 16 : y, o.label, {
      size: o.size || 32,
      weight: 800,
      anchor: 'middle',
      fill: o.kind === 'ghost' ? C.mute : C.ink,
    });
    const sb = o.sub
      ? text(G, x, y + 25, o.sub, { size: o.subSize || 22, weight: 500, anchor: 'middle', fill: C.mute })
      : null;
    return {
      g: G,
      rect: r,
      label: lb,
      sub: sb,
      x,
      y,
      w,
      h,
      kind: o.kind || 'plain',
      L: [x - w / 2, y],
      R: [x + w / 2, y],
      T: [x, y - h / 2],
      B: [x, y + h / 2],
    };
  };
  // paint(node, kind, p)：把節點的顏色從原本的 kind 漸變成另一種（p 0..1）
  const paint = (n, kind, p) => {
    const a = NK[n.kind], b = kindOf(NK, kind, 'K.paint');
    n.rect.setAttribute('fill', a[0] === 'none' ? b[0] : mix(a[0], b[0], p));
    n.rect.setAttribute('stroke', mix(a[1], b[1], p));
    if (kind === 'hot') n.label.setAttribute('fill', mix(C.ink, '#ffffff', p));
    return n;
  };
  const bez = (a, b, bend) => {
    const mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      n = Math.hypot(dx, dy) || 1,
      cx = mx - dy / n * bend,
      cy = my + dx / n * bend,
      out = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]]);
    }
    return out;
  };
  const drawWire = (W, q) => {
    q = cl(q);
    const d = W.len * q;
    let arr;
    if (W.dash) {
      const a = W.dash[0], b = W.dash[1], n = Math.floor(d / (a + b)), rem = d - n * (a + b), parts = [];
      for (let i = 0; i < n; i++) parts.push(a, b);
      parts.push(Math.min(rem, a).toFixed(1), W.len + 50);
      arr = parts.join(' ');
    } else arr = d.toFixed(1) + ' ' + (W.len + 50);
    W.path.setAttribute('stroke-dasharray', arr);
    W.path.style.display = q <= 0.001 ? 'none' : '';
    if (W.head) {
      if (q < 0.03) W.head.style.display = 'none';
      else {
        W.head.style.display = '';
        const p = W.at(q);
        W.head.setAttribute(
          'transform',
          'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ') rotate(' + p.a.toFixed(1) + ')',
        );
      }
    }
    return W;
  };
  // wire(parent, [[x,y],...], {color, w, dash:[on,off], arrow:false, curve:bend})  ->  {g, path, head, len, at(q) -> {x,y,a}}
  const wire = (p, pts, o) => {
    o = o || {};
    if (o.curve) pts = bez(pts[0], pts[1], o.curve);
    const G = g(p), col = o.color || C.ink, w = o.w || 4, L = [0];
    for (let i = 1; i < pts.length; i++) {
      L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    }
    const len = L[L.length - 1];
    const path = el(G, 'path', {
      d: pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''),
      fill: 'none',
      stroke: col,
      'stroke-width': w,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    const head = o.arrow === false ? null : el(G, 'path', {
      d: 'M-15 -9 L0 0 L-15 9',
      fill: 'none',
      stroke: col,
      'stroke-width': w,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    const at = (q) => {
      const d = cl(q) * len;
      let i = 1;
      while (i < L.length - 1 && L[i] < d) i++;
      const f = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1), a = pts[i - 1], b = pts[i];
      return {
        x: a[0] + (b[0] - a[0]) * f,
        y: a[1] + (b[1] - a[1]) * f,
        a: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI,
      };
    };
    return drawWire({ g: G, path, head, len, pts, at, dash: o.dash, color: col }, 1);
  };
  const pulses = (p, W, o) => {
    o = o || {};
    const G = g(p), n = o.n || 3, ds = [];
    for (let i = 0; i < n; i++) ds.push(el(G, 'circle', { r: o.r || 7, fill: o.color || C.acc }));
    return { g: G, ds, W, n };
  };
  // runPulses(P, t, {speed（每秒幾趟，負數＝倒著走）, on（0..1）, from, to})
  const runPulses = (P, t, o) => {
    o = o || {};
    const sp = o.speed === undefined ? 0.5 : o.speed,
      on = o.on === undefined ? 1 : cl(o.on),
      a = o.from === undefined ? 0 : o.from,
      b = o.to === undefined ? 1 : o.to;
    P.g.style.display = on <= 0.001 ? 'none' : '';
    if (on <= 0.001) return;
    P.ds.forEach((d, i) => {
      const f = ((t * sp + i / P.n) % 1 + 1) % 1, q = P.W.at(a + (b - a) * f);
      d.setAttribute('cx', q.x.toFixed(1));
      d.setAttribute('cy', q.y.toFixed(1));
      d.setAttribute('opacity', (on * Math.min(1, f * 8, (1 - f) * 8)).toFixed(3));
    });
  };
  // chip：以自己的原點為中心的小標籤，用 put() 移動、op() 控制顯示
  const chip = (p, o) => {
    const size = o.size || 24,
      w = o.w || tw(o.text, size, 700, o.mono) + size * 1.2,
      h = o.h || size * 1.8,
      G = g(p);
    const r = el(G, 'rect', {
      x: -w / 2,
      y: -h / 2,
      width: w,
      height: h,
      rx: o.rx === undefined ? 10 : o.rx,
      fill: o.fill || '#fff',
      stroke: o.stroke || C.ink,
      'stroke-width': o.sw || 2.5,
    });
    const tx = text(G, 0, 1, o.text, {
      size,
      weight: 700,
      fill: legible(o.color || C.ink, o.fill || '#ffffff'),
      anchor: 'middle',
      mono: o.mono,
    });
    return { g: G, w, h, rect: r, text: tx };
  };
  const mark = (p, o) => {
    const r = o.r || 34, G = g(p);
    G._o = [o.x, o.y];
    const col = o.kind === 'ok' ? C.acc : o.kind === 'warn' ? C.warn : C.bad;
    const ring = el(G, 'circle', { cx: o.x, cy: o.y, r, fill: 'none', stroke: col, 'stroke-width': 4 });
    el(G, 'circle', { cx: o.x, cy: o.y, r, fill: col });
    const d = o.kind === 'ok'
      ? 'M' + (-0.45 * r) + ' ' + (0.02 * r) + ' L' + (-0.12 * r) + ' ' + (0.36 * r) + ' L' + (0.48 * r) +
        ' ' + (-0.32 * r)
      : o.kind === 'warn'
      ? 'M0 ' + (-0.46 * r) + ' L0 ' + (0.1 * r) + ' M0 ' + (0.42 * r) + ' L0 ' + (0.44 * r)
      : 'M' + (-0.36 * r) + ' ' + (-0.36 * r) + ' L' + (0.36 * r) + ' ' + (0.36 * r) + ' M' + (0.36 * r) +
        ' ' + (-0.36 * r) + ' L' + (-0.36 * r) + ' ' + (0.36 * r);
    el(G, 'path', {
      d,
      transform: 'translate(' + o.x + ',' + o.y + ')',
      fill: 'none',
      stroke: '#fff',
      'stroke-width': Math.max(4, r * 0.17),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    return { g: G, ring, x: o.x, y: o.y, r };
  };
  // stamp(mark, t, t0, tout)：在 t0 彈出，外圈擴散一次
  const stamp = (m, t, t0, tout, o) => {
    const a = show(m.g, t, t0, tout, Object.assign({ kind: 'pop', din: 0.42 }, o || {})),
      q = seg(t, t0 + 0.1, t0 + 0.95);
    m.ring.setAttribute('r', (m.r * (1 + 1.3 * E.out(q))).toFixed(1));
    m.ring.setAttribute('opacity', (0.7 * (1 - q)).toFixed(3));
    return a;
  };
  const TK = {
    src: ['#FFFFFF', C.mute, C.line],
    ok: [C.accL, C.acc, C.acc],
    no: [C.badL, C.bad, C.bad],
    warn: [C.warnL, C.warn, C.warn],
    ink: [C.ink, '#FFFFFF', C.ink],
    ext: [C.altL, C.alt, C.alt],
  };
  // ---- 質感：漸層、柔邊、有光影的形狀
  let uid = 0;
  const defs = () => {
    const st = document.querySelector('#st');
    return st.querySelector('defs.kit') || el(st, 'defs', { class: 'kit' });
  };
  // grad([顏色…], {angle, radial, cx, cy, r})：漸層，回傳可以放進 fill 或 stroke 的值。angle 0 是由左到右，90 是由上到下
  const made = {};
  const grad = (cs, o) => {
    o = o || {};
    const key = JSON.stringify([cs, o]);
    if (made[key]) return made[key];
    const id = 'kg' + ++uid, a = ((o.angle === undefined ? 90 : o.angle) * Math.PI) / 180, x = Math.cos(a) / 2, y = Math.sin(a) / 2;
    const G = o.radial
      ? el(defs(), 'radialGradient', { id, cx: o.cx === undefined ? 0.5 : o.cx, cy: o.cy === undefined ? 0.5 : o.cy, r: o.r || 0.6 })
      : el(defs(), 'linearGradient', { id, x1: 0.5 - x, y1: 0.5 - y, x2: 0.5 + x, y2: 0.5 + y });
    cs.forEach((c, i) => {
      const [col, at, op] = Array.isArray(c) ? c : [c];
      el(G, 'stop', { offset: at === undefined || at === null ? i / Math.max(1, cs.length - 1) : at, 'stop-color': col, 'stop-opacity': op });
    });
    return (made[key] = 'url(#' + id + ')');
  };
  // blur(元素, 像素)：柔邊。景深、影子、光暈用
  const blur = (e, px) => {
    const n = Math.round(px * 2) / 2, id = 'kb' + String(n).replace('.', '_');
    if (n && !document.getElementById(id)) {
      const f = el(defs(), 'filter', { id, x: '-60%', y: '-60%', width: '220%', height: '220%' });
      el(f, 'feGaussianBlur', { stdDeviation: n });
    }
    set(e.g || e, { filter: n ? 'url(#' + id + ')' : 'none' });
    return e;
  };
  // solid(父, 路徑, {fill, light, dark, from, depth, shadow})：有光影的形狀。回傳 {g, inner}，紋路畫進 inner 就不會超出輪廓
  const solid = (p, d, o) => {
    o = o || {};
    const G = g(p), base = o.fill || C.acc, hi = o.light || mix(base, '#FFF3D6', 0.55), lo = o.dark || mix(base, '#1B1030', 0.5);
    const a = ((o.from === undefined ? 225 : o.from) * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a); // 光從哪個方向來，225 是左上
    const main = el(G, 'path', { d }), b = main.getBBox(), m = Math.min(b.width, b.height), k = m * 0.1 * (o.depth === undefined ? 1 : o.depth);
    if (o.shadow !== false) {
      const s = el(G, 'ellipse', { cx: b.x + b.width / 2 - ux * m * 0.08, cy: b.y + b.height, rx: b.width * 0.5, ry: Math.max(6, m * 0.06), fill: '#1B1030', opacity: 0.38 });
      blur(s, Math.max(4, m * 0.035));
      G.insertBefore(s, main);
    }
    const an = (Math.atan2(-uy, -ux) * 180) / Math.PI;
    set(main, { fill: grad([hi, [base, 0.42], lo], { angle: an }) });
    const id = 'ks' + ++uid;
    el(el(defs(), 'clipPath', { id }), 'path', { d });
    const box = g(G, { 'clip-path': 'url(#' + id + ')' }), inner = g(box), light = g(box);
    const edge = (c, w, dx, dy, op, soft) => blur(el(light, 'path', { d, fill: 'none', stroke: c, 'stroke-width': w, transform: 'translate(' + dx + ' ' + dy + ')', opacity: op }), soft);
    const shadeSide = edge(lo, k * 2.2, -ux * k * 0.1, -uy * k * 0.1, 0.55, k * 0.7), rim = edge(hi, Math.max(3, k * 0.5), 0, 0, 0.9, Math.max(1, k * 0.12));
    // 暗邊只留背光側，亮邊只留向光側
    const side = (e, sign) => {
      const mid = 'km' + ++uid, M = el(defs(), 'mask', { id: mid, maskUnits: 'userSpaceOnUse', x: b.x - m, y: b.y - m, width: b.width + 2 * m, height: b.height + 2 * m });
      el(M, 'rect', { x: b.x, y: b.y, width: b.width, height: b.height, fill: grad([['#000', 0.35], ['#fff', 0.85]], { angle: an + (sign < 0 ? 180 : 0) }) });
      const w = g(light, { mask: 'url(#' + mid + ')' });
      w.appendChild(e);
    };
    side(shadeSide, 1);
    side(rim, -1);
    G._o = [b.x + b.width / 2, b.y + b.height / 2];
    return { g: G, inner, main, box: b };
  };
  // tag：標籤，只有字和描邊；box: true 才有膠囊底。kind：src（數字來源或「示意」）| ok | no | warn | ink | ext
  const tag = (p, o) => {
    const size = o.size || 22,
      k = kindOf(TK, o.kind || 'src', 'K.tag'),
      w = tw(o.text, size, 700, o.mono) + size * 1.3,
      h = size * 1.75,
      a = o.anchor || 'start',
      x0 = a === 'middle' ? o.x - w / 2 : a === 'end' ? o.x - w : o.x,
      G = g(p);
    G._o = [x0 + w / 2, o.y];
    if (!o.box) {
      const big = o.size || 34, tx = text(G, o.x, o.y + 1, o.text, { size: big, weight: 800, fill: o.fill || '#FFFFFF', anchor: a, mono: o.mono });
      set(tx, { stroke: o.edge || (k[2] === C.ink || !o.kind || o.kind === 'src' ? C.ink : k[2]), 'stroke-width': big * 0.2, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
      const bw = tw(o.text, big, 800, o.mono), bx = a === 'middle' ? o.x - bw / 2 : a === 'end' ? o.x - bw : o.x;
      G._o = [bx + bw / 2, o.y];
      return { g: G, w: bw, h: big * 1.3, x: bx, y: o.y };
    }
    el(G, 'rect', {
      x: x0,
      y: o.y - h / 2,
      width: w,
      height: h,
      rx: h / 2,
      fill: k[0],
      stroke: k[2],
      'stroke-width': 2,
    });
    text(G, x0 + w / 2, o.y + 1, o.text, { size, weight: 700, fill: legible(k[1], k[0]), anchor: 'middle', mono: o.mono });
    return { g: G, w, h, x: x0, y: o.y };
  };
  const badge = (p, o) => {
    const r = o.r || 28, G = g(p);
    G._o = [o.x, o.y];
    el(G, 'circle', { cx: o.x, cy: o.y, r, fill: o.color || C.ink });
    text(G, o.x, o.y + 1, String(o.n), {
      size: r * 1.05,
      weight: 800,
      fill: legible('#FFFFFF', o.color || C.ink),
      anchor: 'middle',
      mono: true,
    });
    return { g: G, x: o.x, y: o.y, r };
  };
  // roll(文字元素, t, t0, dur, from, to, {dec, pre, suf})：數字滾動，停下時彈一下
  const roll = (e, t, t0, dur, from, to, o) => {
    o = o || {};
    const done = t >= t0 + dur, p = E.expo(seg(t, t0, t0 + dur)), dec = o.dec || 0;
    e.textContent = (o.pre || '') + (done ? to : lerp(from, to, p)).toFixed(dec) + (o.suf || '');
    const q = seg(t, t0 + dur, t0 + dur + 0.35),
      s = 1 + (done ? 0.14 * Math.sin(Math.PI * q) : 0),
      c = e._o || [0, 0];
    e.setAttribute(
      'transform',
      'translate(' + c[0] + ',' + c[1] + ') scale(' + s.toFixed(4) + ') translate(' + (-c[0]) + ',' +
        (-c[1]) + ')',
    );
    return p;
  };
  const typer = (e, full, p) => {
    const n = Math.round(cl(p) * full.length);
    e.textContent = full.slice(0, n);
    return n;
  };
  const bubble = (p, o) => {
    const size = o.size || 28,
      pad = 22,
      lines = wrap(o.text, size, (o.w || 440) - pad * 2, 600),
      lh = size * 1.42,
      w = Math.min(o.w || 440, Math.max.apply(null, lines.map((l) => tw(l, size, 600))) + pad * 2),
      h = lines.length * lh + pad * 1.3,
      a = o.anchor || 'start',
      x0 = a === 'end' ? o.x - w : a === 'middle' ? o.x - w / 2 : o.x,
      G = g(p),
      fill = o.fill || '#fff',
      st = o.stroke || C.line;
    G._o = [x0 + w / 2, o.y + h / 2];
    if (o.tail) {
      const tx = o.tail === 'l' ? x0 + 34 : x0 + w - 34, dir = o.tail === 'l' ? -18 : 18;
      el(G, 'path', {
        d: 'M' + (tx - 13) + ' ' + (o.y + h - 3) + ' L' + (tx + dir) + ' ' + (o.y + h + 20) + ' L' +
          (tx + 13) + ' ' + (o.y + h - 3) + ' Z',
        fill,
        stroke: st,
        'stroke-width': 2.5,
        'stroke-linejoin': 'round',
      });
    }
    el(G, 'rect', { x: x0, y: o.y, width: w, height: h, rx: 20, fill, stroke: st, 'stroke-width': 2.5 });
    if (o.tail) {
      const tx = o.tail === 'l' ? x0 + 34 : x0 + w - 34;
      el(G, 'rect', { x: tx - 11, y: o.y + h - 5, width: 22, height: 5, fill });
    }
    const ls = lines.map((l, i) =>
      text(G, x0 + pad, o.y + pad * 0.65 + lh * (i + 0.5), l, { size, weight: 600, fill: legible(o.color || C.ink, fill) })
    );
    return { g: G, w, h, x: x0, y: o.y, lines: ls };
  };
  const panel = (p, o) => {
    const G = g(p);
    G._o = [o.x + o.w / 2, o.y + o.h / 2];
    el(G, 'rect', {
      x: o.x,
      y: o.y + 8,
      width: o.w,
      height: o.h,
      rx: o.rx || 18,
      fill: C.ink,
      opacity: 0.07,
    });
    const r = el(G, 'rect', {
      x: o.x,
      y: o.y,
      width: o.w,
      height: o.h,
      rx: o.rx || 18,
      fill: o.fill || '#fff',
      stroke: o.stroke || C.line,
      'stroke-width': o.sw || 2.5,
    });
    let th = 0;
    if (o.title) {
      th = 56;
      text(G, o.x + 24, o.y + 29, o.title, {
        size: o.titleSize || 24,
        weight: 800,
        fill: o.titleFill || C.mute,
      });
      el(G, 'line', {
        x1: o.x,
        y1: o.y + th,
        x2: o.x + o.w,
        y2: o.y + th,
        stroke: o.stroke || C.line,
        'stroke-width': 2,
      });
    }
    return { g: G, rect: r, x: o.x, y: o.y, w: o.w, h: o.h, top: o.y + th };
  };
  const rnd = (seed) => {
    let s = (seed * 9301 + 49297) % 233280;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  };
  // wave：像人聲的波形條，中心在 y。waveP(W, a, b, 顏色)：把 a 到 b（0..1）之間的條上色
  const wave = (p, o) => {
    const n = o.n || 60, w = o.w, h = o.h || 60, G = g(p), r = rnd(o.seed || 1), bw = w / n, bars = [];
    G._o = [o.x + w / 2, o.y];
    for (let i = 0; i < n; i++) {
      const env = 0.3 + 0.7 * Math.abs(Math.sin(i * 0.31 + (o.seed || 1) * 1.7)),
        bh = Math.max(0.12, env * (0.35 + 0.65 * r())) * h;
      bars.push(
        el(G, 'rect', {
          x: o.x + i * bw + bw * 0.2,
          y: o.y - bh / 2,
          width: bw * 0.6,
          height: bh,
          rx: bw * 0.3,
          fill: o.color || C.mute,
        }),
      );
    }
    return { g: G, bars, n, x: o.x, y: o.y, w, h, bw };
  };
  const waveP = (Wv, a, b, col) => {
    Wv.bars.forEach((r, i) => {
      const f = (i + 0.5) / Wv.n;
      if (f >= a && f < b) r.setAttribute('fill', col);
    });
    return Wv;
  };
  const ICON = {
    user: [['p', 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2'], ['c', 12, 7, 4]],
    mic: [['p', 'M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z'], [
      'p',
      'M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8',
    ]],
    speaker: [['p', 'M11 5L6 9H2v6h4l5 4V5z'], [
      'p',
      'M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07',
    ]],
    mute: [['p', 'M11 5L6 9H2v6h4l5 4V5z'], ['p', 'M23 9l-6 6M17 9l6 6']],
    lock: [['r', 3, 11, 18, 11, 2], ['p', 'M7 11V7a5 5 0 0 1 10 0v4']],
    unlock: [['r', 3, 11, 18, 11, 2], ['p', 'M7 11V7a5 5 0 0 1 9.9-1']],
    doc: [['p', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z'], [
      'p',
      'M14 2v6h6M16 13H8M16 17H8M10 9H8',
    ]],
    search: [['c', 11, 11, 8], ['p', 'M21 21l-4.35-4.35']],
    phone: [[
      'p',
      'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
    ]],
    bolt: [['p', 'M13 2L3 14h9l-1 8 10-12h-9l1-8z']],
    clock: [['c', 12, 12, 10], ['p', 'M12 6v6l4 2']],
    trash: [['p', 'M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2']],
    book: [['p', 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20'], [
      'p',
      'M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z',
    ]],
    eye: [['p', 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z'], ['c', 12, 12, 3]],
    shield: [['p', 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z']],
    cloud: [['p', 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z']],
    robot: [['r', 4, 8, 16, 12, 2], ['p', 'M12 8V4M9 13v1M15 13v1M9.5 17h5M2 13v3M22 13v3'], ['c', 12, 3, 1]],
    headset: [['p', 'M3 18v-6a9 9 0 0 1 18 0v6'], [
      'p',
      'M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z',
    ]],
    ear: [['p', 'M6 8.5a6.5 6.5 0 1 1 13 0c0 6-6 6-6 10a3.5 3.5 0 1 1-7 0'], [
      'p',
      'M15 8.5a2.5 2.5 0 0 0-5 0v1a2 2 0 1 1 0 4',
    ]],
    scissors: [['c', 6, 6, 3], ['c', 6, 18, 3], ['p', 'M20 4L8.12 15.88M14.47 14.48L20 20M8.12 8.12L12 12']],
    server: [['r', 2, 2, 20, 8, 2], ['r', 2, 14, 20, 8, 2], ['p', 'M6 6h.01M6 18h.01']],
    pen: [['p', 'M12 20h9'], ['p', 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z']],
    clipboard: [['p', 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2'], [
      'r',
      8,
      2,
      8,
      4,
      1,
    ]],
    calc: [['r', 4, 2, 16, 20, 2], [
      'p',
      'M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01',
    ]],
    check: [['p', 'M20 6L9 17l-5-5']],
    x: [['p', 'M18 6L6 18M6 6l12 12']],
    hangup: [[
      'p',
      'M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.42 19.42 0 0 1-3.33-2.67m-2.67-3.34a19.79 19.79 0 0 1-3.07-8.63A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91M23 1L1 23',
    ]],
    flag: [['p', 'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7']],
    users: [['p', 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2'], ['c', 9, 7, 4], [
      'p',
      'M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    ]],
    toggle: [['r', 1, 5, 22, 14, 7], ['c', 16, 12, 3]],
    list: [['p', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01']],
  };
  // icon(父層, 名稱, {x, y, s（像素大小）, color, sw})；(x, y) 是中心。圖形來自 Feather 和 Lucide，見 ICONS-LICENSE.txt
  const icon = (p, name, o) => {
    const s = (o.s || 48) / 24, G = g(p);
    G._o = [o.x, o.y];
    const I = g(G, {
      transform: 'translate(' + (o.x - 12 * s) + ',' + (o.y - 12 * s) + ') scale(' + s + ')',
      fill: 'none',
      stroke: o.color || C.ink,
      'stroke-width': o.sw || 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    if (!ICON[name]) throw new Error('K.icon 沒有「' + name + '」，可以用：' + Object.keys(ICON).join('、'));
    for (const q of ICON[name]) {
      if (q[0] === 'p') el(I, 'path', { d: q[1] });
      else if (q[0] === 'c') el(I, 'circle', { cx: q[1], cy: q[2], r: q[3] });
      else el(I, 'rect', { x: q[1], y: q[2], width: q[3], height: q[4], rx: q[5] });
    }
    return { g: G, inner: I, x: o.x, y: o.y };
  };
  // image(父層, 檔案, {x, y, w, h, rx})：放截圖或照片，路徑從專案資料夾算
  const image = (p, src, o) => {
    const G = g(p), id = 'clip' + document.querySelectorAll('clipPath').length;
    G._o = [o.x + o.w / 2, o.y + o.h / 2];
    el(el(G, 'clipPath', { id }), 'rect', { x: o.x, y: o.y, width: o.w, height: o.h, rx: o.rx === undefined ? 14 : o.rx });
    const I = el(G, 'image', { href: '../' + src, x: o.x, y: o.y, width: o.w, height: o.h, preserveAspectRatio: o.fit === 'contain' ? 'xMidYMid meet' : 'xMidYMid slice', 'clip-path': 'url(#' + id + ')' });
    I.addEventListener('error', () => console.error('圖片載不到：' + src));
    return { g: G, img: I, x: o.x, y: o.y, w: o.w, h: o.h };
  };
  // photo(檔案)：把圖載入並解碼，拿去畫在 canvas 上或當貼圖。回傳 Promise，用在 async 的 build 或 draw
  const photo = async (src) => {
    const I = new Image();
    I.src = '../' + src;
    try {
      await I.decode();
    } catch {
      throw new Error('圖片載不到：' + src);
    }
    return I;
  };
  window.SCENE = (id, def) => {
    (window.__SCENES = window.__SCENES || {})[id] = def;
  };
  window.K = {
    NS,
    C,
    F,
    cl,
    lerp,
    E,
    seg,
    mix,
    set,
    el,
    g,
    tw,
    wrap,
    text,
    fade,
    op,
    put,
    show,
    look,
    node,
    paint,
    wire,
    drawWire,
    pulses,
    runPulses,
    chip,
    mark,
    stamp,
    tag,
    badge,
    roll,
    typer,
    bubble,
    panel,
    rnd,
    wave,
    waveP,
    icon,
    ICON,
    image,
    photo,
    grad,
    blur,
    solid,
    W,
    H,
    TOP,
    BOTTOM,
  };
})();
