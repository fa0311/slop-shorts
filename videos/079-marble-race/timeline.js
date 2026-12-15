// 079 8色ビー玉レース。時刻はここに置き、video.js と audio.mjs の両方から読む。
// 玉の動き・当たる時刻・ゴールの時刻は sim.js の物理（sim 時刻）で決まる。動画の時刻との対応は simT / vidT。
export const FPS = 30, DUR = 25.0;
export const TITLE = { from: 0, to: 1.5 };
export const COUNTER_FROM = 1.5;
// スローモーション：残り 20m（1位のゴールの 0.75 sim秒前）から、動画で 1.5秒を 0.5倍速
export const SLOW = { at: 18.64, len: 1.5, rate: 0.5 };
const SLOW_SIM = SLOW.len * SLOW.rate;
export const simT = t => t < SLOW.at ? t : t < SLOW.at + SLOW.len ? SLOW.at + (t - SLOW.at) * SLOW.rate : t - SLOW.len + SLOW_SIM;
export const vidT = s => s < SLOW.at ? s : s < SLOW.at + SLOW_SIM ? SLOW.at + (s - SLOW.at) / SLOW.rate : s + SLOW.len - SLOW_SIM;
export const REMAIN_AT_SLOW = 20;   // スロー開始の時点で「ゴールまで 20m」になるよう、1m の長さを決める
export const LINE = { at: 23.5, step: 0.11, move: 0.32 }; // 最後の 1.5秒：ゴール順に受け皿へ並ぶ
export const FADE_HALF = 0.15;
