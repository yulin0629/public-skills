# 旁白、配樂、音量

## 稿子怎麼寫才唸得對

- 旁白是唸的，字幕是看的。兩者要不同時用 `text` 和 `show`，`|` 的段數要相同：`{ "text": "一九五四年，|……", "show": "1954 年，|……" }`。
- 英文縮寫要一個字母一個字母唸時，`text` 用空格分開：`A P I`。
- 年份、小數、單位、多音字最容易唸錯（例如「種花」唸成ㄓㄨㄥˇ、「一起數」唸成ㄕㄨˋ）。換一個說法（「栽花」），或只改唸的文字、字幕照舊：`{ "text": "一起暑。", "show": "一起數。" }`。
- 一個 `say` 元素控制在兩到四個短句。每段是獨立的錄音，太短會一句一句斷開，太長則改一個字就要整段重錄。

## 選哪一種聲音

| 聲音 | 適合 | 要告訴使用者的事 |
|---|---|---|
| ElevenLabs（付費） | 要有語氣和情緒的旁白，公開的片 | 稿子會送到 ElevenLabs；費用和商用授權看他的方案，免費方案的授權範圍要先查 |
| edge-tts 線上語音 | 個人作品、試聽 | 非官方介面，稿子會送到微軟；沒有查到官方的商用授權 |
| 使用者自己錄音 | 公開或商用、需要感情 | 權利最清楚 |
| 電腦內建語音 | 不能上網、稿子不能外傳 | macOS 的授權限個人非商業用途 |

免費的合成語音唸得清楚，但語氣平，問句和揭曉答案聽起來差不多。使用者想要有感情的旁白，就用付費服務或他自己錄，不要承諾調參數能解決。稿子不能外傳又要用在工作上，也是自己錄：先用電腦內建語音做試看版，錄好再換上。

## 錄音

以下的 `.mjs` 指令是內附腳本的用法。不用腳本時，聲音名稱和錄音的建議一樣適用。

**elevenlabs（付費）**：金鑰放在環境變數 `ELEVENLABS_API_KEY`，不要寫進專案。

```json
"voice": { "provider": "elevenlabs", "voices": { "main": "聲音的 ID" }, "settings": { "model_id": "eleven_v4", "language_code": "zh", "stability": 0.4, "style": 0.25 } }
```

- `voice.mjs 專案 --list` 列出他帳號裡的聲音。先用 `--dry` 看字數，再照他的方案估價。
- 腳本把還沒錄的段落接成一整篇一起錄，再照逐字時間切開，所以語氣前後連貫。改一段只重錄那一段；換到語氣接不起來時，刪掉 `voice/` 裡的檔案整篇重錄。同一篇每次錄的語氣都不同，換 `settings.seed` 多錄一次來挑。
- 中文先挑臺灣口音的聲音試錄。英文聲音唸中文常有外國腔。
- 語速用 `settings.speed`（1 是原速），單一段落用 `rate`，例如 `0.9`。

**其他配音服務或連接器**：一段存一個檔，照下面 files 的檔名放進 `voice/`，就能接上。Gemini 的語音沒有逐字時間，也走這條。

**edge**：`node voice.mjs 專案`。有 `uv` 會自動帶入套件，沒有就先 `pip install edge-tts`。臺灣中文有 `zh-TW-HsiaoChenNeural`、`zh-TW-HsiaoYuNeural`（女）、`zh-TW-YunJheNeural`（男）。YunJhe 常常連不上，需要男聲又錄不成時用 `zh-CN-YunxiNeural`，是中國大陸口音，要告訴使用者。語速用 `"settings": { "rate": "+8%" }`。它是非官方介面，偶爾會斷線。腳本會自動重試，錄好的段落都會留著，並指出哪個聲音不通。先換掉那個聲音，不用改稿；全部都不通才改成 `system` 或 `files`，`voices` 和 `settings` 一起換掉。

**system**：macOS 預設 `Meijia`，要第二個人的聲音用 `--list` 看電腦裡有哪些。Windows 用內建的語音，`--list` 可以看有哪些。語速 `rate`（只有 macOS，每分鐘字數）。

**files（自己錄）**：
1. 跑 `voice.mjs`，它會列出還缺哪幾段。跑 `build.mjs`，照 `build/script.md` 錄。每一段存一個檔，放在專案的 `voice/`，檔名是段落名稱：`S01` 的第二段是 `S01-2.wav`（也可以是 mp3、m4a）。
2. 手機的錄音程式就可以。靠近麥克風，找有窗簾或衣櫃的房間，標點的地方停一下。
3. 前後的空白會自動切掉，每段音量會自動拉平。畫面時間用標點和停頓對齊，錄音沒有照稿子唸就會對不上。

4. 稿子改了，`voice.mjs` 會列出錄音還是舊的段落，重錄前那幾段會變成沒有聲音。重錄後用同一個檔名蓋掉就好。中間插了一段，後面的段落名稱會往後移，要先把舊檔改成新名稱。錄音其實沒問題（例如只改了年份的寫法），就跑 `voice.mjs 專案 --accept`。

沒有逐字時間的錄音，估出來的時間和實際約差 0.1 到 0.25 秒。需要更準的那一句，另外拆成一段。

## 檢查有沒有唸錯

能直接聽聲音就先自己聽，把稿子放在旁邊逐句比對，寫出聽到的注音和正確的注音：

