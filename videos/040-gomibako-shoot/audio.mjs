import { DUR, TS, REL, E, T } from './timeline.js';
import { TAU } from '../../lib/util.js';

// 金属のゴミ箱の「カン」
function kan(s, t, v = 0.22) {
  s.add(t, 0.7, x => v * Math.exp(-x * 7) * (Math.sin(TAU * 1320 * x) + 0.6 * Math.sin(TAU * 2310 * x) * Math.exp(-x * 4) + 0.35 * Math.sin(TAU * 3570 * x) * Math.exp(-x * 8)));
}
// カラスの「カァ」
function caw(s, t, v = 0.16) {
  let ph = 0;
  s.add(t, 0.38, x => { ph += TAU * (620 - 260 * x) / 44100; let y = 0; for (let k = 1; k <= 8; k++) y += Math.sin(ph * k) / k; return v * y * Math.sin(Math.PI * x / 0.38) ** 0.6; });
}

export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  for (const ts of TS) s.swish(ts + REL, 0.45, 0.22);
  // 1投目：縁に当たってはね返る
  s.thud(E[0], 0.3); kan(s, E[0]);
  // 2投目：縁の上を回って落ちる
  s.tone(E[1], 0.9, t => 900 + 200 * Math.sin(TAU * 12 * (t - E[1])), t => 0.025 * Math.sin(Math.PI * (t - E[1]) / 0.9), 3);
  kan(s, E[1] + 0.9);
  // 3投目：足が生えてよける
  s.pop(E[2] - 0.3, 0.4); s.kick(E[2] - 0.15, 0.25); s.kick(E[2] + 0.05, 0.25); s.thud(E[2] + 0.15, 0.3); kan(s, E[2] + 0.15);
  // 4投目：カラス
  caw(s, E[3] - 0.7); s.pop(E[3] - 0.12, 0.35); kan(s, E[3] + 0.1);
  // 5投目：中から紙が飛び出してぶつかる
  s.pop(E[4] - 0.4, 0.35); s.bonk(E[4] - 0.1, 0.45); kan(s, E[4] - 0.05);
  // 6投目：ふたが閉まり、紙がコツン
  s.pop(E[5] - 0.45, 0.3); s.thud(E[5] - 0.1, 0.35); s.ding(E[5], 1800, 0.08); kan(s, E[5] + 0.05);
  // 手で入れに行く
  s.kick(T.walk0 + 0.2, 0.12); s.kick(T.walk0 + 0.6, 0.12); s.kick(T.walk0 + 1.0, 0.12);
  s.pop(T.pick, 0.4);
  s.tone(T.drop, T.stick - T.drop, t => 300 + 500 * (t - T.drop), t => 0.04 * Math.sin(Math.PI * Math.min(1, (t - T.drop) / (T.stick - T.drop))), 4);
  s.pop(T.stick, 0.5);
  s.bonk(T.hop, 0.5);
}
