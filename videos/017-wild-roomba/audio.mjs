// 017 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT } = TL;

export default function (s) {
  // 静かな和音（4秒ごと）
  for (let i = 0; i * TL.CHORD_LEN < CUT.end - 0.4; i++) {
    const a = i * TL.CHORD_LEN; s.pad(a, Math.min(TL.CHORD_LEN, CUT.end - 0.4 - a), TL.CHORDS[i % TL.CHORDS.length], TL.PAD_V);
  }
  // 掃除機のモーター。語りの間は半分、ランプが消えたら止まる
  const talking = t => TL.LINES.some(([a], i) => t >= a && t < a + TL.VOICE_LEN[i]);
  const M = TL.MOTOR;
  s.tone(0, CUT.off, t => M.f * (1 + 0.01 * Math.sin(t * 7)), t => M.v * (talking(t) ? 0.5 : 1) * Math.min(1, t / 0.3, (CUT.off - t) / 0.05), M.harm);
  // 語り（VOICEVOX:四国めたん）
  for (const [a, , , text] of TL.LINES) s.say(a, text, TL.VOICE_OPT);
}
