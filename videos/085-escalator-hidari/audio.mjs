import { DUR, T, POP_A, JOIN_B, POP_C, POP_D, ARRIVE } from './timeline.js';
export default function (s) {
  // 下敷きと駅のざわめき
  s.pad(0, DUR, [196, 246.9, 293.7], 0.03);
  s.noise(0, DUR, 1, () => 0.05, () => 0.05);
  // エスカレーターのうなり
  s.tone(0, T.platform, () => 70, () => 0.03, 3);
  s.tone(T.back, DUR - T.back, () => 70, () => 0.03, 3);
  // 人が並ぶたびにポッ
  POP_A.forEach(t => s.pop(t, 0.55));
  JOIN_B.forEach(t => s.pop(t, 0.35));
  POP_C.forEach(t => s.pop(t, 0.3));
  POP_D.forEach(t => s.pop(t, 0.3));
  // 場面転換
  for (const t of [T.platform, T.stairs, T.town, T.back]) s.swish(t, 0.4, 0.35);
  // 合流
  s.thud(T.merge, 0.6); s.boom(T.merge + 0.02, 0.4);
  // 子ども
  s.swish(T.dash, 0.35, 0.8);
  s.pop(T.hop, 0.6); s.swish(T.hop, 0.3, 0.3);
  s.tone(T.hop, ARRIVE - T.hop, t => 440 + 120 * (t - T.hop) / (ARRIVE - T.hop), t => 0.025, 2);
  // 貼り紙
  s.ding(T.poster, 880, 0.4); s.ding(T.poster + 0.15, 1318, 0.3);
}
