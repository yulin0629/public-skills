# 用內附的腳本做

腳本負責錄旁白、算出每句話的秒數、上字幕、混音、逐格算圖、檢查成品。畫面長什麼樣子仍由你決定，只要給一個秒數就能畫出那一格。`SKILL.md` 說的好片標準、多音字和回報事項一樣要做到。

需要 Node 22 以上、ffmpeg、Chrome。第一次先跑 `node <skill>/scripts/doctor.mjs`，缺什麼它會說。`<skill>` 是放 `SKILL.md` 的資料夾。在 Codex 裡，`voice.mjs`、`music.mjs`、`shots.mjs`、`render.mjs` 要在沙箱外執行。

## 步驟

1. `node <skill>/scripts/new.mjs 資料夾` 建專案，照 `project.md` 寫 `video.json`。最關鍵的一刻寫進 `moment`，資料來源寫進 `note`。改一句旁白，後面的畫面都要跟著重看。
2. `voice.mjs 專案` 錄旁白，`build.mjs 專案` 排時間。每句話的秒數在 `build/cues/`。唸法和字幕不同時（例如多音字改用同音字），用 `text` 和 `show` 分開寫，見 `voice-and-sound.md`。
3. 讀 `scenes.md`，畫場景。動作的時間用 `K.T('旁白裡的一句話')` 取得，換聲音或改稿後才會跟著對上。
4. `shots.mjs 專案` 幾秒內抽格。每張圖都打開看：`moment.jpg` 是最關鍵的一刻，`all.jpg` 是整支片的縮圖，其他是各幕。程式只查得到出界、太小和字疊字，圖形互相擋住要自己看。預設抽的是每句旁白的時間點，換場和動作中間用 `--scene S02 --at 0.2,3.5` 另外抽。
5. `render.mjs 專案` 算出 `out/video.mp4`、`out/video-web.mp4`、`out/poster.jpg`，並自動檢查。

## 聲音

`voice.provider` 有五種：`elevenlabs` 付費語音、`edge` 線上語音、`files` 自己錄音、`system` 電腦內建、`draft` 沒有聲音，只用來先看畫面，時間是估的。錄音、對話片、配樂和音量的細節在 `voice-and-sound.md`。

## 完成標準

- `shots.mjs` 沒有列出錯誤或版面問題。「提醒」能改就改，刻意保留的說出理由。錯誤照訊息修到好，不要為了通過檢查把場景改成字卡或拿掉。
- `render.mjs` 結束碼是 0，每項都是「通過」。「略過」表示還有段落沒錄音，那是草稿，不是成品。
