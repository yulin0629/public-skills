// 算出 MP4。用法：node render.mjs 專案 [--scene S02] [--workers 4]
//   out/video.mp4（完整畫質）、out/video-web.mp4（給網頁）、out/poster.jpg（封面）
//   --scene 只算一個場景：out/S02.mp4
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FPS, badFrames, blankMsg, cardMsg, differs, cli, die, ff, loadProject, openPage } from './lib.mjs';
import { build } from './build.mjs';
import { mix } from './mix.mjs';
import { verify } from './verify.mjs';

const o = cli(), P = loadProject(o._[0]), TL = build(P), html = path.join(P.build, 'scene.html'), out = path.join(P.dir, 'out');
const dir = path.join(P.build, 'frames'), name = (f) => path.join(dir, String(f).padStart(6, '0') + '.jpg');
fs.mkdirSync(out, { recursive: true });
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });

let from = 0, to = TL.frames;
if (o.scene) {
  const s = TL.scenes.find((s) => s.id === o.scene);
  if (!s) die('沒有場景 ' + o.scene);
  from = Math.round(s.s * FPS);
  to = Math.min(TL.frames, Math.round(s.e * FPS));
}
const workers = Math.max(1, Math.min(+o.workers || Math.min(6, Math.floor(os.cpus().length / 2)), Math.ceil((to - from) / 30)));
const t0 = Date.now(), pages = await Promise.all(Array.from({ length: workers }, () => openPage(html, P.size)));
const cues = await pages[0].evaluate('cues()'), check = async () => {
  const e = (await Promise.all(pages.map((p) => p.evaluate('errors')))).flat();
  if (e.length) die('場景有錯，先修好：\n' + [...new Set(e)].join('\n'));
};
await check();
const blank = blankMsg((await pages[0].evaluate('blank')).filter((id) => !o.scene || id === o.scene), await pages[0].evaluate('stray'));
const moments = await pages[0].evaluate('moments()');
if (!o.scene) blank.push(...cardMsg(await pages[0].evaluate('cardShare')), ...moments.map((m) => m.msg).filter(Boolean));
mix(P, TL, cues, moments.filter((m) => m.id));

let next = from, done = 0;
const total = to - from;
await Promise.all(pages.map(async (p) => {
  while (next < to) {
    const f = next++;
    await p.evaluate('Promise.resolve(seek(' + f / FPS + ')).then(() => 1)');
    fs.writeFileSync(name(f - from), await p.shot());
    if (++done % 300 === 0) console.log('截圖 ' + done + ' / ' + total);
  }
}));
await check();
// Chrome 截圖偶爾會壞一格（字幕帶不見、畫面少一塊）。可疑的格子重拍：和原圖一樣就是正常的快動作，不一樣就換掉
const fine = new Set();
let fixed = 0;
const again = (odd) => Promise.all(pages.map(async (p, w) => {
  for (let i = w; i < odd.length; i += pages.length) {
    const f = odd[i], shot = path.join(dir, 'again' + f + '.jpg');
    // 頁面被當成背景時 requestAnimationFrame 不會觸發，最多等 0.25 秒
    await p.evaluate('Promise.resolve(seek(' + (f + from) / FPS + ')).then(() => new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 250); }))');
    fs.writeFileSync(shot, await p.shot());
    if (differs(name(f), shot)) fixed++;
    else fine.add(f);
    fs.renameSync(shot, name(f));
  }
}));
for (let n = 0; n < 5; n++) {
  const odd = badFrames(['-framerate', String(FPS), '-i', path.join(dir, '%06d.jpg')]).bad.filter((f) => !fine.has(f));
  if (!odd.length) break;
  await again(odd);
}
if (fixed) console.log('換掉 ' + fixed + ' 張壞的截圖');
console.log('截圖完成，' + total + ' 格，' + ((Date.now() - t0) / 1000).toFixed(0) + ' 秒，' + workers + ' 個 Chrome');

const input = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%06d.jpg'), '-ss', String(from / FPS), '-t', String(total / FPS), '-i', path.join(P.build, 'mix.wav')];
const color = ['-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart'];
const toTv = 'scale=out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709', main = path.join(out, (o.scene || 'video') + '.mp4');
ff([...input, '-vf', toTv, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', ...color, '-c:a', 'aac', '-b:a', '192k', main]);
// 閃電這類刻意的閃光，壓縮後可疑的格子會和上面查到的不同：再重拍一次，截圖沒壞就是正常的
await again(badFrames(['-i', main], 12).bad.filter((f) => f < total && !fine.has(f)));
await Promise.all(pages.map((p) => p.close()));
const mb = (f) => (fs.statSync(f).size / 1e6).toFixed(1) + ' MB';
console.log(path.relative(P.dir, main) + '　' + mb(main));
if (!o.scene) {
  const web = path.join(out, 'video-web.mp4'), s = TL.scenes[0], mid = Math.min(total - 1, Math.round((s.e - s.s - 0.6) * FPS));
  ff([...input, '-vf', 'scale=iw*2/3:-2:out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', ...color, '-c:a', 'aac', '-b:a', '128k', web]);
  fs.copyFileSync(name(mid), path.join(out, 'poster.jpg'));
  console.log('out/video-web.mp4　' + mb(web) + '\nout/poster.jpg');
}
if (!o.scene) fs.writeFileSync(path.join(P.build, 'fast-frames.json'), JSON.stringify([...fine]));
for (const m of blank) console.log('不合格　場景　' + m);
const n = blank.length + verify(P, main, o.scene ? { ...TL, frames: total, speech: null } : TL, fine);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(n ? 1 : 0);
