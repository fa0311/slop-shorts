// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 22.0;
export const T = {
  title: 1.7, intro: 2.0,
  wind: 2.7, windEnd: 3.9, leaf: 2.8, leafEnd: 4.5,
  bell: 5.05, bellEnd: 6.6,
  glow: 7.35, birds: 7.6, birdsEnd: 9.2,
  pillar: 9.75, clouds: 9.9, cloudsEnd: 10.8, miko2: 10.1, miko2End: 10.9,
  dragon: 12.8, miko10: 12.8, miko10End: 13.3,
  camBack: 15.6, camBackEnd: 15.9, lift: 15.7, liftEnd: 16.0, drop: 16.0, thud: 16.35, dark: 16.4,
  door: 17.7, doorEnd: 18.0, arm: 18.0, armEnd: 18.6, step: 17.9, stepEnd: 18.5,
  reach: 18.5, take: 18.9, retract: 19.0, retractEnd: 19.4, close: 19.4,
};
// 投げる時刻と、箱に入る時刻（投げてから 0.4秒）
export const THROWS = [2.25, 4.6, 6.9, 9.3, 12.3];
export const FLIGHT = 0.4;
export const AMOUNTS = [1, 5, 100, 1000, 10000, 1000000];
export const AMOUNT_AT = [...THROWS, T.lift];
export const TAIKO = [13.0, 13.4, 13.8, 14.2, 14.6, 15.0, 15.4];
export const FIREWORKS = [13.2, 13.9, 14.5, 15.1];
export const STAMPS = [[THROWS[0] + FLIGHT, 'チャリン'], [T.bell, 'ご縁'], [T.thud, 'ドサッ']];
