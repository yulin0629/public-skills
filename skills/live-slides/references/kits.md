# Kits：現成的頁面積木

字幕積木 `Deck.kit.captions` 的說明在 `film.md`（2D 頁面也能用）。

> **先看 `DESIGN.md`。** 這份文件列的積木、背景與轉場都帶有引擎範例的外觀（深色底、發光、玻璃質感面板）。簡報有自己的設計方向時，只取用與它相符的項目，或只把這裡當成寫法參考，改用 `deck.js` 裡依品牌寫的元件。不要因為這裡有現成的就套用。

所有 kit 都是 `Deck.kit.名稱(L, 資料, 選項)`，第一個參數是 `ctx.layer()` 建立的圖層。kit 會自己排版、自己依拍數進場，不需要寫 `update`。

共通的時間選項：

| 選項 | 意義 | 預設 |
|---|---|---|
| `beat` | 第幾拍出現（0 起算） | 0 |
| `at` | 該拍開始後第幾秒 | 0.2 |
| `each` | 多個項目之間相隔幾秒 | 各 kit 不同 |
| `perBeat` | `true` 時每個項目各佔一拍（第 i 個項目在 `beat + i`） | false |
| `style` | 進場樣式，見 `catalog.md` | 各 kit 不同 |
| `out` | 在第幾拍退場：數字，或 `{ beat, at, dur }` | 不退場 |

項目本身也可以帶 `beat` / `at` / `out` 覆寫，例如 `{ title: '…', beat: 2 }` 讓這一張卡片到第 3 拍才出現。`beat` 從 0 起算：`beat: 2` 是按了兩下之後。

**退場與換內容**：`Deck.kit.cards(L, items, { beat: 0, out: 2 })` 會在第 2 拍淡出，同一塊位置就能放第 2 拍才進場的另一個 kit。要一次換掉很多東西時，改用兩個圖層：`ctx.layer({ out: 2 })` 與 `ctx.layer({ in: 2 })`。

**回傳值**都是引擎元件（Sprite / Text / Rect / Path），可在 `update(s)` 裡直接改 `x`、`y`、`alpha`、`scale`、`rotation`；Sprite 與 Rect 另有 `w`、`h`。你設的 `alpha` 會與進退場動畫相乘，不會互相覆蓋。

**字級**：kit 的小標籤（`kicker` 26、卡片 `tag` 24、`placeholder` 的 `hint` 18）是刻意較小的標示字，不算內文。內文一律 26 以上。

座標一律是 1920×1080 空間。`x`、`y` 是左上角，除非另外說明。

---

## header：頁首

```js
const h = Deck.kit.header(L, { kicker: '第二章', title: '為什麼訂單會重複送出？', sub: '副標，可省略' }, { beat: 0 });
// h.bottom 是頁首底部的 y，內容從這裡往下排
```

選項：`x=120`、`y=76`、`size=62`（標題字級，超過兩行會自動縮到最小 40）、`maxWidth=1680`、`kickerSize=26`、`subSize=32`、`kickerColor`。
回傳 `{ kicker, title, sub, bottom }`。`bottom` 的典型值：kicker 加單行標題約 230，再加一行副標約 290。內容從 `h.bottom` 開始排到 y=1000，可用高度約 710 到 770。

## cards：卡片格

```js
Deck.kit.cards(L, [
  { tag: '01', title: '標題', body: '一段說明', tone: 'accent' },
  { tag: '02', title: '標題', body: ['條列一', '條列二'], tone: 'good', marker: 'check' },
], { y: 300, h: 420, cols: 2, beat: 0, at: 0.4, each: 0.15 });
```

