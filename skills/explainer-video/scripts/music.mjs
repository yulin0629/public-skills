// 用付費服務照提示詞作配樂，存進專案。一次一首，每跑一次都會收費。
// 用法：node music.mjs 專案 提示詞.txt --with lyria|elevenlabs [--out music.wav] [--model 模型] [--seconds 48]
//   lyria       要 GEMINI_API_KEY；長度寫在提示詞裡
//   elevenlabs  要 ELEVENLABS_API_KEY；提示詞有 [0:00 - 0:06] 這種分段就照秒數作，沒有分段才用 --seconds
import fs from 'node:fs';
import path from 'node:path';
import { BOXED, OUTSIDE, cli, die, loadProject, seconds } from './lib.mjs';
const o = cli([]), P = loadProject(o._[0]);
if (!o._[1] || !fs.existsSync(o._[1])) die('要給提示詞的文字檔');
if (BOXED) die('沙箱裡沒有網路，不能作配樂。' + OUTSIDE);
const prompt = fs.readFileSync(o._[1], 'utf8').trim();
const need = (k) => process.env[k] || die('沒有 ' + k + ' 環境變數。金鑰不要寫進專案');
const post = async (url, headers, body) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  if (!r.ok) die('HTTP ' + r.status + '：' + (await r.text()).slice(0, 400));
  return r;
};
// ElevenLabs 不照文字裡的秒數走，所以把「[開始 - 結束] 內容」的每一行轉成它的分段格式
function chunks() {
  const sec = (x) => x.split(':').reduce((a, b) => a * 60 + +b, 0), split = (s) => s.split(/[,;:.]\s+|\.$/).map((x) => x.trim()).filter(Boolean);
  const rows = [...prompt.matchAll(/^\[(\d+:\d+)\s*[-–]\s*(\d+:\d+)\]\s*(.+)$/gm)].map((m) => ({ s: sec(m[1]), e: sec(m[2]), text: m[3] }));
  if (!rows.length) return null;
  const head = split(prompt.slice(0, prompt.search(/^\[\d+:\d+/m)).trim()), no = head.filter((x) => /^no /i.test(x)).map((x) => x.slice(3));
  return rows.map((r, i) => {
    const end = rows[i + 1]?.s ?? r.e;
    if (i === 0 && r.s) die('第一段要從 0:00 開始');
    if (end - r.s < 3 || end - r.s > 120) die('ElevenLabs 每段要 3 到 120 秒，這一段是 ' + (end - r.s) + ' 秒：' + r.text);
    return { text: '[Section ' + (i + 1) + ']', duration_ms: (end - r.s) * 1000, positive_styles: ['instrumental', ...(i ? [] : head.filter((x) => !/^no /i.test(x))), ...split(r.text)].slice(0, 50), negative_styles: [...new Set(['vocals', 'lyrics', 'choir', ...no])].slice(0, 50) };
  });
}
const make = {
  lyria: async () => {
    const r = await post('https://generativelanguage.googleapis.com/v1beta/interactions', { 'x-goog-api-key': need('GEMINI_API_KEY') }, { model: o.model || 'lyria-4', input: prompt, response_format: { type: 'audio', mime_type: 'audio/wav' } });
    const d = await r.json(), data = d.output_audio?.data || (d.steps || []).flatMap((s) => (Array.isArray(s.content) ? s.content : [])).find((c) => c.type === 'audio')?.data;
    return data ? Buffer.from(data, 'base64') : die('沒有收到音樂：' + JSON.stringify(d).slice(0, 400));
  },
  elevenlabs: async () => {
    const plan = chunks();
    const r = await post('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192', { 'xi-api-key': need('ELEVENLABS_API_KEY') }, { model_id: o.model || 'music_v2_5', ...(plan ? { composition_plan: { chunks: plan } } : { prompt, force_instrumental: true, ...(o.seconds && { music_length_ms: Math.round(o.seconds * 1000) }) }) });
    return Buffer.from(await r.arrayBuffer());
  },
}[o.with] || die('--with 只能是 lyria 或 elevenlabs');
const out = path.resolve(P.dir, o.out || (o.with === 'lyria' ? 'music.wav' : 'music.mp3'));
if (!fs.existsSync(path.dirname(out))) die('沒有這個資料夾：' + path.dirname(out) + '。--out 是從專案資料夾算起的路徑'); // 先查，免得付了錢才存不進去
if (fs.existsSync(out)) die('已經有這個檔案：' + out + '。用 --out 換個名字');
fs.writeFileSync(out, await make());
console.log(out + '　' + seconds(out).toFixed(1) + ' 秒。在 video.json 寫 "music": "' + path.relative(P.dir, out).replaceAll('\\', '/') + '"');
