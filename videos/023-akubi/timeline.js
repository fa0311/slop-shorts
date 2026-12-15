// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const YAWN = 1.2; // あくび1回の長さ
export const CUT = { online: 6.2, city: 9.4, earth: 13.4, station: 16.4, sleep: 18.6 };
export const T = {
  // 会議室：右端（i=5）から左へ
  table: [4.2, 3.8, 3.4, 3.0, 2.6, 1.6], // i=0（左端）〜5（右端）の開始時刻
  presenter: 4.6, drop: 4.9,
  camZoom: 5.6,
  // オンライン会議：左上の枠からの距離 × GRID_STEP
  grid0: 6.7, GRID_STEP: 0.35,
  // 街
  screen: 9.7, camSwing: 10.4, crowd0: 10.7, CROWD_K: 0.05, cityFull: 12.9,
  // 地球
  wave0: 13.6, wave1: 15.9, all: 15.2,
  // 宇宙
  astro: 17.2,
  // 落ち
  cat: 20.3, peek: 20.6, last: 21.3,
};
export const STAMPS = [[T.all, '全人類'], [17.4, '宇宙にもうつる'], [19.0, '猫にはうつらない', 1.2]];
export const TITLE = { from: 0, to: 1.7 }, HEADER = { from: 1.45, to: DUR };
export const gridAt = (c, r) => T.grid0 + T.GRID_STEP * Math.hypot(c, r);
// 0→1→0 のあくびの開き具合
const ss = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const yawnK = (t, t0) => ss(t0, t0 + 0.3, t) * (1 - ss(t0 + 0.9, t0 + YAWN, t));

// あくびした人数
export function count(t) {
  if (t >= T.last) return { num: '1', popAt: T.last };
  if (t >= T.all) return { num: '81億', popAt: T.all };
  if (t >= CUT.earth) {
    const k = Math.min(1, Math.max(0, (t - T.wave0) / (T.all - T.wave0))), v = 1e6 * 8100 ** k;
    return { v, popAt: T.wave0 + Math.floor((t - T.wave0) / 0.1) * 0.1 };
  }
  if (t >= CUT.city) {
    const k = Math.min(1, Math.max(0, (t - T.crowd0) / (T.cityFull - T.crowd0))), v = 1e4 * 100 ** k;
    return { v, popAt: t < T.crowd0 ? CUT.city : T.crowd0 + Math.floor((t - T.crowd0) / 0.2) * 0.2 };
  }
  if (t >= CUT.online) {
    let n = 0, last = CUT.online;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const s = gridAt(c, r); if (t >= s) { n++; last = Math.max(last, s); } }
    return { v: 7 + Math.round(93 * n / 16), popAt: last };
  }
  const starts = [...T.table, T.presenter].filter(s => t >= s);
  return { v: starts.length, popAt: Math.max(-9, ...starts) };
}
