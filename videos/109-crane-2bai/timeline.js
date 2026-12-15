// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 23.6;
// 段：開始時刻、失敗回数、力の表示、アームの見た目の大きさ
export const STAGES = [
  { t: 0.0, n: 0, pow: '1', s: 1 },
  { t: 2.8, n: 2, pow: '4', s: 1.5 },
  { t: 5.2, n: 5, pow: '32', s: 2.7 },
  { t: 7.5, n: 8, pow: '256', s: 4.6 },
  { t: 9.7, n: 11, pow: '2048', s: 10 },
  { t: 11.8, n: 14, pow: '1万6千', s: 26 },
  { t: 13.8, n: 18, pow: '26万', s: 70 },
  { t: 16.0, n: 20, pow: '100万', s: 1 },
];
export const ST = STAGES.map(s => s.t);
// 各段のいちばん大きい出来事の時刻（効果音）
export const HIT = [1.0, 4.55, 6.0, 8.2, 9.85, 12.5, 14.5];
export const CUT = { roof: 11.8, sky: 13.8, end: 16.0, quiet: 18.2, open: 19.0, stuck: 19.35, poke: 20.1, alarm: 20.4 };
export const CHICK_FALL_SKY = 14.8;
export const STAMPS = [[1.2, 'なでただけ'], [8.2, '力士のあくしゅ'], [12.5, '工事のクレーン']];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function stageAt(t) { let k = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) k = i; return k; }
