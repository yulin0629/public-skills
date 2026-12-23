Deck.scene({
  id: 'flow', title: '流程與對照', enterWith: 'push',
  notes: ['流程節點一個一個出現。', '對照：左邊是問題。', '右邊是解法。'],
  create(ctx) {
    ctx.bg('grid', { colors: ['#07080c', '#3a6cff', '#8a5cff'], intensity: 0.8 });
    const L = ctx.layer();
    Deck.kit.header(L, { kicker: 'KIT · FLOW + COMPARE', title: '流程會自己畫出箭頭' });
    Deck.kit.flow(L, ['讀內容', { label: '分鏡', sub: '每頁一個畫面比喻' }, '寫場景', { label: '截圖自檢', tone: 'good' }], { y: 250, h: 130, beat: 0, at: 0.6 });
    Deck.kit.compare(L, {
      left: { label: 'BEFORE', title: '一頁塞滿條列', items: ['聽眾讀字，不聽你講', '沒有節奏'] },
      right: { label: 'AFTER', title: '一拍只給一個重點', items: ['畫面跟著口白推進', '轉場呼應內容'] },
    }, { y: 450, h: 500, beat: 1, rightBeat: 2 });
  },
});
