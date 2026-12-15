// 108 の音。映像と同じ timeline.js の時刻から作る。
import { TAU, sstep, lerp } from '../../lib/util.js';
import * as TL from './timeline.js';
const { P, FREEZE, WHITE, END, DUR, levelAt } = TL;
const quiet = t => (t >= FREEZE[0] && t < FREEZE[1]) || t >= WHITE ? 0 : 1;

export default function (s) {
  // 段ごとに1つ：カチッ＋低いドン。段が進むほど大きく低く
  for (const n of TL.STEPS) {
    if (n === 11) continue;
    const k = n - 3, p = P[n], v = 0.3 + 0.1 * k, f = 150 * 0.84 ** k, len = n === 10 ? FREEZE[0] - p : 1.0;
    s.add(p, len, x => {
      const click = 0.35 * Math.sin(TAU * 2200 * x) * Math.exp(-x * 90);
      const thump = v * Math.sin(TAU * (f * x + f * 1.2 / 6 * (1 - Math.exp(-6 * x)))) * Math.exp(-x * (4 - 0.25 * k));
      return click + thump;
    });
  }
  // 風（段ごとに強く、低く）
  s.noise(0, WHITE, 1, x => Math.max(0.02, 0.09 - 0.008 * (levelAt(x) - 2)), x => quiet(x) * Math.min(0.75, 0.05 * 1.42 ** (levelAt(x) - 2)) * (0.85 + 0.15 * Math.sin(x * 9)));
  // モーター
  s.tone(0, WHITE, t => 70 * 2 ** ((levelAt(t) - 2) * 0.4), t => quiet(t) * lerp(0.025, 0.07, sstep(2, 17, t)), 4);
  // まっ赤なボタン：ドーンのあと無音
  s.pop(P[11] - 0.02, 0.4);
  s.add(WHITE, 0.3, x => 1.1 * Math.sin(TAU * (40 * x + 9 * (1 - Math.exp(-8 * x)))) * Math.exp(-x * 12)); s.noise(WHITE, 0.25, 1.3, () => 0.3, x => Math.exp(-x * 16));
  // 落ち
  s.pad(END, DUR - END, [196, 246.9, 293.7], 0.03);
}
