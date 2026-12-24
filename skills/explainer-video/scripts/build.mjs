// 依旁白排出時間軸，產生 build/。用法：node build.mjs 專案
//   build/script.md      逐字稿，給人審
//   build/cues/S01.txt   每句話的秒數，寫場景時看
//   build/scene.html     頁面；加 #play 可在瀏覽器直接播放
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { FONT, FPS, SKILL, SR, cli, die, isMain, loadProject, loudness, mmss, readAudio, writeWav } from './lib.mjs';

const GAP = 0.35, HEAD = 0.5, CAPTIONS = ['float', 'band', 'none'], TAIL = 0.7, LEAD = 0.06; // 秒：段間、場景開頭、場景結尾、畫面比聲音早一點點
const PUNCT = /[\s，。：；？！、「」『』（）《》〈〉…—,.?!:;()"'|｜-]/;
const r2 = (x) => Math.round(x * 100) / 100, r3 = (x) => Math.round(x * 1000) / 1000;

// 沒有錄音時估時間：量過的中文合成旁白，一個字約 0.24 秒
const weight = (c) => /[，、；：,;:]/.test(c) ? 0.22 : /[。？！.?!…—]/.test(c) ? 0.3 : /[a-z]/.test(c) ? 0.075 : PUNCT.test(c) ? 0.04 : 0.24;
function estimate(text, from = 0, to) {
  const w = [...text].map(weight), sum = w.reduce((a, b) => a + b, 0), k = to === undefined ? 0.87 : (to - from) / sum;
  const start = [], end = [];
  let t = from;
  for (const x of w) {
    start.push(t);
    end.push(t += x * k);
  }
  return { start, end };
}
// 沒有逐字時間的錄音：先照字數攤，再把標點對到最近的停頓（0.12 秒以上的靜音）
function align(text, pcm) {
  const [a, b] = voiced(pcm), H = SR / 100, gaps = [], e = estimate(text, a, b), ch = [...text];
  for (let i = Math.round(a * 100), run = 0; i < b * 100; i++) {
    let s = 0;
    for (let j = 0; j < H; j++) s += (pcm[i * H + j] || 0) ** 2;
    if (Math.sqrt(s / H) < 0.006) run++;
    else {
      if (run >= 12) gaps.push([(i - run) / 100, i / 100]);
      run = 0;
    }
  }
  const marks = ch.flatMap((c, i) => (/[，。；：？！,?!;:—…]/.test(c) && i < ch.length - 1 ? [i] : []));
  const pins = [[-1, a, a]]; // [標點位置, 停頓開始, 停頓結束]
  for (const i of marks) {
    const near = gaps.filter((g) => g[0] > pins.at(-1)[2]).sort((x, y) => Math.abs(x[0] - e.start[i]) - Math.abs(y[0] - e.start[i]))[0];
    if (near && Math.abs(near[0] - e.start[i]) < 0.6) pins.push([i, ...near]);
  }
  pins.push([ch.length, b, b]);
  for (let k = 1; k < pins.length; k++) {
    const from = pins[k - 1][0] + 1, to = pins[k][0], part = estimate(ch.slice(from, to).join(''), pins[k - 1][2], pins[k][1]);
    for (let i = from; i < to; i++) (e.start[i] = part.start[i - from]), (e.end[i] = part.end[i - from]);
    if (to < ch.length) (e.start[to] = pins[k][1]), (e.end[to] = pins[k][2]);
  }
  return e;
}
// 有聲音的範圍（秒）：前後的空白不算
function voiced(pcm) {
  const H = SR / 100, n = Math.floor(pcm.length / H), on = [];
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < H; j++) s += pcm[i * H + j] ** 2;
    if (Math.sqrt(s / H) > 0.006) on.push(i);
  }
  return on.length ? [on[0] / 100, (on.at(-1) + 1) / 100] : [0, pcm.length / SR];
}

