// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.3;
// LICK[n-1] = n回目になめた時刻（33回）
export const LICK = [
  1.8, 3.0, 4.0, 4.9, 5.8, 6.4, 7.0, 7.9, 8.4, 8.9,       // 1〜10（地上）
  9.9, 10.25, 10.6, 10.95, 11.3, 12.2, 12.5, 12.8, 13.1, 13.4, // 11〜20（空）
  14.3, 14.55, 14.8, 15.05,                                // 21〜24（空が暗くなる）
  15.3,                                                    // 25（宇宙ステーション）
  16.4, 16.6, 16.8, 17.0, 17.2, 17.4, 17.6, 17.8,          // 26〜33（地球と月）
];
export const CUT = { sky: 9.9, station: 15.3, wide: 16.4, home: 18.6, mom: 19.4, momTo: 20.6, nod: 20.2, snap: 20.5, still: 20.8, look: 22.0, moon: 22.6, end: DUR };
export const BIRD_LAND = 9.45;      // 鳥が段にとまる
export const GRAB = 16.0;           // 宇宙飛行士が段をすくう
export const STAMPS = [[4, '自分の背より高い'], [7, '2階の屋根'], [15, '雲の中'], [25, '宇宙'], [33, '月にとどいた']];
export const PAL = [0xff8fb1, 0xfff1d0, 0x7a4a2e, 0x8fd16a, 0x6cc8ff, 0xffa64d, 0xffe14d, 0xb68cff];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// 時刻 t までになめた回数
export function lickCount(t) { let n = 0; for (const l of LICK) if (t >= l) n++; return n; }
export const lickAt = t => { const n = lickCount(t); return n ? LICK[n - 1] : -9; };
// 段の数 = 2^n。高さ = 5cm × 段の数
export const stages = n => 2 ** n;
export const heightM = n => 0.05 * 2 ** n;
// 伸びている途中も含めた、なめた回数（なめてから GROW 秒で次の高さへ）
export const GROW = 0.25;
export function lickPhase(t) { const n = lickCount(t); if (!n) return 0; return n - 1 + sstep(LICK[n - 1], LICK[n - 1] + GROW, t); }

// 高さの書き方：1m未満は cm、10m未満は小数1桁の m、1km未満は m、10km未満は小数1桁の km、1万km未満は km、それ以上は万km
export function fmtHeight(n) {
  const m = heightM(n);
  if (m < 1) return [String(Math.round(m * 100)), 'cm'];
  if (m < 10) return [m.toFixed(1), 'm'];
  if (m < 1000) return [String(Math.round(m)), 'm'];
  const km = m / 1000;
  if (km < 10) return [km.toFixed(1), 'km'];
  if (km < 10000) return [String(Math.round(km)), 'km'];
  const man = km / 10000;
  return [man < 10 ? man.toFixed(1) + '万' : Math.round(man) + '万', 'km'];
}

// カメラの区間：keys = [[時刻, 値...]]。各キーの時刻から dur 秒で次の値へ移る
export function keyed(t, keys, dur = 0.35, logIdx = []) {
  let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
  const a = keys[Math.max(0, i - 1)], b = keys[i];
  const k = i === 0 ? 1 : sstep(b[0], b[0] + dur, t);
  return b.slice(1).map((v, j) => (logIdx.includes(j + 1) ? Math.exp(lerp(Math.log(a[j + 1]), Math.log(v), k)) : lerp(a[j + 1], v, k)));
}

// 宇宙の場面：地球の半径 = 10（6371km）。月の中心は地球の中心から 609、半径 6（下の面まで地表から 593）
export const EARTH_KM = 6371, MOON_C = 609, MOON_R = 6;
export const unitsOf = m => m / 1000 / EARTH_KM * 10;
// 塔が月にとどく時刻
export const MOON_HIT = (() => { let a = LICK[32], b = LICK[32] + GROW; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (unitsOf(heightM(lickPhase(m))) < MOON_C - MOON_R - 10) a = m; else b = m; } return b; })();
