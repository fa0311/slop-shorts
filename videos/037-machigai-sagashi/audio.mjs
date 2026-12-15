// 037 の音。時刻はすべて timeline.js から読む。
import { DUR, T, CH_LIST, TICKS, VOICE } from './timeline.js';

export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.012);
  // 秒読みのカチ
  for (const t of TICKS) s.add(t, 0.06, x => 0.35 * Math.sin(2 * Math.PI * 2200 * x) * Math.exp(-x * 90) + 0.2 * Math.sin(2 * Math.PI * 900 * x) * Math.exp(-x * 60));
  // B の変化のポッ
  for (const t of CH_LIST) s.pop(t, 0.55);
  // 0 のブザー
  s.tone(T.zero, 0.7, () => 150, t => 0.16 * (1 - Math.min(1, Math.max(0, (t - T.zero - 0.6) / 0.1))), 8);
  // 赤い丸
  s.ding(T.circle, 880, 0.18); s.ding(T.circle + 0.08, 1318.5, 0.14);
  // 読み上げ（VOICEVOX:四国めたん）
  for (const [t, text, o] of VOICE) s.say(t, text, o);
}
