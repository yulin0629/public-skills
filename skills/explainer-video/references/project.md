# video.json

```json
{
  "title": "影片名稱",
  "ratio": "16:9",
  "music": "ambient",
  "voice": { "provider": "edge", "voices": { "main": "zh-TW-HsiaoChenNeural" } },
  "moment": { "scene": "S02", "at": "一起倒數", "see": "右邊的球先落地，左邊還在半空" },
  "scenes": [
    { "id": "S01", "start": 1.5, "say": ["用直線切字幕，|每段一行。"] },
    { "id": "S02", "note": "資料來源", "say": [{ "text": "唸 A P I，|一起倒數。", "show": "唸 API，|一起倒數。", "hold": 3 }] }
  ]
}
```

## 整支片

| 欄位 | 說明 |
|---|---|
| `ratio` | `16:9`、`9:16`、`1:1` |
| `moment` | 最關鍵的一刻，一個物件，或用陣列寫好幾個。`at` 是那一刻的旁白（發生在旁白停下之後，就寫停下前的最後一句；也可以寫從場景開頭算的秒數）。旁白停下 1.5 秒以上，配樂才會幾乎收掉 |
| `music` | `ambient` 沒有節拍的長音，`builtin` 輕快的節拍（會干擾數秒），或專案裡的檔名（自備的，或 `music.mjs` 作的）。不寫就沒有配樂 |
| `voice` | `provider`、`voices`、`settings`。換 `provider` 時後兩個一起換，寫法不通用；不寫就用預設的聲音 |
| `captions` | `float` 字幕浮在滿版畫面上（預設）、`band` 底部整條色帶、`none` 不顯示 |
| `font` | 專案裡的字型檔，例如 `"fonts/圓體.ttf"`，字幕和 `K.text` 都會用。要用授權允許的字型 |
| `theme` | 內建元件的顏色，例如 `{ "acc": "#B45309", "accM": "#F59E0B", "accL": "#FDECD2", "bg": "#FBF6EF", "cover": { "bg": "#2B1A10", "glow": "#4A2E1C", "acc": "#F5B971" } }`。`cover` 是字卡和字幕底色 |
| `cut` | `true` 是直接切換，不寫是兩幕交疊 0.4 秒。整支片或單一場景都能設 |
| `hud` | `true` 顯示標題列（章節和 `title`），適合分章節的長片 |

專案裡放 `style.css` 可以覆寫樣式，例如把字幕和資料來源放大：`#sub { font-size: 66px !important }`、`#note { font-size: 34px !important }`。

## 場景

- `id`：英數。畫面寫在 `scenes/<id>.js`，共用的程式放 `scenes/shared.js`，外部函式庫放 `lib/`。
- `say`：一個元素是一段旁白，也是一個錄音檔。`hold` 是說完多停幾秒，`voice` 指定說話者，`rate` 只改這一段的語速（寫法見 `voice-and-sound.md`）。段落之間本來就隔 0.35 秒：要一秒數一下，就一個數字一段，照 `build/cues/` 的秒數用 `hold` 補到一秒。沒有旁白就寫 `"seconds": 4`。
- `start`：開口前先演幾秒，預設 0.5，寫 0 就立刻開口。每幕結尾自動停 0.7 秒，片尾約 2 秒。
- `note`：角落的小字，放資料來源或「示意」。`noteAt` 選角落：`tl` 左上（預設）、`tr` 右上、`bl` 左下、`br` 右下，不要壓在人物或主圖上。
- `card`：`open`、`chapter`、`end` 是內建文字字卡，欄位有 `kicker`、`title`、`sub`、`list`。分章節的長片才需要；`chapter` 相同的場景屬於同一章。

片長大約是「旁白字數（含標點）÷ 4.8 秒，加每幕 1.2 秒，加所有的 `hold` 和 `start`」：30 秒約 120 字，1 分鐘約 250 字，對話少兩成。字幕每行約 20 字以內，直式約 15 字，超過會折成兩行。

## 指令

| 指令 | 說明 |
|---|---|
| `new.mjs 資料夾` | 空白專案。加 `--demo` 是完整的示範片，想看一支片怎麼組起來時用，不要沿用它的畫風 |
| `voice.mjs 專案` | 只錄沒錄過或改過稿的段落。`--redo S01-2` 重錄一段，`--list` 列出聲音 |
| `music.mjs 專案 提示詞.txt --with lyria` | 用付費服務作配樂，見 `voice-and-sound.md` |
| `build.mjs 專案` | 產生 `build/script.md`（逐字稿）、`build/cues/`（每句秒數）、`build/scene.html#play`（在瀏覽器播放畫面和旁白） |
| `shots.mjs 專案` | `--scene S02` 只看一幕；`--at 3.2,5` 看指定的秒數（從場景開頭算），存成 `S02-at.jpg`。最後要再跑一次不加參數的 |
| `render.mjs 專案` | `--scene S02` 只算一幕，`--workers 2` 少開幾個 Chrome |
| `verify.mjs 專案 [影片]` | 單獨檢查一支影片 |
