// 封面：演完之後是一張完整的靜態畫面（暖場時會停在這裡）。
Deck.scene({
  id: 'cover', title: '封面', enterWith: 'fade', beats: [{ dur: 4.5 }],
  notes: ['開場白寫在這裡。'],
  create(ctx) {
    const { G } = Deck.my, L = Deck.my.page(ctx, 0);
    L.text('把一件事{accent:講清楚}，', { x: 150, y: 250, size: 120, font: 'bold', color: G.ink, in: { beat: 0, at: 0.4, dur: 1.0 } });
    L.text('而不是把字塞滿。', { x: 150, y: 410, size: 120, font: 'bold', color: G.ink, in: { beat: 0, at: 0.9, dur: 1.0 } });
    L.path(Deck.path.line(152, 610, 1200, 610), { width: 5, color: G.ink, in: { beat: 0, at: 1.6, dur: 0.9 } });
    L.text('講者姓名', { x: 150, y: 650, size: 56, font: 'bold', color: G.ink, markup: false, in: { beat: 0, at: 2.2, dur: 0.7 } });
    Deck.my.pill(L, '日期與時間', { x: 150, y: 760, w: 300, in: { beat: 0, at: 2.8 } });
    return {};
  },
});
