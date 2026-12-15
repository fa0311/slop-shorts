// 映像と音の両方が参照する時間割
import { clamp, sstep } from '../../lib/util.js';
export const FPS = 30, DUR = 24.6;
// F[n] = n回目の折りが終わる時刻（数字が変わる時刻）。F[0] は使わない
export const F = (() => {
  const f = [0, 1.75, 2.15, 2.55, 2.95, 3.35, 3.75, 5.0, 5.4, 5.8, 7.1, 7.65, 8.0, 8.35,
    9.1, 9.5, 9.8, 10.05, 10.3, 10.55, 11.0,
    12.25, 12.45, 12.65, 12.85, 13.05, 13.25, 13.55,
    14.8, 15.05, 15.35];
  for (let n = 31; n <= 41; n++) f[n] = 16.2 + (n - 31) * 0.09;
  f[42] = 17.75;
  return f.map(x => +x.toFixed(3));
})();
export const NMAX = 42;
// 折る動き（めくれる半分が回る）の長さ
export const D = F.map((f, n) => (n === 0 ? 0 : n === 42 ? 0.5 : Math.min(0.3, 0.8 * (f - F[n - 1]))));
// 場面の切り替え
export const CUT = { site: 8.7, sky: 12.0, space: 14.55, moon: 17.25, quiet: 18.95, cls: 19.75, close: 21.3, look: 22.9 };
// 庭での出来事
export const Y = {
  strain: 3.85, jump: 4.6,             // 手で7回目を試して顔が赤くなる → 跳び乗る
  call: [6.15, 6.85],                  // 「お父さーん！」
  dadWalk: [6.2, 6.7], dadHop: 6.75,   // 父が来て、2人で跳ぶ（10回目）
  off: [7.15, 7.45],                   // 2人が降りる
  car: [7.2, 8.7],                     // 車が来て行き来する
};
// 教室
export const C = { write: [20.2, 21.2] };
// 札（表の言葉そのまま）
export const STAMPS = [[7, 'ふつうはここまで', 1.15], [14, '自分の背をこえた', 1.15], [20, 'ビル30階', 1.0],
  [27, '飛行機より上', 1.0], [30, '宇宙', 1.1], [42, '月に届いた', 1.2]];

// 時刻 t で折り終えた回数
export function foldsAt(t) { let n = 0; for (let i = 1; i <= NMAX; i++) if (t >= F[i]) n = i; return n; }
// 折っている最中なら { n: 折り終えた回数, k: 折っている回, p: 0→1 }、そうでなければ k = 0
export function foldState(t) {
  const n = foldsAt(t), k = n + 1;
  if (k <= NMAX && t >= F[k] - D[k]) return { n, k, p: sstep(F[k] - D[k], F[k], t) };
  return { n, k: 0, p: 0 };
}
// なめらかな回数（折っている間に n → n+1）
export function nSmooth(t) { const s = foldState(t); return s.k ? s.n + s.p : s.n; }
// 厚さ（mm）
export const mm = n => 0.1 * 2 ** n;
export { clamp };
