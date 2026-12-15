// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（台本 script.md の時間割）
export const FPS = 30;
export const SLOT = 1.85;
// k 番目の物の番が始まる時刻（k=0〜11）
export const ITEM_T = Array.from({ length: 12 }, (_, k) => 0.5 + SLOT * k);
export const READY = 0.35;            // 出てから走り出すまで
export const POP = 0.25;              // 拡大率 0→1 にかかる秒数
export const LIGHT_GO = ITEM_T[11] + READY;   // 光が走る（1コマ白く光る）
export const DUR = +(LIGHT_GO + 1.5).toFixed(2);
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { from: 1.45, to: DUR };
export const TRAIL_FADE = 0.9;        // 残像の線が消えるまで
export const LIGHT_FADE = 1.2;
