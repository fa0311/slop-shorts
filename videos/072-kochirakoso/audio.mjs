// 072 の音。時刻はすべて timeline.js から読む。
import { DUR, T, LINES, VA, VB, breakTimes } from './timeline.js';

export default function (s) {
  // ロビーの静かな和音（声があるので小さめ）
  s.pad(0, T.beach, [220, 277.2, 329.6], 0.015);
  s.ding(0.1, 523, 0.25);
  // お辞儀のたびにスッ、体ごと下がるたびにシュッと地鳴り
  LINES.slice(0, 6).forEach(L => s.swish(L[0] + 0.05, 0.3, 0.3));
  s.thud(LINES[4][0] + 0.4, 0.35); // A の頭が床につく
  LINES.slice(6, 12).forEach((L, i) => {
    s.swish(L[0] + 0.1, 0.35, 0.4);
    s.noise(L[0] + 0.1, 0.9, 0.18, () => 0.04, x => Math.min(1, x / 0.1) * Math.max(0, 1 - x / 0.9));
  });
  // 床・天井を抜けるたびにドゴッ
  let last = -9;
  for (const t of breakTimes()) { if (t - last < 0.12) continue; s.boom(t, 0.4); s.thud(t, 0.5); last = t; }
  // 電車のブレーキ（高い音が下がっていく）
  const stop = LINES[7][0] + 0.9;
  s.tone(stop - 1.4, 1.4, t => 2400 - 500 * (t - (stop - 1.4)), t => 0.03 * Math.min(1, (stop - t) / 0.3), 2);
  // マントルの低いうなり
  s.noise(LINES[9][0], T.beach - LINES[9][0], 0.6, () => 0.03, x => Math.min(0.25, x / 2));
  // 砂浜：波の音、頭がぽこっ
  s.boom(T.beach, 0.25);
  s.noise(T.beach, DUR - T.beach, 1, () => 0.08, x => 0.08 + 0.05 * Math.sin(x * 1.4));
  s.pop(T.pop0 + 0.12, 0.6); s.pop(T.pop1 + 0.12, 0.6);
  s.pad(T.beach + 0.3, DUR - T.beach - 0.3, [261.6, 329.6, 392], 0.015);
  // カニの足音（カサカサ）
  for (let t = T.crab0; t < DUR - 0.3; t += 0.35) s.add(t, 0.04, x => 0.05 * Math.sin(2 * Math.PI * 3200 * x) * Math.exp(-x * 120));
  // 読み上げ（A：VOICEVOX:春日部つむぎ、B：VOICEVOX:四国めたん）
  for (const [t, p, text] of LINES) s.say(t, text, p ? VB : VA);
}
