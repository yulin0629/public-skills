// 最關鍵的一刻：兩塊一樣的機身並排，同時撐開、縮回。旁白停下來，讓觀眾自己看到方窗先裂。
const BEAT = 0.85, SNAP = 5; // 一趟幾秒；第幾趟裂開
const start = (K) => K.T('一起飛飛看') + 0.7, snap = (K) => start(K) + (SNAP - 0.5) * BEAT;
SCENE('DUEL', {
  sfx: (K) => [['connect', K.T('左邊方窗')], ['connect', K.T('右邊圓角')], ...[0, 1, 2, 3].map((i) => ['whoosh', start(K) + i * BEAT]), ['crack', snap(K)]],
  build(root, K) {
    const C = K.C, s = {}, size = { cy: 470, w: 700, h: 640, a: 120, b: 165 };
    s.left = K.g(root);
    // 左邊會裂成兩半：同一塊機身畫兩次，各露出裂縫的一邊
    const defs = K.el(s.left, 'defs'), { cy, w, a, b } = size, cx = 470;
    s.L = SKIN.build(defs, K, { ...size, cx, id: 'sqr' });
    s.R = SKIN.build(root, K, { ...size, cx: 1450, id: 'rnd' });
    const y = cy - b, jag = (x0, x1) => [0, 0.14, 0.26, 0.42, 0.55, 0.7, 0.84, 1].map((p, i) => [K.lerp(x0, x1, p), y + (i && i < 7 ? (i % 2 ? -20 : 14) : 0)]);
    const toL = jag(cx - a, cx - w / 2 - 20), toR = jag(cx + a, cx + w / 2 + 20), cut = [...[...toL].reverse(), ...toR].map((p) => p.join(' ')).join(' L');
    for (const [id, edge] of [['cutTop', -300], ['cutBot', 1300]]) K.el(K.el(defs, 'clipPath', { id }), 'path', { d: `M${cx - 420} ${edge} L${cut} L${cx + 420} ${edge} Z` });
    s.top = K.el(s.left, 'use', { href: '#sqr', 'clip-path': 'url(#cutTop)' });
    s.bot = K.el(s.left, 'use', { href: '#sqr', 'clip-path': 'url(#cutBot)' });
    s.cracks = [toL, toR].map((pts) => K.wire(s.left, pts, { color: C.bad, w: 10, arrow: false }));
    s.pull = [470, 1450].map((x) => [-1, 1].map((k) => K.wire(root, [[x, cy + k * 318], [x, cy + k * 392]], { color: C.ink, w: 14 })));
    // 中間的小飛機：升空時機身撐開，降落時縮回
    s.plane = K.g(root);
    K.el(s.plane, 'path', { d: 'M-52 0 Q-52 -9 -40 -9 L-8 -9 L-26 -44 L-12 -44 L16 -9 L36 -9 Q54 -8 56 0 Q54 8 36 9 L16 9 L-12 44 L-26 44 L-8 9 L-40 9 Z M-40 -8 L-54 -26 L-44 -26 L-26 -8 Z', fill: C.acc });
    s.ground = K.el(root, 'rect', { x: 880, y: 742, width: 160, height: 8, rx: 4, fill: C.mute });
    return s;
  },
  draw(s, t, K) {
    const t0 = start(K), u = Math.max(0, (t - t0) / BEAT), broke = K.seg(t, snap(K), snap(K) + 0.12), stop = K.seg(u, 7, 7.01);
    const pull = (0.5 - 0.5 * Math.cos(u * 2 * Math.PI)) * (1 - stop);
    const inL = K.T('左邊方窗'), inR = K.T('右邊圓角');
    SKIN.draw(s.L, K, { open: K.E.io(K.seg(t, inL, inL + 0.6)), pull: pull * (1 - broke), hot: (0.35 + 0.65 * pull) * K.fade(t, t0) * (1 - broke) });
    SKIN.draw(s.R, K, { open: K.E.io(K.seg(t, inR, inR + 0.6)), round: 1, pull, hot: 0.8 * pull });
    // 每撐一次，裂縫就長一點；第五次一口氣裂到底
    const n = Math.min(SNAP - 1, Math.floor(u)), grown = 0.09 * (n + K.E.out(K.seg(u - n, 0.2, 0.5)));
    s.cracks.forEach((c) => (K.drawWire(c, u > 0 ? K.lerp(Math.min(0.42, grown), 1, broke) : 0), K.op(c, 1 - K.seg(t, snap(K) + 0.15, snap(K) + 0.35))));
    const open = K.E.out(K.seg(t, snap(K) + 0.05, snap(K) + 0.7));
    s.top.setAttribute('transform', `translate(${-16 * open},${-34 * open}) rotate(${-3.2 * open},470,305)`);
    s.bot.setAttribute('transform', `translate(0,${30 * open})`);
    s.pull.forEach((pair, i) => pair.forEach((w) => K.op(w, t < t0 ? 0 : K.seg(pull, 0.1, 0.5) * (i ? 1 : 1 - broke))));
    const alt = K.E.io(pull);
    K.op(s.ground, K.fade(t, t0 - 0.7));
    K.op(s.plane, K.fade(t, t0 - 0.7));
    s.plane.setAttribute('transform', `translate(960,${715 - 470 * alt}) rotate(${-24 * Math.sin(u * 2 * Math.PI) * (1 - stop)})`);
  },
});
