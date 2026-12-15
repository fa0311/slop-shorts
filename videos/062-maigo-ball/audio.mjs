// 062 の音。時刻は timeline.js から読む（映像と同じ着地の時刻）
import { DUR, T, BEAT, beatsWhite, beatsRed, waveOff } from './timeline.js';
import { TAU, lerp, sstep } from '../../lib/util.js';

// 木琴：基音と、すぐ消える高い倍音
const xylo = (s, t, f, v) => s.add(t, 0.6, x => v * Math.min(1, x / 0.002) * (Math.sin(TAU * f * x) * Math.exp(-x * 12) + 0.4 * Math.sin(TAU * 3.93 * f * x) * Math.exp(-x * 40) + 0.12 * Math.sin(TAU * 9.1 * f * x) * Math.exp(-x * 90)));
const C = 523.3, NOTES = [C, C * 2 ** (4 / 12), C * 2 ** (7 / 12), C * 2 ** (4 / 12)]; // ド ミ ソ ミ

export default function (s) {
  // 白の着地：拍ごとに木琴。波の区間は行ごとに10音
  beatsWhite().forEach((b, i) => {
    const f = NOTES[i % 4];
    if (waveOff(b, 9) > 0) { for (let r = 0; r < 10; r++) xylo(s, b + waveOff(b, r), f * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][r] / 12) / 2, 0.11); }
    else xylo(s, b, f, 0.22);
    s.kick(b, 0.18);
  });
  // 赤の遅れた着地：高くて弱い音
  for (const b of beatsRed()) if (b % BEAT > 0.01) xylo(s, b, 1568, 0.12);
  // 転がる・詰める
  s.noise(T.roll, T.rollEnd - T.roll, 0.5, () => 0.05, x => Math.sin(Math.PI * x / (T.rollEnd - T.roll)) ** 2);
  s.swish(T.roll, 0.3, 0.5);
  s.pop(T.fill + 0.1, 0.3); s.pop(T.fillEnd - 0.1, 0.25);
  // 赤が寝る
  s.tone(T.sleep, T.sleepEnd - T.sleep, t => lerp(500, 220, sstep(T.sleep, T.sleepEnd, t)), t => 0.05 * (1 - sstep(T.sleepEnd - 0.1, T.sleepEnd, t)), 3);
  // ピラミッド：層の着地ごとに1音ずつ上がる
  for (let L = 0; L < 5; L++) { xylo(s, T.layer0 + BEAT * L, C * 2 ** ([0, 4, 7, 12, 16][L] / 12), 0.24); s.kick(T.layer0 + BEAT * L, 0.2); s.swish(T.layer0 + BEAT * L - 1.0, 0.15, 0.6); }
  xylo(s, 16.5, C * 2, 0.15);
  // ジャン（そのあと無音）
  for (const f of [C, C * 1.26, C * 1.5, C * 2]) xylo(s, T.pose, f, 0.2);
  s.kick(T.pose, 0.5);
  // 赤が1拍おそく跳ねる。ポン
  s.pop(T.redJump, 0.5); s.thud(T.redLand, 0.2);
  // 全員が赤を見る・赤が縮む
  s.swish(T.turn, 0.12, 1.2);
  s.tone(T.shrink, T.shrinkEnd - T.shrink + 0.1, t => lerp(600, 180, sstep(T.shrink, T.shrinkEnd, t)), t => 0.07 * (1 - sstep(T.shrinkEnd - 0.05, T.shrinkEnd + 0.1, t)), 3);
}
