// 005 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { lerp, clamp } from '../../lib/util.js';
import { DUR, HAI, T, LAST_HAI, PUNCH } from './timeline.js';

export default function (s) {
  // 各「はい」：チーン（1回ごとに半音上げる、220Hz から）＋ポッ
  HAI.forEach((t, i) => { s.ding(t, 220 * 2 ** (i / 12)); s.pop(t); });
  // レンジのうなり：80Hz → 640Hz、音量 0.03 → 0.2（1.8〜12.9秒）
  const a = HAI[0], len = T.star - a, k = t => clamp((t - a) / len);
  s.tone(a, len, t => 80 * 8 ** k(t), t => lerp(0.03, 0.2, k(t)));
  // 燃える音：音量 0.05 → 0.3（6.1〜12.9秒）
  const nl = T.star - T.melt;
  s.noise(T.melt, nl, 1, () => 0.2, x => lerp(0.05, 0.3, clamp(x / nl)));
  // 場面転換
  s.boom(T.city); s.boom(T.earth);
  // 星になる。そのあと 14.9秒まで無音
  s.boom(T.star);
  // 落ち
  s.pad(T.end, DUR - T.end, [196, 246.9, 293.7]);
  s.ding(LAST_HAI, 220);
  s.sadTrombone(PUNCH);
}
