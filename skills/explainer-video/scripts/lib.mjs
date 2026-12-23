// 共用工具：讀專案、呼叫 ffmpeg、找 Chrome、開頁面截圖。只用 Node 內建模組。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FONT = path.join(os.homedir(), '.cache', 'explainer-video', 'NotoSansTC.ttf');
export const SR = 48000, FPS = 30;
const SIZES = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080] };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const mmss = (x) => Math.floor(x / 60) + ':' + (x % 60).toFixed(1).padStart(4, '0');
export const isMain = (meta) => process.argv[1] && import.meta.url && pathToFileURL(fs.realpathSync(process.argv[1])).href === meta.url;

// 沒有畫面的場景要怎麼跟使用者說
export const blankMsg = (blank, stray) => blank.map((id) => id + ' 還沒有畫面：要有 scenes/' + id + '.js，裡面寫 SCENE(\'' + id + '\', …)').concat(stray.map((id) => 'SCENE(\'' + id + '\') 對不上 video.json 的任何場景 id'));
// 整支幾乎都是文字字卡，等於沒有畫圖
export const cardMsg = (share) => (share > 0.5 ? ['有 ' + Math.round(share * 100) + '% 的片長只有文字字卡。把旁白講的事畫成場景（scenes/<id>.js），或在字卡旁邊加圖'] : []);

export function die(msg) {
  console.error('錯誤：' + msg);
  process.exit(1);
}

// Codex 預設把指令關在沙箱裡：沒有網路，Chrome 和 macOS 的語音也不能用
// CODEX_SANDBOX 只有在沙箱裡才有。CODEX_SANDBOX_NETWORK_DISABLED 在使用者核准、已經到沙箱外時仍然是 1，
// 所以不能用它判斷連不連得上網，只能在真的失敗之後拿來提示
export const BOXED = !!process.env.CODEX_SANDBOX;
export const MAYBE_BOXED = BOXED || process.env.CODEX_SANDBOX_NETWORK_DISABLED === '1';
export const OUTSIDE = '這個指令目前跑在 Codex 的沙箱裡。請向使用者要求「在沙箱外執行」的權限，再跑一次同一個指令，不用改專案';

// 命令列：第一個不是 -- 開頭的字是專案資料夾；--key value 或 --flag
export function cli(flags = []) {
  const o = { _: [] }, a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) o._.push(a[i]);
    else if (flags.includes(a[i].slice(2))) o[a[i].slice(2)] = true;
    else o[a[i].slice(2)] = a[++i];
  }
  return o;
}

// ---- 專案（video.json）
export function loadProject(dir) {
  if (!dir) die('要給專案資料夾');
  const root = path.resolve(dir), file = path.join(root, 'video.json');
  if (!fs.existsSync(file)) die('找不到 ' + file + '（用 new.mjs 建立專案）');
  let P;
  try {
    P = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    die('video.json 不是合法的 JSON：' + e.message);
  }
  P.dir = root;
  P.build = path.join(root, 'build');
  P.voice = { provider: 'draft', voices: {}, settings: {}, ...P.voice };
  P.size = SIZES[P.ratio || '16:9'];
  if (!P.size) die('ratio 只能是 ' + Object.keys(SIZES).join('、'));
  const ids = new Set();
  if (!Array.isArray(P.scenes) || !P.scenes.length) die('video.json 沒有 scenes');
  for (const s of P.scenes) {
    if (!/^[\w-]+$/.test(s.id || '')) die('場景 id 只能用英數、- 和 _：' + s.id);
    if (ids.has(s.id)) die('場景 id 重複：' + s.id);
    ids.add(s.id);
    if (!(s.say || []).length && !(+s.seconds > 0)) die(s.id + ' 要有旁白（say），或用 seconds 指定秒數');
    s.lines = (s.say || []).map((l, i) => parseLine(P, s, typeof l === 'string' ? { text: l } : l, i));
  }
  return P;
}

