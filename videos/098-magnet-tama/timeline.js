// 098 磁石の玉 1000個。時刻はここに置き、video.js・audio.mjs・sim.js の全部から読む。
export const FPS = 30, DUR = 20.5;
export const N = 1000;                       // 玉の数（最後の円は N-1 個＋遅れた1個）
export const CX = 540, CY = 960;             // 磁石の点
export const TITLE = { from: 0, to: 1.7 };
// 形ごとの磁石が入る時刻。間隔 3.0 → 2.6 → 2.2 → 1.9 → 1.6 → 1.5
export const S = [1.5, 4.5, 7.1, 9.3, 11.2, 12.8, 14.3];
export const POP_BEFORE = 0.3;               // はじけるのは次の磁石の 0.3秒前
export const E = S.slice(1).map(s => s - POP_BEFORE); // はじける時刻（6回）
export const NAMES = ['球', '輪', '六角形', 'ハート', '星', 'うず巻き', '円'];
export const COLORS = ['#3d8bff', '#2ee06a', '#ffd21f', '#ff6fb5', '#ff8a1f', '#b15cff', null]; // null は虹
export const SPIN = 1.6;                     // うず巻きの回る速さ（ラジアン/秒）
export const RAINBOW = { from: 15.0, step: 0.1 }; // 外側の輪から 0.1秒ずつ光る
export const LATE = { from: 17.3, at: 18.1, sx: 1180, sy: 120 }; // 遅れた玉：右上の画面外から、まん中へ
export const ZOOM = { from: 18.1, to: DUR, k: 0.03 };
export const FADE_AT = DUR, FADE_HALF = 0.2;
