// 083 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, Q } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 番組の下敷き（止まる間は無音、ピンポーンのあと戻る）
  s.pad(0, T.freeze, [196, 246.9, 293.7], 0.02);
  s.pad(T.ping, TL.DUR - T.ping, [261.6, 329.6, 392], 0.025);
  // 問題が出る
  Q.forEach((q, i) => { s.pop(q, 0.45); s.ding(q + 0.04, 660 * 2 ** (i / 12), 0.25); });
  s.pop(T.q6, 0.45); s.ding(T.q6 + 0.04, 660, 0.25);
  // 早押しボタン
  for (const p of TL.PRESS) s.add(p - 0.02, 0.12, x => 0.35 * Math.sin(TAU * 1200 * x) * Math.exp(-x * 40));
  // ブッ（低い角ばった音）
  for (const b of TL.BUZZ) s.add(b, 0.55, x => 0.22 * Math.sign(Math.sin(TAU * 98 * x)) * (x < 0.5 ? 1 : 1 - (x - 0.5) / 0.05));
  // 秒針
  TL.TICKS.forEach((t, i) => s.add(t, 0.05, x => 0.5 * Math.sin(TAU * (i % 2 ? 1900 : 2400) * x) * Math.exp(-x * 120)));
  // ピンポーン
  s.add(T.ping, 0.7, x => 0.3 * Math.sin(TAU * 1318.5 * x) * Math.exp(-x * 5));
  s.add(T.ping + 0.3, 1.0, x => 0.3 * Math.sin(TAU * 1046.5 * x) * Math.exp(-x * 3.5));
  s.jingle(T.ping + 0.1, 0.25);
  // 第6問で目が横線
  s.bonk(T.eyes, 0.3);
  // 読み上げ（VOICEVOX:四国めたん、VOICEVOX:ずんだもん）
  for (const [t, who, , read] of TL.LINES) s.say(t, read, TL.VOICES[who]);
}
