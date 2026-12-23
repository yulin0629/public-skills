#!/usr/bin/env node
// Build a deck folder into ONE self-contained HTML file. Zero dependencies (Node 22+, same as shot.mjs).
//   node build.mjs <deckDir> [--out <file.html>]
// deckDir layout:
//   deck.js            optional: Deck.meta({title}), Deck.theme({...}), Deck.font(...), Deck.transition(...)
//   scenes/*.js        one Deck.scene({...}) per file, played in filename order (01-cover.js, 02-...)
//   assets/*           images referenced by name (ctx.asset('photo.jpg'), L.image('photo.jpg')) - inlined as data URIs
//   fonts/fonts.json   optional: [{ "family": "Inter", "weight": "100 900", "style": "normal", "file": "Inter.woff2" }]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const deckDir = path.resolve(args.find((a) => !a.startsWith('--')) || '.');
const outArg = args.includes('--out') ? args[args.indexOf('--out') + 1] : null;
const out = path.resolve(outArg || path.join(deckDir, 'dist', 'index.html'));
const die = (m) => { console.error('build failed: ' + m); process.exit(1); };

const enginePath = path.join(here, '..', 'engine', 'dist', 'deck-engine.min.js');
if (!fs.existsSync(enginePath)) die(`engine bundle missing at ${enginePath}. Run: cd engine && npm install && npm run build`);
const scenesDir = path.join(deckDir, 'scenes');
if (!fs.existsSync(scenesDir)) die(`no scenes/ folder in ${deckDir}`);
const sceneFiles = fs.readdirSync(scenesDir).filter((f) => f.endsWith('.js')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
if (!sceneFiles.length) die('scenes/ has no .js files');

// ---- syntax check every script first, so errors name the file and line
const scripts = [];
const deckJs = path.join(deckDir, 'deck.js');
if (fs.existsSync(deckJs)) scripts.push({ rel: 'deck.js', abs: deckJs });
for (const f of sceneFiles) scripts.push({ rel: 'scenes/' + f, abs: path.join(scenesDir, f) });
let bad = 0;
for (const s of scripts) {
  const r = spawnSync(process.execPath, ['--check', s.abs], { encoding: 'utf8' });
  if (r.status !== 0) { bad++; console.error(`\nSYNTAX ERROR in ${s.rel}:\n${(r.stderr || '').split('\n').slice(0, 8).join('\n')}`); }
  s.code = fs.readFileSync(s.abs, 'utf8');
  if (s.rel.startsWith('scenes/') && !/Deck\.scene\s*\(/.test(s.code) && !/Deck\.my\.\w+\s*\(/.test(s.code) && !/Deck\.pages\b/.test(s.code)) console.warn(`warning: ${s.rel} does not call Deck.scene(...)`);
}
if (bad) die(`${bad} file(s) have syntax errors`);
const ids = new Map();
for (const s of scripts) for (const m of s.code.matchAll(/\bid\s*:\s*['"`]([^'"`]+)['"`]/g)) { if (s.rel.startsWith('scenes/') && !ids.has(m[1])) ids.set(m[1], s.rel); }

// ---- assets and fonts
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };
const dataUri = (file) => { const ext = path.extname(file).slice(1).toLowerCase(); return `data:${MIME[ext] || 'application/octet-stream'};base64,${fs.readFileSync(file).toString('base64')}`; };
const assets = {}; let assetBytes = 0;
const assetsDir = path.join(deckDir, 'assets');
if (fs.existsSync(assetsDir)) for (const f of fs.readdirSync(assetsDir)) { const p = path.join(assetsDir, f); if (fs.statSync(p).isFile() && !f.startsWith('.')) { assets[f] = dataUri(p); assetBytes += fs.statSync(p).size; } }
const fonts = [];
const fontsJson = path.join(deckDir, 'fonts', 'fonts.json');
if (fs.existsSync(fontsJson)) for (const f of JSON.parse(fs.readFileSync(fontsJson, 'utf8'))) { const p = path.join(deckDir, 'fonts', f.file); if (!fs.existsSync(p)) die(`fonts.json refers to missing file ${f.file}`); fonts.push({ family: f.family, weight: f.weight || '400', style: f.style || 'normal', url: dataUri(p) }); }
// referenced-but-missing assets
for (const s of scripts) for (const m of s.code.matchAll(/(?:asset|image)\(\s*(?:L\s*,\s*)?['"`]([^'"`]+\.(?:png|jpe?g|webp|gif|svg|avif))['"`]/gi)) if (!assets[m[1]] && !/^(https?:|data:)/.test(m[1])) console.warn(`warning: ${s.rel} uses asset "${m[1]}" which is not in assets/`);

const esc = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const title = path.basename(deckDir);
const html = `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${title.replace(/[<&]/g, '')}</title></head><body>
<canvas id="stage" tabindex="0" aria-label="Presentation"></canvas><div id="ui"></div>
<script>${esc(fs.readFileSync(enginePath, 'utf8'))}</script>
<script>window.__ASSETS=${esc(JSON.stringify(assets))};window.__FONTS=${esc(JSON.stringify(fonts))};</script>
${scripts.map((s) => `<script data-src="${s.rel}">(()=>{\n${esc(s.code)}\n})();\n//# sourceURL=${s.rel}</script>`).join('\n')}
<script>Deck.start();</script>
</body></html>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`built ${out}`);
console.log(`  scenes: ${sceneFiles.length}   assets: ${Object.keys(assets).length} (${(assetBytes / 1024).toFixed(0)} KB)   fonts: ${fonts.length}   html: ${(html.length / 1024 / 1024).toFixed(2)} MB`);
