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
  // ドアと発車の合図（15.4）
  s.thud(CUT.close);
  [523, 659, 784].forEach((f, i) => s.ding(CUT.close + 0.15 * i, f));
  // モーター 16.2〜17.4（走り去る）
  const ml = CUT.gone - CUT.go;
  s.tone(CUT.go, ml, t => 110 * 4 ** clamp((t - CUT.go) / ml), t => 0.2 * (1 - clamp((t - CUT.go) / ml)));
  // 次の駅に入ってくる 17.6〜18.8：440Hz → 110Hz、音量 0→0.15→0
  const al = CUT.arrive - CUT.F;
  s.tone(CUT.F, al, t => 440 / 4 ** clamp((t - CUT.F) / al), t => 0.15 * Math.sin(Math.PI * clamp((t - CUT.F) / al)));
  // ドアが開く、降ります
  s.thud(CUT.open);
  s.pop(TL.BUB_TRAIN[1][0]);
  // 噴き出す：ドーン、ざわめき、足音（1秒に10回）
  s.boom(CUT.burst);
  const bl = CUT.burstEnd - CUT.burst;
  s.noise(CUT.burst, bl, 1, () => 0.15, x => lerp(0.35, 0.15, clamp(x / bl)));
  for (let t = CUT.burst; t < CUT.burstEnd; t += 0.1) s.kick(t, 0.12);
}
