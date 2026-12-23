# 隱喻場景：3D 世界、鏡頭與銜接

演出形式是「隱喻場景式」或「混合」時讀這份。先定好自己的畫面，接線不確定時才查 `examples/metaphor/` 的程式（完整可執行，三個場景）。要確認工具鏈能跑時，可以打包它：

```bash
node SKILL_DIR/scripts/build.mjs SKILL_DIR/examples/metaphor --out /tmp/metaphor/index.html
node SKILL_DIR/scripts/shot.mjs /tmp/metaphor/index.html --contact --film all
```

## 一個場景的骨架

```js
Deck.scene({
  id: 'pile', title: '先放著', enterWith: 'fade',
  beats: [{ dur: 3.5 }, { dur: 8 }, { dur: 5 }],        // 客製動畫與鏡頭都靠 s.k，所以每拍的長度要自己寫
  notes: ['…', '…', '…'],
  create(ctx) {
    const W = ctx.world({ sky: 'day', fov: 36, drift: 0.03, exposure: 0.62 });   // 1 世界：天空、光、地面
    W.sky({ sunDir: [0.5, 0.5, 0.6] }).fog(0.006);
    W.light({ key: { dir: [0.5, 0.8, 0.6], intensity: 2.6, shadow: true, area: 16 }, fill: { intensity: 1.3 } });
    W.ground({ color: '#b9b2a6' });
    const boxes = W.instances([1.5, 0.5, 1.5], W.mat('#ffffff'), 40);             // 2 物件
    W.shots([                                                                      // 3 鏡頭：每拍至少一個起點與終點
      { beat: 0, at: 0, pos: [3.2, 1.3, 7.5], look: [0, 0.4, 0] },
      { beat: 1, at: 7.6, pos: [1, 9, 36], look: [-5, 10.2, 0], ease: 'io2' },
    ]);
    const L = ctx.layer();                                                         // 4 字幕（2D 圖層，疊在世界上）
    Deck.kit.captions(L, [{ t: '一件小事，先放著。', at: 0.9 }, '它不會消失，只會往上疊。', '疊到第 40 件，它開始歪。'], { pos: 'tl', size: 80 });
    return { update(s) { /* 5 每一拍發生的事：依 s.k(beat, t0, t1) 設定物件的位置、縮放、亮度 */ } };
  },
});
```

建立順序就是繪製順序：先 `ctx.world()`，再 `ctx.layer()`，字才會在世界上面。

## ctx.world(opts) → W

`opts`：`sky`（預設 `studio`）、`fov`（預設 38）、`drift`（手持晃動幅度，0 為鎖定）、`exposure`（預設 1；`day` 天空容易過曝，用 0.6 左右）、`ao` 與 `aoRadius`（接地暗部）、`dof`（景深）。後三項見文末「道具的做工」。

座標：y 朝上，地面在 y = 0，單位自訂（範例一個紙箱高 0.5）。鏡頭看向 -z 時，x 正向在畫面右邊。

