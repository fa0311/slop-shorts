// 052 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 法廷の下敷き
  s.pad(0, T.headerEnd, [110, 130.8, 164.8], 0.025);
  // 木づち「コン」
  for (const g of T.gavel) {
    s.add(g, 0.25, x => 0.5 * (Math.sin(TAU * 700 * x) * Math.exp(-x * 35) + 0.5 * Math.sin(TAU * 1400 * x) * Math.exp(-x * 55)));
    s.thud(g, 0.35);
  }
  // 証拠が出る
  for (const t of [T.ev1, T.ev2]) { s.pop(t, 0.5); s.ding(t + 0.05, 392, 0.3); }
  s.pop(T.stamp, 0.5);
  // ざわざわ
  s.noise(T.buzz, T.buzzEnd - T.buzz, 1, () => 0.1, x => 0.25 * Math.sin(Math.PI * x / (T.buzzEnd - T.buzz)));
  s.bonk(T.eyes, 0.35);
  s.swish(T.tvOn, 0.4);
  s.ding(T.door, 880, 0.25);
  s.boom(T.zoom, 0.35);
  s.tone(T.turn, T.turnTo - T.turn, t => 120 + 120 * (t - T.turn) / (T.turnTo - T.turn), () => 0.08, 3);
  s.boom(T.judge, 0.35);
  s.boom(22.5, 0.3);
  // 読み上げ（VOICEVOX:春日部つむぎ、VOICEVOX:四国めたん、VOICEVOX:ずんだもん）
  for (const [t, , who, , read] of TL.LINES) s.say(t, read, TL.VOICES[who]);
}
