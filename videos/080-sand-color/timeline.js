// 080 色の砂が落ちてくる。時刻はここに置き、video.js・audio.mjs・sim.js から読む。
export const FPS = 30, DUR = 22.3;
export const TITLE = { from: 0, to: 1.5 };
// 砂の格子：1マス 6px、幅 180×高さ 320 マス（画面ちょうど）
export const CELL = 6, GW = 180, GH = 320;
export const SUB = 6;                       // 1コマに進める歩数（落ちる速さ 1マス/歩 = 1080px/秒）
export const STAR = { from: 15.0, to: 19.0, cx: 90, cy: 128, R: 50, r: 21 }; // 見えない星の型（マス）
export const RAIN = 19.8;                   // 上の全体から雨のように降らせて、残りを埋める
export const HOLE = { x: 90, y: 0 };        // 最後まで残すすき間
export const LAST = 21.65;                  // 最後の1粒がはまる
export const LAST_DROP = 0.35;              // 最後の1粒が上から落ちてくる時間
export const LAYER_ROWS = 16;               // 何段そろうと「層が1つ」か（320/16 = 20層）

// 滝：from〜to の間、列 x(t) を中心に幅 w で、各マスに確率 p で砂を出す
const wob = (c, a, hz, ph = 0) => t => c + a * Math.sin(2 * Math.PI * hz * t + ph);
export const STREAMS = [
  { from: 0.0, to: 20.0, x: () => 90, w: 6, p: 0.85 },
  { from: 8.0, to: 20.0, x: wob(42, 22, 0.2), w: 4, p: 0.85 },
  { from: 8.0, to: 20.0, x: wob(138, 22, 0.2, Math.PI), w: 4, p: 0.85 },
  { from: 12.0, to: 20.0, x: () => 10, w: 3, p: 0.85 },
  { from: 12.0, to: 20.0, x: () => 170, w: 3, p: 0.85 },
  { from: 15.0, to: 20.0, x: wob(60, 30, 0.3), w: 6, p: 0.85 },
  { from: 15.0, to: 20.0, x: wob(120, 30, 0.3, Math.PI), w: 6, p: 0.85 },
]
export const RAIN_P = t => 0.03 + 0.25 * Math.min(1, (t - RAIN) / 1.0); // 雨の確率（上の段の各マス）

// 砂の色：時間で虹の7色を移っていく。0.45秒ごとに明るさを変えて、しまにする
const HUE = [[0, 0], [4, 28], [8, 55], [10.5, 115], [13, 180], [15.5, 220], [18, 265], [20.3, 295], [22, 330]];
export function hueAt(t) {
  for (let i = 1; i < HUE.length; i++) if (t <= HUE[i][0]) { const [a, ha] = HUE[i - 1], [b, hb] = HUE[i]; return ha + (hb - ha) * (t - a) / (b - a); }
  return HUE[HUE.length - 1][1];
}
export const stripe = t => Math.floor(t / 0.45) % 2;
