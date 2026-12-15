// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const T = {
  titleTo: 2.0, header: 1.8,
  count0: 2.0, tick: 1.5, zero: 17.0,
  circle: 18.2, stamp: 18.3, stampDur: 2.6, fadeAt: 22.0,
  zoomIn: 17.5, zoomInEnd: 18.1, zoomOut: 19.9, zoomOutEnd: 20.5, // 正解の場面だけ A・B とも絵へ寄る
};
// B の変化（猫2匹、ソファが浮く、目、植物、水、宇宙）
export const CH = { cat2: 3.5, sofa: 5.0, eye: 6.5, plant: 8.0, water: 9.5, space: 11.0 };
export const CH_LIST = Object.values(CH);
// 秒読みの数：10 − floor((t − 2.0) / 1.5)、0 で止まる
export const countAt = t => Math.max(0, 10 - Math.floor((t - T.count0) / T.tick + 1e-6));
export const TICKS = Array.from({ length: 10 }, (_, k) => T.count0 + T.tick * (k + 1));
// 読み上げ（VOICEVOX:四国めたん）
const V = { voice: 'metan', speed: 1.25 };
export const VOICE = [
  [0.3, '間違いは、1つだけです', V],
  [17.3, '正解は', V],
  [18.3, '山の雪の形でした', V],
  [20.2, 'かんたんでしたね', V],
];
// 画面の割り付け（上からの px）
// 上 290px に題名と秒読み、残りを A・B で分ける（間に白い線 10px）
export const VP_A = [0, 290, 1080, 810], VP_B = [0, 1110, 1080, 810];
