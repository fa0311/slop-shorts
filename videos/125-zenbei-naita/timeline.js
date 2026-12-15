// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 24.6;

// 場面の切り替わり
export const CUT = { map: 3.0, close: 6.6, flow: 9.4, hype: 13.2, pool: 16.4, kid: 20.4, poster: 22.2 };

export const TITLE = [0, 2.8];
export const CRY = 4.2;                 // 地図の全員が泣きだす
export const SIGN = [3.4, 6.6];         // 札「全米　3億4000万人」
export const CUP_FILL = [6.9, 9.2];     // 計量カップが 1mL の線まで満ちる
// 集まる量：3億4000万人 × 1mL = 3億4000万mL = 34万L
export const COUNT = [[9.9, 1], [11.1, 1000], [12.3, 340000]];
export const FLOW_GROW = [9.5, 11.6];   // 水色の筋が地図じゅうから管へ伸びていく
export const POUR = [16.6, 18.7];       // プールに注ぐ（ここで止まる。あとはちょろちょろ）
export const POOL_STAMP = 18.7;         // 札「25mプール　ほぼ1杯」
export const SOUZOU = 13.5;             // 札「※想像」

// 読み上げ（ずんだもん、早口）。[時刻, 読み, 長さ（node tools/say.mjs --speed 1.4 で測った秒）]
export const SPEED = 1.4;
export const VOICE = [
  [0.25, 'ぜんべいが泣いた。あつめてみたのだ', 1.90],
  [6.9, 'ひとり、いちミリリットルとするのだ', 1.91],
  [13.5, 'さんじゅうよんまんリットル。これは、とんでもない量', 2.72],
  [18.75, 'プール、ほぼ1杯なのだ', 1.51],
];
// 泣き声（えーん）を重ねる。[時刻, 話者, 高さ]
export const WAILS = [
  [4.2, 'zundamon', 0.0], [4.35, 'metan', 0.05], [4.5, 'tsumugi', -0.05], [4.7, 'hau', 0.0],
  [4.9, 'zundamon-ama', 0.08], [5.1, 'metan', -0.08], [5.3, 'zundamon', -0.1], [5.5, 'tsumugi', 0.1],
  [5.7, 'hau', -0.06], [5.9, 'zundamon-tsun', 0.04], [6.1, 'metan', 0.1],
];
