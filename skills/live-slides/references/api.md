# API：場景、圖層元件與客製動畫

全域物件是 `Deck`。場景檔與 `deck.js` 都是一般的瀏覽器腳本（不是 ES module，不能 `import`）。

## Deck.scene(def)

```js
Deck.scene({
  id: 'cover',              // 必填。小寫字母開頭、只含小寫英數。網址為 #cover、#cover-2（第 2 拍）
  title: '封面',             // 總覽與講者視窗顯示
  enterWith: 'fade',        // 進入此頁的轉場（catalog.md）
  marks: [{ beat: 0, title: '全景', group: '開場', color: '#ccc' }],   // 選用：一個場景裡有很多段時，按 N 的時間軸依它列出每一段
  enterDur: 4.2,            // 選用：這一次轉場的秒數，覆蓋轉場本身的 dur（任何轉場都可用）
  notes: ['…', '…'],        // 每拍一則講稿
  beats: [{ dur: 2, hold: 3 }, { dur: 1.5 }],   // 可省略，見下
  post: { bloom: 0.6 },     // 可省略；物件或 (s) => 物件
  create(ctx) { … },        // 建立畫面；可回傳 { update, render, enter, exit, pointer, resize, dispose }
});
```

### 拍（beats）

通常不用寫 `beats`。拍數 = `notes` 的長度、`beats` 的長度、元件 `in` / `out` 引用到的最大 beat + 1，三者取最大。每拍的長度（`dur`）會自動延長到涵蓋該拍內所有宣告式動畫。

需要自己寫的情況：`update()` 裡用 `s.k(beat, t0, t1)` 做的客製動畫超出了自動推算的長度。這時明確給 `beats: [{ dur: 4 }, { dur: 2 }]`，`dur` 要大於等於你用到的最大 `t1`。

每拍可用的欄位：`dur`（秒）、`hold`（自動播放時播完後停留幾秒，預設 3）、`delay`（按下後延遲幾秒才開始）。

### create(ctx)

`ctx` 提供：

| 成員 | 用途 |
|---|---|
| `ctx.layer()` | 新的 2D 圖層（1920×1080 座標）。`ctx.layer({ in: 拍 })` / `ctx.layer({ out: 拍 })` 讓整層淡入或淡出 |
| `ctx.bg(name, opts)` | 背景。純色：`ctx.bg('solid', { colors: ['#f6f1e4'] })`；其他見 catalog.md |
| `ctx.particles(opts)` | 粒子雲（catalog.md） |
| `ctx.world(opts)` | 3D 世界：天空、光、物件、關鍵格鏡頭（film.md） |
| `ctx.prev` | 上一頁最後一格的貼圖，給 `match` 銜接用（film.md） |
| `ctx.shader(frag, uniforms, { blend })` | 自訂全螢幕著色器 |
| `ctx.asset('file.png')` | 取得 `assets/` 內檔案的 data URI |
| `ctx.target(opts)` / `ctx.track(obj)` | 進階：離屏渲染目標、登記需要釋放的資源 |
| `ctx.gfx`、`ctx.view`、`ctx.THREE`、`ctx.theme`、`ctx.mouse` | 進階 |

**繪製順序 = 建立順序。** 先 `ctx.bg(...)`，再粒子，最後 `ctx.layer()`，文字才會在最上面。需要自己控制時回傳 `render(out, s)`。

## 圖層 Layer

```js
const L = ctx.layer();
```

| 方法 | 說明 |
|---|---|
| `L.text(str, opts)` | 可逐字動畫的文字 |
| `L.sprite(w, h, paint, opts)` | 用 Canvas 2D 畫一次的圖塊 |
| `L.rect(opts)` | 圓角矩形（可即時改尺寸與顏色） |
| `L.path(points, opts)` | 線條，可從頭畫到尾，可加箭頭 |
| `L.image(name, opts)` | 圖片 |
| `L.cam` | 2D 鏡頭 `{ x: 960, y: 540, zoom: 1, rotation: 0 }`。`ctx.layer({ world: true })` 的圖層是比螢幕大的畫布，不做 1920×1080 的版面檢查（`canvas.md`） |
| `L.alpha` | 整層透明度 |
| `L.onFrame(fn)` | 每幀呼叫 `fn(s)` |
| `L.span(beat, 秒數)` | 宣告第 `beat` 拍至少要這麼長（給 `update` 裡的客製動畫用） |

