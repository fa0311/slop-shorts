// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const T = {
  title: 1.7, run0: 1.7, run1: 3.7, stall: 4.0, lens: 4.0, squint: 6.4,
  cups0: 9.0, cups1: 10.5, day0: 10.0, day1: 15.0, dayPeriod: 1.0,
  beard0: 11.0, beard1: 12.5, web0: 12.5, web1: 13.8, skel0: 13.8, skel1: 14.6, skelHit: 14.2,
  done: 15.0, blue: 18.0, armDown0: 18.2, armDown1: 19.2, off: 19.8, zero: 20.2, rush: 21.5, rushEnd: 21.8,
};
// 9 が1個増える時刻（NINES[k-1] で k 個目）
export const NINES = [4.8, 5.6, 6.4, 7.2, 8.0, 8.8, 10.4, 12.0, 13.6];
export const ninesAt = t => NINES.filter(x => t >= x).length;
// 残り時間
export const ETA = [[1.7, 'あと1分'], [5.6, 'あと3時間'], [7.2, '計算中…'], [8.4, 'あと2億年']];
export const etaAt = t => { let s = ''; for (const [a, v] of ETA) if (t >= a) s = v; return s; };
// 待ち時間の丸札
export const WAIT = [[9.0, '5', '分'], [10.5, '3', '日'], [12.0, '40', '年'], [13.5, '900', '年']];
export const N_CUPS = 12;
