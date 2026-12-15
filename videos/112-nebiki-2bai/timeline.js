// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 22.5;
// 値引きの段。値段 = 500 × (1 − 割引%/100) = 500 − 5×割引%
export const STEPS = [
  { h: 17, at: 1.7, pct: 10 },
  { h: 18, at: 3.1, pct: 20 },
  { h: 19, at: 4.4, pct: 40 },
  { h: 20, at: 5.6, pct: 80 },
  { h: 21, at: 6.7, pct: 160 },
  { h: 22, at: 8.9, pct: 320 },
  { h: 23, at: 11.0, pct: 640 },
].map(s => ({ ...s, price: 500 - 5 * s.pct }));
export const STICK = 0.3; // 段の頭からシールが貼られるまで
export const T = {
  reach: 3.75, reachBack: 4.05,           // 18時：手を出しかけて引っこめる
  gather: 4.95, gatherEnd: 5.4,           // 19時：客が集まる
  twitch: [6.2, 6.42],                    // 20時：全員の手がぴくっ
  reg21: 7.4, coin: 7.75, coinEnd: 8.2,   // 21時：レジで300円を渡す
  wide22: 9.5,                            // 22時：山もりのかご、お金が飛ぶ
  wide23: 11.7, apron: 11.95, join: 12.15, joinEnd: 12.8, // 23時：店員がエプロンをぬいで並ぶ
  close: 13.1, take: 13.35, walk: 13.7,   // 閉店まぎわ：最後の1個を取る
  reg2: 14.3, drawer: 14.5, drawerEnd: 14.8, // レジのお金は空
  quiet: 15.4, key: 16.2, keyGive: 16.6, keyEnd: 17.1, // 0.8秒の静けさ → かぎを渡す
  next: 18.0, nextStick: 18.9, nextWide: 19.5,         // 次の日の17時
};
// カメラの切り替え [開始, 名前, 段の番号]
export const SHOTS = [
  [0, 'main'],
  [1.7, 'stick', 0], [2.3, 'main'],
  [3.1, 'stick', 1], [3.65, 'main'],
  [4.4, 'stick', 2], [4.95, 'wide1'],
  [5.6, 'stick', 3], [6.1, 'wide1'],
  [6.7, 'stick', 4], [T.reg21, 'reg'],
  [8.9, 'stick', 5], [T.wide22, 'store'],
  [11.0, 'cry', 6], [T.wide23, 'store2'],
  [T.close, 'main'], [T.reg2, 'reg2'], [T.drawerEnd - 0.1, 'drawer'], [T.quiet, 'side'],
  [T.next, 'next'], [T.nextStick, 'nstick'], [T.nextWide, 'next2'],
];
export function shotAt(t) { let s = SHOTS[0]; for (const x of SHOTS) if (t >= x[0]) s = x; return { from: s[0], name: s[1], k: s[2] }; }
export function stepAt(t) { let k = -1; STEPS.forEach((s, i) => { if (t >= s.at + STICK) k = i; }); return k; }
