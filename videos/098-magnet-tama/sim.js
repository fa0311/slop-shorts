// 098 の物理（自前の計算）。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ結果を使う。
// 時刻 0 から 1/HZ 秒ずつ進め、玉の位置（1/REC 秒ごと）、当たった回数、形になった時刻を配列にためる。
import { rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const HZ = 300, REC = 60;
export const R = 13;                 // 玉の半径
export const W = 1080, H = 1920;
const N = TL.N, SP = 27;
export const SETTLE = [0.3, 0.55]; // 磁石が入ってからこの間に、玉どうしの当たりを消す
const OM = 13, ZETA = 0.6, VMAX = 3200; // 吸い寄せのばね（強さ・ねばり）と速さの上限

// ---- 形（中心からの位置の配列 [x, y, ...]。画面の y は下向き） ----
function lattice(sp, half) {
  const pts = [], dy = sp * Math.sqrt(3) / 2;
  for (let j = -half; j <= half; j++) for (let i = -half; i <= half; i++) pts.push([(i + (j & 1) / 2) * sp, j * dy]);
  return pts;
}
// 点 p が形に入る最小の拡大率。小さい順に N 個とる（形の中心から外へ埋まる）
function fillShape(inside, sp, n, rot = 0) {
  const pts = lattice(sp, 40).map(([x, y]) => {
    let lo = 0, hi = 4000;
    for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (inside(x / m, y / m)) hi = m; else lo = m; }
    return [x, y, hi + 1e-6 * Math.atan2(y, x)];
  });
  pts.sort((a, b) => a[2] - b[2]);
  const sel = pts.slice(0, n);
  const mx = sel.reduce((s, p) => s + p[0], 0) / n, my = sel.reduce((s, p) => s + p[1], 0) / n;
  const c = Math.cos(rot), s = Math.sin(rot);
  return sel.map(([x, y]) => [(x - mx) * c - (y - my) * s, (x - mx) * s + (y - my) * c]);
}
function rings(radii, n, phase = 0) {
  const sum = radii.reduce((a, b) => a + b, 0), out = [], ringOf = [];
  let left = n;
  radii.forEach((r, k) => {
    const c = k === radii.length - 1 ? left : Math.round(n * r / sum); left -= c;
    for (let i = 0; i < c; i++) { const a = phase * k + (i / c) * 2 * Math.PI; out.push([r * Math.cos(a), r * Math.sin(a)]); ringOf.push(k); }
  });
  return { pts: out, ringOf };
}
function polyInside(poly) {
  return (x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
}
const starPoly = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 0.6 : 1, a = -Math.PI / 2 + i * Math.PI / 5; return [r * Math.cos(a), r * Math.sin(a)]; });

export function shapes() {
  const sphere = fillShape((x, y) => x * x + y * y <= 1, SP, N);
  const ring = lattice(SP, 40).map(([x, y]) => [x, y, Math.hypot(x, y)]).filter(p => p[2] >= 230).sort((a, b) => a[2] - b[2]).slice(0, N).map(([x, y]) => [x, y]);
  const hex = fillShape((x, y) => Math.abs(y) <= Math.sqrt(3) / 2 && Math.sqrt(3) * Math.abs(x) + Math.abs(y) <= Math.sqrt(3), 28, N);
  const heart = fillShape((x, y) => { const Y = -y; const q = x * x + Y * Y - 1; return q * q * q - x * x * Y * Y * Y <= 0; }, SP, N);
  const star = fillShape(polyInside(starPoly), 26, N);
  // うず巻き：2本の腕（前半 N/2 個と後半 N/2 個）。腕どうしの間は 32px、同じ腕の巻きの間は 64px
  const spiral = []; for (let arm = 0; arm < 2; arm++) { const b = 64 / (2 * Math.PI); let th = 36 / b; for (let i = 0; i < N / 2; i++) { const r = b * th; spiral.push([r * Math.cos(th + Math.PI * arm), r * Math.sin(th + Math.PI * arm)]); th += 26.5 / Math.hypot(r, b); } }
  const fin = rings(Array.from({ length: 17 }, (_, k) => 30 * (k + 1)), N - 1, 0.11);
  return { list: [sphere, ring, hex, heart, star, spiral, fin.pts], finRing: fin.ringOf };
}

// 形ごとの、時刻 tau（磁石が入ってから）の回転角
export function shapeAngle(k, tau) {
  if (k === 5) return TL.SPIN * tau;
  if (k === 3) return 0.12 * Math.sin(tau * 3.2);
  if (k === 4) return 0.05 * Math.sin(tau * 4);
  if (k === 6) return 0.18 * tau;
  return 0.3 * tau;
}

