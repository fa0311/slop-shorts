// 082 1秒間に世界で起きていること
// 時刻と寸法は timeline.js、玉の落ちる先は sim.js（音の audio.mjs も同じ simulate() を呼ぶ）。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, lerp, sstep, bump } from '../../lib/util.js';
import * as T from './timeline.js';
import { simulate, slotX, slotY, spillPos, pw } from './sim.js';

export const meta = { title: '1秒間に世界で起きていること', duration: T.DUR, fps: T.FPS };

const FONT = '"Noto Sans CJK JP"';
const FB = 1925;                                   // 床の玉の格子の一番下の段
const hash = (a, b) => { let h = Math.imul(a * 73856093 ^ b * 19349663, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const easeOutBack = k => { const c = 1.9; return k <= 0 ? 0 : k >= 1 ? 1 : 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };

function sprite(color) {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S * 0.36, S * 0.32, S * 0.04, S * 0.5, S * 0.5, S * 0.5);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.22, color); gr.addColorStop(0.8, color); gr.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = gr; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, TAU); g.fill();
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, S * 0.7, S, S);
  return c;
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate();
  const SPR = T.TUBES.map(tb => sprite(tb.color));
  const WHITE = SPR[4], BACKW = sprite('#c3cae6');
  const CAM_STATES = T.CAM_KEYS.map(([t, n]) => [t, T.CAMS[n]]);

  function cam(t) {
    const K = CAM_STATES;
    let a = K[0][1], b = K[0][1], e = 0;
    if (t >= K[K.length - 1][0]) a = b = K[K.length - 1][1];
    else for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { a = K[i][1]; b = K[i + 1][1]; e = sstep(K[i][0], K[i + 1][0], t); break; }
    const z = Math.exp(lerp(Math.log(a.z), Math.log(b.z), e)) * (1 + 0.012 * Math.sin(t * 1.1));
    return { z, cx: lerp(a.c[0], b.c[0], e), cy: lerp(a.c[1], b.c[1], e) };
  }

  const beatOf = t => clamp(Math.floor(t - T.BEAT(1)) + 1, 1, T.LAST_BEAT);
  const floorLevel = t => pw(T.FLOOR_KEYS, t);
  const waveLevel = t => lerp(FB + 30, T.WAVE.top, 1 - (1 - clamp((t - T.WAVE.from) / (T.WAVE.to - T.WAVE.from))) ** 2);

  // 床（六方の格子）。level より下の段を全部、いちばん上の段はまばらに
  function drawGrid(spr, level, v) {
    const n = (FB - level) / T.ROW_H; if (n < 0) return;
    const rFull = Math.floor(n), frac = n - rFull;
    const c0 = Math.floor(v.l / T.D) - 1, c1 = Math.ceil(v.r / T.D) + 1, s = T.D * 1.05;
    // 玉のすき間から後ろが透けないように、下地を塗る
    const yb = FB - rFull * T.ROW_H + T.D * 0.2;
    if (yb < v.b) { ctx.fillStyle = '#6d7596'; ctx.fillRect(v.l - 20, yb, v.r - v.l + 40, v.b - yb + 20); }
    for (let r = 0; r <= rFull + 1; r++) {
      const y = FB - r * T.ROW_H; if (y < v.t - T.D || y > v.b + T.D) continue;
      const off = r % 2 ? T.D / 2 : 0;
      for (let c = c0; c <= c1; c++) {
        if (r > rFull && hash(r, c) > frac) continue;
        ctx.drawImage(spr, c * T.D + off - s / 2, y - s / 2, s, s);
      }
    }
  }

  function drawTube(t, k, v) {
    const tb = T.TUBES[k], tube = sim.tubes[k];
    const a = tb.from === 1 ? 1 : easeOutBack(clamp((t - T.BEAT(tb.from) + 0.05) / T.APPEAR));
    if (a <= 0) return;
    const x = T.tubeX(k), cx = x + T.IN_W / 2, by = T.LABEL.y + T.LABEL.h;
    ctx.save();
    ctx.translate(cx, by); ctx.scale(a, a); ctx.translate(-cx, -by);
    const pulse = bump(t, T.BEAT(beatOf(t)), 0.08);
    // 管の中（暗い）
    ctx.fillStyle = '#0b1236'; ctx.fillRect(x, T.TOP, T.IN_W, T.BOT - T.TOP);
    const g = ctx.createLinearGradient(x, 0, x + T.IN_W, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.15, 'rgba(255,255,255,0.0)'); g.addColorStop(0.85, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = g; ctx.fillRect(x, T.TOP, T.IN_W, T.BOT - T.TOP);
    // たまった玉（全部そろった段）
    let full = 0; while (full < tube.rowDone.length && tube.rowDone[full] <= t) full++;
    const spr = SPR[k], s = T.D * 1.05, n = Math.min(tube.total, T.CAP);
    for (let i = 0; i < full * T.PER_ROW; i++) {
      const y = slotY(i); if (y < v.t - T.D || y > v.b + T.D) continue;
      ctx.drawImage(spr, slotX(k, i) - s / 2, y - s / 2, s, s);
    }
    // 落ちている玉・まだそろっていない段
    const ds = tb.n <= 4 ? T.D * 1.1 : s;
    for (let i = full * T.PER_ROW; i < n && tube.spawn[i] <= t; i++) {
      const sx = slotX(k, tube.slot[i]), sy = slotY(i);
      if (t >= tube.land[i]) {
        const e = t - tube.land[i], sq = 1 + 0.25 * Math.exp(-e * 18) * (e < 0.3 ? 1 : 0);
        ctx.drawImage(spr, sx - ds * sq / 2, sy + ds / 2 - ds / sq, ds * sq, ds / sq);
      } else {
        const tau = t - tube.spawn[i], k2 = tau / (tube.land[i] - tube.spawn[i]);
        const y = T.SPAWN_Y + 0.5 * T.G * tau * tau, xx = lerp(tube.x0[i], sx, k2);
        ctx.drawImage(spr, xx - ds / 2, y - ds / 2, ds, ds);
      }
    }
    // ガラスの縁
    ctx.strokeStyle = tb.color; ctx.globalAlpha = 0.75 + 0.25 * pulse; ctx.lineWidth = 6 + 4 * pulse;
    ctx.beginPath(); ctx.moveTo(x - 3, T.TOP - 14); ctx.lineTo(x - 3, T.BOT + 3); ctx.lineTo(x + T.IN_W + 3, T.BOT + 3); ctx.lineTo(x + T.IN_W + 3, T.TOP - 14); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = tb.color; ctx.fillRect(x - 10, T.TOP - 20, 14, 8); ctx.fillRect(x + T.IN_W - 4, T.TOP - 20, 14, 8);
    // 名札
    const lx = T.LEFT + k * T.CELL + 5, lw = T.CELL - 10, ly = T.LABEL.y;
    ctx.fillStyle = 'rgba(6,10,34,0.94)'; ctx.strokeStyle = tb.color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.roundRect(lx, ly, lw, T.LABEL.h, 16); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const fit = (txt, px, maxW) => { ctx.font = `bold ${px}px ${FONT}`; const w = ctx.measureText(txt).width; if (w > maxW) ctx.font = `bold ${Math.floor(px * maxW / w)}px ${FONT}`; };
    ctx.fillStyle = '#ffffff';
    fit(tb.name[0], 38, lw - 16); ctx.fillText(tb.name[0], cx, ly + 46);
    fit(tb.name[1], 38, lw - 16); ctx.fillText(tb.name[1], cx, ly + 90);
    ctx.fillStyle = '#c9d2ff'; fit('1秒に', 28, lw); ctx.fillText('1秒に', cx, ly + 128);
    ctx.fillStyle = tb.color; fit(tb.num, 44, lw - 14); ctx.fillText(tb.num, cx, ly + 174);
    if (tb.unit) {
      ctx.fillStyle = '#c9d2ff'; fit(`●1個＝${tb.unit}`, 24, lw - 14); ctx.fillText(`●1個＝${tb.unit}`, cx, ly + 206);
    }
    ctx.restore();
  }

  function drawSpill(t, k, lvl, v) {
    const tube = sim.tubes[k], s = T.D * 1.05;
    for (const sp of tube.spill) {
      if (tube.spawn[sp.i] > t) break;
      const p = spillPos(tube, k, sp.i, t);
      if (p.y > lvl || p.y > v.b + T.D) continue;
      ctx.drawImage(SPR[k], p.x - s / 2, p.y - s / 2, s, s);
    }
  }

  // 最後に前を埋める白い玉の雨
  const RAIN = (() => { let q = 0; const R = () => hash(9001, q++), a = []; for (let i = 0; i < 1400; i++) a.push({ s: lerp(T.WAVE.from - 0.5, T.WAVE.to, R()), x: lerp(-30, W + 30, R()) }); return a; })();

  // 桃色の4個：いちばん上の段の上に乗る
  const topRow = Math.floor((FB - T.WAVE.top) / T.ROW_H) + 1, pinkY = FB - topRow * T.ROW_H;
  const pinkOff = topRow % 2 ? T.D / 2 : 0, pc = Math.round((540 - pinkOff) / T.D);
  const PINKS = T.PINK.drop.map((d, j) => ({ d, x: (pc - 2 + j) * T.D + pinkOff + T.D / 2 }));
  const pinkSpr = SPR[0];

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d1748'); bg.addColorStop(1, '#050926');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const c = cam(t), z = c.z;
    const v = { l: c.cx - T.SC.x / z, r: c.cx + (W - T.SC.x) / z, t: c.cy - T.SC.y / z, b: c.cy + (H - T.SC.y) / z };
    ctx.setTransform(z, 0, 0, z, T.SC.x - c.cx * z, T.SC.y - c.cy * z);

    const lvl = floorLevel(t), wl = waveLevel(t);
    if (wl > v.t) {
      if (wl > T.TOP - 30) for (let k = 0; k < T.TUBES.length; k++) drawTube(t, k, v);
      // あふれた白い玉：管の中だけ残して、足元と名札を埋める
      if (lvl < FB + 20) {
        ctx.save(); ctx.beginPath(); ctx.rect(v.l - 50, v.t - 50, v.r - v.l + 100, v.b - v.t + 100);
        for (let k = 0; k < T.TUBES.length; k++) ctx.rect(T.tubeX(k), T.TOP, T.IN_W, T.BOT - T.TOP);
        ctx.clip('evenodd');
        drawGrid(BACKW, lvl, { ...v, b: Math.min(v.b, wl) });
        ctx.restore();
      }
      for (let k = 0; k < T.TUBES.length; k++) if (sim.tubes[k].spill.length) drawSpill(t, k, Math.min(lvl, wl), v);
    }
    // 前を埋める白い玉
    if (t >= T.WAVE.from - 0.5) {
      const s = T.D * 1.05;
      for (const r of RAIN) {
        const tau = t - r.s; if (tau < 0) continue;
        const y = -20 + 0.5 * T.G * tau * tau; if (y > wl) continue;
        ctx.drawImage(WHITE, r.x - s / 2, y - s / 2, s, s);
      }
      drawGrid(WHITE, wl, v);
    }
    // 桃色の4個
    for (const p of PINKS) {
      const tau = t - p.d; if (tau < 0) continue;
      const tl = Math.sqrt(2 * (pinkY - T.PINK.fromY) / T.G);
      let y = pinkY, sq = 1;
      if (tau < tl) y = T.PINK.fromY + 0.5 * T.G * tau * tau;
      else { const e = tau - tl; sq = 1 + 0.35 * Math.exp(-e * 14) * Math.cos(e * 30); }
      const d = T.D * 1.12;
      ctx.save(); ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 14 * z;
      ctx.drawImage(pinkSpr, p.x - d * sq / 2, y + d / 2 - d / sq, d * sq, d / sq);
      ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, '<b>1秒間</b>に世界で<br>起きていること', T.TITLE);
    ui.header(t, '1秒間に世界で起きていること', { from: T.TITLE.to });
    if (t >= T.COUNTER_FROM) { const k = beatOf(t); ui.counter(t, { num: String(k), unit: '秒', popAt: T.BEAT(k) }); }
    ui.fade(t, T.END_FADE, 0.15);
  }
  return { frame };
}
