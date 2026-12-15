// 117 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
import { sstep } from '../../lib/util.js';
const { NADE, CUT, STEPS, N_MAX } = TL;

// のびー（上がっていく音）
function nobi(s, t, v) {
  s.add(t, 0.42, x => { const k = x / 0.42, f = 260 + 520 * k * k; return v * Math.sin(2 * Math.PI * (260 * x + 520 * x * k * k / 3)) * Math.sin(Math.PI * k) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 7 * x)); });
}
// ゴロゴロ（低い音を毎秒24回ふるわせる）
function purr(s, t, len, v) {
  s.add(t, len, x => v * Math.sin(Math.PI * Math.min(1, x / len)) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 24 * x)) * (Math.sin(2 * Math.PI * 52 * x) + 0.5 * Math.sin(2 * Math.PI * 104 * x)));
}
// 段ごとの音。i が大きいほど低く大きい
function step(s, t, i) {
  const f = 520 * 2 ** (-i / 3.5), v = 0.18 + 0.05 * i;
  s.add(t, 0.8, x => v * Math.exp(-x * 5) * (Math.sin(2 * Math.PI * f * x) + 0.5 * Math.sin(2 * Math.PI * f * 1.5 * x)));
  if (i >= 3) s.boom(t, 0.3 + 0.12 * (i - 3));
}

export default function (s) {
  for (let n = 1; n <= N_MAX; n++) {
    const t = NADE[n], v = n < 21 ? 0.09 : 0.06;
    s.swish(t - 0.25, 0.12, 0.2);
    nobi(s, t, v);
    purr(s, t, Math.min(0.8, (NADE[n + 1] ?? t + 0.8) - t), 0.12);
  }
  STEPS.forEach((n, i) => step(s, NADE[n], i));
  // 場面Bの車と、場面Cの踏切・電車
  s.add(TL.EV.carStop - 0.5, 0.5, x => 0.05 * Math.sin(2 * Math.PI * (900 - 300 * x) * x) * Math.sin(Math.PI * x / 0.5));
  s.add(CUT.cross, CUT.map - CUT.cross, x => 0.05 * (Math.floor(x * 4) % 2 ? Math.sin(2 * Math.PI * 740 * x) : Math.sin(2 * Math.PI * 880 * x)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 4 * x)) * (1 - sstep(2.6, 3.0, x)));
  s.noise(TL.EV.train - 0.2, TL.EV.trainStop - TL.EV.train + 0.4, 1, () => 0.06, x => 0.25 * (1 - sstep(0.8, 1.4, x)));
  // 宇宙の下敷き（静けさの前で止める）
  s.pad(CUT.space, CUT.quiet - CUT.space, [196, 246.9, 293.7], 0.025);
  // 落ち
  s.pad(CUT.fall, CUT.ring - CUT.fall, [220, 277.2, 329.6], 0.02);
  purr(s, CUT.fall, CUT.eyeOpen - CUT.fall, 0.1);
  s.swish(CUT.tailIn + 0.2, 0.15, 0.6);
  s.pop(CUT.pashi, 0.5); s.thud(CUT.pashi + 0.02, 0.25);
  s.swish(CUT.twitch, 0.25, 0.15);
  s.ding(CUT.round, 1320, 0.15);
  s.swish(CUT.chase, 0.35, 0.4);
  // 輪が回る
  s.tone(CUT.ring, TL.DUR - CUT.ring, t => 110 + 120 * (t - CUT.ring), t => 0.07 * sstep(CUT.ring, CUT.ring + 0.3, t) * (1 - sstep(TL.DUR - 0.3, TL.DUR, t)), 4);
  purr(s, CUT.ring, TL.DUR - CUT.ring, 0.1);
}