同一圖層內後建立的元件畫在上面。**`z` 是絕對繪製順序：沒寫 `z` 的元件用它的建立序號（0、1、2…）當作 `z`。** 所以隨手寫 `z: 3` 會讓元件沉到第 4 個以後建立的所有元件下面。只給要墊在最底的元件負的 `z`（例如外框底色 `z: -6`），其餘靠建立順序。

整層進退場：`ctx.layer({ in: 2 })`（第 2 拍整層淡入）、`ctx.layer({ out: { beat: 2, at: 0, dur: 0.5 } })`（第 2 拍整層淡出）。同一頁要換掉一整組內容時用這個。

**前後順序**：沒有給 `z` 的元件依建立順序疊放（後建立的在上面），順序值從 0 往上數；給了 `z` 的元件直接用 `z` 當順序值。所以 `z: 1` 會被排在第 2 個以後建立、沒給 `z` 的元件下面。要壓在最底用負數（`z: -1`），要浮在最上用大數（`z: 900`）；一般情況不要給 `z`，照建立順序即可。

所有元件共通屬性（可在 `update` 裡直接改）：`x`、`y`、`alpha`、`scale`、`rotation`，以及選項 `in`、`out`、`z`。Text 的 `color` 建立後不能直接改（見 `L.text` 的 `t.style`）；Rect 的 `fill`、Path 的 `color` 可以。

- **座標基準**：Sprite、Rect、image、pill 的 `(x, y)` 是左上角，縮放與旋轉以元件中心為軸。Text 的 `(x, y)` 是錨點（由 `align` / `valign` 決定），縮放與旋轉以錨點為軸。Path 的點是絕對座標，`x`、`y` 是整條線的位移；Path 的 `scale` 與 `rotation` 以 `(x, y)` 為軸，所以要跟著別的元件一起縮放的線，點列用相對座標、位置放在 `x`、`y`。
- **`in` 的三種寫法**：`in: 1`（第 1 拍，用預設樣式）、`in: { beat, at, dur, style }`、`in: false`（不做進場動畫，從一開始就在，顯示與否完全由你在 `update` 裡設的 `alpha` 決定）。不寫 `in` 時元件同樣從一開始就在。
- **`alpha` 與進退場動畫相乘**：最終透明度 = 你設的 `alpha` × 進場進度 ×（1 − 退場進度）× 圖層透明度。所以對有 `in` 的元件在 `update` 裡設 `alpha = 0.3` 是安全的，進場動畫照常播放。
- **每幀的順序**：引擎先套用所有宣告式 `in` / `out`，再呼叫 `L.onFrame` 的函式，最後呼叫場景的 `update(s)`。`update` 裡的設定最後生效。

### L.text(str, opts)

```js
const t = L.text('用 `一行指令` 完成 **部署**', {
  x: 960, y: 400, size: 84, font: 'bold', color: 'ink',
  align: 'center', valign: 'middle', maxWidth: 1500, leading: 1.25, tracking: 0,
  in: { beat: 0, at: 0.3, dur: 1.2, style: 'rise', by: 'glyph', stagger: 0.5 },
});
```

