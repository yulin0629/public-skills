#!/usr/bin/env node
// Screenshot a built deck with the local Chrome (headless, DevTools protocol). Zero dependencies (Node 22+).
//   node shot.mjs <deck.html> [--out <dir>] [--scenes id1,id2] [--beats all|last|2,3] [--transitions] [--tp 0.1,0.5,0.9]
//                             [--size 1280x720] [--contact] [--check] [--pdf <file.pdf>] [--film id1,id2|all] [--frames 6]
// --film: motion check. For each listed scene write film-NN-<id>.png: one row for the transition into it and one row per
//       beat, each row = --frames (default 6) frames spread evenly over that transition/beat. Read a row left to right
//       to see what moves, in what order, and whether the transition carries something from the old scene into the new.
// --beats 2,3: only these beats of each scene (1 = first, as in the file names), for the images, --check and --film.
// --at 3:1.5,3:2.2: only these moments (beat 3 at 1.5 s and 2.2 s) of each listed scene, one image each: NN-<id>-b3-t1.5.png.
// --tp: transition progress points to capture (implies --transitions). Use several (0.1,0.3,0.7,0.9) to catch frames
//       where a fixed frame/outline breaks; a single 50% frame hides those.
// --pdf: also write every beat's end frame as one page of a static PDF (a fallback for machines that cannot play the deck).
// Images are 1280x720 by default (the deck's coordinate space is 1920x1080: multiply positions by 1.5); use --size 1920x1080
// for pixel-accurate checks. NN is the PLAY ORDER (1 = first scene), not the number in the scene's file name.
// Writes NN-<id>-b<beat>.png (state at the END of each beat), optional NN-<id>-t.png (transition at 50%),
// optional contact-*.png sheets (9 frames each) for quick review, and prints every console error it saw.
// --check: run every scene/beat and report errors without writing images. Exit code 1 if any error was reported.
//       It also measures the rendered picture and prints advice that never changes the exit code:
//       [still]  a stretch of 2 s or more inside a beat where almost nothing on screen changes.
//       [sparse] a finished page (last beat of a scene, or of each section when the scene declares marks) that is nearly
//                empty, or whose content is crammed into one part of the frame.
//       "still time" = all the motionless time in the beats checked, short pauses included, as a share of their total length.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, d) => (argv.includes('--' + n) ? argv[argv.indexOf('--' + n) + 1] : d);
const valued = new Set(['at', 'out', 'scenes', 'beats', 'size', 'tp', 'pdf', 'film', 'frames']);
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && valued.has(argv[i - 1].slice(2))));
if (!pos[0]) { console.error('usage: node shot.mjs <deck.html> [--out dir] [--scenes a,b] [--beats all|last|2,3] [--transitions] [--tp 0.1,0.9] [--size 1280x720] [--contact] [--check] [--pdf file.pdf] [--film a,b|all] [--frames 6] [--at 3:1.5,3:2.2]'); process.exit(2); }
const htmlPath = path.resolve(pos[0]);
if (!fs.existsSync(htmlPath)) { console.error('not found: ' + htmlPath); process.exit(2); }
const outDir = path.resolve(opt('out', path.join(path.dirname(htmlPath), 'shots')));
const [W, H] = opt('size', '1280x720').split('x').map(Number);
const only = opt('scenes', '') ? opt('scenes', '').split(',') : null;
const beatsMode = opt('beats', 'all'), pick = /^\d+(,\d+)*$/.test(beatsMode) ? beatsMode.split(',').map((x) => +x - 1) : null;   // pick: 0-based beats
if (!pick && beatsMode !== 'all' && beatsMode !== 'last') { console.error(`--beats takes all, last, or beat numbers such as 2,3; got "${beatsMode}"`); process.exit(2); }
const check = flag('check');
const moments = opt('at', '') ? opt('at', '').split(',').map((x) => x.split(':').map(Number)) : null;
if (moments && moments.some((m) => m.length !== 2 || !(m[0] >= 1) || !(m[1] >= 0))) { console.error('--at takes beat:seconds pairs such as 3:1.5,3:2.2'); process.exit(2); }
const tps = opt('tp', '') ? opt('tp', '').split(',').map(Number).filter((x) => x >= 0 && x <= 1) : (flag('transitions') ? [0.5] : []);
const pdfPath = opt('pdf', '') ? path.resolve(opt('pdf', '')) : null;
const filmArg = opt('film', ''), film = filmArg ? filmArg.split(',') : null, NF = Math.max(2, Math.min(12, +opt('frames', 6) || 6));

