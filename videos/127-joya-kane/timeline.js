// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 27.6;

export const T = {
  title: 2.2,
  inhale: 2.9, sneeze: 3.65, freeze: 3.75, count: 4.2, countEnd: 5.4, sweat: 4.4, sweatEnd: 5.9,
  glance: 5.6, pov: 5.9, povEnd: 6.9,
  cat: 9.9, catEnd: 11.0,
  phone: 13.15, phoneEnd: 13.9,
  dove: 15.5, doveLand: 16.1,
  stop: 20.3, slowPull: 21.3,
  confetti: 22.5, kneel: 22.7,
  winter: 23.5, winterEnd: 24.3, flip: 24.3, crowd: 24.7, stand: 25.2, standEnd: 25.6, grip: 25.7,
};

// ふつうの撞き方：[当たる時刻, 引き始め, 引き終わり, 数字]
export const STRIKES = [
  [0.9, 0.2, 0.75, 105],
  [2.5, 1.8, 2.35, 106],
  [7.5, 6.95, 7.35, 1],
  [11.5, 11.05, 11.35, 1],
  [14.4, 13.95, 14.25, 1],
  [16.8, 16.35, 16.65, 1],
  [19.3, 18.85, 19.15, 106],
  [20.0, 19.55, 19.85, 107],
  [22.4, 21.3, 22.15, 108],
  [26.5, 25.9, 26.3, 1],
];
// 早送り：[開始, 終了, 始めの数, 終わりの数]。0.25秒ごとに1回撞く（数字は直線で増える）
export const FF = [
  [7.8, 9.8, 1, 107],
  [11.7, 13.1, 1, 107],
  [14.6, 15.8, 1, 107],
  [17.0, 18.8, 1, 105],
];
export const FF_STEP = 0.25;
// 数字が「？」になる時刻
export const QMARK = [3.75, 11.0, 13.9, 16.3];

// 季節（空・木・地面の色の節目）
export const SEASON = {
  dawn: [7.8, 9.8],      // 夜 → 明け方（雪がやむ）
  sunrise: [11.7, 13.1], // 初日の出。参拝客が帰り、屋台が片づく
  plum: [14.6, 15.4],    // 梅。雪がとける
  sakura: [17.0, 17.5],  // 桜。花びらが散る
  summer: [17.7, 18.2],  // 夏。セミ
  evening: [18.6, 19.4], // 夏の夕方
};
export const CICADA = [17.8, T.stop];
// 日めくり：[めくる時刻, 文言]
export const CAL = [[-1, '12月31日'], [9.5, '1月1日'], [14.9, '2月10日'], [17.1, '4月5日'], [17.9, '8月10日'], [T.flip, '12月31日']];

// 早送りの撞く時刻（当たる時刻）の一覧
export const FF_HITS = FF.flatMap(([a, b]) => { const n = Math.round((b - a) / FF_STEP), out = []; for (let k = 1; k <= n; k++) out.push(a + k * FF_STEP); return out; });

// 時刻 t の数字（文字列）と、変わった時刻
export function countAt(t) {
  let num = null, at = -9;
  const ev = [...STRIKES.map(s => [s[0], String(s[3])]), ...QMARK.map(q => [q, '？']), ...FF.map(f => [f[1], String(f[3])])].sort((a, b) => a[0] - b[0]);
  for (const [x, v] of ev) if (t >= x) { num = v; at = x; }
  // 早送りの間は 2 から直線で増える（終わりの時刻で終わりの数になる）
  for (const [a, b, n0, n1] of FF) if (t >= a + FF_STEP && t < b) {
    const v = Math.min(n1 - 1, n0 + 1 + Math.floor((n1 - n0 - 1) * (t - a - FF_STEP) / (b - a - FF_STEP)));
    return { num: String(v), at: -9 };
  }
  return { num: num ?? '104', at };
}
