// 009 の時間割。video.js と audio.mjs の両方がここを読む（台本 script.md の数字をそのまま写す）
export const FPS = 30, DUR = 22.5;
// R[n-1] = n 回目の開始、R[n] = n 回目の終了（13回目の終了 = 19.0）
export const R = [1.8, 3.6, 5.2, 6.6, 7.8, 8.9, 9.9, 10.9, 12.1, 13.6, 14.9, 16.2, 17.5, 19.0];
export const ROUNDS = 13;
export const freqOf = n => 110 * 2 ** (n - 1);
// 時刻 t が何回目か（1〜13）。1回目より前は 0、13回目の終了以後は 14
export function roundAt(t) { if (t < R[0]) return 0; for (let n = 1; n <= ROUNDS; n++) if (t < R[n]) return n; return ROUNDS + 1; }
export const START = n => R[n - 1], END = n => R[n];

export const T = {
  // 題名は台本では 1.7 まで。検査の表示時間（28文字×0.06秒）に足りないので 1.82 まで延ばした
  titleTo: 1.82, headerFrom: 1.45, headerTo: 19.0,
  counterFrom: 1.8, counterTo: 19.0,
  earsUp: 8.9, earsDown: 10.9, // 6〜7回目：耳をふさぐ
  watchFrom: 10.9, watchTo: 12.1, // 8回目：ストップウォッチを見る
  stop: 12.1, // 9回目：生徒が止まる
  dogRunFrom: 12.1, dogRunTo: 13.6,
  batFrom: 13.6, batTo: 14.9,
  dolphinFrom: 14.9, dolphinTo: 16.2,
  mothFrom: 16.2, mothTo: 17.5, mothOrbit: 18.2,
  end: 19.0, // 落ち（暗転明け）
  teacherPop: 19.3, sad: 20.6, tail1: 21.6, tail2: 22.1,
};
// 輪：各回の開始から 0.6 秒
export const RING_DUR = 0.6;
// 字幕
export const BUBBLES_KID = [[5.3, 6.3, '高くない？'], [12.4, 13.4, '鳴った？']];
export const BUBBLES_TEACHER = [[19.3, 20.4, '音まだ？']];
export const STAMPS = [[8.9, '耳がキーン', 0.9], [10.9, '先生には聞こえない', 1.1], [12.3, '犬だけ聞こえる'], [13.8, 'コウモリ参加', 1.0], [15.1, 'イルカ参加', 1.0], [17.7, '誰にも聞こえない']];
// 注記は台本では 17.45 まで。検査の表示時間に足りないので 17.55 まで延ばした
export const NOTE = ['※蛾は30万Hzまで聞こえる（実話）', 16.3, 17.55];
export const BIG = [[20.6, 22.5, '優勝は蛾12回', 'sad']];
// イルカが床に着く4回（はね = 1.2×|sin(π×4×進み具合)| が 0 になる時刻）
export const DOLPHIN_LAND = [1, 2, 3, 4].map(k => T.dolphinFrom + (T.dolphinTo - T.dolphinFrom) * k / 4);
