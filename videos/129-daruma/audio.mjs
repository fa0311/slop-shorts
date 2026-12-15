// 109 の音。時刻はすべて timeline.js から読む。
import { DUR, T, chant, KORO, KORO_DT } from './timeline.js';
const TAU = Math.PI * 2;
// 木のピンが倒れるカコーン
const pin = (s, t, f, v) => s.add(t, 0.25, x => v * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 2.7 * x)) * Math.exp(-x * 22));
const strike = (s, t, v = 1) => {
  s.thud(t, 0.5 * v);
  [0, 0.03, 0.05, 0.09, 0.12, 0.16, 0.21, 0.27, 0.34].forEach((d, i) => pin(s, t + d, 700 + ((i * 337) % 600), 0.22 * v));
  s.noise(t, 0.5, 1, () => 0.4, x => 0.15 * v * Math.exp(-x * 8));
};
// ゴロゴロ
const rumble = (s, a, len, v) => s.noise(a, len, 1, () => 0.03, x => v * Math.min(1, x / 0.3) * (0.7 + 0.3 * Math.sin(TAU * 7 * x)) * Math.min(1, (len - x) / 0.15));

export default function (s) {
  // 公園の下敷き
  s.pad(0, T.koro2, [261.6, 329.6, 392], 0.025);
  // 掛け声（1文字ずつポッ）
  for (const st of [T.c1, T.c2]) chant(st).forEach(([t], i) => s.pop(t, 0.3 + 0.02 * i));
  for (const st of [T.koro1, T.koro2]) KORO.forEach((_, i) => s.ding(st + i * KORO_DT, 660 + 60 * i, 0.12));
  // ふり向く・固まる
  s.swish(T.turn1, 0.25, 0.25); s.kick(T.freeze1, 0.35);
  s.swish(T.back1, 0.15, 0.25);
  // だるまがぐらり（ギィ…）→ドスン
  s.tone(T.wobble, T.koro2 - T.wobble, t => 90 + 20 * Math.sin(TAU * 1.2 * (t - T.wobble)), t => 0.04 * Math.min(1, (t - T.wobble) / 0.5), 5);
  s.boom(T.don, 0.8); s.thud(T.don, 0.6);
  s.swish(T.turn2, 0.25, 0.25); s.kick(T.freeze2 + 0.05, 0.35);
  // 坂を転がる
  rumble(s, T.don + 0.1, T.hitKids - T.don - 0.1, 0.5);
  s.tone(T.look, T.hitKids - T.look, t => 300 + 200 * (t - T.look), () => 0.02, 3);
  // ボウリング
  strike(s, T.hitKids, 1.2);
  s.swish(T.hitKids + 0.1, 0.35, 0.7);
  // 商店街
  rumble(s, T.cut, T.wall - T.cut, 0.45);
  for (const t of [T.hitShop, T.hitBike, T.hitDog]) { s.kick(t - T.SEE + 0.05, 0.3); strike(s, t, 0.9); s.swish(t + 0.1, 0.25, 0.5); }
  s.ding(T.hitDog + 0.4, 880, 0.15);
  // 塀に当たる
  s.boom(T.wall, 0.9); s.thud(T.wall, 0.6);
  // 起き上がる（静か）
  s.tone(T.rise, T.riseEnd - T.rise, t => 70 + 15 * (t - T.rise), () => 0.025, 4);
  // 着地 トン、トン、トン
  T.land.forEach(t => s.kick(t, 0.5));
  // ぐらっ
  s.tone(T.sway, T.swayEnd - T.sway, t => 420 + 60 * Math.sin(TAU * 1.5 * (t - T.sway)), t => 0.03 * Math.exp(-1.6 * (t - T.sway)), 2);
  s.ding(T.final, 1046.5, 0.2); s.pad(T.final, DUR - T.final, [523.25, 659.3, 784], 0.04);
}