- 項目：`tag`（小標籤）、`title`、`body`（字串，或字串陣列＝條列）、`tone`（accent / accent2 / good / bad / warn / dim 或 CSS 顏色）、`marker`（dot / num / check / cross / none，只對條列有效）。
- 選項：`x=120`、`y=300`、`w=1680`、`h`（整個格子區的總高，預設到 y=1000）、`cols`（預設：4 張以內排一列，5 到 6 張排 3 欄，更多排 4 欄）、`gap=28`、`titleSize=38`、`bodySize=28`、`tagSize=24`、`bar`（色條位置 left / top / none）、`align`（left / center）、`valign`（top / middle）、`grow`。
- **卡片比內容高時，文字會放大**（最多 1.5 倍，`grow: 1.8` 可調高、`grow: false` 關閉），所以讓卡片填滿版面是安全的，不必為了避免留白把卡片縮矮。放大的規則：
  - 同一次 `cards` 呼叫裡所有卡片用同一個倍率（取各卡能接受的最小值），字級一致。
  - 不會放大到讓任何一行多折一行；內容高度到卡片可用高度的九成就停。所以字多的卡片會限制整組的倍率。
  - 放大後仍有留白時，用 `valign: 'middle'` 讓內容在卡片內垂直置中（每張卡各自置中，內容行數差很多時標題高度會參差，這時維持預設的靠上）。
- 文字放不下時會整組縮小，內文縮到 26 以下 `shot.mjs` 會印 `[layout]` 警告：代表卡片太矮或字太多，要加高、刪字或拆頁。換行後最後一行只剩一個字（孤字）也會警告。
- 高度需求（預設字級）：只有標題約 110；標題加一行內文約 170；tag 加標題加兩行內文約 250。每張卡片低於 110 會警告。
- 回傳 sprite 陣列。

## bullets：條列

每一條是可逐字動畫的文字，適合「一拍一句」的重點頁。

```js
Deck.kit.bullets(L, [
  '第一個重點',
  { text: '第二個重點，可以用 `code` 與 **粗體**', sub: '補充說明的小字' },
], { y: 320, size: 44, marker: 'num', perBeat: true });
```

選項：`x=120`、`y=300`、`w=1680`、`size=40`、`gap=26`、`marker`（dot / num / check / cross / none）、`tone`。項目可以個別指定 `marker` 與 `tone`（例如一條 `cross`、一條 `check`）。回傳 `{ items, bottom }`。

條列不會自動放大。要填滿高度 H 的 n 條單行條列：`size` 取 44 到 64，`gap ≈ (H − n × size × 1.35) / (n − 1)`；建立後用回傳的 `bottom` 確認位置。

## chips：標籤列（會自動換行）

適合指令清單、關鍵字、技術名稱。

```js
Deck.kit.chips(L, ['/start', '/build', { label: '/deploy', tone: 'warn' }], { x: 120, y: 400, w: 800, size: 28, beat: 1 });
```

選項：`size=28`、`gap=14`、`tone`、`filled`（實心）、`font`（預設 medium；指令可用 `'mono'`）。回傳 `{ items, bottom }`，`bottom` 是最後一列的底部 y，用來接著排下一個元件。

單一標籤用 `Deck.kit.pill(L, '文字', { x, y, size, tone, filled, in, out })`。`(x, y)` 是左上角（`align: 'center'` 時 x 是中心）；寬高自動，建立後讀 `sprite.w`、`sprite.h`（高 = size × 2）。

## flow：流程（方塊加自動畫出的箭頭）

```js
Deck.kit.flow(L, [
  '填寫表單',
  { label: '寫入資料表', sub: '自動寫入' },
  { label: '檢查欄位', tone: 'warn' },
  { label: '更新頁面', tone: 'good' },
], { y: 480, h: 150, beat: 1, each: 0.4 });
```

- 節點：字串或 `{ label, sub, tone }`。文字會自動縮小塞進方塊。
- 選項：`dir`（`'h'` 橫向，`h` 是節點高；`'v'` 直向，`h` 是總高）、`x=120`、`w=1680`、`gap=64`、`size=32`、`subSize`（預設為 size 的 0.74 倍、最小 22）、`mono: true`（標籤用等寬字，適合指令鏈）、`widths: 'content'`（依文字長度分配方塊寬度）、`pulse: true`（箭頭上有小點持續流動，表示資料在跑）、`perBeat`。
- 所有方塊用同一個字級：放得下時會隨方塊高度放大（最多 1.5 倍、不增加行數，`grow: false` 關閉），放不下時先折行再縮小。`gap` 越大方塊越窄，標籤越容易折行。
- 橫向超過 5 個節點時每個方塊會太窄，改用直向或拆成兩列。
- 回傳 `{ nodes, arrows, bottom }`：`nodes` 是 Sprite（有 `x`、`y`、`w`、`h`），`arrows` 是 Path（有 `pointAt(t)`）。

