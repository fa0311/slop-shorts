// 004 の音。時刻は timeline.js から読む。
import { DUR, CUT, DBL_T, NOISE_RISE, BIRDS, TROMBONE, TUNA } from './timeline.js';

export default function (s) {
  // 倍増：ポッ＋チーン（330Hz から半音ずつ。2オクターブ上がったら1オクターブ下げて続ける）＋ドッ
  DBL_T.forEach((t, n) => {
    const k = n < 24 ? n : n - 12;
    s.pop(t, 0.35); s.ding(t, 330 * 2 ** (k / 12));
    s.kick(t, 0.2 + 0.01 * n);
  });
  // 場面転換
  s.boom(CUT.city, 0.6); s.boom(CUT.earth, 0.6);
  // 傘がいっせいに開くざわめき：倍率 0.05→0.3（6.0→15.2秒）、以後 0.3
  const rise = NOISE_RISE - CUT.city;
  s.noise(CUT.city, CUT.sky - CUT.city, 1, () => 0.3, x => 0.05 + 0.25 * Math.min(1, x / rise));
  // 地球が埋まっていく緊張
  const td = CUT.giant - CUT.earth;
  s.tone(CUT.earth, td, t => 55 * 2 ** ((t - CUT.earth) / td * 2), t => 0.04 + 0.08 * (t - CUT.earth) / td);
  // 巨人が見える
  s.boom(CUT.giant, 1.0);
  // 晴れた空
  s.pad(CUT.sky, DUR - CUT.sky, [261.6, 329.6, 392], 0.03);
  for (const t of BIRDS) s.ding(t, 1568, 0.06);
  // 落ち
  s.sadTrombone(TROMBONE);
  s.swish(TUNA.from, undefined, TUNA.land - TUNA.from);
  s.bonk(TUNA.land); s.jingle(TUNA.land);
}
