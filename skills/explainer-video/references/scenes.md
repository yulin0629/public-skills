# 寫場景

目錄：場景檔的規則、用什麼畫、時間、版面、動態、內建元件、音效、常見錯誤

## 場景檔的規則

一個場景一個檔：`scenes/<id>.js`。

```js
SCENE('S01', {
  // 選用：這個場景自己的音效 [名稱, 秒數]
  sfx: (K) => [['connect', K.T('送到廚房')], ['success', K.T('上菜')]],

  // 只跑一次：建立所有會用到的元素，全部放進 root，回傳之後要動的東西
  build(root, K) {
    const s = {};
    s.a = K.node(root, { x: 480, y: 500, label: '客人點餐' });
    s.b = K.node(root, { x: 1440, y: 500, label: '廚房', kind: 'main' });
    s.w = K.wire(root, [s.a.R, s.b.L], { color: K.C.acc });
    s.ok = K.mark(root, { x: 1440, y: 700, kind: 'ok' });
    return s;
  },

  // 每一格都跑：把第 t 秒的樣子設定好（t 從場景開頭算）
  draw(s, t, K) {
    K.show(s.a, t, K.T('客人點餐'), null, { kind: 'pop' });
    K.show(s.b, t, K.T('廚房'), null, { kind: 'pop' });
    K.drawWire(s.w, K.E.io(K.seg(t, K.T('送到廚房'), K.T('送到廚房') + 0.8)));
    K.stamp(s.ok, t, K.T('上菜'));
  },
});
```

整個場景的底色寫在 `SCENE` 裡：`bg: '#10201A'`，換場才不會閃出預設的淺色底。

`draw` 必須只看 `t` 就能畫出那一格。算圖時幾個 Chrome 同時跑，格子不照順序：
- 每次都要設定所有會動的屬性，不能累加，不能靠上一格的狀態。
- 不用 `Math.random()`、`Date`、`setTimeout`、CSS 動畫。要隨機用 `K.rnd(種子)`，在 `build` 裡先算好。

## 用什麼畫

`root` 是 SVG，做向量插畫就直接畫在這裡。內建元件只是方便，主角和場景要自己設計，畫法見 `looks.md`。做別的風格時，用這一幕自己的底層放 3D 算好的圖、產圖的素材、畫布或 WebGL；它疊在 SVG 下面，字、標籤、箭頭仍然畫在 SVG 上：

| 寫法 | 用途 |
|---|---|
| `K.canvas()` | 滿版 2D 畫布，回傳繪圖環境。手繪筆觸、粒子、光影、大量物件 |
| `K.canvas('webgl2')` | 滿版 WebGL。3D、光線、材質 |
| `K.html('<div>…</div>')` | HTML 和 CSS，回傳外層元素。3D 變形、混合模式、濾鏡、排版 |
| `await K.photo('圖.jpg')` | 載入照片或別的程式（Python、Blender）逐格算好的圖，再畫到畫布上 |

```js
SCENE('SEQ', {
  build: (root, K) => ({ x: K.canvas() }),
  async draw(s, t, K) {
    const n = String(Math.floor(t * 30) + 1).padStart(3, '0');
    s.x.drawImage(await K.photo('frames/' + n + '.jpg'), 0, 0);
  },
});
```

- `build` 和 `draw` 都可以是 `async`，算圖會等它完成。
- 外部函式庫：一般的 `.js` 放 `lib/` 會自動載入；ES 模組（檔名含 `module`）在 `build` 裡寫 `await import('../lib/three.module.js')`。Three.js 要自己給 `K.canvas('webgl2').canvas`。
- 一格如果要算超過一秒，整支片會很久。先降低取樣，或只在關鍵的一幕用。
- 自動檢查看不到畫布和 HTML 裡的字，要自己看對照圖。

## 時間

