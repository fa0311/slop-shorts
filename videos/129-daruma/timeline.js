// 109 だるまさんが本当にころんだ — 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 23.6;
export const CH_DT = 0.3;          // 掛け声1文字の間隔
export const R = 3.4;              // だるまの半径（人物の身長 3.1 に対して高さ 6.8 ≒ 3m）
export const T = {
  title: 1.7,
  c1: 1.8, koro1: 3.6, freeze1: 3.65, turn1: 3.7, back1: 4.9,      // 1回目
  c2: 5.2, wobble: 5.7, koro2: 7.0, don: 7.35, turn2: 7.4, freeze2: 7.35, // 2回目
  look: 8.1, sweat: 8.3,                 // 目だけ後ろを見る・汗
  camKids: 8.7, camOni: 9.45, camWide: 9.95,
  hitKids: 10.2,                         // ボウリングのピン
  cut: 11.6,                             // 商店街へ（白フラッシュ）
  hitShop: 12.9, hitBike: 13.9, hitDog: 14.9, SEE: 0.9, // 見てから固まるまで
  wall: 16.5, rise: 17.0, riseEnd: 18.4,
  land: [18.8, 19.3, 19.8, 20.3, 20.8],  // 着地（トン）。最後が片足立ち
  sway: 21.0, swayEnd: 22.0, final: 22.3,
};
// 掛け声の文字の時刻
export const chant = start => ['だ', 'る', 'ま', 'さ', 'ん', 'が'].map((c, i) => [start + i * CH_DT, c]);
export const KORO = ['こ', 'ろ', 'ん', 'だ'];
export const KORO_DT = 0.09;
// 商店街でのだるまの位置（-z へ進む）。z = ST_Z0 - ST_V * (t - cut)
export const ST_Z0 = 10, ST_V = 9, WALL_Z = -38;
export const stZ = t => ST_Z0 - ST_V * (t - T.cut);