function findChrome() {
  const c = [process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  return c.find((p) => fs.existsSync(p));
}
const chrome = findChrome();
if (!chrome) { console.error('No Chrome/Chromium/Edge found. Set CHROME_PATH to the browser executable.'); process.exit(2); }

// Every Chrome we start is killed when this script ends. An uncaught error (a closed output pipe included) also runs the
// 'exit' handler; signals need their own. SIGKILL: a busy Chrome can ignore a polite SIGTERM. Two limits: kill -9 on this script
// leaves Chrome running, and after a signal a profile folder (cd-shot-*, in the temp folder) is sometimes left behind.
const running = new Map();
const stop = (p) => { const dir = running.get(p); running.delete(p); try { p.kill('SIGKILL'); } catch { /* */ } try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* */ } };
const cleanup = () => { for (const p of [...running.keys()]) stop(p); };
process.on('exit', cleanup);
for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(sig, () => process.exit(code));
const launch = (args, stdio) => { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-shot-')); const p = spawn(chrome, ['--headless=new', `--user-data-dir=${dir}`, '--no-first-run', ...args], { stdio }); running.set(p, dir); return p; };
const proc = launch(['--remote-debugging-port=0', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  `--window-size=${W},${H}`, '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--allow-file-access-from-files', 'about:blank'], ['ignore', 'ignore', 'pipe']);

const port = await new Promise((res, rej) => {
  let buf = ''; const to = setTimeout(() => rej(new Error('Chrome did not start (no DevTools port after 20s)')), 20000);
  proc.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(buf); if (m) { clearTimeout(to); res(+m[1]); } });
  proc.on('exit', (c) => rej(new Error('Chrome exited early with code ' + c)));
}).catch((e) => { console.error(e.message); process.exit(2); });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target = null;
for (let i = 0; i < 40 && !target; i++) { try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); target = list.find((t) => t.type === 'page'); } catch { /* */ } if (!target) await sleep(150); }
if (!target) { console.error('no page target'); process.exit(2); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws error')); });
let seq = 0; const pending = new Map(); const problems = [];
const note = (kind, text) => { text = String(text).slice(0, 1200); if (!problems.some((p) => p.text === text)) problems.push({ kind, text }); };
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); return; }
  if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) note(m.params.type, m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
  else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; note('exception', `${d.exception?.description || d.text} @ ${d.url || ''}:${d.lineNumber}`); }
  else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') note('log', m.params.entry.text + ' ' + (m.params.entry.url || ''));
};
const send = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const evaluate = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
// forPdf: also keep a JPEG of the same frame. A PDF built from dozens of full-size PNGs takes Chrome many minutes (or hangs); JPEG pages print in seconds.
const shot = async (file, forPdf) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); if (forPdf) { const j = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(file + '.pdf.jpg', Buffer.from(j.data, 'base64')); } };

await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pathToFileURL(htmlPath).href + '?headless' });
let ready = false;
for (let i = 0; i < 300 && !ready; i++) { await sleep(100); try { ready = await evaluate('window.ready===true'); } catch { /* navigating */ } }
if (!ready) { console.error('deck did not become ready within 30s'); problems.forEach((p) => console.error(`[${p.kind}] ${p.text}`)); process.exit(1); }
const hasDeck = await evaluate('!!window.__deck');
if (!hasDeck) { console.error('deck failed to start:'); console.error(await evaluate('document.getElementById("ui").innerText')); problems.forEach((p) => console.error(`[${p.kind}] ${p.text}`)); process.exit(1); }

