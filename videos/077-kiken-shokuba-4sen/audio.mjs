// 077 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT } = TL;

export default function (s) {
  // 題名
  s.ding(TL.TITLE_DING, 523);
  // 番号が変わる：ポッ＋チーン
  for (const [t, f] of TL.NUM_DINGS) { s.pop(t); s.ding(t, f); }
  // ①肩をたたく、顔が青くなる
  for (const t of TL.TAPS) s.pop(t + 0.1, 0.3);
  const [b0, b1] = TL.BLUE;
  s.tone(b0 + 0.1, 0.6, t => 400 - 200 * (t - b0 - 0.1) / 0.6, () => 0.05, 3);
  void b1;
  // ②書類の山
  s.thud(TL.PILE, 0.8); s.kick(TL.PILE, 0.3);
  // ③静かな和音
  s.pad(CUT.s3 + 0.1, CUT.s4 - CUT.s3 - 0.1, [220, 261.6, 329.6], 0.05);
  // ④台車の車輪と止まる音
  const [c0, c1] = TL.CART;
  s.noise(c0, c1 - c0, 0.08, () => 0.05, x => Math.min(1, x * 4));
  s.thud(c1, 0.4);
  // 終わり：パソコンを閉じる、夕日の和音
  s.thud((TL.CLOSE[0] + TL.CLOSE[1]) / 2 + 0.2, 0.25);
  s.pad(CUT.end, TL.DUR - CUT.end, [196, 246.9, 293.7], 0.06);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text] of TL.VOICE) s.say(t, text, { speed: TL.VOICE_SPEED });
}
