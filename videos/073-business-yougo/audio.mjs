// 073 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 会議室の下敷き（最後のせりふの前で止めて、静かにする）
  s.pad(0, 22.4, [174.6, 220, 261.6], 0.022);
  // ボール
  s.pop(T.ballUp, 0.5);
  s.swish(T.throw - 0.05, 0.55, 0.3);
  s.bonk(T.hit, 0.7); s.kick(T.hit, 0.6);
  s.thud(T.hit + 1.04, 0.3);
  // ピコピコハンマー
  s.pop(T.hammerIn, 0.3);
  for (const h of T.hammers) s.add(h, 0.12, x => 0.4 * Math.sin(TAU * (1500 * x + 9000 * x * x)) * Math.exp(-x * 28) + 0.25 * Math.sin(TAU * 2600 * x) * Math.exp(-x * 45));
  // 布団と子守歌
  s.pop(T.futon, 0.45);
  s.add(T.tuck, 0.3, x => 0.15 * Math.sin(TAU * 90 * x) * Math.exp(-x * 14));
  for (const p of T.pats) s.add(p, 0.15, x => 0.35 * Math.sin(TAU * 120 * x) * Math.exp(-x * 30));
  const lull = [[0, 392], [0.25, 440], [0.5, 392], [0.75, 329.6]];
  for (const [d, f] of lull) s.add(T.lullaby + d, 0.4, x => 0.16 * Math.sin(TAU * f * x) * Math.sin(Math.PI * Math.min(1, x / 0.4)) * (1 + 0.3 * Math.sin(TAU * 5 * x)));
  // もむ
  for (const r of T.rubs) s.add(r - 0.05, 0.18, x => 0.25 * Math.sin(TAU * (260 - 400 * x) * x) * Math.sin(Math.PI * x / 0.18));
  // 窓をあけて、落とす
  s.swish(T.winOpen, 0.35, 0.3);
  s.swish(T.toss, 0.5, 0.25);
  s.add(T.toss + 0.1, 0.9, x => 0.22 * Math.sin(TAU * (1700 * x - 600 * x * x)) * Math.sin(Math.PI * x / 0.9));
  // じゅうたんで巻く
  for (let i = 0; i < 3; i++) s.swish(T.wrap + i * 0.3, 0.4, 0.25);
  // 寿司
  s.pop(T.sushi, 0.6); s.ding(T.sushi + 0.05, 880, 0.3);
  // 机をかついで出ていく
  s.thud(T.liftTo, 0.5);
  for (let i = 0; i < 6; i++) s.kick(T.walk1 + 0.08 + i * 0.2, 0.25);
  s.thud(T.doorCloseTo, 0.6);
  // 読み上げ（VOICEVOX:春日部つむぎ、VOICEVOX:ずんだもん、VOICEVOX:四国めたん）
  for (const [t, , who, , read] of TL.LINES) s.say(t, read, TL.VOICES[who]);
}
