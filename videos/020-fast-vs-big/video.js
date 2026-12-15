// 020 速くなるボール vs 大きくなるボール
// 台本は script.md。時刻は timeline.js、赤と青の物理は sim.js（音の audio.mjs も同じ simulate() を呼ぶ）。
// 物理は開始時に全部計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, HZ, BOX, P, SPEED_K } from './sim.js';

export const meta = { title: '速くなるボール vs 大きくなるボール', duration: TL.DUR, fps: TL.FPS };

const FONT = '"Noto Sans CJK JP"';
const BG = '#10131f', LINE = 10;
const RED = '#ff3b30', BLUE = '#2f7bff', GREEN = '#22b573', YELLOW = '#ffd23f';
const { cx, cy, half } = BOX;
const E = half + LINE / 2; // 線の中心までの距離
const TRAIL = 0.15;        // 赤の軌跡の長さ（秒）

function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ball(ctx, x, y, r, color) { circle(ctx, x, y, r, color); circle(ctx, x - r * 0.35, y - r * 0.35, r * 0.22, 'rgba(255,255,255,0.75)'); }
const countBefore = (hits, t) => { let lo = 0, hi = hits.length; while (lo < hi) { const m = (lo + hi) >> 1; if (hits[m][0] <= t) lo = m + 1; else hi = m; } return lo; };

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate(), hole = sim.hole;
  const idx = t => clamp(Math.round(t * HZ), 0, sim.n - 1);
  const redAt = t => {
    if (t >= hole.t) { const k = t - hole.t; return { x: hole.x + hole.vx * k, y: hole.y + hole.vy * k }; }
    const i = idx(t); return { x: sim.red[i * 2], y: sim.red[i * 2 + 1] };
  };
  const blueAt = t => {
    const i = idx(Math.min(t, hole.t)), fall = t > TL.BREAK ? 0.5 * TL.FALL_G * (t - TL.BREAK) ** 2 : 0;
    return { x: sim.blue[i * 3], y: sim.blue[i * 3 + 1] + fall, r: sim.blue[i * 3 + 2] };
  };
  const greenAt = t => { const o = TL.greenOffset(t), g = TL.GREEN.r; return { x: cx - half + g + o.x, y: cy - half + g + o.y }; };

  // 箱の壁（右と下は割れて落ちる。左と上は残る）。ひびは穴から右の壁を上へ、下の壁を左へ広がる
  const R = rng(2020);
  const hy = hole.side === 'right' ? hole.y : cy + E, hx = hole.side === 'bottom' ? hole.x : cx + E;
  // 右と下の壁を1本の折れ線（右上の角 → 穴 → 右下の角 → 左下の角）として、長さの位置で扱う
  const crackPts = [];
  for (let s = 0; s <= 1; s += 1 / 60) crackPts.push((R() * 2 - 1) * 7);
  const pieces = Array.from({ length: 9 }, (_, i) => ({ vx: (R() * 2 - 1) * 160 + (i < 4 ? 220 : 0), spin: (R() * 2 - 1) * 4, dy: (R() * 2 - 1) * 0.08 }));
  // 右の壁の上端から下の壁の左端までを 0〜1 で表す（右の壁 0〜0.5、下の壁 0.5〜1）
  const wallPt = u => u <= 0.5 ? { x: cx + E, y: cy - E + 4 * E * u } : { x: cx + E - 4 * E * (u - 0.5), y: cy + E };
  const holeU = hole.side === 'right' ? (hy - (cy - E)) / (4 * E) : 0.5 + (cx + E - hx) / (4 * E);
  const HOLE_W = 0.04; // 穴の幅（u）

  function drawWalls(t) {
    ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = LINE; ctx.lineCap = 'square'; ctx.lineJoin = 'miter';
    // 左と上（残る）
    ctx.beginPath(); ctx.moveTo(cx - E, cy + E); ctx.lineTo(cx - E, cy - E); ctx.lineTo(cx + E, cy - E); ctx.stroke();
    if (t < hole.t) { ctx.beginPath(); ctx.moveTo(cx + E, cy - E); ctx.lineTo(cx + E, cy + E); ctx.lineTo(cx - E, cy + E); ctx.stroke(); return; }
    // ひびの先端：穴から 0.6秒で両端へ
    const reach = sstep(hole.t, TL.BREAK, t) * 1.0;
    const crack = u => Math.abs(u - holeU) < reach * Math.max(holeU, 1 - holeU) ? crackPts[Math.round(u * 60)] : 0;
    const seg = (u0, u1, off) => {
      ctx.beginPath();
      for (let k = 0; k <= 30; k++) {
        const u = lerp(u0, u1, k / 30), p = wallPt(u), c = crack(u), n = u <= 0.5 ? { x: 1, y: 0 } : { x: 0, y: 1 };
        const x = p.x + n.x * c + off.x, y = p.y + n.y * c + off.y;
        k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    };
    if (t < TL.BREAK) {
      ctx.lineWidth = LINE; seg(0, holeU - HOLE_W / 2, { x: 0, y: 0 }); seg(holeU + HOLE_W / 2, 1, { x: 0, y: 0 });
      return;
    }
    // 割れた破片が落ちる
    const tau = t - TL.BREAK, fall = 0.5 * TL.FALL_G * tau * tau;
    pieces.forEach((pc, i) => {
      const u0 = i / pieces.length, u1 = (i + 1) / pieces.length;
      if (u1 > holeU - HOLE_W / 2 && u0 < holeU + HOLE_W / 2) { /* 穴のある破片も落とす */ }
      const m = wallPt((u0 + u1) / 2);
      ctx.save(); ctx.translate(m.x + pc.vx * tau, m.y + fall * (1 + pc.dy)); ctx.rotate(pc.spin * tau); ctx.translate(-m.x, -m.y);
      seg(u0, u1, { x: 0, y: 0 }); ctx.restore();
    });
  }

  function drawRed(t) {
    if (t < TL.RETURN.at && t > hole.t + 0.4) return;
    const k = countBefore(sim.redHits, t), sp = Math.min(P.RED_CAP, P.RED_V0 * SPEED_K ** k);
    const glow = sstep(12.9, 13.6, t) * (t < hole.t + 0.3 ? 1 : 0);
    // 軌跡（古いほど薄い）
    const N = 40, pts = [];
    for (let i = 0; i <= N; i++) pts.push(redAt(Math.max(0, t - TRAIL + TRAIL * i / N)));
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const a = (i + 1) / N;
      ctx.strokeStyle = glow > 0 ? `rgba(255,${Math.round(lerp(90, 240, glow))},${Math.round(lerp(80, 230, glow))},${a * 0.8})` : `rgba(255,90,80,${a * 0.7})`;
      ctx.lineWidth = P.RED_R * 2 * lerp(0.35, 0.9, a);
      ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[i + 1].x, pts[i + 1].y); ctx.stroke();
    }
    const p = pts[N];
    ctx.save();
    ctx.shadowColor = glow > 0 ? '#ffffff' : RED; ctx.shadowBlur = lerp(clamp(sp / P.RED_CAP) * 30, 70, glow);
    circle(ctx, p.x, p.y, P.RED_R, glow > 0 ? `rgb(255,${Math.round(lerp(59, 255, glow))},${Math.round(lerp(48, 255, glow))})` : RED);
    ctx.restore();
  }

  function drawReturn(t) {
    const k = (t - TL.RETURN.at) / TL.RETURN.len; if (k < 0 || k > 1.5) return;
    const x = lerp(W + 120, -400, clamp(k)), y = TL.RETURN.y;
    const g = ctx.createLinearGradient(x, 0, x + 700, 0); g.addColorStop(0, 'rgba(255,80,70,0.95)'); g.addColorStop(1, 'rgba(255,80,70,0)');
    ctx.strokeStyle = g; ctx.lineWidth = P.RED_R * 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 700, y); ctx.stroke();
    if (k <= 1) circle(ctx, x, y, P.RED_R, '#ffffff');
  }

  function drawCrown(t, g) {
    const tau = t - TL.CROWN; if (tau < 0) return;
    const s = tau < 0.25 ? 1 + 0.6 * Math.sin(Math.PI * tau / 0.25) * (1 - tau / 0.25) : 1, drop = tau < 0.12 ? (1 - tau / 0.12) * -60 : 0;
    ctx.save(); ctx.translate(g.x, g.y - TL.GREEN.r - 4 + drop); ctx.scale(s, s);
    ctx.fillStyle = YELLOW; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    for (const dx of [-11, 0, 11]) {
      const h = dx === 0 ? 22 : 17;
      ctx.beginPath(); ctx.moveTo(dx - 7, 0); ctx.lineTo(dx, -h); ctx.lineTo(dx + 7, 0); ctx.closePath(); ctx.stroke(); ctx.fill();
    }
    ctx.restore();
  }

  // 上の数字（canvas に描く）
  function row(text, num, color, y, popAt, t) {
    const s = 1 + 0.18 * Math.exp(-Math.max(0, t - popAt) * 14) * (t >= popAt ? 1 : 0);
    ctx.save(); ctx.translate(540, y); ctx.scale(s, s);
    ctx.font = `bold 64px ${FONT}`; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    const full = num ? `${text} ×${num}` : text, w = ctx.measureText(full).width;
    ctx.textAlign = 'left'; ctx.strokeStyle = '#000'; ctx.lineWidth = 12;
    ctx.strokeText(full, -w / 2, 0); ctx.fillStyle = color; ctx.fillText(full, -w / 2, 0);
    ctx.restore();
  }
  function drawNumbers(t) {
    if (t < TL.NUM_FROM) return;
    const tt = Math.min(t, hole.t);
    const kr = countBefore(sim.redHits, tt), kb = countBefore(sim.blueHits, tt);
    const rv = SPEED_K ** kr, bv = blueAt(tt).r / P.BLUE_R0;
    row('赤　速さ', rv < 10 ? rv.toFixed(1) : fmtJP(rv), '#ff5a4f', 120, kr ? sim.redHits[kr - 1][0] : -1, t);
    row('青　大きさ', bv.toFixed(1), '#5b9bff', 220, kb ? sim.blueHits[kb - 1][0] : -1, t);
    if (t >= TL.QUIET) row('緑　何もしない', '', GREEN, 320, TL.QUIET, t);
  }

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    // 静かになったら、緑のいる左上の隅へゆっくり寄る（小さい緑と王冠が見えるように）
    const e = sstep(TL.ZOOM.from, TL.ZOOM.to, t);
    if (e > 0) {
      const z = lerp(1, TL.ZOOM.scale, e), F = { x: cx - half + 64, y: cy - half + 64 }, X = lerp(F.x, 540, e), Y = lerp(F.y, 860, e);
      ctx.setTransform(z, 0, 0, z, X - z * F.x, Y - z * F.y);
    }
    drawWalls(t);
    const b = blueAt(t);
    if (b.y - b.r < H) ball(ctx, b.x, b.y, b.r, BLUE);
    drawRed(t);
    const g = greenAt(t);
    ball(ctx, g.x, g.y, TL.GREEN.r, GREEN);
    drawCrown(t, g);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawReturn(t);
    drawNumbers(t);

    ui.title(t, '<b style="font-size:84px">当たるたびに速くなる</b><br>VS<br><span style="font-size:80px">当たるたびに大きくなる</span>', TL.TITLE);
    ui.flash(t, TL.BREAK, { pre: 0.03, post: 0.15 });
    ui.fade(t, TL.FADE_AT, TL.FADE_HALF);
  }
  return { frame };
}
