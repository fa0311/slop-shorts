// 006 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 各「もう一歩奥へ」：チーン（220Hz から半音ずつ上げる）＋ゴッ
  TL.STEP_T.forEach((t, i) => { s.ding(t, 220 * 2 ** (i / 12)); s.thud(t); });
  // ざわめき 1.8〜13.2秒。こもり 0.1、音量 0.03→0.25
  const nd = TL.NOISE.to - TL.NOISE.from;
  s.noise(TL.NOISE.from, nd, 1, () => TL.NOISE.lp, x => lerp(TL.NOISE.v0, TL.NOISE.v1, clamp(x / nd)));
  // 降ります
  s.pop(TL.POP_AT);
  // 場面転換
  for (const t of TL.FLASHES) s.boom(t);
  // 全人類乗車（このあと 15.6秒まで無音）
  s.jingle(TL.JINGLE_AT);
  // 発車の合図とドア
  TL.DEPART_DINGS.f.forEach((f, i) => s.ding(TL.DEPART_DINGS.at + i * TL.DEPART_DINGS.gap, f));
  s.thud(TL.DEPART_DINGS.at);
  // モーター 110→440Hz、音量 0.2→0
  const { from, to, f0, f1, v0, v1 } = TL.MOTOR, k = t => clamp((t - from) / (to - from));
  s.tone(from, to - from, t => lerp(f0, f1, k(t)), t => lerp(v0, v1, k(t)));
  // 乗り遅れた
  s.sadTrombone(TL.SAD_AT);
}