| 方法 | 說明 |
|---|---|
| `W.sky(name)`、`W.sky(a, b, t)`、`W.sky({ … })` | 天空預設 `day`、`dusk`、`dawn`、`night`、`studio`（室內暗底）、`void`（全黑）；兩個預設之間可依進度混合（夜晚變清晨），可以每幀呼叫，但會蓋掉先前覆寫的 `clouds`、`stars` 等值（`sunDir` 不受影響），要保留就在混合後再覆寫一次；物件形式覆寫個別值：`sunDir`、`sunI`（太陽亮度）、`clouds`、`stars`、`glow`，以及顏色 `top`（天頂）、`hor`（地平線）、`gnd`（地平線以下）。顏色是線性 RGB 的 `[r, g, b]`（0 到 1），不是 CSS 色碼。淺色室內背景：`W.sky('studio', { top: [.55,.55,.55], hor: [.7,.68,.64], gnd: [.6,.58,.54] })` 再調到截圖看起來對 |
| `W.fog(density, color?)` | 指數霧，遠處融進地平線。0.006 到 0.02 |
| `W.light({ key: { dir, color, intensity, shadow, area }, fill: { sky, ground, intensity } })` | 主光與環境光。`shadow: true` 開陰影，`area` 是陰影涵蓋的半徑，以原點為中心；主體不在原點附近時移動 `W.key.position` 與 `W.key.target.position` |
| `W.ground({ color, roughness })` | y = 0 的大地面 |
| `W.mat(color, { roughness, metalness, emissive, emissiveIntensity, opacity })` | 受光材質，回傳 three.js 的 `MeshStandardMaterial`；要貼圖時自己設 `mat.map`：`const tex = W.own(new W.THREE.CanvasTexture(canvas)); tex.colorSpace = W.THREE.SRGBColorSpace; mat.map = tex;`。`instances` 的 `put({ color })` 會和貼圖相乘 |
| `W.box([w, h, d], [x, y, z], material, { round })` | 方塊，位置是中心點；`round` 是圓角半徑 |
| `W.lathe([[半徑, y], …], material, { pos, smooth })` | 旋轉成形（杯子、燈罩） |
| `W.extrude(svg, { height, depth, bevel, side, color, stroke, anchor, roughness, pos, rot })` | 向量圖擠出厚度；`svg` 給 `ctx.asset('x.svg')`。原點在圖形底部中央（`anchor: 'center'` 改成中心），正面朝 +z；`stroke: false` 不畫描邊線 |
| `W.env(intensity)` | 柔和的環境光與反射 |
| `W.fill(mesh, 'cover' 或 'contain')` | 讓這個平面鋪滿畫面的鏡位 `{ pos, look }`。`cover`（預設）任何視窗比例都不留邊；`contain` 和 1920×1080 舞台等比，平面上畫的是下一頁時用這個 |
| `W.exitTo(mesh, { via })` | 換到下一頁時，鏡頭直線放大到這個平面鋪滿（見「按一次就到位」） |
| `W.instances(幾何或 [w,h,d], material, count)` | 同一形狀的大量複本。`im.put(i, { pos, rot, scale, color })` 後呼叫一次 `im.commit()`；每幀都可以重設。整組可用 `im.rotation`、`im.position` 一起動 |
| `W.paper({ w, h, px: [W, H], paint(c, W, H), glow, pos, rot, transparent, shadow })` | 帶 2D 內容的平面（紙、招牌、螢幕、標籤）。`paint` 用 Canvas 2D 在 `px` 座標內作畫，可搭配 `Deck.draw.text`。`glow` 0 是被場景照亮的紙，大於 0 是自發光的螢幕；可即時改 `mesh.glow`。`mesh.repaint(fn)` 重畫。設了 `transparent: true` 的紙可用 `mesh.material.opacity` 淡出 |
| `W.plate(texture, { w, h, pos, rot, glow, exact })` | 顯示一張貼圖的平面。`exact: true` 時顏色和平面頁完全相同（會鋪滿畫面的平面都要用）。`W.plate(ctx.prev, …)` 是上一頁的最後一格 |
| `W.add(obj)`、`W.own(x)` | 加入自己建立的 three.js 物件；`W.own` 登記需要釋放的幾何、材質、貼圖 |
| `W.THREE`、`W.scene`、`W.camera`、`W.key`、`W.hemi` | 直接操作 three.js |

**把 2D 標籤釘在 3D 物件上**：鏡頭在繪製時才更新，所以在 `update(s)` 開頭先呼叫 `W.update(s); W.camera.updateMatrixWorld(true);`，再把世界座標投影到畫布：`const v = new W.THREE.Vector3(x, y, z).project(W.camera); label.x = (v.x + 1) * 960; label.y = (1 - v.y) * 540;`。這類標籤建立時先給畫布內的座標（例如 960, 540），放在 0, 0 會被版面檢查判為超出畫布。投影後 `v.z > 1`（在鏡頭後方）或落在畫布外時，把標籤的 `alpha` 設為 0。

物件的顯示與否用 `mesh.visible` 或把 `scale` 設成 0.0001；`paper` 與 `plate` 的亮度用 `glow`。這些都在 `update(s)` 裡依進度設定。

## 鏡頭 `W.shots([...])`

