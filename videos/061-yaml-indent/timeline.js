// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.6;
export const T = {
  title: 1.7,
  space: 2.0, save: 2.9,                       // モニター
  kb: 3.8, kbShift: 4.3, keys: [5.0, 5.5, 6.0], // キーボード
  elev: 6.7, press: 7.0, rise0: 7.3, rise1: 8.5, door: 8.6, walk0: 8.8, walk1: 9.7,
  station: 9.8, arrive1: 11.0, trainDoor: 11.2, step0: 11.7, step1: 12.1,
  city: 12.8, lamp: 13.2, cross: 13.9, win: 14.6,
  sky: 15.9, moon0: 16.3, moon1: 17.0,
  mon2: 18.0, del: 18.8, turn0: 19.0, shock: 19.7,
  city2: 20.4, back: 20.7, left: 21.4,
};
// 場面の切り替わり（白フラッシュ）
export const CUTS = [T.kb, T.elev, T.station, T.city, T.sky, T.mon2, T.city2];