| 寫法 | 得到 |
|---|---|
| `K.T('一句話')` | 開始說這句話的秒數。同一句出現多次時，`K.T('一句話', 1)` 是第二次 |
| `K.Tend('一句話')` | 說完的秒數。只出現在 `show` 的字，得到的是那行字幕消失的時間，會比說完晚一點 |
| `K.S(2)` | 第 2 段旁白 `{s, e}` |
| `K.dur` | 場景長度 |
| `K.seg(t, a, b)` | t 從 a 到 b 時，0 到 1 的進度，超出範圍會夾住 |
| `K.E.io / out / in / back / expo / lin` | 緩動函式，包住進度用：`K.E.out(K.seg(t, 2, 2.6))` |
| `K.fade(t, 進, 出)` | 淡入淡出的 0 到 1 |
| `K.lerp(a, b, p)`、`K.mix('#色', '#色', p)` | 數值、顏色的中間值 |

句子要和旁白的字相同，標點可以省略，寫 `text` 或 `show` 的字都找得到；找不到會直接報錯。先跑 `build.mjs`，再看 `build/cues/S01.txt` 有哪些句子和秒數。

## 版面

座標就是像素，`K.W`、`K.H` 是畫面大小。字和重點放在 `K.TOP` 到 `K.BOTTOM` 之間，左右留 80。`K.BOTTOM` 以下只是不放字和重點，**不是畫面的邊**：背景、地板、桌面、人物的身體都要一直畫到 `K.H`，字幕疊在上面。半身的人物，身體要延伸到畫面外，或用桌子、櫃台這類前景遮住，不能切成一條平邊。直式最容易犯。

| 比例 | 大小 | 可用的高度 | 字級 |
|---|---|---|---|
| 16:9 | 1920×1080 | 60 到 900 | 主要 32 以上，說明 24 以上 |
| 9:16 | 1080×1920 | 60 到 1650 | 主要 46 以上，說明 32 以上 |
| 1:1 | 1080×1080 | 60 到 810 | 主要 40 以上，說明 28 以上 |

- 有寫 `note`（資料來源）的場景，小字預設在左上角。那個角落有臉、主角或標題時，用 `noteAt` 換一個乾淨的角落。`shots.mjs` 只查得到字蓋到它，圖蓋到它要自己看。
- 主圖要大，占可用區域一半以上。畫面空一大塊，通常是圖畫太小。
- 同一時間只有一個焦點。講完的東西用 `keep: 0.3` 淡成背景，或退場。
- 字卡以外的畫面，每個物件旁邊最多一行關鍵詞。完整句子交給字幕，對話泡泡也只放重點。
- 同一個東西在不同場景用同一個位置和顏色。前後對比（例如方角變圓角）用同一張圖改參數，看的人才知道哪裡變了。共用的圖寫在 `scenes/shared.js`，掛到 `window` 上。所有場景檔共用同一個範圍，常數和函式要寫在 `SCENE(...)` 裡面；寫在最外層又同名，後面那個檔案會整個失效。

## 動態

- 物件在旁白說到它的那一刻出現，不要在場景開頭全部擺好。結果不能比旁白或操作早出現：先按下按鈕，才顯示「完成」。
- 能演過程就演過程：線畫過去、數字滾動、形狀變形、東西被推開。只有淡入的影片看起來像投影片。
- 超過兩秒沒有任何東西動，通常是漏演了旁白講的過程，先補那個過程。`runPulses` 的流動點、縮放只用在真的在流動、在運作的東西，不要拿來填空檔。結論停著讓人看清楚是對的。
- 重要的結論出現後至少停兩秒半。旁白太短時，在 `video.json` 加 `hold`。
- 只用 SVG 的場景，鏡頭會自動慢慢推近一點點。不想要就寫 `cam: false`。
- 換景別用 `K.look`。把會一起動的圖放進同一個 `K.g`，標籤放在外面才不會跟著放大或跑出畫面：

```js
draw(s, t, K) {
  // [從第幾秒開始移, 要放到畫面中央的 x, y, 放大幾倍]
  K.look(s.world, t, [[0, 960, 500, 1], [K.T('四個尖角'), 1150, 380, 2.6], [K.T('整架飛機'), 960, 500, 1]]);
}
```

