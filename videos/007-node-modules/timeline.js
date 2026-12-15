// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
import { clamp } from '../../lib/util.js';
export const FPS = 30, DUR = 16.2;

// 台本は題名 0〜1.7秒、常時表示 1.45秒から、数字 1.8秒から。題名が41文字あり、検査の目安（2.46秒）に足りないので
// 題名を 2.6秒まで延ばし、常時表示と数字もそれに合わせて遅らせた（NOTES.md）
export const TITLE = { from: 0, to: 2.6 };
export const HEADER = { from: 2.35, to: DUR };
export const COUNTER = { from: 2.6, to: DUR, redFrom: 26, whiteFrom: 77 };

// 場面
export const SCENE = { A: 0, B: 6.0, C: 9.0, D: 13.2 };
export const FLASHES = [6.0, 9.0, 13.2];

// n 個目のパッケージが入る時刻（N_T[n]、n = 1〜87）
const nTime = n => {
  if (n <= 10) return [1.8, 2.4, 2.9, 3.3, 3.7, 4.0, 4.3, 4.6, 4.9, 5.2][n - 1];
  if (n <= 25) return 6.0 + 0.2 * (n - 11);
  if (n <= 52) return 9.0 + 0.05 * (n - 26);
  if (n <= 76) return 10.35 + 0.04 * (n - 53);
  if (n <= 83) return 11.4 + 0.08 * (n - 77);
  return [12.3, 12.6, 12.9, 13.2][n - 84];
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
// PC は地表から中心へ。最初の accel 秒だけ加速し、あとは一定の速さ。to にちょうど中心に着く
export const SINK = { from: 9.0, to: 11.9, accel: 0.3 };
export const EARTH_R = 420;
// 地表から PC までの深さ（px）。0〜EARTH_R
const SINK_V = EARTH_R / (SINK.to - SINK.from - SINK.accel / 2);
export const sinkDepth = t => {
  const tau = clamp(t - SINK.from, 0, SINK.to - SINK.from);
  return tau < SINK.accel ? SINK_V * tau * tau / (2 * SINK.accel) : SINK_V * (tau - SINK.accel / 2);
};
// 層の境目（半径）を通るたび、白い輪が 0.4秒で 30px 外へ広がって消える
export const BORDER = { radii: [380, 220, 90], life: 0.4, grow: 30 };
// 境目を通る時刻（どれも加速が終わったあと）
export const BORDER_T = BORDER.radii.map(r => SINK.from + (EARTH_R - r) / SINK_V + SINK.accel / 2);
// PC の通った跡の黒い穴と、ふちから吹き出す橙の粒
export const HOLE = { w: 26, sparks: 8, sparkR: 5, sparkLife: 0.5, sparkRise: 80, sparkColor: '#ff9a3c' };
// 地表のビル：9.0〜11.9秒で穴へ向かって 20度まで傾く
export const TILT = { from: 9.0, to: 11.9, deg: 20 };
export const GLOW = { from: 11.9, to: 12.0, r0: 20, r1: 60 };
export const SHRINK = { from: 12.0, to: 13.2 };
// 揺れ：9.0秒に 4px、11.9秒に 10px（そのあとは 10px のまま）。1秒に12回
export const SHAKE = { from: 9.0, full: 11.9, amp0: 4, amp: 10, hz: 12 };

// 宇宙（場面 D）
export const SUCK = { from: 13.2, to: 15.6, turns: 2 };
export const SUCK_BODIES = { from: 13.6, to: 15.6 };
export const RING_RPS = 0.5;
export const SPACE_BG = '#0a0d1a';
export const DARK = { from: 16.0, to: DUR };

// 字幕
// 「地球のほうが落下」は台本では 0.5秒だが、消えぎわのうすれで検査の目安 0.5秒に足りないので 0.6秒にした
export const STAMPS = [[4.0, '人間1人ぶん', 0.9], [5.2, '軽自動車', 0.75], [7.2, 'クジラ1頭ぶん'], [8.8, 'ほぼスカイツリー', 0.9], [10.3, '富士山超え', 0.8], [11.27, '月超え', 0.6], [11.9, '地球超え', 0.6], [12.55, '地球のほうが落下', 0.6], [13.3, 'ブラックホール', 0.6]];
export const NOTE = ['※実際は1,000個を超えます', 14.1, 15.6];

// 音
export const TAP = { from: 0.3, to: 1.3, step: 0.08, v: 0.15 };
export const DING = { base: 220, lastN: 25, fixFrom: 13, fixHz: 440 };
export const DRONE = { from: 9.0, to: 13.2, f0: 60, f1: 960, v0: 0.05, v1: 0.25 };
export const HISS = { from: 13.2, to: 15.6, lp0: 0.3, lp1: 0.02, v0: 0.3, v1: 0 };
export const CHORD = { from: 13.2, to: 16.0, freqs: [55, 82.4], v: 0.08 };
