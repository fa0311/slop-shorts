import { T, TICKS, TICKS2 } from './timeline.js';
// にゃ：520Hz から上がって下がる、倍音つき（056 から写す）
function meow(s, t, len = 0.5, v = 0.34) {
  s.add(t, len, x => {
    const k = x / len, env = Math.sin(Math.PI * k) ** 0.6;
    const ph = 2 * Math.PI * (520 * x + 260 * len / Math.PI * (1 - Math.cos(Math.PI * k)));
    let y = 0; for (let h = 1; h <= 6; h++) y += Math.sin(h * ph) * [0, 1, 0.8, 0.6, 0.35, 0.2, 0.1][h];
    return v * env * y / 2.5;
  });
}
export default function (s) {
  s.pad(0, T.countTo, [220, 277.2, 329.6], 0.025);
  TICKS.forEach((t, i) => s.ding(t, 440 * 2 ** (i / 12)));
  T.alarm.forEach(t => s.kick(t));
  s.boom(T.answer, 0.8); s.jingle(T.answer);
  s.swish(T.q2);
  s.pad(T.q2, T.answer2 - T.q2, [246.9, 311.1, 370], 0.025);
  TICKS2.forEach((t, i) => s.ding(t, 554.4 * 2 ** (i / 12)));
  T.alarm2.forEach(t => s.kick(t));
  s.boom(T.answer2, 0.8); s.jingle(T.answer2);
  meow(s, T.nya);
  [0, 0.25, 0.5].forEach(d => s.pop(T.walkFrom + d, 0.2));
}
