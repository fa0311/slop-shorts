// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.8;
export const T = {
  title: 1.7,
  inset1: 1.7, inset1End: 4.5,
  del0: 4.3,            // 共有の塔が上から消え始める
  collapse0: 7.6, collapseStep: 0.5, // 同僚 i の塔が崩れる時刻 = collapse0 + step*i
  fly0: 11.0, fly1: 13.2, flyDur: 1.3,
  boss0: 13.6, boss1: 14.7, bub0: 14.8, bub1: 16.6, freeze: 16.6,
  inset2: 17.2, inset2End: 19.8,
  back: 19.3,           // 箱が1個だけ戻る
  approach0: 19.9, approach1: 22.2, flat: 20.4,
};
// 打つ文。enter のあと res が出る
export const CMDS = [
  { text: 'git push --force', t0: 1.9, t1: 3.1, enter: 3.5, res: '+ main (forced update)' },
  { text: 'git reflog', t0: 17.5, t1: 18.1, enter: 18.3, res: '' },
];
export const typed = (c, t) => (t < c.t0 ? -1 : Math.min(c.text.length, Math.floor((t - c.t0) / ((c.t1 - c.t0) / c.text.length)) + 1));
export const keyTimes = () => CMDS.flatMap(c => [...c.text].map((_, i) => c.t0 + i * (c.t1 - c.t0) / c.text.length));

export const NCOL = 6;
export const collapseAt = i => T.collapse0 + T.collapseStep * i;
export const standAt = i => collapseAt(i) + 0.4;

// 消えたコミットの数 D(t)（直線でつなぐ）。3・12・47・128・300 は brief の数字
export const DEL = [[4.3, 0], [5.0, 3], [6.0, 12], [7.3, 47], [10.6, 113], [12.0, 128], [13.3, 300]];
export const POPS = [5.0, 6.0, 7.3, 12.0, 13.3];
export function deleted(t) {
  if (t <= DEL[0][0]) return 0;
  for (let k = 1; k < DEL.length; k++) {
    const [ta, a] = DEL[k - 1], [tb, b] = DEL[k];
    if (t < tb) return a + (b - a) * (t - ta) / (tb - ta);
  }
  return DEL[DEL.length - 1][1];
}
// D が v になる時刻
export function timeOf(v) {
  for (let k = 1; k < DEL.length; k++) {
    const [ta, a] = DEL[k - 1], [tb, b] = DEL[k];
    if (v <= b) return ta + (tb - ta) * (v - a) / (b - a);
  }
  return Infinity;
}
