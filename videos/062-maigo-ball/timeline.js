// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 22.0;
export const BEAT = 0.5;
export const T = {
  title: 2.0,
  wave: 3.0, waveEnd: 5.0, waveStep: 0.04, // 行ごとのずれ
  late: 5.0, lateEnd: 9.0, lateOff: 0.25,  // 赤だけ半拍おくれる
  look: 6.0, lookEnd: 7.5, unlook: 8.6,    // 白が赤のほうを少し向く
  roll: 9.0, rollEnd: 10.5, rollDist: 3,   // 転がる
  fill: 11.0, fillEnd: 12.0,               // 穴をつめる
  hop2: 12.0, hop2End: 13.0,
  pyr: 13.0, layer0: 14.0,                 // 層 L は layer0 + 0.5L に着地
  sleep: 13.0, sleepEnd: 13.6,
  pose: 17.0,                              // ジャン
  redJump: 17.5, redLand: 18.0,
  turn: 20.0, turnEnd: 21.2,
  shrink: 21.0, shrinkEnd: 21.8,
};
// 白の着地の時刻（拍ごと）
export const beatsWhite = () => {
  const out = [];
  for (let b = BEAT; b <= T.roll + 1e-6; b += BEAT) out.push(b);
  for (let b = T.hop2 + BEAT; b <= T.hop2End + 1e-6; b += BEAT) out.push(b);
  return out;
};
export const waveOff = (b, r) => (b > T.wave + 1e-6 && b <= T.waveEnd + 1e-6 ? r * T.waveStep : 0);
// 赤の着地の時刻
export const beatsRed = () => {
  const out = [];
  for (let b = BEAT; b <= T.late + 1e-6; b += BEAT) out.push(b);
  for (let b = T.late + T.lateOff; b < T.lateEnd; b += BEAT) out.push(b);
  for (let b = T.hop2 + T.lateOff; b < T.hop2End; b += BEAT) out.push(b);
  return out;
};
