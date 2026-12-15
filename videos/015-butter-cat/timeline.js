// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 20.0;
export const T = {
  title: 1.8, header: 1.45,
  drop1: 2.0, land1: 2.6, stamp1: 2.7,
  exp2: 4.5, drop2: 4.9, land2: 5.6, stamp2: 5.7,
  exp3: 7.0, drop3: 7.3, hover: 7.77, spin0: 7.8, spin1: 8.6, stamp3: 8.1,
  gen: 10.0, walk0: 10.2, walk1: 10.9, attach: 11.0, bulb: 12.0, maxW: 13.5,
  plant: 14.0, stamp4: 15.0, cityOn0: 15.2, cityOn1: 16.4,
  end: 17.0, stop: 17.1, bites: [17.5, 17.8, 18.1], eatEnd: 18.3,
  rowsStop0: 18.3, rowsStop1: 19.4, cityOff0: 18.4, cityOff1: 19.6, note0: 18.0, note1: 19.8,
  fadeAt: 20.0,
};
export const G = 4; // 落下：y = y0 - G*tau^2
export const FLOAT = 0.55; // 床から 30cm（人物 3.1 = 170cm）
// 回転数（回/秒）と積算回転数（回）
const L20 = Math.log(20);
export function rate(t) {
  if (t < T.spin0) return 0;
  if (t < T.spin1) return (t - T.spin0) / (T.spin1 - T.spin0);
  if (t < T.gen) return 1;
  if (t < T.plant) return 20 ** ((t - T.gen) / 4);
  return 20;
}
const R1 = 0.5 * (T.spin1 - T.spin0), R2 = R1 + (T.gen - T.spin1), R3 = R2 + (4 / L20) * 19;
export function rev(t) {
  if (t < T.spin0) return 0;
  if (t < T.spin1) { const u = t - T.spin0; return 0.5 * u * u / (T.spin1 - T.spin0); }
  if (t < T.gen) return R1 + (t - T.spin1);
  if (t < T.plant) return R2 + (4 / L20) * (20 ** ((t - T.gen) / 4) - 1);
  return R3 + 20 * (t - T.plant);
}
// 発電（W）
export function watts(t) {
  if (t < T.bulb) return 0;
  if (t < T.maxW) return 100 * 1e5 ** ((t - T.bulb) / (T.maxW - T.bulb));
  return 1e7;
}
export const STAMPS = [[T.stamp1, '足から'], [T.stamp2, 'バター面から'], [T.stamp3, '着地できない', 1.5], [T.stamp4, '猫力発電', 1.5]];
export const NOTE = '食べられちゃった！';
