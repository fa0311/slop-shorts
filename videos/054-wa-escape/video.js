// 054 輪から出られたら増えるボール
// 台本は script.md。時刻は timeline.js、ボールの物理は sim.js（音の audio.mjs も同じ simulate() を呼ぶ）。
// 物理は開始時に全部計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, REC, RING, GAP, BOWL, BR, gapAngle } from './sim.js';

export const meta = { title: '輪から出られたら増えるボール', duration: TL.DUR, fps: TL.FPS };

const COLORS = ['#ffe14d', '#36c5f0', '#4dd96b', '#ffa22e', '#b36bff', '#5b7bff', '#ff7bc8', '#9df0ff'];
const RING_C = '#f4f6ff', MARK = '#ff2d2d', LEG_C = '#f4f6ff', SHOE = '#ff5a3c';
const BIG = { r: BOWL.r + 7, w: 14 };       // 大きい輪：内側が床の円と同じ
const groundY = x => Math.abs(x - BOWL.x) < BOWL.r ? BOWL.y + Math.sqrt(BOWL.r ** 2 - (x - BOWL.x) ** 2) : BOWL.y;
const DY = 110;                             // 物理の座標から画面へ、全体を下へずらす量（上下の空きをならす）
const HIP_A = 28 * Math.PI / 180;           // 足の付け根（真下から左右 28度）
const STAND_H = groundY(BOWL.x) - RING.y + TL.STAND.rise; // 立ったときの、足元から輪の中心までの高さ

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate();
  const frameAt = t => sim.frames[clamp(Math.round(t * REC), 0, sim.frames.length - 1)];
  const idx = new Int32Array(sim.info.length + 8);
  const countAt = t => { let c = 1, at = -9; for (const [ts, n] of sim.counts) { if (ts <= t) { c = n; at = ts; } else break; } return { c, at }; };

  const shakeAt = t => {
    if (t < TL.SHAKE.from || t >= TL.RELEASE) return { x: 0, y: 0 };
    const a = TL.SHAKE.amp * sstep(TL.SHAKE.from, TL.SHAKE.to, t);
    return { x: a * Math.sin(TAU * TL.SHAKE.hz * t), y: 0.6 * a * Math.sin(TAU * TL.SHAKE.hz * 0.67 * t + 1) };
  };
  // 輪の中心と、足（付け根→足先）
  function ringAt(t) {
    const s = shakeAt(t);
    let x = RING.x, y = RING.y, phase = 0, walking = false;
    if (t >= TL.STAND.from && t < TL.WALK.from) { const k = sstep(TL.STAND.from, TL.STAND.to, t); y = RING.y - TL.STAND.rise * k + 14 * Math.sin(Math.PI * k) * (k < 0.4 ? 1 : 0); }
    if (t >= TL.WALK.from) {
      const k = clamp((t - TL.WALK.from) / (TL.WALK.to - TL.WALK.from));
      x = lerp(RING.x, TL.WALK.toX, 0.35 * k + 0.65 * k * k);
      phase = Math.PI * TL.WALK.steps * k; walking = k < 1;
      y = groundY(x) - STAND_H - 14 * Math.abs(Math.sin(phase));
    }
    const grow = sstep(TL.LEGS_AT, TL.LEGS_AT + TL.LEGS_LEN, t);
    const legs = [-1, 1].map(side => {
      const hx = x + s.x + side * RING.r * Math.sin(HIP_A), hy = y + s.y + RING.r * Math.cos(HIP_A);
      const sw = walking ? Math.sin(phase + (side > 0 ? 0 : Math.PI)) : 0;
      const fx = hx + 46 * sw, lift = walking ? 34 * Math.max(0, Math.cos(phase + (side > 0 ? 0 : Math.PI))) : 0;
      return { hx, hy, fx: lerp(hx, fx, grow), fy: lerp(hy, groundY(fx) - lift, grow) };
    });
    return { x: x + s.x, y: y + s.y, legs, grow };
  }
  function bigAt(t) {
    if (t < TL.BIG_WALK.from) return null;
    const B = TL.BIG_WALK, J = TL.BIG_JUMP, y0 = BOWL.y - BIG.r - 96;
    let x, y, grow = 1, phase = 0;
    if (t < J.from) { const k = (t - B.from) / (B.to - B.from); x = lerp(B.fromX, B.toX, k); phase = Math.PI * B.steps * k; y = y0 - 12 * Math.abs(Math.sin(phase)); }
    else if (t < J.to) { const k = (t - J.from) / (J.to - J.from); x = lerp(B.toX, BOWL.x, k); y = lerp(y0, BOWL.y, k) - 4 * J.h * k * (1 - k); grow = 1 - sstep(J.from, J.from + 0.15, t); }
    else { x = BOWL.x; y = BOWL.y; grow = 0; }
    const legs = [-1, 1].map(side => {
      const a = 25 * Math.PI / 180, hx = x + side * BIG.r * Math.sin(a), hy = y + BIG.r * Math.cos(a);
      const sw = Math.sin(phase + (side > 0 ? 0 : Math.PI)), fx = hx + 40 * sw;
      const lift = 30 * Math.max(0, Math.cos(phase + (side > 0 ? 0 : Math.PI)));
      return { hx, hy, fx: lerp(hx, fx, grow), fy: lerp(hy, BOWL.y - lift, grow) };
    });
    return { x, y, legs, grow };
  }

  function drawLegs(legs, grow, w) {
    if (grow <= 0.01) return;
    ctx.lineCap = 'round';
    for (const L of legs) {
      ctx.strokeStyle = LEG_C; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(L.hx, L.hy); ctx.lineTo(L.fx, L.fy); ctx.stroke();
      ctx.fillStyle = SHOE; ctx.beginPath(); ctx.ellipse(L.fx + 10 * Math.sign(L.fx - L.hx || 1), L.fy - 6, 30 * grow, 16 * grow, 0, 0, TAU); ctx.fill();
    }
  }
  function drawRing(t, r) {
    const ga = gapAngle(t), a0 = ga + GAP / 2, a1 = ga + TAU - GAP / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(160,190,255,0.7)'; ctx.shadowBlur = 18;
    ctx.strokeStyle = RING_C; ctx.lineWidth = RING.w; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.arc(r.x, r.y, RING.r, a0, a1); ctx.stroke();
    ctx.restore();
    // すき間の両端に赤い印
    for (const a of [a0, a1]) {
      ctx.strokeStyle = MARK; ctx.lineWidth = RING.w + 6; ctx.lineCap = 'round';
      const da = a === a0 ? 0.07 : -0.07;
      ctx.beginPath(); ctx.arc(r.x, r.y, RING.r, Math.min(a, a + da), Math.max(a, a + da)); ctx.stroke();
      ctx.fillStyle = MARK; ctx.beginPath(); ctx.arc(r.x + RING.r * Math.cos(a), r.y + RING.r * Math.sin(a), 15, 0, TAU); ctx.fill();
    }
  }
  function drawGround() {
    ctx.fillStyle = '#6b4a30';
    ctx.beginPath(); ctx.moveTo(0, BOWL.y); ctx.lineTo(BOWL.x - BOWL.r, BOWL.y);
    ctx.arc(BOWL.x, BOWL.y, BOWL.r, Math.PI, 0, true);
    ctx.lineTo(W, BOWL.y); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 6;
    for (let y = BOWL.y + 40; y < H; y += 70) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = '#a8794f'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(0, BOWL.y + 5); ctx.lineTo(BOWL.x - BOWL.r - 5, BOWL.y + 5); ctx.arc(BOWL.x, BOWL.y, BOWL.r + 5, Math.PI, 0, true); ctx.lineTo(W, BOWL.y + 5); ctx.stroke();
  }
  function drawBalls(t) {
    const f = frameAt(t), prev = frameAt(t - 1 / 30), s = shakeAt(t);
    idx.fill(-1); for (let i = 0; i < prev.length; i += 3) idx[prev[i + 2]] = i;
    for (let i = 0; i < f.length; i += 3) {
      const id = f[i + 2], inf = sim.info[id], x = f[i] + s.x, y = f[i + 1] + s.y, col = COLORS[inf.c % COLORS.length];
      const age = t - inf.born, sc = age < 0.15 ? 0.3 + 0.7 * sstep(0, 0.15, age) + 0.25 * Math.sin(Math.PI * clamp(age / 0.15)) : 1;
      const j = idx[id];
      if (j >= 0) { // 速い動きの尾
        const px = prev[j] + s.x, py = prev[j + 1] + s.y, d = Math.hypot(x - px, y - py);
        if (d > 12 && d < 200) { ctx.strokeStyle = col; ctx.globalAlpha = 0.3; ctx.lineWidth = BR * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); ctx.globalAlpha = 1; }
      }
      const r = BR * sc;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.25, 0, TAU); ctx.fill();
    }
  }
  // 出た所に光の輪、中心にポン
  function drawEscapes(t) {
    const s = shakeAt(t);
    for (const [te, x, y] of sim.escapes) {
      const k = (t - te) / 0.45; if (k < 0 || k > 1) continue;
      ctx.strokeStyle = `rgba(255,240,150,${1 - k})`; ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(x + s.x, y + s.y, 24 + 90 * Math.sqrt(k), 0, TAU); ctx.stroke();
      const k2 = (t - te) / 0.25;
      if (k2 <= 1) { ctx.fillStyle = `rgba(255,255,255,${0.55 * (1 - k2)})`; ctx.beginPath(); ctx.arc(RING.x + s.x, RING.y + s.y, 30 + 50 * k2, 0, TAU); ctx.fill(); }
    }
  }

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a3366'); g.addColorStop(0.6, '#1c2348'); g.addColorStop(1, '#1c2348');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 大きい輪がかぶさった瞬間の揺れ
    const land = t - TL.CLICK_AT;
    ctx.setTransform(1, 0, 0, 1, 0, DY + (land >= 0 && land < 0.25 ? 10 * Math.sin(land * 60) * (1 - land / 0.25) : 0));
    drawGround();
    drawBalls(t);
    drawEscapes(t);
    const r = ringAt(t);
    if (r.x - RING.r < W + 40) { drawLegs(r.legs, r.grow, 18); drawRing(t, r); }
    const b = bigAt(t);
    if (b) {
      drawLegs(b.legs, b.grow, 22);
      ctx.save(); ctx.shadowColor = 'rgba(255,230,150,0.8)'; ctx.shadowBlur = 24;
      ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = BIG.w; ctx.beginPath(); ctx.arc(b.x, b.y, BIG.r, 0, TAU); ctx.stroke(); ctx.restore();
      if (land >= 0 && land < 0.3) { ctx.strokeStyle = `rgba(255,255,255,${1 - land / 0.3})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(b.x, b.y, BIG.r + 20 + 120 * land, 0, TAU); ctx.stroke(); }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, '輪から出られたら<br><b>増えるボール</b>', TL.TITLE);
    if (t >= TL.ZERO_AT) ui.counter(t, { pill: 'ボール', num: '0', unit: '個（外から見て）', popAt: TL.ZERO_AT });
    else if (t >= TL.COUNTER_FROM) { const c = countAt(t); ui.counter(t, { pill: 'ボール', num: String(c.c), unit: '個', popAt: c.at }); }
    ui.stamp(t, [[TL.FULL_AT, '満員', 1.6]]);
    ui.fade(t, TL.FADE_AT, TL.FADE_HALF);
  }
  return { frame };
}
