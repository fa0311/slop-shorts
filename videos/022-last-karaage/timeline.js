// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.2;
export const T = {
  title: 1.7, header: 1.45,
  aReach: 1.8, aStop: 2.6, look: 2.6, lookEnd: 2.9, aBack: 3.1, aBackEnd: 3.7,
  edaGo: 3.7, edaGrab: 4.1, edaUp: 4.5, edaEat: 5.0,
  bcReach: 5.6, bcStop: 6.4, bcBack: 7.9, bcBackEnd: 8.5,
  dReach: 8.7, dGrab: 9.3, dDrop: 9.9,
  skip: 11.0, phoneUp: 11.4, steamOff: 11.2, steamGone: 12.6, cold: 12.7,
  hour: 14.0, phoneDown: 14.4, creep: 14.2, creepEnd: 16.6,
  clerkIn: 17.4, clerkAt: 18.0, lift: 18.3, gone: 19.3,
  down: 20.8, downEnd: 21.2, order: 21.3, order2: 21.8,
};
// 経過の分（14.0秒からは「1時間」）
export function elapsed(t) {
  if (t >= T.hour) return { num: '1', unit: '時間', popAt: T.hour };
  if (t >= T.skip) return { num: '45', unit: '分', popAt: T.skip };
  const m = t < 2.0 ? 0 : Math.min(20, Math.floor(20 * (t - 2.0) / (T.dDrop - 2.0)));
  return { num: String(m), unit: '分', popAt: m === 20 ? T.dDrop : -9 };
}
export const BUB = {
  A: [[T.edaUp, 5.5, '…枝豆うまい']],
  B: [[6.6, 7.6, 'どうぞ']],
  C: [[7.0, 7.9, 'いやどうぞ']],
  D: [[9.6, 10.8, 'レモンもらうね']],
  clerk: [[17.6, 18.9, 'お下げしますね']],
  end0: [[T.order, DUR, '…すみません']],
  end1: [[T.order2, DUR, 'からあげ1つ']],
};
export const STAMPS = [[T.cold, '冷めた']];
