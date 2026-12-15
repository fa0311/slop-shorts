// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30;
export const N_BOX = 40;           // 開ける箱の数（金色の箱は数えない）
export const R = 0.78;             // 1つ内側の箱の大きさの比

// 開け方：tape（段ボール）ribbon（リボン）drawer（引き出し）flop（花のように倒れる）lift（上に抜ける）twist（ねじ）burst（ふたと壁が飛ぶ）
// 箱 k（0 から）ごとに { kind, o0: 開き始め, o1: 開き終わり, z0, z1: 次の箱へ寄る区間 }
export const BOX = [];
BOX.push({ kind: 'tape', o0: 0.3, o1: 2.7, peel1: 2.0, z0: 2.7, z1: 3.1 });
BOX.push({ kind: 'ribbon', o0: 3.1, o1: 4.4, untie1: 3.85, z0: 4.4, z1: 4.8 });
BOX.push({ kind: 'drawer', o0: 4.8, o1: 5.6, z0: 5.6, z1: 6.0 });
BOX.push({ kind: 'flop', o0: 6.0, o1: 6.8, z0: 6.8, z1: 7.2 });
// 5〜12箱目：1つの間隔 1.2秒 → 0.3秒（等比で縮める）
const FAST = ['lift', 'drawer', 'flop', 'twist'];
let t = 7.2;
for (let i = 0; i < 8; i++) {
  const d = 1.2 * (0.3 / 1.2) ** (i / 7);
  BOX.push({ kind: FAST[i % 4], o0: t, o1: t + d * 0.62, z0: t + d * 0.62, z1: t + d });
  t += d;
}
// 13〜40箱目：1つ 0.08秒
export const STEP = 0.08;
for (let i = 12; i < N_BOX; i++) {
  const last = i === N_BOX - 1;
  BOX.push({ kind: 'burst', o0: t, o1: t + 0.05, z0: last ? Infinity : t, z1: last ? Infinity : t + STEP });
  t += STEP;
}
export const T = {
  titleEnd: 1.2,
  burst0: BOX[12].o0,
  still: t,                // 米粒ほどの金色の箱だけ。止まる
  goldOpen: t + 1.0,       // 金の箱がゆっくり開く
  pop: t + 3.6,            // 段ボール箱がぼんっと出る
};
export const DUR = +(T.pop + 1.9).toFixed(2);
