// 091 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, DUR } = TL;
const TAU = Math.PI * 2;
// 木のコトッ
const knock = (s, t, f, v) => s.add(t, 0.12, x => v * Math.sin(TAU * f * x) * Math.exp(-x * 45));
// ラッパ風の音（パンパカパーン用）
const brass = (s, t, f, len, v) => s.add(t, len + 0.1, x => {
  const env = Math.min(1, x / 0.02) * (x < len ? 1 : Math.max(0, 1 - (x - len) / 0.1)) * (0.8 + 0.2 * Math.exp(-x * 8));
  let y = 0; for (let k = 1; k <= 6; k++) y += Math.sin(TAU * f * k * x) / k;
  return v * env * y;
});

export default function (s) {
  s.pad(0, T.goal, [196, 246.9, 293.7], 0.015);
  // つつく・3cm 転がる
  s.pop(T.poke, 0.4);
  s.noise(T.poke, T.rollEnd - T.poke, 1, () => 0.05, x => 0.12 * (1 - x / 0.4));
  // 看板
  s.pop(T.sign, 0.45); s.pop(T.sign2, 0.45); s.pop(T.sign3, 0.45);
  // 青い玉が落ちて転がる
  for (const ts of [T.blue1, T.blue2]) {
    s.thud(ts + T.DROP, 0.4);
    s.noise(ts + T.DROP, T.ROLL, 1, () => 0.05, x => 0.12 * (1 - x / T.ROLL));
  }
  // あめ玉を置く
  T.candy.forEach((t, i) => knock(s, t, 900 + 120 * i, 0.3));
  // 坂が持ち上がる（ギギギ）→ 落ちる
  s.tone(T.lift, T.liftTop - T.lift, t => 140 + 120 * (t - T.lift) / (T.liftTop - T.lift), () => 0.05, 6);
  s.thud(T.dropEnd, 0.5);
  // ドミノ
  for (let i = 0; i < 4; i++) knock(s, T.dom + i * T.DOM_DT + T.DOM_FALL, 1500 + 150 * i, 0.3);
  s.bonk(T.sawEnd, 0.35);
  s.swish(T.flag, 0.3, 0.4);
  // パンパカパーン
  const g = T.goal, C5 = 523.25, G4 = 392;
  brass(s, g, G4, 0.1, 0.08); brass(s, g + 0.14, G4, 0.07, 0.08); brass(s, g + 0.24, G4, 0.1, 0.08); brass(s, g + 0.38, C5, 0.75, 0.09);
  s.pad(g + 0.38, 1.4, [261.6, 329.6, 392, 523.25], 0.05);
  s.jingle(g + 1.0, 0.18);
  // 玉が跳ねる
  for (let t = T.hop; t < DUR - 0.2; t += 0.4) s.add(t, 0.08, x => 0.08 * Math.sin(TAU * (500 + 300 * Math.exp(-x * 30)) * x) * Math.exp(-x * 40));
  // 実況（VOICEVOX:四国めたん）
  for (const [t, , read] of TL.LINES) s.say(t, read, TL.VOICE);
}
