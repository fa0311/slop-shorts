import { DUR, T, STAND_SORTED } from './timeline.js';
export default function (s) {
  // こもった走行音（駅に止まっている間は小さく）
  const run = t => (t < 2.4 ? 0.25 : t < T.cut1 ? 1 : t < T.stop ? 1 - 0.7 * (t - 16.3) / (T.stop - 16.3) * (t > 16.3) : t < T.cut2 ? 0.3 : 0.25);
  s.noise(0, DUR, 0.22, () => 0.03, e => run(e));
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  // 立つたびにポッ（0.07秒より詰めない）
  let last = -1, k = 0;
  for (const t of STAND_SORTED) {
    if (t - last < 0.07) continue;
    s.pop(t, t < T.wave0 ? 0.6 : 0.35); last = t; k++;
  }
  s.swish(T.cut1 - 0.1, 0.5, 0.3);
  s.ding(T.stop, 660, 0.4); s.ding(T.stop + 0.25, 880, 0.35);
  s.kick(T.cut2, 0.5);
  s.thud(T.lie1 - 0.1, 0.7);
}
