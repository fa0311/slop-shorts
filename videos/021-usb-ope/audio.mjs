// 021 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 張りつめた低い持続音（声があるので小さく）。3回目が入るまで少しずつ上がる
  s.tone(0, T.slide, t => 55 + 25 * t / T.slide, t => 0.035 * Math.min(1, t / 1.5), 4);
  // 心電図のピッ（1拍ごと）
  for (const [b] of TL.BEATS) if (b >= 0 && b < T.flat) s.add(b, 0.09, x => 0.1 * Math.sin(TAU * 1000 * x) * (1 - x / 0.09));
  // 警告音（2音を 0.25秒ずつ交互に）
  s.add(TL.ALARM[0], TL.ALARM[1] - TL.ALARM[0], x => 0.05 * Math.sin(TAU * (Math.floor(x / 0.25) % 2 ? 660 : 880) * x) * (x % 0.25 < 0.2 ? 1 : 0));
  s.boom(T.open, 0.4);
  // 手渡し、汗ふき
  s.pop(T.handEnd, 0.4);
  for (let i = 0; i < 3; i++) s.swish(T.wipe + i * 0.4, 0.15, 0.25);
  // カチッ（当たって入らない）
  const click = t => { s.add(t, 0.03, x => 0.5 * Math.sin(TAU * 3200 * x) * Math.exp(-x * 200)); s.thud(t, 0.35); };
  click(T.hit1); click(T.hit2);
  // ゆっくりひっくり返す
  s.swish(T.flip1, 0.25, T.flip1End - T.flip1); s.swish(T.flip2, 0.25, T.flip2End - T.flip2);
  s.pop(TL.STAMPS[0][0], 0.4);
  // すっと入る → 画面が光る
  s.swish(T.slide, 0.3, T.inserted - T.slide); s.add(T.inserted, 0.03, x => 0.4 * Math.sin(TAU * 2600 * x) * Math.exp(-x * 200));
  s.jingle(T.inserted + 0.05, 0.18);
  // 安心の和音
  s.pad(T.up, T.notify - T.up, [261.6, 329.6, 392], 0.03);
  // 通知音
  s.ding(T.notify, 660, 0.3); s.ding(T.notify + 0.12, 880, 0.3);
  // ピーーー（一直線）。ぶつっと終わる
  s.add(T.flat, T.cut - T.flat, x => 0.12 * Math.sin(TAU * 1000 * x));
  // 読み上げ（VOICEVOX:ずんだもん、VOICEVOX:四国めたん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
}