- 左右對照：同一張圖畫兩份，各放進一個 `K.g`，用 `transform` 移到左右兩邊，餵同一個 `t`，只改要比較的那個參數。

## 內建元件

所有元件的第一個參數是父層。`show`、`op`、`put` 收元件，也收 `K.g`、`K.el` 建出來的元素。

| 元件 | 用途 |
|---|---|
| `K.show(元件, t, 進場, 退場或 null, {kind, keep, din, dout, dist, max, scale, at})` | 進退場。`kind`：up、down、fromLeft、fromRight、pop、zoom、drop、fade |
| `K.look(群組, t, [[秒, x, y, 倍率], …], {dur})` | 鏡頭移動和縮放，`dur` 是移動花幾秒，預設 1 |
| `K.op(元件, 0..1)`、`K.put(元件, x, y, 縮放, 角度)` | 直接設定不透明度、位置。`put` 用在以自己原點為中心的東西（`chip`，或自己用 `K.g` 畫在 0,0 附近的圖） |
| `K.text(父, x, y, 字, {size, weight, fill, anchor, mono, ls, lh})` | 文字。`\n` 換行，`anchor`：start、middle、end；y 是文字中線 |
| `K.wrap(字, 字級, 最大寬)`、`K.tw(字, 字級, 粗細)` | 自動換行（回傳陣列）、量寬度 |
| `K.node(父, {x, y, w, h, label, sub, size, subSize, kind})` | 方塊，x、y 是中心。`size` 預設 32、`subSize` 預設 22，是給橫式用的，直式和方形要自己加大。`.L .R .T .B` 是四邊中點，給 `wire` 用。`kind`：plain、main、ext、ghost、bad、warn、hot |
| `K.paint(node, kind, p)` | 方塊漸變成另一種 kind |
| `K.wire(父, [[x,y],…], {color, w, dash:[實,空], arrow, curve})`、`K.drawWire(wire, 0..1)` | 線或箭頭，畫出多少。`arrow: false` 是沒有箭頭，`curve` 是彎多少（只用兩個點） |
| `K.pulses(父, wire, {n, r, color})`、`K.runPulses(p, t, {speed, on, from, to})` | 沿著線流動的點 |
| `K.panel(父, {x, y, w, h, title, fill, stroke})` | 卡片，x、y 是左上角 |
| `K.chip(父, {text, size, fill, color})` | 小標籤，用 `put` 移動 |
| `K.solid(父, 路徑, {fill, light, dark, from, depth, shadow})` | 有光影的形狀：漸層、暗邊、亮邊、地上的影子。要立體感時用，`light`、`dark` 照這支片的配色給，不要都用預設。`from` 是光來的方向（225 左上，270 正上），`depth` 是暗邊多厚。回傳 `{g, inner}`，紋路和反光畫進 `inner`，不會超出輪廓 |
| `K.grad([色, …], {angle, radial, cx, cy, r})` | 漸層，放進 `fill` 或 `stroke`。每一項可以寫 `[色, 位置 0..1, 不透明度]` |
| `K.blur(元素, 像素)` | 柔邊：遠景和前景的景深、影子、光暈 |
| `K.tag(父, {x, y, text, kind, size, anchor, box})` | 標籤，白字加描邊，`box: true` 才有膠囊底。`kind`：src、ok、no、warn、ink、ext；`anchor` 預設 start，`x` 是左緣，要置中就寫 middle |
| `K.badge(父, {x, y, n})` | 數字圓圈 |
| `K.mark(父, {x, y, r, kind})`、`K.stamp(mark, t, 進場)` | 打勾、打叉、驚嘆號（ok、no、warn），蓋章效果 |
| `K.bubble(父, {x, y, w, text, size, anchor, tail, fill, color})` | 對話泡泡，自動換行。`y` 是上緣；`anchor` 是 start 時 `x` 是左緣，end 時是右緣；`w` 是最大寬度，字少就自動縮窄；`tail` 是尾巴在左下或右下：l、r。回傳的 `x y w h` 是實際大小，可以用來排下一個東西 |
| `K.roll(文字, t, 開始, 秒數, 從, 到, {dec, pre, suf})` | 數字滾動，先快後慢。碼表、倒數要跟真實時間走，改用 `K.lerp(從, 到, K.seg(t, 開始, 結束))` |
| `K.typer(文字, 全文, 0..1)` | 逐字打出 |
| `K.wave(父, {x, y, w, h, n, color, seed})`、`K.waveP(wave, a, b, 色)` | 聲波，把一段上色 |
| `K.icon(父, 名稱, {x, y, s, color, sw})` | 線條圖示，x、y 是中心 |
| `K.image(父, '檔案', {x, y, w, h, rx, fit})` | 截圖或照片，路徑從專案資料夾算，`fit`：cover、contain |
| `K.el(父, 'path', {屬性})`、`K.g(父)`、`K.set(元素, {屬性})` | 自己畫 SVG。主角、場景、主題專屬的圖都用這個畫 |