```js
W.shots([
  { beat: 0, at: 0,   pos: [3.2, 1.3, 7.5], look: [0, 0.4, 0] },
  { beat: 0, at: 3.5, pos: [2.6, 1.5, 7.0], look: [0, 0.5, 0], ease: 'out2' },   // ease 是「抵達這個點」的曲線
  { beat: 1, at: 0,   pos: [2.6, 1.5, 7.0], look: [0, 0.5, 0] },                  // 每拍的起點重複上一拍的終點
  { beat: 1, at: 7.6, pos: [1, 9, 36],      look: [-5, 10.2, 0], ease: 'io2' },
]);
```

- `at` 是該拍內的秒數。兩個相鄰的點之間就是一段運鏡；倒退時會反向播放。
- 每一拍都讓鏡頭動一點（推近、拉遠、升高、橫移）。鏡頭完全不動的一拍看起來像定格。
- `fov` 可以寫在個別的點上做變焦。
- 構圖：字幕在左邊時，把 `look` 的 x 往左偏，主體就會落在畫面右側。主體會長高或移動時，用連續畫格確認它每一格都沒有壓到字幕。
- `W.fill(mesh)` 回傳讓某個平面剛好鋪滿畫面的鏡頭位置 `{ pos, look }`，可直接當成 `shots` 的一個點（鏡頭推進到一張紙鋪滿畫面）。推到底時把 `W.drift` 設為 0，否則邊緣會露出來。平面掛在 `Group` 底下時，先設好群組的位置並呼叫 `group.updateMatrixWorld(true)` 再算（群組在 `update` 裡移動時也要每幀呼叫），否則鏡位會以群組在原點來算。平面要是立著或斜立的；完全平躺時鏡頭會垂直往下看，方向不穩定，先讓它立起來再推。
- **轉場期間鏡頭已經在走**（`match` 除外）：用 `fade` 等轉場進場時，第 0 拍的鏡頭和轉場同時開始。要讓畫面在轉場中保持不動，在第 0 拍開頭加一個停留的關鍵格：`{ beat: 0, at: 0, … }, { beat: 0, at: 0.9, 同一組 pos 與 look }`。

`Deck.keys([{ beat, at, v, ease }])` 回傳 `fn(s)`，可對任何數值或陣列做同樣的關鍵格內插。

## 字幕 `Deck.kit.captions(L, lines, opts)`

`lines[i]` 對應第 i 拍：字串、`{ t, sub, at, size, color, keep, pos, x, y }`，或 `null`（這一拍沒有字幕；畫面上的標籤已經說了同一件事時就用 `null`）。文字可用 `\n` 手動斷行。左上（`tl`）的位置是 x 120、y 110；左下（`bl`）與下方置中（`bc`）的文字底緣在 y 970、往上長，暗帶從 y 620 開始，所以 3D 主體要讓出畫面下方約三分之一的左側；預設 `maxWidth` 是 1400（置中時 1500）。每句在該拍的 `at` 秒出現，下一拍開始時退場。`opts`：`pos`（`tl` 左上、`bl` 左下、`bc` 下方置中、`center`）、`size`（預設 76）、`subSize`、`color`、`maxWidth`、`scrim`（字幕後方的漸層暗帶，0 到 1，`false` 關閉）。

字幕顏色預設用主題的 `ink`，所以隱喻場景的 `deck.js` 通常把 `ink` 設成白色。最後一拍的字幕不會自動退場；需要它退場時在 `update` 裡設 `L.alpha`。

## 銜接一：上一頁的最後一格變成這一頁裡的東西（`match`）

```js
Deck.scene({
  id: 'wall', enterWith: 'match', enterDur: 3.0,          // enterDur：鏡頭從那張圖退出來要幾秒
  create(ctx) {
    const W = ctx.world({ sky: 'studio' });
    const photo = W.plate(ctx.prev, { w: 3.6, h: 3.6 * 9 / 16, pos: [0, 5.6, 0.03] });   // 上一頁的最後一格，比例要是 16:9
    W.enterFrom(photo);                                    // 開場時鏡頭貼在這張圖上，畫面和上一頁完全一樣
    W.shots([{ beat: 0, at: 0, pos: [0, 5.6, 7.2], look: [0, 5.6, 0] }, …]);              // 然後退到這裡
    …
  },
});
```

