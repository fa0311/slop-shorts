// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.6;
// 皿を置く時刻（4枚目〜23枚目）。最初は3枚
export const PLACE = [1.8, 2.5, 3.2, 3.9, 5.4, 6.0, 6.6, 7.2, 7.8, 9.3, 9.9, 10.5, 12.0, 12.6, 13.2, 15.1, 15.7, 16.9, 17.3, 19.2];
export const N0 = 3, NMAX = 23, STEP = 0.14;
export const T = {
  title: 1.7, header: 1.45, counter: 1.8, end: 21.4,
  freeze1: 3.9, freeze1End: 5.4,
  fly1: 8.0, fly1Leave: 9.0, fly2: 20.3,
  sneeze: 10.8,
  quake: 13.4, quakeEnd: 15.0,
  table: 15.9,
  collapse: 17.4, outside: 18.4,
};
// 出来事ごとのゆれ [t0, A]
export const EVENTS = [[3.9, 0.42], [8.1, 0.5], [10.8, 0.58], [16.2, 0.5], [20.4, 0.3]];
// 出来事のゆれの速さ（1秒あたりの往復）と戻る速さ。台本は 0.9 と 1.6。NOTES.md 参照
export const EV_FREQ = 0.5, EV_DECAY = 1.0;
export const BUBBLES = [[4.0, 5.0, 'あぶなっ'], [10.7, 11.4, 'へくしっ']];
export const STAMPS = [[8.1, 'ハエ', 1.0], [13.5, '震度3', 1.2], [16.0, '机が先に限界', 0.8], [17.6, '店も限界', 0.7]];
export const NOTES = [['※倒れたのは店です', 18.6, 19.9], ['答え：倒れない', 20.4, 21.4]];

export function countAt(t) { let n = N0; for (const p of PLACE) if (t >= p) n++; return n; }
// タワー全体の傾き θ(t)（rad）
export function theta(t) {
  const n = countAt(t);
  let th = 0.008 * n * Math.sin(2 * Math.PI * 0.8 * t);
  for (const [t0, A] of EVENTS) { const u = t - t0; if (u > 0) th += A * Math.exp(-EV_DECAY * u) * Math.sin(2 * Math.PI * EV_FREQ * u); }
  if (t > T.quake && t < T.quakeEnd) { const u = t - T.quake; th += 0.55 * Math.sin(2 * Math.PI * 0.8 * u) * Math.sin(Math.PI * u / 1.6); }
  return th;
}
