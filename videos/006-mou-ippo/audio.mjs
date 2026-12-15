// 006 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';
const { N_T, CUT } = TL;

export default function (s) {
  // 詰める：チーン＋ゴッ（1回ごとに半音上げる）
  N_T.forEach((t, i) => { s.ding(t, 220 * 2 ** (i / 12), 0.2); s.thud(t, 0.4); });
  // ざわめき 1.8〜13.3
  const z0 = N_T[0], zl = CUT.Dquiet - z0;
  s.noise(z0, zl, 1, () => 0.1, x => lerp(0.03, 0.25, clamp(x / zl)));
  // きしむ音 5.3〜13.3：55Hz → 440Hz
  const kl = CUT.Dquiet - CUT.B;
  s.tone(CUT.B, kl, t => 55 * 8 ** clamp((t - CUT.B) / kl), t => lerp(0.03, 0.15, clamp((t - CUT.B) / kl)));
  // 場面転換
  for (const t of [CUT.B, CUT.C, CUT.D]) s.boom(t);
  // 降ります
  s.pop(TL.BUB_TRAIN[0][0]);
  // 全人類乗車
  s.jingle(CUT.Dquiet);
  s.pad(CUT.Dquiet, CUT.E - CUT.Dquiet, [196, 246.9, 293.7], 0.08);
  // ドアと発車の合図
  s.thud(CUT.close);
  [523, 659, 784].forEach((f, i) => s.ding(CUT.close + 0.15 * i, f));
  // モーター 18.4〜19.8
  const ml = CUT.gone - CUT.go;
  s.tone(CUT.go, ml, t => 110 * 4 ** clamp((t - CUT.go) / ml), t => 0.2 * (1 - clamp((t - CUT.go) / ml)));
  // 乗り遅れた
  s.sadTrombone(TL.BIG[0][0]);
}
