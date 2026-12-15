// 119 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { STAGES, T, VOICE } = TL;
const TAU = Math.PI * 2;
const VOICES = { lord: 'zundamon-tsun', kerai: 'hau' };

export default function (s) {
  // 下敷き（声のある場面なので小さく）
  s.pad(0, T.quiet, [220, 277.2, 329.6], 0.014);
  // 声
  for (const v of VOICE) s.say(v.t, v.say, { voice: VOICES[v.who], speed: 1.25 });

  // 米を置く音
  s.pop(T.land1, 0.25); s.ding(T.land1 + 0.02, 1760, 0.08);                       // 1粒
  for (let i = 0; i < 16; i++) s.add(T.pour + i * 0.025 + 0.12, 0.05, x => 0.12 * Math.sin(TAU * 3200 * x) * Math.exp(-x * 120)); // 16粒
  s.thud(T.bowl + 0.29, 0.35);                                                       // 茶わん
  s.thud(T.sack + 0.32, 0.6); s.kick(T.sack + 0.32, 0.3);                            // 米ぶくろ
  // 段ごとの効果音：だんだん大きく低く
  STAGES.forEach((st, i) => {
    const f = 330 * (50 / 330) ** (i / 6), v = 0.12 + 0.05 * i;
    s.add(st.t, 0.7, x => v * Math.sin(TAU * f * x) * Math.exp(-x * 5));
    if (i >= 4) s.boom(st.t, 0.25 + 0.15 * (i - 4));
  });
  // 指を折る
  for (let i = 0; i < 5; i++) s.add(T.count + i * 0.13, 0.04, x => 0.1 * Math.sin(TAU * 900 * x) * Math.exp(-x * 90));
  // ふすまが開く・荷車
  s.swish(T.open, 0.3, 0.4);
  s.noise(T.open, T.empty - T.open, 0.35, () => 0.04, x => Math.min(1, x / 0.3));
  // そろばんがふるえる
  for (let t = STAGES[5].t + 0.1; t < T.fly; t += 0.09) s.add(t, 0.03, x => 0.06 * Math.sin(TAU * 2400 * x) * Math.exp(-x * 150));
  // 上空へ
  s.noise(T.fly, T.kneelCut - T.fly, 0.5, x => 0.05 + 0.2 * Math.min(1, x / 0.5), x => Math.sin(Math.PI * Math.min(1, x / (T.kneelCut - T.fly))));
  // ひざをつく
  s.thud(T.kneel + 0.25, 0.6);
  // T.quiet〜T.end は無音

  // 落ち
  s.pad(T.end, TL.DUR - T.end, [261.6, 329.6, 392], 0.012);
  s.add(T.smirk, 0.4, x => 0.12 * Math.sin(TAU * (200 * x - 140 * x * x)) * Math.exp(-x * 5));
  s.swish(T.cut1 - 0.2, 0.3, 0.2); s.add(T.cut1, 0.08, x => 0.3 * Math.sin(TAU * 2600 * x) * Math.exp(-x * 60)); s.thud(T.cut1, 0.25);
  s.swish(T.cut2 - 0.2, 0.3, 0.2); s.add(T.cut2, 0.08, x => 0.3 * Math.sin(TAU * 2600 * x) * Math.exp(-x * 60));
  s.add(T.palm + 0.15, 0.06, x => 0.1 * Math.sin(TAU * 4200 * x) * Math.exp(-x * 120));
}
