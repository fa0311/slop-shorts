// 086 の音。時刻はすべて timeline.js から読む。
import { DUR, GIVES, T } from './timeline.js';

export default function (s) {
  // 渡すたびにポッ。回を追うごとに低く重く（i=0 がいちばん高い）
  const pop = (t, i, v = 0.5) => {
    const f = 760 * 0.78 ** i, d = 0.12 + 0.05 * i;
    s.add(t, d, x => v * Math.sin(2 * Math.PI * (f * x + 3 * f * x * x)) * Math.exp(-x * (26 - 2.6 * i)));
    if (i >= 3) s.kick(t, 0.1 * i);
    if (i >= 6) s.boom(t, 0.12 * (i - 5));
  };
  s.pad(0, T.moon, [261.6, 329.6, 392], 0.018);
  GIVES.forEach((g, i) => { pop(g.pop, i); pop(g.got, i, 0.35); });
  s.swish(GIVES[4].go, 0.3, 0.5); s.thud(GIVES[4].got + 0.5, 0.5);         // 冷蔵庫
  s.tone(GIVES[5].go, GIVES[5].got - GIVES[5].go, t => 90 + 30 * (t - GIVES[5].go), t => 0.025, 4); // 車を押す
  s.thud(GIVES[5].got, 0.6); s.kick(GIVES[5].got, 0.4);
  s.tone(GIVES[6].pop - 0.35, 0.35, t => 200 + 400 * (t - GIVES[6].pop + 0.35), () => 0.02, 3); // クレーン
  s.boom(GIVES[6].got, 0.35);
  // 垣根が埋まる：小さいポッが続く
  for (let i = 0; i < 12; i++) pop(T.pile0 + i * 0.05, 4, 0.2);
  // 上空：車・船・ヘリ・城がならぶ
  for (let i = 0; i < 15; i++) pop(T.agg0 + i * (T.agg1 - 0.25 - T.agg0) / 15, 7, 0.25);
  s.boom(T.aggYen, 0.4);
  // 島を運ぶヘリ（バタバタ）と着地
  s.add(T.isl0, T.islDown1 - T.isl0 + 0.3, (x) => 0.12 * Math.min(1, x / 0.4) * Math.sin(2 * Math.PI * 70 * x) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 12 * x)));
  pop(T.islDown1, 8, 0.4); s.boom(T.islDown1, 0.7);
  // 月：低い地鳴り
  s.noise(T.moon, T.moonIn - T.moon + 0.6, 1, () => 0.03, x => Math.min(0.35, x / 1.5) * (x > T.moonIn - T.moon ? Math.max(0, 1 - (x - (T.moonIn - T.moon)) / 0.6) : 1));
  s.boom(T.moonIn, 0.6);
  // 最後のみかん（最初と同じ高さ）とりんご
  pop(T.mikanPop, 0); pop(T.mikanGot, 0, 0.35);
  s.pad(T.mikanGot, DUR - T.mikanGot, [261.6, 329.6, 392], 0.016);
  s.ding(T.laugh0, 784, 0.12); s.ding(T.laugh0 + 0.15, 988, 0.12);
  s.swish(T.door, 0.2, 0.3); s.thud(T.out + 0.1, 0.25);
  pop(T.inside1 + 0.1, 1, 0.45); pop(T.apples, 1, 0.4);
}