- `(x, y)` 是錨點：`align: 'center'` 時文字以 x 置中；`valign: 'middle'` 時以 y 垂直置中。預設 `align: 'left'`、`valign: 'top'`、`size: 40`、`font: 'sans'`。
- `in.style` 的預設是 `rise`；可用的樣式見 `catalog.md` 的「文字進場樣式」與「元件進場樣式」（Sprite 預設 `rise`、Rect 預設 `fade`、Path 預設 `draw`）。`in.dur` 預設 0.7 秒。
- `font`：`sans`、`medium`、`bold`、`black`、`display`、`light`、`mono`、`monoBold`、`serif`。
- `color`：主題色名（`ink`、`dim`、`faint`、`accent`、`accent2`、`good`、`bad`、`warn`）或 CSS 顏色。
- `maxWidth` 會自動斷行（中文可在任意字間斷，標點不會落在行首）。
- 行內標記：`` `code` ``、`**粗體**`、`{色名或色碼:文字}`。色名可以是任何主題鍵（`{accent2:…}`、`{dim:…}`）或 CSS 色碼（`{#f80:…}`）。`markup: false` 可關閉（文字本身含有反引號或 `**` 時）。
- 也可傳入片段陣列：`[{ t: '87', size: 200, color: 'accent' }, { t: ' 則貼文' }]`。
- 建立後可讀 `t.width`、`t.height`、`t.box`，用來排下一個元件。
- `t.set('新文字')` 換內容（字串沒變時不做事，所以短字串可以每幀呼叫，例如數字從 0 數上去；傳片段陣列時每次都會重新排版，要自己判斷內容有變才呼叫）；`t.style({ color, size, … })` 改排版選項並重新排版，不要每幀呼叫，文字要漸變顏色時疊兩個不同色的文字交叉淡化；`t.show(p, { style, by, stagger })` 手動控制進場進度；`t.animate((g, o) => { o.dy = …; o.alpha = …; })` 逐字自訂（`g` 有 `n`、`line`、`word`、`x`、`y`、`size`；`o` 可設 `dx`、`dy`、`scale`、`rot`、`alpha`、`r`、`g`、`b`）。

### L.sprite(w, h, paint, opts)

`paint(c, w, h)` 用 Canvas 2D 在 w×h 的區域內作畫，只執行一次（視窗縮放時會重畫）。`(x, y)` 是左上角，縮放與旋轉以中心為軸。搭配 `Deck.draw` 的輔助函式（見 kits.md 最後一節）。

額外屬性：`gain`（亮度倍率，可做閃爍）、`wipeAngle`。`sprite.repaint(newPaint)` 重畫。

### L.rect(opts)

```js
const bar = L.rect({ x: 200, y: 700, w: 400, h: 24, radius: 12, fill: 'accent', stroke: '#fff', strokeWidth: 2, glow: 0.6 });
// update 裡：bar.w = 400 * s.k(0, 0.5, 2);
```

預設：`w`、`h` 各 100，`radius` 0，`fill` 與 `stroke` 透明。`fill`、`stroke` 可用主題色名、CSS 顏色（含 `rgba()`），也接受 `Deck.util.mixColor(a, b, t)` 與 `withAlpha()` 回傳的字串，所以顏色可以隨進度漸變：`box.fill = Deck.util.mixColor('#444', Deck.colors.good, s.k(1, 0, 1))`。`glow` 0 到 1.5 產生外發光；**`glow` 會和後製的 `bloom` 疊加，20 像素以下的小元件請用 0 到 0.3**。可即時改 `w`、`h`、`fill`、`stroke`、`glow`、`radius`。

Sprite 的內容只畫一次、不能變色。要讓方塊變色，用 Rect 當底、上面疊 Text；或疊兩個 Sprite 交叉淡化。

### L.path(points, opts)

```js
const line = L.path(Deck.path.curveH(400, 300, 900, 600), { width: 3, color: 'accent', arrow: true, in: { beat: 1, at: 0.2, dur: 0.6 } });
```

