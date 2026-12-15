// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 20.5;

export const TITLE = { from: 0, to: 1.7 };
export const HEADER_FROM = 1.45;

// 端末
export const PUSH = { at: 2.0, step: 0.08, text: 'git push origin main' };
export const DEPLOYING_AT = 3.8;
export const SUCCEEDED_AT = 4.2;

// 障害報告の件数：n 回目の倍増は 5.0 + 0.4×n、件数は 2^n（n = 0〜17）
export const ERR = { start: 5.0, step: 0.4, last: 17, maxSheets: 180, pop: 0.12, shake: 8, shakeDecay: 0.15 };
export const ERR_T = Array.from({ length: ERR.last + 1 }, (_, n) => ERR.start + ERR.step * n);
export const STOP_AT = 11.8;          // 増殖が止まる（実話）。以降は「13万」
export const COUNTER_TO = 18.3;

// 割り込み（温泉）
export const CUT = { from: 9.0, to: 10.0 };
export const inCut = t => t >= CUT.from && t < CUT.to;

// 背景色 #0d1117 → #1a1640
export const BG_FADE = { from: 10.0, to: 11.8 };

// 実話
export const FLASH = { at: 11.8, pre: 0.06, post: 0.5 };

// 着信と不通
export const CALL = { from: 15.5, to: 18.3, hz: 12, amp: 10 };
export const DEAD_AT = 16.3;
export const RING_T = [15.5, 15.9];
export const RING_GAP = 0.12;

// 安心・温泉
export const RELIEF_AT = 17.0;
export const ENDING = { at: 18.3, half: 0.15 };
export const END_FADE = { at: DUR, half: 0.15 };
export const SOLVED_AT = 18.6;
export const AGAIN_AT = 19.5;

// 画面全体の拡大（中心 (540, 960)）。[開始, 終了, 終了時の倍率]。区間の外は 1 倍
export const ZOOM = { center: [540, 960], spans: [[0, 5.0, 1.04], [9.0, 10.0, 1.03], [11.8, 15.5, 1.05], [16.3, 17.0, 1.02], [17.0, 18.3, 1.03], [18.3, DUR, 1.04]] };

// 字幕
export const STAMPS = [[4.3, 'おつかれさまでした', 0.7], [6.2, 'あれ？', 0.8], [7.4, 'Teams落ちた？'], [10.2, '世界74か国'], [11.9, '約13万件', 1.6], [18.6, '解決', 0.9]];
// 最後の注記は台本では 19.5 秒からだが、本番の検査で表示時間が0.01秒足りなかったので 19.45 秒からにした（終わりは延ばせない）
export const NOTES = [['※2026年11月13日（金）の実話', 12.1, 13.7], ['※原因はこのデプロイではない', 13.7, 15.5], ['※12月14日にもまた落ちた', 19.45, DUR]];
export const BIG = [[17.0, 18.3, '怒られない', 'joy']];

// 音
export const CHIME2 = { gap: 0.15, f: [1047, 1319] };

// 打った文字数（各文字は at + i*step に現れる）
export const typed = (t, { at, step, text }) => (t < at ? 0 : Math.min(text.length, Math.floor((t - at) / step + 1e-6) + 1));
export const charTimes = ({ at, step, text }) => [...text].map((_, i) => at + i * step);
// 時刻 t までの倍増の回数 n（-1 はまだ0件）
export const errStep = t => (t < ERR.start ? -1 : Math.min(ERR.last, Math.floor((t - ERR.start) / ERR.step + 1e-6)));
export const errCount = t => { const n = errStep(t); return n < 0 ? 0 : 2 ** n; };
