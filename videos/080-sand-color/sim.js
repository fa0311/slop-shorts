// 080 の砂の計算。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ結果を使う。
// 0秒から 1/(FPS*SUB) 秒ずつ進め、1コマごとに格子をまるごと記録する。
// 格子の値：0 は空き、1〜250 は砂の色番号（出た時刻で決まる）、255 は最後の1粒。
import { rng } from '../../lib/util.js';
import * as T from './timeline.js';

export const NCOL = 250, LAST_ID = 255;
export const colorId = t => 1 + Math.min(NCOL - 1, Math.floor(t / T.DUR * NCOL));

// 星の型（マスの中心が星の中なら 1）
export function starMask() {
  const { cx, cy, R, r } = T.STAR, pts = [];
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
  const m = new Uint8Array(T.GW * T.GH);
  for (let y = 0; y < T.GH; y++) for (let x = 0; x < T.GW; x++) {
    let inside = false; const px = x + 0.5, py = y + 0.5;
    for (let i = 0, j = 9; i < 10; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside; }
    m[y * T.GW + x] = inside ? 1 : 0;
  }
  return m;
}

export const P = { moves: 2, side: false };
export function simulate(p = P) {
  const { GW, GH, SUB, FPS, DUR } = T, R = rng(80);
  const g = new Uint8Array(GW * GH), mask = starMask(), mvd = new Uint8Array(GW * GH);
  const NS = T.STREAMS.length;
  const NF = Math.round(DUR * FPS) + 1, dt = 1 / (FPS * SUB);
  const frames = new Uint8Array(NF * GW * GH);
  const land = new Float32Array(NF * NS * 3).fill(-1); // コマごと・滝ごとの [列, 幅, 落ちた所の行]
  const count = new Int32Array(NF), moved = new Float32Array(NF), full = new Int16Array(NF);
  const layers = [];          // [時刻, 層の番号]
  let total = 0, mv = 0, rowsFull = 0, fullAt = -1;
  const holeI = T.HOLE.y * GW + T.HOLE.x;
  const save = f => { frames.set(g, f * GW * GH); count[f] = total; moved[f] = mv / SUB; mv = 0; full[f] = rowsFull; };
  save(0);
  for (let k = 1; k < NF * SUB; k++) {
    const t = k * dt, starOn = t >= T.STAR.from && t < T.STAR.to;
    let inStar = false; // 型が出た瞬間に型の中を落ちていた粒は、そのまま抜けて落ちる
    const solid = i => g[i] || (starOn && !inStar && mask[i]);
    // 落とす（下の段から）
    const ltr = k & 1; mvd.fill(0);
    for (let y = GH - 2; y >= 0; y--) {
      const row = y * GW;
      for (let q = 0; q < GW; q++) {
        const x0 = ltr ? q : GW - 1 - q, c = g[row + x0];
        if (!c) continue;
        // 1歩で最大 p.moves マス動く（下が空けば下、ふさがっていれば斜め下）
        let x = x0, yy = y, i = row + x0, n = 0;
        inStar = starOn && mask[i] === 1;
        while (n < p.moves && yy < GH - 1) {
          const d = i + GW;
          if (!solid(d)) { g[d] = c; g[i] = 0; i = d; yy++; n++; continue; }
          const first = R() < 0.5 ? -1 : 1; let ok = false;
          for (const s of [first, -first]) {
            const nx = x + s; if (nx < 0 || nx >= GW) continue;
            if (!solid(d + s) && (!p.side || !solid(i + s))) { g[d + s] = c; g[i] = 0; i = d + s; x = nx; yy++; n++; ok = true; break; }
          }
          if (!ok) break;
        }
        if (n) { mv++; mvd[i] = 1; }
      }
    }
    // 出す（いちばん上の段）
    const cid = colorId(t);
    const put = x => { if (x < 0 || x >= GW) return; const i = x; if (g[i] || (starOn && mask[i])) return; if (t >= T.RAIN && i === holeI) return; g[i] = cid; mvd[i] = 1; total++; };
    T.STREAMS.forEach((s, si) => {
      const a = T.streamAt(s, t); if (!a) return;
      const cx = Math.round(s.x(t)), x0 = cx - Math.floor(a.w / 2);
      for (let x = x0; x < x0 + a.w; x++) if (R() < a.p) put(x);
      if (k % SUB === 0) {   // 落ちた所：上から見て、止まっている粒（か星の型）に当たる行
        let y = 0; while (y < GH && !((g[y * GW + cx] && !mvd[y * GW + cx]) || (starOn && mask[y * GW + cx]))) y++;
        land.set([s.x(t), a.w, y], (k / SUB * NS + si) * 3);
      }
    });
    if (t >= T.RAIN) { const p = T.RAIN_P(t); for (let x = 0; x < GW; x++) if (R() < p) put(x); }
    if (k === Math.round(T.LAST / dt)) { g[holeI] = LAST_ID; total++; }
    // そろった段の数（下から数える）
    let h = 0; while (h < GH) { const row = (GH - 1 - h) * GW; let ok = true; for (let x = 0; x < GW; x++) if (!g[row + x]) { ok = false; break; } if (!ok) break; h++; }
    // 同時にそろった層は 0.07秒ずつずらして1つずつ鳴らす（光も同じ時刻）
    for (let L = Math.floor(rowsFull / T.LAYER_ROWS) + 1; L <= Math.floor(h / T.LAYER_ROWS); L++) layers.push([Math.max(t, layers.length ? layers[layers.length - 1][0] + 0.07 : 0), L]);
    if (h > rowsFull) rowsFull = h;
    if (fullAt < 0 && total === GW * GH - 1) fullAt = t;
    if (k % SUB === 0) save(k / SUB);
  }
  // 最初の層がそろうまでは、1000粒ごとに小さく鳴らす（数字が跳ねる）
  const miles = [];
  for (let f = 1; f < NF; f++) { const a = Math.floor(count[f - 1] / 1000), b = Math.floor(count[f] / 1000); if (b > a && layers.length && f / FPS < layers[0][0] - 0.3) miles.push([f / FPS, b]); }
  return { frames, count, moved, full, layers, miles, fullAt, NF, land, NS };
}
