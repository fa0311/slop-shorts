// 079 のコースと物理（自前の計算）。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ結果を使う。
// 物理の時刻（sim 時刻）で 0 から 1/HZ 秒ずつ進め、玉の位置を 1/REC 秒ごとに配列にためる。
// 動画の時刻との対応（スローモーション）は timeline.js の simT / vidT。
import { rng } from '../../lib/util.js';

export const HZ = 720, REC = 60;
export const R = 40;                                  // 玉の半径
export const XL = 150, XR = 1060, XC = (XL + XR) / 2; // コースの左右の壁
export const N = 8;
// 赤・青・黄・緑・紫・橙・水色・桃
export const COLORS = ['#ff3b3b', '#2f6bff', '#ffd60a', '#2fd04a', '#a14dff', '#ff8a1c', '#3fe0ff', '#ff6fc8'];
export const NAMES = ['赤', '青', '黄', '緑', '紫', '橙', '水色', '桃'];

// ============ コース ============
// seg：板（両端、半分の厚さ w）、peg：丸（くぎ・はね返る板）、spin：回る棒（中心、腕の長さ L、角速度 om）
export function course() {
  const segs = [], pegs = [], spins = [], marks = [];
  const seg = (x1, y1, x2, y2, kind = 'ramp', w = 9) => segs.push({ x1, y1, x2, y2, w, kind });
  const peg = (x, y, r = 12, kind = 'peg') => pegs.push({ x, y, r, kind });
  const spin = (x, y, L, om, ph = 0, arms = 2) => spins.push({ x, y, L, om, ph, arms, w: 11 });
  let y = 0;
  const section = (name) => marks.push({ y, name });
  // くぎ畑：rows 段、段の間 dy、横の間 dx
  const plinko = (rows, dy = 112, dx = 140) => {
    for (let i = 0; i < rows; i++) {
      const odd = i % 2, x0 = XL + (odd ? dx : dx / 2);
      for (let x = x0; x < XR - 20; x += dx) { const g = Math.min(x - XL, XR - x) - 25; if (g < 22 || g > 2 * R + 25) peg(x, y + i * dy, 13); }
      // 壁ぞいを素通りしないよう、壁から内へ向ける短い板
      if (i % 2 === 1) { seg(XL, y + i * dy - 45, XL + 48, y + i * dy, 'kick', 8); seg(XR, y + i * dy - 45, XR - 48, y + i * dy, 'kick', 8); }
    }
    y += rows * dy;
  };
  // じょうご：真ん中に口（内のり open）
  const funnel = (h = 330, open = 200) => {
    seg(XL, y, XC - open / 2, y + h, 'funnel'); seg(XR, y, XC + open / 2, y + h, 'funnel');
    y += h;
  };
  // ジグザグの坂：n 枚。坂の上に小さいでっぱり（カタカタ鳴る）
  const zigzag = (n, drop = 300, gap = 175, pitch = 410) => {
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0;
      const xa = left ? XL : XR, xb = left ? XR - gap : XL + gap;
      seg(xa, y, xb, y + drop, 'ramp');
      for (let k = 1; k < 7; k++) { const f = k / 7.2; peg(xa + (xb - xa) * f, y + drop * f - 4, 9, 'bump'); }
      y += pitch;
    }
    y += 120;
  };
  // 回る棒の列
  const spinners = (rows, gapY = 320) => {
    for (let i = 0; i < rows; i++) {
      if (i % 2 === 0) { spin(XL + 270, y, 125, 3.2, i * 0.5, 1); spin(XR - 270, y, 125, -3.2, i * 0.5 + 0.8, 1); peg(XC, y, 15); }
      else { spin(XC, y, 175, i % 4 === 1 ? 2.6 : -2.6, i * 0.3, 1); peg(XL + 60, y + 20, 14); peg(XR - 60, y + 20, 14); }
      y += gapY;
    }
  };
  // はね返る板（丸いバンパー）
  const bumpers = (rows, gapY = 250) => {
    for (let i = 0; i < rows; i++) {
      const xs = i % 2 ? [XL + 210, XC, XR - 210] : [XL + 345, XR - 345];
      for (const x of xs) peg(x, y, 46, 'bumper');
      if (i % 2 === 0) { peg(XL + 40, y, 14); peg(XR - 40, y, 14); }
      y += gapY;
    }
  };

  y = 330; section('くぎ'); plinko(7, 120, 165);
  y += 40; funnel(320, 300);
  y += 200; peg(XC - 130, y, 16); peg(XC + 130, y, 16); y += 200;
  section('坂'); zigzag(4);
  section('回る棒'); y += 80; spinners(5);
  section('バンパー'); y += 40; bumpers(5);
  y += 40; funnel(300, 300);
  y += 140; section('くぎ'); plinko(8, 108, 150);
  y += 60; section('坂'); zigzag(2);
  y += 40; plinko(4, 120, 190);
  const FINISH = y + 160;
  const FLOOR = FINISH + 650;
  seg(XL, -600, XL, FLOOR + 40, 'wall', 12); seg(XR, -600, XR, FLOOR + 40, 'wall', 12);
  seg(XL - 20, FLOOR, XR + 20, FLOOR, 'floor', 12);
  return { segs, pegs, spins, marks, FINISH, FLOOR };
}

