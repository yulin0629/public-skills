const FLOOR = `uniform vec3 uCam; uniform vec2 uView; uniform float uEve;
vec3 vor(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),h=hash22(i+g); vec2 r=g+h-f; float d=max(abs(r.x*.8+r.y*.6),abs(r.y*.8-r.x*.6))+.35*length(r); if(d<a){ b=a; a=d; id=i+g; } else if(d<b) b=d; } return vec3(b-a,hash12(id+3.1),hash12(id+7.7)); }
vec3 chip(float h){ return h<.26?vec3(.66,.69,.69):h<.46?vec3(.80,.66,.55):h<.62?vec3(.60,.68,.62):h<.70?vec3(.40,.42,.45):h<.86?vec3(.98,.97,.94):vec3(.83,.76,.62); }
void main(){ vec2 w=uCam.xy+(vUv-.5)*vec2(uView.x,-uView.y)/uCam.z; float far=smoothstep(.35,.8,uCam.z);
 vec3 c=vec3(.935,.918,.882); c*=.975+.05*fbm(w*.0021);
 vec3 a=vor(w/21.), b=vor(w/8.+31.); float px=1./uCam.z;
 float py=mod(w.y+110.,1300.)-110., cov=(1.-smoothstep(-1240.,-1080.,w.x))*(1.-smoothstep(560.,680.,py)), row=(1.-smoothstep(-1860.,-1800.,w.x));
 float calm=1.-max(max(.8*(1.-smoothstep(235.,300.,py)),.55*smoothstep(660.,760.,py)),.8*max(cov*step(w.x,-300.),row));
 float m1=smoothstep(.16,.16+.06*px,a.x)*step(a.y,.42), m2=smoothstep(.2,.2+.16*px,b.x)*step(b.y,.4);
 c=mix(c,chip(b.z),m2*.20*mix(.6,1.,far)*calm); c=mix(c,chip(a.z)*(.95+.1*vnoise(w*.16)),m1*.30*mix(.7,1.,far)*calm);
 vec2 j=abs(mod(w-vec2(1010.,-110.)+vec2(1100.,650.),vec2(2200.,1300.))-vec2(1100.,650.)); 
 float br=1.-smoothstep(2.6,2.6+px,min(abs(mod(w.x+140.+1100.,2200.)-1100.),abs(mod(w.y+110.+650.,1300.)-650.))); c=mix(c,vec3(.72,.60,.38)+.14*vnoise(w*.05),br*.8);
 vec2 s=(vUv-.5)*vec2(uAsp,1.); float gl=exp(-pow((s.x*.8+s.y*.6-.25+uCam.x*.00006)*2.4,2.)); c+=gl*.035*(1.-uEve); 
 o=vec4(c,1.); }`;
const LIGHT = `uniform vec3 uCam; uniform vec2 uView; uniform float uEve,uSun,uLamp; uniform vec4 uL0;
void main(){ vec2 w=uCam.xy+(vUv-.5)*vec2(uView.x,-uView.y)/uCam.z; float y=mod(w.y+110.,1300.)-110.;
 float u=w.x-y*.72-uSun; float f=mod(u,1100.); float e=10.+max(0.,y-280.)*.03;
 float pane=mod(f,250.); float win=smoothstep(60.-e,60.+e,f)*(1.-smoothstep(810.-e,810.+e,f)); float mul=smoothstep(7.-e*.5,7.+e*.5,abs(pane-60.)); win*=mix(.35,1.,mul);
 float hb=smoothstep(5.-e*.4,5.+e*.4,abs(y-640.)); win*=mix(.4,1.,hb); win*=smoothstep(262.-e,262.+e,y)*(1.-smoothstep(1000.-e*1.5,1000.+e*1.5,y));
 vec2 q=vec2(w.x*.9-w.y*.5,w.y)*.0052+vec2(sin(uTime*.35)*.05,uTime*.018); float leaf=smoothstep(.50,.62,fbm(q)+.05*sin(uTime*.5+w.x*.003)); win*=1.-.55*leaf*step(.45,hash11(floor(u/1100.)+floor((w.y+110.)/1300.)*7.+2.));
 vec3 sh=mix(vec3(.885,.902,.945),vec3(.80,.75,.85),uEve), li=mix(vec3(1.05,1.022,.96),vec3(1.07,.92,.77),uEve);
 vec2 d=(w-uL0.xy)/uL0.zw; float lamp=uLamp*exp(-pow(dot(d,d),1.6)*1.2); vec3 m=mix(mix(sh,li,win),vec3(1.1,1.05,.94),lamp); o=vec4(m,1.); }`;

