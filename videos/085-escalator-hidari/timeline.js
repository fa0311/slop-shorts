// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

export const T = {
  title: 1.9,                 // 題名が消える
  platform: 4.6,              // B ホーム
  stairs: 7.6,                // C 階段と改札
  town: 10.6,                 // D 町（上空）
  other: 11.6,                // となりの駅の列が伸び始める
  merge: 13.6,                // 交差点で合流
  back: 15.2,                 // E エスカレーターに戻る
  dash: 16.2,                 // 子どもが走ってくる
  hop: 17.2,                  // 右にひょいと乗る
  poster: 21.0,               // 貼り紙が大きく映る
};

// エスカレーターの段の速さ（水平）と、上りの長さ（水平）
export const P = 0.72, V = 3.2, H_TOP = 16 * P;
// 子どもが乗る段の鼻先と、上に着く時刻
const n0 = V * T.hop - P * Math.floor(V * T.hop / P);
export const CHILD_N0 = n0;
export const ARRIVE = T.hop + (H_TOP - n0) / V;

const range = (a, b, k) => Array.from({ length: k }, (_, i) => a + (b - a) * i / (k - 1));
// A：乗り口の後ろに並ぶ5人
export const POP_A = [2.0, 2.4, 2.8, 3.2, 3.6];
// B：電車から降りて列の後ろに付く 28人（着いた時刻）
export const JOIN_B = range(4.9, 7.2, 28);
// C・D：列の先が伸びる間のポッ
export const POP_C = range(7.8, 10.35, 18);
export const POP_D = range(10.8, 13.4, 22);
export const POPS = [...POP_A, ...JOIN_B, ...POP_C, ...POP_D];
export const lastPop = t => { let p = -9; for (const x of POPS) if (x <= t) p = x; if (t >= T.merge) p = Math.max(p, T.merge); return p; };

const cnt = (arr, t) => arr.filter(x => x <= t).length;
const lin = (a, b, t) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// 左の列の長さ（m）
export function lenM(t) {
  if (t < T.platform) return 0.6 * cnt(POP_A, t);
  if (t < T.stairs) return 3 + 0.6 * cnt(JOIN_B, t);
  if (t < T.town) return 19.8 + (120 - 19.8) * lin(T.stairs + 0.2, 10.4, t);
  if (t < T.merge) return 120 + (2100 - 120) * lin(T.town + 0.2, T.merge, t) ** 1.6;
  if (t < T.back) return 4000;
  return 4000 + 200 * lin(T.back, ARRIVE, t);
}
// 表示：1000m 未満は m、それ以上は km（小数1桁）
export function lenText(t) {
  const m = lenM(t);
  if (m < 10) return { num: String(Math.round(m * 10) / 10), unit: 'm' };
  if (m < 1000) return { num: String(Math.round(m)), unit: 'm' };
  return { num: (Math.floor(m / 100) / 10).toFixed(1), unit: 'km' };
}
