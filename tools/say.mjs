// 読み上げの長さを調べる（台本を書くときに使う）。
// 使い方: node tools/say.mjs [--voice zundamon] [--speed 1.15] "文1" "文2" ...
// 各文の長さ（秒）を出し、--out を付けるとその場所に wav も書く
import fs from 'node:fs';
import { speak, VOICES } from '../lib/voice.mjs';
const a = process.argv.slice(2), opt = {}, texts = [];
for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) opt[a[i].slice(2)] = a[++i]; else texts.push(a[i]); }
if (!texts.length) { console.log(`話者: ${Object.keys(VOICES).join(', ')}`); process.exit(0); }
for (const t of texts) { const { dur } = speak(t, { voice: opt.voice, speed: opt.speed ? +opt.speed : undefined, pitch: opt.pitch ? +opt.pitch : undefined }); console.log(`${dur.toFixed(2)}秒  ${t}`); }
