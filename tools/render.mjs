// 動画を書き出す。
//   node tools/render.mjs <id>            本番（1080x1920・全コマ）→ out/<id>/final.mp4
//   node tools/render.mjs <id> --draft    下書き（540x960・半分のコマ数）→ out/<id>/draft.mp4
//   node tools/render.mjs <id> --stills 0.5,3.5,12.4   指定秒の静止画 → out/<id>/stills.png
// 下書きと本番は、終わると out/<id>/sheet.png（0.5、1.5、2.5…秒のコマの一覧）と report.json（自動検査の結果）を出す。
import puppeteer from 'puppeteer-core';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Synth } from '../lib/synth.mjs';
import { check } from './check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), id = args.find(a => !a.startsWith('--'));
const draft = args.includes('--draft'), stillsAt = args.includes('--stills') ? args[args.indexOf('--stills') + 1] : null;
if (!id || !fs.existsSync(`${ROOT}/videos/${id}/video.js`)) { console.error('使い方: node tools/render.mjs <id> [--draft | --stills 秒,秒,...]'); process.exit(2); }
const OUT = `${ROOT}/out/${id}`; fs.mkdirSync(OUT, { recursive: true });

// 同時に書き出す本数を制限する（既定6。SLOP_JOBS で変更）
const SLOTS = `${ROOT}/out/.slots`, MAX = +(process.env.SLOP_JOBS || 6); fs.mkdirSync(SLOTS, { recursive: true });
let slot = null;
for (const f of fs.readdirSync(SLOTS)) { try { process.kill(+fs.readFileSync(`${SLOTS}/${f}/pid`, 'utf8'), 0); } catch { fs.rmSync(`${SLOTS}/${f}`, { recursive: true, force: true }); } }
while (!slot) { for (let i = 0; i < MAX && !slot; i++) { try { fs.mkdirSync(`${SLOTS}/${i}`); fs.writeFileSync(`${SLOTS}/${i}/pid`, String(process.pid)); slot = `${SLOTS}/${i}`; } catch { } } if (!slot) await new Promise(r => setTimeout(r, 2000)); }
const release = () => { if (slot) fs.rmSync(slot, { recursive: true, force: true }); slot = null; };
process.on('exit', release); process.on('SIGINT', () => process.exit(130)); process.on('SIGTERM', () => process.exit(143));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--allow-file-access-from-files', '--no-sandbox', '--hide-scrollbars'] });
const page = await browser.newPage(); await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: draft ? 0.5 : 1 });
const errors = [];
await page.evaluateOnNewDocument(list => { window.__private = list; }, fs.existsSync(`${ROOT}/private`) ? fs.readdirSync(`${ROOT}/private`) : []);
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`file://${ROOT}/lib/page.html?v=${id}${draft ? '&draft' : ''}`);
try { await page.waitForFunction('window.ready', { timeout: 30000 }); } catch { console.error('動画を読み込めませんでした:\n' + errors.join('\n')); await browser.close(); process.exit(1); }
const meta = await page.evaluate('window.meta'), cdp = await page.createCDPSession();
const shot = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64');

if (stillsAt) {
  fs.rmSync(`${OUT}/stills`, { recursive: true, force: true }); fs.mkdirSync(`${OUT}/stills`);
  const list = stillsAt.split(',').map(Number);
  for (const s of list) { await page.evaluate(f => window.renderFrame(f), Math.round(s * meta.fps)); fs.writeFileSync(`${OUT}/stills/${s.toFixed(2).padStart(5, '0')}.png`, await shot()); }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-pattern_type', 'glob', '-i', `${OUT}/stills/*.png`, '-vf', `scale=360:-1,tile=${Math.min(list.length, 6)}x${Math.ceil(list.length / 6)}`, `${OUT}/stills.png`]);
  console.log(`静止画: ${OUT}/stills.png`); if (errors.length) console.log('ページのエラー:\n' + errors.join('\n'));
  await browser.close(); process.exit(0);
}

// 音
let audio = null;
if (fs.existsSync(`${ROOT}/videos/${id}/audio.mjs`)) { const s = new Synth(meta.duration); await (await import(pathToFileURL(`${ROOT}/videos/${id}/audio.mjs`))).default(s); audio = `${OUT}/audio.wav`; s.save(audio); }

const step = draft ? 2 : 1, N = Math.round(meta.duration * meta.fps), file = `${OUT}/${draft ? 'draft' : 'final'}.mp4`, t0 = Date.now();
const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(meta.fps / step), '-i', '-', ...(audio ? ['-i', audio] : []),
  '-c:v', 'libx264', '-preset', draft ? 'veryfast' : 'slow', '-crf', draft ? '26' : '21', '-pix_fmt', 'yuv420p', ...(audio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-movflags', '+faststart', file], { stdio: ['pipe', 'inherit', 'inherit'] });
for (let f = 0; f < N; f += step) {
  await page.evaluate(f => window.renderFrame(f), f);
  if (!ff.stdin.write(await shot())) await new Promise(r => ff.stdin.once('drain', r));
}
ff.stdin.end(); await new Promise(r => ff.on('close', r));
const ui = await page.evaluate(f => window.report(), 0); await browser.close(); release();
// 一覧は 0.5、1.5、2.5…秒のコマを並べる（整数の秒は字幕が跳ねる瞬間に当たりやすいので避ける）
const cols = Math.ceil(Math.floor(meta.duration) / 2);
const fo = meta.fps / step;
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, '-vf', `select='not(mod(n-${Math.round(fo / 2)}\\,${fo}))',scale=216:-1,tile=${cols}x2:color=0x404040`, '-fps_mode', 'vfr', '-frames:v', '1', `${OUT}/sheet.png`]);
const result = check(file, { meta, ui, errors, draft });
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(result, null, 2));
console.log(`${draft ? '下書き' : '本番'}: ${file}（${((Date.now() - t0) / 1000).toFixed(0)}秒）`);
console.log(`一覧: ${OUT}/sheet.png`);
console.log(result.problems.length ? '検査: 問題あり\n' + result.problems.map(p => '  - ' + p).join('\n') : '検査: 問題なし');
if (result.warnings.length) console.log('注意:\n' + result.warnings.map(p => '  - ' + p).join('\n'));
process.exit(result.problems.length ? 1 : 0);
