// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.0;
// LAP_T[i] = (i+1)周目が始まる時刻
export const LAP_T = [0, 1.6, 2.6, 3.4, 4.0, 4.6, 5.1, 5.6, 6.0, 6.4, 6.8, 7.2, 7.6, 8.4, 9.2, 10.0, 10.8,
  11.6, 12.1, 12.6, 13.1, 13.6, 14.1, 14.6, 15.1, 15.6, 16.1, 16.5, 16.75, 17.0, 17.2, 17.4, 17.6];
export const CUT = { city: 7.6, earth: 11.6, light: 17.6, end: 19.2, grab: 21.4, reveal: 22.4 };
export const REACH_T = [1.6, 2.6, 3.4, 4.0, 4.6];
export const EXTRA_HIT = [6.0, 6.8];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function lapAt(t) { let n = 1; for (let i = 0; i < LAP_T.length; i++) if (t >= LAP_T[i]) n = i + 1; return n; }
export function lapPhase(t) {
  const T = LAP_T, m = T.length - 1;
  if (t >= T[m]) return m + (t - T[m]) / 0.2;
  let i = 0; while (t >= T[i + 1]) i++;
  return i + (t - T[i]) / (T[i + 1] - T[i]);
}
export const speedKmh = n => 0.15 * 2 ** n;
export const STAMPS = [[6, 'ジョギング'], [8, '原付'], [10, '高速なら免停'], [13, '音速突破'],
  [16, 'ライフル弾の3倍'], [18, 'ロケット超え'], [20, '太陽系を脱出できる'], [33, '光速']];
// 街の輪の半径
export const K2 = Math.log(20) / 4;
export const R2 = t => 3 * Math.exp(K2 * (t - CUT.city));
// 宇宙の輪の半径
export function R3(t) {
  if (t < 14.0) return lerp(11, 17, sstep(11.6, 14.0, t));
  if (t < 16.4) return 17 * Math.exp(Math.log(44 / 17) * (t - 14.0) / 2.4);
  return lerp(44, 70, clamp((t - 16.4) / 1.2));
}
export const MOON_R = 36, MOON_SIZE = 2.6;
export const MOON_HIT = (() => { let a = 14, b = 16.4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (R3(m) < MOON_R - MOON_SIZE) a = m; else b = m; } return a; })();
