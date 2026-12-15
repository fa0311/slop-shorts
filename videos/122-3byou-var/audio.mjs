// 102 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, DUR } = TL;

// 笛：ピーーッ（2本の高い音を細かくふるわせる）
const whistle = (s, t, len, v) => s.add(t, len, x => {
  const env = Math.min(1, x / 0.02) * Math.min(1, (len - x) / 0.05);
  const f = 2900 + 120 * Math.sin(2 * Math.PI * 38 * x);
  return v * env * (Math.sin(2 * Math.PI * f * x) * 0.6 + Math.sin(2 * Math.PI * f * 1.5 * x) * 0.15) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 38 * x));
});

export default function (s) {
  const talking = t => TL.VOICE.some(([a, , , d]) => t >= a && t < a + d);
  const half = t => (talking(t) ? 0.5 : 1);
  // 家の部屋の小さな下敷き
  s.pad(0, T.var, [196, 246.9, 293.7], 0.025);
  // 落ちる（ゆっくり）→ 床にコト
  s.tone(T.drop, T.land - T.drop, t => 900 - (t - T.drop) * 400, t => 0.04, 2);
  s.thud(T.land, 0.55); s.pop(T.land + 0.02, 0.3);
  // 計時が回る間のチッチッ
  for (let t = T.land; t < T.pick; t += 0.25) s.ding(t, 2400, 0.04);
  s.pop(T.pick, 0.45); s.swish(T.pick + 0.05, 0.25, 0.3);
  // ピーーッ
  whistle(s, T.whistle, 1.0, 0.22);
  // 走ってくる足音
  for (let t = T.runIn; t < T.stop; t += 0.24) s.kick(t, 0.25);
  s.swish(T.stop, 0.3, 0.2); s.swish(T.point, 0.25, 0.2);
  s.thud(T.putBack, 0.35);
  // 四角を描く
  s.swish(T.square, 0.3, 0.3); s.swish(T.square + 0.4, 0.3, 0.3); s.swish(T.square + 0.8, 0.3, 0.3);
  s.ding(T.square + 0.1, 660, 0.2); s.ding(T.square + 0.25, 880, 0.2);
  // 別室：機械のうなりと、コマ送りのカチカチ
  s.boom(T.var, 0.35);
  s.noise(T.var, T.back - T.var, 1, () => 0.05, x => 0.12 * Math.min(1, x / 0.3));
  for (let t = T.var; t < T.back; t += 1.5 / 8) s.add(t, 0.03, x => 0.12 * Math.sin(2 * Math.PI * 1800 * x) * Math.exp(-x * 120));
  s.swish(T.zoom, 0.35, 0.3); s.swish(T.angle, 0.35, 0.3);
  // 戻る：時計のコチコチ（判定まで）
  s.boom(T.back, 0.25);
  for (let t = T.back + 0.1; t < T.safe; t += 0.5) s.add(t, 0.04, x => 0.18 * Math.sin(2 * Math.PI * 1200 * x) * Math.exp(-x * 90));
  // 耳の無線
  s.add(T.ear + 0.1, 0.12, x => 0.08 * Math.sin(2 * Math.PI * 1500 * x));
  // セーフ：ドーン、歓声
  s.boom(T.safe, 0.6); s.jingle(T.safe + 0.05, 0.4);
  s.noise(T.safe, 3.2, 1, () => 0.18, x => 0.45 * Math.min(1, x / 0.15) * Math.exp(-x * 0.6) * half(T.safe + x));
  // 手が止まる
  s.thud(T.halt, 0.3);
  // 終わりの間：時計のコチコチだけが続く
  for (let t = T.halt + 0.5; t < DUR - 0.2; t += 0.5) s.add(t, 0.04, x => 0.14 * Math.sin(2 * Math.PI * 1200 * x) * Math.exp(-x * 90));
  // 実況（VOICEVOX:春日部つむぎ）
  for (const [t, text, read, , opt] of TL.VOICE) s.say(t, read ?? text.replace(/<br>/g, ''), opt);
}