export const C = course();
export const FINISH = C.FINISH, FLOOR = C.FLOOR;

// 回る棒の腕（sim 時刻 ts）
export function spinArms(s, ts) {
  const out = [];
  for (let a = 0; a < s.arms; a++) {
    const th = s.ph + s.om * ts + a * Math.PI / s.arms, c = Math.cos(th), sn = Math.sin(th);
    out.push({ x1: s.x - c * s.L, y1: s.y - sn * s.L, x2: s.x + c * s.L, y2: s.y + sn * s.L });
  }
  return out;
}

// ============ 物理 ============
// 探して決めた値（600通りから）：先頭が18回入れ替わり、黄が 18.93秒に1位、赤が 19.25秒に抜き返して 19.39秒にゴール（2位の黄と 0.06秒差）。最後の玉は 22.72秒
export const P = { seed: 247, order: [0, 6, 2, 1, 3, 5, 4, 7], g: 2400, drag: 0.2, vmax: 1700 };

export function simulate(p = P, until = 26) {
  const rand = rng(p.seed), dt = 1 / HZ, n = Math.round(until * HZ), sub = HZ / REC;
  const balls = p.order.map((c, k) => ({ c, x: XL + 70 + k * ((XR - XL - 140) / 7) + (rand() - 0.5) * 20, y: 120 + (rand() - 0.5) * 60, vx: (rand() - 0.5) * 120, vy: 0, a: 0, done: false }));
  balls.sort((a, b) => a.c - b.c);                   // 添字 = 色番号
  const frames = [], hits = [], finish = new Array(N).fill(null);
  const objHits = { peg: C.pegs.map(() => []), spin: C.spins.map(() => []) };
  const lastHit = new Float64Array(N).fill(-1);
  const segsByY = C.segs.map(s => ({ ...s, ymin: Math.min(s.y1, s.y2) - s.w - R, ymax: Math.max(s.y1, s.y2) + s.w + R }));
  // 当たったときの記録（強さ vn）。同じ玉は 0.045秒に1回まで
  const hit = (t, b, i, vn, kind, oi) => {
    if (vn < (kind === 'bump' ? 50 : 110)) return;
    if (t - lastHit[i] > 0.045) { hits.push([t, i, vn, kind]); lastHit[i] = t; }
    if (oi !== undefined) { const L = objHits[kind === 'spin' ? 'spin' : 'peg'][oi]; if (!L.length || t - L[L.length - 1][0] > 0.05) L.push([t, i]); }
  };
  const collideSeg = (t, b, i, x1, y1, x2, y2, w, e, sv) => {
    const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
    let k = ((b.x - x1) * dx + (b.y - y1) * dy) / L2; k = k < 0 ? 0 : k > 1 ? 1 : k;
    const cx = x1 + dx * k, cy = y1 + dy * k, ox = b.x - cx, oy = b.y - cy, d2 = ox * ox + oy * oy, m = R + w;
    if (d2 >= m * m || d2 === 0) return false;
    const d = Math.sqrt(d2), nx = ox / d, ny = oy / d;
    b.x = cx + nx * m; b.y = cy + ny * m;
    const svx = sv ? sv(cx, cy)[0] : 0, svy = sv ? sv(cx, cy)[1] : 0;
    const rvx = b.vx - svx, rvy = b.vy - svy, vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      // 転がる向きの摩擦は小さく
      const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty; b.vx -= 0.0002 * vt * tx; b.vy -= 0.0002 * vt * ty;
      return -vn;
    }
    return 0.0001;
  };
  for (let s = 0; s <= n; s++) {
    const t = s * dt;
    if (s % sub === 0) { const f = new Float32Array(N * 3); balls.forEach((b, i) => { f[i * 3] = b.x; f[i * 3 + 1] = b.y; f[i * 3 + 2] = b.a; }); frames.push(f); }
    for (const b of balls) {
      b.vy += p.g * dt;
      const v = Math.hypot(b.vx, b.vy), k = Math.max(0, 1 - p.drag * dt * v / 600);
      b.vx *= k; b.vy *= k;
      if (v > p.vmax) { b.vx *= p.vmax / v; b.vy *= p.vmax / v; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.a += b.vx * dt / R;                         // 転がって見える回転（横の速さから）
    }
    // 止まりかけた玉は少し押す（はさまって動かなくなるのを防ぐ）
    balls.forEach((b, i) => {
      if (Math.hypot(b.vx, b.vy) < 40 && b.y < FLOOR - 2 * R) { b.slow = (b.slow || 0) + dt; if (b.slow > 0.4) { b.vx += (rand() - 0.5) * 500; b.vy -= 150; b.slow = 0; } } else b.slow = 0;
    });
    balls.forEach((b, i) => {
      for (const sg of segsByY) {
        if (b.y < sg.ymin || b.y > sg.ymax) continue;
        const e = sg.kind === 'wall' ? 0.5 : sg.kind === 'floor' ? 0.35 : 0.3;
        const vn = collideSeg(t, b, i, sg.x1, sg.y1, sg.x2, sg.y2, sg.w, e);
        if (vn) hit(t, b, i, vn, sg.kind);
      }
      C.pegs.forEach((pg, oi) => {
        const dx = b.x - pg.x, dy = b.y - pg.y; if (Math.abs(dy) > R + pg.r || Math.abs(dx) > R + pg.r) return;
        const d = Math.hypot(dx, dy), m = R + pg.r; if (d >= m || d === 0) return;
        const nx = dx / d, ny = dy / d; b.x = pg.x + nx * m; b.y = pg.y + ny * m;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          if (pg.kind === 'bumper') { const out = Math.max(0.85 * -vn, 520); b.vx += (out - vn) * nx; b.vy += (out - vn) * ny; hit(t, b, i, Math.max(-vn, 400), 'bumper', oi); }
          else { const e = pg.kind === 'bump' ? 0.5 : 0.35; b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; hit(t, b, i, -vn, pg.kind, oi); }
        }
      });
      C.spins.forEach((sp, oi) => {
        if (Math.abs(b.y - sp.y) > sp.L + R + sp.w || Math.abs(b.x - sp.x) > sp.L + R + sp.w) return;
        const sv = (cx, cy) => [-sp.om * (cy - sp.y), sp.om * (cx - sp.x)];
        for (const a of spinArms(sp, t)) { const vn = collideSeg(t, b, i, a.x1, a.y1, a.x2, a.y2, sp.w, 0.2, sv); if (vn) hit(t, b, i, vn, 'spin', oi); }
      });
      if (!b.done && b.y >= FINISH) { b.done = true; finish[i] = t; }
    });
    // 玉どうし
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = 2 * R - d;
      a.x -= nx * over / 2; a.y -= ny * over / 2; b.x += nx * over / 2; b.y += ny * over / 2;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn < 0) { const jv = -(1 + 0.75) * vn / 2; a.vx -= jv * nx; a.vy -= jv * ny; b.vx += jv * nx; b.vy += jv * ny; hit(t, a, i, -vn, 'ball'); hit(t, b, j, -vn, 'ball'); }
    }
  }
  return { frames, hits, finish, objHits, ranks: rankTrack(frames, finish) };
}

// 順位：1/REC 秒ごと。ゴールした玉はゴール順、まだの玉は y の大きい順（入れ替えは 12px 以上の差がついたとき）
function rankTrack(frames, finish) {
  let order = [...Array(N).keys()];
  const out = [];
  frames.forEach((f, k) => {
    const t = k / REC, y = i => f[i * 3 + 1], key = i => finish[i] !== null && finish[i] <= t ? 1e6 - finish[i] : y(i);
    for (let pass = 0; pass < N; pass++) for (let j = 0; j + 1 < N; j++) {
      const a = order[j], b = order[j + 1], fa = finish[a] !== null && finish[a] <= t, fb = finish[b] !== null && finish[b] <= t;
      const swap = fa || fb ? key(b) > key(a) : y(b) > y(a) + 12;
      if (swap) { order[j] = b; order[j + 1] = a; }
    }
    out.push(Int8Array.from(order));
  });
  return out;
}
