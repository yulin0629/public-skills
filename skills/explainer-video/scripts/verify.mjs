// 檢查成品。用法：node verify.mjs 專案 [影片檔]。有不合格的項目時結束碼是 1
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { badFrames, cli, die, isMain, loadProject, loudness } from './lib.mjs';

// fast：算圖時重拍確認過的快動作格，不算壞格
export function verify(P, file, want, fast = []) {
  if (!fs.existsSync(file)) die('找不到 ' + file);
  let bad = 0;
  const row = (ok, name, info) => {
    if (!ok) bad++;
    console.log((ok ? '通過　' : '不合格　') + name + '　' + info);
  };
  const probe = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }).stdout || '{}');
  const v = (probe.streams || []).find((s) => s.codec_type === 'video'), a = (probe.streams || []).find((s) => s.codec_type === 'audio');
  if (!v || !a) die('影片缺少畫面或聲音');
  const err = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'null', '-'], { encoding: 'utf8' }).stderr.trim();
  row(!err, '解碼', err ? err.slice(0, 200) : '沒有錯誤');
  const { frames, bad: odd } = badFrames(['-i', file], 12), flash = odd.filter((f) => ![...fast].some((x) => Math.abs(x - f) <= 2));
  row(frames === want.frames, '格數', frames + ' / ' + want.frames + '，' + v.width + 'x' + v.height);
  row(Math.abs(+a.duration - +v.duration) < 0.1, '聲音和畫面等長', (+a.duration).toFixed(2) + ' / ' + (+v.duration).toFixed(2) + ' 秒');
  row(!flash.length, '閃一下的壞格', flash.length ? flash.map((f) => (f / 30).toFixed(2) + ' 秒').join('、') : '0 格');
  if (want.draft.length) console.log('略過　響度　還有 ' + want.draft.length + ' 段沒有錄音，這支是草稿：' + want.draft.join('、'));
  else if (want.speech) {
    const l = loudness(file);
    if (!want.speech.length && !(l.I > -50)) console.log('略過　響度　整支沒有聲音');
    else {
      row(Math.abs(l.I + 16) <= 1.5, '響度', l.I + ' LUFS（目標 -16）');
      row(l.peak <= -1, '真峰值', l.peak + ' dBTP（上限 -1）');
    }
  }
  return bad;
}
if (isMain(import.meta)) {
  const o = cli(), P = loadProject(o._[0]);
  const TL = JSON.parse(fs.readFileSync(path.join(P.build, 'timeline.js'), 'utf8').slice('window.TL='.length).trim().replace(/;$/, ''));
  const list = path.join(P.build, 'fast-frames.json'), fast = fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : [];
  process.exit(verify(P, o._[1] || path.join(P.dir, 'out', 'video.mp4'), TL, fast) ? 1 : 0);
}
