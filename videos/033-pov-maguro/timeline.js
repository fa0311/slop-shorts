// 映像と音の両方が参照する時間割（台本は script.md）
export const FPS = 30, DUR = 22.0;
// LAP_T[i] = (i+1)周目が始まる時刻。14周目からは 0.594秒から毎回 0.93倍。33周目（光速）は 16.0
export const LAP_T = (() => {
  const a = [0, 3.4, 4.6, 5.6, 6.4, 7.0, 7.5, 7.9, 8.25, 8.6, 8.9, 9.2, 9.5];
  let t = 9.5, d = 0.594;
  for (let n = 14; n <= 33; n++) { t += d; d *= 0.93; a.push(n === 33 ? 16.0 : +t.toFixed(3)); }
  return a;
})();
export const CUT = { sonic: 9.5, space: 12.5, light: 16.0, hand: 17.0, grab: 18.7, face: 19.5, open: 19.9, dive: 20.8, end: 22.0 };
export const WIND = 6.4, PEEL = [8.25, 8.45, 8.7, 8.95, 9.2]; // 天井、壁4枚
// 主人公の前を通る時刻（n周目の長さの 0.85 の位置）
export const PASS = n => LAP_T[n - 1] + 0.85 * (LAP_T[n] - LAP_T[n - 1]);
export const REACH_N = [1, 2, 3, 4];
export const CAP_T = PASS(6) - 0.25;
// 心の声 [開始, 字幕の終わり, 字幕, 読み]
export const VOICE = [
  [0.25, 1.7, 'ぼくは、マグロ', 'ぼくは、マグロ'],
  [1.75, 3.65, 'あ、取ってもらえそう', 'あ、取ってもらえそう'],
  [4.7, 5.65, '速くない？', '速くない？'],
  [7.55, 8.45, '止めてぇぇ', '止めてぇぇ'],
  [14.3, 15.3, '…きれい', 'きれい'],
  [18.2, 19.0, 'あ', 'あ'],
  [19.8, 21.0, '取ってもらえた', '取ってもらえた'],
];
export const VOICE_OPT = { voice: 'zundamon-ama', speed: 1.2 };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function lapAt(t) { let n = 1; for (let i = 0; i < LAP_T.length; i++) if (t >= LAP_T[i]) n = i + 1; return n; }
export function lapPhase(t) {
  const T = LAP_T, m = T.length - 1;
  if (t >= T[m]) return m + (t - T[m]) / 0.2;
  let i = 0; while (t >= T[i + 1]) i++;
  return i + (t - T[i]) / (T[i + 1] - T[i]);
}
export const speedKmh = n => 0.15 * 2 ** n;
