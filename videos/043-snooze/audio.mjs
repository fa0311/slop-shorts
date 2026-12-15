import { DUR, T, B, ringLead, BUBBLES } from './timeline.js';
const TAU = Math.PI * 2;
export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  // ジリリリ（2つのベルを 1秒に14回切る）と、たたく音
  B.forEach((b, i) => {
    const lead = ringLead(i), v = 0.07;
    s.add(b - lead, lead, x => v * (Math.sin(TAU * 1750 * x) + 0.6 * Math.sin(TAU * 2630 * x)) * (Math.sin(TAU * 14 * x) > 0 ? 1 : 0.15));
    s.thud(b, 0.55); s.kick(b, 0.3);
    s.ding(b + 0.05, 220 * 2 ** (i / 12) * 2, 0.12);
  });
  // 早回しの風
  s.noise(T.cycFrom, T.cycTo - T.cycFrom, 1, () => 0.08, x => 0.15 * Math.sin(Math.PI * x / (T.cycTo - T.cycFrom)));
  // ビルが建つ
  s.boom(T.city1, 0.35); s.boom(T.city2, 0.35);
  // 空飛ぶ車
  T.cars.forEach(c => s.swish(c + 0.3, 0.4, 0.5));
  // 時代が戻る
  s.boom(T.waste, 0.7);
  // 恐竜の足音
  for (let x = T.dinoFrom + 0.2; x < T.dinoTo; x += 0.42) s.kick(x, 0.45);
  // 太陽がふくらむ
  s.tone(T.swellFrom, T.swellTo - T.swellFrom + 0.3, t => 55 + 30 * (t - T.swellFrom) / (T.swellTo - T.swellFrom), t => 0.08 * Math.min(1, (t - T.swellFrom) * 2) * (t > T.swellTo ? Math.max(0, 1 - (t - T.swellTo) / 0.3) : 1), 6);
  // よく寝た
  s.jingle(BUBBLES[2][0]);
}
