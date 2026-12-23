// 回到開頭的座位，讓觀眾用新的眼光再看一次那個圓角。
SCENE('END', {
  bg: '#E8E2D8',
  sfx: (K) => [['ding', K.T('看看那個圓角')]],
  build(root, K) {
    const s = CABIN.build(root, K), { x, y, w, h, rx } = s, l = x - w / 2, r = x + w / 2, a = y - h / 2, b = y + h / 2;
    // 描出圓角的亮線：從右上角開始繞一圈
    s.glow = K.el(s.g, 'path', { d: `M${r - rx} ${a} A${rx} ${rx} 0 0 1 ${r} ${a + rx} V${b - rx} A${rx} ${rx} 0 0 1 ${r - rx} ${b} H${l + rx} A${rx} ${rx} 0 0 1 ${l} ${b - rx} V${a + rx} A${rx} ${rx} 0 0 1 ${l + rx} ${a} Z`, fill: 'none', stroke: K.C.accM, 'stroke-width': 12, 'stroke-linecap': 'round', pathLength: 1 });
    return s;
  },
  draw(s, t, K) {
    const look = K.T('看看那個圓角'), all = K.T('看起來是造型');
    CABIN.draw(s, t + 40, K, {});
    K.look(s.g, t, [[0, 960, 484, 1.05], [look - 0.4, 1110, 250, 2.2], [all, 960, 484, 0.92]], { dur: 1.1 });
    // 先描完一個圓角，拉遠時再描完一圈
    const q = 0.16 * K.E.io(K.seg(t, look + 0.4, look + 1.2)) + 0.84 * K.E.io(K.seg(t, all + 0.4, all + 2));
    K.set(s.glow, { 'stroke-dasharray': q.toFixed(4) + ' 2', opacity: q > 0.002 ? 1 : 0 });
  },
});
