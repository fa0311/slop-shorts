// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.5;
export const T = {
  title: 1.7, del0: 4.3, shock: 4.5, sweat0: 4.6, stop: 11.9,
  zoom0: 12.4, zoom1: 13.2, wave1: 15.0,
  stand: 15.0, ring0: 15.0, ring1: 15.9, bub0: 15.4, bub1: 17.2, backup: 17.4,
  sit: 18.3, fall0: 18.8, fall1: 19.35, trombone: 19.6,
};
export const N = 240, COLS = 20, ROWS = 12;
// 打つ文。bad は赤くする文字の位置。res は Enter のあとに出る行
export const CMDS = [
  { text: 'DELETE FROM users;', bad: [], t0: 1.7, t1: 3.5, enter: 3.8, res: '実行中…', col: '#ffd33d' },
  { text: 'ROLBACK;', bad: [3], t0: 5.9, t1: 6.8, enter: 7.0, res: 'エラー', col: '#ff4d4f' },
  { text: 'ROLLBAK;', bad: [6], t0: 7.6, t1: 8.4, enter: 8.6, res: 'エラー', col: '#ff4d4f' },
  { text: 'ROLLBACK:', bad: [8], t0: 9.2, t1: 9.85, enter: 10.0, res: 'エラー', col: '#ff4d4f' },
  { text: 'たすけて', bad: [], t0: 10.25, t1: 10.6, enter: 10.8, res: 'エラー', col: '#ff4d4f' },
  { text: 'ROLLBACK;', bad: [], t0: 11.0, t1: 11.7, enter: 11.9, res: 'OK', col: '#3dff6a' },
];
export const ENTERS = CMDS.map(c => c.enter);
export const ERRORS = CMDS.slice(1, 5).map(c => c.enter);
// 打った文字数
export const typed = (c, t) => (t < c.t0 ? -1 : Math.min(c.text.length, Math.floor((t - c.t0) / ((c.t1 - c.t0) / c.text.length)) + 1));
export const keyTimes = () => CMDS.flatMap(c => [...c.text].map((_, i) => c.t0 + i * (c.t1 - c.t0) / c.text.length));
// 消えた人数 D(t)（直線でつなぐ）
export const DEL = [[4.3, 0], [5.3, 8], [7.0, 60], [8.6, 120], [10.0, 180], [10.8, 220], [11.9, 239]];
export function deleted(t) {
  if (t <= DEL[0][0]) return 0;
  for (let k = 1; k < DEL.length; k++) {
    const [ta, a] = DEL[k - 1], [tb, b] = DEL[k];
    if (t < tb) return a + (b - a) * (t - ta) / (tb - ta);
  }
  return DEL[DEL.length - 1][1];
}
// i 番目の人が消える時刻（D が i+1 になる時刻）。消えない人は Infinity
export function delTime(i) {
  const v = i + 1;
  for (let k = 1; k < DEL.length; k++) {
    const [ta, a] = DEL[k - 1], [tb, b] = DEL[k];
    if (v <= b) return ta + (tb - ta) * (v - a) / (b - a);
  }
  return Infinity;
}
export const remaining = t => N - Math.floor(deleted(t) + 1e-9);
