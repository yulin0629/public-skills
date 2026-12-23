// 頁面定義：和一般場景同樣的寫法（自己的 1920x1080 座標、自己的拍號），只是存進 Deck.pages，之後由畫布場景放上去。
// 放上畫布時 ctx.canvas 是 true：不要畫每頁各自的外框與標誌。
const { C } = Deck.my;
const sheet = (ctx) => { const L = ctx.layer(); if (ctx.canvas) L.rect({ x: -60, y: -60, w: 2040, h: 1200, radius: 60, fill: C.paper, stroke: C.ink, strokeWidth: 6, z: -6 }); return L; };   // 比頁面略大的白紙：鏡頭對準這頁時看不到邊

Deck.pages.why = { title: '買了只用一次', beats: [{ dur: 4 }, { dur: 5 }], notes: ['電鑽平均一年用不到幾次。', '一條街上卻有好幾支。'],
  create(ctx) { const L = sheet(ctx);
    L.text('買了只用一次', { x: 150, y: 120, size: 84, font: 'bold', color: C.ink, in: false });   // 頁標題不設進場：鏡頭走過來的途中就看得到，不會是一片空白
    const bars = [0, 1, 2, 3, 4].map((i) => L.rect({ x: 150 + i * 330, y: 760, w: 250, h: 1, radius: 14, fill: C.a, stroke: C.ink, strokeWidth: 5 }));
    L.text('一條街，五支電鑽。', { x: 150, y: 860, size: 72, font: 'bold', color: C.ink, in: { beat: 1, at: 3.2, dur: 0.9 } });
    return { update(s) { bars.forEach((b, i) => { const k = s.k(1, 0.3 + i * 0.4, 1.0 + i * 0.4, Deck.ease.io3), h = 380 * k; b.h = Math.max(1, h); b.y = 760 - h; b.alpha = k > 0.001 ? 1 : 0; }); } }; } };

Deck.pages.how = { title: '借用三步驟', beats: [{ dur: 6 }], notes: ['預約、取件、歸還。'],
  create(ctx) { const L = sheet(ctx);
    L.text('借用三步驟', { x: 150, y: 120, size: 84, font: 'bold', color: C.ink, in: false });   // 頁標題不設進場：鏡頭走過來的途中就看得到，不會是一片空白
    ['線上預約', '到站取件', '七天內歸還'].forEach((t, i) => { const x = 150 + i * 560, at = 1.0 + i * 1.2;
      L.rect({ x, y: 420, w: 480, h: 220, radius: 40, fill: C.b, stroke: C.ink, strokeWidth: 5, in: { beat: 0, at, dur: 0.5, style: 'pop' } });
      L.text((i + 1) + '  ' + t, { x: x + 240, y: 530, size: 64, font: 'bold', color: C.ink, align: 'center', valign: 'middle', in: { beat: 0, at: at + 0.2, dur: 0.4, style: 'fade' } });
      if (i < 2) L.path(Deck.path.line(x + 490, 530, x + 550, 530), { width: 6, color: C.ink, arrow: true, in: { beat: 0, at: at + 0.6, dur: 0.4 } }); });
    return {}; } };

Deck.pages.result = { title: '一年後', beats: [{ dur: 5 }], notes: ['一年借出 412 次。'],
  create(ctx) { const L = sheet(ctx);
    L.text('一年後', { x: 150, y: 120, size: 84, font: 'bold', color: C.ink, in: false });   // 頁標題不設進場：鏡頭走過來的途中就看得到，不會是一片空白
    L.text('412', { x: 150, y: 330, size: 360, font: 'bold', color: C.ink, in: { beat: 0, at: 1.0, dur: 1.0 } });
    L.text('次借出', { x: 860, y: 560, size: 96, font: 'bold', color: C.dim, in: { beat: 0, at: 1.8, dur: 0.8 } });
    return {}; } };
