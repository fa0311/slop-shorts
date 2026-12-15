// 063 の音。映像と同じ timeline.js の時刻から作る。
import { DUR, T, RUBS, RUB_HZ, QUEUE } from './timeline.js';

export default function (s) {
  // シャカシャカ（短い高い雑音）
  const shaka = (t, v = 0.5) => s.noise(t, 0.08, v, () => 0.55, x => Math.exp(-x * 40));

  // 店のざわめきと下敷き
  s.noise(0, DUR, 1, () => 0.05, () => 0.12);
  s.pad(0, T.putDown, [196, 246.9, 293.7], 0.03);

  // こするたび（1往復に2回）
  for (const [a, b] of RUBS) for (let t = a; t < b; t += 1 / (2 * RUB_HZ)) shaka(t, 0.45);

  // なめかける・見回す・ふきん
  s.swish(T.lick, 0.25, 0.25);
  s.pop(5.0, 0.2); s.pop(5.35, 0.2);
  s.thud(6.0, 0.25);

  // もむ・振る
  for (let t = T.knead; t < T.shake; t += 0.25) s.noise(t, 0.15, 0.5, () => 0.5, x => Math.exp(-x * 20));
  for (let t = T.shake; t < T.blow; t += 1 / 6) { s.swish(t, 0.15, 0.12); shaka(t, 0.35); }
  // 吹く・ふくらむ → ぺたん
  s.noise(T.blow + 0.1, T.puffTop - T.blow, 1, () => 0.08, x => 0.35 * Math.min(1, x * 5));
  s.tone(T.puff, T.puffTop - T.puff, t => 300 + 400 * (t - T.puff), () => 0.05, 2);
  s.bonk(T.flat + 0.1, 0.35);

  // 子ども
  s.pop(T.kidOpen + 0.1, 0.5);
  s.pop(T.kidPut + 0.3, 0.35); s.pop(T.kidPut + 0.6, 0.35);
  s.jingle(T.kidOut, 0.25);

  // 列といらいら
  QUEUE.forEach(t => s.kick(t, 0.35));
  s.tone(T.queue, T.putDown - T.queue, t => 110 + 20 * (t - T.queue), () => 0.05, 3);
  // しずく
  [16.4, 16.65, 16.9, 17.1].forEach(t => s.ding(t, 1760, 0.12));

  // 顔をおおう → ポッ → ぺたん
  s.swish(T.cover, 0.2, 0.3);
  s.pop(T.open, 0.6); s.jingle(T.open + 0.1, 0.3);
  s.tone(T.reach, T.reachEnd - T.reach, t => 220 + 150 * (t - T.reach), () => 0.04, 2);
  s.thud(T.shut + 0.1, 0.5);
  s.sadTrombone(T.lineEyes, 0.35);
}
