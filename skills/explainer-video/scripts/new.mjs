// 建立新專案。用法：node new.mjs 新資料夾 [--demo]（--demo 複製完整的示範片）
import fs from 'node:fs';
import path from 'node:path';
import { SKILL, cli, die } from './lib.mjs';
const o = cli(['demo']), dir = o._[0];
if (!dir) die('用法：node new.mjs 新資料夾');
if (fs.existsSync(dir) && fs.readdirSync(dir).length) die(dir + ' 裡已經有檔案，換一個資料夾');
if (o.demo) fs.cpSync(path.join(SKILL, 'assets/example'), dir, { recursive: true });
else {
  fs.mkdirSync(path.join(dir, 'scenes'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'video.json'), JSON.stringify({
    title: '影片名稱', ratio: '16:9', music: 'ambient',
    voice: { provider: 'edge', voices: { main: 'zh-TW-HsiaoChenNeural' } },
    moment: { scene: 'S01', at: '', see: '' },
    scenes: [{ id: 'S01', say: ['第一句旁白，|用直線切字幕。'] }],
  }, null, 2) + '\n');
}
console.log('已建立 ' + path.resolve(dir) + (o.demo ? '（示範片）' : '\n欄位說明在 references/project.md，畫面寫在 scenes/<id>.js'));
