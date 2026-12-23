# 輕量做法

用較少的 token 做出同樣有質感的簡報。省的是**要讀的文件、從零做的東西、修改的輪數**，不是內容，也不是畫面的用心：單調的色塊一樣算沒做完。

**寫死的只有兩種：聽眾看得懂的底線（標題、依據、頁碼、字級、數字正確），和引擎的限制。** 用什麼畫面、什麼風格、怎麼開場與收尾、鏡頭怎麼走，都由你決定。

這份文件自成一套。走輕量時只讀它，不讀其他參考文件、範例與引擎原始碼；它沒寫到、又非用不可的功能，才用搜尋去 `references/api.md` 找那一段。

## 範圍

| 項目 | 輕量的做法 |
|---|---|
| 世界 | 整份一個，畫在一張大畫布上，鏡頭在裡面走。只有一個場景檔，沒有換場轉場 |
| 技法 | 2D 或 2.5D：Canvas 2D 畫的圖塊、多層前後景、著色器。不建 3D 模型 |
| 長度 | 由內容與使用者的時間決定，沒有固定頁數或拍數。一個重點一拍，一拍 4 到 8 秒；不為了湊數加拍，也不為了省而刪內容 |
| 道具 | 少做幾種、重複使用：同一個函式畫，靠大小、角度、顏色、新舊變出很多個 |
| 定調 | 先把**一格**做到滿意，其他拍沿用它的光、材質、字 |
| 看圖 | 定調最多 3 輪；整份做完看一次總覽與連續畫格，問題一次列完、一次改完，再看一次確認。之後只修錯誤，不再加細節 |

內容多時，把同一張畫布分成幾個區域，一個主題一區，共用光、材質與道具；先做完一區看過，再做下一區。一定要 3D，或有品牌外框時，改走完整做法，並告訴使用者原因。

## 流程

1. **讀內容**，每段分成「轉成畫面」或「保留文字」（聽眾要照做、抄下、掃碼的）。數字、引句、專有名詞只用草稿裡有的。
2. **定方向**：先各用一句話寫三個差很多的畫面，再選。媒材、尺度、視角、空間感都不一樣才算不同；只換物件不算。第一個想到的，通常是換了題目也會想到的那一個。版面、色票、光也一樣：淺底、深藍字、左上標題、一個紅色重點、斜射陽光，是最常見的預設；要用就要說得出這份內容為什麼需要。來源不限，不一定要是講者的工作場所，也不一定要是一個「地方」；條件只有一個：它本來就會有的變化，剛好就是論點。最後問：換一份題目，這個畫面還能用嗎？能用就再想。
3. **寫 `DESIGN.md`**，一頁以內：演出規模「輕量」、選了什麼畫面與理由、質感從哪裡來、色票與每個顏色代表什麼、整份靠什麼連起來、標題區與頁碼的位置、分鏡表（頁、標題、依據用什麼呈現、每一拍發生什麼事、秒數）、哪些是你的決定。
4. **做定調那一格**：挑最能代表整份的一頁，連同標題、依據、頁碼做完，截圖看。
5. **給使用者看定調圖與分鏡表**，點頭後才往下。使用者說「整份做完」「不用問我」時直接繼續。
6. **做完整份**，依「檢查」收尾，再回報：檔案位置、操作鍵、你自擬的標題與文字、你做的決定、沒驗證的事（流暢度、動畫節奏要在瀏覽器看）。

## 它首先是簡報

世界是論點的舞台，不能只做出一個漂亮的世界加一行字幕。鏡頭停下來的每一站都要像一張投影片：

- **標題**：這頁的結論，一句話，不是主題名稱。大、整份放在同一區（哪一區、怎麼排由構圖決定，不一定是左上），鏡頭停住就出現，到這頁結束都在。封面的標題從第一秒就完整看得到。
- **依據**：讓結論成立的數字、前後比較、圖表或步驟，大到最後一排看得見。來源、期間、對象用小字寫在標題下。內容有數量、順序、比例時一定要看得到圖形。
- **頁碼**：角落的小字。整份有封面，有收尾頁（重點、下一步，草稿有才放）。

