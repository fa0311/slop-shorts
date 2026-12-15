// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（台本 script.md の時間割）
export const FPS = 30, DUR = 23.8;
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { from: 1.45, to: DUR };

// k 番目の物が出る時刻（k=0〜12）。0〜6 は 1.3秒ずつ、7〜12 は 1.6秒ずつ
export const ITEM_T = Array.from({ length: 13 }, (_, k) => (k <= 6 ? 0.5 + 1.3 * k : 9.6 + 1.6 * (k - 7)));
export const POP = 0.25;              // 拡大率 0→1 にかかる秒数
export const CAM_PRE = 0.35, CAM_POST = 0.25;  // カメラが次の物へ移る区間（出る時刻の前後）

// node_modules の箱
export const BOX = { from: 20.2, full: 21.7 };
export const SUCK = { from: 21.7, to: 22.8 };
export const SHAKE = { from: 21.7, to: 22.1 };
export const NEXT = { at: 22.8, pan: 0.45 };
