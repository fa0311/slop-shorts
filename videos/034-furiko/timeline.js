// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 24.0;
export const T = {
  titleEnd: 1.7,   // 題名が消え、持ち上げ始め
  lifted: 2.4,     // 持ち上げ終わり
  t0: 2.5,         // 板を抜く（振り始め）
  pullEnd: 2.8,    // 板が抜けきる
  wave: 7.5, alt: 12.5, chaos: 17.0,
  sync: 22.5,      // 全部そろう
  fade: 24.0,
};
export const N = 15, CYCLE = 20, AMP = 0.5, KAPPA = 5;
// i 本目は CYCLE 秒でちょうど (24+i) 往復
export const freq = i => (24 + i) / CYCLE;
export function angle(i, t) {
  if (t < T.titleEnd) return 0;
  if (t < T.t0) { const k = Math.min(1, Math.max(0, (t - T.titleEnd) / (T.lifted - T.titleEnd))); return AMP * k * k * (3 - 2 * k); }
  return AMP * Math.cos(2 * Math.PI * freq(i) * (t - T.t0));
}
// 振れの端に来る時刻（k=1,2,…）
export function turns(i) { const out = []; for (let k = 1; ; k++) { const t = T.t0 + k / (2 * freq(i)); if (t >= DUR) break; out.push(t); } return out; }
// ドレミの長音階で2オクターブ（261.6Hz から）
export const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24].map(n => 261.6 * 2 ** (n / 12));
