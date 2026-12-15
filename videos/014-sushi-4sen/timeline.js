// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 17.6;
// 場面の切り替え（白フラッシュなしの、いきなりの切り替え）
export const CUT = { s1: 1.8, s2: 5.6, s3: 8.6, s4: 14.6, end: 17.4 };
export const TITLE = [0, 1.7], HEADER = [1.5, 17.4];
// ①光速マグロ
export const REACH_T = [2.4, 3.6, 4.8];
export const CAP_T = 4.0;
export const RING_REV = 6;      // マグロが光の輪を 1秒に回る数
// 回る台・かっぱ巻きの 1周の秒数、④の皿の 1秒の回転数
export const TABLE_PERIOD = 6, KAPPA_PERIOD = 6, PLATE_REV = 2;
export const CAM3_PUSH = 1.5;

// 自分で出す文字。[開始, 終了, 文言]
export const NUMS = [[1.8, 5.6, '1/4'], [5.6, 8.6, '2/4'], [8.6, 14.6, '3/4'], [14.6, 17.4, '4/4']];
export const NAMES = [[1.9, 5.6, '光速マグロ'], [5.7, 8.6, 'たまご'], [8.8, 14.6, '誰にも取られなかった<br>かっぱ巻き', 2], [14.7, 17.4, '皿']];
export const DESCS = [[2.8, 5.6, '光速で回る。取れない。'], [6.6, 8.6, 'たまごは たまご。'], [15.4, 17.4, '皿は 寿司ではない。']];
export const MONO = [[10.0, 14.6, 'もう 何周目だろう'], [11.4, 14.6, 'みんな マグロしか 見ていない'], [12.8, 14.6, 'ぼくは きゅうりだ']];

// 音
export const TITLE_DING = 0.2;
export const NUM_DINGS = [[1.8, 523], [5.6, 587], [8.6, 659], [14.6, 784]];
export const MOTOR = { from: 1.8, to: 5.6, f0: 220, f1: 880, v: 0.12, noiseLp: 0.3, noiseV: 0.15 };
export const CHORDS = [[8.8, 11.6, [220, 261.6, 329.6], 0.15], [11.6, 14.6, [196, 246.9, 293.7], 0.15]];
export const MONO_DINGS = [[10.0, 659], [11.4, 587], [12.8, 523]], MONO_DING_V = 0.1;
export const JINGLES = [14.6, 15.4];
export const CLAP = { from: 14.6, to: 17.4, perSec: 10, v: 0.12 };
export const END_CHORD = [[262, 330, 392, 523], 0.12];
