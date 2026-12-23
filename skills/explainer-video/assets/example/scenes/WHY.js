// 為什麼：鏡頭推進到一個角。先看線條擠在尖角，再看同一個角磨圓之後攤開。
SCENE('WHY', {
  bg: '#E3EAEE',
  sfx: (K) => [['connect', K.T('碰到方窗')], ['error', K.T('就擠在')], ['whoosh', K.T('把尖角磨圓')], ['success', K.T('分散開來')]],
  build: (root, K) => {
    const s = { world: K.g(root) };
    s.skin = SKIN.build(s.world, K, { cx: 960, cy: 484, w: 2300, h: 1500, a: 200, b: 260, id: 'why', step: 50 });
    return s;
  },
  draw(s, t, K) {
    const hit = K.T('碰到方窗') - 0.5, corner = K.T('碰到方窗') + 0.4, jam = K.T('就擠在'), turn = K.T('把尖角磨圓'), spread = K.T('力量就分散');
    const round = K.E.io(K.seg(t, turn, turn + 1.4));
    SKIN.draw(s.skin, K, {
      flow: K.E.io(K.seg(t, 0.2, 1.3)),
      open: K.E.io(K.seg(t, hit - 0.1, hit + 0.9)),
      round,
      hot: K.E.out(K.seg(t, jam - 0.2, jam + 0.5)) * (1 - 0.12 * (1 - round) * (1 + Math.sin(t * 6))),
      pull: 0.25 * (1 - Math.cos(t * 1.6)),
    });
    K.look(s.world, t, [[0, 960, 484, 0.85], [corner, 1190, 250, 2.4], [spread + 1.6, 960, 484, 0.95]], { dur: 1.2 });
  },
});
