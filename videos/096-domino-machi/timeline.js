// 096 の時間割と並べ方。映像（video.js）と音（audio.mjs）の両方がここを読む。台本は script.md
export const FPS = 30, DUR = 20.4;

// ============ 並ぶ物（小さい順）。h 高さ、w 幅、d 厚さ（倒れる向き）。単位 m ============
export const ITEMS = [];
const add = (kind, h, w, d, extra = {}) => ITEMS.push({ kind, h, w, d, ...extra });
// 机のドミノ 50枚：2.5cm → 25cm
for (let i = 0; i < 50; i++) { const h = 0.025 * 10 ** (i / 49); add('domino', h, 0.5 * h, 0.17 * h); }
add('book', 0.30, 0.21, 0.045);
add('board', 0.42, 0.26, 0.03);
add('chair', 0.85, 0.44, 0.44);
add('tansu', 1.25, 0.9, 0.45);
add('door', 2.0, 0.9, 0.06);
add('vending', 2.6, 1.4, 1.0);
add('booth', 3.3, 1.35, 1.35);
add('bus', 10.0, 2.5, 3.1);
for (let i = 0; i < 8; i++) { const h = 12 * 1.115 ** i; add('pole', h, 0.035 * h, 0.035 * h); }
export const B0 = ITEMS.length, NB = 92; // ビル
for (let i = 0; i < NB; i++) { const h = 30 * 1.025 ** i; add('building', h, 0.5 * h, 0.3 * h); }
{ const h = ITEMS[ITEMS.length - 1].h * 1.45; add('giant', h, 0.5 * h, 0.17 * h); }
export const N = ITEMS.length, GIANT = N - 1;
export const LAST_DOMINO = 49, DOOR = 54;

// ============ 当たる時刻 ============
// HIT[k] = k番目が押された（当たられた）時刻。間隔は一定の拍のまま、少しずつ縮める（0.115秒 → 0.072秒）
export const PUSH = 0.25; // 指が押し始める
export const HIT = (() => {
  const h = [0.55];
  for (let k = 1; k < N; k++) h[k] = h[k - 1] + 0.115 - 0.043 * ((k - 1) / (N - 2)) ** 0.9;
  return h.map(x => +x.toFixed(4));
})();
// 最後の1枚：ゆっくり傾き（音は止む）、倒れきる
export const T_TILT_END = HIT[GIANT] + 1.15; // ここまではゆっくり
export const T_LAND = HIT[GIANT] + 2.1;      // ズシン
export const T_POKE = T_LAND + 1.75;         // 指がちょんと押される
export const T_SKY = [HIT[B0 + 50], HIT[B0 + 64]]; // 上空へ上がる
export const T_DOWN = [HIT[GIANT] - 0.7, HIT[GIANT] + 0.3]; // 最後の1枚の横へ降りる

// ============ 並べ方 ============
// 各物の「前の下の辺の中央」の位置 (PX, PZ)、向き ANG（倒れる向き。+x から +z へ）、台の高さ BASE、次との間隔 GAP
export const TABLE_H = 0.33;
export const PX = [], PZ = [], ANG = [], BASE = [], GAP = [], CENTER = { x: 0, z: 0 };
const clamp01 = v => Math.max(0, Math.min(1, v));
{
  let x = 0, z = 0, a = 0, cx = 0, cz = 0;
  const SPOKE = GIANT - 6;
  for (let k = 0; k < N; k++) {
    const it = ITEMS[k];
    GAP[k] = k === LAST_DOMINO ? 0.18 : it.kind === 'pole' ? 0.42 * it.h : 0.5 * it.h;
    BASE[k] = k <= LAST_DOMINO ? TABLE_H : 0;
    // 向き：机の上はうねる。ビルからはうず巻き（だんだん内側へ巻く）。最後の6個は中心へ向かう
    let turn = 0;
    const rho = 1500 - 650 * clamp01((k - B0 + 3) / (SPOKE - B0 + 3));
    if (k === SPOKE) { cx = x - Math.sin(a) * rho; cz = z + Math.cos(a) * rho; CENTER.x = cx; CENTER.z = cz; }
    if (k <= LAST_DOMINO) a = 0.5 * Math.sin(Math.PI * k / 12.25);
    else if (k >= B0 - 3 && k < SPOKE) turn = (it.d + GAP[k]) / rho;
    else if (k >= SPOKE) {
      let d = Math.atan2(cz - z, cx - x) - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      turn = Math.max(-0.42, Math.min(0.42, d));
      if (k === GIANT) turn = 0;
    }
    // 自分の向きで置き、次へ進む
    const dirA = a + turn / 2;
    x += it.d * Math.cos(dirA); z += it.d * Math.sin(dirA);
    PX[k] = x; PZ[k] = z; ANG[k] = dirA;
    a += turn;
    x += GAP[k] * Math.cos(a); z += GAP[k] * Math.sin(a);
  }
}

export function hitIndex(t) { let n = -1; for (let k = 0; k < N; k++) if (t >= HIT[k]) n = k; return n; }
