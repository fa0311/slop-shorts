// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.0;
export const T = {
  coin: 0.15, press: 0.4, buy: 0.55,   // 小銭を入れる・ボタン・買った1本が出る
  spin1: 0.85,                         // 1回目の回転
  turn: 2.5,                           // 人物がこちらを向く
  aerial: 12.6,                        // 上空から
  back: 16.0,                          // 自販機に戻る
  lose: 18.55,                         // 最後のけたが 6 で止まる
  last: 19.25,                         // 最後の1本（ことん）
  respin: 19.8,                        // 数字がまた回り始める
};
// 回転：k 回目（0 始まり）の開始 s とそろう時刻 e。回る時間は 1.5秒から 0.72倍ずつ縮み、0.2秒で止まる
export const SPINS = [];
{
  let t = T.spin1;
  for (let k = 0; k < 20; k++) {
    const d = Math.max(0.2, 1.5 * 0.72 ** k);
    SPINS.push({ s: t, e: t + d });
    t += d + Math.max(0.1, 0.55 * 0.75 ** k);
  }
}
export const WIN = SPINS.map(s => s.e);
T.hold = WIN[19];                      // 当たり 20回
// 時刻 t までの当たりの回数
export const winsAt = t => WIN.filter(w => t >= w).length;
// 4けたの止まる時刻（最後のけたは e）
export const reelStop = (sp, d) => (d === 3 ? sp.e : sp.s + (sp.e - sp.s) * (0.42 + 0.17 * d));
// 戻った場面の回転：7・7・7 と止まり、最後のけたはゆっくり 6 で止まる
export const SLOW = { s: T.back + 0.15, stops: [16.75, 17.25, 17.75, T.lose], dist: [20, 20, 20, 39], pow: [3, 3, 3, 2.6] };
// 戻った場面の d けた目の進み（7 から何けた進んだか）。x は 0〜1
export const slowAdv = (d, x) => SLOW.dist[d] * (1 - (1 - x) ** SLOW.pow[d]);

// 当たり k 回目に出る本数（画面に描く本数）。本当の本数は 2^(k-1)。
// 1〜6回目は本当の本数、7回目から倍々で増やし 400本で頭打ち、20回目は上空の場面まで出続ける
export const VIS = WIN.map((_, k) => (k < 19 ? Math.min(2 ** k, 400) : 1400));
// 缶の出る時刻の表。0 は買った1本、1〜7 は腕の中、8〜 は道へ
export const EMIT = [T.buy];
WIN.forEach((w, k) => {
  const n = VIS[k], a = w + 0.12;
  const span = k < 3 ? 0.14 * (n - 1) : k < 6 ? [0.4, 0.35, 0.3][k - 3] : (k < 19 ? WIN[k + 1] + 0.12 : T.aerial) - a;
  for (let j = 0; j < n; j++) EMIT.push(a + (n > 1 ? span * j / (k < 3 ? n - 1 : n) : 0));
});
export const ARMS = 8, ROLL = 120;   // 腕に抱える本数、道に転がる本数（残りは山になる）
