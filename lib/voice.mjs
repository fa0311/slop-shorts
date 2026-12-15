// 読み上げの声を作る（VOICEVOX）。準備の手順と話者の一覧は docs/voice.md
// 同じ文・同じ設定の声は out/.voice にためて使い回す
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = process.env.SLOP_TTS_HOME || path.join(os.homedir(), '.cache/slop-tts');
const CACHE = path.join(ROOT, 'out/.voice');
const SR = 44100;

// 話者の名前 → VOICEVOX の番号。使うときは「VOICEVOX:ずんだもん」のように出典を書く
export const VOICES = { zundamon: 3, 'zundamon-ama': 1, 'zundamon-tsun': 7, metan: 2, tsumugi: 8, hau: 10 };

// 文章を読み上げ、{ samples: Float32Array（44100Hz・モノラル）, dur: 秒 } を返す
export function speak(text, { voice = 'zundamon', speed = 1.15, pitch = 0 } = {}) {
  if (!(voice in VOICES)) throw new Error(`知らない話者: ${voice}（使えるのは ${Object.keys(VOICES).join(', ')}）`);
  const key = crypto.createHash('sha1').update(JSON.stringify([text, voice, speed, pitch])).digest('hex').slice(0, 16);
  const raw = path.join(CACHE, `${key}.f32`);
  if (!fs.existsSync(raw)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const wav = path.join(CACHE, `${key}.wav`);
    execFileSync(path.join(HOME, 'venv/bin/python'), [path.join(ROOT, 'tools/tts.py'), wav, String(VOICES[voice]), String(speed), String(pitch), text], { stdio: ['ignore', 'ignore', 'inherit'] });
    // 前後の無音を削り、44100Hz のモノラルにそろえる
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse', '-ac', '1', '-ar', String(SR), '-f', 'f32le', raw]);
    fs.rmSync(wav);
  }
  const b = fs.readFileSync(raw), samples = new Float32Array(b.buffer, b.byteOffset, b.length / 4);
  return { samples, dur: samples.length / SR };
}
