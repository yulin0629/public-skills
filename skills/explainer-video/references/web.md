# 放進網頁

需要一支檔案小的影片和一張封面。用內附腳本時，就是 `out/video-web.mp4` 和 `out/poster.jpg`。這支小檔是 720p，在意清晰度就改放 1080p 的 `out/video.mp4`。沒用腳本就自己做，封面挑開頭看得出主題的一格：

```bash
ffmpeg -i 成品.mp4 -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart video-web.mp4
ffmpeg -ss 2 -i 成品.mp4 -frames:v 1 -q:v 3 poster.jpg
```

放進網頁：

```html
<video controls playsinline preload="metadata" poster="poster.jpg" style="width:100%;aspect-ratio:16/9;background:#000">
  <source src="video-web.mp4" type="video/mp4">
</video>
```

- 一定要有 `poster`，否則載入前是一塊黑。直式影片把 `aspect-ratio` 改成 `9/16`。
- 有旁白的影片不要自動播放。瀏覽器會擋有聲音的自動播放。
- 進度列拖不動，代表主機不支援分段讀取（Range）。用 `curl -sI -H 'Range: bytes=0-1' 網址` 檢查，正常會回 206。不支援時換主機，或先整支載入再播放：

```js
const v = document.querySelector('video');
v.src = URL.createObjectURL(await (await fetch('video-web.mp4')).blob());
```

- 發佈後要打開正式網址再播一次，確認能播、能拖、手機能看。本機能播不代表線上能播。
