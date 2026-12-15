// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.5;
export const NT = 6, T0 = 1.6, GAP = 2.5;
export const TS = Array.from({ length: NT }, (_, i) => T0 + GAP * i);     // 各投の開始
export const REL = 0.3;                                                    // 放す（τ）
export const CLOSE = 0.85;                                                 // 寄りに切り替える（τ）
// 紙の進み具合 u（放してからの経過 a）：0.6秒で 0.8、そこから 0.4秒で 0.97（ため）、以後 1秒に 1.33
export const RATE = 0.8 / 0.6;
export function uOf(a) {
  if (a < 0) return 0;
  if (a < 0.6) return 0.8 * a / 0.6;
  if (a < 1.0) return 0.8 + 0.17 * (a - 0.6) / 0.4;
  return 0.97 + RATE * (a - 1.0);
}
export const E_OFF = REL + 1.0 + 0.03 / RATE;                              // u=1 になる τ
export const E = TS.map(ts => ts + E_OFF);                                 // 決まる時刻
export const T = {
  titleEnd: 1.7, header: 1.45,
  stand: 16.6, walk0: 17.0, walk1: 18.4,
  pick: 18.8, lidOpen0: 19.0, lidOpen1: 19.4, drop: 19.6, stick: 20.6,
  endCam: 20.7, flat: 20.8, hop: 21.0, hopEnd: 21.4, stamp: 21.0,
  fade: 22.5,
};
