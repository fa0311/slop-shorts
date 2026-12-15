// 028 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';
const { T } = TL;

export default function (s) {
  s.pad(0, T.del0, [196, 246.9, 293.7], 0.02);
  // キーを打つ
  for (const t of TL.keyTimes()) s.add(t, 0.04, x => 0.12 * Math.sin(2 * Math.PI * 1800 * x) * Math.exp(-x * 120));
  // Enter
  for (const t of TL.ENTERS) s.thud(t, 0.6);
  // 顧客が消える（1秒に14回を超えないよう間引く）
  let last = -1;
  for (let i = 0; i < TL.N; i++) {
    const t = TL.delTime(i); if (!isFinite(t)) continue;
    if (t - last < 1 / 14) continue;
    s.pop(t, 0.22); last = t;
  }
  // エラー
  for (const t of TL.ERRORS) s.bonk(t, 0.5);
  // 緊張の持続音
  const L = T.stop - T.del0;
  s.tone(T.del0, L, t => 110 * 4 ** clamp((t - T.del0) / L), t => lerp(0.03, 0.11, clamp((t - T.del0) / L)));
  s.jingle(T.stop, 0.25);
  s.swish(T.zoom0, 0.4, 0.4);
  // 呼び出し音
  for (let k = 0; k < 2; k++) s.add(T.ring0 + k * 0.45, 0.35, x => 0.07 * Math.sin(2 * Math.PI * (Math.floor(x * 16) % 2 ? 1600 : 1300) * x));
  s.boom(T.backup, 0.6);
  s.swish(T.fall0 + 0.1, 0.4, 0.3); s.thud(T.fall1, 0.8);
  s.sadTrombone(T.trombone);
}