Deck.scene({
  id: 'floor', title: '急診等候，時間花在哪裡',
  beats: [4.2, 7.6, 4.8, 5.6, 8.9, 5.4, 8.8, 8, 4.4, 5].map((dur) => ({ dur })),
  marks: [{ beat: 0, title: '封面' }, { beat: 1, title: '平均等 142 分鐘' }, { beat: 2, title: '95 分鐘在等檢驗結果' }, { beat: 4, title: '送得慢：30 分鐘收一次' }, { beat: 6, title: '氣送管：95 降到 38' }, { beat: 7, title: '現在 85 分鐘' }, { beat: 8, title: '下一步是晚班' }],
  notes: [
    '各位主管好。今天用六分鐘，講一件病人每天都在問的事：為什麼要等這麼久。我們從一位病人走進急診開始看。',
    '急診病人平均等 142 分鐘才看到醫師。地上這條膠帶，一格就是一分鐘，一共 142 格。這是病人從進門到見到醫師，實際走過的時間。',
    '時間花在哪裡？我們跟著 60 位病人從頭走一遍。畫面上這 60 個人，最後都停在同一段。',
    '這一段就是等檢驗結果。142 分鐘裡有 95 分鐘在等它，紅色蓋住的都是。長條是照分鐘數畫的，不代表每位病人的先後順序。',
    '那麼，檢驗為什麼要等這麼久？檢體不是做得慢，是送得慢。採好的檢體放在架上，每 30 分鐘才收一次件。越早採好的，等得越久。畫面上每一條紅線，就是一支檢體在原地等的時間。這張是示意圖，每支檢體的採好時間不是實測數字。',
    '下一個 30 分鐘，同樣的事再來一次。檢體不是做得慢，時間耗在等人來收。',
    '所以我們改掉的就是這一段。採完就走氣送管，採一支、送一支，檢體不再排隊等推車。報告一份份回來，等報告的時間，從 95 分鐘降到 38 分鐘。地上淺色的痕跡是原本的長度，少了 57 分鐘。',
    '回到一開始那條 142 分鐘。把剛才少掉的那 57 分鐘鋪上來，正好就是這一段。現在病人平均 85 分鐘就看到醫師。',
    '整理一下：看到醫師，從 142 分鐘降到 85 分鐘；等報告，從 95 分鐘降到 38 分鐘。第三條是晚班，先留空。',
    '下一步是晚班。謝謝各位。',
  ],
  create(ctx) {
    const M = Deck.my, { lerp, clamp, rng } = Deck.util, E = Deck.ease, V3 = Deck.THREE.Vector3, V2 = Deck.THREE.Vector2, V4 = Deck.THREE.Vector4;
    const BLUE = '#2766b8', RED = '#dd4427', GREEN = '#16886a', INK = '#1c2a3a';
    const uni = () => ({ uCam: new V3(0, 0, 1), uView: new V2(1920, 1080), uEve: 0 });
    const floor = ctx.shader(FLOOR, uni());
    const deco = ctx.layer({ world: true }), mid = ctx.layer({ world: true });
    const light = ctx.shader(LIGHT, { ...uni(), uSun: 0, uLamp: 0, uL0: new V4(0, 0, 1, 1) }, { blend: 'multiply' });   // multiplies what lies under it, so colours stay clean
    const over = ctx.layer({ world: true }), near = ctx.layer({ world: true });
    // page origins: a 2 x 2 loop, plus the cover on the left where the deck also ends
    const P = { c: [-2200, 0], a: [0, 0], b: [0, 1300], s: [2200, 1300], t: [2200, 0] };
    const PPM = 11, X0 = 120, BH = 96, BY = 560;
    const full = (p, dx = 0, dy = 0, z = 1) => Deck.fit(p[0] + dx, p[1] + dy, p[0] + dx + 1920 / z, p[1] + dy + 1080 / z);

    // ------------------------------------------------ page furniture
    const page = (p, n, title, source, from, at, to, o = {}) => { const inn = (v) => at == null ? false : { beat: from, ...v }, out = to == null ? null : { beat: to, at: 0.7, dur: 0.5, style: 'fade' };
      deco.text(title, { x: p[0] + 120, y: p[1] + (o.y ?? 78), size: o.size || 84, font: 'black', color: 'ink', maxWidth: 1700, in: inn({ at, dur: 1, style: 'rise', stagger: 0.55 }), out });
      if (source) deco.text(source, { x: p[0] + 124, y: p[1] + (o.sy ?? 192), size: 40, font: 'bold', color: 'dim', in: inn({ at: at + 0.45, dur: 0.5, style: 'fade' }), out });
      if (n) deco.text(String(n), { x: p[0] + 1800, y: p[1] + 1004, size: 40, font: 'bold', color: 'ink', align: 'right', in: inn({ at, dur: 0.4, style: 'fade' }), out });
    };
    page(P.c, 1, '急診等候，\n時間花在哪裡', '醫院季會', 0, null, 4, { size: 150, y: 120, sy: 520 });
    page(P.a, 2, '急診病人平均等 142 分鐘才看到醫師', '1 格 = 1 分鐘', 1, 1.0, 4);
    page(P.b, 3, '142 分鐘裡，有 95 分鐘在等檢驗結果', '跟著 60 位病人走一遍。長條依分鐘數畫，不代表先後順序', 2, 1.0);
    page(P.s, 4, '檢體不是做得慢，是送得慢', '示意：一列是一支檢體，紅線是採好之後在等的時間', 4, 1.1);
    page(P.t, 5, '採完就走氣送管，等報告從 95 分鐘降到 38 分鐘', '1 格 = 1 分鐘', 6, 0.9, null, { size: 76 });
    page(P.a, 6, '現在平均 85 分鐘看到醫師', '1 格 = 1 分鐘', 7, 1.5);
    page(P.c, 7, '下一步是晚班', '', 8, 1.0);
    const big = (p, x, y, s, color, from, at, to, size = 290) => deco.text([{ t: s, size, font: 'black', color }, { t: ' 分鐘', size: size * 0.27, font: 'bold', color }], { x: p[0] + x, y: p[1] + y, in: { beat: from, at, dur: 0.75, style: 'pop', stagger: 0.25 }, out: to == null ? null : { beat: to, at: 0.7, dur: 0.4, style: 'fade' } });
    const lab = (p, x, y, s, o = {}) => deco.text(s, { x: p[0] + x, y: p[1] + y, size: 34, font: 'bold', color: 'dim', ...o });

    // ------------------------------------------------ worn guide lines that link the pages
    const guide = (pts, col) => { deco.path(Deck.path.poly(pts, 90), { width: 20, color: col, in: false }); deco.path(Deck.path.poly(pts, 90), { width: 2, color: 'rgba(255,255,255,.4)', in: false }); };
    guide([[-5200, 900], [-300, 900], [-60, BY + BH / 2], [110, BY + BH / 2]], '#7fa3cf');
    guide([[-5200, 934], [-190, 934], [-190, 1300 + 408 + BH / 2], [110, 1300 + 408 + BH / 2]], '#e29a86');
    guide([[-5200, 968], [-230, 968], [-230, 1192], [2060, 1192], [2060, 500], [2320, 500]], '#8dbfae');

    // ------------------------------------------------ tapes on the floor
    const ghostA = M.tape(deco, X0, BY, BH, '#ffffff', { ghost: true, len: 142 * PPM });
    const tapeA = M.tape(deco, X0, BY, BH, BLUE, { ppm: PPM });
    const BB = 1300 + 408, tapeB = M.tape(deco, X0, BB, BH, BLUE, { ppm: PPM, len: 142 * PPM });
    const RX = X0 + 47 * PPM, tapeR = M.tape(deco, RX, BB, BH, RED, { ppm: PPM });
    const TX = P.t[0] + X0, TY = 604, ghostT = M.tape(deco, TX, TY, BH, '#ffffff', { ghost: true, len: 95 * PPM }), tapeT = M.tape(deco, TX, TY, BH, RED, { ppm: PPM, len: 95 * PPM });
    const C0 = X0 + 85 * PPM, strip = M.tape(deco, C0, BY, BH, RED, { ppm: PPM, off: 85 });   // the 57 red minutes from page 5, laid over blue minutes 85 to 142
    // axis under page 2 and page 6
    [30, 60, 90, 120].forEach((v, i) => deco.text(String(v), { x: X0 + v * PPM, y: BY + BH + 12, size: 34, font: 'bold', color: 'dim', align: 'center', in: { beat: 1, at: 2.95 + i * 0.83, dur: 0.3, style: 'fade' } }));
    // a number that rides under the end of its tape and counts the visible ticks
    const rider = (p, y, color, first) => { const say = (n) => [{ t: String(n), size: 290, font: 'black', color }, { t: ' 分鐘', size: 78, font: 'bold', color }], e = deco.text(say(first), { x: p[0] + X0, y: p[1] + y, align: 'right', in: false }), W = e.width; let cur = first;
      return (edge, n, alpha = 1) => { n = Math.round(n); if (n !== cur) { cur = n; e.set(say(n)); } e.x = Math.max(p[0] + X0 + W, edge); e.alpha = alpha; }; };
    const numA = rider(P.a, 690, BLUE, 142), numT = rider(P.t, 720, RED, 95);
    const was = (p, y, a, end) => { const e = deco.text([{ t: '原本 ', size: 52, font: 'bold' }, { t: a, size: 130, font: 'black' }], { x: end, y: p[1] + y, color: '#5d6670', align: 'right', in: false }); e.alpha = 0; return e; };
    const wasA = was(P.a, 850, '142', X0 + 142 * PPM), wasT = was(P.t, 880, '95', TX + 95 * PPM);
    const word = (s, x, y, color) => { const e = deco.text(s, { x, y, size: 60, font: 'black', color, align: 'center', in: false }); e.alpha = 0; return e; };
    const ago = word('原本', X0 + 142 * PPM - 760, 872, '#5d6670'), lessT = word('少 57 分鐘', TX + 67.5 * PPM, TY + 10, RED), on57 = word('57 分鐘', X0 + 114.5 * PPM, BY + 10, '#ffffff'), lessA = word('少 57 分鐘', X0 + 115.5 * PPM, BY + 10, RED);
    big(P.b, 112, 590, '95', RED, 3, 3.5, null, 240);
    lab(P.b, 122, 866, '等檢驗結果', { size: 52, font: 'bold', color: RED, in: { beat: 3, at: 3.8, dur: 0.6 } });
    lab(P.b, RX + 4, 952, '60 位病人', { size: 60, font: 'black', color: INK, in: { beat: 2, at: 2.5, dur: 0.6 } });
    lab(P.b, X0 + 2, 350, '其他', { size: 38, in: { beat: 3, at: 1.2, dur: 0.5, style: 'fade' } });
    lab(P.b, 47 * PPM + X0 + 2, 350, '等檢驗結果', { size: 38, color: RED, in: { beat: 3, at: 1.2, dur: 0.5, style: 'fade' } });
    // ------------------------------------------------ props
    const seat = [];
    const sitters = (px, py, list, seed) => list.forEach((i, n) => { const o = { ...M.look(seed + n), legs: true, arms: 'lap', bag: 0 }, h = M.person(mid, 0.72, o, { feet: false, shade: 0.75 }); seat.push({ h, x: px + 82 + i * 104, y: py + 86, n: seed + n }); });
    const coverSeat = M.chairs(mid, -2200 + 1090, 560, 6); sitters(-2200 + 1090, 560, [0, 1, 3, 5], 40);
    M.chairs(mid, 560, 296, 9); sitters(560, 296, [1, 2, 4, 7, 8], 60);
    // doctor's desk
    const desk = (x, y, kind) => mid.sprite(260, 380, (c, W, H) => { c.translate(20, 20); c.save(); c.filter = 'blur(12px)'; M.rr(c, 24, 34, 180, 300, 16, 'rgba(26,34,66,.42)'); c.restore();
      const g = c.createLinearGradient(0, 0, 180, 300); g.addColorStop(0, kind === 'wood' ? '#e3c69c' : '#ffffff'); g.addColorStop(1, kind === 'wood' ? '#b88f5e' : '#c3cdd2'); M.rr(c, 0, 0, 180, 300, 14, g);
      if (kind === 'wood') { const r = rng(9); for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(110,66,30,${0.05 + r() * 0.12})`; c.lineWidth = 0.6 + r() * 1.6; const xx = r() * 180; c.beginPath(); c.moveTo(xx, 4); c.bezierCurveTo(xx + r() * 14 - 7, 100, xx + r() * 14 - 7, 200, xx + r() * 8 - 4, 296); c.stroke(); } }
      M.rr(c, 4, 3, 172, 4, 2, 'rgba(255,255,255,.6)');
      if (kind === 'wood') { M.rr(c, 26, 60, 78, 104, 6, '#39434f'); M.rr(c, 30, 64, 44, 96, 3, '#5d6b79'); for (let a = 0; a < 4; a++) for (let b = 0; b < 8; b++) M.rr(c, 33 + a * 10, 67 + b * 11.5, 8, 9, 2, '#28313b'); M.rr(c, 100, 56, 8, 112, 3, '#9fd0ea');
        c.save(); c.translate(120, 210); c.rotate(-0.18); M.rr(c, -46, -34, 70, 92, 2, '#fbfaf5'); c.fillStyle = '#a9b2ba'; for (let i = 0; i < 7; i++) c.fillRect(-38, -24 + i * 11, 34 + (i * 17) % 20, 3); c.restore(); M.el(c, 146, 46, 17, 17, '#ffffff'); M.el(c, 146, 46, 12, 12, '#6d4327'); }
      if (kind === 'port') { M.rr(c, 40, 96, 134, 108, 18, '#33404c'); M.rr(c, 46, 100, 122, 94, 14, '#dfe7ea'); M.el(c, 72, 124, 8, 8, GREEN); M.rr(c, 92, 116, 58, 16, 4, '#9ad4c2'); M.rr(c, 128, 130, 52, 40, 10, '#1f2a33'); for (let i = 0; i < 3; i++) M.rr(c, 24 + i * 46, 236, 36, 44, 6, ['#e8d9b0', '#cddde6', '#e3bcae'][i]); }
      if (kind === 'lab') { M.el(c, 92, 72, 56, 56, '#8d9aa3'); M.el(c, 90, 69, 52, 52, '#eef2f3'); M.el(c, 90, 69, 34, 34, '#4a5762'); for (let i = 0; i < 8; i++) M.el(c, 90 + Math.cos(i * 0.785) * 24, 69 + Math.sin(i * 0.785) * 24, 5.5, 5.5, ['#c7384a', '#7c57a6', '#d9a42b', '#3f86b8'][i % 4]); M.el(c, 90, 69, 7, 7, '#cdd6da'); M.rr(c, 0, 130, 60, 40, 8, '#1f2a33'); }
      M.skin(c, W, H, { grain: 0.05, light: 0.12 }); }, { x, y, in: false });
    desk(1712, 664, 'wood');
    // potted plants, blurred, close to the camera
    const plant = (x, y, s, seed, blur) => near.sprite(700, 700, (c) => { c.translate(350, 350); c.scale(s, s); if (blur) c.filter = `blur(${blur}px)`; const r = rng(seed);
      const leaf = (a, l, w, col) => { c.save(); c.rotate(a); const g = c.createLinearGradient(40, -w, l, w); g.addColorStop(0, Deck.util.mixColor(col, '#0e2a24', 0.4)); g.addColorStop(0.6, col); g.addColorStop(1, Deck.util.mixColor(col, '#fff6d0', 0.35)); c.beginPath(); c.moveTo(16, 0); c.bezierCurveTo(l * 0.35, -w, l * 0.8, -w * 0.8, l, 0); c.bezierCurveTo(l * 0.8, w * 0.8, l * 0.35, w, 16, 0); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(235,250,215,.4)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(20, 0); c.lineTo(l * 0.93, 0); c.stroke(); c.lineWidth = 1; for (let k = 0.25; k < 0.9; k += 0.12) for (const q of [-1, 1]) { c.beginPath(); c.moveTo(l * k, 0); c.lineTo(l * (k + 0.1), q * w * 0.55 * Math.sin(k * 3.1)); c.stroke(); } c.restore(); };
      for (let i = 0; i < 11; i++) leaf(i * 0.571 + r() * 0.3, 230 + r() * 60, 46 + r() * 16, '#2f6b52'); for (let i = 0; i < 9; i++) leaf(i * 0.698 + r() * 0.4, 160 + r() * 40, 38, '#4c8f63'); for (let i = 0; i < 6; i++) leaf(i * 1.047 + r() * 0.4, 90 + r() * 25, 24, '#86b86d'); }, { x: x - 350, y: y - 350, in: false, raster: 0.7 });
    const plants = [plant(-2200 + 1850, 90, 1.05, 3, 3), plant(2030, 300, 0.8, 5, 2), plant(-70, 2330, 0.95, 8, 3), plant(4170, 2280, 1.05, 11, 3), plant(4180, 1010, 0.85, 14, 2)];

    // ------------------------------------------------ page 3: sixty patients
    const crowd = Array.from({ length: 60 }, (_, i) => { const r = rng(i * 31 + 7), c = i % 15, q = Math.floor(i / 15); return { h: M.person(mid, 0.52, M.look(i + 100), { raster: 1.2, shade: 0.7 }), x: RX + 46 + c * 70 + (r() - 0.5) * 16, y: 1300 + 592 + q * 102 + (r() - 0.5) * 14, d: q * 0.1 + (c % 2) * 0.13 + rng(c + 5)() * 0.12, ph: r() * 6, a: (r() - 0.5) * 0.7, w: r() }; });
    // ------------------------------------------------ actors
    const hero = M.person(mid, 0.86, { seed: 5, hair: '#2f2622', cloth: '#e0a03a', skin: '#e8b996', arms: 'push', bag: '#3f5a78' }, { raster: 1.8 });
    const heroW = M.person(mid, 0.86, { seed: 5, hair: '#2f2622', cloth: '#e0a03a', skin: '#e8b996', bag: '#3f5a78' }, { raster: 1.8 });
    const DOC = { seed: 9, hair: '#23211f', cloth: '#f7f9fa', skin: '#e2b08c', coat: true }, doc = M.person(mid, 0.86, DOC), docP = M.person(mid, 0.86, { ...DOC, arms: 'push' });
    const NUR = { seed: 12, hair: '#3a2c26', cloth: '#2f9a8c', skin: '#edc3a2', cap: '#8fd0c4' }, nurB = M.person(mid, 0.6, { ...NUR, arms: 'push' }), nurT = M.person(mid, 0.86, { ...NUR, arms: 'push' }), nurS = M.person(mid, 0.78, { ...NUR, seed: 20, cap: 0, bun: true, hair: '#4a3728', arms: 'push' }), nurN = M.person(mid, 0.8, { ...NUR, arms: 'push' });
    const rollA = M.roll(mid, BY, BH, BLUE), rollB = M.roll(mid, BB, BH, RED), rollT = M.roll(mid, TY, BH, RED);
    const dia = (left) => 34 + 62 * Math.sqrt(clamp(left / 142));
    const setRoll = (r, x, d, len, a) => { r.x = x; r.d = d; r.rot = -len / 44; r.alpha = a; };

    // ------------------------------------------------ page 4: samples wait for the trolley
    const SX = P.s[0] + 140, SPM = 17, SY = P.s[1] + 322, RP = 86, caps = ['#7c57a6', '#c7384a', '#3f86b8', '#d9a42b', '#4f9d69', '#7c57a6'], when = [[2, 11, 6, 20, 15, 25], [35, 33, 43, 38, 50, 55]];
    const RY = SY + 6 * RP - 22, tm = (m) => SX + m * SPM;
    deco.rect({ x: SX, y: RY, w: 60 * SPM, h: 5, fill: INK, in: false });
    for (let m = 0; m <= 60; m += 5) deco.rect({ x: tm(m) - 1.5, y: RY - (m % 30 ? 12 : 0), w: m % 30 ? 3 : 5, h: m % 30 ? 12 : 22, fill: INK, in: false });
    [0, 30, 60].forEach((m) => { deco.text(m ? `${m} 分` : '0', { x: tm(m) - (m ? 20 : 0), y: RY + 26, size: 38, font: 'bold', color: 'ink', align: 'center' }); if (m) { deco.path([[tm(m), SY - 48], [tm(m), RY]], { width: 4, color: INK, dash: 14, gap: 10, in: false }); deco.text('收件', { x: tm(m) - 14, y: SY - 76, size: 38, font: 'bold', color: 'ink', align: 'right' }); } });
    const trails = when.map((w, c) => w.map((m, i) => { deco.rect({ x: SX, y: SY + i * RP - 1, w: 0, h: 2, in: false }); return M.tape(deco, tm(m), SY + i * RP - 13, 26, RED); }));
    const sweep = deco.rect({ y: SY - 24, x: 0, w: 5, h: 6 * RP + 4, fill: RED, in: false });
    const cart = M.cart(mid), porter = M.person(mid, 0.86, { seed: 31, hair: '#1b2029', cloth: '#5b7fa8', skin: '#dba582', arms: 'push' });
    const tubeSh = when.map((w) => w.map(() => mid.sprite(170, 80, (c) => { c.filter = 'blur(8px)'; M.rr(c, 22, 22, 122, 32, 16, 'rgba(26,34,66,.5)'); }, { in: false })));
    const tubes = when.map((w, c) => w.map((m, i) => M.tube(mid, caps[(i + c * 2) % 6], c * 9 + i)));
    big(P.s, 1394, 470, '30', RED, 4, 5.6, null, 236); lab(P.s, 1404, 752, '才收一次件', { size: 60, color: RED, in: { beat: 4, at: 6.0, dur: 0.7 } });

    // ------------------------------------------------ page 5: pneumatic tube overhead
    const px = P.t[0], PY = 392, PX0 = px + 300, PX1 = px + 1600, PL = PX1 - PX0;
    const slips = Array.from({ length: 5 }, (_, i) => M.slip(mid, i));   // under the lab desk until they are printed
    lab(P.t, 1290, 730, '報告', { size: 44, font: 'black', color: INK, in: { beat: 6, at: 4.4, dur: 0.5 } });
    desk(px + 130, PY - 170, 'port'); desk(PX1 - 20, PY - 170, 'lab');
    const pipeSh = mid.sprite(PL + 80, 150, (c, W) => { c.filter = 'blur(9px)'; M.rr(c, 30, 30, W - 60, 74, 10, 'rgba(26,34,66,.26)'); c.filter = 'blur(6px)'; c.globalCompositeOperation = 'destination-out'; M.rr(c, 30, 56, W - 60, 16, 8, 'rgba(0,0,0,.75)'); c.globalCompositeOperation = 'source-over'; c.filter = 'blur(5px)'; for (let x = 40; x < W; x += 322) M.rr(c, x, 26, 34, 84, 8, 'rgba(26,34,66,.4)'); }, { x: PX0 - 6, y: PY + 24, in: false });
    const capSh = Array.from({ length: 5 }, () => mid.sprite(220, 110, (c) => { c.filter = 'blur(10px)'; M.rr(c, 30, 30, 150, 46, 20, 'rgba(20,40,50,.5)'); }, { in: false }));
    const pipeBack = over.sprite(PL + 40, 100, (c, W) => { const g = c.createLinearGradient(0, 10, 0, 86); g.addColorStop(0, 'rgba(120,170,170,.62)'); g.addColorStop(0.16, 'rgba(225,242,240,.38)'); g.addColorStop(0.55, 'rgba(206,230,228,.26)'); g.addColorStop(0.86, 'rgba(150,196,194,.42)'); g.addColorStop(1, 'rgba(70,120,124,.72)'); M.rr(c, 20, 10, W - 40, 76, 6, g); }, { x: PX0 - 20, y: PY - 48, in: false });
    const labS = [];
    const capsule = Array.from({ length: 5 }, (_, i) => over.sprite(170, 70, (c) => { c.translate(6, 6); M.rr(c, 16, 4, 126, 50, 20, 'rgba(240,250,248,.7)'); M.rr(c, 40, 18, 74, 22, 11, '#8c1722'); M.rr(c, 100, 15, 20, 28, 5, caps[i]); M.rr(c, 58, 17, 24, 24, 2, '#f8f6ef'); for (const x of [0, 128]) { const g = c.createLinearGradient(0, 0, 0, 58); g.addColorStop(0, '#6fd0b2'); g.addColorStop(0.4, GREEN); g.addColorStop(1, '#0a4a3a'); M.rr(c, x, 0, 30, 58, 9, g); } M.rr(c, 20, 8, 118, 7, 3, 'rgba(255,255,255,.8)'); }, { in: false }));
    const pipeTop = over.sprite(PL + 40, 100, (c, W) => { const g = c.createLinearGradient(0, 10, 0, 86); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.17, 'rgba(255,255,255,.1)'); g.addColorStop(0.22, 'rgba(255,255,255,.85)'); g.addColorStop(0.31, 'rgba(255,255,255,.7)'); g.addColorStop(0.36, 'rgba(255,255,255,.05)'); g.addColorStop(0.8, 'rgba(255,255,255,0)'); g.addColorStop(0.88, 'rgba(255,255,255,.4)'); g.addColorStop(0.94, 'rgba(255,255,255,0)'); M.rr(c, 20, 10, W - 40, 76, 6, g);
      for (let x = 18; x < W; x += 322) { const h = c.createLinearGradient(0, 4, 0, 94); h.addColorStop(0, '#8b989f'); h.addColorStop(0.25, '#ffffff'); h.addColorStop(0.55, '#aab6bc'); h.addColorStop(1, '#55636c'); M.rr(c, Math.min(x, W - 46), 4, 34, 90, 7, h); c.fillStyle = 'rgba(30,45,55,.35)'; c.fillRect(Math.min(x, W - 46) + 9, 6, 2, 86); c.fillRect(Math.min(x, W - 46) + 23, 6, 2, 86); } }, { x: PX0 - 20, y: PY - 48, in: false });
    over.sprite(210, 130, (c, W, H) => { c.save(); c.filter = 'blur(6px)'; M.rr(c, 20, 26, 168, 86, 14, 'rgba(26,34,66,.4)'); c.restore(); const g = c.createLinearGradient(0, 12, 0, 104); g.addColorStop(0, '#f4f8f9'); g.addColorStop(0.5, '#c4ced3'); g.addColorStop(1, '#7d8b93'); M.rr(c, 14, 14, 172, 88, 14, g); M.rr(c, 14, 26, 16, 64, 5, '#26323c'); M.rr(c, 26, 19, 150, 5, 2, 'rgba(255,255,255,.85)'); M.rr(c, 62, 44, 84, 28, 8, 'rgba(35,55,66,.18)'); M.el(c, 160, 58, 7, 7, '#16886a'); M.skin(c, W, H, { grain: 0.05, light: 0.1 }); }, { x: PX1 - 34, y: PY - 58, in: false });   // housing the capsules run into
    const drawn = Array.from({ length: 5 }, (_, i) => M.tube(mid, caps[i], 50 + i)), done = Array.from({ length: 5 }, (_, i) => M.tube(mid, caps[i], 50 + i));
    const shots = [1.9, 3.55, 3.95, 4.3, 4.6], fly = [1.3, 0.6, 0.5, 0.45, 0.45], grab = [0.8, 0.4, 0.35, 0.3, 0.3], slide = 0.5, land = shots.map((a, i) => a + fly[i] + 0.1 + slide), share = [0.26, 0.2, 0.18, 0.18, 0.18];

    // ------------------------------------------------ page 7: what is done, what is next
    const EP = 9.4, EX = P.c[0] + 360, EH = 104, rows = [300, 500, 700].map((y) => P.c[1] + y);
    const ev = [['看到醫師', 142, 85, BLUE], ['等報告', 95, 38, RED]].map(([t, a, b, col], i) => {
      const inn = (at) => ({ beat: 8, at: at + i * 0.35, dur: 0.5 });
      deco.text(t, { x: P.c[0] + 120, y: rows[i] + 24, size: 46, font: 'bold', color: 'ink', in: inn(1.1) });
      const g = M.tape(deco, EX, rows[i], EH, '#ffffff', { ghost: true, len: a * EP }), tp = M.tape(deco, EX, rows[i], EH, col, { ppm: EP });
      deco.text([{ t: String(b), size: 108, font: 'black', color: col }, { t: ' 分鐘', size: 44, font: 'bold', color: col }], { x: EX + b * EP + 26, y: rows[i] - 22, in: { ...inn(2.2), style: 'pop', stagger: 0.2 } });
      deco.text(`原本 ${a}`, { x: EX + a * EP - 24 + (i ? 0 : 0), y: rows[i] + 26, size: 42, font: 'bold', color: 'dim', align: 'right', in: { ...inn(1.9), style: 'fade' } });
      return { g, tp, b, i };
    });
    deco.text('晚班', { x: P.c[0] + 120, y: rows[2] + 24, size: 46, font: 'bold', color: 'ink', in: { beat: 8, at: 1.8, dur: 0.5 } });
    const dash = (pts) => deco.path(pts, { width: 6, color: INK, dash: 26, gap: 16, in: false }), SR = EX + 142 * EP, sy = [rows[2] + 2, rows[2] + EH - 2];
    const slot = sy.map((y) => dash([[SR, y], [EX, y]])), ends = [SR, EX].map((x) => dash([[x, sy[0]], [x, sy[1]]]));
    const rollN = M.roll(mid, rows[2] + 4, EH - 8, BLUE);

    // ------------------------------------------------ camera
    const cam = Deck.camKeys([
      { beat: 0, at: 0, v: Deck.fit(-2200 + 14, 20, -2200 + 1882, 1070.75) }, { beat: 0, at: 3.7, v: full(P.c), ease: 'io2' },
      { beat: 1, at: 0, v: full(P.c) }, { beat: 1, at: 1.7, v: full(P.a), ease: 'io3' },
      { beat: 2, at: 0, v: full(P.a) }, { beat: 2, at: 1.7, v: full(P.b), ease: 'io3' },
      { beat: 4, at: 0, v: full(P.b) }, { beat: 4, at: 1.8, v: full(P.s), ease: 'io3' },
      { beat: 6, at: 0, v: full(P.s) }, { beat: 6, at: 1.7, v: full(P.t), ease: 'io3' },
      { beat: 7, at: 0.3, v: full(P.t) }, { beat: 7, at: 1.9, v: full(P.a), ease: 'io2' },
      { beat: 8, at: 0, v: full(P.a) }, { beat: 8, at: 1.7, v: full(P.c), ease: 'io3' },
    ]);
    const walk = (x) => x / 26;
    const off = (h) => h.place(-9000, 0, 0, 0, 0, 0);

    return { update(s) {
      const c = cam(s, deco, mid), v = [ctx.view.w, ctx.view.h], t = s.t;
      for (const [L, k] of [[over, 1.03], [near, 1.1]]) { L.cam.zoom = c.zoom * k; L.cam.x = c.x; L.cam.y = c.y; }
      // the overhead pipe must meet its two stations, so its parallax is anchored on page 5
      over.cam.zoom = c.zoom; over.cam.x = lerp(px + 960, c.x, 1.06); over.cam.y = lerp(540, c.y, 1.06);
      const eve = s.k(9, 0.3, 3.0, E.io2), uCam = [c.x, c.y, c.zoom];
      floor.set({ uCam, uView: v, uEve: eve });
      light.set({ uCam, uView: v, uEve: eve, uSun: 180 * s.k(0, 0, 6.5, E.lin) + 260 * s.k(1, 1.6, 6.4, E.lin) + 120 * s.k(7, 1.9, 7.4, E.lin) - 260 * eve, uLamp: s.k(9, 2.2, 2.9, E.out3) * (1 - 0.35 * Math.exp(-Math.pow((s.at(9) - 2.42) * 16, 2))), uL0: [P.c[0] + 860, rows[2] + 50, 900, 260] });
      plants.forEach((p, i) => { p.rotation = 0.02 * Math.sin(t * 0.6 + i); });
      const closing = s.on(4); coverSeat.alpha = closing ? 0 : 1;
      seat.forEach((o) => { const hide = o.x < -200 && closing; o.h.place(o.x, o.y, Math.PI / 2 + 0.05 * Math.sin(t * 0.5 + o.n * 1.7), 0, 0, hide ? 0 : 1); });

      // cover, page 2: one patient lays down 142 minutes
      const hold = (d) => d / 2 + 64;                                              // arm's length between a person and the roll they push
      const c0 = s.k(0, 0, 3.6, E.out2), lay = M.push(s, 1, 2.1, 6.0, 142 * PPM), go = s.k(1, 0, 1.6, E.io2), len = lay.k * 142 * PPM + lay.ov;
      const inF = s.on(7), back = M.push(s, 7, 3.75, 6.1, -57 * PPM);
      if (go < 1 && !inF) { const x = lerp(-2200 - 60, -2200 + 760, c0) + go * (X0 - hold(96) + 2200 - 760), y = 905 - E.io2(clamp((x + 420) / 400)) * (905 - BY - BH / 2);   // turns up only after the chairs
         heroW.place(x, y, -0.12 * Math.sin(go * 3.14), walk(x), Math.max(1 - s.k(0, 3.1, 3.6, E.lin), clamp(go * 20) * clamp((1 - go) * 20))); off(hero); }
      else if (inF) { const m = s.k(7, 3.9, 6.3, E.lin), x = lerp(180, C0 - 118, M.glide(m, 0.15, 0.3, 0.1)); heroW.place(x, BY + BH / 2, 0, walk(x), clamp(Math.min(m, 1 - m) * 9)); off(hero); }
      else { off(heroW); hero.place(X0 + len - lay.ov * 0.6 - hold(dia(142 - len / PPM)) + lay.back, BY + BH / 2, lay.tilt, walk(len + lay.back), lay.amt); }
      const wind = (n) => 4 + 96 * Math.sqrt(clamp(n / 142));                       // a roll that holds n minutes
      const lA = inF ? (142 - 57 * back.k) * PPM + back.ov : len, wA = wind(57 * back.k);
      tapeA.len = lA; ghostA.alpha = inF ? 1 : 0;
      if (inF) setRoll(rollA, X0 + lA, wA, lA, back.k > 0.002 ? 1 : 0); else setRoll(rollA, X0 + len, dia(142 - len / PPM), len, 1);
      numA(X0 + lA, inF ? 142 - 57 * back.k : 142 * lay.k, inF ? 1 : s.k(1, 2.0, 2.3, E.lin));
      wasA.alpha = clamp((back.k - 0.72) * 6); ago.alpha = inF ? 1 - clamp(back.k * 25) : 0; lessA.alpha = s.k(7, 6.1, 6.5, E.lin);
      // page 5 -> 6: the red roll is shoved off page 5, runs onto the blue tape and unrolls from 142 down to exactly 85
      const run = s.k(7, 0.42, 1.6, E.lin), un = 1 - Math.pow(1 - s.k(7, 1.6, 3.0, E.lin), 2);
      strip.len = Math.min(57 * PPM, X0 + lA - C0); strip.from = (1 - un) * 57 * PPM; strip.alpha = un > 0 && back.k < 1 ? 1 : 0;
      on57.alpha = s.k(7, 2.25, 2.45, E.lin) * (1 - clamp((back.k - 0.24) * 14));
      // doctor: looks up when the patient arrives; on page 6 waits beside the path, steps in, pushes the tape back to minute 85
      if (inF && s.at(7) >= 3.3) { docP.place(X0 + lA - back.ov * 0.6 + hold(wA) + back.back, BY + BH / 2, Math.PI + back.tilt, walk(lA), back.amt); off(doc); }
      else { const turn = s.k(1, 5.5, 6.4, E.io2), st = s.k(7, 2.55, 3.3, E.io2); off(docP);
        if (inF) doc.place(lerp(1800, X0 + 142 * PPM + hold(4), st), lerp(452, BY + BH / 2, st), lerp(2.3, Math.PI, st), st * 5, Math.sin(st * 3.14)); else doc.place(1790 - 24 * turn, BY - 24 + 40 * turn, lerp(Math.PI / 2, Math.PI, turn) + 0.04 * Math.sin(t * 0.8), turn * 6, turn > 0 && turn < 1 ? 1 : 0); }

      // page 3: sixty patients come up in files (one speed per file, so nobody overtakes) and all stop in the same stretch
      crowd.forEach((p) => { const t0 = 0.8 + p.d, k = M.glide(s.k(2, t0, t0 + 1.6, E.lin), 0.05, 0.45, 0.12), y = p.y + 560 * (1 - k), tn = s.k(2, t0 + 1.35, t0 + 1.8, E.io2), look = s.k(3, 0.6 + p.w, 1.4 + p.w, E.io2);
        p.h.place(p.x, y, lerp(-Math.PI / 2, p.a * 0.25, tn) + look * p.a * 0.8 + 0.05 * Math.sin(t * 0.7 + p.ph) * tn, y / 17 + p.ph, clamp((1 - k) * 9), s.on(2) && s.at(2) > 0.2 ? 1 : 0); });
      // the nurse wheels the red roll in, sets it at minute 47, winds up and lays 95 minutes
      const nin = M.push(s, 3, 0, 0.95, 47 * PPM + 200, { a: 0.01, b: 0.4, e: 0.25, wind: 0 }), rl = M.push(s, 3, 1.4, 3.6, 95 * PPM), rx3 = lerp(X0 - 200, RX, nin.k) + nin.ov + rl.k * 95 * PPM + rl.ov, d3 = dia((1 - rl.k) * 95) + 4, on3 = s.on(3) ? 1 : 0;
      tapeR.len = rl.k > 0 ? Math.max(0, rx3 - RX) : 0; setRoll(rollB, rx3, d3, rx3 - RX, on3); nurB.place(rx3 - (nin.ov + rl.ov) * 0.6 - d3 / 2 - 44 + rl.back, BB + BH / 2, rl.tilt + nin.tilt, rx3 / 18, Math.max(rl.amt, clamp((1 - nin.k) * 9)), on3);

      // page 4: time sweeps right; every sample drags its waiting line until the trolley comes
      const now = s.on(5) ? 30 + 30 * s.k(5, 0.2, 2.3, E.lin) : 30 * s.k(4, 1.8, 5.4, E.lin);
      const brake = { a: 0.01, b: 0.55, e: 0.3, w: 13, d: 6, wind: 0 }, arr = [M.push(s, 4, 5.0, 6.0, -1000, brake), M.push(s, 5, 1.9, 2.8, -1000, brake)], pk = [[4, 6.4, 0.13, 0.55], [5, 3.15, 0.07, 0.42]];
      const away = { a: 0.6, b: 0.01, e: 1, wind: 0.35, back: 16 }, lv = [M.push(s, 4, 7.95, 8.8, 1000, away), M.push(s, 5, 4.3, 5.2, 1000, away)];
      sweep.x = tm(now) - 2.5; sweep.alpha = s.on(4) && now > 0 && !(s.on(5) && now >= 60) && !(!s.on(5) && now >= 30) ? 0.9 : 0;
      const cy = (k) => SY - 58 + (1 - arr[k].k) * 1000 + (arr[k].k < 1 ? 0 : arr[k].ov) + lv[k].back + lv[k].k * 1000, cr = s.on(5) ? 1 : 0, cxx = tm(30 + 30 * cr) + 14;
      const jolt = [0, 1, 2, 3, 4, 5].reduce((q, i) => { const [pb, p0, gap, du] = pk[cr], d = s.k(pb, p0 + i * gap + du, p0 + i * gap + du + 0.35, E.lin); return q + Math.sin(d * 9) * (1 - d); }, 0);   // the trolley takes each tube
      cart.rotation = 0.006 * jolt; cart.x = cxx - 30 + 5 * jolt; cart.y = cy(cr) - 20; cart.alpha = s.on(4) ? 1 : 0;
      porter.place(cxx + 86, cy(cr) + 560 + 66 - arr[cr].ov * 0.5, -Math.PI / 2 + arr[cr].tilt * 0.5, cy(cr) / 26, Math.max(clamp((1 - arr[cr].k) * 9), clamp(lv[cr].k * 20), Math.abs(lv[cr].back) / 40), s.on(4) ? 1 : 0);
      when.forEach((w, k) => w.forEach((m, i) => { const e = tubes[k][i], tr = trails[k][i], end = 30 + 30 * k, base = k ? 30 : 0, ld = Math.max(base, m - (k ? 5 : 3.2)), pr = clamp((now - ld) / (m - ld)), arrive = E.out3(pr), h = Math.min(now, end);
        const wait = Math.max(0, h - m), nx = tm(Math.max(m, h)); tr.len = wait * SPM; const jig = Math.sin(clamp((now - m) / 1.4) * 9) * (1 - clamp((now - m) / 1.4)) * 0.12;
        // lifted off the floor, carried over the trolley edge, set down one after another with a small bounce
        const [pb, p0, gap, du] = pk[k], q = s.k(pb, p0 + i * gap, p0 + i * gap + du, E.lin), lift = E.io2(clamp(q / 0.35)) - E.io2(clamp((q - 0.68) / 0.32)), sd = s.k(pb, p0 + i * gap + du, p0 + i * gap + du + 0.4, E.lin), bump = Math.sin(sd * 10) * (1 - sd);
        const held = k && pr > 0 ? 1 - E.io2(clamp((pr - 0.72) / 0.28)) : 0, tx = lerp(P.s[0] - 260, nx - 128, arrive) + E.io2(clamp((q - 0.2) / 0.6)) * 160, vis = s.on(4) && pr > 0 && lv[k].k < 1 ? 1 : 0;
        e.x = tx; e.y = SY + i * RP - 27 - 20 * Math.max(lift, held) + (q >= 1 ? cy(k) - (SY - 58) : 0); e.scale = 1 + 0.24 * Math.max(lift, held) - 0.05 * bump; e.rotation = (pr >= 1 ? jig : 0) - 0.1 * lift + 0.05 * bump; e.alpha = vis;
        const h2 = tubeSh[k][i]; const up = Math.max(lift, held); h2.x = tx + 4 + 36 * up; h2.y = SY + i * RP - 27 + 34 * up; h2.alpha = vis * up; }));

      // page 5: one sample, one capsule
      capsule.forEach((e, i) => { const a = shots[i], f = s.k(6, a, a + fly[i], (x) => E.in2(Math.min(1, x * 1.0)) * 0.55 + x * 0.45), x = PX0 + 60 + f * (PL + 6), on = f > 0 && f < 1 ? 1 : 0; e.x = x - 85; e.y = PY - 45; e.alpha = on; capSh[i].x = x - 70; capSh[i].y = PY + 26; capSh[i].alpha = on;
        const g = s.k(6, a - grab[i], a - 0.03, E.io2), d = drawn[i], q = M.SUN * 0; d.x = lerp(px + 60, px + 250, g); d.y = lerp(PY + 78, PY - 27, g); d.rotation = lerp(-0.5, q, g); d.alpha = g > 0 && g < 1 ? 1 : 0; if (!s.on(6)) d.alpha = 0;
        const z = done[i], n = s.k(6, a + fly[i], a + fly[i] + 0.35, E.out3); z.x = PX1 + 26; z.y = lerp(PY - 27, PY + 18 + (4 - i) * 22, n);   // the first one goes to the bottom, so nothing passes through
         z.alpha = n > 0 ? 1 : 0; });
      const load = shots.reduce((q, a, i) => Math.max(q, Math.sin(Math.PI * s.k(6, a - grab[i], a + 0.15, E.lin))), 0);
      nurS.place(px + 78 + load * 10, PY + 30 - load * 22, -0.25 - load * 0.1 + 0.03 * Math.sin(t), 0, 0, 1);
      // each report slides to the nurse; the moment one reaches her, the tape gives way by its share
      slips.forEach((e, i) => { const k = M.glide(s.k(6, land[i] - slide, land[i], E.lin), 0.1, 0.3, 0.45), b = s.k(6, land[i], land[i] + 0.4, E.lin), hit = Math.sin(b * 8) * (1 - b), tx = px + 1326 + i * 62;
        e.x = lerp(px + 1670, tx, k) - 65 + 9 * hit; e.y = lerp(PY + 58, 652 + (i % 2) * 8, k) - 75; e.rotation = lerp(0, [-0.12, 0.07, -0.05, 0.1, 0.03][i], k) + 0.04 * hit; e.alpha = s.on(6) ? 1 : 0; });
      const wk = s.k(6, 1.5, 3.5, E.lin), last = M.push(s, 6, land[4], land[4] + 1.1, -share[4] * 57 * PPM, { a: 0.3, b: 0.4, e: 0.3 }), ready = M.push(s, 6, land[0], land[0] + 1, -1, { back: 26 });
      const rb = share.reduce((q, w, i) => q + w * (i < 4 ? s.k(6, land[i], land[i] + 1.0, E.io2) : last.k), 0), lt = (95 - 57 * rb) * PPM + last.ov, shove = s.k(7, 0, 0.34, E.lin), hit = s.k(7, 0.34, 0.5, E.out2) - s.k(7, 0.6, 1.1, E.io2);
      const nw = (1 - M.glide(wk, 0.05, 0.3, 0.15)) * 860, dT = wind(57 * rb);
      tapeT.len = lt; ghostT.alpha = rb > 0 ? 1 : 0;
      numT(TX + lt, 95 - 57 * rb); wasT.alpha = clamp((rb - 0.72) * 6); lessT.alpha = s.k(6, 7.0, 7.4, E.lin);
      nurT.place(TX + lt - last.ov * 0.6 + hold(dT) + nw + ready.back + 28 * Math.sin(Math.PI * Math.pow(shove, 1.4)) - 44 * hit, TY + BH / 2, Math.PI + last.tilt, walk(lt + nw + ready.back), Math.max(wk < 1 ? clamp((1 - wk) * 9) : 0, clamp(Math.min(rb, 1 - rb) * 14), ready.back ? 0.4 : 0, hit > 0 ? 0.5 : 0), s.on(6) ? 1 : 0);
      if (!s.on(7)) { rollT.y = TY; setRoll(rollT, TX + lt, dT, lt, rb > 0.002 ? 1 : 0); }
      else { const x = lerp(TX + 38 * PPM, X0 + 142 * PPM, run) - un * 57 * PPM; rollT.y = lerp(TY, BY, run); setRoll(rollT, x, wind(57 * (1 - un)), x - TX, un < 1 ? 1 : 0); }

      // page 7
      ev.forEach((o) => { o.g.alpha = s.k(8, 1.7 + o.i * 0.35, 2.1 + o.i * 0.35, E.lin); o.tp.len = o.b * EP * s.k(8, 1.1 + o.i * 0.35, 2.2 + o.i * 0.35, E.io2); });
      // the blue roll comes rolling in, leaves the empty outline behind it and stops at the start of the night shift
      const nr = M.push(s, 8, 1.2, 3.1, EX + 34 + 2200 - 2060, { a: 0.01, b: 0.6, e: 0.22, wind: 0, w: 9, d: 4 }), take = M.push(s, 9, 3.2, 3.3, 1, { back: 22 }), rock = s.k(9, 3.2, 4.4, E.lin);
      const rx = lerp(-2200 + 2060, EX + 34, nr.k) + nr.ov + 9 * Math.sin(rock * 12) * (1 - rock), tr = clamp((SR - rx) / (SR - EX - 34));
      slot.forEach((l) => { l.trim = tr; l.alpha = tr > 0.01 ? 1 : 0; }); ends[0].alpha = tr > 0.01 ? 1 : 0; ends[1].alpha = nr.k >= 1 ? 1 : 0; setRoll(rollN, rx, 96, rx - EX, s.on(8) ? 1 : 0);
      // evening: the nurse comes in below the label, turns to the roll and takes hold of it
      const nk = M.glide(s.k(9, 0.7, 2.7, E.lin), 0.05, 0.3, 0.12), B = (a, b, c, d) => (1 - nk) ** 3 * a + 3 * (1 - nk) ** 2 * nk * b + 3 * (1 - nk) * nk * nk * c + nk ** 3 * d;
      const fx = EX + 34 - 112, fy = rows[2] + EH / 2; nurN.place(B(P.c[0] - 90, P.c[0] + 210, fx + 25, fx) + take.back, B(fy + 142, fy + 142, fy + 130, fy), -0.95 * Math.sin(Math.PI * clamp((nk - 0.35) / 0.65)), nk * 18, Math.max(clamp((1 - nk) * 9) * (nk > 0 ? 1 : 0), take.amt), s.on(9) ? 1 : 0);
    } };
  },
});
