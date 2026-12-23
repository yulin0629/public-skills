# 交付前：驗證、可攜版、備援

## 清單

| 項目 | 怎麼做 | 做完要能說出 |
|---|---|---|
| 版面與錯誤 | `node SKILL_DIR/scripts/shot.mjs deck/dist/index.html --check` | 輸出的原文（`no layout warnings`、`no errors reported`） |
| 每一拍都看過 | `--contact` 產生總覽，逐張讀圖 | 看了哪幾張 |
| 轉場不破壞外框 | `--tp 0.08,0.2,0.5,0.85` 看幾個時間點 | 哪些轉場看過 |
| QR Code | 見下節 | 每個碼解出的網址與位置 |
| 重複資訊 | 搜尋場景檔裡的網址、安裝指令、QR Code 檔名 | 有沒有同一項資訊出現在多頁 |
| 字型 | 見「可攜版」 | 哪些字型內嵌、哪些依賴那台電腦 |
| 未驗證的事 | 動畫節奏、影片播放、倒退鍵、別台電腦 | 明確列給使用者 |
| 內容草稿 | 簡報改過的地方同步回使用者的草稿檔 | 改了哪些、沒有替他提交 |

## 驗證 QR Code

要驗兩件事：每個碼的內容正確；畫面上每個碼的位置和它下方的標籤對得上。

macOS（不需安裝任何東西）：

```bash
# 1. 來源圖檔
swift SKILL_DIR/scripts/qr-check.swift deck/assets/qr-*.png
# 2. 實際畫面：以原尺寸截出有 QR Code 的頁，再解讀
node SKILL_DIR/scripts/shot.mjs deck/dist/index.html --scenes links,closing --beats last --size 1920x1080 --out /tmp/qr-shots
swift SKILL_DIR/scripts/qr-check.swift /tmp/qr-shots/*.png
```

每行輸出是：檔名、水平中心位置（0 是最左、1 是最右）、解出的文字。同一張畫面有多個碼時依由左到右排列，拿來和標籤的順序對照。

其他系統：用任何能在本機解讀 QR Code 的工具做同樣兩步（例如 Python 的 `opencv-python` 的 `QRCodeDetector`、`zbarimg`）。不要把圖片上傳到線上解碼服務。

這個驗證證明的是碼的內容與位置。會場後排實際掃不掃得到取決於投影大小與距離，要告訴使用者這一點沒有量測。

## 可攜版：換電腦也顯示一致

成品的圖片、影片、場景都內嵌在 `index.html`，但**字型預設使用那台電腦安裝的字型**。換一台沒有該字型的電腦，字寬不同，版面可能跑掉。

需要換電腦時，另外做一份字型全部內嵌的版本，原本那份保持不動：

```bash
cp -R my-deck my-deck-portable                      # 另開一份，不影響原本的
python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools
cat my-deck/deck.js my-deck/scenes/*.js > /tmp/chars.txt       # 簡報用到的所有字
/tmp/ft/bin/pyftsubset 字型檔.ttf --text-file=/tmp/chars.txt --output-file=my-deck-portable/fonts/字型-subset.ttf
```

- 只保留用到的字：一套繁體中文可變字型約 12 MB，子集化後約 0.6 MB。
- `fonts/fonts.json` 每個檔一筆：`{ "family": "Noto Sans TC", "weight": "100 900", "file": "NotoSansTC-subset.ttf" }`；靜態字重各一筆（`"weight": "700"`）。`family` 要和 `deck.js` 的 `Deck.font(...)` 裡寫的名稱一致。
- 中文字型用開放授權的（例如 Noto Sans TC）。品牌指定的專有字型只能在授權允許時內嵌，並提醒使用者不要公開散布那個檔案。
- 之後簡報內容有改，字的集合可能變了，子集要重做。
- 打包後對可攜版再跑一次 `shot.mjs --contact` 並看圖：換了字型，字重與字寬會有些微差異。
- 告訴使用者：原本那台電腦照舊用原版；可攜版在另一台電腦上沒有實測過時要明說。

## PDF 備援

給完全無法播放 HTML 的情況（瀏覽器太舊、顯示卡不支援 WebGL 2）：

```bash
node SKILL_DIR/scripts/shot.mjs deck/dist/index.html --size 1920x1080 --out /tmp/pdf-shots --pdf deck/backup.pdf
```

每一拍結束的畫面各一頁，沒有動畫與影片。

## 交給使用者的東西

- `dist/index.html`：雙擊即可播放，不需要伺服器或網路。
- 需要時：可攜版 HTML、PDF 備援、一份簡短的使用說明（開啟方式、按鍵、哪個檔案什麼時候用）。
- 操作鍵：→ 或空白鍵下一拍、← 上一拍、F 全螢幕、N 講者備註與頁面清單（點頁名跳頁）、O 總覽、P 備註開第二視窗、Home / End、`.` 黑畫面、M 減少動態開關。
- 電腦跑不動時畫面會自動降低解析度，字會稍微變軟，版面不變；想固定解析度就在網址加 `?px=1`。
- 播放的電腦若在系統裡開了「減少動態效果」，簡報會直接顯示每拍的完成畫面。要在那台電腦播完整動畫，按 M 或在網址加 `?motion=full`。
- 瀏覽器需求：支援 WebGL 2 的 Chrome、Edge、Safari、Firefox。

## 回報怎麼寫

- 先說做了什麼、檔案在哪裡。
- 檢查結果寫出依據（跑了什麼、看了哪些圖）。
- 沒有驗證的事單獨列出。
- 你替使用者做的決定、自擬的文字、只放進講稿的內容，各自列出。
