// 030 の音。映像と同じ timeline.js の時刻から作る。
import { TAU, clamp, lerp } from '../../lib/util.js';
import * as TL from './timeline.js';

export default function (s) {
  // ピッ（短い正弦波）
  const beep = (t, f, v = 0.3) => s.add(t, 0.1, x => v * Math.sin(TAU * f * x) * (x < 0.09 ? 1 : 0));
  // 温泉の湯の音と下敷き（「まだ見て」の途中でぶつっと切れる）
  s.noise(0, TL.DUR, 1, () => 0.03, () => 0.12);
  s.pad(0, TL.FALL, [220, 277.2, 329.6], 0.025);
  // 5 → 1
  TL.COUNT.forEach(([t]) => beep(t, 1000));
  // 半分ずつ：ピッが半音ずつ上がる
  TL.HALF.forEach(([t], i) => beep(t, 1000 * 2 ** ((i + 1) / 12), 0.25));
  // 震え：上がる持続音
  const { from, to } = TL.SHAKE;
  s.tone(from, to - from, t => lerp(300, 900, clamp((t - from) / (to - from))), () => 0.08, 4);
  // 3 に戻る
  s.bonk(TL.GROW[0][0]);
  // 増える：チーンが半音ずつ上がる
  TL.GROW.forEach(([t], i) => { s.kick(t, 0.3); s.ding(t, 440 * 2 ** (i / 12), 0.18); });
  // つまみが外れる
  s.swish(TL.FALL, 0.4, 0.25);
  // 当たるたびにポッ
  TL.BOUNCES.forEach(t => s.pop(t, 0.5));
  // 頭に乗る
  s.pop(TL.LAND, 0.5); s.thud(TL.LAND, 0.3);
  // 0
  beep(TL.ZERO, 1000);
}