## graph：節點與連線（架構圖、狀態機）

方塊位置由你決定，連線會自動接到方塊邊緣，不必自己算端點。

```js
const G = Deck.kit.graph(L, {
  nodes: [
    { id: 'web',  label: '網頁介面', sub: '登入後才能用', x: 120, y: 300, w: 420, h: 130 },
    { id: 'pr',   label: '排程工作',   sub: '每小時執行一次', x: 120, y: 480, w: 420, h: 130, beat: 1 },
    { id: 'core', label: 'OrderService',  mono: true, tone: 'good', filled: true, x: 900, y: 380, w: 460, h: 150 },
    { id: 'done', label: 'completed', mono: true, tone: 'good', x: 1500, y: 300, w: 300, h: 100, beat: 2 },
  ],
  edges: [
    { from: 'web', to: 'core' },
    { from: 'pr',  to: 'core', label: '202 Accepted', pulse: true },
    { from: 'core', to: 'done', tone: 'good', dash: true },
  ],
}, { beat: 0, size: 30 });
// G.nodes.core 是 Sprite，G.edges[i] 是 Path
```

- 節點：`id`、`label`、`sub`、`x`、`y`（左上角）、`w=280`、`h=110`、`size`、`subSize`、`tone`、`filled`（實心底色，用來標示核心）、`mono`、`beat`、`at`。`sub` 的字級預設是 `size` 的 0.74 倍（最小 22），可在節點或 kit 選項上用 `subSize` 指定。
- 連線：`from`、`to`、`label`、`tone`、`dash`（虛線）、`curve: 'line'`（強制直線，預設是水平或垂直出入的曲線）、`fromSide` / `toSide`、`bend`、`arrow: false`、`pulse`、`beat`、`at`。未指定時，連線在兩端節點都出現之後才畫出。
- **自動選邊**：比較兩個方塊之間的水平空隙與垂直空隙，哪個大就走那個方向（左右邊或上下邊）。斜向的節點可能選到你不想要的邊。
- **指定出入邊**：`fromSide` / `toSide` 可設 `'left'`、`'right'`、`'top'`、`'bottom'`，連線會垂直於該邊離開與抵達。用來畫回邊、繞過中間節點的旁路、迴圈：

```js
{ from: 'pub', to: 'draft', fromSide: 'top', toSide: 'top', tone: 'bad', dash: true, label: '失敗自動降級' }   // 從上方拱回去
{ from: 'tool', to: 'cmd', fromSide: 'bottom', toSide: 'right' }                                              // 往下再轉進右邊
```

  `bend`（預設 0.45）控制弧度，越大拱得越高。
- **標示作用中的節點**：節點是 Sprite，不能變色。在它上面疊一個 Rect 外框，用節點的位置與尺寸：`const n = G.nodes.draft; const hi = L.rect({ x: n.x - 6, y: n.y - 6, w: n.w + 12, h: n.h + 12, radius: 22, stroke: 'warn', strokeWidth: 4, glow: 0.4, in: false });`，再於 `update` 裡設 `hi.alpha`。
- 回傳 `{ nodes: { id: Sprite }, edges: [Path], labels: [Text] }`。

## pulse：沿著線移動的點

```js
const line = L.path(Deck.path.curveH(300, 500, 1500, 700), { width: 3, color: 'dim', in: { beat: 1, at: 0.2, dur: 0.8 } });
Deck.kit.pulse(L, line, { count: 4, size: 12, color: 'accent', speed: 0.3 });           // 線畫完後，4 個點循環流動
Deck.kit.pulse(L, line, { size: 18, color: 'warn', progress: (s) => s.k(2, 0, 1.5) });  // 一個游標，第 2 拍從頭走到尾
```

