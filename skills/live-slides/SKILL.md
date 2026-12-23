---
name: live-slides
license: MIT
description: Use when the user asks for a cinematic / animated / WebGL / scene-based HTML presentation, "會動的簡報", "場景式簡報", "短影片式簡報", "轉場流暢的簡報", a keynote-style deck that plays in the browser, or wants each page staged as its own animated scene instead of static bullet slides — including when they supply a brand template, colour palette, logo or sticker files that the deck must follow. Not for requests whose deliverable is a .pptx or Google Slides file.
---

# live-slides

把簡報內容做成單檔 HTML：每頁是一個即時繪製的場景，講者按一下推進一「拍」，每拍是一段會自己演完的小動畫。它首先是簡報：每頁一眼看得到結論與依據；會動的畫面負責讓人看懂為什麼、記得住。

**核心原則：先和使用者定出這份簡報專屬的設計方向，寫成 `DESIGN.md`，再依它製作。** 外觀來自每份簡報的品牌與內容。

**畫面由你創作。** 世界、構圖、光線、材質、造型、技法都由你為這份內容決定，用上你全部的能力。平面、立體、寫實、抽象都可以，標準只有一個：做出來要有質感（`references/design.md`「質感」）。引擎負責時間軸、轉場、鏡頭與打包；範例示範怎麼接線，現成積木是捷徑，都不是畫風的選單，也不是上限。畫面是論點的舞台，不能只做出一個漂亮的世界（`design.md`「簡報感」）。不夠用就自己寫：`ctx.THREE` 是完整的 three.js，Canvas 2D 與 shader 都能直接用。

## 先選規模

| | 輕量 | 完整 |
|---|---|---|
| 適合 | 部門分享、教育訓練、內部說明；使用者說簡單、快速、省 token | 對外、重要提案、大場合；使用者要 3D、品牌外框，或要做到最好 |
| 畫面 | 整份共用一個 2D 或 2.5D 的世界 | 不限 |
| 長度 | 由內容決定 | 由內容決定 |
| 讀什麼 | **只讀 `references/light.md`，照它做到完，下面的流程與文件都不用讀** | 照下面的流程 |

使用者沒說時依場合選；看不出來就用輕量，並在回報中寫一句「這是輕量版，要更講究可以改做完整版」。兩種都要有質感。

環境：Node 22 以上、本機有 Chrome（或 Edge、Chromium）。不需要 `npm install`。`SKILL_DIR` 指這份 `SKILL.md` 所在的資料夾。

## 代價最高的六個錯誤

其餘見 `references/troubleshooting.md`。

1. **沒定設計方向就套預設主題**，做出深色玻璃卡片的通用簡報。`deck.js` 一定要呼叫 `Deck.theme`，關掉不需要的後製。
2. **內容沒有先分類**，每頁都是圖表或條列文字淡入。每段先決定「轉成畫面」或「保留文字：聽眾拿這些字做什麼」；寫不出後半句就轉成畫面。
3. **畫面是單調的色塊**：單色填滿、等寬描邊、圖示般的物件排排站。不論 2D 或 3D 都算沒做完。做法見第 3 步。
4. **轉場只換特效**，全是平移或淡入。每個轉場都要說得出「上一頁的什麼，變成下一頁的什麼」。
5. **只做出世界，沒有簡報**：畫面很精彩，但沒有標題、數字、圖表，只剩一行字幕，看起來是動畫短片。
6. **替講者編內容或寫口號**。數字、引句、專有名詞只用使用者內容裡有的；字幕用草稿原句或平實敘述；你自擬的標題與字幕要在回報中列出。

## 流程（完整規模）

```
1 收內容與品牌素材 → 2 逐項定設計方向（DESIGN.md，使用者核可）
→ 3 測試片（3–4 個場景，使用者看過）→ 4 全部製作
→ 5 截圖自檢 → 6 使用者逐頁回饋 → 7 交付前檢查與打包
```

第 2、3 步各有一個關卡，要等使用者點頭才往下。

**使用者說「直接做」或無法回答時**：把你替他做的每個設計決定寫進 `DESIGN.md`（依據欄寫「我的決定」），做到第 3 步的測試片並完成第 5 步的截圖自檢就停。回報內容：測試片的檔案位置與操作鍵、你做的設計決定、你自擬的文字、需要他確認的呈現方式、沒有驗證的事、`DESIGN.md` 裡尚未決定的項目。第 4、6、7 步等他確認後才做。使用者明確要求「整份做完」時才直接做完整份，回報內容相同，並註明設計方向尚未經他確認。

### 1. 收內容與品牌素材

- 讀完內容，記下場合、時長、聽眾程度、是否要現場示範。
- 向使用者要簡報範本、色票、標誌檔、貼紙或圖示檔、指定字型。有範本就整份讀過，量出外框、邊距、圓角、標誌位置。
- 素材用原檔，不要重畫或自己去背。`.ai` 檔的處理見 `references/recipes.md`。

### 2. 定設計方向

讀 `references/direction.md` 與 `references/design.md` 的「敘事線」、第二節、第三節。照 `direction.md` 的順序一次確認一項，並附上你的建議：演出形式、敘事線、整體美術、色票與字體、固定外框與標誌、章節、轉場、資訊密度與文字處理。你有生圖工具時，演出形式多一個「插畫式」，先讀 `references/imagery.md`。

定案後寫成簡報資料夾裡的 `DESIGN.md`。格式見 `references/direction.md`。**定案前不要打開 `examples/`**：那是別的題目的答案，看過就容易照著做。