const list = JSON.parse(await evaluate('JSON.stringify(__deck.test.list())'));
if (!check) fs.mkdirSync(outDir, { recursive: true });
// ---- --check: motion and density, measured on the rendered picture
const TICK = 0.5, STILL_RUN = 2, STILL_SHARE = 0.002;                 // seconds between samples; shortest stretch reported; share of pixels that must change to count as motion
const TOL = 16;                                                       // a pixel changed when a colour channel moved by more than TOL/255 (see picture() below)
const FLAT = 24, NEAR = 8;                                            // cell colour range up to which it is empty ground; largest colour step between two neighbouring cells of one ground
const TINY = 0.05, CRAMMED = 0.25, VOID = 0.42;                       // sparse: content under TINY; or under CRAMMED and pushed into one corner: a full-width band AND a full-height band, each at least VOID of the frame, are empty
// Runs inside the page. picture(): the stage averaged down to 320 px wide, so film grain, dithering and single twinkling
// pixels average out while a moving line or letter still changes its pixels by far more than TOL.
const probe = `window.__probe = (() => {
  const stage = document.getElementById('stage'), w = 320, h = Math.round(w * stage.height / stage.width);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
  const picture = () => { x.drawImage(stage, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > ${TOL}) n++; return n / (w * h); };
  // Content = 5 px cells with detail, plus smooth areas closed in by other things (the inside of a card or a shape). Smooth
  // areas that reach the edge of the frame, and the largest one, are ground: joining neighbours of nearly the same colour lets a
  // gradient sky or a floor count as one ground, and a thin outline around the whole page does not count as filling it.
  const density = (d) => {
    const S = 5, gw = Math.floor(w / S), gh = Math.floor(h / S), N = gw * gh, avg = new Float32Array(N * 3), flat = new Uint8Array(N);
    for (let g = 0; g < N; g++) { let range = 0; for (let k = 0; k < 3; k++) { let lo = 255, hi = 0, sum = 0;
      for (let q = 0; q < S * S; q++) { const v = d[(((g / gw | 0) * S + (q / S | 0)) * w + (g % gw) * S + q % S) * 4 + k]; lo = Math.min(lo, v); hi = Math.max(hi, v); sum += v; }
      avg[g * 3 + k] = sum / (S * S); range = Math.max(range, hi - lo); } flat[g] = range <= ${FLAT} ? 1 : 0; }
    const area = new Int32Array(N).fill(-1), size = [], edge = [];
    for (let g = 0; g < N; g++) { if (!flat[g] || area[g] >= 0) continue; const id = size.length, todo = [g]; area[g] = id; size.push(0); edge.push(false);
      while (todo.length) { const a = todo.pop(), cx = a % gw, cy = a / gw | 0; size[id]++; if (!cx || !cy || cx === gw - 1 || cy === gh - 1) edge[id] = true;
        for (const [b, ok] of [[a - 1, cx > 0], [a + 1, cx < gw - 1], [a - gw, cy > 0], [a + gw, cy < gh - 1]])
          if (ok && flat[b] && area[b] < 0 && [0, 1, 2].every((k) => Math.abs(avg[a * 3 + k] - avg[b * 3 + k]) <= ${NEAR})) { area[b] = id; todo.push(b); } } }
    const main = size.indexOf(Math.max(...size)), empty = area.map((id) => (id >= 0 && (edge[id] || id === main) ? 1 : 0));
    let filled = 0, wide = 0, tall = 0; const run = new Int32Array(gw);   // wide = height of the tallest empty band across the frame, tall = width of the widest one from top to bottom (85% is enough: an outline may surround the page)
    for (let y = 0; y < gh; y++) { for (let i = 0; i < gw; i++) { run[i] = empty[y * gw + i] ? run[i] + 1 : 0; filled += 1 - empty[y * gw + i]; }
      for (let i = 0; i < gw; i++) for (let j = i, m = Infinity; j < gw && (m = Math.min(m, run[j])); j++) { if (j - i + 1 >= gw * 0.85) wide = Math.max(wide, m); if (m >= gh * 0.85) tall = Math.max(tall, j - i + 1); } }
    return { cover: filled / N, wide: wide / gh, tall: tall / gw };
  };
  // (seek(…, 0) of a first beat draws before anything has been put in its starting state, hence 1e-4.)
  /** Play one beat of total length len and leave it finished, the state a plain seek() ends in. steps = share of the picture changed per sample. */
  return async (id, beat, len, page) => {
    const T = __deck.test; await T.seek(id, beat, 1e-4); let a = picture(), ref = a; const steps = [];   // ref: where the current still stretch began, so a slow change over the whole picture (a sunset) adds up to motion
    for (let k = 0; k * ${TICK} < len - 0.01; k++) { await T.step(Math.min(${TICK}, len - k * ${TICK})); const b = picture(); let c = changed(a, b); if (c < ${STILL_SHARE}) c = changed(ref, b); if (c >= ${STILL_SHARE}) ref = b; steps.push(c); a = b; }
    await T.step(0.5); return JSON.stringify({ steps, ...(page ? density(picture()) : {}) });
  };
})()`;
const advice = []; let playTime = 0, stillTime = 0;
async function measure(sc, b, n) {
  const { delay, marks } = JSON.parse(await evaluate(`(()=>{const d=__deck.scenes.find((d)=>d.id===${JSON.stringify(sc.id)});return JSON.stringify({delay:((Array.isArray(d.beats)&&d.beats[${b}])||{}).delay||0,marks:(d.marks||[]).map((m)=>m.beat)})})()`));
  const len = delay + JSON.parse(await evaluate(`JSON.stringify(__deck.test.durs(${JSON.stringify(sc.id)}))`))[b], page = b === n - 1 || marks.includes(b + 1);
  const m = JSON.parse(await evaluate(`__probe(${JSON.stringify(sc.id)},${b},${len},${page})`));
  playTime += len;
  for (let i = 0, from = -1; i <= m.steps.length; i++) {
    if (i < m.steps.length && m.steps[i] < STILL_SHARE) { if (from < 0) from = i; continue; }
    if (from < 0) continue;
    const t0 = from * TICK, t1 = Math.min(i * TICK, len); from = -1; stillTime += t1 - t0;
    if (t1 - t0 >= STILL_RUN - 0.01) advice.push(`[still] ${sc.id} beat ${b + 1}: ${(t1 - t0).toFixed(1)}s almost motionless (from ${t0.toFixed(1)}s to ${t1.toFixed(1)}s of ${len.toFixed(1)}s)`);
  }
  if (page && (m.cover < TINY || (m.cover < CRAMMED && m.wide >= VOID && m.tall >= VOID))) advice.push(`[sparse] ${sc.id} beat ${b + 1}: content covers only ${Math.round(m.cover * 100)}% of the frame`);
}
const canMeasure = check && await evaluate('!!__deck.test.step');   // false: a deck built with an engine older than 0.5.0
if (canMeasure) await evaluate(probe + ';1');

