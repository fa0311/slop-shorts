// 065 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT, DUR } = TL;

export default function (s) {
  // 部屋の空気（声があるので小さく）
  s.noise(0, DUR, 1, () => 0.03, x => 0.03 * Math.min(1, x / 0.3) * Math.min(1, (DUR - x) / 0.4));
  // 題名・番号が変わる
  s.ding(TL.TITLE_DING, 523);
  for (const [t, f] of TL.NUM_DINGS) { s.pop(t); s.ding(t, f); }
  // ①タップが熱くなる：ブーンとうなる
  const h0 = TL.HOT.from, hl = CUT.s2 - h0;
  s.tone(h0, hl, t => 100 + 40 * (t - h0) / hl, t => (0.02 + 0.05 * Math.min(1, (t - h0) / (TL.HOT.to - h0))) * Math.min(1, (CUT.s2 - t) / 0.1), 6);
  // ②湯気：シュー
  const sl = CUT.s3 - TL.STEAM;
  s.noise(TL.STEAM, sl, 0.06, () => 0.5, x => Math.min(1, x / 0.6) * Math.min(1, (sl - x) / 0.1));
  // ③火花：パチッ
  for (const t of TL.SPARKS) { s.noise(t, 0.12, 0.5, () => 0.6, x => Math.exp(-x * 40)); s.pop(t, 0.5); }
  // 最後：扇風機が回り始める
  const f0 = TL.LOOP.fan, fl = DUR - f0, k = t => Math.min(1, (t - f0) / fl);
  s.tone(f0, fl, t => 30 + 80 * k(t), t => 0.05 * k(t) * Math.min(1, (DUR - t) / 0.3), 4);
  s.noise(f0, fl, 0.12, () => 0.08, x => (x / fl) * Math.min(1, (fl - x) / 0.3));
  for (const t of TL.STEPS) s.thud(t, 0.2);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text] of TL.VOICE) s.say(t, text, TL.VOICE_OPT);
}