怎麼和畫面合在一起：**先排版，再布景**，世界讓出標題與數字的位置，不靠到處貼底板。最好的主角是圖表、數字、標題、頁面本身；世界裡的物件就是資料的單位或座標，用哪一種物件由內容決定。旁邊另外演一段和資料無關的故事，是次一等的做法。也不要走回條列：一頁一個標題、一個主要依據，最多三個關鍵詞，解說寫在 `notes`。

一頁可以有幾拍：標題不走，依據一拍一拍長出來。

## 每一拍都要過的三關

1. **遮住文字看得懂**：畫面上有一件事真的發生，不是東西淡入、文字換句。「很多」「很久」「很遠」用數量、時間、距離演出來；「很多」要有一格看得見全部，數量大時分組，例外的那幾個要一眼看得出來。
2. **動作有原因、有重量**：被誰推動、起步有預備、停下有餘勁、碰到的東西有反應，被拿走的東西要真的有手去拿。同一個動作第三次就加速或一次帶過，但聽眾要讀的東西每一項至少留 1.5 秒。東西一路看得見來去，不憑空出現，也不穿過別的東西。一頁只有一件事：動作的結果直接改變圖表，不要動作演完、圖表再演一次。
3. **單獨截一格也耐看**：像有人用心做的作品，不是示意圖。先說得出你選的風格靠什麼好看，再把那幾樣做到底。有光影的風格，光的方向與影子要一致；平面的風格，靠構圖、筆觸、紋理、色彩、字。不論哪一種：重複的東西彼此不同，推近時還有細節，字的大小與留白是配合這一格排的。

整份要連成一件事，不是一頁換一個點子；怎麼開場、怎麼收尾、靠什麼連起來，由內容決定。

## 字

- 標題與字都是平實的敘述句，優先用草稿原句，不寫口號。
- 字幕是選用的：標題與圖上的標籤都沒說到時才加一句，比標題小，下一拍開始時退場。
- 標題 64 到 96，關鍵數字 160 以上，字幕 44 到 56，標籤不小於 34，來源與頁碼 36 到 40、用粗體與接近文字色的深色，四邊留 100。標題、來源、頁碼落在有紋理的畫面上時，先讓那一區變淡、變虛或留白。`notes` 每拍一段完整講稿。
- 草稿裡的關鍵數字對比要在畫面上看得到。數字由圖表帶出來：畫面上每多一個、每縮一格，數字就跟著數；不要等圖表演完，再把同一個數字另外砸下來。畫面上沒有對應數量的，直接換成新值，不顯示草稿沒有的中間值。物件的高度、長短或數量代表資料時，表演的每一刻都要守住它：動作用姿勢、表情、位置演，不能讓它暫時變成別的數值。由草稿數字直接算出來的（差額、剩下幾個）可以用，算式寫進 `DESIGN.md` 並在回報列出。用位置表示時間時，別讓人以為事情發生在草稿沒說的那一天。
- 標題區不讓任何東西穿過，鏡頭移動與物件飛行時也一樣。

## 接線

下面可以直接執行，只示範怎麼接。圖形、色碼、構圖、鏡頭路線都是佔位，全部換成你自己的。

```js
// deck.js：主題、共用的畫法。每個檔案各自獨立，要共用的掛在 Deck.my
Deck.meta({ title: '簡報名稱' });
// 色碼是故意難看的佔位：依這份內容自己配，全部換掉
Deck.theme({ bg: '#ffffff', ink: '#000000', dim: '#666666', accent: '#ff00ff', good: '#00ff00', bad: '#ff0000', post: { bloom: 0, vignette: 0.12, grain: 0.02 } });
const noise = (() => { let t; return () => { if (t) return t; t = document.createElement('canvas'); t.width = t.height = 256; const c = t.getContext('2d'), d = c.createImageData(256, 256), r = Deck.util.rng(7); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = r() * 255; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); return t; }; })();
Deck.my = {
  // 在已經畫好的形狀上疊一層材質：只影響已上色的地方。grain 可換成你自己的紋理畫法
  skin(c, w, h, { grain = 0.12, light = 0.25 } = {}) {
    c.save(); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = grain; c.fillStyle = c.createPattern(noise(), 'repeat'); c.fillRect(0, 0, w, h);
    c.globalAlpha = 1; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, `rgba(255,255,255,${light})`); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, `rgba(20,30,50,${light})`); c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
  },
  // 有重量的移動，0 到 1：起步前退一點，加速，到點時還有餘速，衝過頭再晃回來。t1 之後要留 0.8 秒。輕的東西 v 小，重的東西 back 大
  heavy(s, beat, t0, t1, { back = 0.04, v = 0.6 } = {}) {
    const lin = Deck.ease.lin, x = s.k(beat, t0, t1, lin), z = s.k(beat, t0 - 0.35, t0, lin), q = s.k(beat, t1, t1 + 0.8, lin) * 0.8;
    return (3 - v) * x * x + (v - 2) * x * x * x - back * Math.sin(Math.PI * z) ** 2 + v / (11 * (t1 - t0)) * Math.sin(11 * q) * Math.exp(-6 * q) * (1 - q / 0.8);
  },
};
```