- 選項：`width`、`color`、`arrow`（`true` 或箭頭大小）、`dash` / `gap`（虛線）、`trim`（0 到 1，畫到哪裡）。
- 即時屬性：`trim`、`trimStart`、`color`、`width`、`dashOffset`（讓虛線流動：`line.dashOffset = -s.t * 60`）。箭頭會跟著 `trim` 的終點移動。
- `line.set(points)` 換成新的點列（可每幀呼叫，用來做會變形的框線）。
- 點列一律是 `[[x, y], [x, y], …]`；`bezier(p0, p1, p2, p3)` 的四個點也各是 `[x, y]`。
- `line.pointAt(t)` → `{ x, y, angle }`，可讓別的元件沿線移動。
- 產生點列的工具：`Deck.path.line(x0,y0,x1,y1)`、`curveH(x0,y0,x1,y1)`（水平出入的 S 曲線）、`curveV(...)`、`bezier(p0,p1,p2,p3)`、`arc(cx,cy,r,a0,a1)`、`circle(cx,cy,r)`、`poly([[x,y],…], 圓角半徑, 是否封閉)`、`rect(x,y,w,h,圓角)`。

### L.image(name, opts)

`{ x, y, w, h, fit: 'cover' | 'contain', radius, stroke, in }`。`name` 是 `assets/` 內的檔名。

## 客製動畫：update(s)

`create` 回傳 `{ update(s) { … } }`，每幀呼叫。`s` 是這個場景的時間狀態：

| 成員 | 意義 |
|---|---|
| `s.k(beat, t0, t1, ease?)` | 第 `beat` 拍內 `t0` 到 `t1` 秒這段時間的進度 0..1（預設 ease.io3）。**最常用。** |
| `s.on(beat)` | 該拍是否已開始 |
| `s.at(beat)` | 該拍已經過幾秒 |
| `s.beat` | 目前在第幾拍 |
| `s.t` | 進入場景後的總秒數（做持續的漂浮、旋轉） |
| `s.T`、`s.abs(beat, at)` | 故事時間：已播放的動畫秒數總和、某一拍第 `at` 秒對應的故事時間（`Deck.keys` 用它） |
| `s.dt` | 這一幀的秒數 |
| `s.p[beat]` | 該拍的原始進度 0..1 |
| `s.enter` / `s.exit` | 進場 / 離場轉場的進度。轉場以外的時間 `s.enter` 是 1、`s.exit` 是 0；`post: (s) => …` 的 `s` 也有這兩個值。`s.exit` 在「換到下一頁」的轉場期間由 0 到 1，上一頁可以用它收掉字幕與效果 |
| `s.mouse` | `{ x, y }`，-1 到 1 |

動畫要寫成「進度的函式」，不要累加狀態。這樣倒退、跳頁、截圖都會正確。用 `s.t` 做的持續動態（流動、脈動、漂浮）也可以，截圖時 `s.t` 是固定推進的，結果可重現：

```js
create(ctx) {
  ctx.bg('grid');
  const L = ctx.layer();
  const fence = L.path(Deck.path.rect(500, 300, 920, 480, 24), { width: 4, color: 'good', dash: 18, gap: 12, in: false });
  const files = ['文件', '照片', '其他專案', '我的專案'].map((name, i) =>
    Deck.kit.pill(L, name, { x: 300 + i * 360, y: 500, size: 30, tone: i === 3 ? 'good' : 'dim' }));
  return {
    update(s) {
      const shrink = s.k(1, 0, 1.2);                        // beat 1（按第二下）：圍欄縮到只包住「我的專案」
      const x = Deck.util.lerp(240, 1340, shrink), w = Deck.util.lerp(1440, 300, shrink);
      fence.set(Deck.path.rect(x, 440, w, 180, 24));
      fence.trim = s.k(0, 0.3, 1.5);                        // beat 0（進場）：圍欄畫出來
      fence.dashOffset = -s.t * 40;
      files.forEach((f, i) => { f.alpha = i === 3 ? 1 : 1 - 0.75 * shrink; });
    },
  };
}
```

上例的動畫全在 `update` 裡，引擎無從得知每拍要多長。**凡是 `s.k(beat, t0, t1)` 用到的時間，都要讓那一拍夠長**，兩種寫法擇一：

