// 映像（ブラウザ）と音（node）の両方から使う小さな関数
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
// a から b の間で 0→1 になめらかに変わる
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// 時刻 c を中心に幅 w で 0→1→0 と山になる
export const bump = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
// 種を決めると毎回同じ列を返す乱数。Math.random は使わない（書き出すたびに絵が変わるため）
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// 8 → "8"、0.6 → "0.6"、1234 → "1,234"、39322 → "3万9322"、1288490188 → "12億8849万"
// 10未満は、整数ならそのまま、小数なら小数1桁で返す
export function fmtJP(v) {
  if (v < 10) return Number.isInteger(v) ? String(v) : v.toFixed(1);
  if (v < 1e4) return Math.round(v).toLocaleString('en');
  if (v < 1e8) { const man = Math.floor(v / 1e4), r = Math.round(v % 1e4); return man + '万' + (man < 100 ? String(r).padStart(4, '0') : ''); }
  return Math.floor(v / 1e8) + '億' + Math.round((v % 1e8) / 1e4) + '万';
}
