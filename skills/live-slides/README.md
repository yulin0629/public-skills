# live-slides

給 AI 程式助理（Claude Code、Codex 等支援 skill 的工具）用的 skill。給它一份大綱，它會做成會動的簡報：一個 HTML 檔，用瀏覽器打開就能播，不需要網路。

每頁是一個即時繪製的場景。按一下推進一「拍」，每拍是一段會自己演完的小動畫。它首先是簡報：每頁看得到結論與依據，會動的畫面負責讓人看懂、記得住。

## 成品長這樣

每段約 20 秒，擷取自完整簡報。題目和數字都是虛構的。

**國中生的一週睡眠**

![國中生的一週睡眠](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/sleep.webp)

**急診等候，時間花在哪裡**

![急診等候，時間花在哪裡](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/er-waiting.webp)

**社區工具圖書館**

![社區工具圖書館](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/tool-library.webp)

想自己按著播，下載後用電腦的瀏覽器打開：[國中生的一週睡眠](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/sleep.html)、[急診等候，時間花在哪裡](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/er-waiting.html)、[社區工具圖書館](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/tool-library.html)。如果瀏覽器只顯示程式碼，就在連結上按右鍵另存成 `.html` 檔再打開。

## 安裝

需要 [Node](https://nodejs.org/) 22 以上，以及 Chrome、Edge 或 Chromium。

```bash
npx skills add yulin0629/public-skills --skill live-slides -g
```

有新版時更新：

```bash
npx skills update live-slides -g
```

## 使用

直接跟助理說：

```
用 live-slides 把這份大綱做成會動的簡報：（貼上大綱）
```

也可以打 `/live-slides`（Claude Code）或 `$live-slides`（Codex）。

有兩種規模，沒說的話助理會依場合選：

| | 輕量 | 完整 |
|---|---|---|
| 適合 | 部門分享、教育訓練 | 對外、重要提案 |
| 畫面 | 整份共用一個 2D 或 2.5D 的世界 | 不限，可以用 3D 和品牌外框 |
| 過程 | 直接照輕量做法做 | 先定設計方向，再看測試片，你同意才做整份 |

有簡報範本、色票、標誌或字型，一起給它。

## 播放

| 按鍵 | 功能 |
|---|---|
| → 或空白鍵 | 下一拍 |
| ← | 上一拍 |
| N | 講稿與頁面清單 |
| O | 總覽 |
| F | 全螢幕 |
| P | 講稿另開視窗 |
| M | 減少動態 |
| `.` | 黑畫面 |

## 自己打包範例

在 `live-slides` 資料夾裡執行，再用瀏覽器打開 `examples/light/dist/index.html`：

```bash
node scripts/build.mjs examples/light
```

範例的題目和數字都是虛構的。

## 限制

- 輸出是 HTML，不是 `.pptx`。
- 沒有音效和配樂，這是刻意的：講者會說話。
- 助理用截圖檢查畫面，看不到播放時順不順，請自己在瀏覽器裡看一次。Safari 沒有測過。
- 字型預設不包進檔案，換電腦時字的粗細可能不同。要固定字型，請助理內嵌。
- 搭配生圖工具的做法（`references/imagery.md`）還沒有實測。

## 授權

MIT，見 `LICENSE`。改自 cinematic-deck。

引擎含有 three.js 與 3d-showdeck 的程式碼，兩者都是 MIT，見 `THIRD_PARTY_NOTICES.md`。
