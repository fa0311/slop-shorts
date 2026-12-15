// 031 の音。各段がつながる瞬間に、毎回ちがう音を鳴らす。時刻は timeline.js から読む。
import { TAU } from '../../lib/util.js';
import { DUR, T, BOOK } from './timeline.js';

export default function (s) {
  // 下敷き（装置が動いているあいだ）
  s.pad(0, T.hit + 0.2, [261.6, 329.6, 392], 0.018);
  // スイッチの「カチッ」
  const click = (t, v = 0.5) => { s.noise(t, 0.03, v, () => 0.6, x => Math.exp(-x * 200)); s.add(t, 0.04, x => v * 0.5 * Math.sin(TAU * 2400 * x) * Math.exp(-x * 120)); };

  // 手順1：ひもを引く／止め板が倒れる
  s.swish(T.pull - 0.1, 0.25, 0.18); s.pop(T.pull + 0.15, 0.4);
  // ビー玉が転がる音（低いゴロゴロ）
  s.noise(T.marble, T.book0 - T.marble, 1, () => 0.03, x => 0.25 * Math.min(1, x * 5));
  // 手順2：坂に乗る
  s.ding(T.ramp, 880, 0.14); s.swish(T.ramp, 0.3, 0.45);
  // 手順3：本が1冊ずつ倒れる（パタパタと音程を上げる）
  BOOK.forEach((b, i) => { s.thud(b, 0.25); s.add(b, 0.08, x => 0.18 * Math.sin(TAU * 520 * 2 ** (i / 12) * x) * Math.exp(-x * 50)); });
  // 手順4：車が走る（モーター音）
  s.pop(T.car, 0.4);
  s.tone(T.car, T.edge - T.car, t => 300 + 120 * (t - T.car), t => 0.03, 4);
  s.swish(T.edge, 0.3, T.land - T.edge);
  // 手順5：シーソーに落ちて玉が飛ぶ
  s.thud(T.land, 0.5); s.bonk(T.land + 0.02, 0.5);
  s.tone(T.land, T.rim - T.land, t => 600 + 500 * (t - T.land), t => 0.025, 2);
  // ふちで1回はねる（じらし）→ コップに入る
  s.ding(T.rim, 1568, 0.18);
  s.ding(T.in, 1046, 0.16); s.pop(T.in, 0.35);
  // 手順6：コップが傾き、振り子が振れる
  s.add(T.in + 0.05, T.release - T.in, x => 0.05 * Math.sin(TAU * (180 + 60 * x) * x) * Math.sin(TAU * 18 * x) ** 2);
  s.swish(T.release, 0.4, T.hit - T.release);
  // 手順7：カチッ
  click(T.hit, 0.7); s.kick(T.hit, 0.35);
  // 扇風機が回り始める → 風で全部飛ぶ
  s.tone(T.fan, DUR - T.fan, t => 70 + 50 * Math.min(1, (t - T.fan) / 1.2), t => 0.02 * Math.min(1, (t - T.fan) / 0.5) * (t > T.dark ? 0.7 : 1), 3);
  s.noise(T.fan + 0.3, DUR - T.fan - 0.3, 1, () => 0.25, x => 0.12 * Math.min(1, x / 0.8) * (x + T.fan + 0.3 > T.dark ? 0.35 : 1));
  s.boom(T.wind, 0.35);
  [0.05, 0.18, 0.27, 0.36, 0.5, 0.62].forEach((d, i) => s.thud(T.wind + d, 0.3 + 0.05 * (i % 2)));
  s.sadTrombone(T.zero, 0.2);
  // 起きて歩く
  s.swish(T.up, 0.25, 0.5);
  for (let t = T.walk0 + 0.14; t < T.press - 0.6; t += 1 / 3.6) s.kick(t, 0.12);
  // 手で左のスイッチを押す
  click(T.press, 0.7);
}
