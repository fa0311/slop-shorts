// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（台本 script.md の時間割）
export const FPS = 30, DUR = 24.6;
export const TITLE = { from: 0, to: 0.95 };
export const HEADER = { from: 0.75, to: DUR };

// 長さ = 体感の秒数 × 0.05（5分 = 15）
export const U = 15 / 300;
export const PITCH = 7.5;            // 行の間隔
export const rowY = k => -PITCH * k;

// 伸び方：[行き先の長さ, 秒数, 型]。型 a=止まった所から加速 / g=対数で加速 / e=減速して止まる / l=一定
// s: 出る時刻、hold: カメラが戻り始める時刻（6行目から）、ret: 戻り終わる時刻
export const ROWS = [
  { s: 0.9, plan: [[0.5 * U, 0.08, 'e']] },
  { s: 1.75, plan: [[3 * U, 0.12, 'e']] },
  { s: 2.6, plan: [[10 * U, 0.2, 'e']] },
  { s: 3.45, plan: [[40 * U, 0.35, 'e']] },
  { s: 4.3, plan: [[300 * U, 0.9, 'e']] },
  { s: 6.0, plan: [[22, 0.45, 'a'], [1200 * U, 1.1, 'e']], hold: 8.3 },
  { s: 8.7, plan: [[22, 0.45, 'a'], [320, 0.55, 'g'], [7200 * U, 1.0, 'e']], hold: 11.4 },
  { s: 11.8, plan: [[22, 0.45, 'a'], [12900, 0.6, 'g'], [259200 * U, 1.4, 'e']], hold: 14.95 },
  { s: 15.35, plan: [[22, 0.45, 'a'], [60420, 0.6, 'g'], [1209600 * U, 1.5, 'e']], hold: 18.6 },
  { s: 19.0, plan: [[22, 0.45, 'a'], [150000, 0.6, 'g'], [150060, 0.7, 'l']] },
];
export const RET = 0.4;               // カメラが左へ戻る秒数
export const SHIFT = { from: 5.6, to: 6.0 };   // 6行目の前に1行下へ
// 各行の伸び終わり
ROWS.forEach(r => { r.done = r.s + r.plan.reduce((a, p) => a + p[1], 0); });

// 10行目の後半
export const OCEAN_X = 150000;
export const FLASH1 = ROWS[9].done;   // 20.75 地球へ
export const FLASH2 = 22.05;          // 会議室へ
export const ARRIVE = 22.6;           // 棒の先が机の上に着き、数字が出る
export const LAP2 = { from: 23.2, to: 24.4 };
export const ROOM_TIP = -13, LAP2_END = 8;
export const SC = 1.4, BAR = 1.4;      // 場面の物の拡大率、棒の太さ


// ---------- 棒の先の位置（時刻だけから決まる） ----------
export function tipAt(k, t) {
  const r = ROWS[k]; let tau = t - r.s; if (tau < 0) return -1;
  if (k === 9 && t >= ROWS[9].done) return 1e6;
  let x0 = 0;
  for (const [x1, d, m] of r.plan) {
    if (tau < d) {
      const u = tau / d;
      if (m === 'a') return x0 + (x1 - x0) * u * u;
      if (m === 'g') return x0 * (x1 / x0) ** u;
      if (m === 'l') return x0 + (x1 - x0) * u;
      return x0 + (x1 - x0) * (1 - (1 - u) ** 3);
    }
    tau -= d; x0 = x1;
  }
  return x0;
}
// 棒の先が x を越える時刻（破片を飛ばす時刻）
export function crossTime(k, x) { let a = ROWS[k].s, b = ROWS[k].done; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (tipAt(k, m) < x) a = m; else b = m; } return b; }
// 8行目の校舎（場面の中の x = -19〜-11 を SC 倍）を棒が出入りする位置
export const SCHOOL = { inX: ROWS[7].plan[2][0] - 19 * SC, outX: ROWS[7].plan[2][0] - 11 * SC };
SCHOOL.tOut = crossTime(7, SCHOOL.outX);