const files = []; const pad = (n) => String(n).padStart(2, '0');
for (let i = 0; i < list.length; i++) {
  const sc = list[i]; if (only && !only.includes(sc.id)) continue;
  let n = sc.beats;
  try { n = JSON.parse(await evaluate(`__deck.test.seek(${JSON.stringify(sc.id)},0).then(r=>JSON.stringify(r))`)).beats; } catch (e) { note('seek', `${sc.id}: ${e.message}`); continue; }
  if (tps.length && i > 0 && !check) for (const tp of tps) { try { await evaluate(`__deck.test.trans(${JSON.stringify(sc.id)},${tp})`); await sleep(60); const f = path.join(outDir, `${pad(i + 1)}-${sc.id}-t${tps.length > 1 || tp !== 0.5 ? Math.round(tp * 100) : ''}.png`); await shot(f); files.push({ f, label: `${i + 1} ${sc.id} · transition "${sc.enterWith}" ${Math.round(tp * 100)}%`, tr: true }); } catch (e) { note('transition', `${sc.id}: ${e.message}`); } }
  if (moments) {
    for (const [b, t] of moments) { if (b > n) { note('at', `${sc.id} has only ${n} beat(s)`); continue; }
      try { await evaluate(`__deck.test.seek(${JSON.stringify(sc.id)},${b - 1},${t}).then(()=>1)`); await sleep(60); const f = path.join(outDir, `${pad(i + 1)}-${sc.id}-b${b}-t${t}.png`); await shot(f); files.push({ f, label: `${i + 1} ${sc.id} · beat ${b} at ${t}s` }); } catch (e) { note('seek', `${sc.id} beat ${b}: ${e.message}`); } }
    continue;
  }
  for (let b = beatsMode === 'last' ? n - 1 : 0; b < n; b++) {
    if (pick && !pick.includes(b)) continue;
    try { if (canMeasure) await measure(sc, b, n); else await evaluate(`__deck.test.seek(${JSON.stringify(sc.id)},${b}).then(()=>1)`); } catch (e) { note('seek', `${sc.id} beat ${b + 1}: ${e.message}`); continue; }
    if (check) continue;
    await sleep(60); const f = path.join(outDir, `${pad(i + 1)}-${sc.id}-b${b + 1}.png`); await shot(f, !!pdfPath); files.push({ f, label: `${i + 1} ${sc.id} · beat ${b + 1}/${n}` });
  }
  process.stdout.write(`  ${pad(i + 1)} ${sc.id}: ${n} beat(s)\n`);
}
const engineErrors = JSON.parse(await evaluate('JSON.stringify(__deck.errors)'));
for (const e of engineErrors) note('deck', e);
const layout = JSON.parse(await evaluate('JSON.stringify(__deck.warnings || [])'));

