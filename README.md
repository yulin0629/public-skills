# public-skills

給 AI 程式助理（Claude Code、Codex 等）用的 skill，臺灣繁體中文。

| Skill | 做什麼 |
|---|---|
| [explainer-video](skills/explainer-video) | 把任何主題做成有旁白、字幕、動畫、配樂的解說影片，輸出 MP4。只有 Claude 或 ChatGPT 訂閱就能做，有 ElevenLabs 或 Gemini 金鑰時，旁白和配樂會更好 |
| [live-slides](skills/live-slides) | 把大綱做成會動的簡報，輸出一個 HTML 檔，用瀏覽器就能播 |

## explainer-video 成品長這樣

下面是沒有聲音的片段。點圖片就能播放整支，有旁白和配樂。旁白用的是免費線上語音。

**切洋蔥為什麼會流淚**（36 秒）

[![切洋蔥為什麼會流淚](demos/explainer-video/onion.webp)](https://yulin0629.github.io/public-skills/demos/explainer-video/onion.mp4)

**微波爐為什麼會加熱不均**（42 秒）

[![微波爐為什麼會加熱不均](demos/explainer-video/microwave.webp)](https://yulin0629.github.io/public-skills/demos/explainer-video/microwave.mp4)

## live-slides 成品長這樣

每段約 20 秒，擷取自完整簡報。點圖片就能在瀏覽器播放整份，按 → 或空白鍵往下（建議用電腦）。題目和數字都是虛構的。

**國中生的一週睡眠**

[![國中生的一週睡眠](demos/live-slides/sleep.webp)](https://yulin0629.github.io/public-skills/demos/live-slides/sleep.html)

**急診等候，時間花在哪裡**

[![急診等候，時間花在哪裡](demos/live-slides/er-waiting.webp)](https://yulin0629.github.io/public-skills/demos/live-slides/er-waiting.html)

**社區工具圖書館**

[![社區工具圖書館](demos/live-slides/tool-library.webp)](https://yulin0629.github.io/public-skills/demos/live-slides/tool-library.html)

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
