import { DUR, T, DAYS, RAIN } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [261.6, 329.6, 392], 0.025);
  // 日ごと：ドアが開いてチーン、足音
  DAYS.forEach((d, i) => {
    s.ding(d.start + 0.05, 440 * 2 ** (i / 12), 0.35);
    for (let k = 0; k < 4; k++) { const at = d.walk + k * d.len / 3.3; if (at < d.walk + d.len) s.kick(at, 0.35); }
  });
  s.swish(T.d2, 0.4, 0.3);
  // 雨音
  for (const [a, b] of RAIN) s.noise(a, b - a, 1, () => 0.45, k => 0.3 * Math.min(1, k / 0.3) * Math.max(0, Math.min(1, (b - a - k) / 0.3)));
  for (const at of [T.rain2, T.rain4, T.rain5]) s.boom(at, 0.5);
  // にやり
  for (const at of [T.grin1, T.grin2, T.grin3, T.grin4]) s.bonk(at, 0.35);
  // 5日目
  s.pop(T.bulb, 0.8); s.ding(T.bulb + 0.05, 1320, 0.4);
  s.swish(T.hide, 0.4, 0.25);
  s.swish(T.open5, 0.7, 0.3); s.pop(T.open5 + 0.25, 0.7);
  s.jingle(T.doya, 0.6);
  s.thud(T.mutt, 0.6);
  s.pop(T.mini, 0.7);
  s.noise(T.minirain, T.d6 - T.minirain, 1, () => 0.5, k => 0.12 * Math.min(1, k / 0.2));
  // 6日目：暑い → 開く → 風で裏返る
  s.tone(T.d6, T.d7 - T.d6, () => 110, t => 0.03, 3);
  s.pop(T.open6, 0.6); s.pop(T.open6 + 0.08, 0.5); s.pop(T.open6 + 0.16, 0.5);
  s.noise(T.flip6 - 0.15, 0.9, 1, k => 0.08 + 0.2 * k, k => 0.35 * Math.max(0, 1 - k / 0.9));
  s.bonk(T.flip6, 0.6); s.bonk(T.flip6 + 0.07, 0.5);
  // 7日目：雪
  s.noise(T.snow, DUR - T.snow, 1, () => 0.05, k => 0.15 * Math.min(1, k / 0.5));
  s.sadTrombone(T.flat7, 0.55);
}
