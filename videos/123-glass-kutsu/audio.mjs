import { DUR, T, TRY, KIRAN } from './timeline.js';

export default function (s) {
  // 下敷き（明るい和音）
  s.pad(0, DUR, [261.6, 329.6, 392.0], 0.02);
  // キラーン：鈴を3つ重ねて、上へ抜ける細い音。回を追うごとに2半音ずつ高く
  const kiran = (t, f, v = 0.22) => {
    s.ding(t, f, v); s.ding(t + 0.05, f * 1.5, v * 0.8); s.ding(t + 0.1, f * 2, v * 0.6);
    s.add(t, 0.7, x => v * 0.35 * Math.sin(2 * Math.PI * (f * 2 * x + f * 1.5 * x * x)) * Math.exp(-x * 5));
  };
  KIRAN.forEach((t, i) => kiran(t, 660 * 2 ** (2 * i / 12)));
  // 足が靴に向かう音
  for (const id of ['sis1', 'sis2', 'mom', 'servant', 'man', 'horse', 'personA', 'girl', 'prince']) s.swish(TRY[id].fit - 0.3, 0.25, 0.25);
  // 馬のひづめ
  for (let t = TRY.horse.in0; t < TRY.horse.in1; t += 0.15) s.kick(t, 0.15);
  // 王子の「？」
  s.pop(T.q0, 0.5);
  // 家来がひざまずく
  s.thud(TRY.servant.out + 0.85, 0.3);
  // 場面の切り替え
  s.swish(T.wide - 0.1, 0.5, 0.35); s.swish(T.cut2 - 0.1, 0.4, 0.3);
  s.boom(12.2, 0.5);
  // 王子が空を見る：静かな和音
  s.pad(T.sky0, DUR - T.sky0, [196, 246.9, 293.7], 0.025);
  // 靴の中に寄る
  s.ding(T.in1 - 0.3, 1760, 0.12);
}