```js
// scenes/010-film.js：整份一個場景
Deck.scene({
  id: 'film', title: '簡報名稱',
  beats: [{ dur: 4 }, { dur: 6 }], notes: ['第一拍講稿', '第二拍講稿'],
  marks: [{ beat: 0, title: '第一頁' }, { beat: 1, title: '第二頁' }],        // 每頁一筆，按 N 的跳頁清單
  create(ctx) {
    ctx.bg('solid', { colors: ['#ffffff'] });
    const far = ctx.layer({ world: true }), mid = ctx.layer({ world: true }), top = ctx.layer();   // 遠景、主體、固定在螢幕上的字；先建立的在後面
    const { rng, lerp } = Deck.util, E = Deck.ease, r = rng(3);
    // sprite 只畫一次，之後由 GPU 移動；(x, y) 是左上角，縮放與旋轉以中心為軸。鏡頭會推近 2 倍的東西加 raster: 2
    const thing = (L, x, y, w, h, col, o = {}) => L.sprite(w + 60, h + 60, (c, W, H) => {
      c.fillStyle = col; c.beginPath(); c.roundRect(30, 30, w, h, 14); c.fill(); Deck.my.skin(c, W, H);
    }, { x: x - 30, y: y - 30, in: false, ...o });
    const shadow = mid.sprite(420, 90, (c, w, h) => { c.filter = 'blur(16px)'; c.fillStyle = 'rgba(30,45,60,.45)'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 50, 14, 0, 0, 7); c.fill(); }, { x: 790, y: 745, in: false });
    for (let i = 0; i < 24; i++) thing(far, i * 170 - 600, 380 + r() * 120, 120, 300 + r() * 160, Deck.util.mixColor('#bbbbbb', '#dddddd', r()));
    const hero = thing(mid, 880, 560, 240, 220, '#ff00ff', { raster: 2 }), x0 = hero.x, y0 = hero.y, sx0 = shadow.x;
    const others = Array.from({ length: 9 }, (_, i) => thing(mid, 1500 + i * 210, 590 + r() * 30, 160 + r() * 50, 180, Deck.util.mixColor('#888888', '#aaaaaa', r())));
    const cam = Deck.camKeys([                                                  // Deck.fit(左, 上, 右, 下)：鏡頭看到的範圍
      { beat: 0, at: 0, v: Deck.fit(560, 300, 1360, 750) },
      { beat: 0, at: 3.4, v: Deck.fit(360, 120, 1640, 840), ease: 'io2' },
      { beat: 1, at: 0.4, v: Deck.fit(360, 120, 1640, 840) },
      { beat: 1, at: 4.8, v: Deck.fit(300, -640, 3420, 1115), ease: 'io3' },
    ]);
    // 一頁的標題、來源、頁碼（位置是佔位）：from 拍出現，留到 to 拍開始（最後一頁不給 to）
    const page = (n, title, source, from, at, to) => { const out = to == null ? null : { beat: to, at: 0, dur: 0.3 };
      top.text(title, { x: 120, y: 96, size: 80, font: 'bold', maxWidth: 1500, in: { beat: from, at, dur: 0.8 }, out });
      if (source) top.text(source, { x: 124, y: 206, size: 36, font: 'bold', color: 'dim', in: { beat: from, at: at + 0.4, dur: 0.6 }, out });
      top.text(String(n), { x: 1800, y: 990, size: 38, font: 'bold', color: 'ink', align: 'right', in: { beat: from, at, dur: 0.4 }, out });
    };
    page(1, '第一頁的結論', '來源、期間、對象', 0, 0, 1); page(2, '第二頁的結論', '來源、期間、對象', 1, 4.2);
    top.text([{ t: '9', size: 260, font: 'black', color: 'accent' }, { t: ' 件', size: 72 }], { x: 120, y: 700, in: { beat: 1, at: 4.6, dur: 0.8 } });   // 關鍵數字
    return { update(s) {                                                         // 一律寫成進度的函式，不累加狀態，倒退與跳頁才會正確
      const c = cam(s, mid); far.cam.zoom = Math.pow(c.zoom, 0.7); far.cam.x = lerp(960, c.x, 0.6); far.cam.y = lerp(540, c.y, 0.6);   // 遠景走得慢，就有前後
      const fall = s.k(0, 0.3, 1.1, E.in2), hit = s.k(0, 1.1, 1.9, E.lin);       // s.k(拍, 起秒, 訖秒, 緩動)
      const go = 70 * Deck.my.heavy(s, 1, 0.6, 1.4); hero.x = x0 + go; shadow.x = sx0 + go;
      hero.y = y0 - 420 * (1 - fall); hero.rotation = 0.05 * Math.sin(hit * 9) * (1 - hit);   // 落地後晃一下
      shadow.alpha = 0.25 + 0.75 * fall; shadow.scale = 1.3 - 0.3 * fall;
      others.forEach((o, i) => { o.rotation = 0.04 * Math.sin(s.k(1, 1 + i * 0.25, 2.2 + i * 0.25, E.lin) * 9) * (1 - s.k(1, 1 + i * 0.25, 2.2 + i * 0.25, E.lin)); });
    } };
  },
});
```

