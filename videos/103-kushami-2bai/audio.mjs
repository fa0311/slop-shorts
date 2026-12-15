// 103 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { SN, CUT, END, PRE, sstep, lerp } = TL;

export default function (s) {
  // くしゃみ：段ごとに1つ。回を追うごとに大きく、低く
  SN.forEach((t, i) => {
    const k = i / (SN.length - 1);
    // は…（息を吸う）
    s.noise(t - PRE, PRE, 0.12 + 0.1 * k, x => 0.3 + 0.2 * x, x => sstep(0, PRE, x));
    // クション！（高いシャーから、低いゴーへ）
    const v = lerp(0.35, 0.95, k), lp = lerp(0.5, 0.06, k), len = lerp(0.35, 1.1, k);
    s.noise(t, len, v, () => lp, x => Math.exp(-x * lerp(9, 3, k)));
    const f0 = lerp(170, 34, k);
    s.add(t, len + 0.3, x => lerp(0.1, 0.6, k) * Math.sin(2 * Math.PI * (f0 * x + 40 * (1 - Math.exp(-6 * x)) / 6)) * Math.exp(-x * lerp(10, 2.6, k)));
  });
  // 8回目：音速をこえた
  s.boom(SN[7], 0.9);
  // 庭〜町〜宇宙の風（13回目まで。そのあと無音）
  s.noise(CUT.garden, CUT.quiet - CUT.garden, 1, x => 0.03 + 0.12 * sstep(0, 4, x), x => 0.22 * sstep(0, 0.3, x) * (1 - sstep(CUT.quiet - CUT.garden - 0.9, CUT.quiet - CUT.garden, x)));
  // 落ち：静かな和音、すする音、箱をつかむ、鼻をかむ
  s.pad(CUT.end, TL.DUR - CUT.end, [196, 246.9, 293.7], 0.016);
  for (const d of [0.1, 0.4]) s.noise(END.sniff + d, 0.16, 0.18, () => 0.35, x => Math.sin(Math.PI * x / 0.16));
  s.pop(END.grab);
  s.swish(END.grab + 0.05, 0.25, 0.25);
  s.tone(END.blow, END.blowEnd - END.blow - 0.2, t => 150 + 25 * Math.sin((t - END.blow) * 30), t => 0.09 * sstep(END.blow, END.blow + 0.08, t) * (1 - sstep(END.blowEnd - 0.5, END.blowEnd - 0.2, t)), 8);
}