- 在 `create` 裡呼叫 `L.span(beat, 秒數)`：`L.span(0, 1.5); L.span(1, 1.2);`
- 或在場景上宣告 `beats: [{ dur: 1.5 }, { dur: 1.2 }]`

沒做的話，那一拍的進度會提早停住，動畫看起來只播了一半。

工具：`Deck.ease`（`lin`、`in2`、`out2`、`io2`、`in3`、`out3`、`io3`、`out4`、`io4`、`out5`、`outExpo`、`ioExpo`、`outBack`、`spring`）；`Deck.util`（`clamp`、`lerp`、`ramp(a,b,x)`、`smooth`、`rng(seed)`、`hash(i)`、`rgba(css)`、`withAlpha(css,a)`、`mixColor(a,b,t)`）；`Deck.colors`（目前主題）。

其他可回傳的函式：`enter(s)`（每次進入場景）、`exit(s)`、`pointer(type, x, y, s)`（`type` 為 down / move / up；回傳 `true` 表示這次點擊由場景處理，不換頁）、`resize()`、`dispose()`。

## 自訂著色器背景

```js
const sh = ctx.shader(`
  uniform float uK; uniform vec3 uCol;
  void main(){
    vec2 p = vUv; p.x *= uAsp;
    float n = fbm(vec3(p * 3., uTime * .1));
    o = vec4(uCol * smoothstep(.4, .9, n) * uK, 1.);
  }`, { uK: 1, uCol: new Deck.THREE.Vector3(0.2, 0.5, 1.0) });
// update 裡：sh.set({ uK: s.k(0, 0, 2) });
```

已提供：`vUv`（0..1，左下為原點）、`uRes`、`uTime`、`uAsp`，以及 `hash11/12/13`、`hash22`、`vnoise(vec2|vec3)`、`fbm(vec2|vec3)`、`rot2`、`toLin`、`toSrgb`、`luma`、`aces`。語法是 GLSL ES 3.00（用 `texture()`，輸出寫到 `o`）。`{ blend: 'alpha' | 'add' | 'multiply' }` 可疊在前面的內容上；`multiply` 用來打光：輸出的顏色會和底下相乘，1 是不變、小於 1 變暗，大於 1 變亮，顏色不會像 `alpha` 那樣發灰。

著色器寫錯時不會有畫面，`shot.mjs` 會印出編譯錯誤。

## 把自己的 mesh 夾在圖層裡

`L.add({ mesh, x, y, alpha, _auto(s) {}, _sync() {}, dispose() {} })`，`_auto`、`_sync`、`dispose` 三個函式都要有。`_sync` 每格呼叫，在裡面把位置與數值寫進 mesh。座標與圖層相同（y 向下，原點左上）。材質用 `transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide`；自寫著色器的輸出要先乘上透明度，混色設定為 `CustomBlending`、`OneFactor`、`OneMinusSrcAlphaFactor`。適合長度會變又有材質的長條、大量重複物件（`THREE.InstancedMesh`）。

幾個 mesh 要包在一起時用 `THREE.Object3D`；用 `THREE.Group` 會被排到圖層所有元件後面才畫。

## three.js 3D 場景

多數 3D 場景用 `ctx.world()` 就夠（`film.md`）：它已經處理天空、光、陰影、色調映射與鏡頭。下面是不經過 `ctx.world()`、自己管理 three.js 場景的寫法。

```js
create(ctx) {
  const T = ctx.THREE;
  ctx.bg('gradient');
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 16 / 9, 0.1, 100); cam.position.set(0, 1.2, 6);
  const mesh = new T.Mesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#5b9dff', roughness: 0.4 }));
  scene.add(mesh, new T.HemisphereLight('#ffffff', '#222233', 2.5)); ctx.track(mesh.geometry); ctx.track(mesh.material);
  // 把 3D 包成一個「可繪製物」，排進建立順序：背景 → 3D → 2D 圖層
  ctx.drawables.push({ render(out) { ctx.gfx.draw3D(scene, cam, out); } });
  const L = ctx.layer();
  L.text('3D 標題', { x: 120, y: 100, size: 64, font: 'bold' });
  return { update(s) { mesh.rotation.y = s.t * 0.5; mesh.position.y = Deck.ease.outBack(s.k(0, 0, 1.2)) - 1; } };
}
```