圖示：user、users、mic、speaker、mute、lock、unlock、doc、search、phone、hangup、bolt、clock、trash、book、eye、shield、cloud、robot、headset、ear、scissors、server、pen、clipboard、calc、check、x、flag、toggle、list。

顏色 `K.C`：bg、ink、mute、line、card、acc、accM、accL（主色深、中、淺）、bad、badL、warn、warnL、alt、altL（灰藍）、info、infoL（藍）。用名稱取色，換 `theme` 時整支片才會一起換。字卡的顏色在 `theme.cover`：bg、glow、text、soft、dim、acc。

## 音效

`whoosh` 轉場、`pop` 出現、`click` 小動作、`connect` 接上、`success` 成功、`error` 出錯、`ding` 提示、`crack` 裂開或斷掉、`rumble` 低沉的轟隆（雷聲、爆炸、重物落地）。

需要別的聲音（心跳、門鈴、引擎）時，把檔案放在專案的 `sfx/名稱.wav`（mp3、m4a 也可以），`sfx` 裡直接寫那個名稱。聲音可以自己錄，或用授權允許的檔案。`crack`、`rumble` 和自己放的聲音跟旁白差不多大聲，所以排在旁白停頓的地方，用 `hold` 或 `start` 留時間。跟著數秒時，聲音常會剛好落在某個數字上：晚一點放，或把音量調低，讓數字聽得清楚。

第三個數字調音量，單位 dB：`['rumble', 2.5, -12]` 是遠方的悶雷，可以墊在旁白下面。

用 `show` 進場的物件會自動配輕音，彼此至少隔半秒，所以 `sfx` 只列重要的時刻，一幕一到四個。一種聲音固定代表一種意思。

## 常見錯誤

| 看到的 | 原因 | 修法 |
|---|---|---|
| 「旁白裡找不到……」 | 句子和旁白的字不同，或在別的場景 | 照 `build/cues/<id>.txt` 的字寫 |
| 「還沒有畫面」「對不上任何場景 id」 | 少了場景檔，或 `SCENE('…')` 的 id 和 `video.json` 不同 | 檔名、`SCENE` 的 id、`video.json` 的 id 三個要一樣 |
| 「超出安全範圍」 | 字太靠邊，或跟著東西走進走出畫面 | 往內移；進出畫面的東西，字先淡出再走。招牌、門牌這類本來就會被鏡頭切到的字，在它的群組加 `'data-free': 1`，不再檢查。字被誤認成某個方塊的內容而報「比外框寬」時也一樣 |
| 「提醒　構圖」 | 同一張圖連續十五秒以上幾乎沒變 | 用 `K.look` 換景別，或把其中一幕改成別的視角 |
| 物件縮放時飄走 | 自己用 `K.g` 畫的圖沒有中心點 | 設 `g._o = [中心x, 中心y]`，或在 `show` 給 `at` |
| 預覽正常，成品某些格不對 | `draw` 依賴上一格 | 每次都設定全部屬性 |
| 物件提早出現 | `draw` 裡漏了控制它 | 每個元素都要有一個進場時間 |
| 退場後還留著淡影 | 用了 `keep` | 退場要消失就不要寫 `keep` |
