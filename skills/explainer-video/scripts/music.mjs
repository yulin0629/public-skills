// 用付費服務照提示詞作配樂，存進專案。一次一首，每跑一次都會收費。
// 用法：node music.mjs 專案 提示詞.txt --with lyria|elevenlabs [--out music.wav] [--model 模型] [--seconds 48]
//   lyria       要 GEMINI_API_KEY；長度寫在提示詞裡
//   elevenlabs  要 ELEVENLABS_API_KEY；長度用 --seconds，不寫就由提示詞決定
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
const make = {
  lyria: async () => {
    const r = await post('https://generativelanguage.googleapis.com/v1beta/interactions', { 'x-goog-api-key': need('GEMINI_API_KEY') }, { model: o.model || 'lyria-4', input: prompt, response_format: { type: 'audio', mime_type: 'audio/wav' } });
    const d = await r.json(), data = d.output_audio?.data || (d.steps || []).flatMap((s) => (Array.isArray(s.content) ? s.content : [])).find((c) => c.type === 'audio')?.data;
    return data ? Buffer.from(data, 'base64') : die('沒有收到音樂：' + JSON.stringify(d).slice(0, 400));
  },
  elevenlabs: async () => {
    const r = await post('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192', { 'xi-api-key': need('ELEVENLABS_API_KEY') }, { prompt, model_id: o.model || 'music_v2_5', force_instrumental: true, ...(o.seconds && { music_length_ms: Math.round(o.seconds * 1000) }) });
    return Buffer.from(await r.arrayBuffer());
  },
}[o.with] || die('--with 只能是 lyria 或 elevenlabs');
const out = path.resolve(P.dir, o.out || (o.with === 'lyria' ? 'music.wav' : 'music.mp3'));
if (!fs.existsSync(path.dirname(out))) die('沒有這個資料夾：' + path.dirname(out) + '。--out 是從專案資料夾算起的路徑'); // 先查，免得付了錢才存不進去
if (fs.existsSync(out)) die('已經有這個檔案：' + out + '。用 --out 換個名字');
fs.writeFileSync(out, await make());
console.log(out + '　' + seconds(out).toFixed(1) + ' 秒。在 video.json 寫 "music": "' + path.relative(P.dir, out).replaceAll('\\', '/') + '"');
