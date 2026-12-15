// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
import { rng } from '../../lib/util.js';

export const FPS = 30, DUR = 23.0;
export const T = {
  titleEnd: 1.7,
  gWalk0: 0.2, gWalk1: 2.1, doorClose0: 2.0, doorClose1: 2.4,
  s1: 2.4, s2: 4.0, s3: 5.5,
  g4end: 8.0, g7start: 8.25, g7end: 9.2,
  wave0: 9.5, wave1: 11.3,
  fly0: 12.3, fly1: 14.6, car2a: 13.0, car2b: 14.4,
  cut1: 14.6, ext0: 14.9, extStep: 0.22, extLen: 0.25,
  stop: 17.4, door2: 17.4, gOut0: 17.5, gOut1: 18.3, gWave: 18.3,
  cut2: 19.3,
  dWalk0: 19.5, dWalk1: 20.2, lie0: 20.2, lie1: 20.6, lieCount: 20.45, look0: 20.6, look1: 21.2,
  door3close: 21.0,
};
// 吹き出し [開始, 終了, 文言, 話し手]。話し手は 'g'（おばあさん）か乗客の番号
export const YOUNG = 13, NEIGH = 12, OPP = 27 + 12;
export const BUBBLES = [
  [2.4, 3.2, 'どうぞ', YOUNG], [3.2, 4.0, 'いえいえ', 'g'],
  [4.0, 4.8, 'どうぞ', NEIGH], [4.8, 5.5, 'いえいえ', 'g'],
  [5.5, 6.2, 'どうぞ', OPP],
  [6.3, 7.0, 'どうぞ', YOUNG], [6.9, 7.6, 'いえいえ', NEIGH], [7.6, 8.3, 'どうぞ', OPP],
];

// ---- 車両の席 ----
export const CARS = 10, PITCH = 42, PER_SIDE = 27, PER_CAR = 54;
// 片側：3席＋7席×3＋3席。ドアは z=−16.6〜−14.6、−6.2〜−4.2、4.2〜6.2、14.6〜16.6
export const SEAT_Z = [];
for (const z of [-19.6, -18.4, -17.2]) SEAT_Z.push(z);
for (const z0 of [-14.0, -3.6, 6.8]) for (let k = 0; k < 7; k++) SEAT_Z.push(+(z0 + 1.2 * k).toFixed(2));
for (const z of [17.2, 18.4, 19.6]) SEAT_Z.push(z);
export const DOORS_Z = [-15.6, -5.2, 5.2, 15.6];
export const BENCH = [10, 16]; // 酔った会社員が寝る、左側の中央の7人がけ（席番号 10〜16）

// 乗客 i：車両 c、側 s（−1 左／+1 右）、席 j
export function seatOf(i) {
  const c = Math.floor(i / PER_CAR), r = i % PER_CAR, s = r < PER_SIDE ? -1 : 1, j = r % PER_SIDE;
  return { c, s, j, z: SEAT_Z[j] - PITCH * c };
}

// 立つ時刻
export const STAND = new Array(CARS * PER_CAR).fill(Infinity);
{
  STAND[YOUNG] = T.s1; STAND[NEIGH] = T.s2; STAND[OPP] = T.s3;
  const r = rng(71), rest = [];
  for (let i = 0; i < PER_CAR; i++) {
    if (isFinite(STAND[i])) continue;
    const { s, z } = seatOf(i);
    rest.push({ i, d: Math.abs(z + 0.6) + (s > 0 ? 0.9 : 0) + r() * 0.5 });
  }
  rest.sort((a, b) => a.d - b.d);
  const g4 = [6.8, 7.15, 7.55, T.g4end];
  rest.forEach((e, k) => {
    if (k < 4) STAND[e.i] = g4[k];
    else if (k < 11) STAND[e.i] = T.g7start + (k - 4) * (T.g7end - T.g7start) / 6;
    else STAND[e.i] = T.wave0 + (k - 11) * (T.wave1 - T.wave0) / (rest.length - 12);
  });
  // 2両目：1両目に近い端（z が大きい側）から
  for (let r2 = 0; r2 < PER_CAR; r2++) {
    const i = PER_CAR + r2, j = r2 % PER_SIDE, u = (20.2 - SEAT_Z[j]) / 40.4;
    STAND[i] = T.car2a + u * (T.car2b - T.car2a) + (r2 < PER_SIDE ? 0 : 0.04);
  }
  // 3〜10両目
  for (let c = 2; c < CARS; c++) for (let r2 = 0; r2 < PER_CAR; r2++) {
    const j = r2 % PER_SIDE, u = (20.2 - SEAT_Z[j]) / 40.4;
    STAND[c * PER_CAR + r2] = T.ext0 + (c - 2) * T.extStep + u * T.extLen;
  }
}
export const STAND_SORTED = STAND.filter(isFinite).sort((a, b) => a - b);
export function emptySeats(t) {
  let lo = 0, hi = STAND_SORTED.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (STAND_SORTED[m] <= t) lo = m + 1; else hi = m; }
  const lie = t >= T.lieCount;
  return { n: lo - (lie ? 7 : 0), last: Math.max(lo ? STAND_SORTED[lo - 1] : -9, lie ? T.lieCount : -9) };
}

// ---- 走行（外の景色のずれ）。速さの折れ線を積分する ----
const VK = [[0, 0], [2.4, 0], [6.4, 24], [T.cut1 - 0.6, 24], [T.stop, 0], [99, 0]];
export function offAt(t) {
  if (t >= T.cut2) return OFF3;
  let s = 0;
  for (let k = 0; k + 1 < VK.length; k++) {
    const [t0, v0] = VK[k], [t1, v1] = VK[k + 1];
    if (t <= t0) break;
    const te = Math.min(t, t1), vE = v0 + (v1 - v0) * (te - t0) / (t1 - t0);
    s += (v0 + vE) / 2 * (te - t0);
  }
  return s;
}
const OFF3 = 1000;
export const STATION2 = offAt(T.stop + 0.01), STATION3 = OFF3;
