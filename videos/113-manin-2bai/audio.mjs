// 113 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';
const { ST, CUT } = TL;

// ドアの音：チャイム2音＋プシュー。i が大きいほど低く大きい
function door(s, t, i) {
  const f = 880 * 2 ** (-i * 1.4 / 12), v = 0.14 + 0.02 * i;
  s.ding(t, f, v); s.ding(t + 0.3, f * 0.8, v);
  s.noise(t + 0.05, 0.45, 1, () => 0.45, x => 0.12 * (1 - x / 0.45));
}

export default function (s) {
  // 各駅：ドアの音と、段ごとのドッ（だんだん大きく低く）
  ST.forEach((t, i) => {
    if (i > 0) door(s, t, i);
    if (i > 0) s.kick(t, 0.3 + 0.05 * i);
    if (i >= 4) s.thud(t + 0.02, 0.25 + 0.05 * i);
  });
  // 走る音 0〜13.0：駅が進むほど低く大きく。13.0〜13.8 は静けさ
  s.tone(0, CUT.quiet, t => 90 * 2 ** (-TL.nAt(t) / 10), t => lerp(0.03, 0.13, clamp(t / CUT.quiet)) * (1 - clamp((t - (CUT.quiet - 0.15)) / 0.15)), 3);
  // ざわめき 1.8〜13.0
  s.noise(ST[1], CUT.quiet - ST[1], 1, () => 0.08, x => lerp(0.03, 0.22, clamp(x / (CUT.quiet - ST[1]))) * (1 - clamp((x - (CUT.quiet - ST[1] - 0.15)) / 0.15)));
  // 場面転換
  s.boom(CUT.C, 0.7); s.boom(CUT.D, 1.0);
  // 吹き出し
  s.pop(TL.BUB_HERO[0][0]); s.pop(TL.BUB_HAND[0][0]);
  // 終点：玉が車止めに当たる、人の流れ、足音
  s.boom(CUT.hit, 1.1);
  s.noise(CUT.hit, CUT.flowEnd - CUT.hit + 0.6, 1, () => 0.12, x => 0.3 * (1 - clamp((x - 1.6) / 1.0)));
  for (let t = CUT.hit; t < CUT.flowEnd + 0.4; t += 0.1) s.kick(t, 0.1);
  // 9駅前
  s.sadTrombone(CUT.nine + 0.05, 0.5);
  // 戻りの電車：乗る、閉まる、走る、ほっとする
  door(s, TL.DOOR_EXTRA[0], 0); door(s, CUT.close, 0);
  s.tone(CUT.depart, CUT.stop - CUT.depart, () => 80, t => 0.06 * Math.sin(Math.PI * clamp((t - CUT.depart) / (CUT.stop - CUT.depart))), 3);
  s.pad(CUT.relax, CUT.arrive - CUT.relax, [261.6, 329.6, 392], 0.06);
  // 次の駅
  door(s, CUT.stop, 6); s.thud(CUT.open, 0.5);
  s.noise(CUT.open, TL.DUR - CUT.open, 1, () => 0.1, x => 0.2 * clamp(x / 0.4));
}
