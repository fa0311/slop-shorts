// 114 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { RUB, CUT, STEPS, sstep, lerp } = TL;

// 段ごとの「ポン」。i が大きいほど低く大きい
function pong(s, t, i) {
  const f = 700 * 2 ** (-i / 2.6), v = 0.18 + 0.05 * i;
  s.add(t, 0.8, x => v * Math.exp(-x * 5) * (Math.sin(2 * Math.PI * f * x) + 0.4 * Math.sin(4 * Math.PI * f * x) + (i >= 3 ? 0.8 * Math.sin(Math.PI * f * x) : 0)));
}

export default function (s) {
  // シャカ（短い雑音2発）
  RUB.forEach((t, i) => {
    const v = 0.35 + 0.012 * i;
    s.noise(t, 0.07, v, () => 0.55, x => Math.sin(Math.PI * x / 0.07));
    s.noise(t + 0.1, 0.06, v * 0.8, () => 0.5, x => Math.sin(Math.PI * x / 0.06));
  });
  // 表の段
  STEPS.forEach((n, i) => pong(s, RUB[n - 1] + 0.02, i));
  // 鼻歌（ふんふん）
  const MEL = [392, 440, 494, 440, 392, 330, 392, 440, 494, 523, 494, 440, 392];
  MEL.forEach((f, i) => { const t0 = 0.3 + i * 0.33; if (t0 > 4.6) return; s.add(t0, 0.3, x => 0.07 * Math.sin(Math.PI * x / 0.3) * (Math.sin(2 * Math.PI * f * x) + 0.3 * Math.sin(4 * Math.PI * f * x))); });
  // しゅわしゅわ（泡）。静けさの前で止める
  s.noise(4.6, CUT.quiet - 4.6, 1, x => 0.35 + 0.1 * Math.sin(x * 9), x => lerp(0.05, 0.35, sstep(0, 12, x)) * (1 - sstep(CUT.quiet - 4.6 - 0.25, CUT.quiet - 4.6, x)));
  // 場面転換
  for (const t of [CUT.house, CUT.town, CUT.sky, CUT.space]) s.swish(t - 0.08, 0.5, 0.5);
  s.boom(RUB[25] + 0.02, 0.6);
  // 落ち
  s.pad(CUT.grope, CUT.towel - CUT.grope, [196, 246.9, 293.7], 0.03);
  s.thud(CUT.touch, 0.3);
  s.add(CUT.twist, 0.2, x => 0.12 * Math.sin(2 * Math.PI * (900 + 2400 * x) * x) * Math.sin(Math.PI * x / 0.2));
  s.noise(CUT.twist + 0.1, CUT.shine - CUT.twist - 0.1, 1, () => 0.45, x => 0.3 * sstep(0, 0.2, x) * (1 - sstep(CUT.shine - CUT.twist - 0.6, CUT.shine - CUT.twist - 0.1, x)));
  s.jingle(CUT.shine, 0.35);
  s.pad(CUT.shine, CUT.end - CUT.shine, [261.6, 329.6, 392], 0.035);
  s.pop(CUT.open);
}
