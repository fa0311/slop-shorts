// 048 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const TAU = Math.PI * 2;

export default function (s) {
  // 教室の静かな下敷き（声があるので小さく）
  s.pad(0, TL.DUR, [196, 246.9, 293.7], 0.012);
  s.ding(0.1, 523);
  // 答え：胸を張ってポッ。ブッ（低い音）
  s.pop(TL.ANSWER, 0.4);
  s.add(TL.BUU, 0.45, x => 0.28 * Math.sign(Math.sin(TAU * 98 * x)) * Math.min(1, x * 80) * (1 - Math.min(1, Math.max(0, (x - 0.38) / 0.07))));
  // カメラの切り替え
  for (const t of [TL.SHOT.human, TL.SHOT.half, TL.SHOT.plate]) s.swish(t, 0.25);
  // ケーキを切る
  s.thud(TL.CUT10, 0.4); s.pop(TL.SLICE, 0.4);
  TL.HALVES.forEach((t, i) => { s.thud(t, 0.35); s.ding(t + 0.02, 330 * 2 ** (i / 12), 0.1); });
  // かけらを運ぶ（かけらが小さくなるほど高い音）
  TL.FLY01.slice(0, 6).forEach((t, i) => { s.swish(t, 0.18, 0.15); s.pop(t + TL.FLY_DUR, 0.25 + 0.0 * i); s.ding(t + TL.FLY_DUR, 523 * 2 ** (i * 2 / 12), 0.08); });
  TL.FLY02.forEach((t, i) => { s.swish(t, 0.15, 0.12); s.pop(t + TL.FLY02_DUR, 0.25); s.ding(t + TL.FLY02_DUR, 587 * 2 ** (i * 2 / 12), 0.07); });
  // 2進数・1/3 を黒板に書くカツカツ（チョーク）
  for (const [a, b] of [TL.STREAM, TL.THIRD]) for (let t = a; t < b; t += 1 / TL.STREAM_RATE) s.noise(t, 0.03, 0.12, () => 0.5, x => Math.exp(-x * 120));
  // 切り上げ：ポン、粒が跳ねる
  for (const t of [TL.SNAP1, TL.SNAP2]) { s.bonk(t, 0.35); s.pop(t + 0.45, 0.35); }
  // 足す
  s.swish(TL.SUM[0], 0.25); s.pop(TL.SUM[1], 0.4);
  s.ding(TL.ARROW[0], 880, 0.12);
  // 困る
  s.bonk(TL.SWEAT, 0.3);
  // 読み上げ（VOICEVOX:四国めたん、VOICEVOX:ずんだもん）
  for (const [t, , text, o] of TL.VOICE) s.say(t, text, o);
}
