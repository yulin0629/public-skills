// 論點：規則只有一條，聽眾要照著做。  文字處理：保留文字（要抄下來、照著做的三行），一拍出一行。
// 轉場：上一頁的便條鋪滿畫面後，這一頁用同一個顏色當底，淡入即可接上。
Deck.scene({
  id: 'rule', title: '每週五，拆三塊', enterWith: 'fade',
  notes: [
    '規則是每週五下午，每個人從那一疊裡拆三塊。第一塊，拆最舊的那一件。',
    '第二塊，拆這一週最常被別人問到的那一件。',
    '第三塊，挑一件十分鐘內做得完的。三塊加起來不超過一小時。',
  ],
  post: { bloom: 0, vignette: 0.12, grain: 0.02 },
  create(ctx) {
    const M = Deck.my;
    ctx.bg('solid', { colors: [M.NOTE] });
    const L = ctx.layer();
    L.text('每週五下午，拆三塊', { x: 200, y: 150, size: 104, font: 'black', color: M.INK, in: { beat: 0, at: 0.8, dur: 0.9 } });
    L.path(Deck.path.line(200, 310, 1720, 310), { width: 5, color: M.INK, in: { beat: 0, at: 1.3, dur: 0.8 } });
    const ROWS = ['最舊的那一件', '這週最常被問的那一件', '十分鐘內做得完的那一件'];
    ROWS.forEach((t, i) => {
      const y = 400 + i * 180, at = i === 0 ? 2.0 : 0.2;
      L.text(String(i + 1), { x: 200, y, size: 120, font: 'black', color: M.INK, in: { beat: i, at, dur: 0.5, style: 'drop' } });
      L.text(t, { x: 340, y: y + 22, size: 84, font: 'bold', color: M.INK, in: { beat: i, at: at + 0.3, dur: 0.9 } });
    });
  },
});