// 自己錄的檔案沒有稿子的資訊，所以第一次看到時記下「這個檔案對這段稿子」（標點不算）。
// 之後稿子改了、檔案沒換，就當作還沒錄。用檔案內容認，改檔名不影響
export function ownVoice(P, accept) {
  const book = path.join(P.dir, 'voice', 'recorded.json'), known = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book, 'utf8')) : {}, out = new Map();
  for (const l of P.scenes.flatMap((s) => s.lines)) {
    const f = ['.mp3', '.wav', '.m4a'].map((x) => path.join(P.dir, 'voice', l.name + x)).find((f) => fs.existsSync(f));
    if (!f) continue;
    const id = createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 16), say = [...l.say].filter((c) => !PUNCT.test(c)).join('');
    if (accept || !(id in known)) known[id] = say;
    out.set(l.name, { file: f, stale: known[id] !== say });
  }
  if (out.size) fs.writeFileSync(book, JSON.stringify(known, null, 1));
  return out;
}

function loadLine(P, l, own) {
  if (P.voice.provider === 'draft') return null;
  if (!['elevenlabs', 'edge', 'system', 'files'].includes(P.voice.provider)) die('voice.provider 只能是 draft、elevenlabs、edge、system、files');
  const mine = own.get(l.name), base = path.join(P.dir, 'voice', l.key), f = P.voice.provider === 'files' ? !mine?.stale && mine?.file : base + '.mp3';
  if (!f || !fs.existsSync(f)) return null;
  const pcm = readAudio(f);
  if (P.voice.provider === 'files' || !fs.existsSync(base + '.json')) return { pcm, ...align(l.say, pcm) };
  const t = JSON.parse(fs.readFileSync(base + '.json', 'utf8'));
  return { pcm, start: t.start, end: t.end };
}

