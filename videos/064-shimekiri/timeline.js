// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 22.5;
export const T = {
  title: 1.8,
  d20: 5.0, d10: 8.0, d3: 10.8, d1: 13.2,
  glance0: 10.9, glance1: 11.5, video: 11.6,
  turn0: 14.6, turn1: 15.6, today: 15.8,
  type0: 16.6, type1: 19.2,
  hand: 19.2, take: 19.7, nod0: 19.8, nod1: 20.2, back0: 20.2, back1: 20.6,
  next: 20.9, zoom0: 21.2, zoom1: 22.2, end: 22.5,
};
// 人影の z（奥が −）
export const ZK = [[0, -118], [1.8, -113], [5.0, -92], [8.0, -58], [10.8, -16], [13.2, -1.9]];
export function shadowZ(t) {
  if (t <= ZK[0][0]) return ZK[0][1];
  for (let i = 1; i < ZK.length; i++) if (t <= ZK[i][0]) { const [a, za] = ZK[i - 1], [b, zb] = ZK[i]; return za + (zb - za) * (t - a) / (b - a); }
  return ZK[ZK.length - 1][1];
}
// 歩数（整数を越える時刻が足音）
export const steps = t => { const u = Math.min(t, T.d1); return 1.3 * u + 0.06 * u * u; };
export const STEP_TIMES = (() => { const out = []; for (let k = 1; k <= Math.floor(steps(T.d1)); k++) { let lo = 0, hi = T.d1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (steps(m) < k) lo = m; else hi = m; } out.push(hi); } return out; })();
// 天井の電灯の z
export const LIGHTS = Array.from({ length: 14 }, (_, i) => -106 + i * 8);
// 次の人影の足音
export const NEXT_STEPS = Array.from({ length: 4 }, (_, i) => T.next + 0.1 + i * 0.45);
// 日数
export function days(t) {
  if (t < T.d20) return 30; if (t < T.d10) return 20; if (t < T.d3) return 10; if (t < T.d1) return 3; if (t < T.today) return 1; return 0;
}
export const DAY_CHANGES = [T.title, T.d20, T.d10, T.d3, T.d1, T.today];
