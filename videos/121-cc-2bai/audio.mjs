// 121 の音。映像と同じ timeline.js の時刻から作る。
import { TAU } from '../../lib/util.js';
import * as TL from './timeline.js';
const { R, CUT, STEPS, sstep, lerp } = TL;

// 着信の「ピロン」（2つの音が続く）
function piron(s, t, v = 0.18, f = 1318.5) {
  s.add(t, 0.18, x => v * Math.sin(TAU * f * x) * Math.exp(-x * 18));
  s.add(t + 0.09, 0.5, x => v * (Math.sin(TAU * f * 1.335 * x) + 0.3 * Math.sin(TAU * f * 2.67 * x)) * Math.exp(-x * 8));
}
// 段ごとの低い一打。段が進むほど大きく低く
function hit(s, t, i) {
  const f0 = lerp(150, 34, i / 8), v = lerp(0.25, 0.95, i / 8);
  s.add(t, 0.9, x => v * Math.sin(TAU * (f0 * x + f0 * 1.5 / 10 * (1 - Math.exp(-10 * x)))) * Math.exp(-x * (5 - 2.5 * i / 8)));
}

export default function (s) {
  // 打つ音と送信
  for (let k = 0; k < 7; k++) s.pop(0.2 + k * 0.1, 0.12);
  s.swish(R[0], 0.45, 0.25);
  // 返信が届くたびにピロン
  R.forEach((t, n) => { if (n > 0) piron(s, t, 0.16 + 0.002 * n); });
  // 段ごとの一打
  STEPS.forEach((n, i) => { if (n > 0) hit(s, R[n], i); });
  hit(s, CUT.cc, 8);
  // 職場のあちこちでピロン
  for (let k = 0; k < 9; k++) piron(s, R[5] + 0.06 + k * 0.045, 0.06, 1318.5 * 2 ** ((k % 3 - 1) / 12));
  // 街：窓の光の波に合わせたざわめき
  s.noise(CUT.city, CUT.server - CUT.city, 1, () => 0.05, x => 0.18 * sstep(0, 0.4, x));
  // 機械室：ファンと煙
  s.noise(CUT.server, CUT.street - CUT.server, 1, () => 0.25, x => 0.12 + 0.18 * sstep(0, 2, x));
  for (let t = CUT.server + 0.06; t < CUT.street; t += 0.25) s.swish(t, 0.12, 0.12); // うちわ
  // 町：人のざわめきが止まる
  s.noise(CUT.street, 0.6, 1, () => 0.08, x => 0.2 * (1 - sstep(0.1, 0.5, x)));
  for (let k = 0; k < 7; k++) piron(s, CUT.street + 0.1 + k * 0.05, 0.05, 1318.5 * 2 ** ((k % 4 - 1) / 12));
  // 宇宙：低い持続音
  s.pad(CUT.space, CUT.quiet - CUT.space, [55, 82.4, 110], 0.05);
  // 宇宙ステーションの中でもピロン
  piron(s, CUT.issPing, 0.2);
  // CUT.quiet〜CUT.end は無音
  // 落ち
  s.pad(CUT.end, TL.DUR - CUT.end, [196, 246.9, 293.7], 0.018);
  piron(s, CUT.bucho, 0.2);
  s.pop(CUT.open, 0.4);
}
