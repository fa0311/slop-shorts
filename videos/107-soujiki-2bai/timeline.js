// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.0;
// STEP_T[n-1] = n段目が始まる時刻。吸う力は 2^n
export const STEP_T = [1.5, 2.7, 3.8, 4.8, 5.7, 6.5, 7.25, 7.95, 8.6, 9.2, 9.8, 10.4, 10.95, 11.5, 12.05, 12.55, 13.05, 13.55, 14.05, 14.55];
export const NUM = ['2', '4', '8', '16', '32', '64', '128', '256', '512', '1024', '2048', '4096', '8192', '1.6万', '3万', '6.6万', '13万', '26万', '52万', '100万'];
export const ST = n => STEP_T[n - 1];
export const STAMPS = [[1, 'ほこり'], [3, 'くつした、リモコン'], [5, 'カーテン、クッション'], [7, 'ソファ、冷蔵庫'], [9, '壁、屋根'], [12, 'となりの家、電柱、車'], [15, '雲'], [20, '月']];
export const T = {
  on: 0.9, press: [2.8, 3.1, 3.4],
  claw: 5.7, yawn: 7.3,
  dark: 13.0, moonA: 14.6, moonB: 15.2, moonC: 16.0,
  quiet: 16.2, end: 17.0,
  kirei: [17.6, 19.3], lamp: 19.7, zoom: 19.9, note: [20.3, 22.8], reveal: 21.9,
};
export function stepAt(t) { let n = 0; for (let i = 0; i < STEP_T.length; i++) if (t >= STEP_T[i]) n = i + 1; return n; }
