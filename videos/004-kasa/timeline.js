// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 20.0;
// 場面の切り替え
export const CUT = { city: 6.0, earth: 10.0, full: 15.2, sky: 16.0, sad: 17.6 };
// 題名・常時表示の1行・数字
export const TITLE = { from: 0, to: 1.7 }, HEADER = { from: 1.45, to: 16.0 }, COUNTER = { from: 2.0, to: 16.0 };
// 主人公：腕を上げる、傘が開く
export const ARM = { from: 1.6, to: 2.0 }, OPEN = 2.0, POP = 0.15;
// 倍増：n 回目は 2.0 + 0.4n 秒、人数は 2^n（n=0〜33）
export const DBL0 = 2.0, DBL_STEP = 0.4, DBL_N = 33;
export const DBL_T = Array.from({ length: DBL_N + 1 }, (_, n) => DBL0 + DBL_STEP * n);
export const POP_RED_N = 20, CAP = 8.1e9;
// t の時点での倍増の回数（2.0秒より前は -1）
export function dblAt(t) { let n = -1; for (let i = 0; i <= DBL_N; i++) if (t >= DBL_T[i] - 1e-6) n = i; return n; }
// 場面B：現れる個数 = 20000×((t−6)/4)²
export const CITY_N = 20000, CITY_LEN = 4.0;
// 場面C：番号 i の傘が現れる時刻 = 10.2 + 4.6×(角度÷π)
export const EARTH_N = 6000, EARTH_START = 10.2, EARTH_SPREAD = 4.6, EARTH_SPIN = 0.15;
// 暗転
export const FADE = { at: 16.0, half: 0.8 };
// 場面D
export const LOOK = { from: 16.0, len: 0.5 }, LOWER = { from: 17.6, len: 0.3 };
export const BUBBLE = [16.6, 17.6, '…あれ？'];
export const STAMPS = [[4.4, '1クラス分'], [6.0, '全校集会'], [8.8, '市がひとつ'], [11.2, '東京23区ぜんぶ'], [12.8, '日本ぜんぶ'], [15.2, '地球ぜんぶ']];
export const BIG = [[17.6, 20.0, '降ってなかった', 'sad']];
// 音
export const BIRDS = [16.2, 16.5, 16.9];
