// 多個場景共用的圖放這裡。

// 客機側面，分成前後兩截。HOOK 會讓它斷開，S01 整架飛過
window.JET = {
  build(root, K) {
    const C = K.C, body = '#E4ECE8', dark = '#10201A', edge = 'L980 490 L945 525 L975 560 L940 595';
    const holes = (g, a, b) => {
      for (let x = a; x <= b; x += 62) K.el(g, 'rect', { x, y: 478, width: 32, height: 34, fill: dark });
    };
    const rear = K.g(root), front = K.g(root);
    K.el(rear, 'path', { d: 'M330 492 L300 290 L395 290 L530 450 Z', fill: C.accM });
    K.el(rear, 'path', { d: 'M960 445 ' + edge + ' L620 595 Q450 590 325 520 Q300 505 325 490 Q430 446 570 445 Z', fill: body });
    K.el(rear, 'path', { d: 'M400 505 L250 560 L320 562 L500 518 Z', fill: C.alt });
    holes(rear, 580, 880);
    K.el(front, 'path', { d: 'M960 445 ' + edge + ' L1390 595 Q1520 592 1590 545 Q1606 530 1588 512 Q1520 446 1390 445 Z', fill: body });
    K.el(front, 'path', { d: 'M1290 560 L1010 770 L1100 770 L1420 575 Z', fill: C.alt });
    K.el(front, 'path', { d: 'M1470 466 L1532 484 L1512 502 L1462 496 Z', fill: dark });
    holes(front, 1030, 1400);
    return { rear, front };
  },
};

// 一塊開了窗的機身外皮，上下被拉開。DUEL 左右各放一塊，WHY 放大看它的角。
window.SKIN = {
  build(root, K, { cx, cy, w, h, a, b, id, step = 44 }) {
    const C = K.C, s = { cx, cy, w, h, a, b, step };
    s.g = K.g(root, { id });
    const defs = K.el(s.g, 'defs'), clip = (name) => K.el(defs, 'clipPath', { id: id + name });
    K.el(clip('edge'), 'rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 18 });
    s.spots = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => ({ x, y, c: K.el((s.near ||= clip('near')), 'circle') }));
    K.el(s.g, 'rect', { x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 18, fill: '#E3EAEE', stroke: C.alt, 'stroke-width': 5 });
    const inner = K.g(s.g, { 'clip-path': `url(#${id}edge)` }), red = K.g(inner, { 'clip-path': `url(#${id}near)` });
    s.lines = [];
    for (let d = s.step; d < w / 2; d += s.step) {
      for (const k of [-d, d]) {
        const o = { fill: 'none', 'stroke-linecap': 'round' };
        s.lines.push({ d: k, p: K.el(inner, 'path', { ...o, stroke: C.alt, 'stroke-width': 4 }), r: K.el(red, 'path', { ...o, 'stroke-width': 11 }) });
      }
    }
    s.red = red;
    s.win = K.el(s.g, 'rect', { x: cx - a, y: cy - b, width: 2 * a, height: 2 * b, fill: '#8EC5EA', stroke: C.ink, 'stroke-width': 8 });
    return s;
  },
  // round：0 方角、1 圓角；pull：上下拉開多少；hot：角落多紅；flow：線畫出多少；open：洞開了多少，線跟著繞開
  draw(s, K, { round = 0, pull = 0, hot = 0, flow = 1, open = 1 }) {
    const { cx, cy, a, b, h, w } = s, C = K.C, soft = K.lerp(b * 0.35, b * 1.5, round), rx = K.lerp(0, a * 0.85, round);
    for (const { d, p, r } of s.lines) {
      let path = '';
      for (let y = -h / 2; y <= K.lerp(-h / 2, h / 2, flow); y += 10) {
        const near = 1 - K.E.io(K.seg(Math.abs(y), b - soft * 0.25, b + soft));
        path += (path ? 'L' : 'M') + (cx + Math.sign(d) * Math.min(w / 2 + 40, Math.sqrt(d * d + a * a * 1.2 * near * open))).toFixed(1) + ' ' + (cy + y);
      }
      K.set(p, { d: path || 'M0 0' });
      K.set(r, { d: path || 'M0 0', stroke: K.mix(C.bad, '#F2B84B', round) });
    }
    // 尖角：很小一塊很紅；圓角：同樣的力量攤開成一大片淺色
    for (const { x, y, c } of s.spots) K.set(c, { cx: cx + x * (a - rx * 0.3), cy: cy + y * (b - rx * 0.3), r: K.lerp(a * 0.42, a * 1.05, round) });
    K.op(s.red, hot);
    K.set(s.win, { rx, transform: `translate(${cx},${cy}) scale(${Math.max(0.001, open)}) translate(${-cx},${-cy})` });
    s.g.setAttribute('transform', `translate(${cx},${cy}) scale(1,${1 + 0.06 * pull}) translate(${-cx},${-cy})`);
  },
};

