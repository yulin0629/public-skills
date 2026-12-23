# 目錄：背景、轉場、進場樣式、粒子

> **先看 `DESIGN.md`。** 這份文件列的積木、背景與轉場都帶有引擎範例的外觀（深色底、發光、玻璃質感面板）。簡報有自己的設計方向時，只取用與它相符的項目，或只把這裡當成寫法參考，改用 `deck.js` 裡依品牌寫的元件。不要因為這裡有現成的就套用。

## 背景 `ctx.bg(name, { colors, intensity, speed, p, focus })`

`colors` 是三個顏色 `[底色, 主色, 副色]`，可用 CSS 顏色或主題色名。`intensity` 預設 1（0.5 較含蓄）。回傳的物件可在 `update` 裡即時改：`bg.intensity`、`bg.p`、`bg.speed`、`bg.focus = [u, v]`、`bg.colors([...])`。

`focus` 是 0 到 1 的畫面比例，**原點在左下角**：`[0.25, 0.7]` 是左側偏上。對應 1920×1080 座標：`u = x / 1920`、`v = 1 − y / 1080`。

線條較亮的背景（`contour`、`grid`）會穿過文字。內容多的頁面把 `intensity` 降到 0.5 到 0.7。

| 名稱 | 畫面 | 適合 |
|---|---|---|
| `solid` | 純色 | 需要最高對比的密集資訊頁 |
| `gradient` | 兩團柔光緩慢呼吸 | 一般內容頁的預設選擇 |
| `aurora` | 流動的極光帶 | 章節開場、較抒情的頁 |
| `grid` | 透視網格地板延伸到地平線；`p` 加速前進 | 技術、架構、「往前走」 |
| `stars` | 緩慢飄移的星空；`p` 拉出速度線 | 封面、收尾、宏觀視角 |
| `dots` | 半色調點陣從 `focus` 向外脈動 | 資料、系統、訊號 |
| `flow` | 液態的墨與煙 | 混亂、問題、不確定 |
| `paper` | 淺色紙質 | 淺色主題、引言、手寫感 |
| `terminal` | 掃描線與微弱雜訊 | 指令、程式、終端機內容 |
| `spotlight` | 暗場中的一盞聚光燈；`focus` 是位置、`p` 是半徑 | 單一重點、人物介紹 |
| `contour` | 緩慢變形的等高線 | 規劃、地圖、策略 |
| `bokeh` | 上升的散景光斑 | 社群、人、溫度 |

淺色主題：把 `Deck.theme({ bg: '#f6f4ef', ink: '#15171c', dim: '#5b6474', panel: 'rgba(0,0,0,0.04)', panelStroke: 'rgba(0,0,0,0.14)', post: { bloom: 0, vignette: 0.15, grain: 0.03 } })`，背景用 `paper` 或 `solid`。

同一章節沿用同一個背景與配色，聽眾才感覺得到章節切換。

## 轉場 `enterWith: 'name'`

寫在場景上，指「進入這一頁」時使用。

| 名稱 | 秒數 | 畫面 | 適合 |
|---|---|---|---|
| `fade` | 0.7 | 交叉淡化 | 同一段落內的連續頁 |
| `wipe` | 1.1 | 斜向柔邊掃過 | 一般換頁 |
| `push` | 1.0 | 新頁從右推入 | 步驟、順序、「接下來」 |
| `pushUp` | 1.0 | 新頁從下推入 | 深入一層、往下細看 |
| `iris` | 1.2 | 圓形由中心展開 | 聚焦到一個重點 |
| `zoom` | 1.3 | 穿越舊畫面飛進新畫面 | 換章節、進入實戰 |
| `doors` | 1.2 | 左右兩扇門拉開 | 揭曉、進入新階段 |
| `blinds` | 1.3 | 直條依序翻面 | 清單、多項目 |
| `shutter` | 1.1 | 橫條交錯滑入 | 對照、切換視角 |
| `dissolve` | 1.4 | 雜訊燒蝕 | 舊做法被取代 |
| `wash` | 1.6 | 水墨由上往下暈開 | 抒情、收尾 |
| `glitch` | 0.9 | 數位錯位與色偏 | 事故、出錯、踩坑 |
| `pixel` | 1.0 | 馬賽克化再還原 | 資料、模型、重新解析 |
| `flash` | 1.0 | 閃白 | 重大揭曉、結論 |
| `swirl` | 1.3 | 旋轉扭曲 | 翻轉、反直覺 |
| `whip` | 0.8 | 快速橫甩帶動態模糊 | 節奏快的連續頁 |
| `match` | `enterDur` | 上一頁的最後一格變成新場景裡的一張圖，鏡頭退出來（`film.md`） | 「這只是其中之一」「退一步看」 |

表外另有一種不靠內建轉場的銜接：上一頁的鏡頭直線放大到某個物件鋪滿，鋪滿的同時就是下一頁（`film.md` 的「按一次就到位：`W.exitTo`」）。

原則：先依 `design.md` 第九節寫出「上一頁的什麼變成下一頁的什麼」，再來這裡找符合的；沒有符合的就自訂。表裡的「適合」欄是這個轉場本身帶的意思。只因為這裡有現成的就輪流套用，觀眾看到的是特效，看不出兩頁的關係。

轉場進行時，新頁的第 0 拍動畫已經開始播放，所以推入、掃入的畫面上會看到新頁的標題正在升起。第 0 拍的內容因此要能代表這一頁（至少有頁首），不要把第 0 拍留空。

