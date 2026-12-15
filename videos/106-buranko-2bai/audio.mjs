// 106 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { KT, CUT, sstep, lerp } = TL;

export default function (s) {
  // こぎごとに1つ：ヒュッと下がる音。回を追うごとに大きく、低く
  KT.forEach((t, i) => {
    const f0 = 720 * 2 ** (-i / 8.5), v = 0.07 + 0.2 * i / (KT.length - 1), a = t - 0.12, L = 0.42 + 0.25 * i / KT.length;
    s.tone(a, L, x => f0 * (1 - 0.45 * (x - a) / L), x => v * Math.sin(Math.PI * clamp01((x - a) / L)) ** 0.7, 3);
  });
  // 公園の空気
  s.pad(0, 6, [261.6, 329.6, 392], 0.025);
  // 風：高くなるほど強く。月より先で消え、静けさ
  s.noise(5.5, CUT.quiet - 5.5, 1, x => lerp(0.05, 0.25, sstep(0, 9, x)), x => { const t = x + 5.5; return lerp(0.04, 0.32, sstep(5.5, 17.0, t)) * (1 - sstep(18.0, CUT.quiet, t)); });
  s.boom(CUT.space, 0.5);
  // くつを飛ばす
  s.swish(CUT.kick, 0.6, 0.5);
  s.noise(CUT.kick + 0.05, CUT.moon - CUT.kick, 0.12, () => 0.05, x => Math.sin(Math.PI * x / (CUT.moon - CUT.kick)));
  // 月に刺さる
  s.thud(CUT.stick, 0.9); s.kick(CUT.stick, 0.6);
  // 公園にもどる
  s.pad(CUT.park, TL.DUR - CUT.park, [196, 246.9, 293.7], 0.035);
  s.ding(TL.STAMP_END[1], 659.3, 0.18);
}
const clamp01 = x => Math.min(1, Math.max(0, x));
