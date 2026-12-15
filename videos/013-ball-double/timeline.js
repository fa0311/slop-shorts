// 013 跳ねるたびにボールが2倍。時刻はすべてここに置き、video.js と audio.mjs の両方から読む。
export const FPS = 30, DUR = 21.0;
export const STEPS = 2; // 1コマを2歩に分けて物理を進める

export const TITLE = { from: 0, to: 1.7 };
export const HEADER_AT = 1.5, COUNTER_AT = 1.8;
export const LEAD_START = 1.0; // 先頭のボールが中心を出る時刻
// 先頭が輪に当たる時刻（1〜12回目）
export const HITS = [2.0, 3.0, 3.9, 4.7, 5.4, 6.0, 6.6, 7.2, 7.8, 8.4, 9.0, 9.6];
// 輪がなくなってから増える時刻（13〜20回目）
export const GROWS = [10.1, 10.6, 11.1, 11.6, 12.1, 12.6, 13.1, 13.6];
export const STEPS_AT = [...HITS, ...GROWS]; // n回目の時刻 = STEPS_AT[n-1]
export const SHAKE_FROM = HITS[7], CRACK6_AT = HITS[9], CRACK14_AT = HITS[10];
export const BREAK = 9.6;           // 輪が割れる
export const RAIN_LEN = 0.4;        // 上から100個を降らせる長さ
export const PANELS_FALL = 13.8;    // 数字・丸札・見出しが物になる
export const PANEL_HITS = [14.3, 14.5, 14.8];
export const FLOOR_OFF = 15.5;      // 床を消す
export const DRAIN_END = 17.5;
export const ZOOM = { from: 17.5, to: 21.0 };
export const HOP = { at: 18.5, len: 0.6, land: 18.8 };
export const ONE = { from: 19.3, to: 20.8 };
export const FADE_AT = 21.0, FADE_HALF = 0.2;

// n回目（0〜20）。時刻 t までに何回増えたか
export const nAt = t => STEPS_AT.filter(s => t >= s - 1e-6).length;

// 音階：ド・レ・ミ・ソ・ラを順に上へ。5回ごとに2倍
const SCALE = [1, 1.125, 1.25, 1.5, 1.667];
export const noteHz = k => 261.6 * SCALE[(k - 1) % 5] * 2 ** Math.floor((k - 1) / 5); // k は1から