其他常用的：

- 元件共通屬性，可在 `update` 直接改：`x`、`y`、`alpha`、`scale`、`rotation`。`in: false` 是一開始就在；`in: { beat, at, dur, style }` 是進場；`out` 同樣寫法。
- `L.path([[x, y], …], { width, color, in: false })`：線。改 `trim`（0 到 1）畫出來；`line.pointAt(t)` 給 `{ x, y, angle }`，讓東西沿線走；`line.set(點列)` 每格變形。曲線用 `Deck.path.bezier(p0, p1, p2, p3)`、`curveH(x0, y0, x1, y1)`、`arc(cx, cy, r, a0, a1)`。
- `L.rect({ x, y, w, h, radius, fill })`：可每格改尺寸與顏色，但沒有材質。會變長又要有材質的長條，用下面的自訂 mesh 寫一小段著色器。`L.text(…).set('新字')`：換字。`L.image('檔名', { x, y, w, h })`：`assets/` 裡的圖。
- `ctx.shader(frag, uniforms, { blend: 'alpha' })`：全螢幕著色器，適合水、光、牆面、地面、霧，是最省的大面積質感。輸出寫 `o`（顏色要先乘上透明度），可用 `vUv`（左下為原點）、`uRes`、`uTime`、`uAsp`、`fbm()`、`vnoise()`、`hash12()`、`rot2()`，用 `.set({ uK: … })` 改值。輸出是 sRGB；要算光時先 `toLin(色)`，算完再 `toSrgb(色)`。uniform 可以是貼圖：`new ctx.THREE.CanvasTexture(畫布)`，著色器裡宣告 `uniform sampler2D uT`，把字、圖案、高度圖畫在畫布上再讓它一起受光。圖表與數字也能整個用一張著色器畫，光影最一致；這樣的字版面檢查看不到，要自己看截圖。要跟著鏡頭走：每格傳 `uCam`（`cam.x, cam.y, cam.zoom`）與 `uView`（`ctx.view.w, ctx.view.h`），畫布座標是 `uCam.xy + (vUv - .5) * vec2(uView.x, -uView.y) / uCam.z`。
- 整片光影（窗光、樹影、入夜）：最後建立一個 `ctx.shader(frag, uniforms, { blend: 'multiply' })`，輸出 `vec4(光的顏色, 1.)`，亮處接近 1、影子帶一點冷色。底下所有東西一起受光，是最省、最有效的質感。`alpha` 疊影子會讓顏色發灰。要受光的字放在這層之前建立，不受光的字放在之後。
- 標題也可以放在世界圖層，每個停點排成一張投影片，鏡頭移動時整頁一起走。注意：版面檢查只看固定在螢幕上的圖層，放在世界裡的字有沒有出框、換行、相疊，要自己看截圖。
- 自己的著色器或大量重複物件（`THREE.InstancedMesh`）要夾在圖層的某個位置時：`L.add({ mesh, _auto(s) {}, _sync() {}, dispose() {} })`，四個都要有。座標與圖層相同（y 向下），材質 `transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide`；著色器輸出先乘上透明度，混色用 `CustomBlending`、`OneFactor`、`OneMinusSrcAlphaFactor`。圖層沒有抗鋸齒，邊緣要在著色器裡自己淡掉。幾個 mesh 要包在一起時用 `THREE.Object3D`；用 `THREE.Group` 會被排到所有元件後面才畫。
- 字型：預設依序找 Noto Sans TC、蘋方、微軟正黑體。用 `fc-list :lang=zh-tw` 看這台有什麼；只有細字重時，粗體是瀏覽器硬加粗的，筆畫多的字會糊，回報時說明換電腦後字重與字寬會變。
- 直排標題：每個字之間放 `\n`，用 `leading` 調字距；一欄一個 `L.text`，由右往左排。
- `Deck.keys([{ beat, at, v, ease }])`：任何數值或陣列的關鍵格，用 `fn(s)` 取值。`s.t` 是總秒數，做飄動、呼吸。
- 每拍的 `dur` 要大於該拍 `s.k` 用到的最大秒數；拍一結束進度就停住，還在半路的東西會停在半空中。`s.k` 要寫成 `s.k(…)`，不能拆出來單獨呼叫。大量重複的東西，同一張圖塊畫幾種變化即可；總數超過約 300 個時，把不會各自動的畫進同一個 sprite。單一 sprite 最多 4096 像素，更寬的天空、地面用著色器。共用的程式都放 `deck.js`；`scenes/` 裡每個檔都要有 `Deck.scene`。
- 人拿東西：抓住之後，東西的位置由手的位置算出來，手指畫在東西前面。東西進機器、進門：入口另外畫一片蓋在上面，讓它走進去才消失。一群人移動時，同一排同一個速度，才不會互相穿過。
- 門、抽屜、盒子這類要遮住別人的東西，分成後片與前片兩個 sprite，中間夾被遮的東西。

