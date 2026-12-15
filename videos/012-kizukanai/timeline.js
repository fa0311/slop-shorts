// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 18.6;
export const T = {
  titleTo: 1.7, headerFrom: 1.45, counterFrom: 1.8, end: 18.4,
  // 男
  eat: 1.2, eatEnd: 15.4, pauseFrom: 11.0, pauseTo: 11.9, lookUp: 15.4, turnHead: 16.9,
  // 猫
  catFrom: 2.4, catTo: 4.2,
  // UFO と牛
  ufoIn: 4.4, ufoDown: 5.0, beamOn: 5.0, cowFrom: 5.2, cowTo: 6.6, beamOff: 6.6, ufoOut: 7.0,
  // 大将
  chefTurn: 4.8, chefEyes: 5.5, chefArms: 7.2, chefRun: 9.7, chefRunDur: 0.6,
  // 寿司の輪
  ringFrom: 7.2, ringTo: 9.4, gokFrom: 7.4, gokTo: 9.3, gokStep: 0.15,
  // 巨人
  giantFrom: 9.6, giantStop: 11.0, giantStep: 0.5,
  eyeIn: 11.0, eyeInEnd: 11.2, blink: 11.6, blinkDur: 0.2, eyeOut: 11.9, eyeOutEnd: 12.2,
  // 光の球
  ballFrom: 12.4, ballFull: 14.0, shadow: 13.2, white: 14.0, space: 14.4, whiteOut: 0.5,
  // 宇宙
  kappaFrom: 15.4, kappaTo: 17.8,
};
// 箸が口に着く時刻（1.2秒おき、15.4秒まで。11.0〜11.9秒は休む）
export const SLURPS = [];
for (let s = T.eat / 2; s < T.eatEnd; s += T.eat) if (s < T.pauseFrom || s > T.pauseTo) SLURPS.push(+s.toFixed(2));
// 巨人の足音（9.6〜11.0 を 0.5秒おき）
export const STEPS = [];
for (let s = T.giantFrom; s < T.giantStop - 1e-6; s += T.giantStep) STEPS.push(+s.toFixed(2));
export const BUBBLES_MAN = [[2.0, 2.9, 'うまっ'], [6.0, 6.9, 'ずるずる'], [8.2, 9.2, '麺かため最高'], [11.1, 11.9, 'ネギ多いな'], [13.0, 13.9, 'ずるずる'], [15.6, 16.8, '替え玉ください'], [17.0, 18.3, '…大将？']];
export const BUBBLES_CHEF = [[9.7, 10.3, 'ひぃっ']];
// 寿司の輪の半径（7.2〜9.4秒で 4→70）。8秒台に輪が窓に収まるよう、はじめはゆっくり、終わりに一気に広がる
const RK = t => Math.max(0, (t - T.ringFrom) / (T.ringTo - T.ringFrom));
export const ringR = t => 4 + 66 * RK(t) ** 4;
// 半径が d に届く時刻（ビルの上が飛ぶ時刻）
export const ringT = d => T.ringFrom + (T.ringTo - T.ringFrom) * ((Math.max(d, 4) - 4) / 66) ** 0.25;
// 光の球の半径（12.4〜14.0秒で 2→220）
export const ballR = t => 2 * 110 ** Math.min(1, Math.max(0, (t - T.ballFrom) / (T.ballFull - T.ballFrom)));
