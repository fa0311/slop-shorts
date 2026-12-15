// 080 色の砂が落ちてくる。砂は sim.js で最初に全コマぶん計算し、ここでは時刻 t のコマを読んで描くだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, sstep, bump } from '../../lib/util.js';
import * as T from './timeline.js';
import { simulate, NCOL, LAST_ID } from './sim.js';

export const meta = { title: '色の砂が落ちてくる', duration: T.DUR, fps: T.FPS };

const BG = [10, 8, 20];
function hsl(h, s, l) {
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const sim = simulate();
  const { GW, GH, CELL } = T, N = GW * GH;
  // 色の表：色番号 × 明るさ4段（マスの位置で決める。砂粒のざらつき）
  const pal = new Uint8ClampedArray(256 * 4 * 3);
  for (let id = 1; id <= NCOL; id++) {
    const tc = (id - 0.5) / NCOL * T.DUR, h = T.hueAt(tc), l = T.stripe(tc) ? 0.6 : 0.47;
    for (let s = 0; s < 4; s++) { const c = hsl(h, 1, l + (s - 1.5) * 0.035); pal.set(c, (id * 4 + s) * 3); }
  }
  for (let s = 0; s < 4; s++) pal.set([255, 250, 225], (LAST_ID * 4 + s) * 3);
  const shade = new Uint8Array(N);
  for (let i = 0; i < N; i++) { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); shade[i] = (h >>> 16) & 3; }

  const off = document.createElement('canvas'); off.width = GW; off.height = GH;
  const octx = off.getContext('2d'), img = octx.createImageData(GW, GH), px = img.data;
  const hole = { x: (T.HOLE.x + 0.5) * CELL, y: (T.HOLE.y + 0.5) * CELL };

  function drawSand(f) {
    const g = sim.frames.subarray(f * N, (f + 1) * N);
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      const v = g[i];
      if (!v) { px[o] = BG[0]; px[o + 1] = BG[1]; px[o + 2] = BG[2]; }
      else { const p = (v * 4 + shade[i]) * 3; px[o] = pal[p]; px[o + 1] = pal[p + 1]; px[o + 2] = pal[p + 2]; }
      px[o + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, W, H);
  }

  // 層がそろった瞬間：その帯を光が左から右へ走る
  function drawGlints(t) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [tl, L] of sim.layers) {
      const e = t - tl; if (e < 0 || e > 0.5) continue;
      const y1 = (GH - (L - 1) * T.LAYER_ROWS) * CELL, y0 = y1 - T.LAYER_ROWS * CELL;
      const fade = 1 - e / 0.5;
      ctx.fillStyle = `rgba(255,255,255,${0.35 * fade})`; ctx.fillRect(0, y0, W, y1 - y0);
      const sx = -200 + (W + 400) * sstep(0, 0.35, e);
      const gr = ctx.createLinearGradient(sx - 220, 0, sx + 220, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.8 * fade})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(sx - 220, y0, 440, y1 - y0);
    }
    ctx.restore();
  }

  // 最後のすき間が光って待ち、上から1粒落ちてはまる。はまったら光の輪が広がる
  function drawLast(t) {
    if (sim.fullAt > 0 && t >= sim.fullAt && t < T.LAST) {
      const k = 0.5 + 0.5 * Math.sin((t - sim.fullAt) * TAU * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(hole.x, hole.y, 0, hole.x, hole.y, 90);
      gr.addColorStop(0, `rgba(255,255,255,${0.5 + 0.4 * k})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(hole.x - 90, 0, 180, 90); ctx.restore();
      ctx.fillStyle = '#000'; ctx.fillRect(hole.x - CELL / 2, 0, CELL, CELL);
    }
    const d0 = T.LAST - T.LAST_DROP;
    if (t >= d0 && t < T.LAST) {
      const k = (t - d0) / T.LAST_DROP, y = -60 + (hole.y + 60) * k * k, s = 34 - 28 * k;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const gr = ctx.createRadialGradient(hole.x, y, 0, hole.x, y, s * 2.5);
      gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(1, 'rgba(255,250,220,0)');
      ctx.fillStyle = gr; ctx.fillRect(hole.x - s * 2.5, y - s * 2.5, s * 5, s * 5); ctx.restore();
      ctx.fillStyle = '#fffbe6'; ctx.fillRect(hole.x - s / 2, y - s / 2, s, s);
    }
    if (t >= T.LAST) {
      const e = t - T.LAST;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      // 全体がふわっと明るくなる
      ctx.fillStyle = `rgba(255,255,255,${0.35 * Math.exp(-e * 5)})`; ctx.fillRect(0, 0, W, H);
      // 光の輪が画面の下まで広がる
      for (const [dly, wdt] of [[0, 70], [0.12, 40]]) {
        const r = Math.max(1, (e - dly) * 3200); if (e < dly) continue;
        const a = 0.8 * Math.exp(-(e - dly) * 2.2);
        ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = wdt;
        ctx.beginPath(); ctx.arc(hole.x, hole.y, r, 0, TAU); ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 右上の「砂 ◯粒」
  function drawCounter(t, f) {
    const a = sstep(T.TITLE.to - 0.2, T.TITLE.to + 0.1, t); if (a <= 0) return;
    let pop = 0; for (const [tl] of sim.layers) pop = Math.max(pop, bump(t, tl + 0.05, 0.08));
    if (t >= T.LAST) pop = Math.max(pop, 1.6 * bump(t, T.LAST + 0.08, 0.12));
    const n = sim.count[f].toLocaleString('en');
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(1040, 150); ctx.scale(1 + 0.12 * pop, 1 + 0.12 * pop);
    ctx.font = 'bold 92px "Noto Sans CJK JP"'; const wn = ctx.measureText(n).width;
    ctx.font = 'bold 54px "Noto Sans CJK JP"'; const wl = ctx.measureText('砂 ').width, wu = ctx.measureText('粒').width;
    const w = wl + wn + wu + 70;
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.beginPath(); ctx.roundRect(-w, -78, w, 138, 34); ctx.fill();
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
    let x = -w + 35; ctx.fillText('砂 ', x, 22); x += wl;
    ctx.font = 'bold 92px "Noto Sans CJK JP"'; ctx.fillStyle = '#ffe033'; ctx.fillText(n, x, 28); x += wn;
    ctx.font = 'bold 54px "Noto Sans CJK JP"'; ctx.fillStyle = '#fff'; ctx.fillText('粒', x + 6, 22);
    ctx.restore();
  }

  function frame(t) {
    const f = clamp(Math.round(t * T.FPS), 0, sim.NF - 1);
    drawSand(f);
    drawGlints(t);
    drawLast(t);
    drawCounter(t, f);
    ui.title(t, '<b>色の砂</b>が<br>落ちてくる', T.TITLE);
  }
  return { frame };
}
