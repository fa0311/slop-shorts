import { DUR, T, RIDE } from './timeline.js';
export default function (s) {
  // 下敷き：地下〜ビル街は明るい和音、宇宙は低く広い和音
  s.pad(0, T.space, [196, 246.9, 293.7], 0.035);
  s.pad(T.space, DUR - T.space, [130.8, 196, 261.6, 329.6], 0.04);
  // エスカレーターのうなり。長くなるほど音程が上がる
  s.tone(0.3, T.gate - 0.3, t => 70 + 6 * RIDE.filter(x => x <= t).length, t => 0.035, 3);
  // 乗る
  s.kick(T.board + 0.2, 0.3); s.kick(T.boardEnd - 0.1, 0.3);
  // 1人乗るたびにポッ（だんだん高く）
  RIDE.forEach((t, i) => s.pop(t, i < 26 || i % 2 === 0 ? 0.5 : 0.3));
  RIDE.forEach((t, i) => { if (i < 17 && [0, 1, 2, 3, 4, 5, 6, 7, 12, 13, 14, 15, 16].includes(i)) s.ding(t + 0.02, 330 * 2 ** (i / 12), 0.12); });
  // 場面転換
  s.boom(T.city, 0.5); s.thud(T.city + 0.05, 0.5);
  s.swish(T.cloud, 0.5, 0.5);
  s.boom(T.space, 0.45);
  s.swish(T.moon, 0.4, 0.5);
  s.swish(T.gate, 0.35, 0.4);
  // 雲の上の風
  s.noise(T.cloud, T.space - T.cloud, 1, () => 0.08, k => 0.12 * Math.min(1, k * 2));
  // 飛行機
  s.noise(T.plane - 0.3, T.planeEnd - T.plane + 0.6, 1, () => 0.05, k => 0.35 * Math.sin(Math.PI * Math.min(1, k / (T.planeEnd - T.plane + 0.6))));
  // 降り口と改札
  s.thud(T.arrive, 0.3);
  s.ding(T.tap, 1318, 0.45); s.ding(T.tap + 0.2, 1046, 0.45);
  s.ding(T.tap + 0.6, 1318, 0.35); s.ding(T.tap + 0.8, 1046, 0.35);
  s.thud(T.close + 0.2, 0.45);
}
