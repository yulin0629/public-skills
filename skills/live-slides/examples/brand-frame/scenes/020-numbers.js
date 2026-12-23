// 一拍一個重點：橫條在 update() 裡依進度成長，倒退鍵會自動反向。
Deck.scene({
  id: 'numbers', title: '一拍只講一件事', enterWith: 'pan', beats: [{ dur: 5.5 }, { dur: 5 }],
  notes: ['第一拍的完整講稿：畫面上只有一句字幕，數字的來龍去脈在這裡講。', '第二拍的完整講稿。'],
  create(ctx) {
    const { G } = Deck.my, Ez = Deck.ease, L = Deck.my.page(ctx, 0);
    L.text('一拍只講一件事', { x: 150, y: 112, size: 60, font: 'bold', color: G.ink, markup: false, in: { beat: 0, at: 0.3, dur: 0.9 } });
    const D = [['做法 A', 42, G.pOrange], ['做法 B', 68, G.pOrange], ['新做法', 91, G.pBlue]], X0 = 420, PX = 12;
    L.path(Deck.path.line(X0, 250, X0, 700), { width: 3, color: G.line, in: { beat: 0, at: 0.6, dur: 0.6 } });
    const bars = D.map(([name, v, fill], i) => {
      const y = 280 + i * 140, at = 1.2 + i * 0.6, last = i === 2;
      L.text(name, { x: 150, y: y + 40, size: 44, font: 'bold', color: G.ink, valign: 'middle', markup: false, in: { beat: last ? 1 : 0, at: last ? 0.2 : at - 0.3, dur: 0.5 } });
      const bar = L.rect({ x: X0, y, w: 2, h: 80, radius: 16, fill, stroke: G.ink, strokeWidth: 4, in: false });
      L.text(String(v), { x: X0 + v * PX + 20, y: y + 40, size: 52, font: 'monoBold', color: last ? G.blue : G.ink, valign: 'middle', markup: false, in: { beat: last ? 1 : 0, at: (last ? 0.6 : at) + 0.9, dur: 0.4, style: 'rise' } });
      return { bar, beat: last ? 1 : 0, at: last ? 0.6 : at, len: v * PX };
    });
    Deck.my.caption(L, '舊做法最多到 {bad:68}。', 0, 3.6);
    Deck.my.caption(L, '新做法到 {good:91}。', 1, 2.4, true);
    return { update(s) { for (const b of bars) { const k = s.k(b.beat, b.at, b.at + 1.0, Ez.io3); b.bar.w = Math.max(2, b.len * k); b.bar.alpha = k > 0.001 ? 1 : 0; } } };
  },
});
