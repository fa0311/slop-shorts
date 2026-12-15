// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.0;
// R[n-1] = スヌーズ n回目のあとの目覚ましが鳴り始める時刻（うるささ 2^n 倍。丸札もここで変わる）
export const R = [1.7, 2.9, 4.0, 5.0, 5.8, 6.6, 7.3, 7.9, 8.5, 9.15, 9.7, 10.2,
  10.7, 11.1, 11.5, 11.9, 12.3, 12.7, 13.05, 13.4, 13.75, 14.1, 14.45, 14.8,
  15.2, 15.55, 15.9, 16.25, 16.6, 16.95];
// 最初の（ふつうの）目覚まし
export const R0 = 0.3, H0 = 1.15;
export const CUT = { town: R[12], space: R[23], end: R[29], pop: 18.0, quiet: 18.8, reveal: 18.8, push: 20.3, open: 21.95, sit: 22.1 };
// 段（表の行）。[スヌーズ回数, 札の文言]
export const STEPS = [[3, 'そうじ機'], [6, '工事現場'], [9, 'ジェット機の真横'], [13, '町じゅう起床'], [18, '火山の噴火なみ'], [24, '地球の裏でも朝'], [30, '目覚ましが限界']];
export const stepT = n => R[n - 1];
// 部屋の場面で手が時計を止める時刻（n=0 は最初の目覚まし）
export function slapT(n) { if (n === 0) return H0; const g = R[n] - R[n - 1]; return R[n - 1] + Math.min(0.72, 0.6 * g); }
export const ROOM_N = 12; // 部屋で鳴るのは 12回目まで
// うるささの表示（表の数字に合わせ、万・億の位より下は切り捨てる）
export function loudText(n) {
  const v = 2 ** n;
  if (v < 1e4) return String(v);
  if (v < 1e8) return Math.floor(v / 1e4) + '万';
  return Math.floor(v / 1e8) + '億';
}
export function snoozeAt(t) { let n = 0; for (let i = 0; i < R.length; i++) if (t >= R[i]) n = i + 1; return n; }
// 町の明かりの輪の半径（13回目から。18回目に 75）
export const LK = Math.log(75 / 4) / (R[17] - R[12]);
export const LR = t => 4 * Math.exp(LK * (t - R[12]));
// 雲を吹き飛ばす音の輪の半径（18回目から）
export const CK = Math.log(150 / 12) / 2.0;
export const CR = t => 12 * Math.exp(CK * (t - R[17]));
// 地球の夜の側に明かりが広がる角度（24回目から、30回目の少し前に全部）
export const EARTH_DONE = 16.6;
export const BUBBLES = [[2.45, 3.4, 'あと5分…']];
export const MOM_BUBBLE = [[20.6, 21.8, 'ごはんよ']];
