// 067 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, DUR } = TL;

// カーン：ゴングの金属音（倍音がずれた鐘）
const gong = (s, t, v = 0.35) => s.add(t, 1.6, x => {
  let y = 0; for (const [f, a, d] of [[880, 1, 2.2], [1320 * 1.02, 0.6, 3], [2210, 0.45, 4.5], [3150, 0.25, 6]]) y += a * Math.exp(-x * d) * Math.sin(2 * Math.PI * f * x);
  return v * y / 2 * Math.min(1, x / 0.003);
});
// ピーッ：エラー音
const beep = (s, t, v = 0.22) => s.add(t, 0.32, x => v * Math.sign(Math.sin(2 * Math.PI * 1900 * x)) * 0.5 * Math.min(1, x / 0.01, (0.32 - x) / 0.02));

export default function (s) {
  const talking = t => TL.VOICE.some(([a, , , d]) => t >= a && t < a + d);
  const half = t => (talking(t) ? 0.5 : 1);
  // 会場の熱気（ざわめき）
  s.noise(0, DUR - 0.3, 1, () => 0.08, x => 0.05 * half(x) * Math.min(1, x / 0.5));
  for (const g of TL.GONGS) gong(s, g);
  // 2. 突進のモーター、衝突
  s.tone(T.go, T.pushEnd - T.go + 0.2, t => 140 + 40 * Math.min(1, (t - T.go) / 1.5), t => 0.05 * half(t), 4);
  s.thud(T.hit, 0.6); s.bonk(T.hit + 0.05, 0.3);
  // 3. 吸いこみ（シャー）
  s.noise(T.suck0, T.suck1 - T.suck0, 1, x => 0.25 + 0.2 * x, x => 0.18 * Math.min(1, x / 0.2) * Math.min(1, (T.suck1 - T.suck0 - x) / 0.2));
  s.tone(T.suck0, T.suck1 - T.suck0, t => 180 + 120 * (t - T.suck0), t => 0.04, 3);
  // 4. つまる：ガガガ（1秒に12回の打撃）とダメージ
  s.boom(T.jam, 0.25);
  for (let t = T.jam; t < T.spin0 - 0.1; t += 1 / 12) s.add(t, 0.06, x => 0.16 * Math.sign(Math.sin(2 * Math.PI * 95 * x)) * Math.exp(-x * 40));
  s.thud(T.drop0, 0.5); s.boom(T.drop0 + 0.05, 0.3);
  // 5. 回る：うなり上がるモーター
  s.tone(T.spin0, T.spin1 - T.spin0, t => 160 + 220 * Math.sin(Math.PI * (t - T.spin0) / (T.spin1 - T.spin0)), t => 0.06 * half(t), 5);
  for (let i = 0; i < 6; i++) s.swish(T.spin0 + 0.4 + i * 0.36, 0.15, 0.25);
  // 6. ダウン
  s.boom(T.ko1, 0.4);
  for (const b of TL.BEEPS) beep(s, b);
  s.jingle(T.win + 0.05, 0.25);
  // 7. レフェリー：足音・持ち上げる・引き抜く・投げる
  for (let t = T.ref0; t < T.ref1; t += 0.31) s.kick(t, 0.25);
  s.pop(T.grab, 0.4); s.swish(T.grab + 0.1, 0.25, 0.3);
  s.swish(T.pull1 - 0.1, 0.35, 0.25); s.pop(T.pull1, 0.4);
  s.swish(T.toss0, 0.3, 0.4); s.thud(T.toss1, 0.25);
  // 8. 置く・去る・充電台・もう片方
  s.thud(T.down1, 0.3);
  for (let t = T.out0; t < T.out1; t += 0.31) s.kick(t, 0.2);
  s.tone(T.dock0, T.dock1 - T.dock0, () => 170, () => 0.04, 4);
  s.ding(T.dock1, 1046, 0.2);
  s.pop(T.drop2a, 0.3); s.thud(T.drop2b, 0.3);
  // 実況（VOICEVOX:ずんだもん）
  for (const [t, text, read] of TL.VOICE) s.say(t, read ?? text.replace(/<br>/g, ''), TL.VOICE_OPT);
}
