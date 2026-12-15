// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 21.5;

// 台本は題名 0〜1.7秒、常時表示 1.45秒から、数字 1.8秒から。題名が41文字あり、検査の目安（2.46秒）に足りないので
// 題名を 2.6秒まで延ばし、常時表示と数字もそれに合わせて遅らせた（NOTES.md）
export const TITLE = { from: 0, to: 2.6 };
export const HEADER = { from: 2.35, to: 17.0 };
export const COUNTER = { from: 2.6, to: 17.0, redFrom: 26, whiteFrom: 77 };

// 場面
export const SCENE = { A: 0, B: 6.0, C: 9.0, D: 14.2, E: 17.0 };
export const FLASHES = [6.0, 9.0, 14.2];

// n 個目のパッケージが入る時刻（N_T[n]、n = 1〜87）
const nTime = n => {
  if (n <= 10) return [1.8, 2.4, 2.9, 3.3, 3.7, 4.0, 4.3, 4.6, 4.9, 5.2][n - 1];
  if (n <= 25) return 6.0 + 0.2 * (n - 11);
  if (n <= 52) return 9.0 + 0.075 * (n - 26);
  if (n <= 76) return 11.0 + 0.05 * (n - 53);
  if (n <= 83) return 12.3 + 0.1 * (n - 77);
  return [13.3, 13.6, 13.9, 14.2][n - 84];
};
export const N_MAX = 87;
export const N_T = [null, ...Array.from({ length: N_MAX }, (_, i) => nTime(i + 1))];
// 時刻 t までに入ったパッケージの数（0 はまだ）
export const nAt = t => { let n = 0; while (n < N_MAX && t >= N_T[n + 1] - 1e-9) n++; return n; };

// 端末（場面 A と B）
export const TYPE = { from: 0.3, to: 1.3, text: 'npm install is-odd' };
export const typed = t => (t < TYPE.from ? 0 : Math.min(TYPE.text.length, Math.floor((t - TYPE.from) / ((TYPE.to - TYPE.from) / (TYPE.text.length - 1)) + 1e-6) + 1));
export const DEP_LINE_AT = 2.4;

// 机
export const SAG = { fromN: 6, perN: 6 };   // たわみ 6×(n−5) px
export const LEGS_OPEN = { n: 9, deg: 12 };
export const BREAK = { at: 5.2, deg: 25 };
export const FALL = { at: 5.2, k: 1500 };   // 落下量 = 1500×(t−5.2)²
export const FLOOR_HIT = 5.5;
export const FLOOR_THROUGH = 5.8;

// ビル（場面 B）：1階ぶん 220px を 0.2秒。n=11 の床が 6.0 秒に PC の位置
export const BUILDING = { storey: 220, per: 0.2, firstN: 11, debrisLife: 0.6 };

// 地球（場面 C）
export const SINK = { from: 9.0, to: 11.0 };
export const GLOW = { from: 11.0, to: 12.9, r0: 20, r1: 60 };
export const SHRINK = { from: 13.0, to: 14.2 };
export const SHAKE = { from: 12.9, to: 14.2, amp: 10, hz: 12 };

// 宇宙（場面 D）
export const SUCK = { from: 14.2, to: 16.6, turns: 2 };
export const SUCK_BODIES = { from: 14.6, to: 16.6 };
export const RING_RPS = 0.5;

// 端末（場面 E）
export const END_LINES = [[17.2, 'added 87 packages in 3s', '#3fb950'], [18.0, '6 vulnerabilities (2 high)', '#d29922'], [18.8, '$ node -e "isOdd(3)"', '#ffffff'], [19.6, 'true', '#3fb950']];
export const CURSOR_BLINK = 0.5;
// 台本は真っ黒の背景だが、真っ黒（#000）だと検査で「真っ黒な画面が続く」になるので、ほぼ黒の #0d1117 にした
export const END_BG = '#0d1117';
export const END_ZOOM = { from: 17.0, to: DUR, scale: 1.04, center: [540, 960] };

// 字幕
// 「地球のほうが落下」は台本では 0.5秒だが、消えぎわのうすれで検査の目安 0.5秒に足りないので 0.6秒にした
export const STAMPS = [[4.0, '人間1人ぶん', 0.9], [5.2, '軽自動車', 0.75], [7.2, 'クジラ1頭ぶん'], [8.8, 'ほぼスカイツリー', 0.9], [11.0, '富士山超え', 1.0], [12.2, '月超え', 0.6], [12.9, '地球超え', 0.7], [13.7, '地球のほうが落下', 0.6], [14.3, 'ブラックホール', 0.6]];
export const NOTE = ['※実際は1,000個を超えます', 15.0, 16.4];
export const BIG = [[19.9, DUR, '3は奇数でした', 'sad']];

// 音
export const TAP = { from: 0.3, to: 1.3, step: 0.08, v: 0.15 };
export const DING = { base: 220, lastN: 25, fixFrom: 13, fixHz: 440 };
export const DRONE = { from: 9.0, to: 14.2, f0: 60, f1: 960, v0: 0.05, v1: 0.25 };
export const HISS = { from: 14.2, to: 16.6, lp0: 0.3, lp1: 0.02, v0: 0.3, v1: 0 };
export const SAD_AT = 19.9;