### 3. 測試片

做 3 到 4 個連續場景，必須包含：一次換章節（有分章時）、至少一頁「轉成畫面」、一頁「保留文字」（沒有這類內容時，在回報中註明）。演出形式還沒定時，同一段內容各做一頁隱喻場景與一頁圖解讓他選。

**先演得懂，再做得細。** 用粗略的形狀排出整段，遮住字幕也看得懂；接著挑最能代表這份簡報的那一格做到有質感，才做其他場景。三關的問法見 `design.md`「質感」。

照第 4 步製作、第 5 步自檢，再開給使用者看，並列出每頁的文字處理分類。方向不對就改 `DESIGN.md`，不要擴大製作。

### 4. 全部製作

**先讀完 `references/design.md`**：每一頁必須符合的規則都在裡面；破框式另外要符合 `references/canvas.md` 的規則表。其他文件依文末的表格讀。分鏡表通過第十二節的檢查後，才寫場景。

```
my-deck/
  DESIGN.md        設計方向（第 2 步的產出）
  deck.js          品牌套件：色票、字體、外框、轉場、共用函式（Deck.my）
  scenes/NNN-id.js 每檔一個場景，依檔名順序播放（數字可以跳號）
  assets/          圖片、SVG、影片（檔名即引用名稱）
  fonts/           內嵌的字型與 fonts.json
```

- 起手（設計定案後才看範例，只查程式怎麼接，不看它的截圖）：破框式看 `examples/canvas/`；品牌圖解式複製 `examples/brand-frame/deck.js`，換掉 `BRAND`、色票、標誌；隱喻場景式看 `examples/metaphor/`，`deck.js` 只需要主題色與共用值。混合形式兩邊都用，外框只放在圖解頁。
- 每個場景檔一個 `Deck.scene({ id, title, enterWith, beats, notes, create(ctx) })`，寫法見 `references/api.md`。
- 頁數多而且能派子代理時，一章交給一個代理，見 `references/recipes.md` 的「分工」。

### 5. 截圖自檢（必做）

```bash
node SKILL_DIR/scripts/build.mjs my-deck
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --check
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --contact --tp 0.08,0.2,0.5,0.85
node SKILL_DIR/scripts/shot.mjs my-deck/dist/index.html --film all        # 連續畫格：轉場一列、每拍一列
```

- 修到 `build.mjs` 沒有 `warning:`、`shot.mjs` 印出 `no layout warnings` 與 `no errors reported`。
- `--check` 的 `[still]`（停太久）與 `[sparse]`（畫面太空）是建議，每一條都要修掉，或在回報中寫出理由（保留文字的頁、刻意的停頓都算）。
- **用讀圖工具親眼看圖**：總覽、單張、每頁的連續畫格都要看。先問「單看一張，說得出這頁的結論與依據嗎」「遮住文字懂不懂」「有沒有質感」，再看對齊與重疊；檢查全過但畫面單調，仍然是沒做完。檢查項目與參數見 `references/design.md` 第十三節。
- 速度與流暢度、影片播放、倒退鍵截圖看不到，在回報中說明沒有驗證，請使用者在瀏覽器裡看。

### 6. 使用者逐頁回饋

用瀏覽器開給使用者看。每次修改後重新打包、對改到的頁截圖並看圖，再回報。內容草稿是檔案時同步更新它（不替使用者提交版本控制）。回饋裡的通則寫回 `DESIGN.md`，並檢查其他頁有沒有同樣的問題。

### 7. 交付前

讀 `references/delivery.md`。至少做：驗證每個 QR Code 的內容與位置、說明字型是否內嵌、需要換電腦時做可攜版與 PDF 備援。

告訴使用者：檔案在 `my-deck/dist/index.html`（雙擊即可開，不需要伺服器或網路）；操作鍵 → 或空白鍵下一拍、← 上一拍、F 全螢幕、N 講者備註與頁面清單（點頁名直接跳頁）、O 總覽、P 備註開第二視窗、M 減少動態（每拍直接顯示完成的畫面）、`.` 黑畫面。系統開了減少動態時會自動套用，網址加 `?motion=full` 可強制完整播放。

## 參考文件

| 檔案 | 什麼時候讀 |
|---|---|
| `references/light.md` | 選輕量時，只讀這一份 |
| `references/direction.md` | 第 2 步 |
| `references/design.md` | 第 2 到 5 步 |
| `references/canvas.md` | 第 3、4 步，破框式 |
| `references/film.md` | 第 3、4 步，用 3D 時 |
| `references/recipes.md` | 第 3、4 步，有品牌外框、圖片影片、QR Code，或要分工時 |
| `references/imagery.md` | 有生圖工具時 |
| `references/api.md` | 寫場景時 |
| `references/troubleshooting.md` | 畫面不對時 |
| `references/delivery.md` | 第 7 步 |
| `references/kits.md`、`references/catalog.md` | 選用：現成積木、背景、轉場。它們帶有自己的外觀，只在符合 `DESIGN.md` 時使用 |

## 限制

- 沒有音效與背景音樂，這是刻意的：講者會說話，聲音會干擾。
- 影片以靜音循環播放（`Deck.my.video`），無頭截圖只會顯示第一格。
- 沒有內建 QR Code 產生器，請使用者提供圖檔或在本機產生後放進 `assets/`。
- `references/imagery.md` 還沒有在有生圖工具的環境實測過；遇到沒涵蓋的情況，回報給使用者。
