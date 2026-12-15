// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 22.6;

export const T = {
  titleEnd: 1.8,
  // 1日目：持つ → 晴れ。雲がにやり
  d1: 0.0, grin1: 1.9,
  // 2日目：置く → 3歩でどしゃ降り
  d2: 3.8, rain2: 5.2, grin2: 5.6,
  // 3日目：持つ → 晴れ、4日目：置く → 雨
  d3: 7.6, grin3: 8.3,
  d4: 8.9, rain4: 9.75, grin4: 10.0,
  // 5日目：電球 → 背中に隠す → 雨 → 傘を開く → ドヤ顔 → 雲がむっ → 傘の中だけ雨
  d5: 10.6, bulb: 10.8, hide: 11.4, walk5: 11.8, watch: 11.9, rain5: 12.8, open5: 13.1, doya: 13.45,
  mutt: 14.6, stop5: 14.9, mini: 15.2, minirain: 15.5, sad5: 15.9,
  // 6日目：傘10本 → 快晴で汗だく → 開く → 裏返る
  d6: 17.0, sweat: 17.5, open6: 18.3, flip6: 18.85,
  // 7日目：水着と浮き輪 → 雲がこまる → 雪 → 目が横線
  d7: 19.8, komaru: 20.5, snow: 20.9, flat7: 21.5,
};

// 日ごとの決まり。start は場面の頭、walk は歩き出し、len は歩く秒数、z1 は止まる位置
export const DAYS = [
  { n: 1, start: T.d1, walk: 0.3, len: 1.3, z1: 1.6, umb: 'arm' },
  { n: 2, start: T.d2, walk: 4.0, len: 1.1, z1: 2.3, umb: 'stand' },
  { n: 3, start: T.d3, walk: 7.7, len: 0.7, z1: 1.4, umb: 'arm' },
  { n: 4, start: T.d4, walk: 9.0, len: 0.7, z1: 1.4, umb: 'stand' },
  { n: 5, start: T.d5, walk: T.walk5, len: 0.9, z0: -0.3, z1: 1.6, umb: 'back' },
  { n: 6, start: T.d6, walk: 17.1, len: 0.9, z1: 1.4, umb: 'ten' },
  { n: 7, start: T.d7, walk: 19.9, len: 0.8, z1: 1.4, umb: 'none' },
];
export const dayAt = t => { let i = 0; while (i < DAYS.length - 1 && t >= DAYS[i + 1].start) i++; return DAYS[i]; };
// 雨の区間 [始まり, 終わり]
export const RAIN = [[T.rain2, T.d3], [T.rain4, T.d5], [T.rain5, T.stop5]];
