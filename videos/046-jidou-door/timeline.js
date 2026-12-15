// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.5;
export const T = {
  titleEnd: 1.8, header: 1.45,
  // 前の客
  c0Door: 1.0, c0In: 2.0, c0Shelf: 2.6,
  // 挑戦の開始（1〜8回目）
  tries: [3.0, 5.6, 7.0, 9.9, 11.3, 12.7, 14.3, 18.45],
  // 1回目
  step0: 3.0, step1: 3.5, back0: 4.3, back1: 4.6, fwd0: 4.75, fwd1: 5.05,
  // 3回目のジャンプ（各 0.4秒）
  jumps: [7.05, 7.5, 7.95], jumpLen: 0.4,
  // 猫
  cat0: 8.2, cat1: 9.9, catMeow: 8.4, dash0: 9.15, hit1: 9.45, hitBack: 9.8,
  // 行列
  qIn: 9.9, qGap: 0.42, qWalk: 1.0,
  // 7回目
  gather0: 14.3, gather1: 14.9, lift1: 15.5, tilt1: 16.0,
  // 落ち葉
  leaf0: 16.3, leafSensor: 17.5, chime: 17.55, chime2: 17.95,
  drop: 17.7, dropLand: 18.0, rush0: 17.8, rushGap: 0.06, rushLen: 0.9,
  up0: 18.1, up1: 18.45, run1: 19.0, hit2: 19.0,
  // 落ち
  endCam: 19.3, wave: 19.6, flat: 20.0, stamp: 20.3, stampLen: 2.0,
};
// ドアが開いている区間 [開き始め, 閉じ始め]
export const DOOR = [[0.8, 2.4], [8.75, 9.15], [17.6, 18.7]];
// センサーの赤い点が光る区間
export const DOT = [[0.6, 2.4], [8.6, 9.15], [17.5, 18.7]];
export const DOOR_MOVE = 0.3;
