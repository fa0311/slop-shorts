// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

export const T = {
  titleEnd: 1.7,
  s2: 1.7,          // 19:00 スマホ
  s3: 7.0,          // 19:30 料理
  staffIn: 7.2, staffOut: 10.0,
  s4: 10.5,         // 20:00 ジョッキ
  jugs: 10.6,       // ジョッキが 0.08秒おきに並ぶ
  raise: 11.6, kanpai: 12.0, kanpaiEnd: 13.2,
  s5: 13.5,         // 21:00 追加の通知
  flat: 14.9, stamp: 15.4,
  s6: 16.5,         // ラストオーダー
  lastOrder: 16.7, lastOrderEnd: 17.8, karaage: 17.9, karaageEnd: 18.9,
  staffLeave: 18.0,
  shoji: 19.1,      // 障子が開く
  look: 19.2,
  capyIn: 19.4, capyAt: 20.5, capySit: 20.9,
  count2: 20.9,
  raise2: 21.3, clink: 21.8,
  end: 23.0,
};

// 通知：19:00 の9件（0.5秒おき）と、21:00 の2件
export const NOTIF_T0 = 2.2, NOTIF_DT = 0.5;
export const NOTIFS = [
  ['田中', '行けたら行く'], ['佐藤', '行けたら行くわ'], ['鈴木', '行けたら！'],
  ['高橋', '仕事次第で'], ['伊藤', 'たぶん行く'], ['渡辺', '行けたら行きます'],
  ['山本', '行けそうなら行く'], ['中村', '行けたら行くね'], ['小林', '行けたら〜'],
].map(([name, text], i) => ({ name, text, at: NOTIF_T0 + NOTIF_DT * i }));
export const LATE = [
  { name: '田中', text: '今から行けたら行く', at: 13.9 },
  { name: '佐藤', text: '二次会から行けたら行く', at: 14.5 },
];

// 料理：卓の中央に 8 皿。店員が通り過ぎた時刻に卓へ置かれる
export const DISH_Z = [-5.0, -3.95, -2.9, -1.85, -0.8, 0.25, 1.3, 2.35];
export const DISH_KIND = ['nabe', 'karaage', 'funa', 'edamame', 'nabe', 'funa', 'karaage', 'edamame'];
const STAFF_Z0 = -6.6, STAFF_Z1 = 2.6;
export const staffZ = t => STAFF_Z0 + (STAFF_Z1 - STAFF_Z0) * Math.min(1, Math.max(0, (t - T.staffIn) / (T.staffOut - T.staffIn)));
export const DISH_AT = DISH_Z.map(z => T.staffIn + (T.staffOut - T.staffIn) * (z - STAFF_Z0) / (STAFF_Z1 - STAFF_Z0));

// 壁の時計（分。19:00 = 1140）。区切りの時刻のあいだは直線で進む
export const CLOCK = [[0, 1140], [6.8, 1145], [7.2, 1170], [10.3, 1178], [10.7, 1200], [13.3, 1208], [13.7, 1260], [16.3, 1268], [16.7, 1290], [DUR, 1298]];
// 画面下の時刻の表示
export const TIMES = [[2.0, 3.6, '19:00'], [7.2, 8.8, '19:30'], [10.7, 12.0, '20:00'], [13.7, 15.2, '21:00']];
