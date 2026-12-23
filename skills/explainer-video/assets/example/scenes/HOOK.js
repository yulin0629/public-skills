// 開場先給事件：客機在空中斷成兩截，再放大到開口的尖角。
SCENE('HOOK', {
  bg: '#10201A',
  sfx: (K) => [['whoosh', 0.2], ['error', K.T('解體')], ['ding', K.T('開口的尖角')]],
  build(root, K) {
    const C = K.C, s = {}, R = K.rnd(9), body = '#E4ECE8';
    s.wind = Array.from({ length: 14 }, () => ({ e: K.el(root, 'rect', { width: 90 + 160 * R(), height: 5, rx: 2.5, fill: '#fff', opacity: 0.14 }), x: R() * 2200, y: 200 + R() * 660, v: 500 + 500 * R() }));
    Object.assign(s, JET.build(root, K));
    s.crack = K.wire(root, [[960, 445], [980, 490], [945, 525], [975, 560], [940, 595]], { color: C.bad, w: 9, arrow: false });
    s.bits = Array.from({ length: 12 }, () => ({ e: K.el(root, 'path', { d: 'M-12 8 L2 -13 L13 9 Z', fill: body }), a: R() * 6.28, v: 110 + 240 * R(), r: 200 + 500 * R(), k: 0.6 + R() }));
    s.year = K.text(root, 142, 190, '1954', { size: 150, weight: 900, mono: true, fill: '#fff' });
    // 放大鏡：方形開口的尖角
    s.lens = K.g(root);
    s.lens._o = [960, 520];
    K.el(s.lens, 'circle', { cx: 960, cy: 520, r: 270, fill: '#EDF1F4', stroke: '#fff', 'stroke-width': 14 });
    K.el(s.lens, 'rect', { x: 830, y: 460, width: 200, height: 190, fill: '#BFDDF2', stroke: C.ink, 'stroke-width': 9 });
    K.text(s.lens, 960, 712, '機頂開口', { size: 44, weight: 800, anchor: 'middle' });
    s.hot = K.el(s.lens, 'circle', { cx: 1030, cy: 460, fill: C.bad, opacity: 0.7 });
    s.split = K.wire(s.lens, [[1030, 460], [1062, 428], [1070, 384], [1112, 352], [1122, 316]], { color: C.bad, w: 13, arrow: false });
    return s;
  },
  draw(s, t, K) {
    const snap = K.T('解體'), clue = K.T('其中一架'), lens = K.T('機頂開口'), corner = K.T('開口的尖角');
    const p = K.E.out(K.seg(t, snap, snap + 2.2)), dim = 1 - 0.65 * K.fade(t, clue), bob = 7 * Math.sin(t * 2.2) * (1 - p);
    s.wind.forEach(({ e, x, y, v }) => K.set(e, { x: (((x - t * v) % 2200) + 2200) % 2200 - 200, y }));
    s.rear.setAttribute('transform', `translate(${-150 * p},${bob + 95 * p}) rotate(${-13 * p},640,520)`);
    s.front.setAttribute('transform', `translate(${130 * p},${bob + 45 * p}) rotate(${11 * p},1270,520)`);
    s.crack.g.setAttribute('transform', `translate(0,${bob})`);
    K.drawWire(s.crack, K.E.io(K.seg(t, snap - 0.7, snap)));
    K.op(s.crack, 1 - K.seg(t, snap, snap + 0.15));
    s.bits.forEach(({ e, a, v, r, k }) => K.set(e, { transform: `translate(${960 + Math.cos(a) * v * p * 1.4},${520 + Math.sin(a) * v * p + 120 * p * p}) rotate(${r * p}) scale(${k})`, opacity: t > snap ? 0.9 * dim : 0 }));
    K.op(s.rear, dim);
    K.op(s.front, dim);
    K.show(s.year, t, 0.3, null, { kind: 'fade' });
    K.show(s.lens, t, lens, null, { kind: 'pop' });
    s.hot.setAttribute('r', (72 * K.E.back(K.seg(t, corner + 0.2, corner + 0.6)) * (1 + 0.06 * Math.sin(t * 6))).toFixed(1));
    K.drawWire(s.split, K.E.io(K.seg(t, corner + 0.4, corner + 1.2)));
  },
});
