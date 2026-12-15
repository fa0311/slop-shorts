// 映像と音の両方が参照する時間割とブランコの動き（長さはメートル）
export const FPS = 30, DUR = 24.6;
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// KT[n-1] = n回目のこぎで、いちばん高い所に着く時刻（1.2秒間隔から、だんだん短く）
export const KT = [1.5, 2.7, 3.8, 4.8, 5.7, 6.5, 7.2, 7.85, 8.5, 9.15, 9.7, 10.25, 10.8, 11.3, 11.8, 12.3, 12.75, 13.2,
  13.6, 14.0, 14.4, 14.75, 15.05, 15.35, 15.65, 15.95, 16.2, 16.45, 16.7, 16.95, 17.2, 17.4, 17.6];
export const NK = KT.length;
export const CUT = { start: 0.3, space: 14.2, quiet: 18.8, kick: 19.6, moon: 20.6, stick: 21.6, park: 22.2 };

// 高さ = 10cm × 2^(n-1)
export const Hm = n => (n <= 0 ? 0 : 0.1 * 2 ** (n - 1));
// 丸札の数字（表の行は表のとおり。ほかは 10cm×2^(n-1) を丸めた値）
export const LABEL = [
  ['10', 'cm'], ['20', 'cm'], ['40', 'cm'], ['80', 'cm'], ['1.6', 'm'], ['3.2', 'm'], ['6.4', 'm'], ['13', 'm'], ['25', 'm'],
  ['51', 'm'], ['102', 'm'], ['205', 'm'], ['410', 'm'], ['819', 'm'], ['1.6', 'km'], ['3.3', 'km'], ['6.6', 'km'], ['13', 'km'],
  ['26', 'km'], ['52', 'km'], ['105', 'km'], ['210', 'km'], ['419', 'km'], ['839', 'km'], ['1678', 'km'], ['3355', 'km'],
  ['6711', 'km'], ['1.3万', 'km'], ['2.7万', 'km'], ['5.4万', 'km'], ['11万', 'km'], ['21万', 'km'], ['43万', 'km']];
// [こぎ, 札の言葉, 表示秒数]
export const STAMPS = [[6, '鉄棒より上'], [9, 'ビルの8階'], [16, '富士山の高さ', 0.9], [18, '飛行機より上'], [21, '宇宙'], [33, '月より先']];
export const STAMP_END = [22.5, 'くつ飛ばし\n38万km', 2.1];

// ブランコ：支柱の高さ P、止まっている座面の高さ Y0、くさりの長さ L0
export const P = 2.2, Y0 = 0.45, L0 = 1.75;
// n回目の頂点でのくさりの角度（真下から、前が正）と長さ
export const peakTh = n => (n <= 0 ? 0 : n <= 5 ? Math.acos(1 - Hm(n) / L0) : n === 6 ? 2.2 : n === 7 ? 2.6 : 2.85);
export const peakL = n => (n <= 5 ? L0 : (Y0 + Hm(n) - P) / -Math.cos(peakTh(n)));
export const peakPos = n => { const th = peakTh(n), L = peakL(n); return { y: P - L * Math.cos(th), z: L * Math.sin(th) }; };

const T0 = [CUT.start, ...KT];
// 時刻 t のこぎの区間。i 回目の頂点から i+1 回目の頂点まで、s は 0→1
export function seg(t) {
  if (t <= T0[0]) return { i: 0, s: 0 };
  if (t >= T0[NK]) return { i: NK, s: 0 };
  let i = 0; while (t >= T0[i + 1]) i++;
  return { i, s: (t - T0[i]) / (T0[i + 1] - T0[i]) };
}
export const kogiAt = t => { let n = 0; for (let i = 0; i < NK; i++) if (t >= KT[i]) n = i + 1; return n; };

// 座面の位置。
// 5回目まで（と6回目へのこぎ）は普通の振り子。頂点の近くでゆっくり、下を速く通る。
// 6回目から先は、空の上で前後にゆれる：前の頂点から少し下がって後ろへ振れ、次の（2倍の）頂点へ上がる
export const SKY_FROM = 6;
export function swing(t) {
  const { i, s } = seg(t);
  if (i >= NK) { const p = peakPos(NK); return { th: 0, y: p.y, z: p.z, sky: true }; }
  if (i >= SKY_FROM) {
    const a = peakPos(i), b = peakPos(i + 1), k = sstep(0.2, 0.95, s), dip = Math.sin(Math.PI * s) ** 2;
    const y = Math.exp(lerp(Math.log(a.y), Math.log(b.y), k) - Math.log(1.22) * dip);
    const z = lerp(a.z, b.z, k) - 0.35 * b.z * Math.sin(Math.PI * clamp(s / 0.8));
    return { th: -0.9 * Math.sin(TAU * s), y, z, sky: true };
  }
  const thA = peakTh(i), thB = peakTh(i + 1), thb = Math.min(1.0, 0.7 * Math.max(thA, thB));
  const w = s - 0.82 * Math.sin(TAU * s) / TAU, k = (1 + Math.cos(TAU * w)) / 2;
  const first = w < 0.5, thPk = first ? thA : thB, LPk = first ? peakL(i) : peakL(i + 1);
  const th = -thb + (thPk + thb) * k;
  const L = thPk > 1.4 ? L0 + (LPk - L0) * sstep(1.4, thPk, th) : L0;
  return { th, y: P - L * Math.cos(th), z: L * Math.sin(th), sky: false };
}

// カメラが追う「いまの頂点」。前の頂点から次の頂点へ、高さの対数でなめらかに移る
export function track(t) {
  const { i, s } = seg(t);
  const a = i === 0 ? { y: Y0, z: 0 } : peakPos(i), b = i >= NK ? a : peakPos(i + 1), k = sstep(0, 1, s);
  return { y: Math.exp(lerp(Math.log(a.y), Math.log(b.y), k)), z: lerp(a.z, b.z, k) };
}