- **Codex**：不要在正在做片的對話裡聽。有時伺服器會回 `Audio input is not supported by this model`，整個對話就斷掉，連回報都送不出去。先把成品做完，再另開一個程序聽，斷了也不影響：

  ```bash
  codex exec --ephemeral --skip-git-repo-check -o heard.txt "把這個資料夾的 build/voice.wav 轉成 Base64，在 functions.exec 裡用 audio() 交給自己聽，逐字寫出聽到的內容和注音。不要用語音辨識程式。沒收到聲音就說沒收到。" < /dev/null
  ```

  在專案資料夾裡執行，需要沙箱外的權限。失敗或沒收到就改用下面的 Whisper，不要重試。
- **Antigravity**：用讀檔工具直接打開 WAV 或 MP4。

聽得到時，能逐字聽出事先不知道的句子，但每次的判定不完全一樣，所以挑出來的字再請使用者聽那幾秒確認。聲音會送到模型供應商，內容不能外傳時不要用。

Claude Code 的讀檔工具不收聲音檔。不能直接聽時，用免費的本機 Whisper 先篩：

```bash
uvx --from openai-whisper whisper 專案/build/voice.wav --language zh --model small --output_format srt --output_dir 專案/build
```

`build/voice.wav` 是 `build.mjs` 產生的整支旁白，轉出來附秒數，可以對回稿子。第一次會下載套件和模型，合計超過 1 GB。轉文字會把同音字寫錯，也會出現簡體；讀音不同才算唸錯。它分不出聲調，「數」唸成ㄕㄨˋ也可能照樣寫對，所以多音字要列給使用者聽。

## 對話或模擬通話

`voices` 放多個人，每段用 `voice` 指定：

```json
"voice": { "provider": "edge", "voices": { "main": "zh-TW-HsiaoChenNeural", "guest": "zh-TW-HsiaoYuNeural" } }
```

畫面可以左邊放 `K.bubble` 對話，右邊放背後發生的事。用 `K.S(段落).s` 對每一句的開始。字幕不會標出誰在說話，所以畫面要看得出來：兩個人固定在左右兩側、各用一種顏色，正在說話的那一邊亮起來。每個場景都讓兩個人有來有往，一個人連說三段聽起來就像上課。對話的停頓多，同樣片長的字數比單人旁白少約兩成。要縮短對話時改寫稿子重錄，不要剪掉停頓硬接。

## 配樂

**有 Gemini 或 ElevenLabs 金鑰時**，照這支片作曲。先跑 `build.mjs` 拿到每一幕的秒數，把提示詞寫成一個英文文字檔，再執行：

```bash
node music.mjs 專案 提示詞.txt --with lyria --out music-a.wav        # 用 GEMINI_API_KEY
node music.mjs 專案 提示詞.txt --with elevenlabs --out music-b.mp3   # 用 ELEVENLABS_API_KEY，金鑰要開音樂權限
```

再把 `video.json` 的 `music` 改成選中的檔名。提示詞照這個架構寫，內容換成這支片的：

```
Instrumental only, no vocals. A 48-second score for a warm hand-painted short film about ＿＿. D major, 92 BPM, intimate and hopeful. Real recorded felt piano, nylon guitar, small string section. Leave space in the midrange for a narrator. No EDM, no corporate ukulele, no claps.
[0:00 - 0:06] Curiosity: solo piano plays a simple four-note motif.
[0:06 - 0:16] Wonder: guitar and airy strings join, a gentle pulse starts.
[0:16 - 0:24] Searching: unresolved harmony, tension slowly rising.
[0:24 - 0:27] Almost silence, one held high note.
[0:27 - 0:35] Arrival: the motif resolves into a full string melody, the peak.
[0:35 - 0:42] Warm afterglow: the melody relaxes to piano and guitar.
[0:42 - 0:48] The motif returns on piano, one last chord, natural decay.
```

兩家都有金鑰時先用 Lyria：同一份提示詞實測，它的高潮落在指定的秒數；ElevenLabs（3 首）音色也好，但安靜之後推不上高潮，適合情緒平穩的片。

寫明真實樂器、調性、速度、不要什麼、每段情緒的秒數。每段一行，從 0:00 接續到片尾，ElevenLabs 每段至少 3 秒。高潮對準最關鍵的那一刻，總長跟片長一樣。作兩首，量每一段的音量，確認高潮真的落在那一秒，聽得到就聽，再挑。關鍵那一刻要靠配樂推上去時，把旁白停頓留在 1.5 秒以內，不然腳本會把配樂收掉。

**沒有金鑰時**：

- `"music": "ambient"`：沒有節拍的長音，聽起來單薄，成品只適合當很小聲的襯底。`"builtin"`：輕快的節拍，只拿來試看，不放進成品。`"檔案.mp3"`：自備音樂，太短會自動重複。不寫就沒有配樂。內建的都是程式合成，可以自由使用。
- 環境聲（雨聲、街道）也可以當配樂用。自備音樂選沒有人聲的，並確認授權。`musicTrim` 微調音量，單位 dB，例如 `-3`。

## 音量

腳本已經處理好。個別音效太大或太小時，在 `sfx` 的第三個數字調。旁白整支約 -16 LUFS；配樂在旁白下低約 20 dB，沒人說話時升高，但 `moment` 那一刻旁白停下時會幾乎收掉，讓觀眾專心看和聽；音效峰值比旁白低約 9 到 13 dB。再小就聽不到，再大會搶話。`"sfx": false` 可以關掉全部音效。