// 玉と目標を、角度でいくつかの組に分け、組の中は中心からの近さで合わせる（交差を減らす）
function assign(bx, by, ids, tg) {
  const n = ids.length, G = 30;
  const bo = ids.map(i => [i, Math.atan2(by[i] - TL.CY, bx[i] - TL.CX), Math.hypot(bx[i] - TL.CX, by[i] - TL.CY)]).sort((a, b) => a[1] - b[1]);
  const to = tg.map((p, j) => [j, Math.atan2(p[1], p[0]), Math.hypot(p[0], p[1])]).sort((a, b) => a[1] - b[1]);
  const map = new Int32Array(N).fill(-1);
  for (let g = 0; g < G; g++) {
    const a = Math.floor(g * n / G), b = Math.floor((g + 1) * n / G);
    const bs = bo.slice(a, b).sort((p, q) => p[2] - q[2]), ts = to.slice(a, b).sort((p, q) => p[2] - q[2]);
    bs.forEach((p, k) => { map[p[0]] = ts[k][0]; });
  }
  return map;
}

export function simulate() {
  const rnd = rng(98), dt = 1 / HZ, steps = Math.round(TL.DUR * HZ), sub = HZ / REC;
  const { list, finRing } = shapes();
  const x = new Float64Array(N), y = new Float64Array(N), vx = new Float64Array(N), vy = new Float64Array(N);
  const walled = new Uint8Array(N);
  // 始め：散らばる先と、そこへ四方の画面外から流れこむ
  const hx = new Float64Array(N), hy = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    hx[i] = 40 + rnd() * (W - 80); hy[i] = 80 + rnd() * (H - 160);
    const side = i % 4, out = 30 + rnd() * 900;
    x[i] = side === 0 ? -out : side === 1 ? W + out : hx[i];
    y[i] = side === 2 ? -out : side === 3 ? H + out : hy[i];
    if (side < 2) y[i] = hy[i] + (rnd() - 0.5) * 300; else x[i] = hx[i] + (rnd() - 0.5) * 300;
    const sp = 1400 + rnd() * 600, dx = hx[i] - x[i], dy = hy[i] - y[i], d = Math.hypot(dx, dy);
    vx[i] = sp * dx / d; vy[i] = sp * dy / d;
  }
  // 遅れる玉：うず巻きの外の端にいる玉
  let lateId = -1;
  const frames = [], clicks = [], forms = new Array(7).fill(null);
  let cur = -1, map = null, finMap = null, spiMap = null, exploded = -1, clickN = 0, clickV = 0;
  const cell = 2 * R + 2, GW = Math.ceil(W / cell), GH = Math.ceil(H / cell);
  const head = new Int32Array(GW * GH), next = new Int32Array(N);
  for (let s = 0; s <= steps; s++) {
    const t = s * dt;
    // 場面の切り替え
    let k = -1; for (let j = 0; j < TL.S.length; j++) if (t >= TL.S[j]) k = j;
    if (k !== cur) {
      cur = k;
      const ids = []; for (let i = 0; i < N; i++) if (k < 6 || i !== lateId) ids.push(i);
      map = assign(x, y, ids, list[k]);
      if (k === 6) finMap = map;
      if (k === 5) spiMap = map;
      if (k === 5) { let best = -1, br = -1; list[5].forEach((p, j) => { const r = Math.hypot(p[0], p[1]); if (r > br) { br = r; best = j; } }); for (let i = 0; i < N; i++) if (map[i] === best) lateId = i; }
    }
    const ex = k >= 0 && k < 6 && t >= TL.E[k];
    if (ex && exploded !== k) {
      exploded = k;
      for (let i = 0; i < N; i++) {
        const a = Math.atan2(y[i] - TL.CY, x[i] - TL.CX) + (rnd() - 0.5) * 0.5, v = 1400 + rnd() * 1200;
        vx[i] = v * Math.cos(a); vy[i] = v * Math.sin(a);
      }
      if (k === 5) { walled[lateId] = 0; vx[lateId] = 2600; vy[lateId] = -2600; } // 1個だけ右上の画面外へ
    }
    const tg = list[Math.max(k, 0)], ang = k >= 0 ? shapeAngle(k, t - TL.S[k]) : 0, ca = Math.cos(ang), sa = Math.sin(ang);
    const wr = k >= 0 ? (shapeAngle(k, t - TL.S[k] + 1e-3) - ang) / 1e-3 : 0;
    for (let i = 0; i < N; i++) {
      let ax = 0, ay = 0;
      if (i === lateId && k === 6) { /* 遠くへ飛んでいったまま */ }
      else if (k < 0) { const w = 4.5; ax = w * w * (hx[i] - x[i]) - 2 * 0.75 * w * vx[i]; ay = w * w * (hy[i] - y[i]) - 2 * 0.75 * w * vy[i]; }
      else if (!ex) {
        const p = tg[map[i]], txx = TL.CX + p[0] * ca - p[1] * sa, tyy = TL.CY + p[0] * sa + p[1] * ca;
        const tvx = -wr * (tyy - TL.CY), tvy = wr * (txx - TL.CX); // 目標が回る速さ
        ax = OM * OM * (txx - x[i]) - 2 * ZETA * OM * (vx[i] - tvx) - wr * wr * (txx - TL.CX); ay = OM * OM * (tyy - y[i]) - 2 * ZETA * OM * (vy[i] - tvy) - wr * wr * (tyy - TL.CY);
      }
      vx[i] += ax * dt; vy[i] += ay * dt;
      const sp = Math.hypot(vx[i], vy[i]); if (sp > VMAX && !(i === lateId && k >= 5)) { vx[i] *= VMAX / sp; vy[i] *= VMAX / sp; }
      x[i] += vx[i] * dt; y[i] += vy[i] * dt;
      if (!walled[i] && x[i] > R && x[i] < W - R && y[i] > R && y[i] < H - R && !(i === lateId && k >= 5)) walled[i] = 1;
      if (walled[i]) {
        if (x[i] < R) { x[i] = R; if (vx[i] < 0) vx[i] *= -0.8; } if (x[i] > W - R) { x[i] = W - R; if (vx[i] > 0) vx[i] *= -0.8; }
        if (y[i] < R) { y[i] = R; if (vy[i] < 0) vy[i] *= -0.8; } if (y[i] > H - R) { y[i] = H - R; if (vy[i] > 0) vy[i] *= -0.8; }
      }
    }
    // 玉どうし
    const e = ex ? 0.6 : 0.15;
    // 吸い寄せの終わりは当たりを弱めて消す（詰まった玉がすり抜けて、形がきれいにそろう）
    const cs = k < 0 || ex ? 1 : 1 - Math.min(1, Math.max(0, (t - TL.S[k] - SETTLE[0]) / (SETTLE[1] - SETTLE[0])));
    if (cs > 0) {
    head.fill(-1);
    for (let i = 0; i < N; i++) { if (x[i] < 0 || x[i] >= W || y[i] < 0 || y[i] >= H) { next[i] = -2; continue; } const c = Math.floor(y[i] / cell) * GW + Math.floor(x[i] / cell); next[i] = head[c]; head[c] = i; }
    for (let i = 0; i < N; i++) {
      if (next[i] === -2) continue;
      const cx = Math.floor(x[i] / cell), cy = Math.floor(y[i] / cell);
      for (let oy = -1; oy <= 1; oy++) { const yy = cy + oy; if (yy < 0 || yy >= GH) continue;
        for (let ox = -1; ox <= 1; ox++) { const xx = cx + ox; if (xx < 0 || xx >= GW) continue;
          for (let j = head[yy * GW + xx]; j >= 0; j = next[j]) {
            if (j <= i) continue;
            const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
            if (d2 >= 4 * R * R || d2 === 0) continue;
            const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = (2 * R - d) / 2;
            x[i] -= cs * nx * over; y[i] -= cs * ny * over; x[j] += cs * nx * over; y[j] += cs * ny * over;
            const vn = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny;
            if (vn < 0) { const im = -cs * (1 + e) * vn / 2; vx[i] -= im * nx; vy[i] -= im * ny; vx[j] += im * nx; vy[j] += im * ny; if (-vn > 150) { clickN++; clickV = Math.max(clickV, -vn); } }
          }
        }
      }
    }
    }
    if (s % sub === 0) {
      const f = new Float32Array(N * 2); for (let i = 0; i < N; i++) { f[i * 2] = x[i]; f[i * 2 + 1] = y[i]; } frames.push(f);
      if (clickN) clicks.push([t, clickN, clickV]); clickN = 0; clickV = 0;
      // 形になった時刻：目標からのずれ（二乗平均）が 6px を切った最初の時刻
      if (k >= 0 && !ex && forms[k] === null) {
        let sum = 0, c = 0;
        for (let i = 0; i < N; i++) { if (map[i] < 0) continue; const p = tg[map[i]], txx = TL.CX + p[0] * ca - p[1] * sa, tyy = TL.CY + p[0] * sa + p[1] * ca; sum += (x[i] - txx) ** 2 + (y[i] - tyy) ** 2; c++; }
        if (Math.sqrt(sum / c) < 6) forms[k] = t;
      }
    }
  }
  for (let k = 0; k < 7; k++) if (forms[k] === null) forms[k] = TL.S[k] + 0.6;
  return { frames, clicks, forms, lateId, finRing, finMap, spiMap };
}
