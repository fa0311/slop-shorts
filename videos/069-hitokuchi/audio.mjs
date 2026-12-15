// 069 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { DUR, BITES, OPEN, WIPE, END } = TL;

export default function (s) {
  // ファミレスの下敷き（声があるので小さく）
  s.pad(0, TL.CUTS[1][0], [261.6, 329.6, 392], 0.025);
  s.noise(0, TL.CUTS[1][0], 1, () => 0.05, x => 0.02 * Math.min(1, x / 0.3));
  s.pad(TL.CUTS.at(-1)[0], DUR - TL.CUTS.at(-1)[0], [196, 246.9, 293.7], 0.03);
  s.ding(0.15, 523);
  BITES.forEach((b, i) => {
    // 「一口ちょうだい」（毎回同じ調子）
    s.say(b.say, TL.VOICE_TEXT, TL.VOICE_OPT);
    // 口が開く：シュッ　かむ：バクッ（5口目はバリッ）。大きい物ほど低い音を足す
    s.swish(b.bite - OPEN, 0.25 + 0.03 * i, 0.3);
    s.kick(b.bite, 0.6);
    s.noise(b.bite, i === 4 ? 0.25 : 0.12, i === 4 ? 0.6 : 0.4, () => (i === 4 ? 0.6 : 0.3), x => Math.exp(-x * (i === 4 ? 14 : 30)));
    if (i >= 5) s.boom(b.bite, 0.25 + 0.06 * (i - 5));
    // ふきふき
    s.noise(b.wipe, WIPE, 0.12, () => 0.45, x => Math.abs(Math.sin(x / WIPE * Math.PI * 5)) * Math.min(1, (WIPE - x) / 0.1));
  });
  for (const f of TL.FLASHES) s.pop(f, 0.4);
  // 看板がかたむく
  s.thud(TL.SIGN_TILT[1], 0.6);
  // 伝票
  s.pop(END.bill, 0.6);
  s.bonk(END.flat, 0.4);
}
