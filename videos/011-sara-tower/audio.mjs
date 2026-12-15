// 011 の音。映像と同じ timeline.js の時刻から作る。
import { DUR, PLACE, T, theta } from './timeline.js';

export default function (s) {
  // 皿を置く：チーン（半音ずつ上がる）＋ポッ
  PLACE.forEach((t, i) => { s.ding(t, 220 * 2 ** (i / 12), 0.2); s.pop(t); });
  // 緊張の持続音：傾きが大きいほど高く大きく
  s.tone(0, T.end, t => 200 + 900 * Math.abs(theta(t)), t => 0.02 + 0.25 * Math.abs(theta(t)));
  // 傾く
  for (const t of [3.9, 8.1, 10.8]) s.swish(t);
  // ハエ
  for (const t of [T.fly1, T.fly2]) s.tone(t, 0.25, () => 180, () => 0.1);
  // くしゃみ
  s.noise(T.sneeze, 0.15, 0.4, () => 0.5, () => 1);
  // 地震
  s.noise(T.quake, T.quakeEnd - T.quake, 0.35, () => 0.03, () => 1);
  for (let t = T.quake; t < T.quakeEnd - 1e-6; t += 0.2) s.thud(t, 0.2);
  // 机
  s.thud(T.table); s.boom(T.table, 0.5);
  // 店が崩れる
  s.boom(T.collapse);
  for (let t = T.collapse; t < T.outside - 1e-6; t += 0.12) s.thud(t);
  // 静けさ
  s.pad(T.outside, T.end - T.outside, [196, 246.9, 293.7], 0.08);
  s.jingle(19.2);
}
