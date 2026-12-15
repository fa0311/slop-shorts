// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 27.8;
export const T = {
  // 場面1：1軒目（夜）
  title: 1.8, look0: 0.8, look1: 2.6, jump: 2.8, land: 3.35, walk0: 3.4, walk1: 4.1,
  ping1: 4.3, ping2: 5.3, sigh: 6.1, write0: 6.5, write1: 7.2, post0: 7.35, katan1: 7.8,
  // 場面2：不在票に寄る
  slip: 8.3,
  // 場面3：2〜4軒目（夜）
  b1: 10.7, bike0: 10.9, bike1: 11.4, gan1: 11.8, gan2: 12.3, katan2: 12.9,
  b2: 13.3, place0: 13.5, place1: 13.9, thumb: 14.05,
  b3: 14.8, watch0: 15.2, watch1: 16.0, katan3: 16.4,
  // 場面4：朝の居間とスマホ
  room: 16.8, slipOut: 17.2, look: 17.5, phoneOut: 18.3,
  phone: 19.0, tap: 19.9,
  // 場面5：12月26日、昼
  day: 20.8, arrive: 22.5, ping3: 22.8, voice: 23.2, door0: 24.1, door1: 24.6, hanko: 25.2, bow0: 25.7, bow1: 26.3, leave: 26.5,
};
// 場面の切り替え（白フラッシュ）
export const CUTS = [T.slip, T.b1, T.b2, T.b3, T.room, T.phone, T.day];
// 札（効果音の文字）。[時刻, 文言, 秒数]
export const STAMPS = [
  [T.ping1, 'ピンポーン', 0.8], [T.ping2, 'ピンポーン', 0.8], [T.katan1, 'カタン', 0.5],
  [T.gan1, 'ガン', 0.5], [T.gan2, 'ガン', 0.55], [T.katan2, 'カタン', 0.5], [T.katan3, 'カタン', 0.5],
  [T.tap, 'ピッ', 0.6], [T.ping3, 'ピンポーン', 0.8], [T.hanko, 'ポン', 0.6],
];
// 隅の時計。[開始, 終了, 文言]
export const CLOCK = [[T.title, T.room, '午前2:00'], [T.room, T.day, '12月25日 朝'], [T.day, DUR, '12月26日 昼']];
export const VOICE = { t: T.voice, text: 'サンタでーす', to: T.voice + 1.1 };