選項：`count=3`、`size=10`、`color`、`glow=0`、`speed=0.35`（每秒走幾條線長）、`phase`（0 到 1 的起始位置偏移；同一條線要放不同顏色的點時，各呼叫一次並給不同 `phase`）、`beat` / `at`（何時出現，預設在線畫完之後）、`progress`（給函式就變成單一游標，回傳 0 到 1 的位置；**回傳小於 0 或大於 1 時游標隱藏**，等於 0 或 1 時停在端點）。適用任何 `L.path`，包含 `flow` 與 `graph` 回傳的箭頭。回傳 Rect 陣列。

## mindmap：由左到右的樹狀圖

```js
Deck.kit.mindmap(L, {
  root: '店長',
  branches: [
    { label: '進貨', children: ['選品', '下訂', '驗收'] },
    { label: '排班', children: ['早班', '晚班'] },
  ],
}, { x: 110, y: 170, w: 1700, h: 800, beat: 0, childBeat: 1 });
```

第 `beat` 拍出現根節點與主枝，第 `childBeat` 拍展開細項。想先只出根節點（例如先提問），設 `rootBeat: 0, beat: 1, childBeat: 2`。細項字級會自動縮小到整列放得下（縮到 22 以下會警告）。

`w` 是可用的版面寬度：樹會依內容決定實際寬度，並在 `w` 內水平置中（`align: 'left'` 改為靠左）。選項：`size=32`（主枝）、`childSize=27`、`rootSize=46`、`tones`（各枝顏色）、`branchGap=150`。
回傳 `{ root, branches, children, links }`。

## compare：前後對照

```js
Deck.kit.compare(L, {
  left:  { label: 'BEFORE', title: '修改前', items: ['按鈕只寫「提交」'] },
  right: { label: 'AFTER',  title: '修改後', items: ['按鈕寫「送出訂單」'] },
}, { y: 300, h: 600, beat: 0, rightBeat: 1 });
```

左邊預設紅色加叉號，右邊預設綠色加勾號（用 `tone`、`marker` 覆寫）。`rightBeat` 設成 `beat + 1` 可以先讓聽眾看問題、再按一下揭曉解法。選項：`x=120`、`w=1680`、`h`（預設到 y=1000）、`gap=72`（最小 56，留給中間的箭頭）、`size=30`、`titleSize=40`、`grow`、`valign`。和卡片一樣，面板比內容高時文字會放大（兩邊同一倍率、不增加行數）。因此條列較長時放大幅度有限，面板會留白：用 `valign: 'middle'` 置中，或縮短條列。每邊可用的文字寬度 = (w − gap) / 2 − 72。回傳 `{ left, right, arrow }`。

## terminal：會自己打字的終端機

```js
Deck.kit.terminal(L, [
  '$ cd my-project',
  '$ npm run dev',
  'server ready',                              // 不是 $ 或 > 開頭 = 輸出，直接淡入
  { t: '> 開啟首頁', color: 'accent', beat: 1 },   // beat：從這行開始算下一拍
], { x: 120, y: 320, w: 1000, h: 480, title: 'zsh', beat: 0 });
```

選項：`size=28`（行數放不下會自動縮小）、`cps=38`（每秒字數）。回傳 `{ window, lines }`。

## command：單行指令框

```js
Deck.kit.command(L, 'npm install my-package', { x: 120, y: 860, w: 1200, beat: 1 });
```

太長會自動縮字。選項：`size=30`、`prompt='$'`、`tone`。回傳 `{ box, text, w, h, bottom }`。

## stat：會數上去的大數字

```js
Deck.kit.stat(L, { value: 87, suffix: ' 筆', label: '本週訂單' }, { x: 960, y: 500, size: 200, color: 'accent', beat: 1 });
```

資料：`value`、`from=0`、`decimals`、`prefix`、`suffix`（與數字同字級）、`label`、`format(v)`。`value` 給字串時不數數、直接顯示。給了 `format` 就不再套用 `prefix` / `suffix`。
選項：`x`、`y` 是數字的中心；`size=170`、`align`、`dur=1.4`、`labelSize`（預設 size 的 0.2 倍、最小 28）、`labelWidth=700`（label 超過會換行）。label 置於 `y + size × 0.62`。回傳 `{ number, label, bottom }`。

`format` 範例，把分鐘數顯示成「時:分」，從 03:04 倒數到 01:58：

