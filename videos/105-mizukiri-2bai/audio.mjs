// 105 の音。映像と同じ timeline.js の時刻から作る。
import { B, CUT, E, THROW, DUR } from './timeline.js';
import { TAU, sstep } from '../../lib/util.js';

export default function (s) {
  // はねるたびに「ぴちゃ」1つ。回を追うごとに低く、大きく
  const plop = (t, f, v) => {
    s.add(t, 0.5, x => v * Math.sin(TAU * (f * x * (1 + 1.2 * Math.exp(-x * 30)))) * Math.exp(-x * (14 - 0.3 * Math.log2(880 / f) * 3)));
    s.noise(t, 0.25, v * 0.8, () => 0.35, x => Math.exp(-x * 22));
  };
  for (let n = 1; n <= 26; n++) plop(B[n], 1000 * 2 ** (-(n - 1) / 9), 0.2 + 0.55 * (n - 1) / 25);
  // 投げる
  s.swish(THROW - 0.05, 0.4, 0.18);
  // 背景：川の水音、海の波、宇宙のうなり（落ちの前の 0.8秒は無音）
  s.noise(0, CUT.mouth, 1, () => 0.05, x => 0.12 * sstep(0, 0.4, x));
  s.noise(CUT.mouth, CUT.space - CUT.mouth, 1, x => 0.03 + 0.02 * Math.sin(x * 2), x => 0.16 + 0.06 * Math.sin(x * 1.7));
  s.add(CUT.space, CUT.end - CUT.space - 0.2, x => 0.06 * (Math.sin(TAU * 55 * x) + 0.5 * Math.sin(TAU * 82.5 * x)) * sstep(0, 0.3, x) * (1 - sstep(1.6, 2.0, x)));
  // 落ち：戻ってきて、ぽちゃん
  s.swish(E.come, 0.55, E.sink - E.come);
  plop(E.sink, 260, 0.9);
  s.noise(E.sink, DUR - E.sink, 1, () => 0.05, x => 0.1 * sstep(0, 0.6, x));
  // 友だちが投げる
  s.swish(E.throwT - 0.05, 0.4, 0.18);
  plop(E.throwT + 0.35, 1000, 0.2); plop(E.throwT + 0.75, 920, 0.18);
}
