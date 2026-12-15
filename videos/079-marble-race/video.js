// 079 8色ビー玉レース
// 台本は script.md。時刻は timeline.js、玉の物理は sim.js（音の audio.mjs も同じ simulate() を呼ぶ）。
// 物理は開始時に全部計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, lerp, clamp, sstep, rng } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, P, REC, R, XL, XR, XC, N, COLORS, C, FINISH, FLOOR, spinArms } from './sim.js';

export const meta = { title: '8色ビー玉レース', duration: TL.DUR, fps: TL.FPS };

const BG0 = '#0b1233', BG1 = '#060a22';
const LEAD_Y = 1000;                 // 先頭の玉を置く画面の高さ
const CAM_MAX = FLOOR - 1480;        // ここより下へはカメラを動かさない（受け皿が画面の下寄りに来る）
const SLOT_DX = 96;                  // 受け皿のくぼみの間隔
const slotX = k => XC + (k - (N - 1) / 2) * SLOT_DX, SLOT_Y = FLOOR - 12 - R;
const mix = (hex, k, to = 255) => { const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (to - v) * k)); return `rgb(${c[0]},${c[1]},${c[2]})`; };

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate(P, 26);
  const NF = sim.frames.length;
  const fin = sim.finish;
  const order = [...Array(N).keys()].sort((a, b) => fin[a] - fin[b]);   // ゴール順
  const place = new Int8Array(N); order.forEach((c, k) => { place[c] = k; });
  const GOAL = TL.vidT(fin[order[0]]);
  // 玉の位置（sim 時刻 s、コマの間はなめらかにつなぐ）
  const ballAt = (s, i) => {
    const u = clamp(s * REC, 0, NF - 1), k = Math.floor(u), f = u - k, A = sim.frames[k], B = sim.frames[Math.min(k + 1, NF - 1)];
    return { x: lerp(A[i * 3], B[i * 3], f), y: lerp(A[i * 3 + 1], B[i * 3 + 1], f), a: lerp(A[i * 3 + 2], B[i * 3 + 2], f) };
  };
  const rankAt = s => sim.ranks[clamp(Math.round(s * REC), 0, NF - 1)];
  // 1m の長さ：スロー開始の時点で先頭がゴールまで 20m
  const sSlow = TL.simT(TL.SLOW.at);
  const M = (FINISH - ballAt(sSlow, rankAt(sSlow)[0]).y) / TL.REMAIN_AT_SLOW;
  // カメラ（画面の上端の世界 y）。先頭を追うばねを先に計算しておく
  const cam = new Float32Array(NF);
  { let y = -200, v = 0; const dt = 1 / REC, w = 7;
    for (let k = 0; k < NF; k++) {
      const f = sim.frames[k], lead = sim.ranks[k][0];
      const target = Math.min(CAM_MAX, Math.max(-200, f[lead * 3 + 1] - LEAD_Y));
      if (k === 0) y = target;
      const a = w * w * (target - y) - 2 * w * v; v += a * dt; y += v * dt; cam[k] = y;
    } }
  const camAt = s => { const u = clamp(s * REC, 0, NF - 1), k = Math.floor(u); return lerp(cam[k], cam[Math.min(k + 1, NF - 1)], u - k); };
  // 順位表：玉ごとに「いつ何位になったか」
  const rankHist = [...Array(N)].map(() => []);
  sim.ranks.forEach((o, k) => o.forEach((c, r) => { const h = rankHist[c]; if (!h.length || h[h.length - 1][1] !== r) h.push([k / REC, r]); }));
  const rankPos = (c, s) => {
    const h = rankHist[c]; let j = 0; while (j + 1 < h.length && h[j + 1][0] <= s) j++;
    const prev = j > 0 ? h[j - 1][1] : h[0][1];
    return lerp(prev, h[j][1], sstep(h[j][0], h[j][0] + 0.22, s));
  };
  // 当たった物の最後の当たり（光らせる）
  const lastObjHit = (list, s) => { let lo = 0, hi = list.length - 1, ans = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (list[m][0] <= s) { ans = list[m]; lo = m + 1; } else hi = m - 1; } return ans; };
  // 背景の星（奥行き）
  const R0 = rng(79), stars = [...Array(140)].map(() => ({ x: R0() * W, y: R0() * 4000, r: 1 + R0() * 2.5, d: 0.15 + R0() * 0.35 }));
  // 紙吹雪
  const R1 = rng(791), CONF = [...Array(170)].map((_, i) => ({ x: R1() * W, v: 520 + R1() * 520, vx: (R1() - 0.5) * 300, d: R1() * 0.5, ph: R1() * TAU, w: 3 + R1() * 6, c: COLORS[i % N], s: 14 + R1() * 12 }));

  // ======== 描く ========
  function drawBg(top) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, BG0); g.addColorStop(1, BG1);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(160,190,255,0.5)';
    for (const st of stars) { const y = (((st.y - top * st.d) % 4000) + 4000) % 4000 - 1000; if (y < -10 || y > H + 10) continue; ctx.beginPath(); ctx.arc(st.x, y, st.r, 0, TAU); ctx.fill(); }
  }
  function drawCourse(s, top) {
    const vis = (y0, y1) => y1 > top - 80 && y0 < top + H + 80;
    // コースの床（少し明るい帯）と 10m ごとの線
    ctx.fillStyle = 'rgba(40,60,130,0.35)'; ctx.fillRect(XL, top - 50, XR - XL, H + 100);
    ctx.strokeStyle = 'rgba(120,150,255,0.13)'; ctx.lineWidth = 4;
    for (let m = Math.ceil((FINISH - (top + H)) / M / 10) * 10; FINISH - m * M > top - 10; m += 10) { const y = FINISH - m * M; ctx.beginPath(); ctx.moveTo(XL, y); ctx.lineTo(XR, y); ctx.stroke(); }
    // ゴールの線（市松）と旗
    if (vis(FINISH - 200, FINISH + 40)) {
      const sq = 28;
      for (let i = 0; XL + i * sq < XR; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff'; ctx.fillRect(XL + i * sq, FINISH - sq + j * sq, Math.min(sq, XR - XL - i * sq), sq); }
      for (const [x, dir] of [[XL + 14, 1], [XR - 14, -1]]) {
        ctx.fillStyle = '#ddd'; ctx.fillRect(x - 5, FINISH - 260, 10, 260);
        const wave = Math.sin(TAU * 1.5 * s);
        ctx.fillStyle = '#ff2d55'; ctx.beginPath(); ctx.moveTo(x, FINISH - 258); ctx.quadraticCurveTo(x + dir * 70, FINISH - 250 + 14 * wave, x + dir * 130, FINISH - 228); ctx.lineTo(x, FINISH - 180); ctx.closePath(); ctx.fill();
      }
    }
    // 板
    for (const sg of C.segs) {
      if (!vis(Math.min(sg.y1, sg.y2), Math.max(sg.y1, sg.y2))) continue;
      const col = sg.kind === 'wall' ? '#7ea2ff' : sg.kind === 'funnel' ? '#c77dff' : sg.kind === 'floor' ? '#ffd166' : sg.kind === 'kick' ? '#7ea2ff' : '#3ee0d0';
      ctx.lineCap = 'round'; ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 18;
      ctx.strokeStyle = col; ctx.lineWidth = sg.w * 2; ctx.beginPath(); ctx.moveTo(sg.x1, sg.y1); ctx.lineTo(sg.x2, sg.y2); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sg.x1, sg.y1 - sg.w * 0.45); ctx.lineTo(sg.x2, sg.y2 - sg.w * 0.45); ctx.stroke();
    }
    // 受け皿のくぼみ
    if (vis(FLOOR - 60, FLOOR + 40)) for (let k = 0; k < N; k++) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(slotX(k), FLOOR - 13, 34, 9, 0, 0, TAU); ctx.fill(); }
    // くぎ・でっぱり・バンパー（当たると玉の色に光る）
    C.pegs.forEach((pg, oi) => {
      if (!vis(pg.y - pg.r, pg.y + pg.r)) return;
      const h = lastObjHit(sim.objHits.peg[oi], s), k = h ? Math.max(0, 1 - (s - h[0]) / 0.45) : 0;
      if (pg.kind === 'bumper') {
        const sc = 1 + 0.22 * k * Math.sin(Math.PI * Math.min(1, (s - (h ? h[0] : 0)) / 0.2));
        ctx.save(); ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 20 + 30 * k;
        ctx.fillStyle = k > 0 ? mix(COLORS[h[1]], 0.35 * (1 - k)) : '#ff4fa3'; ctx.beginPath(); ctx.arc(pg.x, pg.y, pg.r * sc, 0, TAU); ctx.fill(); ctx.restore();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(pg.x, pg.y, pg.r * sc - 10, 0, TAU); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(pg.x, pg.y, 9 * sc, 0, TAU); ctx.fill();
        if (k > 0) { ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(pg.x, pg.y, pg.r + 10 + 50 * (1 - k), 0, TAU); ctx.stroke(); }
      } else {
        const r = pg.r * (1 + 0.5 * k);
        if (k > 0) { ctx.fillStyle = COLORS[h[1]]; ctx.globalAlpha = 0.45 * k; ctx.beginPath(); ctx.arc(pg.x, pg.y, r + 16, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
        ctx.fillStyle = k > 0 ? mix(COLORS[h[1]], 0.5 * (1 - k)) : (pg.kind === 'bump' ? '#3ee0d0' : '#e8eeff'); ctx.beginPath(); ctx.arc(pg.x, pg.y, r, 0, TAU); ctx.fill();
      }
    });
    // 回る棒
    C.spins.forEach((sp, oi) => {
      if (!vis(sp.y - sp.L, sp.y + sp.L)) return;
      const h = lastObjHit(sim.objHits.spin[oi], s), k = h ? Math.max(0, 1 - (s - h[0]) / 0.4) : 0;
      ctx.lineCap = 'round';
      for (const a of spinArms(sp, s)) {
        ctx.save(); ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 16 + 24 * k;
        ctx.strokeStyle = k > 0.3 ? COLORS[h[1]] : '#ffb020'; ctx.lineWidth = sp.w * 2; ctx.beginPath(); ctx.moveTo(a.x1, a.y1); ctx.lineTo(a.x2, a.y2); ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 13, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffb020'; ctx.beginPath(); ctx.arc(sp.x, sp.y, 6, 0, TAU); ctx.fill();
    });
  }
  function drawMarble(x, y, a, c, sc = 1) {
    const r = R * sc, col = COLORS[c];
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(6, 10, r, r * 0.92, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, mix(col, 0.55)); g.addColorStop(0.55, col); g.addColorStop(1, mix(col, 0.55, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    // 中のうず（回って見える）
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, TAU); ctx.clip(); ctx.rotate(a);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.2); ctx.bezierCurveTo(-r * 0.2, -r * 0.8, r * 0.2, r * 0.6, r * 0.75, r * 0.05); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-r * 0.38, -r * 0.45, r * 0.26, r * 0.16, -0.6, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 最後に並ぶ動き：k 番目（ゴール順）の玉の、並び始める時刻
  const lineStart = k => TL.LINE.at + k * TL.LINE.step;
  function marblePos(t, s, c) {
    const p = ballAt(s, c), k = place[c], t0 = lineStart(k);
    if (t < t0) return p;
    const u = sstep(t0, t0 + TL.LINE.move, t), q = ballAt(TL.simT(t0), c);
    return { x: lerp(q.x, slotX(k), u), y: lerp(q.y, SLOT_Y, u) - 120 * Math.sin(Math.PI * u), a: q.a + u * (slotX(k) - q.x) / R };
  }
  function drawBalls(t, s) {
    const ps = [...Array(N)].map((_, c) => marblePos(t, s, c));
    // 速い動きの尾
    const sp = TL.simT(Math.max(0, t - 1 / TL.FPS));
    for (let c = 0; c < N; c++) {
      if (t >= lineStart(place[c])) continue;
      const q = ballAt(sp, c), p = ps[c], d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d > 10 && d < 260) { ctx.strokeStyle = COLORS[c]; ctx.globalAlpha = 0.35; ctx.lineWidth = R * 1.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    const lead = rankAt(s)[0];
    for (let c = 0; c < N; c++) if (c !== lead) drawMarble(ps[c].x, ps[c].y, ps[c].a, c);
    // 先頭は光の輪をつけて最後に描く
    if (t < GOAL + 1.5) { ctx.strokeStyle = 'rgba(255,240,140,0.85)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(ps[lead].x, ps[lead].y, R + 12 + 3 * Math.sin(TAU * 3 * t), 0, TAU); ctx.stroke(); }
    drawMarble(ps[lead].x, ps[lead].y, ps[lead].a, lead);
    // はまった瞬間の光
    for (let k = 0; k < N; k++) {
      const e = t - (lineStart(k) + TL.LINE.move); if (e < 0 || e > 0.35) continue;
      ctx.strokeStyle = `rgba(255,255,255,${1 - e / 0.35})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(slotX(k), SLOT_Y, R + 8 + 70 * e, 0, TAU); ctx.stroke();
    }
  }
  function drawConfetti(t) {
    const e = t - GOAL; if (e < 0) return;
    for (const p of CONF) {
      const tau = e - p.d; if (tau < 0) continue;
      const y = -40 + p.v * tau, x = p.x + p.vx * tau + 30 * Math.sin(p.w * tau + p.ph); if (y > H + 40) continue;
      ctx.save(); ctx.translate(x, y); ctx.rotate(p.ph + 5 * tau); ctx.scale(1, Math.cos(p.w * 1.3 * tau + p.ph));
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s * 0.35, p.s, p.s * 0.7); ctx.restore();
    }
  }
  function drawRanking(t, s) {
    const x0 = 72, y0 = 520, dy = 96;
    ctx.fillStyle = 'rgba(5,8,25,0.72)'; ctx.strokeStyle = 'rgba(126,162,255,0.6)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(10, y0 - 70, 124, dy * (N - 1) + 140, 26); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 30px "Noto Sans CJK JP"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let r = 0; r < N; r++) { ctx.fillStyle = r === 0 ? '#ffe033' : 'rgba(255,255,255,0.55)'; ctx.fillText(String(r + 1), 30, y0 + r * dy); }
    const grow = sstep(GOAL, GOAL + 0.35, t);
    const list = [...Array(N).keys()].map(c => ({ c, pos: rankPos(c, s) })).sort((a, b) => b.pos - a.pos);
    for (const { c, pos } of list) {
      const y = y0 + pos * dy, big = pos < 0.5 ? 1 + 0.45 * grow * (1 - 2 * pos) : 1;
      if (big > 1.01) { ctx.save(); ctx.shadowColor = '#ffe033'; ctx.shadowBlur = 30; ctx.strokeStyle = '#ffe033'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(x0 + 12, y, 33 * big + 6, 0, TAU); ctx.stroke(); ctx.restore(); }
      drawMarble(x0 + 12 + 8 * (big - 1), y, 0.6, c, 0.8 * big);
      if (fin[c] <= s) { ctx.fillStyle = '#fff'; ctx.font = 'bold 26px "Noto Sans CJK JP"'; ctx.fillText('✓', x0 + 44 + 14 * (big - 1), y + 26 * big); }
    }
  }

  function frame(t) {
    const s = TL.simT(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    let top = camAt(s);
    drawBg(top);
    // スローの間は先頭に少し寄る
    const z = 1 + 0.1 * sstep(TL.SLOW.at, TL.SLOW.at + 0.4, t) * (1 - sstep(GOAL + 0.1, GOAL + 0.8, t));
    const lp = ballAt(s, rankAt(s)[0]), fx = clamp(lp.x, 300, 800), fy = lp.y - top;
    // ゴールの瞬間の揺れ
    const e = t - GOAL, shake = e >= 0 && e < 0.3 ? 12 * Math.sin(e * 70) * (1 - e / 0.3) : 0;
    ctx.setTransform(z, 0, 0, z, fx * (1 - z), fy * (1 - z) + shake);
    ctx.translate(0, -top);
    drawCourse(s, top);
    drawBalls(t, s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 上の字幕を読みやすくする影
    const g = ctx.createLinearGradient(0, 0, 0, 470); g.addColorStop(0, 'rgba(3,5,20,0.75)'); g.addColorStop(1, 'rgba(3,5,20,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 470);
    drawRanking(t, s);
    drawConfetti(t);

    ui.title(t, '<b>8色ビー玉</b><br>レース', TL.TITLE);
    ui.header(t, '8色ビー玉レース', { from: TL.COUNTER_FROM });
    if (t >= TL.COUNTER_FROM) {
      const remain = Math.max(0, Math.ceil((FINISH - lp.y) / M - 1e-6));
      ui.counter(t, { label: 'ゴールまで', num: String(t >= GOAL ? 0 : remain), unit: 'm', color: t >= TL.SLOW.at && t < GOAL ? '#ff5a5a' : '#ffe033', popAt: t >= GOAL ? GOAL : t >= TL.SLOW.at ? TL.SLOW.at : TL.COUNTER_FROM });
    }
    ui.flash(t, GOAL, { pre: 0.02, post: 0.18 });
    ui.fade(t, TL.DUR, TL.FADE_HALF);
  }
  return { frame };
}
