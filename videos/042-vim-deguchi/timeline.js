// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.5;
export const T = {
  title: 1.7,
  ctrlc: 5.1,
  book0: 6.6, flip1: 7.8, flip2: 8.6, book1: 9.1,
  reach: 9.2, off: 9.6, on: 10.4,
  lift0: 11.2, lift1: 11.7, release: 11.8, land: 12.5,
  newpc: 13.0,
  age0: 14.2, age1: 16.8,
  enter: 19.0, shell: 19.05, hands0: 19.2, hands1: 20.3,
  git0: 20.4, git1: 20.9, vim2: 21.0, dead: 21.1,
};
// 押すキー：[時刻, 表示する名前, 画面に入る文字（なければ null）]
export const KEYS = [
  [0.7, 'Esc', null], [1.4, 'Esc', null],
  [2.3, 'e', 'e'], [2.55, 'x', 'x'], [2.8, 'i', 'i'], [3.05, 't', 't'],
  [3.7, 'q', 'q'], [3.95, 'u', 'u'], [4.2, 'i', 'i'], [4.45, 't', 't'],
  [T.ctrlc, 'Ctrl+C', null],
  ...[0, 1, 2, 3, 4, 5].map(i => [5.4 + i * 0.2, 'Ctrl+C', null]),
  [17.4, ':', null], [17.9, 'q', null], [18.4, '!', null], [T.enter, 'Enter', null],
];
// 失敗の「ブッ」
export const FAILS = [0.85, 1.55, 3.35, 4.75, 6.6, T.on + 0.2, T.newpc + 0.4, T.vim2];
// :q! の3文字を打つ時刻
export const QKEYS = [[17.4, ':'], [17.9, 'q'], [18.4, '!']];
// 経過時間の札：[時刻, 数, 単位]
export const ELAPSED = [[T.title, '3', '秒'], [5.8, '5', '分'], [7.2, '2', '時間'], [T.on + 0.2, '1', '日'], [T.newpc + 0.3, '1', '年']];
// 30年の数え上げ（1年→30年を age0〜age1 で）
export const years = t => Math.max(1, Math.min(30, 1 + Math.floor(29 * (t - T.age0) / (T.age1 - T.age0))));
// カップ麺の空の数
export const CUPS = 18;
export const cups = t => Math.max(0, Math.min(CUPS, Math.floor(CUPS * (t - T.age0) / (T.age1 - T.age0 - 0.2))));
// 画面に自動で出る文
export const GIT = 'git commit';
