// 100 100本目なので100個やる。数字が1つ進むたびに、その数だけの物が毎回ちがう出方で出る。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, lerp, sstep, rng } from '../../lib/util.js';
import { textMask } from '../../lib/mosaic.js';
import { DUR, FPS, TITLE, STEPS, T100, LAST_DROP, LAND0, LAND1, numAt, hueOf } from './timeline.js';

export const meta = { title: '100本目なので100個やる', duration: DUR, fps: FPS };

const CX = 540, CY = 1080;
const outBack = (k, s = 1.70158) => { k = clamp(k) - 1; return 1 + (s + 1) * k * k * k + s * k * k; };
const outCubic = k => 1 - (1 - clamp(k)) ** 3;
const inQuad = k => clamp(k) ** 2;
// 上から落ちて小さく跳ねる。返り値は「本来の位置からのずれ」（負が上）
const dropOff = (k, h) => { k = clamp(k); return k < 0.6 ? -h * (1 - (k / 0.6) ** 2) : -h * 0.08 * Math.sin(Math.PI * (k - 0.6) / 0.4); };
const stepAt = n => STEPS[n - 1];
const dtOf = n => (n < 100 ? STEPS[n] - STEPS[n - 1] : 1);
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

export default function ({ ui }) {
  const { ctx } = createStage2D();

  // ---------- 小物 ----------
  function starPath(r, ri = 0.45, pts = 5) {
    ctx.beginPath();
    for (let i = 0; i < pts * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / pts, rr = i % 2 ? r * ri : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath();
  }
  function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  function fillStroke(fill, lw = 10, stroke = '#120a14') { ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); ctx.fillStyle = fill; ctx.fill(); }
  function shine(x, y, rx, ry, a = 0.55, rot = -0.5) { ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); }
  // 丸・四角・星の1個
  function token(kind, x, y, r, hue, rot = 0, s = 1) {
    if (s <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    if (kind === 0) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); }
    else if (kind === 1) rrect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76, r * 0.3);
    else starPath(r * 1.15, 0.48);
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r * 1.2);
    g.addColorStop(0, hsl(hue, 100, 75)); g.addColorStop(1, hsl(hue, 95, 48));
    fillStroke(g, Math.max(4, r * 0.16));
    shine(-r * 0.32, -r * 0.38, r * 0.28, r * 0.14, 0.6);
    ctx.restore();
  }

  // ---------- 1〜10 の物 ----------
  function apple(x, y, R, sq = 0) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + sq, 1 - sq);
    ctx.strokeStyle = '#120a14'; ctx.lineWidth = 34; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -R * 0.55); ctx.quadraticCurveTo(R * 0.02, -R * 0.85, R * 0.16, -R * 1.05); ctx.stroke();
    ctx.strokeStyle = '#6b3b16'; ctx.lineWidth = 18; ctx.stroke();
    ctx.save(); ctx.translate(R * 0.38, -R * 0.88); ctx.rotate(-0.5); ctx.beginPath(); ctx.ellipse(0, 0, R * 0.32, R * 0.14, 0, 0, TAU); fillStroke('#3ec43e', 9); ctx.restore();
    ctx.beginPath(); ctx.moveTo(0, -R * 0.62);
    ctx.bezierCurveTo(R * 0.5, -R * 1.05, R * 1.15, -R * 0.65, R * 0.98, R * 0.05);
    ctx.bezierCurveTo(R * 0.85, R * 0.8, R * 0.35, R * 1.02, 0, R * 0.86);
    ctx.bezierCurveTo(-R * 0.35, R * 1.02, -R * 0.85, R * 0.8, -R * 0.98, R * 0.05);
    ctx.bezierCurveTo(-R * 1.15, -R * 0.65, -R * 0.5, -R * 1.05, 0, -R * 0.62);
    const g = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R * 1.1);
    g.addColorStop(0, '#ff7a6e'); g.addColorStop(0.55, '#e3122b'); g.addColorStop(1, '#8a0016');
    fillStroke(g, 14);
    shine(-R * 0.48, -R * 0.2, R * 0.13, R * 0.28, 0.5, 0.35);
    ctx.restore();
  }
  function egg(x, y, R, seed, jig) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, r = R * (1 + 0.09 * Math.sin(3 * a + seed) + 0.05 * Math.sin(5 * a + seed * 2)); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9); }
    ctx.closePath(); fillStroke('#fbfaf2', 12);
    ctx.scale(1 + jig, 1 - jig);
    ctx.beginPath(); ctx.arc(R * 0.08, -R * 0.05, R * 0.42, 0, TAU);
    const g = ctx.createRadialGradient(-R * 0.05, -R * 0.18, 4, R * 0.08, -R * 0.05, R * 0.42);
    g.addColorStop(0, '#ffe680'); g.addColorStop(1, '#ff9800');
    fillStroke(g, 9);
    shine(-R * 0.06, -R * 0.2, R * 0.12, R * 0.07, 0.75);
    ctx.restore();
  }
  function signal(x, y, lit) {
    ctx.save(); ctx.translate(x, y);
    rrect(-18, 40, 36, 900, 10); fillStroke('#8d96a3', 10);
    rrect(-150, -70, 300, 140, 34); fillStroke('#2a2f38', 12);
    const cols = ['#20e070', '#ffd21a', '#ff3030'];
    for (let i = 0; i < 3; i++) {
      const lx = (i - 1) * 96;
      ctx.fillStyle = '#11141a'; ctx.beginPath(); ctx.arc(lx, 0, 44, 0, TAU); ctx.fill();
      if (i === lit) {
        const g = ctx.createRadialGradient(lx, 0, 0, lx, 0, 150); g.addColorStop(0, cols[i]); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.fillStyle = g; ctx.fillRect(lx - 150, -150, 300, 300); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
      ctx.fillStyle = i === lit ? cols[i] : hsl([140, 50, 0][i], 35, 22); ctx.beginPath(); ctx.arc(lx, 0, 38, 0, TAU); ctx.fill();
      if (i === lit) shine(lx - 12, -14, 12, 7, 0.8);
    }
    ctx.restore();
  }
  function heartLeaf(s) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-s * 0.1, -s * 0.15, -s * 0.75, -s * 0.45, -s * 0.6, -s * 0.85);
    ctx.bezierCurveTo(-s * 0.45, -s * 1.15, -s * 0.05, -s * 1.1, 0, -s * 0.8);
    ctx.bezierCurveTo(s * 0.05, -s * 1.1, s * 0.45, -s * 1.15, s * 0.6, -s * 0.85);
    ctx.bezierCurveTo(s * 0.75, -s * 0.45, s * 0.1, -s * 0.15, 0, 0);
  }
  function clover(x, y, s, rot, leafK) {
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#0d2a10'; ctx.lineCap = 'round'; ctx.lineWidth = 56;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(60, 300, 160, 560); ctx.stroke();
    ctx.strokeStyle = '#2f9a2f'; ctx.lineWidth = 34; ctx.stroke();
    ctx.rotate(rot);
    for (let i = 0; i < 4; i++) {
      const k = leafK(i); if (k <= 0) continue;
      ctx.save(); ctx.rotate(Math.PI / 4 + i * Math.PI / 2); ctx.scale(k, k);
      heartLeaf(s);
      const g = ctx.createLinearGradient(0, 0, 0, -s); g.addColorStop(0, '#1f8a2a'); g.addColorStop(1, '#6ee86a');
      fillStroke(g, 12, '#0d2a10');
      ctx.strokeStyle = 'rgba(230,255,220,0.7)'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.15); ctx.lineTo(-s * 0.3, -s * 0.6); ctx.moveTo(0, -s * 0.15); ctx.lineTo(s * 0.3, -s * 0.6); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }
  function hand(x, y, sc, fk) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    const F = [[-160, 10, -0.2, 330, 112], [-55, -20, -0.06, 390, 118], [55, -10, 0.07, 360, 114], [158, 30, 0.22, 280, 104], [-200, 200, -1.05, 270, 128]];
    const tipOf = (f, i) => { const L = f[3] * fk(i); return [f[0] + Math.sin(f[2]) * L, f[1] - Math.cos(f[2]) * L]; };
    ctx.lineCap = 'round';
    const skin = '#f6c39a';
    for (const pass of [0, 1]) {
      F.forEach((f, i) => { const [tx, ty] = tipOf(f, i); ctx.strokeStyle = pass ? skin : '#120a14'; ctx.lineWidth = f[4] + (pass ? 0 : 24); ctx.beginPath(); ctx.moveTo(f[0], f[1] + 40); ctx.lineTo(tx, ty); ctx.stroke(); });
      rrect(-235, -40, 470, 430, 150); ctx.fillStyle = pass ? skin : '#120a14';
      if (!pass) { ctx.lineWidth = 24; ctx.strokeStyle = '#120a14'; ctx.lineJoin = 'round'; ctx.stroke(); }
      ctx.fill();
    }
    F.forEach((f, i) => { if (fk(i) < 0.5) return; const [tx, ty] = tipOf(f, i); ctx.save(); ctx.translate(tx, ty); ctx.rotate(f[2]); ctx.fillStyle = '#ffe3d2'; ctx.beginPath(); ctx.ellipse(0, 12, f[4] * 0.3, f[4] * 0.36, 0, 0, TAU); ctx.fill(); ctx.restore(); });
    ctx.strokeStyle = 'rgba(160,90,60,0.6)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-120, 150); ctx.quadraticCurveTo(0, 210, 150, 120); ctx.stroke();
    ctx.restore();
  }
  function nut(x, y, R, rot, glint) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); } ctx.closePath();
    const g = ctx.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#fff0b0'); g.addColorStop(0.45, '#e0a73a'); g.addColorStop(1, '#7a4f12');
    fillStroke(g, 16);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.84, 0, TAU); ctx.strokeStyle = 'rgba(255,240,190,0.55)'; ctx.lineWidth = 10; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, R * 0.42, 0, TAU); ctx.fillStyle = '#0d0a14'; ctx.fill(); ctx.lineWidth = 14; ctx.strokeStyle = '#5c3a0c'; ctx.stroke();
    for (let i = 1; i <= 3; i++) { ctx.beginPath(); ctx.arc(0, 0, R * (0.42 - i * 0.07), 0.3 + i, 4 + i); ctx.strokeStyle = 'rgba(200,150,60,0.6)'; ctx.lineWidth = 6; ctx.stroke(); }
    for (let i = 0; i < 6; i++) {
      const k = glint(i); if (k <= 0) continue; const a = i * TAU / 6, px = Math.cos(a) * R * 0.93, py = Math.sin(a) * R * 0.93;
      ctx.save(); ctx.translate(px, py); ctx.rotate(-rot); ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, 90 * k); gg.addColorStop(0, 'rgba(255,255,220,1)'); gg.addColorStop(1, 'rgba(255,220,120,0)');
      ctx.fillStyle = gg; ctx.fillRect(-90, -90, 180, 180); ctx.restore();
    }
    ctx.restore();
  }
  function rainbow(x, y, prog, cloudK) {
    const cols = ['#ff3b30', '#ff9500', '#ffd60a', '#34c759', '#0a84ff', '#4b3bff', '#c04fff'];
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 1.4);
    for (let i = 0; i < 7; i++) {
      const p = prog(i); if (p <= 0) continue; const r = 500 - i * 64;
      ctx.beginPath(); ctx.arc(0, 0, r - 32, Math.PI, Math.PI + Math.PI * p); ctx.lineWidth = 70; ctx.strokeStyle = '#120a14'; ctx.lineCap = 'butt'; ctx.stroke();
      ctx.lineWidth = 58; ctx.strokeStyle = cols[i]; ctx.stroke();
    }
    ctx.restore();
    for (const sx of [-1, 1]) {
      const k = cloudK; if (k <= 0) continue;
      ctx.save(); ctx.translate(x + sx * 360, y + 10); ctx.scale(k, k);
      ctx.beginPath(); for (const [cx, cy, r] of [[-110, 20, 80], [0, -30, 110], [110, 20, 85], [0, 50, 90]]) { ctx.moveTo(cx + r, cy); ctx.arc(cx, cy, r, 0, TAU); }
      ctx.lineWidth = 22; ctx.strokeStyle = '#120a14'; ctx.stroke(); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.restore();
    }
  }
  function octopus(x, y, bodyK, legK, t) {
    ctx.save(); ctx.translate(x, y);
    const legs = [];
    for (let i = 0; i < 8; i++) {
      const L = 560 * legK(i); if (L < 5) continue; const pts = [];
      let px = (i - 3.5) * 46, py = 170, a = (i - 3.5) / 3.5 * 1.15;
      for (let s = 0; s <= 30; s++) {
        const u = s / 30; pts.push([px, py, 62 * (1 - u) + 14]);
        const ang = a + 0.9 * Math.sin(t * 4.5 + i * 1.3 - u * 4) * u + (i < 4 ? -1 : 1) * 1.3 * u * u;
        px += Math.sin(ang) * L / 30; py += Math.cos(ang) * L / 30;
      }
      legs.push(pts);
    }
    for (const pass of [0, 1]) for (const pts of legs) for (const [px, py, w] of pts) { ctx.fillStyle = pass ? '#ff5a4a' : '#120a14'; ctx.beginPath(); ctx.arc(px, py, w / 2 + (pass ? 0 : 10), 0, TAU); ctx.fill(); }
    for (const pts of legs) for (let s = 4; s < pts.length; s += 4) { const [px, py, w] = pts[s]; ctx.fillStyle = '#ffc2b0'; ctx.beginPath(); ctx.arc(px + 4, py - 2, w * 0.18, 0, TAU); ctx.fill(); }
    ctx.scale(bodyK, bodyK);
    ctx.beginPath(); ctx.ellipse(0, -60, 250, 280, 0, 0, TAU);
    const g = ctx.createRadialGradient(-80, -160, 20, 0, -60, 300); g.addColorStop(0, '#ff9a86'); g.addColorStop(1, '#e8322a');
    fillStroke(g, 16);
    shine(-110, -200, 60, 30, 0.5);
    for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(sx * 90, 60, 58, 66, 0, 0, TAU); fillStroke('#fff', 10);
      ctx.fillStyle = '#120a14'; ctx.beginPath(); ctx.arc(sx * 90 + 8, 70, 30, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx * 90 + 16, 58, 9, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  function grid9(x, y, cellK) {
    const s = 296, gap = 26;
    for (let i = 0; i < 9; i++) {
      const k = cellK(i); if (k <= 0) continue; const r = Math.floor(i / 3), c = i % 3;
      const cx = x + (c - 1) * (s + gap), cy = y + (r - 1) * (s + gap), h = (i * 40 + 10) % 360;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(k, Math.min(1.15, 0.4 + 0.6 * k));
      rrect(-s / 2, -s / 2, s, s, 40);
      const g = ctx.createLinearGradient(0, -s / 2, 0, s / 2); g.addColorStop(0, hsl(h, 100, 68)); g.addColorStop(1, hsl(h, 95, 45));
      fillStroke(g, 14); shine(-s * 0.22, -s * 0.28, s * 0.16, s * 0.07, 0.6, -0.3);
      ctx.restore();
    }
  }
  const PIN_PROF = [[0, 0.1], [0.1, 0.15], [0.3, 0.195], [0.5, 0.13], [0.64, 0.072], [0.76, 0.085], [0.88, 0.09], [0.97, 0.055], [1, 0]];
  function pin(x, y, h) {
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.moveTo(-PIN_PROF[0][1] * h, 0);
    for (const [u, w] of PIN_PROF) ctx.lineTo(-w * h, -u * h);
    for (let i = PIN_PROF.length - 1; i >= 0; i--) ctx.lineTo(PIN_PROF[i][1] * h, -PIN_PROF[i][0] * h);
    ctx.closePath();
    const g = ctx.createLinearGradient(-0.2 * h, 0, 0.2 * h, 0); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e9e6f0'); g.addColorStop(1, '#a9a3b8');
    fillStroke(g, 10);
    ctx.save(); ctx.clip(); ctx.fillStyle = '#e8202a'; ctx.fillRect(-h, -0.66 * h, 2 * h, 0.035 * h); ctx.fillRect(-h, -0.72 * h, 2 * h, 0.035 * h); ctx.restore();
    shine(-0.08 * h, -0.36 * h, 0.03 * h, 0.09 * h, 0.7, 0);
    ctx.restore();
  }

  // 1〜10 を描く。tau は出てからの秒数
  function drawSmall(n, tau, t) {
    const k = (d, dur) => clamp((tau - d) / dur);
    switch (n) {
      case 1: { const kk = k(0, 0.4), sq = 0.12 * Math.exp(-Math.max(0, tau - 0.24) * 14) * (tau > 0.24 ? 1 : 0); apple(CX, 1130 + dropOff(kk, 1300), 330, sq); break; }
      case 2: [290, 790].forEach((x, i) => { const kk = k(i * 0.08, 0.28); egg(x + 1100 * (1 - outBack(kk, 2.2)), 1100 + (i ? 60 : -60), 230, i * 2 + 1, 0.12 * Math.sin(tau * 38) * Math.exp(-tau * 7)); }); break;
      case 3: [215, 540, 865].forEach((x, i) => { const kk = k(i * 0.07, 0.28); signal(x, 760 + 1300 * (1 - outBack(kk, 2)) + (i - 1) * 0, i); }); break;
      case 4: { const kk = k(0, 0.38); clover(CX, 900, 300, -(1 - outBack(kk)) * 3 * Math.PI, i => outBack(k(0.05 + i * 0.05, 0.18), 2.5)); break; }
      case 5: { const kk = k(0, 0.12), sh = 24 * Math.sin(tau * 85) * Math.exp(-tau * 10) * (tau > 0.12 ? 1 : 0);
        hand(CX + sh, 1240, lerp(2.4, 1.15, inQuad(kk)), i => outBack(k(0.1 + i * 0.035, 0.13), 2.5)); break; }
      case 6: { const kk = outCubic(k(0, 0.38)), x = lerp(-520, CX, kk); nut(x, 1060, 440, (x - CX) / 440, i => { const e = tau - 0.3 - i * 0.04; return e < 0 ? 0 : Math.exp(-e * 6) * sstep(0, 0.05, e); }); break; }
      case 7: rainbow(CX, 1560, i => sstep(i * 0.035, i * 0.035 + 0.25, tau), outBack(k(0, 0.2), 2.5)); break;
      case 8: octopus(CX, 820, outBack(k(0, 0.16), 2.5), i => outBack(k(0.08 + i * 0.035, 0.18), 1.5), t); break;
      case 9: grid9(CX, 1080, i => outBack(k(i * 0.03, 0.16), 2.5)); break;
      case 10: {
        const rows = [[4, 930, 0.8], [3, 1160, 0.87], [2, 1390, 0.94], [1, 1620, 1]];
        let j = 0; const order = [6, 9, 3, 0, 7, 4, 1, 8, 5, 2];
        for (const [m, y, s] of rows) for (let c = 0; c < m; c++) {
          const x = CX + (c - (m - 1) / 2) * 235, kk = k(order[j++] * 0.028, 0.2);
          pin(x, y + dropOff(kk, 1500), 350 * s);
        }
        break;
      }
    }
  }

  // ---------- 11〜50 の並び ----------
  function alongPath(pts, n) { // 閉じた線の上に等間隔で n 個
    const L = [0]; for (let i = 1; i <= pts.length; i++) { const a = pts[i - 1], b = pts[i % pts.length]; L.push(L[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const tot = L[L.length - 1], out = []; let j = 0;
    for (let i = 0; i < n; i++) { const d = tot * i / n; while (L[j + 1] < d) j++; const a = pts[j], b = pts[(j + 1) % pts.length], u = (d - L[j]) / (L[j + 1] - L[j]); out.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); }
    return { pos: out, r: Math.min(78, tot / n * 0.4) };
  }
  function layout(n) {
    const sq = Math.round(Math.sqrt(n)), tri = Math.round((Math.sqrt(8 * n + 1) - 1) / 2);
    if (n === 11) { const p = [[0, 470]]; for (const [m, y, sp] of [[4, 220, 250], [4, -60, 250], [2, -360, 330]]) for (let i = 0; i < m; i++) p.push([(i - (m - 1) / 2) * sp, y]); return { pos: p, r: 80 }; }
    if (n === 12) return { pos: Array.from({ length: 12 }, (_, i) => [Math.sin(i * TAU / 12) * 430, -Math.cos(i * TAU / 12) * 430]), r: 82 };
    if (sq * sq === n) { const s = Math.min(960 / sq, 1080 / sq), p = []; for (let r = 0; r < sq; r++) for (let c = 0; c < sq; c++) p.push([(c - (sq - 1) / 2) * s, (r - (sq - 1) / 2) * s]); return { pos: p, r: s * 0.42 }; }
    if (tri * (tri + 1) / 2 === n) { const s = Math.min(980 / tri, 1100 / (tri * 0.87)), p = []; for (let r = 0; r < tri; r++) for (let c = 0; c <= r; c++) p.push([(c - r / 2) * s, (r - (tri - 1) / 2) * s * 0.87]); return { pos: p, r: s * 0.44 }; }
    const kind = n % 4;
    if (kind === 0) { // ハート
      const pts = []; for (let i = 0; i < 400; i++) { const a = i / 400 * TAU; pts.push([16 * Math.sin(a) ** 3 * 29, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 32 - 100]); }
      return alongPath(pts, n);
    }
    if (kind === 1) { // ひまわり
      const R = 500, p = []; for (let i = 0; i < n; i++) { const rr = R * Math.sqrt((i + 0.6) / n), a = i * 2.39996; p.push([Math.cos(a) * rr * 0.95, Math.sin(a) * rr * 1.1]); }
      return { pos: p, r: Math.min(80, R * Math.sqrt(1 / n) * 0.66) };
    }
    if (kind === 2) { // 星の輪郭
      const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 250 : 560; pts.push([Math.cos(a) * rr, Math.sin(a) * rr + 40]); }
      return alongPath(pts, n);
    }
    // 長方形のます目（いちばん正方形に近い割り方）か、同心円
    let a = Math.floor(Math.sqrt(n)); while (n % a) a--;
    const b = n / a;
    if (a >= 3) { const cols = a, rows = b, s = Math.min(960 / cols, 1120 / rows), p = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) p.push([(c - (cols - 1) / 2) * s, (r - (rows - 1) / 2) * s]); return { pos: p, r: s * 0.42 }; }
    const K = Math.max(2, Math.round(Math.sqrt(n / 3))), sum = K * (K + 1) / 2, p = [];
    let left = n;
    for (let k = K; k >= 1; k--) { const c = k === 1 ? left : Math.round(n * k / sum); left -= c; const R = 520 * k / K; for (let i = 0; i < c; i++) { const ang = i / c * TAU + k * 0.4; p.push([Math.cos(ang) * R * 0.92, Math.sin(ang) * R * 1.05]); } }
    return { pos: p, r: Math.min(80, 520 / K * 0.4) };
  }
  const LAY = {}; for (let n = 11; n <= 50; n++) LAY[n] = layout(n);
  const ENTER = ['落ちる', 'はじける', '回る', '並ぶ'];
  const enterKind = n => (n - 11) % 4;

  function drawShapes(n, tau, D) {
    const { pos, r } = LAY[n], kind = n % 3, ek = enterKind(n), E = Math.max(0.14, D * 0.8), span = E * 0.5, one = E - span;
    const order = pos.map((p, i) => i);
    if (ek === 0) order.sort((a, b) => pos[a][0] - pos[b][0]);
    const rank = new Array(n); order.forEach((i, j) => { rank[i] = j; });
    for (let i = 0; i < n; i++) {
      const hue = (n * 47 + i * 360 / n) % 360, k = clamp((tau - rank[i] / n * span) / one);
      let [x, y] = pos[i]; let s = 1, rot = (kind === 2 ? 0 : 0.2) + 0.25 * Math.sin(tau * 3 + i);
      if (ek === 0) { y += dropOff(k, 1200); }
      else if (ek === 1) { const e = outBack(k, 2.6); x *= e; y *= e; s = clamp(k * 3); }
      else if (ek === 2) { const e = outCubic(k), a = (1 - e) * 2.2, c = Math.cos(a), sn = Math.sin(a); [x, y] = [(x * c - y * sn) * (0.3 + 0.7 * e), (x * sn + y * c) * (0.3 + 0.7 * e)]; rot += (1 - e) * 6; s = clamp(k * 2.5); }
      else { x -= 1400 * (1 - outBack(k, 1.4)); }
      token(kind, CX + x, CY + y, r, hue, rot, s);
    }
  }

  // ---------- 51〜100 の格子 ----------
  const GS = 94, GX0 = CX - 4.5 * GS, GY0 = CY - 4.5 * GS, GR = 38;
  const gpos = i => [GX0 + (i % 10) * GS, GY0 + Math.floor(i / 10) * GS];
  const ghue = i => (Math.floor(i / 10) * 36 + (i % 10) * 6 + 300) % 360;
  const NUM_POS = [CX, 250];
  function drawGrid(t, n) {
    if (n === 99 && t >= T100 - LAST_DROP) n = 100;
    const t51 = stepAt(51), zoom = 1 + 0.04 * sstep(stepAt(99), T100, t);
    ctx.save(); ctx.translate(CX, CY); ctx.scale(zoom, zoom); ctx.translate(-CX, -CY);
    for (let i = 0; i < 100; i++) { // 空きマス
      if (i < n) continue; const [x, y] = gpos(i);
      ctx.beginPath(); ctx.arc(x, y, GR, 0, TAU); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.stroke();
    }
    // 99 のとき：最後の1マスが光って待つ
    if (n === 99) {
      const e = t - stepAt(99), [x, y] = gpos(99), p = 0.5 + 0.5 * Math.sin(e * TAU * 3);
      ctx.save(); ctx.translate(x, y); ctx.rotate(e * 2);
      ctx.setLineDash([14, 10]); ctx.lineWidth = 9; ctx.strokeStyle = `rgba(255,230,60,${0.6 + 0.4 * p})`;
      ctx.beginPath(); ctx.arc(0, 0, GR + 4 + 6 * p, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    }
    for (let i = 0; i < Math.min(n, 100); i++) {
      let [x, y] = gpos(i), s = 1 + 0.08 * Math.sin(t * 9 - (i % 10 + Math.floor(i / 10)) * 0.7);
      if (i < 51) { const e = t - t51 - i / 51 * 0.09; s *= outBack(clamp(e / 0.08), 2.5); }
      else {
        const e = t - (i === 99 ? T100 - LAST_DROP : stepAt(i + 1)), fly = i === 99 ? LAST_DROP : 0.07;
        if (e < fly) { const k = clamp(e / fly); x = lerp(NUM_POS[0], x, k); y = lerp(NUM_POS[1], y, k * k); s *= 0.7 + 0.3 * k;
          ctx.strokeStyle = hsl(ghue(i), 100, 75, 0.6); ctx.lineWidth = 30; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lerp(NUM_POS[0], gpos(i)[0], k * 0.6), lerp(NUM_POS[1], gpos(i)[1], (k * 0.6) ** 2)); ctx.lineTo(x, y); ctx.stroke(); }
        else { const g = e - fly; s *= 1 + 0.5 * Math.exp(-g * 14);
          if (g < 0.35) { ctx.beginPath(); ctx.arc(x, y, GR + 140 * g, 0, TAU); ctx.lineWidth = 12 * (1 - g / 0.35); ctx.strokeStyle = hsl(ghue(i), 100, 80); ctx.stroke(); } }
      }
      token(0, x, y, GR, ghue(i), 0, s);
    }
    // 行がそろったとき：その行が光る
    for (const m of [60, 70, 80, 90]) {
      const e = t - stepAt(m); if (e < 0 || e > 0.4 || n >= 100) continue; const row = m / 10 - 1, y = GY0 + row * GS;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,255,255,${0.5 * (1 - e / 0.4)})`; ctx.fillRect(GX0 - GS / 2, y - GS / 2, GS * 10, GS);
      const sx = GX0 - 200 + 1300 * sstep(0, 0.25, e), gr = ctx.createLinearGradient(sx - 150, 0, sx + 150, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.9 * (1 - e / 0.4)})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(sx - 150, y - GS * 0.8, 300, GS * 1.6); ctx.restore();
    }
    ctx.restore();
  }

  // ---------- 100：はじけて「101」に積もる ----------
  const MC = 50, MR = 21, MCELL = 16, MX0 = CX - MC * MCELL / 2, MY0 = 1655 - MR * MCELL;
  const mask = textMask(['101'], MC, MR, { pad: 0.02 });
  const targets = []; mask.forEach((v, i) => { if (v) targets.push([MX0 + (i % MC + 0.5) * MCELL, MY0 + (Math.floor(i / MC) + 0.5) * MCELL]); });
  const R0 = rng(100);
  const parts = targets.map((tg, j) => {
    const d = j % 100, [x0, y0] = gpos(d), land = R0();
    return { tg, x0: x0 + (R0() - 0.5) * 40, y0: y0 + (R0() - 0.5) * 40, hue: ghue(d), bx: (x0 - CX) * (1.2 + 1.5 * R0()), key: tg[1] + R0() * 60, spin: (R0() - 0.5) * 20, land };
  });
  [...parts].sort((a, b) => b.key - a.key).forEach((p, r) => { p.tl = LAND0 + r / parts.length * (LAND1 - LAND0); });
  const G = 1200;
  function drawBurst(t) {
    const e = t - T100; if (e < 0) return;
    for (const p of parts) {
      const Ti = p.tl - T100, u = clamp(e / Ti);
      let x, y, rot = 0;
      if (u < 1) { const vy = (p.tg[1] - p.y0 - 0.5 * G * Ti * Ti) / Ti, tau = u * Ti; x = lerp(p.x0, p.tg[0], u) + p.bx * Math.sin(Math.PI * u); y = p.y0 + vy * tau + 0.5 * G * tau * tau; rot = p.spin * tau; }
      else { [x, y] = p.tg; }
      const sq = u >= 1 ? 1 + 0.6 * Math.exp(-(e - Ti) * 18) : lerp(2.4, 1, sstep(0, 0.8, u)), sz = MCELL * 1.05 * sq;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = hsl(p.hue, 100, 62); ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = hsl(p.hue, 100, 82); ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.3); ctx.restore();
    }
    // 光の輪
    if (e < 0.6) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.beginPath(); ctx.arc(CX, CY, 200 + 1400 * outCubic(e / 0.6), 0, TAU); ctx.lineWidth = 80 * (1 - e / 0.6); ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.stroke(); ctx.restore(); }
  }
  // 100 のあと降り続ける紙吹雪
  const R1 = rng(7), CONF = Array.from({ length: 150 }, () => ({ x: R1() * W, ph: R1(), v: 500 + 500 * R1(), hue: R1() * 360, sp: (R1() - 0.5) * 12, w: 14 + 16 * R1(), vx: (R1() - 0.5) * 900 }));
  function drawConfetti(t) {
    const e = t - T100; if (e < 0) return;
    for (const c of CONF) {
      // はじめは格子の中心から飛び出し、あとは上から降り続ける
      let x, y;
      const burst = e < 1.2;
      if (burst) { const vy0 = -1500 - 900 * c.ph; x = CX + c.vx * e * 1.4; y = CY + vy0 * e + 0.5 * 2200 * e * e; }
      else { const yy = ((e - 1.2) * c.v + c.ph * 2100) % 2100 - 100; x = c.x + 40 * Math.sin(e * 2 + c.ph * 9); y = yy; }
      ctx.save(); ctx.translate(x, y); ctx.rotate(c.sp * e); ctx.scale(1, Math.cos(e * 5 + c.ph * 9)); ctx.fillStyle = hsl(c.hue, 100, 62); ctx.fillRect(-c.w / 2, -c.w * 0.3, c.w, c.w * 0.6); ctx.restore();
    }
  }

  // ---------- 背景と数字 ----------
  function hueAt(t) {
    const n = numAt(t), h = hueOf(n);
    if (n % 10 === 0 && n > 0) { const k = sstep(0, 0.25, t - stepAt(n)), h0 = hueOf(n - 1); return h0 + ((h - h0 + 540) % 360 - 180) * k; }
    return h;
  }
  function drawBG(t, n) {
    const h = hueAt(t);
    ctx.fillStyle = hsl(h, 70, 11); ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(CX, CY, 50, CX, CY, 1100); g.addColorStop(0, hsl(h, 80, 26)); g.addColorStop(1, hsl(h, 70, 11, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(CX, CY); ctx.rotate(t * (0.25 + n / 120));
    ctx.fillStyle = hsl((h + 30) % 360, 90, 60, 0.07);
    for (let i = 0; i < 16; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 2400, i * TAU / 16, i * TAU / 16 + TAU / 32); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    if (n > 0) { const e = t - stepAt(Math.min(n, 100)); ctx.fillStyle = `rgba(255,255,255,${0.08 * Math.exp(-e * 10)})`; ctx.fillRect(0, 0, W, H); }
  }
  function drawNumber(t, n) {
    if (n === 0) return;
    const e = t - stepAt(n);
    let size = 200, y = lerp(560, NUM_POS[1], sstep(TITLE.to - 0.2, TITLE.to + 0.1, t)), sc = 1 + 0.35 * Math.exp(-e * 14);
    if (n === 100) { const k = clamp(e / 0.4); size = lerp(200, 510, outBack(k, 1.6)); y = lerp(NUM_POS[1], 840, outCubic(k)); sc = 1 + 0.08 * Math.exp(-e * 3) * Math.sin(e * 20); }
    ctx.save(); ctx.translate(CX, y); ctx.scale(sc, sc);
    ctx.font = `bold ${size}px "Noto Sans CJK JP"`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.13; ctx.strokeStyle = '#000'; ctx.strokeText(String(n), 0, size * 0.04);
    if (n === 100) { const gr = ctx.createLinearGradient(-size, 0, size, 0); for (let i = 0; i <= 6; i++) gr.addColorStop(i / 6, hsl((i * 60 + e * 200) % 360, 100, 62)); ctx.fillStyle = gr; }
    else ctx.fillStyle = hsl((hueAt(t) + 180) % 360, 100, 64);
    ctx.fillText(String(n), 0, size * 0.04);
    ctx.restore();
  }

  // ---------- 1つの段を描く（押し出しつき） ----------
  function drawStep(n, t) {
    const tau = t - stepAt(n);
    if (n <= 10) drawSmall(n, tau, t); else if (n <= 50) drawShapes(n, tau, dtOf(n));
  }
  // 新しい段 n が来たとき、前の段をどちらへ押し出すか
  const pushOf = n => n <= 10 ? ({ 2: 'L', 3: 'U', 4: 'X', 5: 'D', 6: 'R', 7: 'U', 8: 'L', 9: 'S', 10: 'D' })[n] : n <= 50 ? ['D', 'X', 'S', 'R'][enterKind(n)] : 'D';
  function drawOld(p, n, t) {
    const dur = Math.min(0.28, 0.75 * dtOf(p)), e = (t - stepAt(n)) / dur; if (e >= 1) return;
    const k = inQuad(e), mode = pushOf(n);
    ctx.save();
    if (mode === 'L') ctx.translate(-1300 * k, 0); else if (mode === 'R') ctx.translate(1300 * k, 0);
    else if (mode === 'U') ctx.translate(0, -1500 * k); else if (mode === 'D') ctx.translate(0, 1500 * k);
    else if (mode === 'X') { ctx.translate(CX, CY); ctx.scale(1 + 1.6 * k, 1 + 1.6 * k); ctx.translate(-CX, -CY); ctx.globalAlpha = 1 - k; }
    else { ctx.translate(CX, CY); ctx.rotate(k * 2.5); ctx.scale(1 - k, 1 - k); ctx.translate(-CX, -CY); }
    drawStep(p, t);
    ctx.restore();
  }

  function frame(t) {
    const n = numAt(t);
    drawBG(t, n);
    if (n >= 1 && n <= 50) { if (n >= 2) drawOld(n - 1, n, t); drawStep(n, t); }
    if (n >= 51 && n <= 99) { if (n === 51) drawOld(50, 51, t); drawGrid(t, n); }
    if (n === 100) { drawConfetti(t); drawBurst(t); }
    drawNumber(t, n);
    ui.title(t, '100本目なので<br><b>100個</b>やる', TITLE);
    if (n === 100) ui.flash(t, T100, { pre: 0.02, post: 0.3 });
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
