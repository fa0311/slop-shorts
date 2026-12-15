// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 18.6;
// 秒読みの数字が変わる時刻。COUNT[i] で数字は 10 - i
export const COUNT = [1.8, 2.6, 3.4, 4.2, 5.0, 5.8, 6.6, 7.4, 8.2, 9.0];
export const T = {
  title: 1.8, header: 1.5, headerEnd: 18.4,
  pad1: 4.2, // 場面P（1回目）
  towerFrom: 5.8, towerTo: 7.0,
  k2: 7.4, // 場面K（2回目）
  hold: 9.2, // 「待って」。ここから11.6秒まで「1」で止まり、赤く点滅
  resume: 10.9, // 主任がうなずく。止めていた音が戻る
  launch: 11.6, // 場面P（2回目）。0
  shakeEnd: 13.0,
  top: 13.6, topEnd: 14.2, land: 14.8,
  k3: 15.0, // 場面K（3回目）
  end: 18.4,
};
// 食パン1号機の高さ（穴から出た量の、元の位置からの増え）
export const RISE = 0.75, LAND = 0.45, BOUNCE = 0.08;
export function breadH(t) {
  if (t < T.launch) return 0;
  if (t < T.top) { const u = (t - T.launch) / (T.top - T.launch); return RISE * (1 - (1 - u) ** 3); }
  if (t < T.topEnd) return RISE;
  if (t < T.land) { const k = (t - T.topEnd) / (T.land - T.topEnd); return RISE - (RISE - LAND) * k * k; }
  // 0.08 だけ1回はねる（0.3秒）
  const k = (t - T.land) / 0.3;
  return LAND + (k < 1 ? BOUNCE * 4 * k * (1 - k) : 0);
}
// 秒読みの残り（10〜1、11.6秒からは 0）
export function countAt(t) { if (t >= T.launch) return 0; let n = 0; for (const c of COUNT) if (t >= c) n++; return 11 - n; }
// 字幕
export const BUB_CHIEF = [[2.0, 3.2, 'ヒーター点火'], [10.9, 11.5, '続行だ'], [15.2, 16.4, '成功だ…！']];
export const BUB_RIGHT = [[3.4, 4.1, '点火 確認'], [7.6, 8.6, '耳 異常なし']];
export const BUB_LEFT = [[9.2, 9.9, '待って！'], [10.0, 10.8, 'ジャムがない']];
export const STAMPS = [[4.4, '焼き色 正常', 1.2], [5.9, '整備塔 切り離し', 1.3], [11.7, 'リフトオフ', 1.0], [13.6, '最高高度 12cm', 1.2]];
export const BIG = [[15.4, 17.0, '成功', 'joy']];
export const NOTE = { text: '※2枚目は引っかかりました', from: 17.2, to: 18.4 };
