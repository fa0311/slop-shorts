// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 19.0;
// 「はい」の時刻。HAI[n-1] = n回目
export const HAI = [1.8, 3.0, 4.0, 4.8, 5.5, 6.1, 6.6, 7.0, 7.4, 7.9, 8.4, 8.9, 9.4, 9.9, 10.4, 10.9, 11.4, 11.9, 12.4, 12.9];
export const T = {
  title: 1.8, header: 1.45, fast: 4.4, flame: 5.5, melt: 6.1,
  city: 7.4, earth: 10.4, star: 12.9, end: 14.9, flip: 17.2, flipEnd: 17.5,
};
export const temp = n => 20 * 2 ** n;
// 時刻 t までの「はい」の回数
export function haiAt(t) { let n = 0; for (const h of HAI) if (t >= h) n++; return n; }
// 小数の n（「はい」の時刻の間を直線で補間する）
export function haiCont(t) {
  if (t < HAI[0]) return t / HAI[0];
  for (let i = 0; i < HAI.length - 1; i++) if (t < HAI[i + 1]) return i + 1 + (t - HAI[i]) / (HAI[i + 1] - HAI[i]);
  return HAI.length;
}
// 光の球の半径
export const ballR = t => 2 * 1.6 ** (haiCont(t) - 8);
// 字幕
export const BUB_CLERK = [[1.0, 1.7, '温めますか？'], [2.4, 2.95, '温めますか？'], [3.5, 3.95, '温めますか？'], [4.45, 7.3, '温めますか？'], [15.3, 16.3, '温めますか？']];
export const BUB_CUST = [[1.8, 2.3, 'はい'], [3.0, 3.4, 'はい'], [4.0, 4.4, 'はい'], [4.8, 7.3, 'はいはいはい'], [16.4, 17.1, '…はい']];
export const STAMPS = [[3.0, 'ほかほか'], [4.0, '揚げ物の温度', 0.75], [5.5, 'ピザ窯超え', 1.0], [6.6, '鉄が溶ける', 0.75], [7.5, '太陽の表面超え'], [8.7, '雷より熱い'], [11.0, 'まだ「はい」'], [12.9, '太陽の中心超え', 0.9]];
export const NOTE = { text: '※地球は星になりました', from: 13.9, to: 14.8 };
export const LAST_HAI = 16.4, PUNCH = 17.5;
