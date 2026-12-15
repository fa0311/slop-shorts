// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（台本 script.md の時間割）
export const FPS = 30, DUR = 24.2;
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { from: 1.45, to: DUR };
export const NUM_FROM = 1.7;          // 「第n問／5」を出し始める時刻

export const N = 5, STEP = 4.2;
export const Q = Array.from({ length: N }, (_, i) => 0.3 + STEP * i);   // 各問の開始
export const POP = 0.3;               // 物が出るのにかかる秒数
export const THINK = { from: 0.2, to: 3.2 };   // 輪が減る区間（開始からの秒）
export const TICK = 0.5;              // カチカチの間隔
export const TAME = 1.0;              // 5問目だけのため
// 答えの時刻：1〜4問は開始 + 3.25、5問目はさらに 1.0 秒あと（= 21.35）
export const ANS = Q.map((q, i) => q + 3.25 + (i === N - 1 ? TAME : 0));
export const SAY_ANS = 0.5;           // 「正解は、こっち」を答えの何秒前から言うか
export const SAY_Q = 0.1;             // 「どっちが高い？」を開始の何秒後に言うか
export const END_SAY = 22.3;          // 「インクは、牛より高いです」
export const FADE = 0.15;

export const VOICE = { voice: 'metan', speed: 1.3 };