- 觀眾看到的是：上一頁的畫面變小，原來它是牆上的一張照片（或螢幕裡的畫面、桌上的一張紙）。適合「這只是其中之一」「退一步看」「這是某個人正在看的東西」。
- 轉場期間（`enterDur` 秒）新頁的第 0 拍還沒開始；第 0 拍字幕的 `at` 從 0 算起即可，但其他物件若要等鏡頭退出來才出現，`in.at` 或 `s.k` 的起點要自己排。
- 上一頁最後一格上的字幕也會被拍進去。這通常沒問題（照片裡的字）；不想要時，讓上一頁最後一拍的字幕在結尾退場。

## 銜接二：某個物件放大成下一頁的底

上一頁最後一拍讓鏡頭推進到一個純色的平面鋪滿畫面（`W.fill`），下一頁用同一個顏色當底、`enterWith: 'fade'`。觀眾看到的是：那張便條變成了整頁。

3D 場景經過打光與色調映射，畫面上的顏色不等於材質的色碼；純色底經過後製也會變。做法：

1. 兩頁用同一組 `post`（特別是 `vignette`，它會讓四角比中心暗）。
2. 打包，截上一頁最後一格與下一頁第一格，各量畫面中心點的色值（任何能讀 PNG 像素的工具都可以）。
3. 調下一頁的底色，直到兩個中心點的色值相差在 5 個色階以內，把結果寫進 `deck.js`（範例的 `Deck.my.NOTE`）。
4. 用 `--tp 0.08,0.85` 看轉場頭尾兩格有沒有跳動。
5. 之後只要改了這兩頁的拍長、推鏡時間、打光或後製，就重量一次。

這種銜接的轉場列會是整列純色，這是預期的結果，不算 `design.md` 第十三節說的「空畫面」；但下一頁的第一個元件要在 0.5 秒內出現，不要讓純色停留。

2D 版本（不用 3D）：以物件位置為起點的矩形或圓形遮罩轉場，寫法見 `recipes.md` 的「換章節」。

物件上要畫下一頁第 0 秒的樣子（底色、外框、標題、一開始就在的元素），不能只畫空白外框；鏡頭從目前位置直接朝物件靠近、連續放大到鋪滿，不繞路。原則見 `design.md` 第九節。

### 按一次就到位：`W.exitTo`

鏡頭推進不要寫在上一頁最後一拍的 `W.shots` 裡（那樣放大完會停住，還要再按一次才換頁）。改成讓「換到下一頁的那一次按鍵」帶動上一頁的鏡頭：

```js
// 上一頁：最後一拍停在主畫面；離場時鏡頭從那個位置直線靠近 mesh，連續放大到鋪滿
W.exitTo(screen);
// update(s) 裡用 s.exit（0 → 1）收掉字幕、景深、暗部與後製：L.alpha = 1 - U.clamp(s.exit / 0.12)

// deck.js：整段都顯示上一頁，最後 5% 才換成下一頁；wait 讓下一頁等轉場結束才開始第 0 拍
Deck.transition('zoom', { dur: 5, wait: true, glsl: 'vec4 tr(vec2 uv,float p){ return mix(A(uv),B(uv),smoothstep(.95,1.,p)); }' });

// 下一頁
Deck.scene({ id: 'next', enterWith: 'zoom', enterDur: 4.2, ... });   // enterDur 是整段鏡頭移動的秒數，3 到 5 秒
```

- `W.exitTo` 用「完整顯示」的方式對齊（`W.fill(mesh, 'contain')`），放大後的大小和下一頁的 1920×1080 舞台相同，換頁時不會縮小。視窗比 16:9 寬或高時螢幕四周會露出來：在螢幕後面放一片和下一頁底色相同的 `W.plate`，在 `s.exit > 0.84` 後放大蓋住四周。
- 預設走直線，不要加 `via`。只有直線會穿過別的物件時才用 `W.exitTo(screen, { via: [{ pos, look }] })` 繞開。
- 上一頁最後一拍的鏡位要看得見那個物件，而且離它不要太遠：放大的過程才看得出是「靠近它」。
- 倒退鍵會自動反向播放。
- 放大的節奏由引擎處理：目標每一格放大相同的比例，手持晃動在離場一開始就歸零。
- 離場一開始就把 `W.dof`、`W.ao` 收到 0（`1 - U.clamp(s.exit / 0.12)`）：兩者的顆粒在畫面放大時會閃動，看起來像抖動。