```js
Deck.kit.stat(L, { from: 184, value: 118, format: (v) => { const m = Math.round(v); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }, label: '平均等待時間' }, { x: 1400, y: 600, size: 150, color: 'good', beat: 2 });
```

## bars：長條圖

```js
Deck.kit.bars(L, [
  { label: '2023', value: 374, display: '6h 14m' },
  { label: '2026', value: 383, display: '6h 23m' },
], { x: 200, y: 320, w: 1200, h: 600, min: 340, highlight: 1, beat: 0 });
```

`highlight` 是要凸顯的那一根（其餘變灰）。差距小的資料用 `min` 墊高基準線，**但要在畫面或口白交代基準不是 0**。選項：`max`、`barRatio=0.56`、`size=30`。回傳 `{ bars, values, labels }`。

## placeholder：素材佔位

```js
Deck.kit.placeholder(L, '後台截圖：訂單列表', { x: 1000, y: 320, w: 800, h: 500, beat: 0, hint: 'assets/orders.png' });
```

選項：`size=28`（說明文字；框太窄會自動縮小）、`hint`（底部一行 18 級的檔名小字，會顯示在畫面上，不需要就別給）。說明文字可用 `\n` 換行，也支援行內標記。框寬低於 300 時說明文字請控制在 8 個字以內。

素材到位後換成 `L.image('orders.png', { x, y, w, h, radius: 16, in: {...} })`。

## quote：置中的大句子

```js
Deck.kit.quote(L, '能跑，不等於好維護。', { size: 110, beat: 0 });
```

選項：`x=960`、`y=540`（中心）、`maxWidth=1500`、`by`（glyph / word / line）、`style`。回傳 Text 元件。

---

## 自己畫卡片：`Deck.draw`

kit 不夠用時，用 `L.sprite(w, h, paint, { x, y, in })` 自己畫。`paint(c, w, h)` 拿到的是 Canvas 2D context，座標是 sprite 自己的 w×h：

```js
L.sprite(700, 300, (c, w, h) => {
  Deck.draw.panel(c, 0, 0, w, h, { accent: Deck.colors.warn, bar: 'top' });   // 圓角面板
  const t = Deck.draw.text(c, '標題 `code`', { x: 32, y: 30, size: 36, font: 'bold', maxWidth: w - 64 });
  Deck.draw.body(c, ['條列一', '條列二'], { x: 32, y: 30 + t.height + 12, w: w - 64, h: 180, size: 28, marker: 'check' });
}, { x: 120, y: 400, in: { beat: 0, at: 0.3 } });
```

- `Deck.draw.panel(c, x, y, w, h, { fill, stroke, radius, accent, bar, wash })`：`accent` 是 CSS 顏色（用 `Deck.colors.warn` 取主題色），`bar` 為 left / top / none，`wash` 是 0 到 1 的底色暈染強度（預設 0.13）。
- `Deck.draw.text(c, 文字, { x, y, size, font, color, align, valign, maxWidth, leading, fit: { h, min } })` → 回傳排版結果（`.width`、`.height`）
  - 選項與 `L.text` 相同：預設 `size: 40`、`font: 'sans'`、`color: 'ink'`，顏色可用主題色名；`align: 'center'` 時 x 是中心，`valign: 'middle'` 時 y 是中心，`valign: 'bottom'` 時 y 是文字底部。
  - **沒給 `maxWidth` 就不換行，超出 sprite 的部分會被裁掉**（會有 `[layout]` 警告）。給了 `maxWidth` 會自動換行，所以下一個元素要用回傳的 `.height` 往下排，不要寫死 y。
  - `fit: { h: 120, min: 20 }`：排版後若高度超過 h，逐步縮小字級直到放得下或到達 min。
- `Deck.measure(文字, { size, font, maxWidth })` → `{ width, height, lines }`：建立元件之前先量寬高（例如依文字寬度決定方塊寬度）。
- `Deck.draw.body(c, 字串或陣列, { x, y, w, h, size, marker, color })` → 回傳用掉的高度
- `Deck.draw.check / cross / dot(c, x, y, 尺寸, 顏色)`

sprite 的內容只畫一次（之後由 GPU 做位移、縮放、淡入），所以隨時間變化的東西不要畫在裡面，改用多個元件各自進場。
