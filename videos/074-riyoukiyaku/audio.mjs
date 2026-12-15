// 074 の音。時刻はすべて timeline.js から読む。
import { DUR, S, T, KEY, CARS } from './timeline.js';

// ジー：プリンターが紙を送る音（低いブザーと、こすれる雑音）
function jee(s, t0, len, v = 0.5) {
  const env = x => Math.min(1, x / 0.05) * Math.min(1, (len - x) / 0.08);
  s.add(t0, len, x => v * 0.18 * env(x) * Math.sign(Math.sin(2 * Math.PI * 118 * x)) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 9 * x)));
  s.noise(t0, len, 1, () => 0.35, x => v * 0.35 * env(x));
}

export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  // プリンター
  jee(s, T.feed0, T.feed1 - T.feed0, 0.5);
  // 紙が進むたび（数字が変わるたび）にジー
  for (const [t] of KEY) jee(s, t - 0.05, 0.5, 0.45);
  // 場面転換
  for (const t of [S.town, S.mount, S.sea, S.peak]) s.swish(t - 0.1, 0.35, 0.35);
  // 車が通る
  for (const [t0, , dir] of CARS) s.noise(t0 + (dir > 0 ? 2.2 : 0.4), 0.9, 1, () => 0.12, x => 0.35 * Math.sin(Math.PI * x / 0.9) ** 2);
  // 山の風、海の波、雪山の風
  s.noise(S.mount, S.sea - S.mount, 1, () => 0.05, x => 0.12 * Math.min(1, x / 0.4));
  s.noise(S.sea, S.peak - S.sea, 1, x => 0.08 + 0.04 * Math.sin(x * 2.5), x => 0.22 * (0.6 + 0.4 * Math.sin(x * 2.2)));
  s.noise(S.peak, DUR - S.peak, 1, () => 0.04, x => 0.1);
  // 印を付ける
  s.pop(T.check - 0.05, 0.3);
  s.jingle(T.check, 0.5);
  // スマホが鳴る：ブルブルと、2音の呼び出し
  s.add(T.ring, 1.0, x => 0.18 * Math.sin(2 * Math.PI * 140 * x) * (Math.sin(2 * Math.PI * 6 * x) > 0 ? 1 : 0.1));
  for (let i = 0; i < 3; i++) for (const [dt, f] of [[0, 1320], [0.12, 990]]) s.add(T.ring + i * 0.34 + dt, 0.11, x => 0.14 * Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 10));
  // 新しい紙が降りてくる（これもジー）
  jee(s, T.drop0, T.drop1 - T.drop0 + 0.2, 0.55);
}