### 平面頁與 3D 頁互接時要注意的事

- **顏色要完全相同**：會鋪滿畫面的平面一律用 `W.plate(tex, { w, h, exact: true })`（`ctx.prev` 與自己畫的下一頁都一樣）。`exact` 會逐點抵銷場景的色調映射，白色是白色、粉彩底不會變淡；不要再用 `glow` 去湊顏色。
- **同一個螢幕方塊，進場顯示上一頁、離場顯示下一頁**：兩片 `W.plate` 疊在同一位置（相差 0.002），在螢幕不在鏡頭內的時刻切換 `visible`；找不到這種時刻時，把上面那片的 `material.transparent` 設為 `true` 後用 `material.opacity` 淡掉。
- **`match` 進場的第一格也要對上上一頁**：和離場一樣，用 `s.enter` 把 `post`（暗角、顆粒）、`W.dof`、`W.ao` 收掉，例如 `W.ao = 0.9 * s.enter`。`s.enter` 在轉場以外的時間固定是 1。
- **`match` 轉場期間第 0 拍還沒開始**：要在鏡頭退出途中出現的物件用 `s.enter` 驅動，不要用 `s.k(0, …)`，否則退出來的整段是空場景。
- 平面掛在群組底下時，`W.enterFrom`、`W.exitTo`、`W.fill` 之前都要先 `group.updateMatrixWorld(true)`。`W.enterFrom` 用填滿對齊，`W.exitTo` 用等比對齊。
- 鏡頭直線退出或靠近的路徑上不要放物件；會擦到時移開物件，或在 `exitTo` 用 `via`。
- 下一頁第 0 秒的樣子要自己用 Canvas 2D 照座標畫一次：只畫 `in: false` 的元素（底色、外框、標誌、標題、骨架），愈少愈不容易畫歪。

## 銜接三：同一個世界不換場

論點連續時，不要拆成兩個場景。同一個 `ctx.world()` 裡多加幾拍，鏡頭移到世界的另一個位置。換場景會重建世界，連續感不如運鏡。

內容分節、必須拆成兩頁時：把建立世界的程式寫成 `deck.js` 裡的共用函式，兩頁都呼叫它；上一頁最後一個鏡位與下一頁第一個鏡位用同一組值（放在 `Deck.my`），`enterWith: 'fade'`，下一頁第 0 拍開頭加停留關鍵格。兩頁的 `drift` 都設 0 或在銜接前後降到 0，否則兩邊晃動的相位不同，淡入時會看到輕微疊影。

## 效能與限制

- 物件數量多時用 `W.instances`，不要建立上百個 `W.box`。
- 陰影只開一盞主光。`area` 設成剛好涵蓋主體的大小，陰影才清楚。
- `W.paper` 的貼圖上限 2048 像素；要讓觀眾逐字讀的文字放在 2D 圖層，不要畫在 3D 的紙上。
- 後製（`post`）：隱喻場景可以留少量 `bloom`（0.1 到 0.3）與 `vignette`；亮的天空配高 `bloom` 會整片泛白。
- 截圖用的無頭瀏覽器以軟體繪製，速度比實際播放慢，但畫面相同。

## 道具的做工：從積木到模型

只用 `W.box` 加基本打光，畫面會像積木。下面六項一起用，同樣的形狀會變成做工好的模型。全部是選用，不寫就和原本一樣。

