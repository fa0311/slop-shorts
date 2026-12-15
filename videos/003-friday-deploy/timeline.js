// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 17.0;

export const TITLE = { from: 0, to: 1.7 };
export const HEADER_FROM = 1.45;

// 打鍵
export const PUSH = { at: 2.0, step: 0.08, text: 'git push origin main' };
export const REVERT = { at: 13.0, step: 0.09, text: 'git revert HEAD' };
export const DEPLOYING_AT = 3.8;
export const SUCCEEDED_AT = 4.6;

// エラーの件数：6.0秒に1件、以後0.5秒ごとに倍、10.5秒で512件
export const ERR = { start: 6.0, step: 0.5, last: 10.5, maxSheets: 160, pop: 0.12, shake: 8, shakeDecay: 0.15 };
export const ERR_T = Array.from({ length: Math.round((ERR.last - ERR.start) / ERR.step) + 1 }, (_, k) => ERR.start + k * ERR.step);
export const BG_FADE = { from: 8.0, to: 11.5 };

// 着信と暗転
export const CALL = { from: 11.0, hz: 30, amp: 10 };
export const BLACKOUT = { at: 12.75, half: 0.15 };
export const COUNTER_TO = 12.6;

// 復旧と落ち
export const REVERT_ERROR_AT = 14.8;
export const CURSOR = { from: 14.8, blink: 0.5 };

// 静かな場面のゆっくりした寄り（検査の「2秒以上まったく動かない」対策。台本にはない）
export const ZOOM = { amount: 0.04, center: [540, 800], spans: [[0, 6.0], [12.75, DUR]] };

// 字幕
export const STAMPS = [[4.7, 'おつかれさまでした'], [7.5, '見なかったことに'], [9.5, '全員に通知済み']];
export const BIG = [[14.9, DUR, '帰れない', 'sad']];

// 音
export const RING_T = [11.0, 11.4, 11.8, 12.2];
export const RING_GAP = 0.12;
export const CRASH_AT = 14.8;
export const SAD_AT = 14.95;

// 打った文字数（各文字は at + i*step に現れる）
export const typed = (t, { at, step, text }) => (t < at ? 0 : Math.min(text.length, Math.floor((t - at) / step + 1e-6) + 1));
export const charTimes = ({ at, step, text }) => [...text].map((_, i) => at + i * step);
// 時刻 t までに件数が倍になった回数（-1 はまだ0件）
export const errStep = t => (t < ERR.start ? -1 : Math.min(ERR_T.length - 1, Math.floor((t - ERR.start) / ERR.step + 1e-6)));
export const errCount = t => { const k = errStep(t); return k < 0 ? 0 : 2 ** k; };
