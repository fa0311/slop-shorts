// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const T = {
  titleEnd: 1.7, header: 1.45,
  zoom0: 1.6, in: 3.0,
  cd1: [3.4, 4.6, 5.8], swap1: 7.0, run1: 7.15, swap1End: 7.6, green1: 7.4,
  out1: 7.8, in1: 8.6,
  blink0: 9.6, stampBlink: 10.0, out2: 11.6, in2: 12.3, blinkEnd: 13.0,
  back2: 13.3, btn0: 13.5, press0: 13.6, press1: 14.5,
  alarm0: 14.6, cd2: [14.6, 15.1, 15.6], swap3: 16.1, green3: 16.4,
  night: 17.0, inNight: 18.0, climb1: 18.6, walk1: 19.1, drape1: 19.7,
  outEnd: 20.5, fadeEnd: 22.0,
};
// 1秒に何往復するか（点滅）と連打の回数
export const BLINK_HZ = 2, PRESS_HZ = 7;
// 緑の人が窓から横へずれている度合い（0：窓の前、1：横）
export function blinkOut(t) {
  if (t < T.blink0 || t >= T.blinkEnd) return 0;
  const c = -Math.cos(2 * Math.PI * BLINK_HZ * (t - T.blink0));
  const k = Math.min(1, Math.max(0, (c + 0.35) / 0.7)); return k * k * (3 - 2 * k);
}
// 灯の状態 { red, green }（0〜1）
export function lamp(t) {
  if (t < T.green1) return { red: 1, green: 0 };
  if (t < T.blink0) return { red: 0, green: 1 };
  if (t < T.blinkEnd) return { red: 0, green: 1 - blinkOut(t) };
  if (t < T.back2) return { red: 0, green: 0 };
  if (t < T.green3) return { red: 1, green: 0 };
  if (t < T.night) return { red: 0, green: 1 };
  return { red: 1, green: 0 };
}
