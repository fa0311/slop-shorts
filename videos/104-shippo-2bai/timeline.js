// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 23.0;
export const SIT = 1.3;
// PRAISE[n-1] = n回目の「いい子！」
export const PRAISE = [1.8, 3.0, 4.1, 5.1, 6.0, 6.9, 7.6, 8.7, 9.4, 10.1, 11.0, 11.7];
export const OSUWARI2 = 8.1, RESIT = 8.35;
export const CUT = { sky: 9.4, space: 11.7, quiet: 13.6, end: DUR };
// 落ち：bad「わるい子」、stop しっぽが止まる、good「いい子！」、on しっぽが動く
export const FALLS = [
  { bad: 14.4, stop: 14.6, good: 15.6, on: 15.7, badTo: 15.2, goodTo: 16.4, badText: '…わるい子', goodText: 'うそ！いい子！' },
  { bad: 17.0, stop: 17.1, good: 17.9, on: 18.0, badTo: 17.6, goodTo: 18.5, badText: 'わるい子', goodText: 'いい子！' },
  { bad: 19.2, stop: 19.3, good: 20.1, on: 20.2, badTo: 19.8, goodTo: 20.7, badText: 'わるい子', goodText: 'いい子！' },
];
export const FALL_G = 2.6; // 落ちる深さ = FALL_G × (落ちている秒)^2
export const STAMPS = [[3, '扇風機'], [5, 'ハチドリの羽'], [8, '蚊の羽']];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// 時刻 t までにほめた回数（落ちの「いい子！」も数える）
export function praiseCount(t) {
  let n = 0; for (const p of PRAISE) if (t >= p) n++;
  for (const f of FALLS) if (t >= f.good) n++;
  return n;
}
// しっぽが止まっているか
export const stopped = t => FALLS.some(f => t >= f.stop && t < f.on);
// しっぽの1秒あたりの回数
export const wagRate = t => (stopped(t) ? 0 : 2 * 2 ** praiseCount(t));
// 数字が変わった時刻
export function changeAt(t) {
  let c = -9; for (const p of PRAISE) if (t >= p) c = p;
  for (const f of FALLS) { if (t >= f.stop) c = f.stop; if (t >= f.on) c = f.on; }
  return c;
}
// 落ちの上下（0 が元の高さ、負が下）
export function fallOffset(t) {
  for (const f of FALLS) {
    if (t >= f.stop && t < f.on) return -FALL_G * (t - f.stop) ** 2;
    if (t >= f.on && t < f.on + 0.9) return -FALL_G * (f.on - f.stop) ** 2 * (1 - sstep(f.on, f.on + 0.9, t));
  }
  return 0;
}
