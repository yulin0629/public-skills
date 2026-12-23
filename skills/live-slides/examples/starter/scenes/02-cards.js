// Declarative slide: header + cards. No update() needed.
Deck.scene({
  id: 'cards', title: '卡片', enterWith: 'wipe',
  notes: ['三張卡片依序出現。', '第二拍補上指令列。'],
  create(ctx) {
    ctx.bg('aurora', { colors: ['#0a0c11', '#1d3a7a', '#4b2a7a'], intensity: 0.9 });
    const L = ctx.layer();
    const h = Deck.kit.header(L, { kicker: 'KIT · CARDS', title: '用 `Deck.kit.cards` 排出等寬卡片', sub: '文字太長會自動縮小，不會溢出卡片。' });
    Deck.kit.cards(L, [
      { tag: '01', title: '宣告式進場', body: '每個元件用 `in: { beat, at }` 說明第幾拍、第幾秒出現。', tone: 'accent' },
      { tag: '02', title: '可倒退', body: ['按上一步會倒著播', '不必寫任何還原邏輯'], tone: 'good' },
      { tag: '03', title: '行內標記', body: '支援 `code`、**粗體**、{warn:指定顏色}。', tone: 'warn' },
    ], { y: h.bottom + 20, h: 420, beat: 0, at: 0.5 });
    Deck.kit.command(L, 'node scripts/build.mjs ./my-deck', { x: 120, y: 860, w: 900, beat: 1 });
  },
});