| 做什麼 | 寫法 | 說明 |
|---|---|---|
| 圓角 | `W.box(size, pos, mat, { round: 0.04 })` | 半徑是世界單位，桌面、板子、螢幕外框都該有 |
| 柔和陰影 | `W.light({ key: { shadow: true, soft: 2.5 } })` | `soft` 2 到 5；數字愈大陰影邊緣愈糊、也愈淡 |
| 環境光 | `W.env(0.4)` | 物件各面都有光與反射；之後用 `W.scene.environmentIntensity` 改（例如天黑時降到 0.07） |
| 接地暗部 | `ctx.world({ ao: 0.85, aoRadius: 0.45 })` | 物件相接處變暗；每幀可改 `W.ao` |
| 景深 | `ctx.world({ dof: 0.55 })` | 對焦在鏡頭的 look 點，`W.focus` 可指定距離；每幀可改 `W.dof` |
| 旋轉成形 | `W.lathe([[半徑, y], ...], mat, { pos })` | 杯子、燈罩、棋子狀的人 |
| 向量圖擠出 | `W.extrude(ctx.asset('icon.svg'), { height, depth, bevel, side: 墨色 })` | 品牌圖示、貼紙變成有厚度的立體物；`side` 給墨色時，正面邊緣會有一圈描邊 |

**描邊方塊**（幾何式的基本單位：圓角本體、一層墨色外殼當描邊、正面貼字）：

```js
const hullMat = W.own(new T.MeshBasicMaterial({ color: new T.Color().setRGB(0.012, 0.012, 0.012), side: T.BackSide }));
const blk = (size, color, paint) => {                       // size [w,h,d]；paint(c, w, h) 畫正面的字，可省略
  const g = new T.Group(), body = W.box(size, [0, 0, 0], W.mat(color, { roughness: 0.6 }), { round: 0.07 }); g.add(body);
  const t = 0.035, hull = new T.Mesh(body.geometry, hullMat); hull.scale.set(1 + 2 * t / size[0], 1 + 2 * t / size[1], 1 + 2 * t / size[2]); g.add(hull);
  if (paint) { const pw = size[0] - 0.24, ph = size[1] - 0.2, p = W.paper({ w: pw, h: ph, px: [Math.round(pw * 300), Math.round(ph * 300)], glow: 0.1, shadow: false, transparent: true, paint }); g.add(p); p.position.set(0, 0, size[2] / 2 + 0.004); g.face = p; }
  W.add(g); return g;                                       // 之後用 g.position、g.scale、g.visible 做動畫
};
```

- 正面的字級上限約是貼字區高度（方塊高減 0.2，再乘 300 像素）的 0.7 倍，超過會被版面檢查判為超出；長句用 `maxWidth` 或加寬方塊。
- 改顏色（變紅、變灰）：`g.children[0].material.color` 用 `lerpColors` 在兩個線性色之間混（`new T.Color().setStyle('#f8d8d8')` 會轉成線性）。換字：貼兩張 `transparent: true` 的紙，用 `material.opacity` 交叉淡化。
- 線：不要對圓角方塊做非等比縮放（圓角會變形）。用無圓角的 `W.box([1, h, d], …)` 放進群組，方塊中心偏移 0.5，對群組設 `scale.x` 就會從一端長出來；描邊用同樣做法的墨色外殼。
- 立著的牌子會擋住後面的方塊：低角度鏡頭下把牌子往後斜躺，或把鏡位提高。

幾十個以內用這個寫法，每個方塊各自移動；上百個改用 `W.instances`（沒有描邊與貼字）。點用 `W.instances` 配小球或小方塊；線用細長的 `W.box` 或 2D 圖層的 `L.path`。

注意：

- `ao` 或 `dof` 要在 `ctx.world({...})` 建立時給（給 0 也可以），之後才能調整。
- 畫面上有要讀的小字時把 `W.dof` 降到 0.2 以下；鏡頭推進到鋪滿畫面接下一頁時，把 `W.dof`、`W.ao` 都收到 0，最後一格才對得上。
- 招牌這類「有厚度的板子」：墨色圓角厚板放後面，`W.paper({ transparent: true, shadow: false })` 貼在正面前方 0.003 以上。
- 會發光的道具（檯燈）放一盞 `THREE.SpotLight` 並開陰影，暗場景的質感主要來自它。
- 品牌有向量圖示時，優先拿來擠出當場景道具，3D 頁和平面頁才是同一套美術。
