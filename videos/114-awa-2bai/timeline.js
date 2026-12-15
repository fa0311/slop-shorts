// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 26.6;
// RUB[n-1] = n回目にこすった時刻
export const RUB = [1.4, 2.6, 3.7, 4.6, 5.4, 6.2, 6.9, 7.6, 8.3, 9.2, 9.8, 10.4, 11.2, 11.7, 12.2, 12.7, 13.2,
  13.7, 14.15, 14.6, 15.5, 15.9, 16.3, 16.65, 17.0, 17.35];
export const CUT = { house: 9.2, town: 11.2, sky: 13.7, space: 15.5, quiet: 17.9, grope: 18.7, touch: 19.9, twist: 20.1, rain: 20.6, shine: 22.2, towel: 24.0, open: 25.1, end: DUR };
// 表の段（効果音を鳴らす回）
export const STEPS = [1, 6, 9, 12, 16, 20, 26];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// 時刻 t までにこすった回数
export function rubCount(t) { let n = 0; for (const r of RUB) if (t >= r) n++; return n; }
// こすりの進み（連続値）。n回目で n。26回のあとも同じ速さで進める
export function rubPhase(t) {
  if (t < RUB[0]) return t / RUB[0];
  const m = RUB.length - 1; if (t >= RUB[m]) return m + 1 + (t - RUB[m]) / 0.35;
  let i = 0; while (t >= RUB[i + 1]) i++;
  return i + 1 + (t - RUB[i]) / (RUB[i + 1] - RUB[i]);
}
// 回数ごとの値の表 tbl[n]（n=0..）を、n回目から 0.35秒かけて動かす
export function grow(t, tbl, dur = 0.35) {
  const n = rubCount(t); if (n === 0) return tbl[0];
  const a = tbl[Math.min(n - 1, tbl.length - 1)], b = tbl[Math.min(n, tbl.length - 1)];
  return lerp(a, b, sstep(RUB[n - 1], RUB[n - 1] + dur, t));
}
// 泡の倍率の表示
const BIG = { 14: '1.6万', 15: '3.3万', 16: '6万', 17: '13万', 18: '26万', 19: '52万', 20: '100万', 21: '210万', 22: '420万', 23: '840万', 24: '1700万', 25: '3400万', 26: '6700万' };
export const foamText = n => BIG[n] || String(2 ** n);
