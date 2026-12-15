// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
// 全部の動きは DUR 秒の周期。t は DUR で割った余りで使う。
export const FPS = 30, DUR = 20.0;
export const T = {
  pour0: 0.3, pour1: 2.4, lower0: 2.4, lower1: 3.2, lid0: 2.7, lid1: 3.0,
  open0: 14.0, open1: 14.4, empty: 16.0,
  out0: 17.6, out1: 18.0, in0: 18.1, in1: 18.5,
  lift0: 19.0, lift1: 19.9,
  go: 7.0, bump: 9.6, turnEnd: 10.6, backEnd: 13.5, turn2End: 14.5,
};
// 題名：つなぎ目をまたいで TITLE_IN 秒〜（次の周の）TITLE_OUT 秒
export const TITLE_IN = 18.8, TITLE_OUT = 1.7;
export const BLINKS = [4.0, 9.0];
// カメラの向き（0 で北、右回り）
export const camYaw = t => 2 * Math.PI * t / DUR - 0.15 * Math.sin(2 * Math.PI * t / 5);
