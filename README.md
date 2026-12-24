# public-skills

給 AI 程式助理（Claude Code、Codex 等）用的 skill，臺灣繁體中文。

| Skill | 做什麼 |
|---|---|
| [explainer-video](skills/explainer-video) | 把任何主題做成有旁白、字幕、動畫、配樂的解說影片，輸出 MP4。只需要 Claude 或 ChatGPT 訂閱 |
| [live-slides](skills/live-slides) | 把大綱做成會動的簡報，輸出一個 HTML 檔，用瀏覽器就能播 |

## live-slides 成品長這樣

每段約 20 秒，擷取自完整簡報。題目和數字都是虛構的。

**國中生的一週睡眠**

![國中生的一週睡眠](demos/live-slides/sleep.webp)

**急診等候，時間花在哪裡**

![急診等候，時間花在哪裡](demos/live-slides/er-waiting.webp)

**社區工具圖書館**

![社區工具圖書館](demos/live-slides/tool-library.webp)

想自己按著播，下載後用電腦的瀏覽器打開：[國中生的一週睡眠](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/sleep.html)、[急診等候，時間花在哪裡](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/er-waiting.html)、[社區工具圖書館](https://github.com/yulin0629/public-skills/raw/main/demos/live-slides/tool-library.html)。如果瀏覽器只顯示程式碼，就在連結上按右鍵另存成 `.html` 檔再打開。

## 安裝

需要 [Node](https://nodejs.org/)。把 `explainer-video` 換成你要的 skill：

```bash
npx skills add yulin0629/public-skills --skill explainer-video -g
```

## 更新

```bash
npx skills update explainer-video -g
```

每個 skill 的用法、需要安裝的工具和限制，寫在它自己的 README。

## 授權

MIT，見 [LICENSE](LICENSE)。skill 裡的第三方內容另有標示。
