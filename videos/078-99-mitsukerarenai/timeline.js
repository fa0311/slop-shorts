export const FPS = 30, DUR = 21.5;
export const T = {
  titleTo: 1.7, headerFrom: 1.45,
  rowStart: 0.3, rowStep: 0.05, rowFade: 0.2,
  // 1問目
  countFrom: 2.0, countTo: 12.0, redFrom: 9.0,
  alarm: [9.0, 10.0, 11.0],
  answer: 12.0,
  // 2問目
  q2: 13.5, q2RowStart: 13.6, count2From: 14.5, count2To: 19.5, red2From: 16.5,
  alarm2: [16.5, 17.5, 18.5],
  answer2: 19.5, nya: 19.9, walkFrom: 20.3, walkTo: 21.2,
  swayAmp: 6, swayPeriod: 4, pulseScale: 1.03, pulseDur: 0.15, alarmDur: 0.15,
  ringFrom: 200, ringTo: 52, ringDur: 0.25, dim: 0.25,
  endFade: 0.3, // 動画の終わりの暗転（静止の検査に通すため）
};
export const TICKS = Array.from({ length: 10 }, (_, i) => T.countFrom + i);
export const TICKS2 = Array.from({ length: 5 }, (_, i) => T.count2From + i);
// 格子
export const G = { cols: 13, rows: 17, x0: 84, y0: 495, dx: 76, dy: 70, neko: [9, 4], cat: [3, 12] };
