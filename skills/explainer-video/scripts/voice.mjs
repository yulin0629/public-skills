// 旁白：把還沒錄過的段落錄起來。每段一個檔，改一段只重錄一段。
// 用法：node voice.mjs 專案 --dry             列出要錄的段落和字數，不錄
//       node voice.mjs 專案 [--scene S01]     錄音
//       node voice.mjs 專案 --redo S01-2      這一段重錄
//       node voice.mjs 專案 --list            列出可用的中文聲音
//       node voice.mjs 專案 --accept          自己錄音：稿子改過，但現有的錄音沒問題
// video.json 的 voice.provider：
//   edge        免費，要網路和 uv 或 pip install edge-tts
//   system      免費，離線，用電腦內建語音（macOS、Windows）
//   files       免費，自己錄音；跑這支會列出還缺哪幾段
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ownVoice } from './build.mjs';
import { BOXED, MAYBE_BOXED, OUTSIDE, SKILL, cli, die, ff, loadProject, seconds } from './lib.mjs';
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

const providers = {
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
console.log('要錄 ' + todo.length + ' 段，共 ' + todo.reduce((n, l) => n + l.say.length, 0) + ' 字（全部 ' + all.length + ' 段），用 ' + V.provider + (V.provider === 'edge' && todo.length && !o.dry ? '。旁白文字會送到微軟' : ''));
for (const l of todo) {
  console.log('  ' + l.name + '　' + l.speaker + '　' + l.say);
}
if (!o.dry && todo.length) await pv.record(todo);