export function build(P, { quiet } = {}) {
  fs.mkdirSync(path.join(P.build, 'cues'), { recursive: true });
  const missing = [], clips = new Map(), own = P.voice.provider === 'files' ? ownVoice(P) : new Map();
  for (const s of P.scenes) {
    for (const l of s.lines) {
      const c = loadLine(P, l, own);
      if (!c) missing.push(l.name);
      clips.set(l, c || { ...estimate(l.say), pcm: null });
    }
  }
  // 每段拉到 -18 LUFS；太短量不準的段落，跟同一個說話者的中位數走
  const lufs = {};
  for (const [l, c] of clips) if (c.pcm) (lufs[l.speaker] ||= []).push(c.I = loudness(c.pcm).I);
  for (const k in lufs) lufs[k] = lufs[k].filter((x) => x > -60).sort((a, b) => a - b)[Math.floor(lufs[k].length / 2)] ?? -18;
  for (const [l, c] of clips) {
    if (!c.pcm) continue;
    const mid = lufs[l.speaker], I = c.I > -60 ? Math.max(mid - 6, Math.min(mid + 6, c.I)) : mid;
    c.gain = 10 ** ((-18 - I) / 20);
  }

  const chapters = [...new Set(P.scenes.map((s) => s.chapter).filter(Boolean))];
  const scenes = [], subs = [], speech = [], place = [];
  let t = 0;
  for (const s of P.scenes) {
    const noteAt = s.noteAt || P.noteAt || (s.hud ?? P.hud ? 'bl' : 'tl');
    if (!['tl', 'tr', 'bl', 'br'].includes(noteAt)) die(s.id + ' 的 noteAt 只能是 tl、tr、bl、br（左上、右上、左下、右下）');
    const s0 = t, chars = [], cs = [], ce = [], lines = [], own = [];
    t += s.lines.length ? +(s.start ?? HEAD) : 0;
    for (const l of s.lines) {
      const c = clips.get(l), [a, b] = c.pcm ? voiced(c.pcm) : [0, c.end.at(-1)], at = (x) => Math.max(t, t + x - a); // 有些聲音回報的起點比真的出聲早
      if (c.pcm) place.push({ pcm: c.pcm, gain: c.gain, from: Math.max(0, a - 0.05), to: Math.min(c.pcm.length / SR, b + 0.15), T: t - Math.min(a, 0.05) });
      const say = [...l.say];
      let i = 0;
      const mine = l.chunks.map((chunk, j) => {
        const n = [...chunk].length, x = { s: at(c.start[i]) - LEAD, text: l.show[j], last: at(c.end[i + n - 1]) };
        i += n;
        return x;
      });
      const e = t + (b - a);
      mine.forEach((x, j) => (x.e = j + 1 < mine.length ? mine[j + 1].s - 0.03 : e + 0.3));
      say.forEach((ch, j) => {
        if (PUNCT.test(ch)) return;
        chars.push(ch);
        cs.push(r2(at(c.start[j]) - LEAD - s0));
        ce.push(r2(at(c.end[j]) - s0));
      });
      lines.push({ k: l.k, s: r2(t - s0), e: r2(e - s0) });
      own.push(...mine);
      speech.push([r3(t), r3(e)]);
      t = e + GAP + l.hold;
    }
    t = Math.max(s.lines.length ? t + TAIL - GAP : t, s0 + (+s.seconds || 0));
    if (s === P.scenes.at(-1)) t += 1.3; // 片尾多停一下
    subs.push(...own.map((x) => ({ s: r3(x.s), e: r3(x.e), text: x.text })));
    scenes.push({
      id: s.id, card: s.card || '', hud: s.hud ?? P.hud ?? false, noteAt, cut: !!(s.cut ?? P.cut), chapter: s.chapter || '', chapterNo: chapters.indexOf(s.chapter) + 1 || '', title: s.title || '', sub: s.sub || '', kicker: s.kicker || '', note: s.note || '', list: s.list,
      s: r3(s0), e: r3(t), lines, said: chars.join(''), cs, ce, subs: own.map((x) => ({ s: r2(x.s - s0), e: r2(x.e - s0), text: x.text })),
    });
  }
  const frames = Math.ceil(t * FPS), duration = frames / FPS;
  const voice = new Float32Array(Math.round(duration * SR));
  for (const c of place) {
    const a = Math.round(c.from * SR), n = Math.round(c.to * SR) - a, o = Math.round(c.T * SR), f = 0.008 * SR;
    for (let i = 0; i < n && o + i < voice.length; i++) voice[o + i] += c.pcm[a + i] * c.gain * Math.min(1, i / f, (n - 1 - i) / f);
  }
  writeWav(path.join(P.build, 'voice.wav'), voice, 1, 'alimiter=limit=0.84:attack=2:release=40:level=disabled');

  const [W, H] = P.size, captions = P.captions || 'float';
  if (!CAPTIONS.includes(captions)) die('captions 只能是 ' + CAPTIONS.join('、'));
  const ownFont = P.font && path.resolve(P.dir, P.font), fontFile = ownFont || FONT;
  if (ownFont && !fs.existsSync(ownFont)) die('找不到字型：' + ownFont);
  const TL = { fps: FPS, frames, duration, size: P.size, theme: P.theme || {}, captions, chapters, scenes, subs, speech, draft: missing, preview: 'voice.wav', moment: P.moment };
  fs.writeFileSync(path.join(P.build, 'timeline.js'), 'window.TL=' + JSON.stringify(TL) + ';\n');
  const eng = path.join(P.build, 'engine');
  fs.cpSync(path.join(SKILL, 'assets/engine'), eng, { recursive: true });
  const lib = path.join(P.dir, 'lib'), libs = fs.existsSync(lib) ? fs.readdirSync(lib).filter((f) => f.endsWith('.js') && !/module/.test(f)).sort().map((f) => 'lib/' + f) : [];
  const files = ['scenes/shared.js', ...P.scenes.map((s) => 'scenes/' + s.id + '.js')].filter((f) => fs.existsSync(path.join(P.dir, f)));
  const noScene = P.scenes.filter((s) => !s.card && !files.includes('scenes/' + s.id + '.js')).map((s) => s.id);
  const font = fs.existsSync(fontFile) ? '@font-face{font-family:"NEV Sans";src:url("' + pathToFileURL(fontFile).href + '");font-weight:100 900}' : '';
  const odd = Object.entries(P.theme || {}).find(([k, v]) => (k === 'cover') !== (typeof v === 'object'));
  if (odd) die('theme.' + odd[0] + (odd[0] === 'cover' ? ' 要是 { bg, glow, text, soft, dim, acc }' : ' 要是顏色，例如 "#FFFFFF"。字卡的顏色寫在 theme.cover'));
  const th = { band: P.theme?.cover?.bg, ...P.theme }, vars = [['ink', 'ink'], ['mute', 'mute'], ['acc', 'acc'], ['accM', 'accM'], ['bg', 'bg'], ['band', 'band']].filter(([k]) => th[k]).map(([k, v]) => '--' + v + ':' + th[k]).join(';');
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  fs.writeFileSync(path.join(P.build, 'scene.html'), `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><title>${esc(P.title || '')}</title><link rel="stylesheet" href="engine/style.css"><style>${font}:root{--w:${W}px;--h:${H}px;${vars}}</style>${fs.existsSync(path.join(P.dir, 'style.css')) ? '<link rel="stylesheet" href="../style.css">' : ''}</head><body>
<div id="stage" class="${W > H ? 'wide' : 'tall'} ${captions}"><div id="bg"></div><div id="shade"></div><div id="layers"></div><svg id="st" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><g id="cam"></g></svg>
<div id="hud"><div id="chip"><b></b><span></span></div><div id="kick"></div><div id="ttl"></div></div><div id="note"></div>
<div id="band"><div id="prog"></div><div id="sub"></div></div><pre id="err"></pre><div id="dbg"></div></div>
<script src="timeline.js"></script><script src="engine/kit.js"></script>
${[...libs, ...files].map((f) => `<script src="../${f}"></script>`).join('\n')}
<script src="engine/engine.js"></script></body></html>\n`);

  // 給人審的逐字稿，和寫場景用的秒數表
  const plain = (x) => String(x || '').replace(/\n/g, ' ');
  let md = '# ' + plain(P.title) + '\n\n約 ' + mmss(duration) + '，' + P.scenes.flatMap((s) => s.lines).reduce((n, l) => n + l.say.length, 0) + ' 字\n';
  for (const s of P.scenes) {
    md += '\n## ' + s.id + '　' + plain(s.title) + '\n\n';
    for (const l of s.lines) md += (l.speaker === 'main' ? '' : l.speaker + '：') + l.say + (l.show.join('') === l.say ? '' : '\n（字幕：' + l.show.join('') + '）') + '\n\n';
  }
  fs.writeFileSync(path.join(P.build, 'script.md'), md);
  for (const s of scenes) {
    let o = s.id + '　' + plain(s.title) + '\n長度 ' + (s.e - s.s).toFixed(2) + ' 秒（以下秒數從場景開頭算，和 K.T() 相同）\n';
    for (const l of s.lines) {
      o += '\n段落 ' + l.k + '　' + l.s.toFixed(2) + ' - ' + l.e.toFixed(2) + '\n';
      for (const b of s.subs) if (b.s >= l.s - 0.2 && b.s < l.e) o += b.s.toFixed(2).padStart(8) + '  ' + b.text + '\n';
    }
    fs.writeFileSync(path.join(P.build, 'cues', s.id + '.txt'), o);
  }
  if (!quiet) {
    console.log('片長 ' + mmss(duration) + '，' + frames + ' 格，' + scenes.map((s) => s.id + ' ' + mmss(s.s)).join('、'));
    if (missing.length) console.log('還沒有錄音，時間是估的：' + missing.join('、'));
    const stale = [...own].filter(([, x]) => x.stale).map(([n]) => n);
    if (stale.length) console.log('稿子改過，錄音還是舊的：' + stale.join('、') + '（跑 voice.mjs 看怎麼處理）');
    if (noScene.length) console.log('還沒有畫面：' + noScene.join('、'));
    console.log('逐字稿 build/script.md；瀏覽器預覽 ' + pathToFileURL(path.join(P.build, 'scene.html')).href + '#play');
  }
  return TL;
}
if (isMain(import.meta)) build(loadProject(cli()._[0]));
