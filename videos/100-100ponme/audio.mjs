// 100 の音。数字が進むたびに拍を1つ、10ごとに和音。音の高さは10ずつ区切って上がっていく。
import { DUR, STEPS, T100, LAST_DROP, LAND0, LAND1 } from './timeline.js';

const TAU = Math.PI * 2;
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const semi = i => 12 * Math.floor(i / 7) + MAJOR[i % 7];
// n の音：10ごとの区切りの中で長音階を上がり、区切りが進むたびに全体が1音上がる
const freq = n => { const d = Math.floor((n - 1) / 10), i = (n - 1) % 10; return 261.63 * 2 ** ((2 * d + semi(i)) / 12); };
// 明るい「ピコッ」：矩形っぽい短い音
const blip = (s, t, f, v, len = 0.14) => s.add(t, len, x => v * Math.tanh(3 * Math.sin(TAU * f * x)) * Math.exp(-x * 30) * Math.min(1, x / 0.002));
const chord = (s, t, f, v) => [1, 1.26, 1.5, 2].forEach((k, i) => s.ding(t + i * 0.008, f * k, v * (i ? 0.7 : 1)));

export default function (s) {
  // 下敷き：低い持続音（無音を作らない）
  s.pad(0, DUR, [65.41, 98.0], 0.05);
  s.swish(0.05, 0.3, 0.25);
  STEPS.forEach((t, k) => {
    const n = k + 1; if (n === 100) return;
    const f = freq(n), slow = n <= 10, mid = n <= 50;
    s.kick(t, slow ? 0.5 : mid ? 0.32 : 0.22);
    blip(s, t, f, slow ? 0.16 : mid ? 0.12 : 0.09);
    s.ding(t, f * 2, slow ? 0.12 : 0.07);
    if (slow && n > 1) s.swish(t - 0.02, 0.35, 0.18);   // 前の物が押し出される
    if (n === 51) s.swish(t - 0.02, 0.4, 0.15);
    if (n % 10 === 0) { chord(s, t, freq(n + 1) / 2, 0.22); s.boom(t, 0.25); }
    if (n >= 60 && n % 10 === 0) s.noise(t, 0.5, 0.5, () => 0.6, x => Math.exp(-x * 7)); // 行がそろうシャン
  });
  // 99 で止まる：上がっていく音でためる
  const t99 = STEPS[98];
  s.tone(t99 + 0.05, T100 - t99 - 0.05, t => 300 * 2 ** ((t - t99) * 2.2), t => 0.05 * ((t - t99) / (T100 - t99)), 4);
  s.noise(t99, T100 - t99, 0.5, x => 0.05 + 0.5 * x / (T100 - t99), x => x / (T100 - t99));
  s.swish(T100 - LAST_DROP, 0.5, LAST_DROP);
  // 100：はじける。大きい和音
  s.boom(T100, 1.0); s.kick(T100, 0.8);
  chord(s, T100, 261.63, 0.35); chord(s, T100 + 0.15, 523.25, 0.25);
  s.pad(T100, DUR - T100, [261.63, 329.63, 392.0, 523.25], 0.035);
  s.jingle(T100 + 0.35, 0.2);
  // 粒が積もる：細かいポッ
  for (let t = LAND0, i = 0; t < LAND1; t += 0.045, i++) s.pop(t, 0.12 + 0.05 * (i % 3));
}
