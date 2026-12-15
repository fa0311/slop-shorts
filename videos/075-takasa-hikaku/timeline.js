// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（台本 script.md の時間割）
export const FPS = 30, DUR = 24.2;
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { from: 1.45, to: DUR };

// k 番目の物が出る時刻（k=0〜13）。0〜6 は 1.3秒ずつ、7〜13 は 1.5秒ずつ
export const ITEM_T = Array.from({ length: 14 }, (_, k) => (k <= 6 ? 0.5 + 1.3 * k : 9.6 + 1.5 * (k - 7)));
export const POP = 0.25;              // 拡大率 0→1 にかかる秒数
export const CAM_PRE = 0.35, CAM_POST = 0.25;  // カメラが次の物へ移る区間（出る時刻の前後）

// 積ん読の塔
export const TOWER = { from: 20.0, wide: 20.9, label: 20.2, pass: 21.5, follow: 21.8 };