`ctx.gfx.draw3D(scene, camera, out, { exposure })` 會用 4 倍多重取樣與深度緩衝渲染 three.js 場景，做色調映射後疊在 `out` 已有的內容上（場景沒畫到的地方透明）。`ctx.drawables` 是依序繪製的清單，每個項目只需要有 `render(out, s)`。

需要完全掌控繪製順序時，回傳 `render(out, s)`，自己依序呼叫每個背景、粒子、圖層的 `.render(out, s)`。

## 自訂轉場

寫在 `deck.js`：

```js
Deck.transition('name', { dur: 1.1, glsl: 'vec4 tr(vec2 uv,float p){ return mix(A(uv),B(uv),ss(p)); }' });
```

`uv` 原點在左下；`A(uv)` 取舊畫面、`B(uv)` 取新畫面；`p` 是 0 到 1 的進度；`ss(x)` 是平滑曲線；另有 `uAsp`、`vnoise`、`fbm`、`hash12`、`rot2`。`tr` 之前可以定義自己的輔助函式。場景用 `enterWith: 'name'` 指定「進入這一頁」的轉場。讓固定外框不動的寫法見 `recipes.md`。

轉場定義加 `wait: true` 時，新頁等轉場結束才開始第 0 拍，而且到最後 10% 才開始繪製；給「整段都顯示上一頁、最後才換」的轉場用（`film.md` 的 `W.exitTo`）。

沒有 `wait` 時，轉場期間新頁已經在播第 0 拍。新頁裡沒有 `in` 的元件從轉場第一格就存在；外框、標誌這類固定元素要這樣寫。

## 預先載入的圖片與重繪

`L.sprite` 的 `paint` 只在建立與視窗縮放時執行。需要在之後重畫（圖片載入完成、影片下一格）時呼叫 `sprite.raster()`。選項 `raster: 0.75` 可降低該 sprite 的解析度倍率（每格都重畫的影片用）。`window.__ASSETS` 是 `{ 檔名: data URI }`，可在 `deck.js` 啟動時把圖片預先解碼，寫法見 `examples/brand-frame/deck.js` 的 `IMG`、`art`、`pic`、`video`。

## 字型

預設使用系統字型。要內嵌字型：把檔案放進 `fonts/`，建立 `fonts/fonts.json`：

```json
[{ "family": "Inter", "weight": "100 900", "file": "Inter.woff2" }]
```

再於 `deck.js` 指定角色：`Deck.font('display', { family: '"Inter", "Noto Sans TC", sans-serif', weight: 800 });`。繁體中文字型檔通常 5 MB 以上，會直接加進 HTML 大小。

沒有內嵌的字型會使用播放那台電腦安裝的版本，換電腦時字寬可能不同。只保留用到的字再內嵌的做法見 `delivery.md` 的「可攜版」。靜態字重每個檔一筆並寫明 `"weight": "700"`。

## 跨場景共用程式

每個場景檔各自獨立。要共用的函式寫在 `deck.js`，掛在 `Deck.my` 上：

```js
// deck.js
Deck.my = {
  box(L, label, x, y, w, h, tone) {
    return L.sprite(w, h, (c, sw, sh) => { Deck.draw.panel(c, 0, 0, sw, sh, { accent: Deck.colors[tone], bar: 'top' }); Deck.draw.text(c, label, { x: sw / 2, y: sh / 2, size: 30, font: 'bold', align: 'center', valign: 'middle', maxWidth: sw - 32 }); }, { x, y });
  },
};
// 場景裡：Deck.my.box(L, '標題', 120, 300, 400, 120, 'good');
```

