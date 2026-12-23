// 畫布場景：整份是一個連續鏡頭。分三層：全景（外框包住全部）→ 章（一個章節方塊）→ 頁（方塊裡的一頁）。
const P = Deck.pages, TRAVEL = 1.8, HOP = 6.0;                              // TRAVEL：章內走到下一頁；HOP：換章（退到全景、走進下一章）
const CHAPS = [{ no: '01', title: '為什麼', color: '#cfe3ff', pages: ['why'], note: '先看問題。' }, { no: '02', title: '怎麼做', color: '#d4f1d9', pages: ['how', 'result'], note: '再看做法與結果。' }];
const pb = (name, tr) => P[name].beats.map((b, i) => ({ dur: b.dur + (i === 0 ? tr : 0) }));   // 頁面的第 0 拍加上鏡頭走過去的時間
const CB = CHAPS.map((c, ci) => [{ dur: ci === 0 ? 3.4 : HOP }, ...c.pages.flatMap((p) => pb(p, TRAVEL))]);
Deck.scene({
  id: 'canvas', title: '社區工具圖書館', enterWith: 'fade',
  beats: [{ dur: 3 }, ...CB.flat(), { dur: 4 }],
  notes: ['（全景）今天分兩段。', ...CHAPS.flatMap((c) => [c.note, ...c.pages.flatMap((p) => P[p].notes)]), '（回到全景）謝謝大家。'],
  // 按 N 的時間軸用：每一段從第幾拍開始、叫什麼、屬於哪一組
  marks: (() => { const m = [{ beat: 0, title: '全景', group: '開場' }]; let b = 1;
    CHAPS.forEach((c) => { const group = c.no + ' ' + c.title; m.push({ beat: b, title: '章節開場', group, color: c.color }); b++; c.pages.forEach((p) => { m.push({ beat: b, title: P[p].title, group, color: c.color }); b += P[p].beats.length; }); });
    m.push({ beat: b, title: '全景', group: '結尾' }); return m; })(),
  create(ctx) {
    const { C } = Deck.my, S = 4, WW = 1920 * S, WH = 1080 * S;             // 畫布是螢幕的 4 倍
    ctx.bg('solid', { colors: ['#f3f1ec'] });
    const L = ctx.layer({ world: true });                                  // world：比螢幕大的畫布，不做 1920x1080 的版面檢查
    // 一個外框包住整份簡報；全景那一格看起來就是一張有外框的投影片
    L.rect({ x: 80 * S, y: 80 * S, w: (1920 - 160) * S, h: (1080 - 160) * S, radius: 50 * S, fill: C.paper, stroke: C.ink, strokeWidth: 4 * S, z: -6 });
    L.text('社區工具圖書館', { x: 150 * S, y: 130 * S, size: 70 * S, font: 'bold', color: C.ink, in: false, raster: 0.4 });   // 只在全景讀的大字：降低解析度省貼圖
    // 章節方塊：編號與章名在上緣，下面留給這一章的頁面
    const tiles = CHAPS.map((c, i) => { const x = 150 * S + i * 820 * S, y = 460 * S, w = 760 * S, h = 430 * S;
      L.rect({ x, y, w, h, radius: 30 * S, fill: c.color, stroke: C.ink, strokeWidth: 3 * S, in: false });
      L.text(c.no, { x: x + 40 * S, y: y + 24 * S, size: 100 * S, font: 'bold', color: C.ink, in: false, raster: 0.5 });
      L.text(c.title, { x: x + 200 * S, y: y + 56 * S, size: 48 * S, font: 'bold', color: C.ink, in: false, raster: 0.5 });
      return { x, y, w, h }; });
    const glows = tiles.map((t) => L.rect({ x: t.x - 30, y: t.y - 30, w: t.w + 60, h: t.h + 60, radius: 30 * S + 30, stroke: C.hi, strokeWidth: 26, fill: null, in: false, z: -2 }));
    // 把頁面放進各章的方塊，並記下鏡頭依序要去的地方
    const PW = 1100, mounts = [], stops = []; let beat = 1;
    CHAPS.forEach((c, ci) => { const t = tiles[ci]; stops.push({ kind: 'tile', beat, ci, r: [t.x, t.y, t.w, t.h] }); beat++;
      c.pages.forEach((name, k) => { const m = Deck.mount(ctx, P[name], { x: t.x + 160 + k * (PW + 120), y: t.y + 760, w: PW, beat0: beat, travel: TRAVEL }); mounts.push(m); stops.push({ kind: 'page', beat, r: m.rect }); beat += P[name].beats.length; }); });
    const all = Deck.fit(0, 0, WW, WH), R = (st) => Deck.fit(st.r[0], st.r[1], st.r[0] + st.r[2], st.r[1] + st.r[3], st.kind === 'tile' ? 1.04 : 1);
    const cam = Deck.camKeys([
      { beat: 0, at: 0, v: all }, { beat: 1, at: 0, v: all },
      ...stops.flatMap((st, i) => { const to = R(st), prev = i ? R(stops[i - 1]) : all;
        if (st.kind === 'page') return [{ beat: st.beat, at: 0, v: prev }, { beat: st.beat, at: TRAVEL, v: to, ease: 'io2' }];                    // 走到這一頁，到了頁面才開始演
        if (i === 0) return [{ beat: st.beat, at: 2.6, v: to, ease: 'io2' }];                                                                       // 從全景走進第一章
        return [{ beat: st.beat, at: 0, v: prev }, { beat: st.beat, at: 2.3, v: all, ease: 'io2' }, { beat: st.beat, at: 3.3, v: all }, { beat: st.beat, at: HOP - 0.4, v: to, ease: 'io2' }]; }),   // 換章：退到全景，停一下，走進下一章
      { beat, at: 0, v: R(stops[stops.length - 1]) }, { beat, at: 3, v: all, ease: 'io2' },                                                         // 結尾回到全景
    ]);
    return { update(s) {
      const c = cam(s, L); for (const m of mounts) m.update(s, c);
      const pulse = 0.6 + 0.4 * Math.sin(s.t * 3);                          // 接下來要去的那一章亮起
      stops.forEach((st) => { if (st.kind === 'tile') glows[st.ci].alpha = pulse * (st.ci === 0 ? s.k(0, 1.6, 2.4) * (1 - s.k(st.beat, 1.6, 2.6)) : s.k(st.beat, 1.8, 2.4) * (1 - s.k(st.beat, HOP - 1.4, HOP - 0.4))); });
    } };
  },
});
