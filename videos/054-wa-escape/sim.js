// 054 の物理（自前の計算）。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ当たりの時刻を得る。
// 時刻 0 から 1/HZ 秒ずつ進め、ボールの位置（1/60 秒ごと）と、輪に当たった時刻・外へ出た時刻を配列にためる。
import { rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const HZ = 600, REC = 60;               // 1秒の歩数、記録の回数
export const RING = { x: 540, y: 940, r: 380, w: 14 }; // 輪（中心線の半径 380、太さ 14）
export const RIN = RING.r - RING.w / 2, ROUT = RING.r + RING.w / 2;
export const GAP = 40 * Math.PI / 180;          // すき間 40度
export const OMEGA = 2 * Math.PI / 4;           // 4秒で1周
export const BOWL = { x: 540, y: 1000, r: 473 }; // 床（下半分の円。最後の大きい輪の内側と同じ円）
export const BR = 20;                            // ボールの半径
export const CAP = 200;                          // これより多くは増やさない
// 探して決めた値：最初の1個が 5.0秒に初めて出て（2.06秒と 3.77秒にすき間の端で跳ね返る）、その前にすき間のすぐ横で2回跳ね返る／14秒で41個、16秒で100個を超え、18秒で200個
export const P = { g: 1500, G0: 3.554, vx0: 728, vy0: -893, seed: 4, spawnV: 2000 };

export const gapAngle = (t, p = P) => p.G0 + OMEGA * Math.min(t, TL.LEGS_AT);
const angDiff = (a, b) => { let d = (a - b) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return d; };

export function simulate(p = P, until = TL.DUR) {
  const R = rng(p.seed), dt = 1 / HZ, n = Math.round(until * HZ);
  const passHalf = GAP / 2 - Math.asin(BR / RIN);
  let balls = [{ id: 0, x: RING.x, y: RING.y, vx: p.vx0, vy: p.vy0, pass: false }];
  const info = [{ c: 0, born: 0 }];             // id ごとの色番号と生まれた時刻
  const frames = [], hits = [], escapes = [], counts = [[0, 1]], floorHits = [];
  let nextId = 1;
  const spawn = (t, k) => {
    for (let j = 0; j < k; j++) {
      const a = R() * 2 * Math.PI, v = p.spawnV * (0.7 + 0.6 * R()), id = nextId++;
      info.push({ c: id, born: t });
      balls.push({ id, x: RING.x + (j ? 1 : -1) * BR * 0.6, y: RING.y, vx: v * Math.cos(a), vy: v * Math.sin(a), pass: false });
    }
  };
  for (let i = 0; i <= n; i++) {
    const t = i * dt;
    if (i % (HZ / REC) === 0) { const f = new Float32Array(balls.length * 3); balls.forEach((b, k) => { f[k * 3] = b.x; f[k * 3 + 1] = b.y; f[k * 3 + 2] = b.id; }); frames.push(f); }
    const inRing = t < TL.RELEASE, ga = gapAngle(t, p);
    const eBall = inRing ? 1.0 : 0.35;
    for (const b of balls) { b.vy += p.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    // 輪
    const born = [];
    if (inRing) {
      balls = balls.filter(b => {
        const dx = b.x - RING.x, dy = b.y - RING.y, d = Math.hypot(dx, dy), nx = dx / d, ny = dy / d;
        if (b.pass) {
          if (d > ROUT + BR + 2) { escapes.push([t, b.x, b.y]); born.push(t); return false; }
          return true;
        }
        if (d >= RIN - BR) {
          const th = Math.atan2(dy, dx), diff = angDiff(th, ga);
          if (Math.abs(diff) < passHalf && b.vx * nx + b.vy * ny > 0) { b.pass = true; return true; }
          const vn = b.vx * nx + b.vy * ny;
          if (vn > 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; hits.push([t, th, Math.abs(diff)]); }
          b.x = RING.x + nx * (RIN - BR); b.y = RING.y + ny * (RIN - BR);
        }
        return true;
      });
      born.forEach((tb, k) => {
        const others = balls.length + born.length - 1 - k; // まだ数えていない、出たボールを含めた数
        spawn(tb, Math.min(CAP, others + 2) - others);      // ふつうは2個。上限では1個に戻すだけ（増やさない）
        counts.push([tb, balls.length]);
      });
    } else {
      // 床（下半分は円、上は左右の壁）
      for (const b of balls) {
        if (b.y > BOWL.y) {
          const dx = b.x - BOWL.x, dy = b.y - BOWL.y, d = Math.hypot(dx, dy);
          if (d > BOWL.r - BR) {
            const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
            if (vn > 0) { if (vn > 250) floorHits.push([t, vn]); b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; b.vx *= 0.999; b.vy *= 0.999; }
            b.x = BOWL.x + nx * (BOWL.r - BR); b.y = BOWL.y + ny * (BOWL.r - BR);
          }
        }
        const lim = BOWL.r - BR;
        if (b.x < BOWL.x - lim) { b.x = BOWL.x - lim; if (b.vx < 0) b.vx = -0.5 * b.vx; }
        if (b.x > BOWL.x + lim) { b.x = BOWL.x + lim; if (b.vx > 0) b.vx = -0.5 * b.vx; }
      }
    }
    // ボールどうし（格子で近いものだけ）
    const cell = 2 * BR, grid = new Map();
    balls.forEach((b, k) => { const key = Math.floor(b.x / cell) * 4096 + Math.floor(b.y / cell); let a = grid.get(key); if (!a) grid.set(key, a = []); a.push(k); });
    for (let k = 0; k < balls.length; k++) {
      const a = balls[k], cx = Math.floor(a.x / cell), cy = Math.floor(a.y / cell);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const list = grid.get((cx + ox) * 4096 + cy + oy); if (!list) continue;
        for (const m of list) {
          if (m <= k) continue;
          const b = balls[m], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 >= 4 * BR * BR || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = 2 * BR - d;
          a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
          const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (vn < 0) { const j = -(1 + eBall) * vn / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; }
        }
      }
    }
  }
  return { frames, info, hits, escapes, counts, floorHits };
}

// 時刻 t のボールの数
export function countAt(sim, t) { let c = 1; for (const [ts, n] of sim.counts) { if (ts <= t) c = n; else break; } return c; }
