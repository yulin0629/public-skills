// 先看飛機在高空，再切開機身看剖面：裡面加壓之後，整個跟著一趟一趟的飛行撐開、縮回。
SCENE('S01', {
  bg: '#D5E8F3',
  sfx: (K) => [['whoosh', K.T('所以機艙裡')], ['pop', K.T('就撐開一次') + 0.1]],
  build(root, K) {
    const C = K.C, s = { cx: 960, cy: 470, r: 270 }, R = K.rnd(5);
    s.sky = K.el(root, 'rect', { x: -100, y: -100, width: 2120, height: 1280, fill: '#D5E8F3' });
    s.jet = K.g(root);
    JET.build(s.jet, K);
    s.clouds = Array.from({ length: 9 }, (_, i) => {
      const c = K.g(root), k = 1.3 + 1.3 * R();
      for (const [a, b, r] of [[0, 0, 46], [52, -20, 60], [112, 4, 44], [160, 14, 34]]) K.el(c, 'circle', { cx: a, cy: b, r, fill: '#fff' });
      return { c, k, x: i * 290 + 100 * R(), y: 800 + 90 * R() };
    });
    const dot = (g, r0, r1, color) => {
      const a = R() * Math.PI * 2, r = Math.sqrt(K.lerp(r0 * r0, r1 * r1, R()));
      return { e: K.el(g, 'circle', { r: 7, fill: color }), x: r * Math.cos(a), y: r * Math.sin(a), ph: R() * 6.28 };
    };
    s.cut = K.g(root);
    s.far = Array.from({ length: 16 }, () => dot(s.cut, 330, 385, C.mute));
    s.hull = K.g(s.cut);
    K.el(s.hull, 'circle', { cx: s.cx, cy: s.cy, r: s.r, fill: '#fff', stroke: C.ink, 'stroke-width': 14 });
    s.near = Array.from({ length: 90 }, () => dot(s.hull, 0, 235, C.accM));
    K.icon(s.hull, 'users', { x: s.cx, y: s.cy, s: 130, color: C.ink });
    s.arrows = Array.from({ length: 8 }, (_, i) => {
      const a = i * Math.PI / 4 + Math.PI / 8, p = (r) => [s.cx + r * Math.cos(a), s.cy + r * Math.sin(a)];
      return K.wire(root, [p(120), p(236)], { color: C.bad, w: 9 });
    });
    s.alt = K.text(root, 142, 190, '10,000 公尺', { size: 96, weight: 900 });
    s.tOut = K.tag(root, { x: 1420, y: 330, text: '外面 約 0.26 大氣壓', kind: 'ext', size: 34 });
    s.tIn = K.tag(root, { x: 1420, y: 470, text: '裡面 約 0.75 大氣壓', kind: 'ok', size: 34 });
    return s;
  },
  draw(s, t, K) {
    const cut = K.T('所以機艙裡'), full = K.T('機艙裡要加壓'), out = K.T('就撐開一次'), back = K.T('縮回一次');
    s.clouds.forEach(({ c, k, x, y }) => c.setAttribute('transform', `translate(${2100 - ((x + t * 150 * k) % 2600)},${y}) scale(${k})`));
    s.jet.setAttribute('transform', `translate(960,${470 + 8 * Math.sin(t * 2)}) scale(${0.8 + 2.4 * K.E.io(K.seg(t, cut - 0.3, cut + 0.7))}) translate(-960,-520)`);
    K.op(s.jet, 1 - K.seg(t, cut + 0.2, cut + 0.6));
    s.clouds.forEach(({ c }) => K.op(c, 1 - K.seg(t, cut, cut + 0.5)));
    K.show(s.alt, t, K.T('一萬公尺'), cut, { kind: 'fromLeft' });
    const swell = K.E.io(K.seg(t, out, out + 0.6)) - K.E.io(K.seg(t, back + 0.2, back + 0.9)); // 照旁白撐一次、縮一次
    K.show(s.cut, t, cut + 0.2, null, { kind: 'fade' });
    s.hull.setAttribute('transform', `translate(${s.cx},${s.cy}) scale(${1 + 0.1 * swell}) translate(${-s.cx},${-s.cy})`);
    const place = (d, amp) => K.set(d.e, { cx: (s.cx + d.x + amp * Math.sin(t * 1.7 + d.ph)).toFixed(1), cy: (s.cy + d.y + amp * Math.cos(t * 1.3 + d.ph)).toFixed(1) });
    s.far.forEach((d) => place(d, 10));
    const press = K.E.io(K.seg(t, full, full + 1.2));
    s.near.forEach((d, i) => {
      place(d, 6);
      d.e.setAttribute('opacity', K.cl(press * 90 - i + (i < 12 ? 90 : 0)).toFixed(2)); // 一開始 12 顆，加壓後變 90 顆
    });
    s.arrows.forEach((w) => (K.drawWire(w, swell), K.op(w, K.seg(swell, 0.05, 0.4))));
    K.show(s.tOut, t, cut + 0.6, null, { kind: 'fromRight' });
    K.show(s.tIn, t, full + 0.4, null, { kind: 'fromRight' });
  },
});
