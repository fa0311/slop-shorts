// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 22.0;
export const T = {
  title: 1.7, reach: 1.0, reachEnd: 2.3, snap: 2.6, back: 2.9, backEnd: 3.3, mm: 3.6,
  tap: 4.6, eyes: 5.0, shake: 6.0, dryer: 7.4, vac: 8.9, vacLift: 9.25, vacOn: 9.4, vacLet: 9.6, vacDown: 10.3,
  walk: 10.6, away: 11.2,
  sneak1: 11.8, sneak1End: 12.4, look1: 12.7, zip1: 12.75, turnAway: 13.4,
  sneak2: 14.0, sneak2End: 14.6, look2: 14.8, zip2: 14.85,
  ret: 15.5, retEnd: 16.2, lift: 16.5, liftEnd: 17.3, flip: 17.4, flipEnd: 18.0, slip: 17.75, land: 18.6, trombone: 18.9, counterOff: 19.4,
};
export const TAPS = [4.8, 5.15, 5.5, 5.85];
export const SHAKES = [6.1, 6.35, 6.6, 6.85, 7.1];
export const STAMPS = [[T.snap, 'プチッ'], [4.8, 'トントン'], [7.5, 'ブオー'], [9.4, 'ズゴゴゴ'], [T.slip, 'つるん', 0.85], [T.land, 'べちゃ']];