// 一段旁白。text 用 | 切字幕；字幕要寫得和唸的不一樣時，用 show（段數要相同）
function parseLine(P, s, l, i) {
  const chunks = String(l.text || '').split('|').map((x) => x.trim()).filter(Boolean);
  if (!chunks.length) die(s.id + ' 第 ' + (i + 1) + ' 段旁白是空的');
  const show = l.show ? String(l.show).split('|').map((x) => x.trim()) : chunks;
  if (show.length !== chunks.length) die(s.id + ' 第 ' + (i + 1) + ' 段：show 和 text 的 | 段數不同');
  const say = chunks.join(''), speaker = l.voice || 'main', V = P.voice;
  const voice = V.voices[speaker] || '';
  const settings = l.rate === undefined ? V.settings : { ...V.settings, rate: l.rate }; // 只有這一段要快或慢
  const key = createHash('sha256').update(JSON.stringify([V.provider, voice, settings, say])).digest('hex').slice(0, 16);
  return { k: String(l.k || i + 1), name: s.id + '-' + (i + 1), chunks, show, say, speaker, voice, rate: settings.rate, hold: +l.hold || 0, key };
}

// ---- ffmpeg
export function ff(args, opt = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { maxBuffer: 1 << 30, ...opt });
  if (r.error) die('跑不了 ffmpeg：' + r.error.message);
  if (r.status !== 0) die('ffmpeg 失敗：' + String(r.stderr).slice(-1200));
  return r;
}
// 影音檔長度（秒）；空檔或壞檔回 0
export const seconds = (file) => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout || 0;
export function readAudio(file, channels = 1) {
  const b = ff(['-loglevel', 'error', '-i', file, '-f', 'f32le', '-ar', String(SR), '-ac', String(channels), '-']).stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + (b.length & ~3)));
}
export function writeWav(file, data, channels = 1, filter) {
  ff(['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', String(channels), '-i', '-', ...(filter ? ['-af', filter] : []), '-ar', String(SR), '-c:a', 'pcm_s16le', file], {
    input: Buffer.from(data.buffer, data.byteOffset, data.byteLength),
  });
}
// 響度（LUFS）與真峰值（dBTP）。input：檔案路徑，或 Float32Array
export function loudness(input, channels = 1) {
  const raw = typeof input !== 'string';
  const src = raw ? ['-f', 'f32le', '-ar', String(SR), '-ac', String(channels), '-i', '-'] : ['-i', input];
  const r = ff(['-nostats', ...src, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], raw ? { input: Buffer.from(input.buffer, input.byteOffset, input.byteLength) } : {});
  const t = String(r.stderr), tail = t.slice(t.lastIndexOf('Summary:'));
  const num = (re) => parseFloat((tail.match(re) || [])[1] ?? 'NaN');
  return { I: num(/I:\s+(-?[\d.]+|-inf) LUFS/), peak: num(/Peak:\s+(-?[\d.]+|-inf) dBFS/) };
}

