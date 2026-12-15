// 070 の音。映像と同じ timeline.js の時刻から作る。
import { DUR, CUT, T, tJoin } from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 町のざわめき
  s.noise(0, DUR, 0.08, () => 0.05, () => 1);
  // 1人並ぶたびにポッ。前から0.07秒未満なら鳴らさない（毎秒14回で連続する）
  let last = -9;
  for (let i = 1; i <= 10000; i++) {
    const t = tJoin(i); if (t > 14.8) break;
    if (t - last >= 0.07) { s.pop(t, 0.5); last = t; }
  }
  // 連続音 220→880Hz
  const c0 = 9.6, cl = 14.8 - c0;
  s.tone(c0, cl + 0.3, t => 220 * 4 ** clamp((t - c0) / cl), t => (t > 14.8 ? 0.12 * (1 - clamp((t - 14.8) / 0.3)) : lerp(0, 0.12, clamp((t - c0) / cl))));
  // 場面転換
  for (const t of [CUT.close, CUT.street, CUT.tail, CUT.aerial, CUT.front]) s.swish(t - 0.05, 0.5);
  // ヘリの回転翼
  for (let t = CUT.aerial; t < CUT.front; t += 0.09) s.kick(t, 0.1);
  // 屋台
  for (let k = 0; k < 4; k++) s.pop(T.stalls + 0.2 * k, 0.6);
  // シャッター（ガラガラ）
  const sl = T.shutter[1] - T.shutter[0];
  s.noise(T.shutter[0], sl, 1, () => 0.25, x => 0.25 * (0.6 + 0.4 * Math.sin(x * 120)));
  // 石を台に置く
  for (const tp of T.pick) s.thud(tp + 0.3, 0.5);
  // 石を買う
  s.jingle(T.buy);
  // 「？」と、1万1人
  s.bonk(T.what[0], 0.4);
  s.pop(T.last, 0.8);
}
