// 旁白：把還沒錄過的段落錄起來。每段一個檔，改一段只重錄一段。
// 用法：node voice.mjs 專案 --dry             列出要錄的段落和字數，不錄
//       node voice.mjs 專案 [--scene S01]     錄音
//       node voice.mjs 專案 --redo S01-2      這一段重錄
//       node voice.mjs 專案 --list            列出可用的中文聲音
//       node voice.mjs 專案 --accept          自己錄音：稿子改過，但現有的錄音沒問題
// video.json 的 voice.provider：
//   elevenlabs  付費，語氣最好，要 ELEVENLABS_API_KEY
//   edge        免費，要網路和 uv 或 pip install edge-tts
//   system      免費，離線，用電腦內建語音（macOS、Windows）
//   files       免費，自己錄音；跑這支會列出還缺哪幾段
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ownVoice } from './build.mjs';
import { BOXED, MAYBE_BOXED, OUTSIDE, SKILL, SR, cli, die, ff, loadProject, readAudio, seconds } from './lib.mjs';
const o = cli(['dry', 'list', 'accept']), P = loadProject(o._[0]), V = P.voice;
const dir = path.join(P.dir, 'voice');
fs.mkdirSync(dir, { recursive: true });

// 有 uv 就用 uv 臨時帶入 edge-tts，沒有就用已安裝的 Python
function edge(args, input) {
  if (BOXED) die('沙箱裡沒有網路，不能用線上語音。' + OUTSIDE);
  const tries = [['uv', ['run', '--quiet', '--no-project', '--with', 'edge-tts>=7.2', 'python', ...args]], ['python3', args], ['python', args]];
  for (const [bin, a] of tries) {
    if (spawnSync(bin, bin === 'uv' ? ['--version'] : ['-c', 'import edge_tts']).status !== 0) continue;
    return spawnSync(bin, a, { cwd: dir, input, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' }, stdio: ['pipe', 'pipe', 'inherit'] });
  }
  die('edge 要先裝 uv（https://docs.astral.sh/uv/），或執行 pip install edge-tts');
}
const powershell = (cmd, env = {}) => spawnSync('powershell', ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; ' + cmd], { encoding: 'utf8', env: { ...process.env, ...env } });

// ElevenLabs：同一個聲音的段落接成一篇一起錄，語氣才連貫，再照逐字時間切開
async function eleven(url, body) {
  if (BOXED) die('沙箱裡沒有網路，不能用線上語音。' + OUTSIDE);
  if (!process.env.ELEVENLABS_API_KEY) die('沒有 ELEVENLABS_API_KEY 環境變數。金鑰不要寫進專案');
  const r = await fetch('https://api.elevenlabs.io' + url, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) die('ElevenLabs 回報 HTTP ' + r.status + '：' + (await r.text()).slice(0, 400));
  return { json: await r.json(), cost: r.headers.get('character-cost') };
}

// 兩段之間最長的靜音 [開始, 結束]（秒）。服務回報的時間在換段處會晚 0.1 到 0.4 秒，照它切會切到下一段的第一個字
function pause(pcm, from, to) {
  const H = SR / 100, loud = [];
  for (let i = Math.max(0, Math.floor(from * 100)); i < to * 100; i++) {
    let s = 0;
    for (let j = 0; j < H; j++) s += (pcm[i * H + j] || 0) ** 2;
    loud.push([i / 100, Math.sqrt(s / H)]);
  }
  const floor = Math.max(0.006, Math.min(...loud.map((x) => x[1])) * 1.5); // 有底噪時跟著提高
  let best = [from, from], st = null;
  for (const [t, v] of [...loud, [to, 1]]) {
    if (v < floor) st ??= t;
    else if (st !== null) {
      if (t - st > best[1] - best[0]) best = [st, t];
      st = null;
    }
  }
  return best;
}

const providers = {
  elevenlabs: {
    voice: '',
    list: async () => (await eleven('/v2/voices?page_size=100')).json.voices.map((v) => [v.voice_id, v.name, v.labels?.language, v.labels?.accent].filter(Boolean).join('  ')).join('\n'),
    record: async (todo) => {
      const { model_id = 'eleven_v4', language_code, seed, rate, ...voice_settings } = V.settings, groups = new Map();
      for (const l of todo) {
        if (!l.voice) die('voice.voices 要填 ElevenLabs 的聲音 ID，用 --list 查');
        const speed = l.rate === undefined ? undefined : +l.rate, id = l.voice + '|' + speed;
        if (speed !== undefined && !(speed > 0)) die('elevenlabs 的 rate 是倍數，例如 0.9；"' + l.rate + '" 是別種聲音的寫法');
        const g = groups.get(id)?.at(-1);
        if (g && g.n + l.say.length < 4000) g.lines.push(l), (g.n += l.say.length + 2);
        else groups.set(id, [...(groups.get(id) || []), { voice: l.voice, speed, n: l.say.length, lines: [l] }]);
      }
      for (const g of [...groups.values()].flat()) {
        const text = g.lines.map((l) => l.say).join('\n\n');
        const { json, cost } = await eleven('/v1/text-to-speech/' + g.voice + '/with-timestamps?output_format=mp3_44100_128', { text, model_id, language_code, seed, voice_settings: { ...voice_settings, ...(g.speed && { speed: g.speed }) } });
        const A = json.alignment, S = A?.character_start_times_seconds, E = A?.character_end_times_seconds, n = [...text].length;
        const tmp = path.join(dir, 'take.tmp.mp3');
        fs.writeFileSync(tmp, Buffer.from(json.audio_base64, 'base64'));
        if (S?.length !== n) die('ElevenLabs 回傳的逐字時間和稿子對不上。整篇錄音留在 ' + tmp);
        const pcm = readAudio(tmp), total = seconds(tmp);
        let i = 0, from = 0, onset = 0;
        for (const l of g.lines) {
          const m = [...l.say].length, last = i + m >= n, gap = last ? [total, total] : pause(pcm, S[i + m - 1] - 0.1, S[i + m + 2] + 0.1), to = (gap[0] + gap[1]) / 2, base = from, at = (x) => Math.max(0, x - base);
          const start = S.slice(i, i + m).map(at);
          if (i) start[0] = Math.min(start[0], at(onset)); // 第一個字用真的出聲的時間
          ff(['-y', '-loglevel', 'error', '-ss', String(from), '-t', String(to - from), '-i', tmp, '-b:a', '128k', path.join(dir, l.key + '.mp3')]);
          fs.writeFileSync(path.join(dir, l.key + '.json'), JSON.stringify({ text: l.say, start, end: E.slice(i, i + m).map(at) }));
          console.log('錄好 ' + l.name);
          i += m + 2;
          from = to;
          onset = gap[1];
        }
        fs.rmSync(tmp);
        console.log('用掉 ' + (cost ?? '（沒有回報）') + ' 點');
      }
    },
  },
  edge: {
    voice: 'zh-TW-HsiaoChenNeural',
    list: () => edge(['-c', 'import asyncio,edge_tts\nfor v in asyncio.run(edge_tts.list_voices()):\n  if v["Locale"].startswith("zh"): print(v["ShortName"], v["Gender"])']).stdout,
    record: (todo) => {
      const jobs = todo.map((l) => ({ key: l.key, name: l.name, text: l.say, voice: l.voice, rate: l.rate }));
      const r = edge([path.join(SKILL, 'scripts/edge_tts_batch.py')], JSON.stringify(jobs));
      process.stdout.write(r.stdout);
      if (r.status !== 0) die((MAYBE_BOXED ? '如果全部都連不上：' + OUTSIDE + '。\n' : '') + '有聲音暫時不通（edge 是非官方介面）。錄好的段落都留著：在 voice.voices 換掉不通的聲音（--list 查），或過幾分鐘再跑一次，只會補缺的。全部不通就改用 provider: system 或 files');
    },
  },
  system: {
    voice: process.platform === 'darwin' ? 'Meijia' : '',
    list: () => process.platform === 'darwin'
      ? spawnSync('say', ['-v', '?'], { encoding: 'utf8' }).stdout.split('\n').filter((l) => /zh_/.test(l)).join('\n')
      : powershell('$s.GetInstalledVoices() | % { $_.VoiceInfo.Name + "  " + $_.VoiceInfo.Culture }').stdout,
    record: (todo) => {
      if (!['darwin', 'win32'].includes(process.platform)) die('system 只支援 macOS 和 Windows，改用 edge 或 files');
      const odd = todo.find((l) => l.rate && !(+l.rate > 0));
      if (odd) die('system 的 rate 是每分鐘字數，例如 200；"' + odd.rate + '" 是 edge 的寫法');
      for (const l of todo) {
        const tmp = path.join(dir, l.key + (process.platform === 'darwin' ? '.aiff' : '.tmp.wav'));
        const r = process.platform === 'darwin'
          ? spawnSync('say', ['-v', l.voice, ...(l.rate ? ['-r', String(l.rate)] : []), '-o', tmp, '--', l.say], { encoding: 'utf8' })
          : powershell('if($env:NEV_VOICE){$s.SelectVoice($env:NEV_VOICE)}; $s.SetOutputToWaveFile($env:NEV_OUT); $s.Speak($env:NEV_TEXT); $s.Dispose()', { NEV_VOICE: l.voice, NEV_OUT: tmp, NEV_TEXT: l.say });
        // say 找不到聲音或被沙箱擋住時，也會回報成功並留下空檔，所以要量長度
        if (r.status !== 0 || !fs.existsSync(tmp) || !(seconds(tmp) > 0.1)) {
          fs.rmSync(tmp, { force: true });
          die(l.name + '：系統語音沒有錄到聲音。' + (MAYBE_BOXED ? OUTSIDE : '聲音「' + (l.voice || '預設') + '」可能不在這台電腦：把 voice.voices 換成 --list 列出的名稱，或整個刪掉改用預設。' + (r.stderr || '')));
        }
        ff(['-y', '-loglevel', 'error', '-i', tmp, '-b:a', '128k', path.join(dir, l.key + '.mp3')]);
        fs.rmSync(tmp);
        console.log('錄好 ' + l.name);
      }
    },
  },
};

const pv = providers[V.provider];
if (V.provider === 'files') {
  const own = ownVoice(P, o.accept), lines = P.scenes.flatMap((s) => s.lines), miss = lines.filter((l) => !own.has(l.name)), stale = lines.filter((l) => own.get(l.name)?.stale);
  console.log('自己錄音：共 ' + lines.length + ' 段，還缺 ' + miss.length + ' 段' + (miss.length ? '。錄好放進 voice/，檔名用段落名稱：' : ''));
  for (const l of miss) console.log('  ' + l.name + '.wav　' + l.speaker + '　' + l.say);
  if (stale.length) console.log('稿子改過，錄音還是舊的，共 ' + stale.length + ' 段。重錄後用同一個檔名蓋掉；如果中間插過段落，先把舊檔改成新的段落名稱；錄音其實沒問題就加 --accept：');
  for (const l of stale) console.log('  ' + path.basename(own.get(l.name).file) + '　' + l.speaker + '　' + l.say);
  process.exit(0);
}
if (!pv) die('voice.provider 是 ' + V.provider + '，不用錄音');
if (o.list) {
  console.log(await pv.list());
  process.exit(0);
}
const all = P.scenes.flatMap((s) => s.lines.map((l) => ({ ...l, voice: l.voice || pv.voice, scene: s.id })));
if (o.redo && !all.some((l) => l.name === o.redo)) die('沒有這一段：' + o.redo);
const seen = new Set();
const todo = all.filter((l) => (!o.scene || l.scene === o.scene) && (!o.redo || l.name === o.redo))
  .filter((l) => (o.redo || !fs.existsSync(path.join(dir, l.key + '.mp3'))) && !seen.has(l.key) && seen.add(l.key));
console.log('要錄 ' + todo.length + ' 段，共 ' + todo.reduce((n, l) => n + l.say.length, 0) + ' 字（全部 ' + all.length + ' 段），用 ' + V.provider + (todo.length && !o.dry && { edge: '。旁白文字會送到微軟', elevenlabs: '。旁白文字會送到 ElevenLabs，會用掉額度' }[V.provider] || ''));
for (const l of todo) {
  console.log('  ' + l.name + '　' + l.speaker + '　' + l.say);
}
if (!o.dry && todo.length) await pv.record(todo);
