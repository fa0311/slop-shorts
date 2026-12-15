// 118 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
const { DAYS, EV, beepAt } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 体重計のピッ
  const beep = (t, v = 0.16) => s.add(t, 0.14, x => v * Math.sign(Math.sin(TAU * 2000 * x)) * 0.5 * (x < 0.12 ? 1 : 0) * Math.min(1, x * 400));
  DAYS.forEach((_, i) => beep(beepAt(i)));
  beep(TL.FINAL_BEEP, 0.2);
  // 段ごとの出来事の音：1つずつ、だんだん大きく低く
  const evs = [EV.bonk, EV.hop, EV.run, EV.fan, EV.clip, EV.sneeze, EV.fluff];
  evs.forEach((t, i) => {
    const f = 220 * 0.82 ** i, v = 0.3 + 0.07 * i;
    s.add(t, 0.45, x => v * Math.sin(TAU * (f * x + f * 0.6 / 12 * (1 - Math.exp(-12 * x)))) * Math.exp(-x * 7));
    s.thud(t, 0.15 + 0.05 * i);
  });
  // 扇風機の風
  s.noise(EV.fan, DAYS[5].t - EV.fan, 1, () => 0.12, x => 0.25 * Math.min(1, x / 0.3) * (1 - Math.max(0, x - 1.2) / 0.25));
  // くしゃみ
  s.noise(EV.sneeze - 0.02, 0.3, 1, () => 0.5, x => 0.45 * Math.exp(-x * 9));
  // のぼっていく風（だんだん高く）
  s.noise(EV.fluff, TL.QUIET - EV.fluff, 1, x => 0.03 + 0.2 * x / (TL.QUIET - EV.fluff), x => 0.22 * Math.min(1, x / 0.5) * (1 - Math.max(0, x - 3.2) / 0.25));
  // 落ち
  s.pad(TL.END, TL.DUR - TL.END, [196, 246.9, 293.7], 0.03);
  s.jingle(TL.GUTS);
}
