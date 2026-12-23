// engine.js：window.seek(T) 畫出影片第 T 秒的畫面。時間全部來自 timeline.js（由 build.mjs 依旁白產生）。
(() => {
  const TL = window.TL, K = window.K, C = K.C, sm = K.E.io, W = K.W, H = K.H, TALL = H >= W;
  const $ = (s) => document.querySelector(s);
  const N = (s) => s.replace(/[\s，。：；？！、「」『』（）《》〈〉…—,.?!:;()"'|｜-]/g, '');

  const errors = [];
  const fail = (m, when = '') => {
    if (errors.some((e) => e.startsWith(m))) return; // 同一個錯只記第一次
    errors.push(m + when);
    $('#err').textContent = errors.join('\n');
    $('#err').style.display = 'block';
    console.error(m);
  };

  // 錯在哪個場景檔的第幾行
  const where = (e) => {
    const m = /\/scenes\/([^/\s]+\.js):(\d+)/.exec(e.stack || '');
    return m ? '，' + m[1] + ' 第 ' + m[2] + ' 行' : '';
  };

  // 旁白裡某句話的秒數（從該場景開頭算）。先找唸出來的字，找不到再找字幕上的字。
  const phraseTime = (sc, phrase, nth = 0, end = false) => {
    const p = N(phrase);
    let from = 0, i = -1;
    for (let c = 0; c <= nth; c++) {
      i = p ? sc.said.indexOf(p, from) : -1;
      if (i < 0) break;
      from = i + 1;
    }
    if (i >= 0) return end ? sc.ce[i + p.length - 1] : sc.cs[i];
    let seen = 0;
    for (const b of sc.subs) {
      const s = N(b.text), j = p ? s.indexOf(p) : -1;
      if (j >= 0 && seen++ === nth) {
        return +(b.s + (b.e - b.s) * (end ? j + p.length : j) / s.length).toFixed(2);
      }
    }
    // 記下來但不中斷，這樣一次就能列出同一幕所有寫錯的句子
    fail(sc.id + '：旁白裡找不到「' + phrase + '」' + (nth ? '（第 ' + (nth + 1) + ' 次）' : ''), '。這一幕的旁白是「' + sc.subs.map((b) => b.text).join('') + '」');
    return 0;
  };

  const root = $('#cam');
  const scenes = TL.scenes.map((sc) => {
    const g = K.g(root, { opacity: 0 });
    g.style.visibility = 'hidden';
    const k = Object.create(K);
    k.id = sc.id;
    if (!sc.hud) k.TOP = 60; // 沒有標題列，上面也能用
    // 這一幕自己的底層，疊在 SVG 下面，跟著場景一起出現和淡出。想用什麼畫就放什麼
    let layer = null;
    k.html = (markup = '') => {
      if (!layer) {
        $('#layers').append(layer = document.createElement('div'));
        layer.style.visibility = 'hidden';
      }
      const d = document.createElement('div');
      d.innerHTML = markup;
      layer.append(d);
      return d;
    };
    // 滿版畫布，回傳繪圖環境。type：2d、webgl、webgl2
    k.canvas = (type = '2d', opt = {}) => {
      const c = document.createElement('canvas');
      [c.width, c.height] = [W, H];
      k.html().append(c);
      const x = c.getContext(type, type === '2d' ? opt : { preserveDrawingBuffer: true, ...opt });
      if (!x) throw new Error('開不了 ' + type + ' 畫布');
      return x;
    };
    k.layer = () => layer;
    k.dur = +(sc.e - sc.s).toFixed(2);
    k.T = (phrase, nth) => phraseTime(sc, phrase, nth); // 開始說這句話的秒數
    k.Tend = (phrase, nth) => phraseTime(sc, phrase, nth, true); // 說完這句話的秒數
    k.S = (key) => {
      const l = sc.lines.find((l) => l.k === String(key));
      if (!l) throw new Error('沒有旁白段落 ' + key);
      return l; // {k, s, e}
    };
    return { sc, g, k, def: (window.__SCENES || {})[sc.id], st: null, on: false };
  });

  // ---- 字卡（開場、章節、結尾）：深色底、大標、副標、章節清單
  const DARK = { bg: '#10201A', glow: '#163428', text: '#FFFFFF', soft: '#B4C6BE', dim: '#6F857B', acc: '#6FD0A6', ...(TL.theme.cover || {}) };
  const buildCard = (v) => {
    const { sc, g } = v, own = sc.list, chapters = own || TL.chapters, c = {}, x = TALL ? 80 : 142, z = TALL ? 1.35 : 1; // z：直式和方形的小字放大
    K.el(g, 'rect', { x: -40, y: -40, width: W + 80, height: H + 80, fill: DARK.bg });
    K.el(g, 'circle', { cx: W - 280, cy: H - 120, r: 560, fill: DARK.glow });
    const lines = String(sc.title || '').split('\n'), fit = Math.max(...lines.map((l) => K.tw(l, 100, 900)));
    const size = Math.min(104, 100 * (W - 2 * x) / Math.max(1, fit)), half = lines.length * size * 0.63;
    const sub = K.wrap(sc.sub || '', 40 * z, W - 2 * x, 500), subH = sc.sub ? sub.length * 40 * z * 1.35 : 0;
    const y = H * (chapters.length ? (W === H && subH ? 0.24 : 0.3) : 0.4), y2 = y + half + 60 + subH / 2;
    c.eye = K.text(g, x, y - half - 34, sc.kicker || '', { size: 30 * z, weight: 600, fill: DARK.acc, ls: '0.1em' });
    c.title = K.text(g, x - 4, y, sc.title || '', { size, weight: 900, fill: DARK.text, lh: 1.25 });
    c.bar = K.el(g, 'rect', { x, y: y + half + 24, width: 120, height: 8, rx: 4, fill: C.accM });
    c.sub = K.text(g, x, y2, sub.join('\n'), { size: 40 * z, lh: 1.35, weight: 500, fill: DARK.soft });
    // 章節放不下一欄就排兩欄
    const top = y2 + subH / 2 + (subH ? 56 * z : 76), room = H - (TALL ? 260 : 170) - top, cols = room / Math.max(1, chapters.length) < 58 * z ? 2 : 1;
    const step = Math.min(78 * z, room / Math.max(1, Math.ceil(chapters.length / cols)));
    const q = Math.min(z, step / 56); // 放不下時清單跟著縮小，圓圈才不會疊在一起
    c.chapters = chapters.map((name, i) => {
      const G = K.g(g), cy = top + Math.floor(i / cols) * step, cx = x + (i % cols) * (W - 2 * x) / 2, past = !own && chapters.indexOf(sc.chapter) > i, on = own || name === sc.chapter || sc.card === 'end';
      G._o = [cx, cy];
      K.el(G, 'circle', { cx: cx + 24 * q, cy, r: 24 * q, fill: on ? C.accM : 'none', stroke: on || past ? C.accM : DARK.dim, 'stroke-width': 3 });
      K.text(G, cx + 24 * q, cy + 1, String(i + 1), { size: 24 * q, weight: 800, anchor: 'middle', mono: true, fill: on ? DARK.bg : past ? DARK.acc : DARK.dim });
      K.text(G, cx + 70 * q, cy, name, { size: 34 * q, weight: on ? 800 : 600, fill: on || sc.card === 'open' ? DARK.text : past ? DARK.acc : DARK.dim });
      return G;
    });
    v.card = c;
  };
  const drawCard = (v, t) => {
    const c = v.card;
    K.show(c.eye, t, 0.1, null, { kind: 'fade' });
    K.show(c.title, t, 0.2, null, { kind: 'fade' });
    K.op(c.bar, 1);
    c.bar.setAttribute('width', (120 * K.E.out(K.seg(t, 0.5, 1.1))).toFixed(1));
    K.show(c.sub, t, 0.7, null, { kind: 'fade' });
    c.chapters.forEach((G, i) => K.show(G, t, 0.9 + i * 0.18, null, { kind: 'fade' }));
  };

  const build = async () => {
    for (const v of scenes) {
      if (v.sc.card) buildCard(v);
      if (!v.def) {
        if (!v.sc.card) K.text(v.g, W / 2, H / 2, v.sc.id + '　場景還沒做', { size: 60, weight: 900, fill: C.line, anchor: 'middle' });
        continue;
      }
      try {
        v.st = (await v.def.build(v.g, v.k)) || {};
      } catch (e) {
        fail(v.sc.id + ' build：' + e.message, where(e));
        v.def = null;
      }
    }
  };

  // 兩個場景用同一個 id，後面那個的遮罩、漸層會失效，而且看不出原因
  const sameId = () => {
    const seen = new Set();
    for (const e of root.querySelectorAll('[id]')) seen.has(e.id) ? fail('兩個場景用了同一個 id「' + e.id + '」，遮罩或漸層可能失效。id 前面加上 K.id') : seen.add(e.id);
  };

  const drawScene = (v, t) => {
    if (v.sc.card) drawCard(v, t);
    if (!v.def) return;
    const bad = (e) => fail(v.sc.id + ' draw：' + e.message, '（第 ' + t.toFixed(2) + ' 秒）' + where(e));
    try {
      const r = v.def.draw(v.st, t, v.k);
      return r && r.then ? r.catch(bad) : r;
    } catch (e) {
      bad(e);
    }
  };

  // 鏡頭：每段旁白期間慢慢推近 1.4%，下一段開始前回到原位
  const push = (sc, t) => {
    const L = sc.lines;
    for (let i = 0; i < L.length; i++) {
      const a = L[i].s, b = i + 1 < L.length ? L[i + 1].s : sc.e - sc.s;
      if (t >= a && t < b) return 1 + 0.014 * sm((t - a) / Math.max(0.5, b - a - 0.5)) * (1 - sm((t - (b - 0.5)) / 0.5));
    }
    return 1;
  };

  const last = scenes.at(-1);
  let hudKey = '', subKey = null;
  const vis = (v, on) => [v.g, v.k.layer()].forEach((e) => e && (e.style.visibility = on ? 'visible' : 'hidden'));
  // 畫出第 T 秒。draw 是 async 時回傳 Promise，等它完成才能截圖
  window.seek = (T) => {
    const i = Math.max(0, scenes.findLastIndex((v) => T >= v.sc.s)), cur = scenes[i], waits = [];
    // 換場：上一幕停在最後一格，下一幕在 0.4 秒內疊上去，中間不會露出空的底色
    const fi = i && !cur.sc.cut ? sm((T - cur.sc.s) / 0.4) : 1, prev = fi < 1 ? scenes[i - 1] : null;
    for (const v of scenes) {
      if (v !== cur && v !== prev) {
        if (v.drawn) vis(v, false);
        v.on = v.drawn = false;
        continue;
      }
      v.on = v === cur;
      v.drawn = true;
      vis(v, true);
      // 上一幕前半維持不透明，後半才退掉
      const a = (v === cur ? fi : 1 - sm(fi * 2 - 1)).toFixed(3);
      v.g.setAttribute('opacity', a);
      if (v.k.layer()) v.k.layer().style.opacity = a;
      waits.push(drawScene(v, +(v === cur ? T - v.sc.s : v.sc.e - v.sc.s - 1 / TL.fps).toFixed(4)));
    }
    // 場景自己的底色，從上一幕的顏色變到這一幕的
    const dark = (v) => v && (v.sc.card ? DARK.bg : v.def && v.def.bg), d = dark(cur), p = prev && dark(prev);
    $('#shade').style.opacity = (d ? (p || !prev ? 1 : fi) : p ? 1 - fi : 0).toFixed(3);
    if (d || p) $('#shade').style.background = d && p ? K.mix(p, d, fi) : d || p;
    // 標題列和來源的字換場時先淡出再淡入，不會兩份疊在一起
    const hold = Math.min(fi, cur === last || scenes[i + 1].sc.cut ? 1 : sm((cur.sc.e - T) / 0.3));
    const sc = cur.sc, t = T - sc.s, z = sc.card || (cur.def && cur.def.cam === false) || cur.k.layer() ? 1 : push(sc, t);
    root.setAttribute('transform', 'translate(' + W / 2 + ',' + H / 2 + ') scale(' + z.toFixed(5) + ') translate(' + -W / 2 + ',' + -H / 2 + ')');
    if (hudKey !== sc.id) {
      hudKey = sc.id;
      $('#chip b').textContent = sc.chapterNo || '';
      $('#chip span').textContent = sc.chapter || '';
      $('#chip').style.visibility = sc.chapter ? 'visible' : 'hidden';
      $('#kick').textContent = sc.kicker || '';
      $('#kick').style.left = $('#chip').offsetLeft + (sc.chapter ? $('#chip').offsetWidth + 18 : 0) + 'px';
      $('#ttl').textContent = sc.title || '';
      $('#note').textContent = sc.note || '';
      $('#note').className = sc.noteAt;
    }
    const o = sc.card || !sc.hud ? 0 : hold;
    $('#hud').style.opacity = o.toFixed(3);
    $('#note').style.opacity = (sc.card ? 0 : hold).toFixed(3); // 來源和「示意」不跟著標題列消失
    $('#ttl').style.transform = 'translateY(' + ((1 - sm(t / 0.6)) * 14).toFixed(2) + 'px)';
    if (window.DBG) $('#dbg').textContent = sc.id + '  t=' + t.toFixed(2);
    const b = TL.subs.find((b) => T >= b.s && T < b.e);
    if (b !== subKey) {
      subKey = b;
      $('#sub').textContent = b ? b.text : '';
    }
    $('#sub').style.visibility = b ? 'visible' : 'hidden';
    $('#prog').style.width = (T / TL.duration * W).toFixed(1) + 'px';
    return waits.some((w) => w && w.then) ? Promise.all(waits).then(() => T) : T;
  };

  // ---- 音效時間點：場景自己列的 sfx，加上每個物件進場的輕音（相隔至少 0.5 秒）
  window.cues = () => {
    const out = [];
    for (const v of scenes) {
      const base = v.sc.s, dur = v.sc.e - v.sc.s;
      if (v.sc.card) out.push({ name: 'whoosh', t: base + 0.05 });
      if (!v.def) continue;
      const own = [];
      try {
        for (const [name, t, gain = 0] of (v.def.sfx ? v.def.sfx(v.k) : [])) own.push({ name, t: base + t, gain: +gain || 0 });
      } catch (e) {
        fail(v.sc.id + ' sfx：' + e.message);
      }
      const seen = [];
      window.__showRec = (tin, kind) => seen.push([tin, kind]);
      drawScene(v, dur / 2);
      window.__showRec = null;
      let prev = -9;
      for (const [tin, kind] of seen.sort((a, b) => a[0] - b[0])) {
        const T = base + tin;
        if (kind === 'fade' || tin < 0.05 || tin > dur - 0.4 || T - prev < 0.5) continue;
        if (own.some((c) => Math.abs(c.t - T) < 0.6)) continue;
        own.push({ name: kind === 'pop' ? 'pop' : 'click', t: T, auto: true });
        prev = T;
      }
      out.push(...own);
    }
    return out.sort((a, b) => a.t - b.t).map((c) => ({ ...c, t: +c.t.toFixed(3) }));
  };

  // 這個元素目前的不透明度（連父層一起算）
  const shown = (e) => {
    let a = 1;
    for (let n = e; n && n !== root; n = n.parentNode) {
      if (n.style.display === 'none' || n.style.visibility === 'hidden') a = 0;
      a *= +(n.getAttribute('opacity') ?? 1);
    }
    return a;
  };

  // ---- 版面檢查：目前畫面上的字有沒有出界、互相重疊、太小、比外框寬
  window.inspect = () => {
    const out = [], items = [], card = scenes.some((v) => v.on && v.sc.card);
    const v = scenes.find((v) => v.on), top = card || !v || !v.sc.hud ? 40 : K.TOP - 8;
    const box = [W * 0.03, top, W * 0.97, K.BOTTOM + 18];
    for (const e of v ? v.g.querySelectorAll('text') : []) {
      if (!e.textContent.trim()) continue;
      if (shown(e) < 0.5) continue;
      const r = e.getBoundingClientRect(), name = '「' + e.textContent.slice(0, 16) + '」';
      if (r.width < 1) continue;
      const px = +e.getAttribute('font-size') * Math.hypot(e.getScreenCTM().a, e.getScreenCTM().b);
      if (px < 19.5) out.push(name + ' 字太小：' + px.toFixed(0) + 'px');
      if (!e.closest('[data-free]') && (r.left < box[0] || r.top < box[1] || r.right > box[2] || r.bottom > box[3])) out.push(name + ' 超出安全範圍');
      const boxes = [...e.parentNode.children].filter((n) => n.tagName === 'rect').map((n) => n.getBoundingClientRect());
      const cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
      const own = boxes.filter((b) => cx > b.left && cx < b.right && cy > b.top && cy < b.bottom).sort((a, b) => a.width - b.width)[0];
      if (own && !e.closest('[data-free]') && (r.left < own.left || r.right > own.right)) out.push(name + ' 比外框寬');
      items.push([r, name, px]);
    }
    const nt = $('#note');
    if (nt.textContent && +nt.style.opacity >= 0.5) items.push([nt.getBoundingClientRect(), '來源小字 note']);
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const [a, an] = items[i], [b, bn] = items[j];
        // 字的外框上下各有約 15% 是空的，先扣掉再算重疊
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom - a.height * 0.15, b.bottom - b.height * 0.15) - Math.max(a.top + a.height * 0.15, b.top + b.height * 0.15);
        if (w > 4 && h > 4) out.push(an + ' 和 ' + bn + ' 疊在一起');
      }
    }
    const rg = document.createRange();
    rg.selectNodeContents($('#sub'));
    const sb = rg.getBoundingClientRect();
    if (TL.captions !== 'none' && (sb.width > W * 0.93 || sb.height > (TL.captions === 'band' ? $('#sub').offsetHeight : TALL ? 180 : 90))) out.push('字幕太長：' + $('#sub').textContent);
    if (!card && $('#ttl').scrollWidth > $('#ttl').offsetWidth) out.push('標題太長：' + $('#ttl').textContent);
    return out;
  };

  // ---- 瀏覽器預覽：直接打開 build/scene.html#play
  const preview = () => {
    const a = document.createElement('audio'), stage = $('#stage');
    a.src = TL.preview;
    a.controls = true;
    a.style.cssText = 'position:fixed;left:0;bottom:0;width:100%;height:44px;z-index:20';
    document.body.append(a);
    document.documentElement.style.cssText = document.body.style.cssText = 'width:100vw;height:100vh;background:#000';
    const fit = () => {
      const s = Math.min(innerWidth / W, (innerHeight - 44) / H);
      stage.style.transformOrigin = '0 0';
      stage.style.transform = 'translate(' + (innerWidth - W * s) / 2 + 'px,0) scale(' + s + ')';
    };
    addEventListener('resize', fit);
    fit();
    const tick = () => {
      window.seek(Math.min(a.currentTime, TL.duration - 0.001));
      requestAnimationFrame(tick);
    };
    tick();
  };

  const fonts = ['500', '700', '900'].map((w) => document.fonts.load(w + ' 20px "NEV Sans"', '旁白').catch(() => 0));
  window.ready = Promise.all(fonts).then(() => document.fonts.ready).then(async () => {
    await build();
    sameId();
    await window.seek(0);
    if (location.hash === '#play') preview();
    return true;
  });
  window.errors = errors;
  // 沒有畫面的場景，和場景檔裡對不上 video.json 的 id
  const ids = TL.scenes.map((s) => s.id), stray = Object.keys(window.__SCENES || {}).filter((id) => !ids.includes(id));
  window.blank = scenes.filter((v) => !v.sc.card && !v.def).map((v) => v.sc.id);
  window.stray = stray;
  // 最關鍵的一刻（可以有好幾個）：在哪一幕、整支片的第幾秒
  window.moments = () => [TL.moment || {}].flat().map((m) => {
    if (!m.scene || m.at === undefined || !m.see) return { msg: 'video.json 還沒定最關鍵的一刻：加上 "moment": { "scene": "場景 id", "at": "旁白那句話", "see": "觀眾會看到或聽到什麼" }' };
    const v = scenes.find((v) => v.sc.id === m.scene);
    if (!v) return { msg: 'moment.scene「' + m.scene + '」不是任何場景 id' };
    if (!v.def) return { msg: 'moment 在 ' + m.scene + '，那一幕只有文字。最關鍵的一刻要畫出來或讓人聽到' };
    const t = typeof m.at === 'number' ? m.at : phraseTime(v.sc, m.at);
    return { id: m.scene, T: v.sc.s + t, end: v.sc.e, see: m.see };
  });
  // 哪些場景用了自己的底層（裡面的字，版面檢查看不到）
  window.layered = () => scenes.filter((v) => v.k.layer()).map((v) => v.sc.id);
  // 畫面上正在顯示的秒數（「1.9 秒」），用來檢查跑得和真實時間一不一樣
  window.clocks = () => {
    const v = scenes.find((v) => v.on), all = v ? [...v.g.querySelectorAll('text')] : [], out = [];
    if (/示意|縮時|加速|快轉|倍速|非實際/.test((v?.sc.note || '') + all.filter((e) => shown(e) >= 0.5).map((e) => e.textContent).join())) return [];
    all.forEach((e, i) => {
      const s = e.textContent.trim(), near = /^-?[\d.]+$/.test(s) && [...e.parentNode.children].some((n) => n !== e && n.tagName === 'text' && /^(秒|s|sec)$/.test(n.textContent.trim()));
      const m = near ? [0, s] : /(?:^|[^\d.])(\d+(?:\.\d+)?)\s*秒/.exec(s);
      if (m && shown(e) >= 0.5) out.push([i, +m[1], s]);
    });
    return out;
  };
  // 只有文字的字卡佔片長多少
  window.cardShare = TL.scenes.filter((s, i) => s.card && !scenes[i].def).reduce((n, s) => n + s.e - s.s, 0) / scenes[scenes.length - 1].sc.e;
  // 電腦有沒有中文字型：有字的話，不同的字畫出來不一樣；沒有的話每個字都是同一個方框
  window.hasFont = (pair = '國語') => {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    c.width = c.height = 48;
    const [a, b] = [...pair].map((ch) => {
      x.clearRect(0, 0, 48, 48);
      x.font = '40px ' + getComputedStyle(document.body).fontFamily;
      x.fillText(ch, 2, 40);
      return x.getImageData(0, 0, 48, 48).data.join();
    });
    return a !== b;
  };
})();
