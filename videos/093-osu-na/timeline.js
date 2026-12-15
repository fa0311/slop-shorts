// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む
export const FPS = 30, DUR = 21.0;

export const T = {
  titleEnd: 1.2,   // 題名が消える
  stop: 9.25,      // 21回目：指が止まる
  flip: 9.7,       // 札がくるりと回り始める
  flipEnd: 10.25,  // 「もっと押せ」が正面
  rapid: 11.0,     // 連打の始まり
  wall: 11.9,      // 壁が倒れ始める
  wallEnd: 12.5,   // 壁が地面に着く
  off: 17.6,       // 最後の1回：全部消える
  glow: 18.4,      // 0.8秒後、ボタンだけ赤く光る
};

// 1〜20回目に押す時刻。間隔は 1.2, 1.1, 1.0, 0.85, 0.7, 0.6, 0.5（〜8回目）、そのあと 0.3 → 0.1（〜20回目）
export const P = [0.5];
for (const g of [1.2, 1.1, 1.0, 0.85, 0.7, 0.6, 0.5]) P.push(+(P.at(-1) + g).toFixed(3));
for (let i = 0; i < 12; i++) P.push(+(P.at(-1) + 0.3 - 0.2 * i / 11).toFixed(3));

// 22回目からの連打。間隔 0.1 → 0.07。最後の1回は T.off
export const R = [];
for (let y = T.rapid; y < T.off - 0.06;) { R.push(+y.toFixed(3)); y += 0.1 - 0.03 * (y - T.rapid) / (T.off - T.rapid); }
R.push(T.off);

// 押した回数（21回目は止まった時刻に数える）
export function count(t) {
  let n = 0; for (const p of P) if (p <= t) n++;
  if (t < T.stop) return n;
  let m = 0; for (const p of R) if (p <= t) m++;
  return 21 + m;
}
// 直前に回数が変わった時刻
export function lastPress(t) {
  let a = -9; for (const p of P) if (p <= t) a = p;
  if (t >= T.stop) a = T.stop;
  for (const p of R) if (p <= t) a = p;
  return a;
}
