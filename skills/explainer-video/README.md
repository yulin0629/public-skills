# explainer-video

給 AI 程式助理（Claude Code、Codex 等支援 skill 的工具）用的 skill。給它一個主題，它會寫稿、配旁白、畫動畫，輸出有字幕、配樂和音效的 MP4。

**只有 Claude 或 ChatGPT 訂閱就能做完**，能用 Claude Code 或 Codex 就可以。寫稿和畫圖會用掉訂閱本身的額度。

聲音有兩條路，差很多：

| | 免費 | 付費（選用） |
|---|---|---|
| 旁白 | 自己錄，或用免費線上語音（清楚，但語氣平） | ElevenLabs，有語氣和情緒 |
| 配樂 | 自備音樂，或程式合成的簡單襯底 | Google Lyria 或 ElevenLabs Music，照這支片的情節作曲 |

**已經有金鑰就告訴助理**，例如「我有 ElevenLabs 和 Gemini 的金鑰，可以用」。它會用環境變數 `ELEVENLABS_API_KEY`、`GEMINI_API_KEY`，不會把金鑰寫進專案。選定的聲音和服務可以請它記在 `~/.config/explainer-video/defaults.md`，下次不用再說一遍，更新 skill 也不會被蓋掉。

## 安裝

1. 用 [Node](https://nodejs.org/) 安裝，照畫面選你用的助理：

```bash
npx skills add yulin0629/public-skills --skill explainer-video -g
```

有新版時更新：

```bash
npx skills update explainer-video -g
```

不想用指令，也可以把整個 `explainer-video` 資料夾放到助理的 skill 目錄，之後要自己更新。兩種方式選一種，不要裝兩份：

| 你用的 | 放在哪裡 | 怎麼叫它 |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `/explainer-video` |
| Codex | `~/.agents/skills/` | `$explainer-video` |

2. 安裝 [ffmpeg](https://ffmpeg.org/) 和 Google Chrome。不會裝就請助理幫你裝。

資料夾裡附了一套選用的腳本，助理可以用，也可以用自己的做法。要用腳本或看示範片，再裝 [Node](https://nodejs.org/) 22 以上和 [uv](https://docs.astral.sh/uv/)（錄免費線上語音用），然後請助理「執行 explainer-video 的 doctor.mjs，看我的電腦缺什麼」。

Claude 和 ChatGPT 的網頁版沒有測過。它們不是在你的電腦上執行，不一定有 Chrome 和 ffmpeg。

## 使用

直接跟助理說：

```
用 explainer-video 做一支一分鐘的影片，解釋咖啡為什麼會提神，給國中生看。
```

它會停下來問你兩次，方向不對可以早點改：

1. **先講故事**：給你兩個方向，各用幾句話說完，你挑一個，或說你想要的。
2. **再看稿子和一張畫面**：旁白、畫風和聲音都可以，才開始做整支。

不想被問，就在需求裡加一句「直接做」。

做完想改，直接說哪裡不好，例如「第二幕太快，其他都不要動」。它會留著舊版，只改你說的地方。喜歡某一支的畫風，下次就說「照上次那支的畫風」。

片子超過三分鐘時，分段做比較穩：做完一段，再說「接著做下一段」。

**用 Codex 時**，錄旁白和算圖會請你允許「在沙箱外執行」，因為 Codex 預設不讓指令連網和開 Chrome。不允許就不能用線上語音，做出來的影片可能沒有旁白。

**想要特定風格就直接說**，例如向量插畫、剪紙、手繪、3D、資料圖。沒說的話，助理會先試畫兩三種，挑一張給你看。3D 可能要下載免費的 Blender（約 850 MB），也比較慢。

**你會拿到**：1080p、音量約 -16 LUFS 的 MP4，以及一份多音字清單。Antigravity 的助理能直接聽旁白，Codex 有時可以，Claude Code 目前不能直接讀聲音檔。不管有沒有聽過，都請你從頭聽一次，照清單確認沒有唸錯。

也可以自己跑內附的腳本。先看示範片，在 `scripts` 資料夾裡執行：

```bash
node new.mjs ~/demo-video --demo
node voice.mjs ~/demo-video
node render.mjs ~/demo-video
```

成品在 `~/demo-video/out/video.mp4`。

## 聲音的使用限制

| 聲音 | 限制 |
|---|---|
| 自己錄 | 沒有 |
| ElevenLabs、Lyria（付費） | 稿子或提示詞會送到該公司；費用和商用授權看你的方案 |
| Edge 線上語音 | 非官方介面，可能失效；稿子會送到微軟；沒有查到官方的商用授權 |
| 電腦內建語音 | Apple 的系統授權寫明，語音限個人非商業用途 |

公開或商用的影片，建議自己錄音，或用授權包含商用的付費方案。以上不是法律意見。

免費的合成語音唸得清楚，但語氣平。想要有感情的旁白，就自己錄，或用付費語音。

## 測試狀態

用 `npx skills` 安裝和更新，已在 macOS 的空白環境測過 Claude Code 和 Codex。

| 項目 | 狀態 |
|---|---|
| macOS（Node 26、ffmpeg 9、Chrome） | 從解壓縮到算出 MP4 完整跑過；橫式、直式、方形都算過成品 |
| Claude Code | 在沒有個人設定的環境，用 Sonnet 5.6 做過 14 支、Opus 5.6 做過 3 支，都完成，其中 2 支是同一支長片的前後兩段，用使用者自己的錄音，全新的對話也接得起來。先講故事、再看稿子和畫面、「直接做」、只改一幕，這四種用法各用 Sonnet 5.6 試過 1 次，都照說明走 |
| Codex | 做過 12 支，影片都算出來了，其中 1 支在最後聽旁白時對話中斷，沒有回報，說明已改成另開程序聽。先講故事就停：改寫說明後試過 1 次，通過；後面兩輪沒有在 Codex 試過。較早的版本用過預設沙箱加「Approve for me」核准模式 |
| Antigravity CLI | 用 Gemini 4 Neon 做過 1 支，完成。skill 放在專案資料夾的 `.agents/skills/` |
| 製作時間 | Sonnet 5.6 多半 7 到 33 分鐘；Opus 5.6 三支、Astra 和 Neon 各 1 支，10 到 21 分鐘；選 Blender 3D 的那支約 50 分鐘。只改一幕約 4 分鐘（1 次） |
| 聲音：Edge、macOS 系統語音、自己的錄音檔 | 都錄過或匯入過 |
| 聲音：ElevenLabs 旁白、Lyria 配樂 | 2026 年 12 月用同一支 65 秒的示範片跑到成品。兩家的配樂都作過：Lyria 1 首、ElevenLabs 3 首，Lyria 比較對得上指定的高潮時間 |
| Edge 的臺灣男聲 `zh-TW-YunJheNeural` | 2026 年 12 月測試時幾乎都連不上，其他聲音正常。腳本會指出不通的聲音，換掉即可 |
| Windows、Linux | 程式有處理，但沒有實際跑過。Linux 沒有系統語音可用 |
| `doctor.mjs --get-font` | 沒有實際下載過 |

同一句需求每次做出來的好壞差很多。不滿意就告訴助理哪一幕不好，請它重看畫面再改。

## 授權

本 skill 採 MIT 授權，見 `LICENSE`。以下是第三方的部分：

- 線條圖示來自 Feather（MIT）和 Lucide（ISC），見 `assets/engine/ICONS-LICENSE.txt`。
- `doctor.mjs --get-font` 會下載 Noto Sans TC（SIL Open Font License 1.1）。沒有附在這個資料夾裡。
- edge-tts、ffmpeg、Chrome 由使用者自行安裝，沒有附在這個資料夾裡。
