// 024 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { TAU } from '../../lib/util.js';
import { DUR, H, NMAX, CUT } from './timeline.js';

export default function (s) {
  // 下敷き
  s.pad(0, DUR, [196, 246.9, 293.7], 0.03);
  // 当たるたびに打撃音。だんだん低く、長く、重くする
  for (let n = 1; n <= NMAX; n++) {
    const f = Math.max(45, 3200 * 2 ** (-(n - 1) / 6)), len = Math.min(0.9, 0.05 + n * 0.012), dec = Math.max(4, 90 / (1 + n * 0.3));
    const v = n <= 44 || n >= 62 ? 0.32 : 0.16;
    s.add(H[n], len, x => v * Math.sin(TAU * f * x * (1 - 0.3 * x)) * Math.exp(-x * dec));
    if (n <= 16) s.noise(H[n], 0.03, 0.25, () => 0.6, x => Math.exp(-x * 150));
    if (n >= 18 && (n <= 44 || n % 3 === 0)) s.thud(H[n], Math.min(0.5, 0.15 + n * 0.006));
  }
  // 壁が割れる（16個目）
  s.boom(7.82, 0.6); s.thud(7.82, 0.5);
  // 場面転換
  s.boom(CUT.city, 0.5); s.boom(CUT.sky, 0.6); s.boom(CUT.space, 0.7);
  // 月に当たる
  s.boom(CUT.moon, 1.0); s.kick(CUT.moon, 0.6);
  // 月が転がる
  s.noise(CUT.moon, 2.6, 1, () => 0.03, x => 0.35 * Math.min(1, x * 4) * Math.exp(-x * 0.8));
}
