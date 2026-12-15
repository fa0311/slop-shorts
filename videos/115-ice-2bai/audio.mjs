// 115 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { LICK, CUT, sstep, lerp } = TL;

// 段ごとの「ポン」。i が大きいほど低く大きい
function pong(s, t, i) {
  const f = 880 * 2 ** (-i / 9), v = 0.15 + 0.45 * i / 32;
  s.add(t, 0.6, x => v * Math.exp(-x * 7) * (Math.sin(2 * Math.PI * f * x) + 0.4 * Math.sin(4 * Math.PI * f * x) + (i >= 10 ? 0.7 * Math.sin(Math.PI * f * x) : 0)));
}

export default function (s) {
  LICK.forEach((t, i) => pong(s, t, i));
  // 塔がしなる低い音
  s.tone(LICK[5], CUT.sky - LICK[5], t => 70 + 8 * Math.sin(1.7 * t), t => 0.05 * sstep(LICK[5], LICK[6], t) * (1 - sstep(CUT.sky - 0.3, CUT.sky, t)), 4);
  // 空の風
  s.noise(CUT.sky - 0.1, CUT.station - CUT.sky + 0.1, 1, x => 0.04 + 0.1 * sstep(0, 5, x), x => lerp(0.12, 0.4, sstep(0, 5, x)) * (1 - sstep(5.1, 5.5, x)));
  s.swish(CUT.sky - 0.05, 0.5, 0.4);
  // 凍る（パキパキ）
  for (let k = 0; k < 7; k++) { const t = LICK[14] + 0.12 + k * 0.05; s.add(t, 0.05, x => 0.25 * Math.sin(2 * Math.PI * (2400 + 300 * k) * x) * Math.exp(-x * 90)); }
  // 飛行機
  s.swish(LICK[19] + 0.1, 0.6, 0.8);
  s.tone(LICK[19], 0.9, t => 160 - 50 * (t - LICK[19]), t => 0.06 * Math.sin(Math.PI * (t - LICK[19]) / 0.9), 5);
  // 宇宙
  s.swish(CUT.station - 0.1, 0.5, 0.4);
  s.pad(CUT.station, CUT.home - CUT.station, [130.8, 196, 261.6], 0.03);
  s.pop(TL.GRAB, 0.5);
  // 月へ上がっていく音
  s.tone(CUT.wide, TL.MOON_HIT - CUT.wide, t => 150 * 2 ** ((t - CUT.wide) / 1.6 * 2), t => 0.05 * sstep(CUT.wide, TL.MOON_HIT, t), 3);
  // べちゃっ
  s.thud(TL.MOON_HIT, 0.8); s.bonk(TL.MOON_HIT + 0.02, 0.55);
  // 静けさ（18.6〜20.5）のあと、ポキッ
  s.add(CUT.snap, 0.08, x => 0.55 * Math.sin(2 * Math.PI * 1500 * x) * Math.exp(-x * 70));
  s.thud(CUT.snap + 0.01, 0.35);
  // 昼の月
  s.pad(CUT.moon, CUT.end - CUT.moon, [196, 246.9, 293.7], 0.03);
}
