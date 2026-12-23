// Cover: particles assemble into the title word, then the real title rises.
Deck.scene({
  id: 'cover', title: '封面', enterWith: 'fade',
  notes: ['開場：粒子聚成標題。', '按下一步，副標出現。'],
  post: { bloom: 0.9, vignette: 0.45, grain: 0.04 },
  create(ctx) {
    ctx.bg('stars', { colors: ['#05060a', '#cfe0ff', '#1b2a5c'] });
    const P = ctx.particles({ count: 7000, size: 5, colors: ['accent', 'accent2'] });
    P.shape('cloud', Deck.points.cloud(P.count)).shape('word', Deck.points.text(P.count, 'DECK', { width: 2.9 })).shape('ring', Deck.points.ring(P.count, 0.95));
    const L = ctx.layer();
    const title = L.text('會動的簡報，不只是投影片', { x: 960, y: 800, size: 64, font: 'bold', align: 'center', valign: 'middle', in: { beat: 0, at: 1.6, dur: 1.2 } });
    L.text('每一頁是一個場景 · 每一下是一拍', { x: 960, y: 890, size: 30, color: 'dim', align: 'center', valign: 'middle', in: { beat: 1, at: 0.1, dur: 0.9, style: 'fade' } });
    return {
      update(s) {
        // beat 0: cloud -> word (first 2 s). beat 1: word -> ring.
        if (!s.on(1)) P.morph('cloud', 'word', s.k(0, 0.2, 2.2));
        else P.morph('word', 'ring', s.k(1, 0, 1.6));
        title.y = 800 + 20 * s.k(1, 0, 1);
      },
    };
  },
});
