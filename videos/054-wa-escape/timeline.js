// 054 輪から出られたら増えるボール。時刻はここに置き、video.js と audio.mjs の両方から読む。
// ボールの動き・当たる時刻・外へ出る時刻は sim.js の物理で決まる（video.js と audio.mjs が同じ simulate() を呼ぶ）。
export const FPS = 30, DUR = 24.5;
export const TITLE = { from: 0, to: 1.7 };
export const COUNTER_FROM = 1.7;
export const SHAKE = { from: 14.0, to: 18.0, amp: 9, hz: 11 }; // 輪がふるえる（中から押されて）
export const FULL_AT = 15.0;      // 札「満員」
export const LEGS_AT = 18.0;      // 足が生える（輪の回転が止まる）
export const LEGS_LEN = 0.3;      // 足が伸びきるまで
export const STAND = { from: 18.3, to: 18.7, rise: 40 }; // よいしょと立ち上がる
export const RELEASE = 18.4;      // 輪がボールを置いていく（輪との当たりが消える）
export const WALK = { from: 18.7, to: 20.0, toX: 1560, steps: 6 }; // 右へ歩いて出ていく
export const BIG_WALK = { from: 22.0, to: 22.6, fromX: -560, toX: -40, steps: 3 }; // 大きい輪が左から歩いて入る
export const BIG_JUMP = { from: 22.6, to: 23.0, h: 260 }; // 跳んで、ボールの上にかぶさる
export const CLICK_AT = 23.0;     // カチッ
export const ZERO_AT = 23.1;      // 「ボール 0個（外から見て）」
export const FADE_AT = DUR, FADE_HALF = 0.2;
