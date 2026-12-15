// 016 の音。映像と同じ timeline.js の時刻から作る。
import { lerp, clamp } from '../../lib/util.js';
import { DUR, T, NINES, ETA, WAIT, N_CUPS } from './timeline.js';

export default function (s) {
  // 部屋の下敷き
  s.pad(0, T.done, [196, 246.9, 293.7], 0.02);
  // 棒が進む：300→900Hz
  const up = (a, b) => s.tone(a, b - a, t => 300 * 3 ** clamp((t - a) / (b - a)), () => 0.08);
  up(T.run0, T.run1);
  s.ding(T.run1, 880);
  // 9 が1個増える
  NINES.forEach(t => { s.pop(t); s.ding(t, 1200, 0.25); });
  // 残り時間が変わる
  ETA.slice(1).forEach(([t]) => s.bonk(t));
  // 待ち時間の札
  WAIT.forEach(([t]) => s.kick(t));
  // カップが置かれる
  for (let i = 0; i < N_CUPS; i++) s.thud(T.cups0 + i * (T.cups1 - T.cups0) / N_CUPS, 0.35);
  // 昼夜
  for (let t = T.day0; t < T.day1 - 0.01; t += T.dayPeriod) s.swish(t, 0.4, 0.5);
  // ガイコツになる
  s.thud(T.skelHit);
  // 100%
  s.boom(T.done); s.jingle(T.done); s.pad(T.done, T.blue - T.done, [523.3, 659.3, 784], 0.06);
  // 再起動が必要
  s.bonk(T.blue);
  // 電源が落ちる：400→80Hz
  const off = T.zero - T.off;
  s.tone(T.off, off, t => lerp(400, 80, clamp((t - T.off) / off)), t => lerp(0.15, 0, clamp((t - T.off) / off)));
  s.kick(T.zero);
  // 一気に 99% へ。そのまま終わりで切れる
  up(T.rush, DUR);
}
