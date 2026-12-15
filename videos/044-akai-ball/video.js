// 044 赤いボールは止まれない
// 台本は script.md。時刻は timeline.js、コースと物理は sim.js（音の audio.mjs も同じ計算を使う）。
// 物理（matter-js）は開始時に全コマぶんを先に計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, course, NF, BALL_R, CUP_IN, CUP_D, CUP_WALL, CUP1, CUP2, SPRING, WHEEL, FIELD } from './sim.js';

export const meta = { title: '赤いボールは止まれない', duration: TL.DUR, fps: TL.FPS };

const FONT = '"Noto Sans CJK JP"';
const ANCHOR = { x: 540, y: 820 };   // ボールを置く画面の位置（下に次の物が見える）
const DROP_ACC = 6000;
const ZOOM = 1.2;                     // 世界 1px を画面 1.2px で描く                // 受け皿ごと落ちる加速度（px/秒²）

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate(window.Matter), ev = sim.ev;
  const { segs, pegs } = course();
  const fIdx = t => clamp(Math.round(t * TL.FPS), 0, NF - 1);
  const P = (arr, f) => ({ x: arr[f * 2], y: arr[f * 2 + 1] });

  // ---- カメラ：前後 0.2秒の平均（先に全コマ計算） ----
  const camArr = new Float32Array(NF * 2), SM = 6;
  for (let f = 0; f < NF; f++) {
    let sx = 0, sy = 0, n = 0;
    for (let k = -SM; k <= SM; k++) { const g = clamp(f + k, 0, NF - 1); sx += sim.red[g * 2]; sy += sim.red[g * 2 + 1]; n++; }
    camArr[f * 2] = sx / n; camArr[f * 2 + 1] = sy / n;
  }
  // ---- 2つ目のゴールから3つ目までに進んだ道のり（残りの m に使う） ----
  const path = new Float32Array(NF), fRim = fIdx(ev.rim), f3 = fIdx(TL.GOAL3);
  for (let f = fRim + 1; f < NF; f++) path[f] = path[f - 1] + Math.hypot(sim.red[f * 2] - sim.red[f * 2 - 2], sim.red[f * 2 + 1] - sim.red[f * 2 - 1]);
  const PXM = (CUP2.floor - CUP1.floor) / TL.REM2;
  const remAt = t => {
    const y = sim.red[fIdx(t) * 2 + 1];
    if (t < TL.OPEN1) return Math.max(0, (CUP1.floor - BALL_R - y) / PXM);
    if (t < ev.rim) return Math.max(0, (CUP2.floor - BALL_R - y) / PXM);
    return TL.REM3 * Math.max(0, 1 - path[fIdx(t)] / path[f3]);
  };

  // ---- 3つ目のゴール：赤が止まった位置。重力 +x に対して口が −x を向く ----
  const CUP3 = { x: ev.stop3.x + BALL_R, y: ev.stop3.y };
  const padX = t => SPRING.x + 560 * (ev.spring === null ? 0 : sstep(ev.spring + 0.5, ev.spring + 0.9, t));
  const camAng = t => Math.PI / 2 * sstep(TL.GRAV, TL.GRAV + TL.ROT_LEN, t);

  // 紙吹雪（2つ目のゴール）
  const CR = rng(4402), CONF = Array.from({ length: 70 }, () => ({
    vx: (CR() - 0.5) * 900, vy: -500 - CR() * 700, spin: (CR() - 0.5) * 16, col: ['#ffe033', '#ff5a7a', '#5ad1ff', '#7dff8a', '#ffffff'][Math.floor(CR() * 5)], w: 14 + CR() * 10, ph: CR() * TAU,
  }));
  // 背景の点（世界に固定。動いているのが分かるように）
  const DOT = 150;

  // ============ 描く部品 ============
  function circle(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  function ball(x, y, main, dark, ang) {
    const g = ctx.createRadialGradient(x, y, 4, x, y, BALL_R);
    g.addColorStop(0, main); g.addColorStop(1, dark);
    circle(x, y, BALL_R, g);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x, y, BALL_R, 0, TAU); ctx.stroke();
    // つやは画面の左上に（カメラの回転を打ち消す）
    const hx = -10, hy = -11, c = Math.cos(-ang), s = Math.sin(-ang);
    circle(x + hx * c - hy * s, y + hx * s + hy * c, 8, 'rgba(255,255,255,0.85)');
  }
  function drawSeg(s) {
    const L = Math.hypot(s.x2 - s.x1, s.y2 - s.y1), a = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
    ctx.save(); ctx.translate((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2); ctx.rotate(a);
    const h = s.th;
    if (s.kind === 'plate') { // 皿（横から見た形）：白い皿に青い線、高台は重力（+x）の側
      if (-Math.sin(a) < 0) ctx.scale(1, -1);
      ctx.fillStyle = '#f3f1ea'; ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-L / 2, -h / 2); ctx.quadraticCurveTo(0, h / 2 - 2, L / 2, -h / 2); ctx.lineTo(L / 2 - 14, h / 2 - 4); ctx.quadraticCurveTo(0, h / 2 + 10, -L / 2 + 14, h / 2 - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#2f62c9'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-L / 2 + 10, -h / 2 + 5); ctx.quadraticCurveTo(0, h / 2 - 4, L / 2 - 10, -h / 2 + 5); ctx.stroke();
      ctx.fillStyle = '#e4e1d6'; ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 4; ctx.beginPath(); ctx.rect(-L * 0.18, h / 2 + 2, L * 0.36, 12); ctx.fill(); ctx.stroke();
    } else if (s.kind === 'rail') {
      ctx.fillStyle = '#6c7da3'; ctx.strokeStyle = '#2a3350'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-L / 2, -h / 2, L, h, Math.min(h / 2, 10)); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-L / 2 + 6, -h / 2 + 5, L - 12, 5);
    } else { // 木の板
      ctx.fillStyle = '#d0904f'; ctx.strokeStyle = '#6e3f17'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(-L / 2, -h / 2, L, h, Math.min(h / 2, 10)); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(110,63,23,0.45)'; ctx.lineWidth = 2;
      for (const k of [-0.18, 0.15]) { ctx.beginPath(); ctx.moveTo(-L / 2 + 12, k * h); ctx.lineTo(L / 2 - 12, k * h * 0.6); ctx.stroke(); }
    }
    ctx.restore();
  }
  function drawPeg(p) {
    if (p.kind === 'maki') { // かっぱ巻き（断面）：のり・ごはん・きゅうり
      circle(p.x, p.y, p.r, '#14181a');
      circle(p.x, p.y, p.r * 0.8, '#fbfaf4');
      const gr = rng(Math.round(p.x * 7 + p.y));
      for (let i = 0; i < 9; i++) { const a = gr() * TAU, d = p.r * (0.45 + 0.3 * gr()); ctx.fillStyle = '#e2ded0'; ctx.beginPath(); ctx.ellipse(p.x + d * Math.cos(a), p.y + d * Math.sin(a), 4, 2.4, a, 0, TAU); ctx.fill(); }
      circle(p.x, p.y, p.r * 0.34, '#2f8a2f'); circle(p.x, p.y, p.r * 0.22, '#8fd46a');
    } else if (p.kind === 'bumper') {
      circle(p.x, p.y, p.r + 6, '#2a1530'); circle(p.x, p.y, p.r, '#ff5fa8'); circle(p.x, p.y, p.r * 0.45, '#ffd0e6');
    } else {
      circle(p.x, p.y, p.r + 3, '#3a2a10'); circle(p.x, p.y, p.r, '#f2c14e'); circle(p.x - 4, p.y - 4, 4, '#fff3c4');
    }
  }
  function drawWheel(t) {
    const a0 = WHEEL.omega * t;
    ctx.save(); ctx.translate(WHEEL.x, WHEEL.y);
    ctx.strokeStyle = 'rgba(90,140,200,0.55)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(0, 0, WHEEL.R * 0.62, 0, TAU); ctx.stroke();
    for (let i = 0; i < WHEEL.n; i++) {
      const a = a0 + i / WHEEL.n * TAU; ctx.save(); ctx.rotate(a);
      ctx.fillStyle = '#4f8fd6'; ctx.strokeStyle = '#1d3d66'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.roundRect(40, -WHEEL.w / 2, WHEEL.R - 40, WHEEL.w, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7fb8f0'; ctx.fillRect(WHEEL.R - 34, -WHEEL.w / 2 - 8, 28, WHEEL.w + 16);
      ctx.restore();
    }
    circle(0, 0, 44, '#1d3d66'); circle(0, 0, 34, '#9cc6f2'); circle(0, 0, 10, '#1d3d66');
    ctx.restore();
  }
  function drawSpring(t) {
    const x = padX(t), squash = ev.spring === null ? 0 : Math.exp(-(((t - ev.spring - 0.04) / 0.06) ** 2));
    const top = SPRING.y + 30 * squash, base = SPRING.y + 170;
    ctx.strokeStyle = '#c9ced8'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const y = lerp(top + SPRING.h, base, i / 12); ctx.lineTo(x + (i % 2 ? 90 : -90) * (i === 0 || i === 12 ? 0 : 1), y); }
    ctx.stroke();
    ctx.fillStyle = '#4b5263'; ctx.fillRect(x - 130, base, 260, 24);
    ctx.fillStyle = '#e5484d'; ctx.strokeStyle = '#5a1416'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(x - SPRING.w / 2, top, SPRING.w, SPRING.h, 10); ctx.fill(); ctx.stroke();
  }
  // ゴール（受け皿と旗）。底の真ん中を原点、上が −y の向きで描く。3回とも同じ形
  function drawGoal({ x, y, ang = 0, scale = 1, flag = 0, open = 0 }) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(scale, scale);
    const iw = CUP_IN, wl = CUP_WALL, d = CUP_D;
    // 旗
    const px = iw / 2 + wl + 46, ph = 230, by = lerp(-70, -ph + 6, flag);
    ctx.fillStyle = '#d9dde6'; ctx.fillRect(px - 5, -ph, 10, ph + wl); circle(px, -ph - 6, 10, '#ffe033');
    ctx.save(); ctx.translate(px + 5, by);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(160, 0); ctx.lineTo(140, 36); ctx.lineTo(160, 72); ctx.lineTo(0, 72); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e5484d'; ctx.font = `bold 46px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GOAL', 70, 38);
    ctx.restore();
    // 受け皿：壁2枚と底（底は真ん中で割れて下へ開く）
    ctx.fillStyle = '#f2f2f2'; ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.roundRect(sx * (iw / 2 + wl / 2) - wl / 2, -d, wl, d + wl, 4); ctx.fill(); ctx.stroke(); }
    for (const sx of [-1, 1]) {
      ctx.save(); ctx.translate(sx * (iw / 2 + wl), wl / 2); ctx.rotate(-sx * open * 1.8);
      ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.rect(sx > 0 ? -(iw / 2 + wl) : 0, -wl / 2, iw / 2 + wl, wl); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function frame(t) {
    const f = fIdx(t), ang = camAng(t);
    const rot = sstep(TL.GRAV, TL.GRAV + TL.ROT_LEN, t);
    const cam = { x: lerp(540, camArr[f * 2], rot), y: camArr[f * 2 + 1] };
    const drop = t > TL.DROP ? 0.5 * DROP_ACC * (t - TL.DROP) ** 2 : 0;
    // 背景：場面ごとに色を変える
    const empty = ev.empty !== null && t > ev.empty;
    const bgA = [22, 33, 58], bgB = [44, 26, 62], bgC = [10, 10, 22];
    const kB = sstep(TL.GRAV - 0.2, TL.GRAV + 0.6, t), kC = empty ? sstep(ev.empty, ev.empty + 0.8, t) : 0;
    const bg = bgA.map((v, i) => Math.round(lerp(lerp(v, bgB[i], kB), bgC[i], kC)));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = `rgb(${bg})`; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.translate(ANCHOR.x, ANCHOR.y); ctx.scale(ZOOM, ZOOM); ctx.rotate(ang); ctx.translate(-cam.x, -cam.y);

    // 背景の点（何もない空間では、速さの向きに伸ばして流れを見せる）
    const v = f > 0 ? { x: (sim.red[f * 2] - sim.red[f * 2 - 2]) * TL.FPS, y: (sim.red[f * 2 + 1] - sim.red[f * 2 - 1]) * TL.FPS } : { x: 0, y: 0 };
    const gx0 = Math.floor((cam.x - 1500) / DOT), gy0 = Math.floor((cam.y - 1500) / DOT);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 3000 / DOT; i++) for (let j = 0; j < 3000 / DOT; j++) {
      const gx = gx0 + i, gy = gy0 + j, h = rng(gx * 7919 + gy * 104729)();
      const x = gx * DOT + h * 60, y = gy * DOT + ((h * 977) % 1) * 60;
      const sl = empty ? 0.05 : 0.01;
      ctx.moveTo(x, y); ctx.lineTo(x - v.x * sl, y - v.y * sl + 0.01);
    }
    ctx.stroke();

    // コース
    for (const s of segs) drawSeg(s);
    for (const p of pegs) drawPeg(p);
    drawWheel(t);
    drawSpring(t);

    // 当たった所の白い輪
    for (const h of ev.hits) {
      const tau = t - h.t; if (tau < 0 || tau > 0.3 || h.who !== 'red') continue;
      const fh = fIdx(h.t), p = P(sim.red, fh), k = tau / 0.3;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, BALL_R + 10 + 50 * k, 0, TAU); ctx.stroke();
    }

    // ボール（速いときは後ろに残像）
    const red = P(sim.red, f), blue = P(sim.blue, f);
    ball(blue.x, blue.y, '#7fb6ff', '#1f4fc4', ang);
    for (let k = 4; k >= 1; k--) {
      const q = P(sim.red, Math.max(0, f - k)); if (Math.hypot(q.x - red.x, q.y - red.y) < 25 * k) continue;
      ctx.globalAlpha = 0.18 * (5 - k) / 4; circle(q.x + (t > TL.DROP ? drop : 0), q.y, BALL_R, '#ff3b30'); ctx.globalAlpha = 1;
    }
    ball(red.x + drop, red.y, '#ff7a6e', '#c4161c', ang);

    // ゴール3つ
    const flag1 = ev.enter1 === null ? 0 : t < TL.OPEN1 ? 0.55 * sstep(ev.enter1, TL.OPEN1, t) : 0.55 * (1 - sstep(TL.OPEN1, TL.OPEN1 + 0.35, t));
    drawGoal({ x: CUP1.x, y: CUP1.floor, flag: flag1, open: sstep(TL.OPEN1, TL.OPEN1 + 0.25, t) });
    drawGoal({ x: CUP2.x, y: CUP2.floor, flag: ev.enter2 === null ? 0 : sstep(ev.enter2, ev.enter2 + 0.6, t) });
    drawGoal({ x: CUP3.x + drop, y: CUP3.y, ang: -Math.PI / 2, scale: 1.8, flag: sstep(TL.FLAG3.from, TL.FLAG3.to, t) });

    // 赤が縁ではねる
    if (ev.rim !== null && t >= ev.rim && t < ev.rim + 0.35) {
      const k = (t - ev.rim) / 0.35, p = P(sim.red, fIdx(ev.rim));
      ctx.strokeStyle = `rgba(255,224,51,${1 - k})`; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(p.x, p.y, 40 + 90 * k, 0, TAU); ctx.stroke();
    }
    // 紙吹雪
    if (ev.enter2 !== null && t > ev.enter2 && t < ev.enter2 + 2.2) {
      const tau = t - ev.enter2, ox = CUP2.x, oy = CUP2.floor - CUP_D - 20;
      for (const c of CONF) {
        const x = ox + c.vx * tau * (1 - 0.25 * tau) + 30 * Math.sin(c.ph + 5 * tau), y = oy + c.vy * tau + 900 * tau * tau;
        ctx.save(); ctx.translate(x, y); ctx.rotate(c.ph + c.spin * tau); ctx.scale(1, Math.cos(c.ph + 7 * tau));
        ctx.fillStyle = c.col; ctx.fillRect(-c.w / 2, -c.w * 0.3, c.w, c.w * 0.6); ctx.restore();
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 字幕
    ui.title(t, '赤いボールは<br><b>止まれない</b>', TL.TITLE);
    ui.header(t, '赤いボールは止まれない', { from: TL.HEADER_AT, to: TL.DUR });
    if (t >= TL.COUNTER_AT) {
      const inf = t >= TL.DROP, popAt = [TL.COUNTER_AT, TL.OPEN1, ev.rim, TL.DROP].filter(p => p !== null && p <= t).at(-1);
      ui.counter(t, { pill: 'ゴールまで', label: 'あと', num: inf ? '∞' : String(Math.ceil(remAt(t) - 1e-6)), unit: 'm', popAt });
    }
    ui.fade(t, TL.DUR, TL.FADE_HALF);
  }
  return { frame };
}
