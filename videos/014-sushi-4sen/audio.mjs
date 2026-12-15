// 014 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT } = TL;

export default function (s) {
  // 題名
  s.ding(TL.TITLE_DING, 523);
  // 番号が変わる：ポッ＋チーン
  for (const [t, f] of TL.NUM_DINGS) { s.pop(t); s.ding(t, f); }
  // ①光速マグロ：モーター（220→880Hz）＋雑音、空振りのシュッ
  const M = TL.MOTOR, len = M.to - M.from;
  s.tone(M.from, len, t => M.f0 * (M.f1 / M.f0) ** ((t - M.from) / len), () => M.v);
  s.noise(M.from, len, M.noiseV, () => M.noiseLp, () => 1);
  for (const t of TL.REACH_T) s.swish(t);
  // ②たまご：無音
  // ③かっぱ巻き：和音と小さいチーン
  for (const [a, b, fs, v] of TL.CHORDS) s.pad(a, b - a, fs, v);
  for (const [t, f] of TL.MONO_DINGS) s.ding(t, f, TL.MONO_DING_V);
  // ④皿：ピロリン、拍手のポッ、和音。17.4 秒ですべて切る
  for (const t of TL.JINGLES) s.jingle(t);
  const C = TL.CLAP;
  for (let i = 0; C.from + i / C.perSec < C.to - 0.12; i++) s.pop(C.from + i / C.perSec, C.v);
  // 和音は終わりで弱めず、途中でぶつっと切る（s.pad は最後の 0.3 秒で弱まるので、式で書く）
  const [fs, v] = TL.END_CHORD;
  s.add(CUT.s4, CUT.end - CUT.s4, x => v * Math.min(1, x / 0.05) * fs.reduce((a, f) => a + Math.sin(2 * Math.PI * f * x), 0));
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
  // 17.4 秒以降を無音にする（チーンの余韻も切る）
  s.out.fill(0, Math.round(CUT.end * 44100));
}
