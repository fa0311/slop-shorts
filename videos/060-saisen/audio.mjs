import { DUR, T, THROWS, FLIGHT, TAIKO, FIREWORKS } from './timeline.js';
export default function (s) {
  s.pad(0, T.thud, [196, 246.9, 293.7], 0.035);
  // チャリン：額が上がるほど低く重く
  const freq = [2200, 1600, 1100, 700, 420], thud = [0.15, 0.3, 0.45, 0.6, 0.75];
  THROWS.forEach((th, i) => { s.swish(th, 0.3, 0.2); s.ding(th + FLIGHT, freq[i], 0.35); s.ding(th + FLIGHT + 0.07, freq[i] * 1.2, 0.2); s.thud(th + FLIGHT, thud[i]); });
  // 1円：風
  s.noise(T.wind, T.windEnd - T.wind, 1, () => 0.25, k => 0.3 * Math.sin(Math.PI * Math.min(1, k / (T.windEnd - T.wind))));
  // 5円：鈴
  for (let i = 0; i < 8; i++) s.ding(T.bell + i * 0.18, i % 2 ? 1760 : 1320, 0.22 * Math.exp(-i * 0.2));
  // 100円：奥の光とハト
  s.pad(T.glow, 2.0, [523.3, 659.3, 784], 0.05);
  for (let i = 0; i < 4; i++) s.swish(T.birds + i * 0.2, 0.3, 0.15);
  // 1000円：光の柱と巫女
  s.tone(T.pillar, 1.2, t => 220 + 400 * Math.min(1, (t - T.pillar) / 1.2), t => 0.06, 5);
  s.boom(T.pillar, 0.4);
  s.jingle(T.miko2, 0.4);
  // 1万円：太鼓と花火
  s.boom(T.dragon, 0.35);
  for (const x of TAIKO) s.kick(x, 0.8);
  for (const x of FIREWORKS) s.boom(x, 0.45);
  s.pad(T.dragon, T.thud - T.dragon, [261.6, 329.6, 392, 523.3], 0.04);
  // 100万円：ドサッ、そのあと無音
  s.swish(T.drop, 0.4, 0.25);
  s.thud(T.thud, 1.0); s.boom(T.thud, 0.3);
  s.swish(T.door, 0.25, 0.3);
  s.pop(T.take, 0.6);
  s.ding(T.close, 880, 0.35);
}
