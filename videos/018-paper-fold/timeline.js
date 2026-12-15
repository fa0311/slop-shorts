// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 22.0;
// F[n] = n回目を折った時刻（F[0] は使わない）
export const F = (() => {
  const f = [0, 1.8, 2.3, 2.8, 3.3, 3.8, 4.3, 5.6, 6.0, 6.35, 6.7, 7.0, 7.3, 7.6, 7.9];
  for (let n = 15; n <= 20; n++) f[n] = 8.1 + (n - 15) * 0.2;
  f[21] = 9.43; f[22] = 9.77; f[23] = 10.1;
  for (let n = 24; n <= 27; n++) f[n] = 10.35 + (n - 24) * 0.25;
  f[28] = 11.4; f[29] = 11.7; f[30] = 12.0;
  for (let n = 31; n <= 42; n++) f[n] = 12.2 + (n - 31) * 0.2;
  for (let n = 43; n <= 102; n++) f[n] = 15.8 + (n - 43) * 0.03;
  f[103] = 17.6;
  return f.map(x => +x.toFixed(3));
})();
export const NMAX = 103;
export const STRAIN = 4.8; // 7回目に力み始める
export const CUT = { room: 5.6, city: 8.3, earth: 10.35, moon: 14.4, solar: 15.8, sun: F[51], cosmos: 17.6, end: 21.6 };
export const NOTE1 = [4.8, 6.2], NOTE2 = [19.6, 21.5];
export const STAMPS = [[10, '手のひら', 0.95], [14, '人の身長', 0.95], [20, '30階建てビル', 0.95], [23, 'スカイツリー超え', 0.95],
  [27, 'エベレスト超え', 0.9], [30, '宇宙に到達', 1.15], [42, '月に届く', 1.3], [51, '太陽に届く', 1.3], [103, '宇宙の大きさを超える', 1.8]];

// 時刻 t で折り終えた回数（整数）
export function foldsAt(t) { let n = 0; for (let i = 1; i <= NMAX; i++) if (t >= F[i]) n = i; return n; }
// なめらかな回数（n回目は F[n] から短い時間で n-1 → n に伸びる）。n≥8 の柱用
export function nSmooth(t) {
  const n = foldsAt(t);
  if (n >= NMAX) return NMAX;
  const a = F[n + 1] - Math.min(0.18, (F[n + 1] - F[n]) * 0.7), k = Math.min(1, Math.max(0, (t - a) / (F[n + 1] - a)));
  return n + k * k * (3 - 2 * k);
}
// 厚さ（mm）
export const mm = n => 0.1 * 2 ** n;
