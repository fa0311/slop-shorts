export const FPS = 30, DUR = 10.0;
export const T = { bounces: [1.0, 3.0, 5.0, 7.0], punch: 7.5 };
// 2秒周期で跳ねる玉の高さ。時刻 t から直接求める
export const ballY = t => { const x = ((t + 1) % 2) / 2; return 1410 - 900 * 4 * x * (1 - x); };
