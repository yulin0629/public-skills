// Architecture diagram: you place the boxes, edges attach themselves; `pulse` shows data moving.
Deck.scene({ id: 'graph', title: '架構圖', enterWith: 'pushUp', notes: ['核心與第一條入口。', '另外兩條入口接上來。', '輸出與相依服務。'],
create(ctx) {
  ctx.bg('aurora', { colors: ['#070b10','#1a5a7a','#2a7a55'], intensity: .7 });
  const L = ctx.layer();
  Deck.kit.header(L, { kicker: 'GRAPH + PULSE', title: '三個入口，**{accent:一個}服務**就夠', sub: '方塊位置自己排，連線會自動接到方塊邊緣。' });
  Deck.kit.graph(L, {
    nodes: [
      { id: 'web',  label: '網頁介面', sub: '登入後才能用', x: 120, y: 340, w: 420, h: 130 },
      { id: 'pr',   label: '排程工作',   sub: '每小時執行一次', x: 120, y: 520, w: 420, h: 130, beat: 1 },
      { id: 'a2a',  label: '合作夥伴 API',   sub: '需要金鑰', x: 120, y: 700, w: 420, h: 130, beat: 1 },
      { id: 'core', label: 'OrderService',  mono: true, tone: 'good', filled: true, x: 900, y: 500, w: 460, h: 150 },
      { id: 'done', label: 'completed', mono: true, tone: 'good', x: 1500, y: 340, w: 300, h: 100, beat: 2 },
      { id: 'cancel', label: 'canceled', mono: true, tone: 'bad', x: 1500, y: 720, w: 300, h: 100, beat: 2 },
      { id: 'below', label: '設定檔', x: 980, y: 820, w: 300, h: 100, beat: 2 },
    ],
    edges: [
      { from: 'web', to: 'core' },
      { from: 'pr',  to: 'core', label: '202 Accepted', pulse: true },
      { from: 'a2a',  to: 'core' },
      { from: 'core', to: 'done', tone: 'good', dash: true },
      { from: 'core', to: 'cancel', tone: 'bad' },
      { from: 'below', to: 'core', label: 'config' },
    ],
  }, { beat: 0, size: 30 });
} });
