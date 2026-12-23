// 流程圖是畫出來的：線沿路徑描出、節點 pop、圓點沿線流動。
Deck.scene({
  id: 'flow', title: '把流程畫出來', enterWith: 'pan', beats: [{ dur: 5.5 }, { dur: 5 }],
  notes: ['第一拍講稿：三個節點依序長出來。', '第二拍講稿：資料沿線流動。'],
  create(ctx) {
    const { G } = Deck.my, U = Deck.util, Ez = Deck.ease, L = Deck.my.page(ctx, 1);
    L.text('把流程畫出來', { x: 150, y: 176, size: 60, font: 'bold', color: G.ink, markup: false, in: { beat: 0, at: 0.3, dur: 0.9 } });
    const N = [['輸入', G.pOrange, 150], ['處理', '#ffffff', 730], ['輸出', G.pBlue, 1310]], Y = 420, BW = 460, BH = 170;
    N.forEach(([t, fill, x], i) => {
      const at = 0.9 + i * 0.9;
      L.rect({ x, y: Y, w: BW, h: BH, radius: 30, fill, stroke: G.ink, strokeWidth: 4, in: { beat: 0, at, dur: 0.5, style: 'pop' } });
      L.text(t, { x: x + BW / 2, y: Y + BH / 2, size: 64, font: 'bold', color: G.ink, align: 'center', valign: 'middle', markup: false, in: { beat: 0, at: at + 0.2, dur: 0.4, style: 'fade' } });
      if (i) L.path(Deck.path.line(x - 116, Y + BH / 2, x - 8, Y + BH / 2), { width: 6, color: G.ink, arrow: 26, in: { beat: 0, at: at - 0.3, dur: 0.4 } });
    });
    const rail = L.path(Deck.path.line(150 + BW / 2, Y + BH + 60, 1310 + BW / 2, Y + BH + 60), { width: 3, color: G.line, dash: 10, gap: 10, in: { beat: 1, at: 0.2, dur: 0.8 } });
    const dots = [0, 1, 2, 3].map(() => L.rect({ x: 0, y: 0, w: 28, h: 28, radius: 14, fill: G.blue, stroke: G.ink, strokeWidth: 3, in: false }));
    Deck.my.caption(L, '三個步驟，{accent:一個一個}出現。', 0, 3.8);
    Deck.my.caption(L, '資料自己{good:流過去}。', 1, 2.4, true);
    return {
      update(s) {
        const on = s.k(1, 0.8, 1.4, Ez.lin);
        dots.forEach((d, i) => { const t = (s.t * 0.18 + i / dots.length) % 1, p = rail.pointAt(t); d.x = p.x - 14; d.y = p.y - 14; d.alpha = on * U.clamp(t * 10, 0, 1) * U.clamp((1 - t) * 10, 0, 1); });
      },
    };
  },
});
