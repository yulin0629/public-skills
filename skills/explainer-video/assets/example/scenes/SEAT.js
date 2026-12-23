// 觀眾的視角：坐在位子上，遮光板拉開，鏡頭靠近窗戶的圓角。
SCENE('SEAT', {
  bg: '#E8E2D8',
  sfx: () => [['whoosh', 0.3]],
  build: (root, K) => CABIN.build(root, K),
  draw(s, t, K) {
    CABIN.draw(s, t, K, { open: K.E.io(K.seg(t, 0.3, 1.5)) });
    K.look(s.g, t, [[0, 960, 484, 0.92], [K.T('窗戶的角'), 1110, 250, 2.2], [K.T('這只是'), 960, 484, 1.05]], { dur: 1.1 });
  },
});