if (pdfPath && files.length && !check) {
  const beatsOnly = files.filter((g) => !g.tr), page = path.join(outDir, '_pdf.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@page{size:${W}px ${H}px;margin:0}html,body{margin:0}img{display:block;width:${W}px;height:${H}px;page-break-after:always}</style>${beatsOnly.map((g) => `<img src="${pathToFileURL(g.f + '.pdf.jpg').href}">`).join('')}`);
  // Print with a second, one-shot Chrome. (Page.printToPDF over the DevTools socket never returned for a 75-page deck:
  // the reply is tens of MB in one message.)
  const printer = launch(['--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, pathToFileURL(page).href], 'ignore');
  const why = await new Promise((res) => { const to = setTimeout(() => res('no result after 180 s'), 180000); printer.on('exit', (c) => { clearTimeout(to); res(c === 0 ? '' : 'exit code ' + c); }); });
  stop(printer);
  fs.rmSync(page); for (const g of beatsOnly) fs.rmSync(g.f + '.pdf.jpg', { force: true });
  if (why || !fs.existsSync(pdfPath)) note('pdf', 'Chrome could not print the PDF' + (why ? ': ' + why : ''));
  console.log(`pdf: ${beatsOnly.length} page(s) -> ${pdfPath}`);
}
if (film && !check) {
  const tmp = path.join(outDir, '_film'); fs.mkdirSync(tmp, { recursive: true }); let made = 0;
  for (let i = 0; i < list.length; i++) {
    const sc = list[i]; if (film[0] !== 'all' && !film.includes(sc.id)) continue;
    const rows = [];
    try {
      if (i > 0) { const cells = []; for (let k = 0; k < NF; k++) { const p = (k + 0.5) / NF; await evaluate(`__deck.test.trans(${JSON.stringify(sc.id)},${p})`); await sleep(50); const f = path.join(tmp, `${i}-t-${k}.png`); await shot(f); cells.push({ f, cap: Math.round(p * 100) + '%' }); } rows.push({ label: `transition "${sc.enterWith}"`, cells }); }
      await evaluate(`__deck.test.seek(${JSON.stringify(sc.id)},0).then(()=>1)`);
      const durs = JSON.parse(await evaluate(`JSON.stringify(__deck.test.durs(${JSON.stringify(sc.id)}))`));
      for (let b = 0; b < durs.length; b++) { if (pick && !pick.includes(b)) continue; const cells = []; for (let k = 0; k < NF; k++) { const t = durs[b] * (k + 1) / NF; await evaluate(`__deck.test.seek(${JSON.stringify(sc.id)},${b},${t}).then(()=>1)`); await sleep(50); const f = path.join(tmp, `${i}-b${b}-${k}.png`); await shot(f); cells.push({ f, cap: t.toFixed(1) + 's' }); } rows.push({ label: `beat ${b + 1}/${durs.length} (${durs[b].toFixed(1)}s)`, cells }); }
    } catch (e) { note('film', `${sc.id}: ${e.message}`); continue; }
    // a scene with many beats (one long take over a canvas) gets several sheets of PER rows: one very tall sheet never finishes rendering
    const cw = 320, ch = Math.round(cw * H / W), page = path.join(tmp, 'sheet.html'), PER = 6;
    for (let n = 0; n < rows.length; n += PER) { const part = rows.slice(n, n + PER);
    fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111;color:#ddd;font:14px system-ui;padding:6px;width:${NF * (cw + 4)}px">${part.map((r) => `<div style="padding:4px 2px">${i + 1} ${sc.id} · ${r.label}</div><div style="display:flex;gap:4px">${r.cells.map((c) => `<figure style="margin:0;position:relative"><img src="${pathToFileURL(c.f).href}" width="${cw}" height="${ch}" style="display:block"><figcaption style="position:absolute;left:4px;bottom:3px;font-size:11px;background:#000a;padding:0 4px">${c.cap}</figcaption></figure>`).join('')}</div>`).join('')}</body>`);
    await send('Emulation.setDeviceMetricsOverride', { width: NF * (cw + 4) + 12, height: part.length * (ch + 30) + 12, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: pathToFileURL(page).href }); await sleep(700);
    await shot(path.join(outDir, `film-${pad(i + 1)}-${sc.id}${rows.length > PER ? '-' + pad(n / PER + 1) : ''}.png`)); made++;
    }
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: pathToFileURL(htmlPath).href + '?headless' });
    for (let k = 0, ok = false; k < 300 && !ok; k++) { await sleep(100); try { ok = await evaluate('window.ready===true&&!!window.__deck'); } catch { /* navigating */ } }
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`film strips: ${made} (film-NN-id.png, ${NF} frames per row)`);
}
if (flag('contact') && files.length && !check) {
  const per = 9; let k = 0;
  for (let i = 0; i < files.length; i += per) {
    const group = files.slice(i, i + per), rows = Math.ceil(group.length / 3);
    const page = path.join(outDir, `_contact-${++k}.html`);
    fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#111;color:#ddd;font:15px system-ui;display:grid;grid-template-columns:repeat(3,640px);gap:6px;padding:6px">${group.map((g) => `<figure style="margin:0"><img src="${pathToFileURL(g.f).href}" width="640" height="360" style="display:block"><figcaption style="padding:3px 6px">${g.label}</figcaption></figure>`).join('')}</body>`);
    await send('Emulation.setDeviceMetricsOverride', { width: 1944, height: rows * 390 + 12, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: pathToFileURL(page).href }); await sleep(700);
    await shot(path.join(outDir, `contact-${pad(k)}.png`)); fs.rmSync(page);
  }
  console.log(`contact sheets: ${k} (contact-01.png ...)`);
}
if (!check) console.log(`wrote ${files.length} image(s) to ${outDir}`);
const real = problems.filter((p) => !/GPU stall|swiftshader|Automatic fallback to software WebGL|GL Driver Message/i.test(p.text));
if (layout.length) { console.log(`\n${layout.length} layout warning(s) - fix these, they mean text is too small, clipped or off-canvas:`); for (const w of layout) console.log(`[layout] ${w}`); } else console.log('no layout warnings');
if (check && !canMeasure) console.log('motion and density not checked: this deck was built with an older engine, build it again');
if (canMeasure) {
  if (advice.length) { console.log(`\n${advice.length} motion or density warning(s) - advice, fix each one or say why it stays:`); for (const a of advice) console.log(a); } else console.log('no motion or density warnings');
  console.log(`still time: ${playTime ? Math.round(stillTime / playTime * 100) : 0}% of ${playTime.toFixed(1)}s`);
}
if (real.length) { console.log(`\n${real.length} problem(s):`); for (const p of real) console.log(`[${p.kind}] ${p.text}`); } else console.log('no errors reported');
ws.close(); cleanup();
process.exit(real.some((p) => p.kind !== 'warning') ? 1 : 0);