// 從座位看出去的機艙窗戶。SEAT 開場、END 收尾用同一個畫面。
window.CABIN = {
  build(root, K) {
    const s = { x: 960, y: 455, w: 420, h: 590, rx: 175 }, { x, y, w, h, rx } = s, wall = '#E8E2D8';
    s.g = K.g(root);
    K.el(s.g, 'rect', { x: -700, y: -500, width: 3400, height: 2200, fill: wall });
    for (const px of [610, 1310]) K.el(s.g, 'rect', { x: px, y: -500, width: 5, height: 2200, fill: '#CFC7B9' });
    const R = K.rnd(4);
    s.wins = [-700, 0, 700].map((dx, i) => {
      const g = K.g(s.g, { transform: `translate(${dx},0)` }), box = (k, o) => K.el(g, 'rect', { x: x - w / 2 - k, y: y - h / 2 - k, width: w + 2 * k, height: h + 2 * k, rx: rx + k, ...o });
      box(54, { fill: '#F6F2EA', stroke: '#CFC7B9', 'stroke-width': 4 });
      box(20, { fill: '#D8D1C4' });
      const clip = K.el(K.el(g, 'defs'), 'clipPath', { id: K.id + i });
      K.el(clip, 'rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, rx });
      const view = K.g(g, { 'clip-path': `url(#${K.id}${i})` });
      K.el(view, 'rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, fill: '#6FB1E0' });
      K.el(view, 'rect', { x: x - w / 2, y: y + 60, width: w, height: h, fill: '#A9D3EF' });
      const clouds = Array.from({ length: 5 }, (_, j) => {
        const c = K.g(view), k = 0.7 + 0.9 * R();
        for (const [p, q, r] of [[0, 0, 46], [52, -20, 60], [112, 4, 44], [56, 22, 50]]) K.el(c, 'circle', { cx: p, cy: q, r, fill: '#fff' });
        return { c, k, x: j * 230 + 90 * R(), y: y - 120 + 340 * R() };
      });
      const wing = i === 1 ? K.el(view, 'path', { d: `M${x - w / 2 - 20} ${y + 250} L${x + 90} ${y + 128} L${x + 150} ${y + 60} L${x + 166} ${y + 64} L${x + 138} ${y + 146} L${x + 60} ${y + 330} Z`, fill: '#DDE5EA' }) : null;
      const shade = K.el(view, 'rect', { x: x - w / 2, y: y - h / 2, width: w, height: h, fill: '#F1ECE2' });
      return { g, clouds, wing, shade };
    });
    // 前後排的椅背
    for (const sx of [250, 1450]) K.el(s.g, 'path', { d: `M${sx} 1300 L${sx} 800 Q${sx} 720 ${sx + 70} 712 L${sx + 190} 712 Q${sx + 250} 720 ${sx + 256} 800 L${sx + 290} 1300 Z`, fill: '#2C5A4A' });
    return s;
  },
  // open：遮光板打開多少
  draw(s, t, K, { open = 1 }) {
    s.wins.forEach(({ clouds, shade }, i) => {
      clouds.forEach(({ c, k, x, y }) => c.setAttribute('transform', `translate(${s.x + 300 - ((x + t * 46 * k) % 1150)},${y}) scale(${k})`));
      shade.setAttribute('transform', `translate(0,${-(s.h + 10) * (i === 1 ? open : i ? 0.45 : 0.75)})`);
    });
  },
};
