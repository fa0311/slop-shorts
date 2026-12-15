import { DUR, T, DOOR } from './timeline.js';
import { TAU } from '../../lib/util.js';

// 自動ドアの「ウィーン」
function whir(s, t, v = 0.07) {
  s.tone(t, 0.45, x => 220 + 110 * Math.min(1, (x - t) / 0.3), x => v * Math.sin(Math.PI * Math.min(1, (x - t) / 0.45)), 4);
  s.noise(t, 0.45, 0.06, () => 0.08, x => Math.sin(Math.PI * x / 0.45));
}
// 猫の「ニャー」
function meow(s, t, v = 0.12) {
  let ph = 0;
  s.add(t, 0.5, x => { const f = 700 + 300 * Math.sin(Math.PI * x / 0.5) - 200 * x; ph += TAU * f / 44100; let y = 0; for (let k = 1; k <= 5; k++) y += Math.sin(ph * k) / (k * k); return v * y * Math.sin(Math.PI * x / 0.5) ** 0.7; });
}

export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.02);
  // 前の客の足音
  for (let t = 0.1; t < T.c0Shelf; t += 0.45) s.kick(t, 0.06);
  // ドアが開く・閉じる（主人公の挑戦では鳴らさない）
  for (const [a, b] of DOOR) { whir(s, a); whir(s, b); }
  // 3回目の着地
  for (const j of T.jumps) s.kick(j + T.jumpLen, 0.2);
  // 猫
  meow(s, T.catMeow);
  // ガラスにぶつかる
  s.bonk(T.hit1, 0.45); s.bonk(T.hit2, 0.5);
  // 旗
  for (let t = T.tries[5] + 0.3; t < T.gather0; t += 0.36) s.swish(t, 0.12, 0.2);
  // 持ち上げる
  s.pop(T.gather1, 0.35);
  // ピンポーン
  s.ding(T.chime, 659, 0.35); s.ding(T.chime2, 523, 0.35);
  // なだれこみ
  s.noise(T.rush0, 1.0, 0.25, () => 0.05, x => Math.sin(Math.PI * x / 1.0));
  for (let t = T.rush0; t < T.rush0 + 1.0; t += 0.12) s.kick(t, 0.12);
  s.thud(T.dropLand, 0.45);
  // 札
  s.pop(T.stamp, 0.35);
}
