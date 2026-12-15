// 110 の音。時刻はすべて timeline.js から読む。声があるので効果音は控えめ
import { DUR, CUT, T, LINES, VOICE, AH } from './timeline.js';

export default function (s) {
  // ニュースの頭の音（チャイム3つ）
  [880, 1108.7, 1318.5].forEach((f, i) => s.ding(0.02 + i * 0.12, f, 0.25));
  // 洗面所：発信機を付けるピッ、投げ入れるシュッ、ふたが閉まるゴッ
  s.add(T.attach[1], 0.08, x => 0.12 * Math.sin(2 * Math.PI * 2000 * x) * Math.min(1, (0.08 - x) * 60));
  s.swish(T.toss0[0] + 0.1, 0.25); s.swish(T.toss1[0] + 0.1, 0.25);
  s.thud(T.door[1], 0.5);
  // 回りだす：モーターと水の音
  s.tone(T.spin, CUT.map - T.spin, t => 90 + 40 * Math.min(1, (t - T.spin) / 1.5), t => 0.05 * Math.min(1, (t - T.spin) / 0.5) * Math.min(1, (CUT.map - t) / 0.2), 3);
  s.noise(T.spin, CUT.map - T.spin, 1, x => 0.05 + 0.03 * Math.sin(x * 9), x => 0.25 * Math.min(1, x / 0.4));
  // 吸いこまれる：上がる音とポン
  s.tone(T.suck[0], T.suck[1] - T.suck[0], t => 300 + 1800 * ((t - T.suck[0]) / (T.suck[1] - T.suck[0])) ** 2, () => 0.06, 2);
  s.swish(T.suck[0] + 0.2, 0.5, 0.4); s.pop(T.suck[1], 0.8);
  // 地図：点が進む音、ピッ、ピッ、ピッ
  s.boom(CUT.map, 0.15);
  s.tone(T.dot[0], T.dot[1] - T.dot[0], t => 600 + 200 * (t - T.dot[0]), () => 0.02, 1);
  for (const b of T.beeps) s.add(b, 0.12, x => 0.16 * Math.sin(2 * Math.PI * 1760 * x) * Math.min(1, (0.12 - x) * 40, x * 400));
  // 島：波の音と、静かな和音
  s.noise(CUT.island, DUR - CUT.island, 1, () => 0.06, x => 0.12 + 0.06 * Math.sin(x * 1.3));
  s.pad(CUT.island + 0.2, T.down[0] - CUT.island, [261.6, 329.6, 392], 0.012);
  s.swish(T.turn[0], 0.3, 0.35);
  // 読み上げ（VOICEVOX:四国めたん）
  for (const [t, text] of LINES) s.say(t, text, VOICE);
  s.say(AH[0], AH[1], AH[3]);
}