// 找可疑的壞格：某 1 到 3 格和前後都差很多，但前後兩邊彼此很像。回傳格號。
// 很快的動作也會列進來，所以 render.mjs 會重拍來分辨
export function badFrames(inputArgs, LIMIT = 8) {
  const w = 160, h = 90, n = w * h, B = 10, cols = w / B, blocks = cols * (h / B);
  const b = ff(['-loglevel', 'error', ...inputArgs, '-vf', 'scale=' + w + ':' + h + ':flags=area,format=gray', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']).stdout;
  const N = Math.floor(b.length / n), bad = [];
  // 分區比對：字幕帶不見這種只壞一小塊的，整張平均會看不出來
  const diff = (i, j) => {
    const d = new Float64Array(blocks);
    for (let p = 0; p < n; p++) d[Math.floor(p / w / B) * cols + Math.floor((p % w) / B)] += Math.abs(b[i * n + p] - b[j * n + p]) / (B * B);
    return d;
  };
  const step = [];
  for (let i = 1; i < N; i++) step[i] = diff(i - 1, i);
  const jump = (i) => step[i].some((x) => x > LIMIT);
  for (let i = 1; i < N - 1; i++) {
    if (!jump(i)) continue;
    for (let len = 1; len <= 3 && i + len < N; len++) {
      if (!jump(i + len)) continue;
      const across = diff(i - 1, i + len);
      if (step[i].some((x, q) => x > LIMIT && step[i + len][q] > LIMIT && across[q] < Math.min(x, step[i + len][q]) * 0.2)) {
        for (let k = 0; k < len; k++) bad.push(i + k);
        i += len;
        break;
      }
    }
  }
  if (N > 3 && jump(1) && !jump(2)) bad.unshift(0);
  return { frames: N, bad };
}

// 縮成 48x27 的小圖（去掉字幕帶），用來比構圖。回傳每一張的 RGB
export function tiny(inputArgs) {
  const n = 48 * 27 * 3, b = ff(['-loglevel', 'error', ...inputArgs, '-vf', 'crop=iw:ih*0.88:0:0,scale=48:27:flags=area,format=rgb24', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']).stdout;
  return Array.from({ length: Math.floor(b.length / n) }, (_, i) => b.subarray(i * n, i * n + n));
}
// 畫面有沒有在下面斷掉：左右兩側在同一個高度變成同一種純色，一直到底。回傳有這種情形的格數比例
export function cutBottom(inputArgs) {
  const side = (x) => 'crop=iw*0.03:ih*0.25:' + x + ':ih*0.75,scale=1:64:flags=area,format=rgb24';
  const b = ff(['-loglevel', 'error', ...inputArgs, '-filter_complex', 'split[a][b];[a]' + side('0') + '[l];[b]' + side('iw*0.97') + '[r];[l][r]hstack', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-']).stdout;
  const n = Math.floor(b.length / 384), diff = (p, q) => Math.max(...[0, 1, 2].map((c) => Math.abs(b[p + c] - b[q + c])));
  let hit = 0;
  for (let f = 0; f < n; f++) {
    const at = (y, x) => f * 384 + y * 6 + x * 3, end = at(63, 0);
    let y = 63;
    while (y >= 0 && diff(at(y, 0), end) < 7 && diff(at(y, 1), end) < 7) y--;
    // 空的那一條占整個畫面 3% 到 22%，而且上緣兩側都是明顯的邊
    if (y > 7 && y < 56 && diff(at(y - 1, 0), end) > 20 && diff(at(y - 1, 1), end) > 20) hit++;
  }
  return n ? hit / n : 0;
}
// 兩張小圖有多少比例的格子變了（0 到 1）
export function changed(a, b) {
  let c = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 42) c++;
  return c / (a.length / 3);
}
// 同一個構圖撐太久：和這一段的第一格比，連續 LONG 秒以上變動不到四分之一。
// 門檻是拿 12 支成品校準的：觀眾覺得「一直是同一張圖」的都抓到，換過鏡頭的不會誤報
const LONG = 15;
export function longShots(frames, step) {
  const out = [];
  for (let i = 1, from = 0; i <= frames.length; i++) {
    const next = frames[Math.min(i + 1, frames.length - 1)];
    if (i < frames.length && !(changed(frames[from], frames[i]) > 0.25 && changed(frames[from], next) > 0.25)) continue;
    if ((i - from) * step >= LONG) out.push([from * step, i * step]);
    from = i;
  }
  return out;
}
export const longMsg = ([a, b]) => mmss(a) + ' 到 ' + mmss(b) + ' 都是同一個構圖（' + Math.round(b - a) + ' 秒）。換鏡頭：用 K.look 拉近到正在講的部位、換成觀眾的視角、或左右對照。不要加裝飾動作充數';

// 兩張圖的同一區是不是差很多（門檻和 badFrames 相同）
export function differs(a, b) {
  const p = ff(['-loglevel', 'error', '-i', a, '-i', b, '-filter_complex', '[0]scale=16:9:flags=area,format=gray[x];[1]scale=16:9:flags=area,format=gray[y];[x][y]vstack', '-f', 'rawvideo', '-']).stdout;
  for (let i = 0; i < 144; i++) if (Math.abs(p[i] - p[i + 144]) > 8) return true;
  return false;
}

// ---- Chrome
export function findChrome() {
  const env = process.env.CHROME_BIN;
  if (env) return fs.existsSync(env) ? env : null;
  const pf = [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  const list = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
    : process.platform === 'win32'
    ? pf.flatMap((p) => [path.join(p, 'Google/Chrome/Application/chrome.exe'), path.join(p, 'Microsoft/Edge/Application/msedge.exe')])
    : (process.env.PATH || '').split(':').flatMap((p) => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].map((n) => path.join(p, n)));
  return list.find((p) => fs.existsSync(p)) || null;
}

const alive = new Set();
const killAll = () => alive.forEach((f) => f());
process.on('exit', killAll);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));

// 開一個無頭 Chrome 載入頁面。回傳 { evaluate, shot, close }
export async function openPage(file, [W, H]) {
  // 場景用到 WebGL 才開 GPU；其他時候用軟體畫，每台電腦的結果都一樣
  const dir = path.join(path.dirname(file), '..', 'scenes'), gl = fs.existsSync(dir) && fs.readdirSync(dir).some((f) => /webgl|three/i.test(fs.readFileSync(path.join(dir, f), 'utf8')));
  const bin = findChrome();
  if (!bin) die('找不到 Chrome。安裝 Google Chrome，或設定環境變數 CHROME_BIN');
  if (BOXED) die('沙箱裡開不了 Chrome。' + OUTSIDE);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'nev-chrome-'));
  // --use-mock-keychain：不碰 macOS 的鑰匙圈，不然沒有登入鑰匙圈時會跳出視窗
  const child = spawn(bin, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--use-mock-keychain', '--mute-audio', ...(gl ? ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] : ['--disable-gpu']), '--force-color-profile=srgb', '--force-device-scale-factor=1', '--allow-file-access-from-files', '--window-size=' + W + ',' + H, 'about:blank'], { stdio: 'ignore', detached: process.platform !== 'win32' });
  const kill = () => {
    alive.delete(kill);
    try {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      else process.kill(-child.pid, 'SIGKILL');
    } catch {}
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {}
  };
  alive.add(kill);

  let target;
  for (let i = 0; i < 150 && !target; i++) {
    await sleep(100);
    try {
      const port = fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
      target = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find((x) => x.type === 'page');
    } catch {}
  }
  if (!target) die('Chrome 15 秒內沒有啟動：' + bin + (MAYBE_BOXED ? '。' + OUTSIDE : ''));
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = () => j(new Error('連不上 Chrome')))));
  let id = 0, onLoad;
  const wait = new Map(), loaded = new Promise((r) => (onLoad = r));
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const [r, j] = wait.get(d.id);
      wait.delete(d.id);
      d.error ? j(new Error(d.error.message)) : r(d.result);
    } else if (d.method === 'Page.loadEventFired') onLoad();
    else if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      console.error('頁面錯誤：' + (x.exception?.description || x.text).split('\n').slice(0, 2).join(' ') + ' ' + (x.url || '').split('/').pop() + ':' + (x.lineNumber + 1));
    }
  };
  ws.onclose = () => wait.forEach(([, j]) => j(new Error('Chrome 中途關閉')));
  const send = (method, params = {}) => new Promise((r, j) => (wait.set(++id, [r, j]), ws.send(JSON.stringify({ id, method, params }))));
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(file).href });
  await loaded;
  if (!(await evaluate('window.ready'))) die('頁面沒有準備好');
  if (!(await evaluate('hasFont()'))) die('這台電腦沒有中文字型，字會變成方框。執行 doctor.mjs --get-font 下載一套（12 MB，免費授權）');
  return {
    evaluate,
    shot: async () => Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })).data, 'base64'),
    close: async () => {
      await Promise.race([send('Browser.close').catch(() => {}), sleep(800)]);
      kill();
    },
  };
}
