// 檢查環境。用法：node doctor.mjs [--get-font]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { BOXED, FONT, cli, findChrome } from './lib.mjs';
const o = cli(['get-font']);
const URL_FONT = 'https://raw.githubusercontent.com/google/fonts/main/ofl/notosanstc/NotoSansTC%5Bwght%5D.ttf';
if (o['get-font']) {
  const r = await fetch(URL_FONT);
  if (!r.ok) {
    console.error('字型下載失敗：HTTP ' + r.status);
    process.exit(1);
  }
  fs.mkdirSync(path.dirname(FONT), { recursive: true });
  fs.writeFileSync(FONT, Buffer.from(await r.arrayBuffer()));
}
let bad = 0;
const row = (ok, name, info, must = true) => {
  if (!ok && must) bad++;
  console.log((ok ? '可以　' : must ? '缺少　' : '選用　') + name + '　' + info);
};
const major = +process.versions.node.split('.')[0];
row(major >= 22, 'Node 22 以上', process.version);
const f = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' }), v = String(f.stdout || '').split('\n')[0].slice(0, 60);
row(f.status === 0, 'ffmpeg', v || '沒安裝。macOS：brew install ffmpeg；Windows：winget install ffmpeg；Linux：apt install ffmpeg');
if (f.status === 0) row(/libx264/.test(spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout), 'ffmpeg 的 libx264', '編碼 MP4 用');
row(spawnSync('ffprobe', ['-version']).status === 0, 'ffprobe', '跟 ffmpeg 一起安裝');
const c = findChrome();
row(!!c, 'Chrome', c || '沒找到。安裝 Google Chrome，或設定 CHROME_BIN');
const py = (b, a) => spawnSync(b, a).status === 0;
const edge = py('uv', ['--version']) || py('python3', ['-c', 'import edge_tts']) || py('python', ['-c', 'import edge_tts']);
row(edge, 'edge 免費線上語音', edge ? '可以用（沒有連線測試）' : '要用才裝：uv（https://docs.astral.sh/uv/）或 pip install edge-tts', false);
for (const [k, use] of [['ELEVENLABS_API_KEY', '付費旁白和配樂（ElevenLabs）'], ['GEMINI_API_KEY', '付費配樂（Google Lyria）']]) row(!!process.env[k], use, process.env[k] ? '有 ' + k : '有金鑰就設環境變數 ' + k, false);
row(fs.existsSync(FONT), 'Noto Sans TC 字型', fs.existsSync(FONT) ? FONT : '沒有也能跑，會改用系統中文字型。要一致的粗體字：執行這支 doctor.mjs，後面加 --get-font（下載 12 MB，SIL OFL 授權）', false);
if (BOXED) row(false, 'Codex 沙箱', '目前在沙箱裡。voice.mjs、music.mjs、shots.mjs、render.mjs 要請使用者允許在沙箱外執行', false);
process.exit(bad ? 1 : 0);
