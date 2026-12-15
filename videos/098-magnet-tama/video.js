// 098 磁石の玉 1000個
// 台本は script.md。時刻は timeline.js、玉の物理は sim.js（音の audio.mjs も同じ simulate() を呼ぶ）。
// 物理は開始時に全部計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, sstep, lerp } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, REC, R } from './sim.js';

export const meta = { title: '磁石の玉 1000個', duration: TL.DUR, fps: TL.FPS };

const NEUTRAL = '#a9b8d8';
const hexRGB = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hsl = (h, s, l) => `hsl(${h},${s}%,${l}%)`;

// 銀の玉の絵。色のついた光が下半分と縁に映る
function makeSprite(col, lit = false) {
  const S = 2 * R + 8, c = document.createElement('canvas'); c.width = c.height = S * 2;
  const g = c.getContext('2d'); g.scale(2, 2); const o = S / 2;
  if (lit) { const gl = g.createRadialGradient(o, o, R * 0.6, o, o, S / 2); gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.7; g.fillStyle = gl; g.fillRect(0, 0, S, S); g.globalAlpha = 1; }
  const base = g.createRadialGradient(o - R * 0.35, o - R * 0.4, R * 0.05, o, o, R);
  base.addColorStop(0, '#ffffff'); base.addColorStop(0.22, '#eef1f7'); base.addColorStop(0.65, '#8d95a6'); base.addColorStop(1, '#30364a');
  g.fillStyle = base; g.beginPath(); g.arc(o, o, R, 0, TAU); g.fill();
  g.save(); g.beginPath(); g.arc(o, o, R, 0, TAU); g.clip();
  const ref = g.createRadialGradient(o + R * 0.15, o + R * 0.75, 0, o + R * 0.15, o + R * 0.75, R * 1.05);
  ref.addColorStop(0, col); ref.addColorStop(0.6, col); ref.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalAlpha = lit ? 1 : 0.85; g.fillStyle = ref; g.fillRect(0, 0, S, S); g.restore(); g.globalAlpha = 1;
  g.strokeStyle = col; g.lineWidth = 1.6; g.globalAlpha = 0.9; g.beginPath(); g.arc(o, o, R - 0.8, 0.15 * Math.PI, 0.95 * Math.PI); g.stroke(); g.globalAlpha = 1;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(o - R * 0.38, o - R * 0.42, R * 0.22, 0, TAU); g.fill();
  return { c, S };
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate();
  const N = TL.N, frameAt = t => sim.frames[clamp(Math.round(t * REC), 0, sim.frames.length - 1)];
  const spr = TL.COLORS.map(c => makeSprite(c || NEUTRAL));
  const neutral = makeSprite(NEUTRAL), spiLit = makeSprite('#d27bff', true);
  const HUES = 36, rainbow = Array.from({ length: HUES }, (_, i) => makeSprite(hsl(i * 360 / HUES, 100, 58), true));
  const ringOf = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (sim.finMap[i] >= 0) ringOf[i] = sim.finRing[sim.finMap[i]];
  const RINGS = Math.max(...sim.finRing) + 1;
  const litAt = r => TL.RAINBOW.from + (RINGS - 1 - r) * TL.RAINBOW.step;

  const phase = t => { let k = -1; for (let j = 0; j < TL.S.length; j++) if (t >= TL.S[j]) k = j; return k; };
  const blit = (s, x, y, sc = 1) => { const d = s.S * sc; ctx.drawImage(s.c, x - d / 2, y - d / 2, d, d); };
  const rgba = (h, a) => { const [r, g, b] = hexRGB(h); return `rgba(${r},${g},${b},${a})`; };

  function glow(t, k) {
    // 形の後ろの光
    const col = k >= 0 && k < 6 ? TL.COLORS[k] : k === 6 ? null : TL.COLORS[0];
    const f = k >= 0 ? sim.forms[k] : 99, pulse = Math.exp(-Math.max(0, t - f) * 4) * (t >= f ? 1 : 0);
    if (col) {
      const a = 0.18 + 0.25 * pulse, g = ctx.createRadialGradient(TL.CX, TL.CY, 0, TL.CX, TL.CY, 620);
      g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    } else {
      const g = ctx.createRadialGradient(TL.CX, TL.CY, 0, TL.CX, TL.CY, 640), h0 = (t * 60) % 360;
      g.addColorStop(0, `hsla(${h0},100%,60%,${0.12 + 0.2 * pulse})`); g.addColorStop(0.6, `hsla(${h0 + 120},100%,55%,0.12)`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // 形になった瞬間の光の輪
    if (k >= 0 && t >= f && t < f + 0.5) {
      const q = (t - f) / 0.5; ctx.strokeStyle = col ? rgba(col, 1 - q) : `rgba(255,255,255,${1 - q})`; ctx.lineWidth = 16 * (1 - q) + 2;
      ctx.beginPath(); ctx.arc(TL.CX, TL.CY, 380 + 300 * Math.sqrt(q), 0, TAU); ctx.stroke();
    }
    // 磁石の点（吸い寄せている間）
    if (k >= 0 && t < f + 0.15 && !(k < 6 && t >= TL.E[k])) {
      const a = 1 - sstep(f, f + 0.15, t), r = 14 + 6 * Math.sin(t * 40);
      const g = ctx.createRadialGradient(TL.CX, TL.CY, 0, TL.CX, TL.CY, r * 4); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.25, col ? rgba(col, a) : `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(TL.CX, TL.CY, r * 4, 0, TAU); ctx.fill();
    }
    // はじける瞬間
    for (const e of TL.E) if (t >= e && t < e + 0.25) {
      const q = (t - e) / 0.25, g = ctx.createRadialGradient(TL.CX, TL.CY, 0, TL.CX, TL.CY, 300 + 500 * q);
      g.addColorStop(0, `rgba(255,255,255,${0.6 * (1 - q)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
  }

  function balls(t, k) {
    const f = frameAt(t), p = frameAt(t - 1 / 30);
    const blend = k >= 1 && k < 6 ? sstep(TL.S[k] - 0.3, TL.S[k] + 0.2, t) : 1;
    const cur = k < 0 ? spr[0] : k === 6 ? neutral : spr[k], prev = k >= 1 && k <= 6 ? spr[k - 1] : cur;
    const trailCol = k === 6 ? 'rgba(200,210,255,0.3)' : rgba(TL.COLORS[Math.max(0, Math.min(5, k))], 0.32);
    ctx.lineCap = 'round'; ctx.lineWidth = R * 1.5;
    for (let i = 0; i < N; i++) {
      if (i === sim.lateId && t >= TL.LATE.from) continue;
      const x = f[2 * i], y = f[2 * i + 1];
      if (x < -30 || x > W + 30 || y < -30 || y > H + 30) continue;
      const px = p[2 * i], py = p[2 * i + 1], d = Math.hypot(x - px, y - py);
      if (d > 10 && d < 300) { ctx.strokeStyle = trailCol; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke(); }
      if (k === 6 && ringOf[i] >= 0) {
        const la = litAt(ringOf[i]);
        if (t >= la) {
          const h = Math.floor(((ringOf[i] / RINGS) * HUES + (t - TL.RAINBOW.from) * 9) % HUES);
          const pop = t - la < 0.25 ? 1 + 0.45 * Math.sin(Math.PI * (t - la) / 0.25) : 1;
          blit(rainbow[h], x, y, pop); continue;
        }
      }
      // うず巻き：2本目の腕だけ明るい色にして、巻いているのが見える
      if (k === 5 && sim.spiMap[i] >= 0) {
        const a = sstep(TL.S[5] + 0.1, TL.S[5] + 0.4, t);
        if (sim.spiMap[i] >= N / 2) { blit(cur, x, y); ctx.globalAlpha = a; blit(spiLit, x, y); ctx.globalAlpha = 1; }
        else { ctx.globalAlpha = 1 - 0.7 * a; blit(cur, x, y); ctx.globalAlpha = 1; }
        continue;
      }
      if (blend < 1) { blit(prev, x, y); ctx.globalAlpha = blend; blit(cur, x, y); ctx.globalAlpha = 1; } else blit(cur, x, y);
    }
  }

  function lateBall(t) {
    if (t < TL.LATE.from) return;
    const L = TL.LATE, q = clamp((t - L.from) / (L.at - L.from)), e = q * q;
    const pos = u => [lerp(L.sx, TL.CX, u) - 220 * Math.sin(Math.PI * u), lerp(L.sy, TL.CY, u)];
    const [x, y] = pos(e);
    if (q < 1) {
      const [px, py] = pos(clamp((t - 1 / 30 - L.from) / (L.at - L.from)) ** 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = R * 1.6; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
    }
    const a = t - L.at, sc = a >= 0 && a < 0.3 ? 1 + 0.6 * Math.sin(Math.PI * a / 0.3) : 1;
    blit(a >= 0 ? rainbow[Math.floor((t * 20) % HUES)] : neutral, x, y, sc);
    if (a >= 0 && a < 0.6) {
      const k = a / 0.6; ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(TL.CX, TL.CY, 20 + 560 * Math.sqrt(k), 0, TAU); ctx.stroke();
    }
  }

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1030'); g.addColorStop(1, '#05071a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const z = 1 + TL.ZOOM.k * sstep(TL.ZOOM.from, TL.ZOOM.to, t);
    ctx.setTransform(z, 0, 0, z, TL.CX * (1 - z), TL.CY * (1 - z));
    const k = phase(t);
    glow(t, k);
    balls(t, k);
    lateBall(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, '<b>磁石の玉</b><br>1000個', TL.TITLE);
    if (k >= 0) ui.header(t, TL.NAMES[k], { from: TL.S[0] });
    ui.fade(t, TL.FADE_AT, TL.FADE_HALF);
  }
  return { frame };
}
