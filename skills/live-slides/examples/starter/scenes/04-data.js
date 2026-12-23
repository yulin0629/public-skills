Deck.scene({
  id: 'data', title: '數字與圖表', enterWith: 'zoom',
  notes: ['長條長出來，最後一根是重點。', '大數字數上去。'],
  create(ctx) {
    ctx.bg('gradient', { colors: ['#0a0c11', '#16306b', '#0f5a4a'] });
    const L = ctx.layer();
    Deck.kit.header(L, { kicker: 'KIT · BARS + STAT', title: '數字要會動' });
    Deck.kit.bars(L, [{ label: 'Q1', value: 374 }, { label: 'Q2', value: 370 }, { label: 'Q3', value: 363 }, { label: 'Q4', value: 383 }],
      { x: 120, y: 280, w: 980, h: 660, min: 340, max: 390, highlight: 3, beat: 0, at: 0.5 });
    Deck.kit.stat(L, { value: 20, prefix: '+', suffix: ' 件', label: '比上一季多' }, { x: 1480, y: 520, size: 150, color: 'accent', beat: 1 });
  },
});
