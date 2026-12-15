// 020 の物理（自前の計算）。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ当たりの時刻を得る。
// 時刻 0 から 1/600 秒ずつ進め、赤・青の位置と当たった時刻を配列にためる。
import * as TL from './timeline.js';

export const HZ = 1500;                      // 1秒の歩数
export const BOX = { cx: 540, cy: 872, half: 427 }; // 箱の内側（線の太さ 10 の内側）
export const P = { RED_R: 22, BLUE_R0: 40, RED_V0: 450, BLUE_V: 650, RED_CAP: 3000, RA: 1.0, BA: -0.9 };
export const SPEED_K = 1.15, SIZE_K = 1.08;

export function simulate() {
  const { RED_R, BLUE_R0, RED_V0, BLUE_V, RED_CAP, RA, BA } = P;
  const { cx, cy, half } = BOX, dt = 1 / HZ;
  const n = Math.round(TL.HOLE_FROM * HZ) + HZ; // 穴が開くまで（余裕 1秒）
  const red = new Float32Array(n * 2), blue = new Float32Array(n * 3);
  const redHits = [], blueHits = []; // [時刻, 種類('wall'|'ball')]
  let rx = cx + 200, ry = cy - 250, rvx = RED_V0 * Math.cos(RA), rvy = RED_V0 * Math.sin(RA), rk = 0;
  let bx = cx - 120, by = cy + 180, bvx = BLUE_V * Math.cos(BA), bvy = BLUE_V * Math.sin(BA), bR = BLUE_R0;
  let fullT = null, hole = null;
  const redSpeed = () => Math.min(RED_CAP, RED_V0 * SPEED_K ** rk);
  const setRedSpeed = () => { const s = Math.hypot(rvx, rvy), v = redSpeed(); rvx *= v / s; rvy *= v / s; };
  const grow = () => {
    bR = Math.min(half, bR * SIZE_K);
    if (bR >= half - 0.5) { bR = half; bx = cx; by = cy; bvx = bvy = 0; if (fullT === null) fullT = t; }
    bx = Math.min(cx + half - bR, Math.max(cx - half + bR, bx)); by = Math.min(cy + half - bR, Math.max(cy - half + bR, by));
  };
  let t = 0, i = 0;
  for (; i < n; i++) {
    t = i * dt;
    red[i * 2] = rx; red[i * 2 + 1] = ry; blue[i * 3] = bx; blue[i * 3 + 1] = by; blue[i * 3 + 2] = bR;
    if (hole) continue;
    rx += rvx * dt; ry += rvy * dt; bx += bvx * dt; by += bvy * dt;
    // 青と壁
    let bh = false;
    if (bvx < 0 && bx - bR <= cx - half || bvx > 0 && bx + bR >= cx + half) { bvx = -bvx; bh = true; }
    if (bvy < 0 && by - bR <= cy - half || bvy > 0 && by + bR >= cy + half) { bvy = -bvy; bh = true; }
    if (bh) { blueHits.push([t, 'wall']); grow(); }
    // 赤と壁（15秒を過ぎて下か右の壁に当たったら、突き抜ける）
    const lim = half - RED_R;
    const walls = [];
    if (rvx < 0 && rx <= cx - lim) walls.push('left'); if (rvx > 0 && rx >= cx + lim) walls.push('right');
    if (rvy < 0 && ry <= cy - lim) walls.push('top'); if (rvy > 0 && ry >= cy + lim) walls.push('bottom');
    if (walls.length) {
      const out = walls.find(w => w === 'right' || w === 'bottom');
      if (t >= TL.HOLE_FROM && out) { hole = { t, x: rx, y: ry, side: out, vx: rvx, vy: rvy }; continue; }
      if (walls.includes('left') || walls.includes('right')) rvx = -rvx;
      if (walls.includes('top') || walls.includes('bottom')) rvy = -rvy;
      rk++; setRedSpeed(); redHits.push([t, 'wall']);
    }
    // 赤と青
    let dx = rx - bx, dy = ry - by, d = Math.hypot(dx, dy);
    if (d < bR + RED_R) {
      const nx = dx / d, ny = dy / d, vn = (rvx - bvx) * nx + (rvy - bvy) * ny;
      if (vn < 0) {
        rvx -= 2 * vn * nx; rvy -= 2 * vn * ny; rk++; setRedSpeed();
        const bn = bvx * nx + bvy * ny; if (bn > 0) { bvx -= 2 * bn * nx; bvy -= 2 * bn * ny; }
        redHits.push([t, 'ball']); blueHits.push([t, 'ball']); grow();
      }
    }
    // 重なりを押し戻す（青が大きくなったとき、赤を青の外・箱の中へ）
    for (let it = 0; it < 20; it++) {
      dx = rx - bx; dy = ry - by; d = Math.hypot(dx, dy);
      if (d >= bR + RED_R - 0.01) break;
      rx = bx + dx / d * (bR + RED_R); ry = by + dy / d * (bR + RED_R);
      rx = Math.min(cx + lim, Math.max(cx - lim, rx)); ry = Math.min(cy + lim, Math.max(cy - lim, ry));
    }
  }
  return { n: i, red, blue, redHits, blueHits, fullT, hole };
}
