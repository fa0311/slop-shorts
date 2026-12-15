// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 24.0;

export const TITLE = { from: 0, to: 1.7 };
export const T = {
  pourIn: 0.2, pour: 0.45, pourEnd: 1.3, pourOut: 1.5,   // やかんが来る・注ぐ・止める・去る
  lid: 1.4, lidEnd: 1.7,                                // ふたを閉じる
  sticks: 1.7, sticksEnd: 2.0,                          // はしを乗せる
  start: 2.2,                                           // タイマー 3:00 スタート
  slow: 4.6,                                            // 2:30。ここから遅くなる
  phone: 8.4, phoneUp: 9.6,                             // スマホを見る → 顔を上げる
  still1: 10.0,                                         // 札「まだ1秒」
  sun: 11.0, sunDown: 11.7, sunUp: 11.9, sunEnd: 12.6,  // 日が沈んで昇る
  acts: 13.5, book: 14.3, knit: 15.1, actsEnd: 15.9,    // 腕立て → 本 → 編み物
  lean: 18.4, beep: 20.4,                               // 0:01 で止まって顔を近づける → ピピピ
  open: 20.7, openEnd: 21.0,                            // ふたを開ける
  burst: 20.9, burstEnd: 21.9,                          // 麺があふれる
  nobita: 21.4,                                         // 札「のびた」
  lift: 22.3, liftEnd: 23.5,                            // 太い麺を1本持ち上げる
};

// タイマーが1秒減る時刻の一覧。[時刻, 残り秒, ゆっくりか（カチを大きく鳴らすか）]
const ticks = [];
const add = (t, v, slow) => ticks.push([+t.toFixed(4), v, slow]);
// 3:00 → 2:30：ふつうの10倍（0.1秒より少し速い 0.08秒ごと）
for (let k = 1; k <= 30; k++) add(T.start + 0.08 * k, 180 - k, false);
// 2:30 → 2:10：間がだんだん空く（20回。間は 1.09 倍ずつ伸び、合計で 3.7秒）
{ const n = 20, r = 1.09, span = 8.3 - T.slow, a = span * (r - 1) / (r ** n - 1); let t = T.slow;
  for (let k = 1; k <= n; k++) { t += a * r ** (k - 1); add(t, 150 - k, true); } }
// 2:10 → 2:09：スマホを見て顔を上げたところで1秒
add(9.9, 129, true);
// 2:09 → 1:58：早回し（0.05秒ごと）
for (let k = 1; k <= 11; k++) add(10.35 + 0.05 * k, 129 - k, false);
// 1:58 → 1:57：日が沈んで昇ったあと
add(12.7, 117, true);
// 1:57 → 1:30：早回し
for (let k = 1; k <= 27; k++) add(12.9 + 0.5 * (k - 1) / 26, 117 - k, false);
// 1:30 → 1:29：腕立て・本・編み物のあと
add(15.85, 89, true);
// 1:29 → 0:10：早回し（1.0秒で79回）
for (let k = 1; k <= 79; k++) add(16.0 + 1.0 * (k - 1) / 78, 89 - k, false);
// 0:10 → 0:01：また遅くなる（9回。間は 1.25 倍ずつ伸び、合計 1.4秒）
{ const n = 9, r = 1.25, span = T.lean - 17.0, a = span * (r - 1) / (r ** n - 1); let t = 17.0;
  for (let k = 1; k <= n; k++) { t += a * r ** (k - 1); add(t, 10 - k, true); } }
// 0:01 で2秒止まり、0:00 でピピピ
add(T.beep, 0, true);
export const TICKS = ticks;

// 時刻 t のタイマーの残り秒と、最後にゆっくり進んだ時刻（数字を跳ねさせる）
export function timerAt(t) {
  let v = 180, popAt = T.start;
  for (const [ts, val, slow] of TICKS) { if (t < ts) break; v = val; if (slow) popAt = ts; }
  return { v, popAt };
}
export const fmt = v => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
export const BEEPS = [0, 0.15, 0.3, 0.6, 0.75, 0.9].map(x => T.beep + x);
