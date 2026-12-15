// 089 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { DUR, CUT, END } = TL;

export default function (s) {
  // 店のざわめき（声があるので小さく）
  s.noise(0, CUT.out, 1, () => 0.06, x => 0.025 * Math.min(1, x / 0.3));
  s.noise(CUT.in2, DUR - CUT.in2, 1, () => 0.06, x => 0.02 * Math.min(1, x / 0.3));
  // 雲の上の風
  s.noise(CUT.sky, CUT.in2 - CUT.sky, 1, () => 0.03, x => 0.06 * Math.min(1, x / 0.4));
  s.ding(0.1, 523, 0.4);
  // せりふ
  for (const [at, , who, , say] of TL.LINES) s.say(at, say, who === '店主' ? TL.V_TENSHU : TL.V_KYAKU);
  // 「マシマシ…」の連呼（短い声を並べ、だんだん速く）
  for (const c of TL.CHANT) s.say(c.t, c.text, { ...TL.V_KYAKU, speed: c.speed });
  // 盛るたびにドサッ。だんだん重く
  TL.POURS.forEach((p, i) => {
    const v = Math.min(0.9, 0.45 + 0.02 * i);
    s.thud(p.t, v); s.kick(p.t, 0.35 + 0.01 * i);
    s.noise(p.t, 0.18, 0.35, () => 0.25, x => Math.exp(-x * 22));
  });
  // 天井を突き破る
  s.boom(TL.LAND[1][0], 0.6);
  for (const f of TL.FLASHES) s.swish(f - 0.1, 0.35, 0.3);
  // 300m、8km
  s.boom(TL.LAND[2][0], 0.35); s.boom(TL.LAND[3][0], 0.5);
  // チャーシュー、はしを割る、刺す
  s.pop(END.chashu1, 0.5);
  s.pop(END.split, 0.7); s.add(END.split, 0.05, x => 0.25 * Math.sin(2 * Math.PI * 2600 * x) * Math.exp(-x * 90));
  s.thud(END.stick1, 0.25);
}
