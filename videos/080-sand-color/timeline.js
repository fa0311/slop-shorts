// 080 色の砂が落ちてくる。時刻はここに置き、video.js・audio.mjs・sim.js から読む。
export const FPS = 30, DUR = 22.3;
export const TITLE = { from: 0, to: 1.5 };
// 砂の格子：1マス 6px、幅 180×高さ 320 マス（画面ちょうど）
export const CELL = 6, GW = 180, GH = 320;
export const SUB = 6;                       // 1コマに進める歩数（落ちる速さ 1マス/歩 = 1080px/秒）
export const STAR = { from: 15.0, to: 19.0, cx: 90, cy: 104, R: 48, r: 20 }; // 見えない星の型（マス）
export const RAIN = 20.1;                   // 上の全体から雨のように降らせて、残りを埋める
export const HOLE = { x: 90, y: 0 };        // 最後まで残すすき間
export const LAST = 21.65;                  // 最後の1粒がはまる
export const LAST_DROP = 0.35;              // 最後の1粒が上から落ちてくる時間
export const LAYER_ROWS = 16;               // 何段そろうと「層が1つ」か（320/16 = 20層）

// 滝：列 x(t) を中心に、segs の [開始, 終了, 幅, 確率] の間だけ、各マスに確率 p で砂を出す
// 前半（0〜5秒）は太い滝をたくさん出して一気に山を作り、5〜15秒は細くして星の型の下に収める
const wob = (c, a, hz, ph = 0) => t => c + a * Math.sin(2 * Math.PI * hz * t + ph);
const MID = [[5.0, 8.0, 2, 0.6], [8.0, 15.0, 1, 0.6]];
export const STREAMS = [
  { x: () => 90, segs: [[0.0, 5.0, 6, 0.9], ...MID, [15.0, 20.0, 6, 0.85]] },
  { x: wob(32, 16, 0.22), segs: [[0.0, 5.0, 6, 0.9], ...MID, [15.0, 20.0, 4, 0.85]] },
  { x: wob(148, 16, 0.22, Math.PI), segs: [[0.0, 5.0, 6, 0.9], ...MID, [15.0, 20.0, 4, 0.85]] },
  { x: wob(61, 8, 0.3), segs: [[2.5, 5.0, 6, 0.9], ...MID] },
  { x: wob(119, 8, 0.3, Math.PI), segs: [[2.5, 5.0, 6, 0.9], ...MID] },
  { x: () => 8, segs: [[3.0, 5.0, 4, 0.9], [12.0, 15.0, 1, 0.7], [15.0, 20.0, 3, 0.85]] },
  { x: () => 172, segs: [[3.0, 5.0, 4, 0.9], [12.0, 15.0, 1, 0.7], [15.0, 20.0, 3, 0.85]] },
  { x: wob(60, 30, 0.3), segs: [[15.0, 20.0, 5, 0.8]] },
  { x: wob(120, 30, 0.3, Math.PI), segs: [[15.0, 20.0, 5, 0.8]] },
];
export const streamAt = (s, t) => { for (const [a, b, w, p] of s.segs) if (t >= a && t < b) return { w, p }; return null; };
export const STREAM_STARTS = [2.5, 3.0, 5.0, 12.0, 15.0]; // 滝の本数・太さが変わる時刻（ポッ）
export const RAIN_P = t => 0.03 + 0.25 * Math.min(1, (t - RAIN) / 1.0); // 雨の確率（上の段の各マス）

// 砂の色：時間で虹の7色を移っていく。0.45秒ごとに明るさを変えて、しまにする
const HUE = [[0, 0], [2, 25], [4.5, 50], [8, 68], [10.5, 115], [13, 180], [15.5, 220], [18, 265], [20.3, 295], [22, 330]];
export function hueAt(t) {
  for (let i = 1; i < HUE.length; i++) if (t <= HUE[i][0]) { const [a, ha] = HUE[i - 1], [b, hb] = HUE[i]; return ha + (hb - ha) * (t - a) / (b - a); }
  return HUE[HUE.length - 1][1];
}
export const stripe = t => Math.floor(t / 0.45) % 2;