自訂轉場（寫在 `deck.js`）：

```js
Deck.transition('slideDiag', { dur: 1.0, glsl: 'vec4 tr(vec2 uv,float p){ float k=step(uv.x+uv.y, p*2.); return mix(A(uv), B(uv), k); }' });
```

`A(uv)` 取舊畫面、`B(uv)` 取新畫面，另有 `uAsp`（寬高比）、`uTime`、`ss(x)`（smoothstep 0..1）以及 `vnoise`、`fbm`、`hash12`、`rot2`。

## 文字進場樣式（Text）

`in: { beat, at, dur, style, by, stagger }`

| style | 效果 |
|---|---|
| `rise`（預設） | 每個字從行的下緣升起，帶裁切 |
| `fade` | 淡入 |
| `type` | 打字機，一次一個字 |
| `drop` | 從上方落下並回彈 |
| `pop` | 由小彈大 |
| `scatter` | 從四散的位置飛回 |
| `soft` | 輕微位移加淡入 |
| `none` | 到時間直接出現 |

`by`：`'glyph'`（逐字，預設）、`'word'`（逐詞）、`'line'`（逐行）。`stagger` 0 到 0.9，越大越分散。長段落用 `by: 'line'` 或 `fade`，逐字升起只適合短標題。

## 元件進場樣式（Sprite / Rect / Path / kit 的 `style`）

| style | 效果 |
|---|---|
| `rise`（Sprite 預設） | 由下往上滑入並淡入 |
| `drop` | 由上往下 |
| `left` | 從右邊滑進來（往左移動） |
| `right` | 從左邊滑進來（往右移動） |
| `fade`（Rect 預設） | 淡入 |
| `pop` | 由小彈大 |
| `zoom` | 由略大縮到定位 |
| `wipe` | 沿水平方向擦出（Sprite；`wipeAngle` 可改方向） |
| `growX` / `growY` | 寬度由左長出 / 高度由下長出（Rect） |
| `draw`（Path 預設） | 線條從起點畫到終點 |
| `none` | 直接出現 |

`dist` 可調整位移距離（預設 46）。所有元件都可加 `out: { beat, at, dur }` 讓它在某一拍退場。

## 粒子 `ctx.particles({ count, size, colors, turbulence, spin })`

疊加發光的點雲，可在形狀之間變形。座標約 -1 到 1，y 朝上。

```js
const P = ctx.particles({ count: 7000, size: 5, colors: ['accent', 'accent2'] });
P.shape('cloud', Deck.points.cloud(P.count))
 .shape('word', Deck.points.text(P.count, '87', { width: 2.4 }))
 .shape('ring', Deck.points.ring(P.count, 0.9));
return { update(s) {
  if (!s.on(1)) P.morph('cloud', 'word', s.k(0, 0.2, 2.0));
  else P.morph('word', 'ring', s.k(1, 0, 1.5));
} };
```

形狀產生器（都回傳 `Float32Array`）：

| 函式 | 形狀 |
|---|---|
| `Deck.points.cloud(n, r=2.2)` | 充滿畫面的散點 |
| `Deck.points.sphere(n, r=1)` | 球殼 |
| `Deck.points.ring(n, r=1.1, thick=0.05)` | 圓環（r 超過 1 會出畫面） |
| `Deck.points.grid(n, w=2.6, h=1.5)` | 平面格點 |
| `Deck.points.helix(n, r=0.6, h=2, turns=4)` | 雙螺旋 |
| `Deck.points.wave(n, w=3.4, d=2.2)` | 起伏的波面 |
| `Deck.points.text(n, '文字', { width=2.8, font='black' })` | 文字或數字的輪廓，可用 `\n` 換行 |

可即時調整：`P.alpha`、`P.size`、`P.turbulence`、`P.spin`；`P.group` 是 three.js 的 Group（可旋轉、位移）；`P.sequence(['a','b','c'], x)` 讓 x 從 0 到 2 連續走過三個形狀。

粒子的座標是 3D 世界單位，鏡頭在 z = 3.2 看向原點：畫面可見範圍約 x ±2.07、y ±1.16（y 朝上）。`P.group.position.y = 0.5` 會把整團粒子移到畫面上半部；對照 1080 高的畫布，1 單位約 465 像素。

粒子是亮的，疊在上面的文字要避開粒子最密的區域，或把 `P.alpha` 降到 0.5 以下。

## 後製 `post`

寫在場景上：`post: { bloom: 0.6, vignette: 0.4, grain: 0.04, ca: 0.3, contrast: 1.05, saturation: 1.1 }`，或寫成函式 `post: (s) => ({ fade: 1 - s.k(0, 0, 0.6) })` 隨時間變化。未指定的值取自 `Deck.theme({ post })`。

| 參數 | 範圍 | 說明 |
|---|---|---|
| `bloom` | 0 到 2 | 亮部光暈。0.3 到 0.6 是耐看範圍，超過 1 文字會糊 |
| `threshold` | 0 到 1 | 多亮才發光，預設 0.8 |
| `vignette` | 0 到 1 | 四角壓暗 |
| `grain` | 0 到 0.1 | 底片顆粒 |
| `ca` | 0 到 1 | 邊緣色散 |
| `contrast` / `saturation` / `exposure` | 1 為原值 | |
| `fade` / `fadeColor` | 0 到 1 / `[r,g,b]` | 整頁淡到某個顏色 |
