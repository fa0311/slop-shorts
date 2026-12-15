// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 22.0;

export const TITLE = { from: 0, to: 1.7 };
export const T = {
  rub0: 0.5, close1: 1.7, rubEnd1: 4.2,                 // こする（題名 → 大写し）
  lick: 4.3, lickEnd: 4.8, look: 4.9, lookEnd: 5.6,     // 指をなめかけて、まわりを見る
  cloth: 5.7, clothEnd: 6.2,                            // 台ふきんに指をつける
  close2: 6.4, rubEnd2: 8.0,                            // またこする
  knead: 8.0, shake: 9.0, blow: 10.0, blowEnd: 11.3,    // もむ・振る・吹く
  puff: 10.3, puffTop: 10.75, flat: 10.9, flatEnd: 11.15, // ふくらみかけて、ぺたん
  kid: 11.5, kidIn: 12.0, kidOpen: 12.05, kidOpenEnd: 12.35,
  kidPut: 12.5, kidPutEnd: 13.1, kidOut: 13.2, kidGone: 14.0,
  watch: 11.9,                                          // 主人公が子どもを見る
  queue: 14.0, melt: 16.2, meltEnd: 17.2,               // 列ができる・アイスがとける
  putDown: 17.2, putDownEnd: 17.6, cover: 17.7, coverEnd: 18.1,
  open: 18.4, openEnd: 18.75, peek: 18.9, peekEnd: 19.3,
  reach: 19.6, reachEnd: 20.4, shut: 20.45, shutEnd: 20.6, lineEyes: 20.7,
};
// 並ぶ人が着く時刻（3人、そのあと2人）
export const QUEUE = [14.1, 14.4, 14.7, 15.3, 15.6];

// 指でこすっている区間
export const RUBS = [[T.rub0, T.rubEnd1], [T.close2 - 0.1, T.rubEnd2 - 0.1], [14.3, 17.1]];
export const RUB_HZ = 4;

// 経過の表示。[時刻, 数, 単位] の切り替わりの一覧
const steps = [[0, 0, '秒']];
for (let k = 1; k <= 3; k++) steps.push([T.rub0 + (3.4 / 3) * k, k, '秒']);           // 0→3秒（0.5〜3.9）
for (let k = 4; k <= 20; k++) steps.push([T.lick - 0.1 + (3.5 / 17) * (k - 3), k, '秒']); // 3→20秒（4.2〜7.7）
for (let k = 21; k <= 59; k++) steps.push([T.knead + (3.2 / 40) * (k - 20), k, '秒']);   // 20→59秒（8.0〜11.2）
steps.push([11.3, 1, '分']);
[[14.6, 2], [15.2, 3], [15.9, 4], [16.6, 5]].forEach(([t, v]) => steps.push([t, v, '分']));
export const STEPS = steps;
export function elapsedAt(t) {
  let cur = STEPS[0];
  for (const s of STEPS) { if (t < s[0]) break; cur = s; }
  return { num: String(cur[1]), unit: cur[2], popAt: cur[0] };
}

// カメラの切り替え（場面は1つ。カットで切り替える）
export const SHOTS = [
  [0, 'mid'], [T.close1, 'close'], [T.rubEnd1, 'mid'], [T.close2, 'close'], [T.rubEnd2, 'mid'],
  [T.kid, 'kid'], [T.queue, 'queue'], [T.melt, 'ice'], [T.meltEnd, 'end'],
];
export function shotAt(t) { let s = SHOTS[0]; for (const x of SHOTS) { if (t < x[0]) break; s = x; } return { name: s[1], from: s[0] }; }