## 檢查

```bash
node SKILL_DIR/scripts/build.mjs my-deck
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --beats 3 --film film      # 定調時：只出第 3 拍（1 起算）的完成畫面與連續畫格
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --at 3:1.5,3:2.2            # 只看某一刻：第 3 拍第 1.5 秒、2.2 秒
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --check                     # 錯誤、版面、停太久的拍；只檢查，不出圖。太久時用 --beats 1,2,3 分段跑
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --contact --film all        # 總覽與連續畫格，存在 dist/shots/
```

- 打包要沒有 `warning:`，檢查要印出 `no layout warnings` 與 `no errors reported`。`[still]` 是停太久：縮短那一拍，或讓動作延續。`[sparse]` 是畫面太空：放大主體或推近，滿版插畫會被誤報。
- 看總覽：每頁單看一張，說得出結論與依據嗎？整份看起來是簡報，還是動畫的分鏡？
- 看連續畫格：由左到右，每一拍說得出發生什麼事嗎？有沒有人或東西憑空出現、消失、穿過門、牆、別的物件？會移動的道具沿路有沒有蓋住標籤（用 `--at` 看經過的那一刻）？鏡頭有沒有哪一格大半是空的？文字有沒有被主體壓到？
- 截圖看不出快慢與重量。你看不到影片，又有看得到影片的模型可以用時，把簡報錄成影片請它看，問：哪幾秒是空等、突然出現、穿過、像 PowerPoint？先確認內容可以傳給那個模型。沒有這樣的模型時，回報「動畫節奏沒有驗證」。
- 圖用總覽看，只在字或細節看不清時才開單張，看圖很耗 token。截圖預設 1280×720，要看細節加 `--size 1920x1080`。
- 整個畫面不要一秒閃好幾次明暗，會讓人不舒服。