## 除錯

- 網址加 `?quick` 跳過開場的縮圖預先產生，加 `#場景id-拍數` 直接開到某頁某拍。
- 網址加 `?motion=reduced` 或 `?motion=full` 指定減少動態或完整動態，加 `?px=1` 固定繪製解析度（每個 CSS 像素畫幾點），見「播放時的自動調整」。
- 瀏覽器主控台：`__deck.errors` 列出場景錯誤；`Deck.warnings` 列出版面警告；`__deck.jump('id', 1)` 跳頁。
- `node scripts/shot.mjs deck.html --check` 跑過所有頁面所有拍並回報錯誤，不產生圖片。
- `--tp 0.1,0.5,0.9` 截出轉場在這些進度的畫面；`--film id1,id2`（或 `all`）輸出連續畫格 `film-NN-id.png`，轉場一列、每拍一列，`--frames 6` 調整每列格數；`--pdf out.pdf` 另外輸出每拍一頁的 PDF。
- 講者按 N 開啟的備註面板會列出全部場景，點擊即跳頁。

## 播放時的自動調整

場景檔不用為這兩項寫任何設定。截圖（`?headless`）不受影響，一律是完整動態與完整解析度。

**解析度**：畫面持續約 1.5 秒明顯低於每秒 40 格時，內部繪製解析度降一級（100% → 80% → 65% → 50%），版面位置不變。載入時的單次停頓、切到背景分頁不算。降了就不再升回，因為每次改解析度都要重畫所有文字，本身會頓一下，來回切換更糟。唯一例外：降到最低仍然沒有變快（螢幕本身只有每秒 30 格，或瓶頸在 CPU），就恢復降級前的大小並停止偵測。`__deck.gfx.W` 是目前的繪製寬度；換大小時會呼叫場景的 `resize()`，自己用 `ctx.target` 畫一次就保留的內容要在那裡重畫。

**減少動態**：依系統的「減少動態效果」設定自動開啟，網址的 `?motion=` 優先，播放中按 M 切換。開啟時：

- 每一拍直接顯示完成畫面，用 0.35 秒淡入；換頁也是同樣的淡入，不播場景的轉場。前進、倒退、跳頁都一樣。
- `s.k()`、`s.at()`、`s.T` 直接是完成值，用故事時間控制的鏡頭會停在該拍的終點。
- `s.t` 停在這個場景的總長度，流動、漂浮、脈動因此靜止。自己用計時器、`performance.now()` 或影片做的動態不會停。
- 自動播放的每拍時間不變（`dur` + `hold`），配合錄好的旁白不會走位。

## 大畫布（破框）

| 介面 | 說明 |
|---|---|
| `Deck.pages.name = { title, beats, notes, create(ctx) }` | 頁面定義，寫法和場景相同，之後用 `Deck.mount` 放上畫布 |
| `Deck.mount(ctx, def, { x, y, w, beat0, travel })` | 把頁面放到畫布上。回傳 `{ rect: [x, y, w, h], update(s, cam) }`；頁面在鏡頭出發前隱藏，裡面的拍號與秒數自動換算；頁面內 `ctx.canvas` 為真 |
| `Deck.fit(x0, y0, x1, y1, pad = 1)` | 看得到這個矩形的鏡頭位置 `[x, y, log(zoom)]` |
| `Deck.camKeys([{ beat, at, v, ease }])` | 鏡頭關鍵格，縮放等比內插。`ease` 是 `Deck.ease` 裡的名稱字串（`'io2'`）；`s.k(beat, t0, t1, ease)` 的 `ease` 則是函式（`Deck.ease.io2`）。回傳 `apply(s, ...layers)`：設定圖層的鏡頭並回傳 `{ x, y, zoom }` |

完整做法與規則見 `canvas.md`。按 N：畫面下方顯示時間軸（每頁一列、橫向是每一拍，可點擊跳頁）與講稿。
