// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 23.0;

export const T = {
  titleEnd: 1.8,
  // A（最初の犯人）
  aWalk: 0.0, aDoor: 1.6, aIn: 2.3, aOut: 2.8, aSpot: 3.4,
  e1: 3.5,
  // B（赤テープの傘の持ち主）
  bOut: 4.3, bSpot: 4.95, bLookDown: 5.0, bLook: 5.3, bLookEnd: 6.0,
  e2: 6.1,
  // 3〜5本目（本屋・パン屋・銭湯）
  e3: 6.9, e4: 7.5, e5: 8.1,
  // 引き：30本 → 400本 → 真上から 2000本
  n30: 10.3, n400: 12.4, top: 12.4, n2000: 15.0,
  // 最初のコンビニへ戻る
  back: 15.3, cWalk: 15.3, e2001: 16.5,
  aOut2: 16.9, aSpot2: 17.45, aLookDown: 17.5, aLookC: 17.8, aFlat: 18.15,
  // 晴れる
  sun: 19.9, close: 20.2, hare: 20.5, end: 22.7,
};

// 本数の決まり：
// 1本目 e1、2本目 e2、3〜5本目 e3〜e5。
// 6本目以降は「5本(e5) → 30本(10.3) → 400本(12.4) → 2000本(15.0)」の各区間で等比に増える。
// k 本目の時刻は t = t0 + (t1 - t0) × ln(k / n0) / ln(n1 / n0)。2001本目は e2001。
const SEG = [[T.e5, 5], [T.n30, 30], [T.n400, 400], [T.n2000, 2000]];
export const NCROWD = 2000;
export const E = [T.e1, T.e2, T.e3, T.e4, T.e5];
for (let k = 6; k <= NCROWD; k++) {
  let i = 0; while (k > SEG[i + 1][1]) i++;
  const [t0, n0] = SEG[i], [t1, n1] = SEG[i + 1];
  E.push(t0 + (t1 - t0) * Math.log(k / n0) / Math.log(n1 / n0));
}
E.push(T.e2001);
// 時刻 t までに盗まれた本数
export function count(t) { let n = 0; while (n < E.length && E[n] <= t) n++; return n; }
