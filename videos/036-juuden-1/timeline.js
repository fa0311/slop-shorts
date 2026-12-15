// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const T = {
  title: 1.7,
  one: 3.2,        // 1% になる（警告音）
  season: 15.4,    // 昼に戻り、桜→雪
  snow: 16.4,      // 雪が降り始める
  white: 17.4,     // 真っ白になりきる
  home: 18.0,      // 家
  close: 18.8,     // 手元の大写し
  click: 19.6,     // 挿さる → 真っ暗
  face: 20.2,      // 顔
};
// 残量が減る時刻と値（0.3秒ごと）
export const DROPS = [[2.0, 80], [2.3, 40], [2.6, 10], [2.9, 2], [3.2, 1]];
export const pct = t => { if (t >= T.click) return 0; let v = 100; for (const [a, p] of DROPS) if (t >= a) v = p; return v; };
// 電池を使いそうなこと（開始時刻）。2.2秒ずつ。check は首をかしげて枠が震える時刻
export const ACTS = ['video', 'map', 'photo', 'tether', 'light'];
export const ACT_AT = [4.4, 6.6, 8.8, 11.0, 13.2], ACT_LEN = 2.2;
export const CHECK = ACT_AT.map(a => a + 1.3);
export const actAt = t => { let i = -1; ACT_AT.forEach((a, k) => { if (t >= a && t < T.season) i = k; }); return i; };
// 写真のフラッシュ（0.2秒ごとに11回）
export const FLASHES = Array.from({ length: 11 }, (_, i) => ACT_AT[2] + 0.1 + 0.18 * i);
// 経過時間
export const ELAPSED = [[T.one, '0', '分'], [4.4, '30', '分'], [6.6, '2', '時間'], [8.8, '5', '時間'], [11.0, '9', '時間'], [13.2, '1', '日'], [T.season, '3', 'か月']];
export const STAMPS = [[1.8, '朝は100%だった', 1.3], [16.6, '逆にすごい', 1.3]];
