// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.0;
// 場面の切り替え（city=B、earth=C、giant=巨人が見える、sky=D）
export const CUT = { city: 6.0, earth: 10.0, giant: 14.4, sky: 16.6 };
// 題名・常時表示の1行・数字
export const TITLE = { from: 0, to: 1.7 }, HEADER = { from: 1.45, to: 16.6 }, COUNTER = { from: 2.0, to: 16.6 };
// 場面A：主人公が右腕を上げる（armR.rotation.x 0→−1.9）、傘が開く（0→1.3→1）
export const ARM = { from: 1.6, to: 2.0, x: -1.9 };
export const OPEN = { at: 2.0, peak: 2.15, end: 2.35, over: 1.3 };
// 現れるときの拡大率 0→1 にかける秒数
export const POP = 0.15;
// 倍増：n 回目は 2.0 + 0.4n 秒、人数は 2^n（n=0〜33）
export const DBL0 = 2.0, DBL_STEP = 0.4, DBL_N = 33;
export const DBL_T = Array.from({ length: DBL_N + 1 }, (_, n) => DBL0 + DBL_STEP * n);
export const POP_RED_N = 20, CAP = 8.1e9;
// t の時点での倍増の回数（2.0秒より前は -1）
export function dblAt(t) { let n = -1; for (let i = 0; i <= DBL_N; i++) if (t >= DBL_T[i] - 1e-6) n = i; return n; }
// 場面A のカメラ：高さ = 2.6×23^((t−2)/4)、奥行き = 10×5^((t−2)/4)
export const CAM_A = { from: 2.0, len: 4.0, h0: 2.6, hk: 23, d0: 10, dk: 5 };
// 場面B：マス i の現れる時刻 = 6.2 + 3.0×乱数
export const CITY = { start: 6.2, spread: 3.0 };
// 場面B のカメラ：高さ = 60×(340/60)^min(1,(t−6)/2.0)。8.0〜10.0秒に 340→326
export const CAM_B = { h0: 60, h1: 340, len: 2.0, hold: 8.0, h2: 326 };
// 場面C：番号 i の傘が現れる時刻 = 10.2 + 3.8×(角度÷π)。地球は毎秒0.15ラジアン
export const EARTH = { n: 6000, start: 10.2, spread: 3.8, spin: 0.15 };
// 場面C のカメラ：距離 62→56（10.0〜14.4）、56→230（14.4〜16.0）、230→222（16.0〜16.6）
export const CAM_C = { d0: 62, d1: 56, pull: 16.0, d2: 230, d3: 222, lookY: -38 };
// 暗転
export const FADE = { at: 16.6, half: 0.3 }, END_FADE = { at: 21.0, half: 0.15 };
// 場面D
export const LOOK = { from: 16.8, to: 17.3, x: -0.45 };
export const SAD = 18.2, CLOSE = { from: 18.2, to: 18.5 }, CAM_D = { from: 18.2, d0: 8.5, d1: 7.6 };
export const TUNA = { from: 18.9, land: 19.4, y: 3.15, k: 32, scale: 2.2 }, SINK = { depth: 0.15, len: 0.2 };
// 字幕
export const BUBBLE = [17.2, 18.2, '…あれ？'];
export const STAMPS = [[4.4, '1クラス分'], [6.4, '全校集会'], [7.6, '町がひとつ'], [9.3, 'なんか汚い', 0.6], [11.2, '東京23区ぜんぶ'], [12.8, '日本ぜんぶ'], [14.4, '地球ぜんぶ', 1.0], [15.5, 'これも傘', 1.1]];
export const BIG = [[18.2, 19.4, '降ってなかった', 'sad'], [19.5, 21.0, 'マグロは降った', 'plain']];
// 音
export const NOISE_RISE = 15.2, BIRDS = [16.9, 17.2, 17.6], TROMBONE = 18.25;
