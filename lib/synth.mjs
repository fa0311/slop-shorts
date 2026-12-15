// 効果音をコードで合成する。時刻はすべて秒、音量 v は 0〜1 くらい。
// 使い方は docs/parts.md。例は videos/001-kaiten-sushi/audio.mjs
import fs from 'node:fs';
import { TAU, sstep } from './util.js';
import { speak } from './voice.mjs';
const SR = 44100;

export class Synth {
  constructor(duration) { this.N = Math.round(duration * SR); this.out = new Float32Array(this.N); this.seed = 1; }
  rnd() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 2147483648 - 1; }
  // 土台。t0 から dur 秒間、fn(経過秒, 絶対時刻) の値を足す
  add(t0, dur, fn) { const a = Math.max(0, Math.round(t0 * SR)), b = Math.min(this.N, Math.round((t0 + dur) * SR)); for (let i = a; i < b; i++) this.out[i] += fn((i - a) / SR, i / SR); }
  // 鈴のような「チーン」。f は周波数(Hz)
  ding(t, f, v = 0.2) { this.add(t, 0.6, x => v * (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * 2.01 * f * x) + 0.2 * Math.sin(TAU * 3.02 * f * x)) * Math.exp(-x * 9)); }
  // 低い「ドッ」。拍や着地に
  kick(t, v = 0.4) { this.add(t, 0.3, x => v * Math.sin(TAU * (45 * x + 110 / 30 * (1 - Math.exp(-30 * x)))) * Math.exp(-x * 11)); }
  // 雑音。lp(経過秒) は 0.02(こもる)〜0.6(シャー)、env(経過秒) は音量の形
  noise(t, dur, v, lp, env) { let y = 0; this.add(t, dur, x => { y += lp(x) * (this.rnd() - y); return v * y * env(x); }); }
  // 爆発・衝撃の「ドーン」
  boom(t, v = 1) { this.add(t, 1.4, x => v * Math.sin(TAU * (38 * x + 60 / 8 * (1 - Math.exp(-8 * x)))) * Math.exp(-x * 3.2)); this.noise(t, 0.9, v * 1.3, () => 0.25, x => Math.exp(-x * 6)); }
  // 空振りや風切りの「シュッ」
  swish(t, v = 0.5, dur = 0.2) { this.noise(t, dur, v, x => 0.05 + 0.5 * x / dur, x => Math.sin(Math.PI * x / dur) ** 2); }
  // 物が当たる「ゴッ」
  thud(t, v = 0.4) { this.noise(t, 0.22, v, () => 0.1, x => Math.exp(-x * 18)); }
  // はじかれる「ボヨン」
  bonk(t, v = 0.6) { this.add(t, 0.5, x => v * Math.sin(TAU * (160 * x + 260 / 14 * (1 - Math.exp(-14 * x)))) * Math.exp(-x * 9)); this.noise(t, 0.08, v, () => 0.6, x => Math.exp(-x * 60)); }
  // つかんだ・出てきた「ポッ」
  pop(t, v = 0.5) { this.add(t, 0.12, x => v * Math.sin(TAU * (500 * x + 2500 * x * x)) * Math.exp(-x * 25)); }
  // 成功の「ピロリン」
  jingle(t, v = 0.22) { [784, 988, 1175, 1568].forEach((f, i) => this.ding(t + i * 0.07, f, v)); }
  // 失敗の「てれれれ〜」（約1.5秒）
  sadTrombone(t, v = 0.24) {
    const notes = [233.1, 220, 207.7, 196], d = [0.27, 0.27, 0.27, 0.7];
    notes.forEach((f, i) => { let ph = 0; const dd = d[i], last = i === 3; this.add(t, dd, x => { const vib = last ? 1 + 0.012 * Math.sin(TAU * 5.5 * x) * sstep(0.1, 0.3, x) : 1; ph += TAU * f * vib * (last ? 1 - 0.03 * x / dd : 1) / SR; let s = 0; for (let k = 1; k <= 7; k++) s += Math.sin(ph * k) / k ** 1.3; return v * s * sstep(0, 0.02, x) * (1 - sstep(dd - 0.06, dd, x)); }); t += dd; });
  }
  // 音程と音量が時間で変わる持続音（モーター音、上昇音など）。freq(絶対時刻)→Hz、amp(絶対時刻)→音量
  tone(t0, dur, freq, amp, harmonics = 6) { let ph = 0; this.add(t0, dur, (x, t) => { ph += TAU * freq(t) / SR; let s = 0; for (let k = 1; k <= harmonics; k++) s += Math.sin(ph * k) / k; return amp(t) * s; }); }
  // 静かな和音の持続音。freqs は周波数の配列
  pad(t0, dur, freqs, v = 0.022) { this.add(t0, dur, x => v * sstep(0, 1, x) * (1 - sstep(dur - 0.3, dur, x)) * freqs.reduce((s, f) => s + Math.sin(TAU * f * x), 0)); }
  // 外部の音声ファイル（声など）を重ねる。samples は Float32Array（44100Hz・モノラル）
  mix(t0, samples, v = 1) { const a = Math.round(t0 * SR); for (let i = 0; i < samples.length && a + i < this.N; i++) this.out[a + i] += v * samples[i]; }
  // 読み上げの声を t 秒から重ねる。声の長さ（秒）を返す。opts は { voice, speed, pitch, v }（docs/voice.md）
  say(t, text, opts = {}) { const { samples, dur } = speak(text, opts); this.mix(t, samples, opts.v ?? 0.9); return dur; }
  save(path) {
    const { N, out } = this; let peak = 0;
    for (let i = 0; i < N; i++) { out[i] = Math.tanh(out[i] * 1.15); peak = Math.max(peak, Math.abs(out[i])); }
    const pcm = new Int16Array(N); for (let i = 0; i < N; i++) pcm[i] = out[i] / (peak || 1) * 0.92 * 32767;
    const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + N * 2, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(N * 2, 40);
    fs.writeFileSync(path, Buffer.concat([h, Buffer.from(pcm.buffer)]));
  }
}
