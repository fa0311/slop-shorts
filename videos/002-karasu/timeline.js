export const FPS = 30, DUR = 16.0;
export const T = {
  titleTo: 1.7, headerFrom: 1.45,
  rowStart: 0.3, rowStep: 0.05, rowFade: 0.2,
  countFrom: 2.0, countTo: 12.0, redFrom: 9.0,
  swayAmp: 6, swayPeriod: 4, pulseScale: 1.03, pulseDur: 0.15,
  alarm: [9.0, 10.0, 11.0], alarmDur: 0.15,
  stamps: [[5.0, 'ヒント：右のほう'], [8.0, 'まだ？']],
  answer: 12.0, shima: 13.5, trombone: 13.6,
  ringFrom: 200, ringTo: 52, ringDur: 0.25, dim: 0.25,
  endFade: 0.35, // 動画の終わりの暗転（台本にはない。静止の検査に通すため）
};
// 秒読みのチーン（2.0、3.0、…、11.0）。秒が変わる瞬間でもある
export const TICKS = Array.from({ length: 10 }, (_, i) => T.countFrom + i);
// 格子
export const G = { cols: 13, rows: 17, x0: 84, y0: 495, dx: 76, dy: 70, karasu: [10, 12], shima: [2, 5] };
