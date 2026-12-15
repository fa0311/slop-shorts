// 025 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT } = TL;
const SR = 44100;

export default function (s) {
  // 題名
  s.ding(TL.TITLE_DING, 523);
  // 番号が変わる：ポッ＋チーン
  for (const [t, f] of TL.NUM_DINGS) { s.pop(t); s.ding(t, f); }
  // ①騒がしい：拍のドッ、ざわめき、同僚の×にボヨン
  const B = TL.BUSY;
  for (let t = B.from; t < B.to - 0.05; t += 1 / B.perSec) s.kick(t, B.v);
  s.noise(B.from, B.to - B.from, B.noiseV, () => B.noiseLp, () => 1);
  s.bonk(TL.NOPE, 0.3);
  // 押す：ドーンと警報（880Hz と 660Hz を交互）
  s.boom(TL.PRESS, 0.6);
  const A = TL.ALARM;
  s.tone(A.from, A.to - A.from, t => A.f[Math.floor((t - A.from) * A.perSec) % 2], () => A.v, 4);
  // ②無音
  // ③静かな和音と小さいチーン
  for (const [a, b, fs, v] of TL.CHORDS) s.pad(a, b - a, fs, v);
  for (const [t, f] of TL.MONO_DINGS) s.ding(t, f, TL.MONO_DING_V);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
  // 画面が落ちる瞬間に、声も音も全部切る。以後は「ぶつっ」だけ
  s.out.fill(0, Math.round(CUT.crash * SR));
  for (const t of TL.CLICKS) {
    s.add(t, 0.06, x => 0.5 * Math.sin(2 * Math.PI * 70 * x) * Math.exp(-x * 60));
    s.noise(t, 0.04, 0.6, () => 0.5, x => Math.exp(-x * 90));
  }
  // 終わり以降は無音
  s.out.fill(0, Math.round((CUT.end + 0.06) * SR));
}
