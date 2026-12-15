// 055 の音。映像と同じ timeline.js の時刻から作る。
import { TAU } from '../../lib/util.js';
import { DUR, T, TICKS, BEEPS } from './timeline.js';

export default function (s) {
  // カチ（短く高い音）。早回しの区間は小さく
  const click = (t, v) => s.add(t, 0.04, x => v * (Math.sin(TAU * 2600 * x) * 0.6 + Math.sin(TAU * 4100 * x) * 0.4) * Math.exp(-x * 160));
  // ピッ
  const beep = (t, f, v, len = 0.1) => s.add(t, len, x => v * Math.sin(TAU * f * x) * (x < len - 0.01 ? 1 : 0));

  // 台所の下敷き：静かな和音と換気扇の音
  s.pad(0, T.beep, [196, 246.9, 293.7], 0.03);
  s.noise(0, DUR, 1, () => 0.04, () => 0.1);
  // お湯を注ぐ
  s.noise(T.pour, T.pourEnd - T.pour, 1, () => 0.35, x => 0.35 * Math.min(1, x * 8));
  // ふた・はし
  s.pop(T.lidEnd, 0.4); s.thud(T.sticksEnd, 0.25);
  // スタート
  beep(T.start, 1400, 0.3);
  // 1秒ごとのカチ
  for (const [t, , slow] of TICKS) { if (t >= T.beep) continue; click(t, slow ? 0.55 : 0.22); }
  // 早回しに入るたびにシュッ
  [10.35, 12.85, 15.95].forEach(t => s.swish(t, 0.3, 0.3));
  // 日が沈んで昇る
  s.pad(T.sun, T.sunEnd - T.sun, [220, 261.6, 329.6], 0.04);
  // 腕立て・本・編み物
  [T.acts, T.book, T.knit].forEach(t => s.pop(t, 0.4));
  s.jingle(T.actsEnd - 0.1, 0.25);
  // 最後の止まった2秒：低い緊張音
  s.tone(T.lean, T.beep - T.lean, t => 110 + 40 * (t - T.lean), () => 0.06, 3);
  // ピピピ ピピピ
  BEEPS.forEach(t => beep(t, 2000, 0.3, 0.09));
  // ふたを開ける → 麺があふれる
  s.swish(T.open, 0.4, 0.25);
  s.boom(T.burst, 0.5);
  s.sadTrombone(T.nobita + 0.1, 0.35);
  // 持ち上げる
  s.pop(T.lift + 0.1, 0.4);
  s.tone(T.lift, T.liftEnd - T.lift, t => 300 + 300 * (t - T.lift), () => 0.05, 2);
}
