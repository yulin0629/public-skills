// 不算整支影片，先抽格看畫面並檢查版面。用法：node shots.mjs 專案 [--scene S02] [--at 3.2,5]（秒數從場景開頭算）
//   build/shots/S02.jpg     每個場景一張對照圖
//   build/shots/moment.jpg  最關鍵的一刻，每半秒一格
//   build/shots/all.jpg     整支片的縮圖，看構圖有沒有一直重複（沒有指定 --scene 時才有）
// 有錯誤或版面問題時結束碼是 1；「提醒」不影響結束碼
import fs from 'node:fs';
import path from 'node:path';
import { blankMsg, cardMsg, changed, cli, cutBottom, die, ff, isMain, loadProject, longMsg, longShots, openPage, tiny } from './lib.mjs';
import { build } from './build.mjs';

export async function shots(P, o = {}) {
  const TL = build(P, { quiet: true }), dir = path.join(P.build, 'shots'), list = TL.scenes.filter((s) => !o.scene || s.id === o.scene);
  if (!list.length) die('沒有場景 ' + o.scene);
  fs.mkdirSync(dir, { recursive: true });
  const page = await openPage(path.join(P.build, 'scene.html'), P.size), [W, H] = P.size, problems = [], hints = [];
  await page.evaluate('window.DBG = true');
  // 抽整支片的這幾秒，拼成一張圖；keep 會另外回傳縮小圖
  const sheet = async (name, times, cols, width, keep) => {
    const tmp = path.join(dir, name + '_');
    for (let i = 0; i < times.length; i++) {
      await page.evaluate('Promise.resolve(seek(' + times[i] + ')).then(() => 1)');
      fs.writeFileSync(tmp + String(i).padStart(3, '0') + '.jpg', await page.shot());
    }
    const input = ['-framerate', '1', '-i', tmp + '%03d.jpg'], every = keep || 1, n = Math.ceil(times.length / every);
    ff(['-y', '-loglevel', 'error', ...input, '-vf', "select='not(mod(n," + every + "))',scale=" + width + ':-2,tile=' + cols + 'x' + Math.ceil(n / cols) + ':padding=8:color=gray', '-frames:v', '1', '-update', '1', path.join(dir, name + '.jpg')]);
    const small = keep === 0 ? cutBottom(input) : keep ? tiny(input) : null;
    for (let i = 0; i < times.length; i++) fs.rmSync(tmp + String(i).padStart(3, '0') + '.jpg');
    return small;
  };
  for (const s of list) {
    const dur = s.e - s.s;
    let at = o.at ? String(o.at).split(',').map(Number) : s.lines.flatMap((l) => [l.s + 0.35 * (l.e - l.s), l.e]);
    if (!at.length) at = [dur * 0.25, dur * 0.5, dur * 0.8];
    at = at.map((t) => Math.min(t, dur - 0.35)); // 最後 0.35 秒在淡出
    const name = s.id + (o.at ? '-at' : '');
    if (await sheet(name, at.map((t) => s.s + t), W > H ? 2 : 4, W > H ? 960 : 480, 0) >= 0.5 && !s.card && TL.captions !== 'band') hints.push('底部　' + s.id + ' 的畫面在下面斷掉，留了一條空的。背景和人物要一直畫到畫面最底下，字幕會疊在上面');
    console.log('build/shots/' + name + '.jpg　' + at.map((t) => t.toFixed(1)).join('、') + ' 秒');
    // 版面每 0.25 秒查一次，同一個問題只列第一次出現的時間
    const seen = new Map(), clock = new Map();
    for (let t = 0.6; t < dur - 0.4; t += 0.25) {
      const [bad, nums] = await page.evaluate('Promise.resolve(seek(' + (s.s + t) + ')).then(() => [inspect(), clocks()])');
      for (const m of bad) seen.has(m) ? seen.get(m).push(t) : seen.set(m, [t]);
      for (const [k, v, text] of nums) {
        const c = clock.get(k) || clock.set(k, []).get(k);
        if (!c.length || c.at(-1).v !== v) c.push({ t, v, text });
      }
    }
    for (const [m, ts] of seen) if (ts.length > 1) problems.push(s.id + ' ' + ts[0].toFixed(1) + ' 秒：' + m);
    // 會跑的秒數要跟真實時間一樣快
    for (const c of clock.values()) {
      if (c.length < 3) continue;
      const a = c[1], b = c.at(-1), dt = b.t - a.t, k = Math.abs(b.v - a.v) / dt;
      if (dt >= 0.75 && (k < 0.75 || k > 1.33)) hints.push('秒數　' + s.id + ' 的「' + b.text + '」跑得是真實時間的 ' + k.toFixed(1) + ' 倍。改成 K.lerp 照真實時間走，或在畫面上標「示意，非實際時間」');
    }
  }
  const errors = [...new Set(await page.evaluate('errors.concat(cues() && [], errors)'))];
  errors.push(...blankMsg((await page.evaluate('blank')).filter((id) => list.some((s) => s.id === id)), await page.evaluate('stray')));
  if (!o.scene) errors.push(...cardMsg(await page.evaluate('cardShare')));
  const moments = await page.evaluate('moments()');
  for (const [i, m] of moments.entries()) {
    if (m.msg && !o.scene) errors.push(m.msg);
    if (!m.id || o.at || !list.some((s) => s.id === m.id)) continue;
    const name = 'moment' + (i ? '-' + (i + 1) : '');
    const times = [];
    for (let t = m.T - 0.5; t <= Math.min(m.T + 5.5, m.end - 0.35); t += 0.5) times.push(Math.max(0, t));
    const f = await sheet(name, times, W > H ? 4 : 6, W > H ? 480 : 300, 1);
    console.log('build/shots/' + name + '.jpg　最關鍵的一刻：' + m.see + '（遮住所有的字，看這張圖還懂不懂）');
    if (m.end - m.T < 2.5) errors.push('最關鍵的一刻離這一幕結束只剩 ' + (m.end - m.T).toFixed(1) + ' 秒，觀眾來不及看。旁白加 hold，或把那一刻提早');
    else if (f.every((x) => changed(f[0], x) < 0.005)) errors.push('最關鍵的一刻前後，畫面幾乎沒有動：' + m.see);
  }
  if (!o.scene) {
    const times = Array.from({ length: Math.floor(TL.duration) }, (_, i) => i + 0.5), every = Math.ceil(times.length / 30);
    hints.push(...longShots(await sheet('all', times, W > H ? 6 : 10, W > H ? 400 : 240, every), 1).map((x) => '構圖　' + longMsg(x)));
    console.log('build/shots/all.jpg　整支片每 ' + every + ' 秒一格');
  }
  const own = (await page.evaluate('layered()')).filter((id) => list.some((s) => s.id === id));
  if (own.length) console.log('畫在 canvas 或 HTML 裡的字，版面檢查看不到，請看對照圖：' + own.join('、'));
  await page.close();
  for (const e of [...new Set(errors)]) console.log('場景錯誤：' + e);
  for (const p of problems) console.log('版面：' + p);
  for (const h of hints) console.log('提醒　' + h);
  if (!errors.length && !problems.length) console.log('沒有場景錯誤，版面沒有出界、重疊或太小的字');
  return errors.length + problems.length;
}
if (isMain(import.meta)) {
  const o = cli();
  process.exit((await shots(loadProject(o._[0]), o)) ? 1 : 0);
}
