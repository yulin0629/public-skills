// 論點：這不是一個人的問題，每個小組都有一疊；所以需要一條共同的規則。
// 文字處理：轉成畫面。  轉場：上一頁的最後一格變成牆上的一張照片（match），鏡頭從照片退出來。
Deck.scene({
  id: 'wall', title: '每一組都有', enterWith: 'match', enterDur: 3.0,
  beats: [{ dur: 4 }, { dur: 4 }, { dur: 5 }],
  notes: [
    '剛才那一疊是我們這一組的。季末檢討時，我們把它拍下來貼在牆上。',
    '旁邊兩組看到，也去數了自己的。結果每一組的牆上都多了一張。',
    '既然大家都有，就不是誰比較懶的問題，而是缺一條規則。我們寫在一張便條上。',
  ],
  create(ctx) {
    const U = Deck.util, Ez = Deck.ease;
    const W = ctx.world({ sky: 'studio', fov: 36, drift: 0.02 });
    W.light({ key: { dir: [-0.4, 0.7, 0.9], color: '#fff1dd', intensity: 2.2 }, fill: { sky: '#8793ad', ground: '#22252c', intensity: 1.0 } });
    W.box([30, 14, 0.4], [0, 5, -0.25], W.mat('#3a4150', { roughness: 0.95 }));        // 牆
    const PW = 3.6, PH = PW * 9 / 16, PY = 5.6, PX = [-4.6, 0, 4.6];
    // 中間那張是上一頁的最後一格（ctx.prev）；左右兩張是別組的，用 Canvas 2D 畫一疊簡化的箱子
    const mine = W.plate(ctx.prev, { w: PW, h: PH, pos: [PX[1], PY, 0.03], glow: 1 });
    const other = (x, n, sky) => W.paper({ w: PW, h: PH, px: [640, 360], glow: 0.05, pos: [x, PY, 0.03], shadow: false, paint: (c, w, h) => {
      c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#b9b2a6'; c.fillRect(0, h * 0.86, w, h * 0.14);
      for (let i = 0; i < n; i++) { c.fillStyle = ['#d9a05b', '#c98b4a', '#e2b377'][i % 3]; c.fillRect(w * 0.44 + Math.sin(i * 1.9) * 7 + i * 0.9, h * 0.86 - (i + 1) * 9, w * 0.12, 8); }
    } });
    const others = [other(PX[0], 27, '#a9c6ee'), other(PX[2], 33, '#b4cdf0')];
    const frames = PX.map((x) => W.box([PW + 0.24, PH + 0.24, 0.06], [x, PY, -0.02], W.mat('#f4f1ea')));
    const tag = (txt, x) => W.paper({ w: PW, h: 0.6, px: [720, 120], glow: 1.2, transparent: true, shadow: false, pos: [x, PY - PH / 2 - 0.62, 0.04], paint: (c, w, h) => { Deck.draw.text(c, txt, { x: w / 2, y: h / 2, size: 64, font: 'bold', color: '#ffffff', align: 'center', valign: 'middle', markup: false }); } });
    const tags = [tag('第一組 · 27 件', PX[0]), tag('我們 · 40 件', PX[1]), tag('第三組 · 33 件', PX[2])];
    // 便條：最後鏡頭推進到它鋪滿畫面，下一頁用同一個顏色當底
    const note = W.paper({ w: 1.6, h: 0.9, px: [320, 180], glow: 0.35, pos: [0, 2.9, 0.05], shadow: false, paint: (c, w, h) => { c.fillStyle = '#e0bd45'; c.fillRect(0, 0, w, h); } });
    const fill = W.fill(note);
    W.enterFrom(mine);
    W.shots([
      { beat: 0, at: 0, pos: [0, PY, 7.2], look: [0, PY, 0] },
      { beat: 0, at: 4, pos: [0, PY - 0.8, 8.2], look: [0, PY - 0.8, 0], ease: 'out2' },
      { beat: 1, at: 0, pos: [0, PY - 0.8, 8.2], look: [0, PY - 0.8, 0] },
      { beat: 1, at: 3.6, pos: [0.8, PY - 0.3, 15.5], look: [0, PY - 0.5, 0], ease: 'io2' },
      { beat: 2, at: 0, pos: [0.8, PY - 0.3, 15.5], look: [0, PY - 0.5, 0] },
      { beat: 2, at: 1.6, pos: [0.4, 4.4, 13], look: [0, 3.6, 0], ease: 'io2' },
      { beat: 2, at: 4.8, pos: fill.pos, look: fill.look, ease: 'io3' },
    ]);
    const L = ctx.layer();
    Deck.kit.captions(L, [
      { t: '這是我們這一組的。', at: 0.5 },
      { t: '每一組的牆上都有一張。', at: 0.8 },
      { t: '所以我們訂了一條規則。', at: 0.5 },
    ], { pos: 'bl', size: 80, scrim: 0.4 });
    return {
      update(s) {
        const k = s.k(1, 0.6, 3.0);
        others.forEach((p, i) => { p.glow = U.lerp(0.05, 0.4, s.k(1, 0.8 + i * 0.7, 2.0 + i * 0.7)); });
        tags.forEach((t, i) => { const a = i === 1 ? s.k(0, 0.3, 1.1) : s.k(1, 1.2 + (i ? 0.7 : 0), 2.2 + (i ? 0.7 : 0)); t.visible = a > 0.01; t.glow = 1.2 * a; });
        frames.forEach((f, i) => { f.visible = i === 1 || k > 0; });
        const drop = s.k(2, 0.3, 1.2, Ez.outBack);                    // 便條貼上牆
        note.visible = drop > 0.001; note.scale.setScalar(Math.max(0.001, drop));
        const push = s.k(2, 1.6, 4.8);
        W.drift = 0.02 * (1 - push);                                  // 推到底時鏡頭要鎖住，便條才剛好鋪滿
        L.alpha = 1 - s.k(2, 3.4, 4.2);                               // 字幕在便條鋪滿之前退場
      },
    };
  },
});
