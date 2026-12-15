// 映像と音の両方が参照する時間割（script.md の数値をそのまま写す）
export const FPS = 30, DUR = 23.2;

// 場面の切り替え
export const CUT = { close: 1.7, street: 3.6, tail: 10.5, aerial: 11.9, front: 15.2, eve: 20.4 };

export const T = {
  p1: [3.6, 4.2], p2: [4.6, 5.2], p3: [5.5, 6.1],
  ask: [6.2, 7.0], answer: [7.0, 7.7],
  corner: [9.2, 10.0],
  sign: 10.8, ticket: 11.3,
  stalls: 14.0,
  standUp: [15.6, 16.0], leave: [16.0, 17.4],
  shutter: [17.4, 18.1], freeze: [18.1, 18.7],
  pick: [18.7, 19.1], // 石を拾う時刻（それぞれ 0.3秒で台に置く）
  buyWalk: [19.4, 19.8], buy: 19.9,
  eveWalk: [20.6, 21.2], what: [21.3, 22.1], step: [22.0, 22.4], last: 22.4,
};

// 1〜12人目が並ぶ時刻
const JOIN_EXPL = [4.2, 5.2, 7.7, 8.0, 8.3, 8.55, 8.75, 8.92, 9.02, 9.1, 9.16, 9.2];
// 12人目以降は区間ごとに一定の比で増える
const KEYS = [[9.2, 12], [10.8, 80], [11.9, 300], [14.8, 10000]];

// 時刻 t の人数（主人公は数えない）
export function nAt(t) {
  if (t >= T.last) return 10001;
  if (t < KEYS[0][0]) { let n = 0; for (const j of JOIN_EXPL) if (t >= j) n++; return n; }
  for (let k = 0; k < KEYS.length - 1; k++) {
    const [ta, a] = KEYS[k], [tb, b] = KEYS[k + 1];
    if (t < tb) return Math.floor(a * (b / a) ** ((t - ta) / (tb - ta)) + 1e-9);
  }
  return 10000;
}
// i 人目（1から）が並ぶ時刻
export function tJoin(i) {
  if (i <= 12) return JOIN_EXPL[i - 1];
  if (i === 10001) return T.last;
  for (let k = 0; k < KEYS.length - 1; k++) {
    const [ta, a] = KEYS[k], [tb, b] = KEYS[k + 1];
    if (i <= b) return ta + Math.log(i / a) / Math.log(b / a) * (tb - ta);
  }
  return Infinity;
}
// 人数の書式（1万以上は「1万」「1万1」）
export function fmtN(n) {
  if (n < 1e4) return n.toLocaleString('en');
  const man = Math.floor(n / 1e4), r = n % 1e4;
  return man + '万' + (r ? r : '');
}

// 字幕
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { text: '靴ひもを結んでいたら行列ができた', from: 1.45 };
export const COUNTER_FROM = 1.7;
export const BUB_ASK = [[T.ask[0], T.ask[1], '何の列？']];
export const BUB_ANS = [[T.answer[0], T.answer[1], 'さあ']];
export const BUB_WHAT = [[T.what[0], T.what[1], '？']];
