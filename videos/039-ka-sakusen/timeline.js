// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.8;
export const T = {
  title: 1.8, header: 1.5,
  buzz1: 0.2, buzz1End: 1.7, eyesOpen: 1.5,
  ops: 2.4, opsRep: 4.8,
  radar: 7.2, beeps: [7.5, 8.3, 9.1], sweep: 0.8,
  runway: 9.6, jets: [9.7, 10.1, 10.5],
  space: 12.4, turn: 12.6, turnEnd: 13.3,
  sat: 13.4, roofGone: 14.0, roofGoneEnd: 14.4, nearHead: 15.0, satEnd: 16.0,
  gasp: 16.0, gaspAt: 16.1,
  bed2: 17.3, handsUp: 17.75, clap: 17.9,
  open: 18.6, openHands: 18.7, openHandsEnd: 19.0, buzz2: 19.0, buzz2End: 20.6,
  flat: 19.6,
  face: 21.1, bump: 21.6,
};

// カメラの割り付け。[開始, 終了, 種類]
export const SHOTS = [
  [0, T.ops, 'bed1'],
  [T.ops, T.opsRep, 'opsWide'],
  [T.opsRep, T.radar, 'opsRep'],
  [T.radar, T.runway, 'radar'],
  [T.runway, T.space, 'runway'],
  [T.space, T.sat, 'space'],
  [T.sat, T.satEnd, 'sat'],
  [T.gasp, T.bed2, 'opsFace'],
  [T.bed2, T.open, 'clap'],
  [T.open, T.flat, 'open'],
  [T.flat, T.face, 'opsFlat'],
  [T.face, DUR + 1, 'face'],
];
export const CUTS = SHOTS.slice(1).map(s => s[0]);

// 投入戦力。[時刻, 人数]
export const FORCE = [[1.8, 1], [T.ops, 12], [9.9, 300], [13.6, 5000]];

// 吹き出し。[開始, 終了, 文言]（\n で改行）
export const CMD = [
  [2.7, 4.7, '目標、蚊。1匹'],
  [13.6, 14.6, '拡大しろ'],
  [16.8, 17.3, '…今だ'],
];
export const REP = [
  [4.9, 7.1, '寝室、北東。\n高度1メートル'],
  [7.5, 9.5, '目標、\n耳元へ接近中'],
  [19.8, 21.0, '目標、健在'],
];

// 読み上げ。[時刻, 文, 設定]
const C = { voice: 'tsumugi', speed: 1.3, pitch: -0.06 }, R = { voice: 'zundamon-tsun', speed: 1.35 };
export const VOICE = [
  [2.7, '目標、蚊。いっぴき', C],          // 1.96秒
  [4.9, '寝室、北東。高度いちメートル', R], // 2.13
  [7.5, '目標、耳元へ接近中', R],          // 1.76
  [13.6, '拡大しろ', C],                   // 0.60
  [16.8, '今だ', C],                       // 0.38
  [19.8, '目標、健在', R],                 // 1.16
];
