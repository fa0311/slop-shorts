// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 23.0;
// SN[i] = (i+1)回目のくしゃみの時刻
export const SN = [1.6, 2.8, 4.0, 5.1, 6.1, 7.0, 7.8, 8.6, 9.3, 10.0, 10.6, 11.2, 11.8];
// 場面の切り替え：庭（7回目）、町の上（10回目）、宇宙（13回目）、静けさ、落ち
export const CUT = { garden: 7.8, town: 10.0, space: 11.8, quiet: 14.2, end: 15.0 };
// 落ちの時刻
export const END = { sniff: 15.3, itch: 15.9, bubble: 16.4, bubbleEnd: 17.9, relief: 17.7, boxIn: 16.6, boxArrive: 19.4, grab: 19.6, blow: 20.4, blowEnd: 21.9 };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// 時刻 t までに出たくしゃみの回数（0〜13）
export function countAt(t) { let n = 0; for (const s of SN) if (t >= s) n++; return n; }
// 風の速さ（時速 km）：1回目 10km、1回ごとに2倍 → 10 × 2^(n−1)
export const speedKmh = n => 10 * 2 ** (n - 1);
// 札に出す数字。1万を超えたら表の書き方（1万・2万・4万）にそろえる
export const speedText = n => { const v = speedKmh(n); return v < 1e4 ? v.toLocaleString('en') : Math.floor(v / 1e4) + '万'; };
export const STAMPS = [[3, '原付', 1.0], [5, 'プロの速球', 0.85], [7, '新幹線の2倍', 0.8], [8, '音速をこえた', 1.15], [13, '地球を出られる', 1.8]];
// くしゃみの直前に息を吸う長さ
export const PRE = 0.32;
