import { DUR, T, BLINK_HZ, PRESS_HZ } from './timeline.js';
import { TAU } from '../../lib/util.js';

// 歩行者信号の「ピヨピヨ」：短い上がり調子の鳴き声を 0.25 秒ごとに
function piyo(s, a, b, v = 0.07) {
  for (let t = a; t < b - 0.1; t += 0.25) {
    let ph = 0;
    s.add(t, 0.11, x => { ph += TAU * (2900 + 6000 * x) / 44100; return v * Math.sin(ph) * Math.sin(Math.PI * x / 0.11); });
  }
}

export default function (s) {
  s.pad(0, T.night, [220, 277.2, 329.6], 0.025);
  s.pad(T.night, DUR - T.night, [196, 233.1, 293.7], 0.03);
  s.swish(T.zoom0, 0.35, 1.4);
  s.pop(T.in, 0.4);
  for (const c of T.cd1) s.ding(c, 880, 0.18);
  s.ding(T.swap1, 1320, 0.2); s.swish(T.swap1 + 0.05, 0.35, 0.4);
  for (let t = T.run1; t < T.swap1End; t += 0.11) s.kick(t, 0.1);
  piyo(s, T.green1, T.blink0);
  // 点滅：反復横とびの足音とピヨピヨ
  for (let t = T.blink0; t < T.blinkEnd; t += 1 / (2 * BLINK_HZ)) s.kick(t, 0.13);
  piyo(s, T.blink0, T.blinkEnd, 0.05);
  s.noise(T.blink0 + 0.5, T.blinkEnd - T.blink0 - 0.5, 1, () => 0.25, x => 0.05 * (0.5 + 0.5 * Math.sin(TAU * 2 * x)));
  s.swish(T.blinkEnd, 0.3, 0.3);
  // 連打
  for (let t = T.press0; t < T.press1; t += 1 / PRESS_HZ) s.pop(t, 0.3);
  // 警報
  s.tone(T.alarm0, T.swap3 - T.alarm0 + 0.2, t => 700 + 300 * Math.sin(TAU * 2 * (t - T.alarm0)), t => 0.05, 4);
  for (const c of T.cd2) s.ding(c, 1100, 0.18);
  for (let t = T.alarm0; t < T.swap3; t += 0.12) s.kick(t, 0.08);
  s.ding(T.swap3, 1320, 0.2);
  piyo(s, T.green3, T.night);
  // 夜：いびきと毛布
  s.tone(T.inNight + 0.2, T.outEnd - T.inNight - 0.2, () => 70, t => 0.05 * Math.max(0, Math.sin(Math.PI * (t - T.inNight) / 1.0)) ** 2, 6);
  s.swish(T.walk1 + 0.1, 0.2, 0.5);
  s.ding(T.outEnd + 0.1, 660, 0.12);
}
