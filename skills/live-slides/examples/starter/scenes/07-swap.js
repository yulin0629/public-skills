// Swapping content inside one slide: kit `out`, and whole layers with { in } / { out }.
Deck.scene({ id: 'swap', title: '同頁換內容', enterWith: 'push', notes: ['先給三張卡片。', '卡片退場，換成對照。', '下半部整層換成數字與流動的線。'],
create(ctx) {
  ctx.bg('grid', { intensity: .6 });
  const L = ctx.layer();
  Deck.kit.header(L, { kicker: 'OUT + LAYER SWAP', title: '同一頁換內容' });
  Deck.kit.cards(L, [{ title: '訂單量', body: '每天 120 筆' }, { title: '通路', body: '4 個平台' }, { title: '報表', body: '每月 10 份以上' }], { y: 240, h: 300, beat: 0, out: 1 });
  Deck.kit.compare(L, { left: { label: 'BEFORE', title: '手動處理', items: ['容易漏單', '對帳要一小時'] }, right: { label: 'AFTER', title: '自動化', items: ['即時同步', '對帳一鍵完成'] } }, { y: 240, h: 300, beat: 1, rightBeat: 1 });
  const A = ctx.layer({ out: 2 }), B = ctx.layer({ in: 2 });
  Deck.kit.bullets(A, [{ text: '想到才做', marker: 'cross' }, { text: '先定流程', marker: 'check' }], { y: 600, size: 44 });
  Deck.kit.stat(B, { from: 184, value: 118, format: (v) => { const m = Math.round(v); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }, label: '平均等待時間' }, { x: 500, y: 760, size: 150, color: 'good', beat: 2 });
  const line = B.path(Deck.path.curveH(1000, 600, 1800, 900), { width: 3, color: 'dim', in: { beat: 2, at: 0.2, dur: 0.8 } });
  Deck.kit.pulse(B, line, { count: 4, size: 12, color: 'accent', speed: 0.3 });
  Deck.kit.pulse(B, line, { size: 18, color: 'warn', progress: (s) => s.k(2, 0, 1.5) });
} });
