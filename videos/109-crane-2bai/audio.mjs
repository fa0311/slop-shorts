// 109 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { ST, HIT, CUT, sstep, lerp } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 数字が変わる：段ごとに2半音上げる
  ST.forEach((t, i) => s.ding(Math.max(t, 1.6), 330 * 2 ** (2 * i / 12), 0.16));
  // 店のざわめきとアームのモーター（落ちの前の静けさで止める）
  s.pad(0, CUT.quiet, [196, 246.9, 293.7], 0.025);
  s.tone(0, CUT.quiet, t => 70 * 2 ** (TL.stageAt(t) / 5), t => lerp(0.03, 0.07, sstep(0, CUT.end, t)) * (1 - sstep(CUT.quiet - 0.2, CUT.quiet, t)), 3);
  // 段ごとの出来事：だんだん大きく、低く
  HIT.forEach((t, i) => {
    const f = 260 / 1.45 ** i, v = 0.18 + 0.12 * i, d = 0.25 + 0.15 * i;
    s.add(t, d + 0.3, x => v * Math.sin(TAU * (f * x + f * 0.8 * (1 - Math.exp(-6 * x)) / 6)) * Math.exp(-x * 4 / d));
    if (i >= 4) s.noise(t, 0.6 + 0.2 * i, 0.2 + 0.1 * i, () => (i === 4 ? 0.5 : 0.08), x => Math.exp(-x * 4));
  });
  // 落ち
  s.thud(CUT.stuck, 0.35);
  s.pop(CUT.poke + 0.1, 0.25);
  // 警報（880 と 660 を交互に）
  s.add(CUT.alarm, TL.DUR - CUT.alarm, x => { const f = Math.floor(x / 0.3) % 2 ? 660 : 880; return 0.13 * Math.sign(Math.sin(TAU * f * x)) * Math.min(1, x * 40); });
}
