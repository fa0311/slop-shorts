// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.4;
// 場面の切り替え（いきなりの切り替え）
export const CUT = { s1: 2.4, s2: 6.6, s3: 10.8, s4: 15.0, end: 19.2 };
export const TITLE = [0, 2.4], HOOK = [0.4, 2.4], HEADER = [2.2, DUR];
export const FADE = DUR - 0.15, FADE_HALF = 0.15;
// ①ちょっといい？
export const TAPS = [2.8, 3.2], TAP_END = 3.6;
export const BLUE = [3.0, 3.4];
// ②書類の山
export const PILE = 7.3, PILE_FALL = 0.3;
// ④台車
export const CART = [15.2, 17.0];
// 終わり
export const CLOSE = [19.4, 19.9], TURN = [20.0, 20.9];

// 自分で出す文字。[開始, 終了, 文言, 文字の大きさ]
export const NUMS = [[CUT.s1, CUT.s2, '1/4'], [CUT.s2, CUT.s3, '2/4'], [CUT.s3, CUT.s4, '3/4'], [CUT.s4, CUT.end, '4/4']];
export const NAMES = [
  [2.5, CUT.s2, '「ちょっといい？」', 92],
  [6.7, CUT.s3, '「手が空いたら<br>でいいんだけど」', 80],
  [10.9, CUT.s4, '「前の人はできてたよ」', 88],
  [15.1, CUT.end, '「金曜の17時に」', 92],
];
export const DESCS = [[4.2, CUT.s2, '5分で終わらない'], [8.6, CUT.s3, '今すぐ、の意味'], [12.6, CUT.s4, '前の人は、もういない'], [17.9, CUT.end, '軽くない']];
export const SAY = [16.0, 18.0, '軽い修正なんだけど'];

// 音
export const TITLE_DING = 0.2;
export const NUM_DINGS = [[CUT.s1, 523], [CUT.s2, 587], [CUT.s3, 659], [CUT.s4, 784]];

// 読み上げ。[時刻, 文]
export const VOICE_SPEED = 1.35;
export const VOICE = [
  [0.15, '職場の、危険な一言、4選'],
  [2.5, 'ちょっといい？'], [4.2, '5分で、終わらない'],
  [6.7, '手が空いたらで、いいんだけど'], [8.6, '今すぐ、の意味'],
  [10.9, '前の人は、できてたよ'], [12.6, '前の人は、もういない'],
  [15.1, '金曜の、17時に'], [17.9, '軽くない'],
];
