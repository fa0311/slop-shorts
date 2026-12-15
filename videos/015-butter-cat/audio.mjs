// 015 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { lerp, clamp } from '../../lib/util.js';
import { DUR, T, rate } from './timeline.js';

export default function (s) {
  // 手を離す
  for (const t of [T.drop1, T.drop2, T.drop3]) s.swish(t, 0.5, 0.35);
  s.kick(T.land1);
  // トーストがべちゃ
  s.thud(T.land2); s.noise(T.land2, 0.25, 0.4, () => 0.3, x => 1 - x / 0.25);
  // 空中で止まる
  s.bonk(T.hover);
  // 札
  for (const t of [T.stamp1, T.stamp2, T.stamp3, T.stamp4]) s.ding(t, 880, 0.25);
  // 回転のうなり：周波数 70 + 40×回転数、音量 0.03→0.16
  const a = T.spin0, len = T.end - a;
  s.tone(a, len, t => 70 + 40 * rate(t), t => lerp(0.03, 0.16, clamp((t - a) / (T.plant - a))));
  // 発電機がつながる・電球がつく
  s.pop(T.attach); s.jingle(T.bulb);
  // 発電所へ
  s.boom(T.plant);
  // 街の灯り：半音ずつ上げて6回
  for (let i = 0; i < 6; i++) s.ding(T.cityOn0 + (T.cityOn1 - T.cityOn0) * i / 5, 440 * 2 ** (i / 12), 0.22);
  // 主役が止まる・かじる
  s.pop(T.stop);
  for (const b of T.bites) s.pop(b, 0.35);
  // うなりが下がる 400→40Hz
  const dl = T.cityOff1 - T.stop;
  s.tone(T.stop, dl, t => 400 * 0.1 ** clamp((t - T.stop) / dl), t => 0.14 * (1 - clamp((t - T.stop) / dl)));
  s.sadTrombone(T.cityOff0, 0.28);
  s.pad(T.end, DUR - T.end, [196, 246.9, 293.7], 0.03);
}
