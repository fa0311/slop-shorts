// 104 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { PRAISE, CUT, FALLS, sstep, lerp } = TL;

// 段ごとの「ポン」。i が大きいほど低く大きい
function pong(s, t, i) {
  const f = 660 * 2 ** (-i / 5), v = 0.2 + 0.04 * i;
  s.add(t, 0.7, x => v * Math.exp(-x * 6) * (Math.sin(2 * Math.PI * f * x) + 0.4 * Math.sin(4 * Math.PI * f * x) + (i >= 6 ? 0.8 * Math.sin(2 * Math.PI * f * 0.5 * x) : 0)));
}

export default function (s) {
  PRAISE.forEach((t, i) => pong(s, t, i));
  // しっぽの羽音（ブーン）。宇宙へ出たら消える
  s.tone(PRAISE[4], CUT.space + 0.5 - PRAISE[4], t => 95 + 6 * TL.praiseCount(t), t => 0.07 * sstep(PRAISE[4], PRAISE[4] + 0.2, t) * (1 - sstep(CUT.space, CUT.space + 0.5, t)) * lerp(0.8, 1.4, sstep(6, 11.7, t)), 6);
  // 風
  s.noise(PRAISE[2], CUT.space - PRAISE[2], 1, x => 0.05 + 0.12 * sstep(0, 7, x), x => lerp(0.1, 0.45, sstep(0, 7.6, x)) * (1 - sstep(7.3, 7.6, x)));
  // 雲を抜ける、宇宙へ
  s.swish(CUT.sky - 0.05, 0.5, 0.5); s.swish(CUT.space - 0.1, 0.6, 0.6);
  // 宇宙の静かな下敷き（静けさの前で止める）
  s.pad(CUT.space, CUT.quiet - CUT.space, [196, 246.9, 293.7], 0.025);
  // 落ち
  for (const f of FALLS) {
    s.thud(f.stop, 0.4);
    s.tone(f.stop, f.on - f.stop, t => 900 - 600 * (t - f.stop) / (f.on - f.stop), () => 0.07, 2);
    pong(s, f.good, 11);
    s.tone(f.on, 0.9, t => 120 + 40 * (t - f.on), t => 0.06 * (1 - sstep(f.on + 0.5, f.on + 0.9, t)), 6);
  }
  const last = FALLS[FALLS.length - 1];
  s.tone(last.on + 0.9, CUT.end - last.on - 0.9, () => 130, t => 0.06 * (1 - sstep(CUT.end - 0.4, CUT.end, t)), 6);
}
