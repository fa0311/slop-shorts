// 009 の音。n 回目の高さ 110×2^(n−1) Hz を本当に鳴らす。9回目（28160Hz）からは鳴らさない。
// 合成は 44100Hz（lib/synth.mjs の SR）なので、その半分の 22050Hz を超える音（倍音を含む）は足さない。
import { DUR, T, freqOf, START, END, DOLPHIN_LAND } from './timeline.js';
const NYQ = 44100 / 2;
const SCALE = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2];
const VOL = { 1: 0.25, 2: 0.25, 3: 0.25, 4: 0.25, 5: 0.25, 6: 0.15, 7: 0.08 };
const EDGE = 0.005; // ぷつっという音を避ける出入りの長さ

// 高さ f の音を t0 から dur 秒。倍音は 22050Hz 以下のものだけ
function note(s, t0, dur, f, v) {
  const h = Math.max(1, Math.min(6, Math.floor(NYQ / f)));
  s.tone(t0, dur, () => f, t => v * Math.min(1, (t - t0) / EDGE, (t0 + dur - t) / EDGE), h);
}

// 犬の足音の「ポッ」。lib の pop と同じ式（高さ 500+5000x Hz）を、1000Hz に達する 0.1 秒で止める。
// 12.1〜19.0秒に 1000Hz を超える音程を出さないため（lib の pop は最後の 0.02 秒で 1100Hz まで上がる）
const pop1k = (s, t, v) => s.add(t, 0.1, x => v * Math.sin(2 * Math.PI * (500 * x + 2500 * x * x)) * Math.exp(-x * 25) * Math.min(1, (0.1 - x) / 0.01));

export default function (s) {
  // 1〜7回目：回の長さを8等分してドレミファソラシド
  for (let n = 1; n <= 7; n++) {
    const a = START(n), d = (END(n) - a) / 8, f = freqOf(n);
    SCALE.forEach((k, i) => note(s, a + i * d, d, f * k, VOL[n]));
  }
  // 8回目：14080Hz を 0.1 秒鳴らして 0.05 秒休む
  for (let t = START(8); t + 0.1 <= END(8) + 1e-9; t += 0.15) note(s, t, 0.1, freqOf(8), 0.04);
  // 9回目以降：何も鳴らさない

  // 生徒の足音（1〜8回目）
  for (let t = START(1); t < END(8) - 1e-9; t += 1 / 6) s.kick(t, 0.15);
  // 犬の足音
  for (let t = T.dogRunFrom; t < T.dogRunTo - 1e-9; t += 1 / 8) pop1k(s, t, 0.2);
  // コウモリ
  for (let t = T.batFrom; t < T.batTo - 1e-9; t += 0.25) s.swish(t, 0.15);
  // イルカが床に着く
  for (const t of DOLPHIN_LAND) s.thud(t);
  // 体育館の空気
  s.noise(0, DUR, 0.02, () => 0.05, () => 1);
  // 落ち
  s.pop(T.teacherPop);
  s.sadTrombone(T.sad);
  s.thud(T.tail1, 0.3); s.thud(T.tail2, 0.3);
}
