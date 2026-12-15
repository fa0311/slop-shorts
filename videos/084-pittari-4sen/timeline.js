// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 20.9;
export const TITLE = [0, 1.3];
// 場面の頭
export const CUT = { s1: 1.3, s2: 5.8, s3: 10.3, s4: 14.8 };

// ①硬貨：回ごとに [開始, 何秒おき, 落ちる秒数]。10枚
export const COIN_N = 10;
export const COIN_REPS = [[1.3, 0.15, 0.3], [3.15, 0.1, 0.22], [4.6, 0.06, 0.15]];
// 硬貨 k の着地時刻 = 開始 + 落ちる秒数 + k×間隔
export const COIN_LANDS = COIN_REPS.map(([s, iv, ft]) => Array.from({ length: COIN_N }, (_, k) => s + ft + k * iv));

// ②引き出し：回ごとに [開始, 閉まるまでの秒数]。開始の 0.1秒後に動き出す
export const DRAWER_REPS = [[5.8, 1.35], [7.65, 1.0], [9.1, 0.7]];
export const DRAWER_DELAY = 0.1;
export const DRAWER_SHUT = DRAWER_REPS.map(([s, d]) => s + DRAWER_DELAY + d);

// ③パズル：回ごとに [開始, はまるまでの秒数]
export const PIECE_REPS = [[10.3, 1.3], [12.15, 0.95], [13.6, 0.7]];
export const PIECE_DELAY = 0.1;
export const PIECE_SNAP = PIECE_REPS.map(([s, d]) => s + PIECE_DELAY + d);

// ④100個：回ごとに [開始, 波の秒数, 落ちる秒数]
export const BALL_REPS = [[14.8, 1.5, 0.4], [16.85, 0.95, 0.3], [18.25, 0.6, 0.22]];
// 玉 (行 r=0 が手前, 列 c) の順番の重み。手前の列から奥へ、行の中は左から少し遅れる
const order = (r, c) => (r + c * 0.3) / (9 + 9 * 0.3);
export const BALL_LANDS = BALL_REPS.map(([s, D, ft]) => {
  const a = [];
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) a.push(s + ft + D * order(r, c));
  return a;
});
export const TOP_MOVE = [19.1, 19.8];

// 文字
export const NUMS = [[CUT.s1, CUT.s2, '1／4'], [CUT.s2, CUT.s3, '2／4'], [CUT.s3, CUT.s4, '3／4'], [CUT.s4, DUR + 1, '4／4']];
export const NAMES = [[CUT.s1, CUT.s2, '硬貨の筒'], [CUT.s2, CUT.s3, '引き出し'], [CUT.s3, CUT.s4, '最後の1ピース'], [CUT.s4, DUR + 1, '100個いっせい']];
