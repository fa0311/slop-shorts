// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 19.9;
// 場面の切り替え（白フラッシュなしの、いきなりの切り替え）
export const CUT = { s1: 1.8, s2: 5.6, s3: 8.6, s4: 16.9, end: 19.7 };
export const TITLE = [0, 1.7], HEADER = [1.5, 19.7];
// ①光速マグロ
export const REACH_T = [2.4, 3.6, 4.8];
export const CAP_T = 4.0;
export const RING_REV = 6;      // マグロが光の輪を 1秒に回る数
// 回る台・かっぱ巻きの 1周の秒数、④の皿の 1秒の回転数
export const TABLE_PERIOD = 6, KAPPA_PERIOD = 6, PLATE_REV = 2;
export const CAM3_PUSH = 1.5;

// 自分で出す文字。[開始, 終了, 文言]
export const NUMS = [[1.8, 5.6, '1/4'], [5.6, 8.6, '2/4'], [8.6, 16.9, '3/4'], [16.9, 19.7, '4/4']];
export const NAMES = [[1.9, 5.6, '光速マグロ'], [5.7, 8.6, 'たまご'], [8.8, 16.9, '誰にも取られなかった<br>かっぱ巻き', 2], [17.0, 19.7, '皿']];
export const DESCS = [[2.8, 5.6, '光速で回る。取れない。'], [6.6, 8.6, 'たまごは たまご。'], [17.7, 19.7, '皿は 寿司ではない。']];
export const MONO = [[11.1, 16.9, 'もう 何周目だろう'], [13.0, 16.9, 'みんな マグロしか 見ていない'], [15.0, 16.9, 'ぼくは きゅうりだ']];

// 音
export const TITLE_DING = 0.2;
export const NUM_DINGS = [[1.8, 523], [5.6, 587], [8.6, 659], [16.9, 784]];
export const MOTOR = { from: 1.8, to: 5.6, f0: 220, f1: 880, v: 0.06, noiseLp: 0.3, noiseV: 0.08 };
export const CHORDS = [[8.8, 12.9, [220, 261.6, 329.6], 0.1], [12.9, 16.9, [196, 246.9, 293.7], 0.1]];
export const MONO_DINGS = [[11.0, 659], [12.9, 587], [14.9, 523]], MONO_DING_V = 0.1;
export const JINGLES = [16.9, 17.7];
export const CLAP = { from: 16.9, to: 19.7, perSec: 10, v: 0.12 };
export const END_CHORD = [[262, 330, 392, 523], 0.12];

// 読み上げ。[時刻, 文, 設定]
export const VOICE = [
  [0.15, '危険な寿司、4選', {}], [1.9, '光速マグロ', {}], [2.9, '光速で回る。取れない。', {}],
  [5.7, 'たまご', {}], [6.6, 'たまごは、たまご。', {}],
  [8.8, '誰にも取られなかった、かっぱ巻き', {}],
  [11.1, 'もう、何周目だろう', { voice: 'zundamon-ama', speed: 1.05 }], [13.0, 'みんな、マグロしか見ていない', { voice: 'zundamon-ama', speed: 1.05 }], [15.0, 'ぼくは、きゅうりだ', { voice: 'zundamon-ama', speed: 1.0 }],
  [17.0, '皿', {}], [17.7, '皿は、寿司ではない。', {}],
];
