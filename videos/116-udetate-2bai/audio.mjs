// 116 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { REP_T, CUT, END, BOTTOM_T, sstep } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // ふたをひねる「ぐぐっ」（きしむ音）
  for (let t = 0.35; t < END.putDown - 0.1; t += 0.32) s.add(t, 0.18, x => 0.05 * Math.sign(Math.sin(TAU * 90 * x)) * Math.sin(Math.PI * x / 0.18) * (0.6 + 0.4 * Math.sin(TAU * 13 * x)));
  s.thud(END.putDown + 0.45, 0.25);
  // ムキッ：回数ごとに1つ。だんだん大きく、低く
  REP_T.forEach((t, i) => {
    const f = 560 * 2 ** (-i / 10), v = 0.13 + 0.012 * i;
    s.add(t, 0.16, x => v * Math.sin(TAU * (f * x + f * 3.2 * x * x)) * Math.exp(-x * 16) * Math.min(1, x * 300));
    s.kick(t, 0.25 + 0.025 * i);
    if (i >= 9) s.boom(t, 0.25 + 0.05 * (i - 9));
  });
  // そでが破れる
  s.noise(REP_T[2] + 0.01, 0.22, 0.5, () => 0.55, x => Math.exp(-x * 10));
  // 屋根が持ち上がる
  s.thud(REP_T[6], 0.6); s.noise(REP_T[6], 0.6, 0.35, () => 0.08, x => Math.exp(-x * 5));
  // 場面転換
  for (const c of [CUT.house, CUT.road, CUT.sky, CUT.space]) s.swish(c - 0.15, 0.35, 0.25);
  // 道路：車のクラクション
  for (const t of [11.55, 12.1]) s.add(t, 0.22, x => 0.05 * (Math.sign(Math.sin(TAU * 420 * x)) + Math.sign(Math.sin(TAU * 530 * x))) * Math.min(1, x * 80) * (1 - sstep(0.17, 0.22, x)));
  // 上空：「下」で地鳴り
  for (let i = 12; i < 16; i++) s.noise(BOTTOM_T[i], 0.5, 0.6, () => 0.03, x => Math.exp(-x * 5));
  // 宇宙：地球が下がる
  for (let i = 15; i < 18; i++) s.boom(REP_T[i] + 0.02, 0.5);
  // 静けさ（CUT.quiet〜CUT.sit は何も鳴らさない）
  // 落ち
  s.pad(CUT.sit, TL.DUR - CUT.sit, [196, 246.9, 293.7], 0.018);
  for (const t of [END.pinch1, END.pinch2, END.pinch3]) s.thud(t, 0.35);
  for (let t = END.kidIn + 0.1; t < END.pick - 0.15; t += 0.26) s.pop(t, 0.12);
  s.pop(END.pick, 0.3);
  for (let t = END.twist; t < END.open; t += 0.08) s.add(t, 0.03, x => 0.05 * Math.sin(TAU * 1800 * x) * Math.exp(-x * 120));
  s.noise(END.open, 0.45, 0.6, x => 0.55 - 0.3 * x, x => Math.exp(-x * 7));
  s.pop(END.placed, 0.35); s.jingle(END.placed + 0.1, 0.5);
}
