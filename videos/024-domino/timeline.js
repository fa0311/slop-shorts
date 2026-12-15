// 映像と音の両方が参照する時間割（台本は script.md）
export const FPS = 30, DUR = 22.0;
export const NMAX = 63;
// H[n] = n個目が当たられた時刻（1個目はピンセットで押した時刻）。H[64] は 63個目が月に当たる時刻
export const H = (() => {
  const h = [0];
  for (let n = 1; n <= 8; n++) h[n] = 1.8 + (n - 1) * 0.4;
  for (let n = 9; n <= 13; n++) h[n] = 4.6 + (n - 8) * 0.32;
  h[14] = 6.6; h[15] = 6.95; h[16] = 7.35; h[17] = 8.05;
  for (let n = 18; n <= 21; n++) h[n] = 8.5 + (n - 18) * 0.4;
  for (let n = 22; n <= 29; n++) h[n] = 10.0 + (n - 22) * 0.3;
  for (let n = 30; n <= 43; n++) h[n] = 12.45 + (n - 30) * 0.25;
  h[44] = 16.0;
  for (let n = 45; n <= 62; n++) h[n] = 16.1 + (n - 45) * 0.06;
  h[63] = 17.35; h[64] = 18.6; h[65] = 19.6;
  return h.map(x => +x.toFixed(3));
})();
export const PUSH = 1.6; // ピンセットが押し始める
export const CUT = { city: 8.2, sky: 12.45, space: 16.0, moon: H[64], end: 21.6 };
export const NOTE = [19.7, 21.6];
export const STAMPS = [[8, 'スマホくらい'], [13, '机の高さ'], [16, '人より大きい'], [21, '5階建てビル'], [29, '東京タワー超え'],
  [37, 'エベレスト超え'], [43, '宇宙に届く'], [63, '月まで届く']];
export const FALLEN = [H[64] + 0.1, '月、倒れる', 1.4];

// 時刻 t で当たられた最後の番号
export function hitAt(t) { let n = 0; for (let i = 1; i <= NMAX; i++) if (t >= H[i]) n = i; return n; }
// なめらかな番号（H[n] で n、その間は直線）
export function nLin(t) {
  if (t <= H[1]) return 1;
  const n = hitAt(t);
  if (n >= NMAX) return NMAX + Math.min(1, (t - H[NMAX]) / (H[64] - H[NMAX]));
  return n + (t - H[n]) / (H[n + 1] - H[n]);
}
// 高さ（m）
export const hm = n => 0.005 * 1.5 ** (n - 1);
