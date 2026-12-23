Deck.scene({
  id: 'map', title: '心智圖與終端機', enterWith: 'dissolve',
  notes: ['樹狀圖：先出主枝。', '再展開細項。', '終端機打字。'],
  create(ctx) {
    ctx.bg('dots', { colors: ['#0a0c11', '#27407a', '#5b9dff'], focus: [0.15, 0.5] });
    const L = ctx.layer();
    const M = Deck.kit.mindmap(L, { root: '店長', branches: [
      { label: '進貨', children: ['選品', '下訂', '驗收'] },
      { label: '排班', children: ['早班', '晚班', '假日支援'] },
      { label: '客服', children: ['回覆訊息', '處理退貨', '整理常見問題'] },
    ] }, { y: 120, h: 520, beat: 0, childBeat: 1 });
    Deck.kit.terminal(L, ['$ cd my-project', '$ npm run dev', 'server ready · port 3000', { t: '> 開啟首頁', color: 'accent' }], { x: 120, y: 680, w: 1100, h: 330, title: 'zsh', beat: 2 });
    Deck.kit.placeholder(L, '螢幕錄影待補', { x: 1280, y: 680, w: 520, h: 330, beat: 2, hint: 'assets/demo.png' });
    return { update(s) { L.cam.zoom = 1 + 0.04 * s.k(1, 0, 1.2); void M; } };
  },
});
