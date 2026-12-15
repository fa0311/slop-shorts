// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 26.0;
// 腕立てを始める（1回目の「下」に入る）時刻
export const START = 2.7;
// REP_T[i] = (i+1)回目の腕立てが終わる（「上」に戻る）時刻。この瞬間に札の数字が変わる
export const REP_T = [3.9, 5.1, 6.1, 7.0, 7.85, 8.65, 9.4, 10.1, 10.75, 11.4, 11.95, 12.45, 12.9, 13.35, 13.75, 14.15, 14.55, 14.95];
// 場面の切り替え
export const CUT = { house: 8.65, road: 10.1, sky: 12.9, space: 14.15, quiet: 15.8, sit: 16.6, ground: 18.3 };
// 落ちの時刻
export const END = {
  putDown: 1.9,      // ボトルを床に置き始める
  reach: 17.35,      // 座ったまま手を伸ばし始める
  pinch1: 19.0,      // 1回目、指が閉じる
  hold1: 19.3,       // 閉じたまま止める（ぶれなし）
  lift1: 20.45,      // 指が開く
  pinch2: 20.75, pinch3: 21.25,
  rest: 21.7,        // 人さし指が地面に寝る
  kidIn: 21.6,       // 子どもが歩いてくる
  pick: 22.55,       // ボトルをひろう
  twist: 22.8,       // ふたをひねる
  open: 23.1,        // ぷしゅっ（ここから止める）
  place: 24.35,      // 指の上に置きに行く
  placed: 24.9,      // 置いた（ここから止める）
};
// 筋肉の倍率は 2^n。札は表の数字（14回・18回は表の書き方）
export const MUSCLE_TEXT = n => (n === 14 ? '1万6千' : n === 18 ? '26万' : null);
// たとえのスタンプ（表の「起きること」の言葉から）
export const STAMPS = [[0.45, 'ふたが開かない', 1.3], [3.9, '腕が少し太い'], [6.1, 'そでが破れる'], [7.85, '背中が天井につく'],
  [9.4, '家から上半身が出る'], [11.4, '車がよけて通る'], [13.35, '雲に頭が入る'], [14.95, '地球が少し下がる', 1.3]];

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// 時刻 t までに終えた回数
export function repsAt(t) { let n = 0; for (const r of REP_T) if (t >= r) n++; return n; }
// 0=上、1=下。最後の回のあとは上のまま
export function pushPhase(t) {
  if (t < START) return 0;
  const n = repsAt(t); if (n >= REP_T.length) return 0;
  const a = n === 0 ? START : REP_T[n - 1], b = REP_T[n], k = (t - a) / (b - a);
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * k);
}
// 「下」のいちばん低い時刻（地面がゆれる時刻）
export const BOTTOM_T = REP_T.map((b, i) => ((i === 0 ? START : REP_T[i - 1]) + b) / 2);
// 育ち具合：回数 n で、数字が変わった瞬間から 0.2秒で次の大きさへ（少し行き過ぎて戻る）
export function growIndex(t) {
  const n = repsAt(t); if (n === 0) return 0;
  const k = clamp((t - REP_T[n - 1]) / 0.22), c = 2.2;
  const back = 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
  return n - 1 + back;
}
// 表を growIndex で引く
export function table(arr, gi) { const i = Math.max(0, Math.min(arr.length - 1, Math.floor(gi))), j = Math.min(arr.length - 1, i + 1); return lerp(arr[i], arr[j], gi - i); }
