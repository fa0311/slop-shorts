// 002 99%が見つけられない「烏」。台本は script.md
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp } from '../../lib/util.js';
import { DUR, FPS, T, TICKS, G } from './timeline.js';

export const meta = { title: '99%が見つけられない「烏」', duration: DUR, fps: FPS };

const cell = (c, r) => [G.x0 + c * G.dx, G.y0 + r * G.dy];
const is = (c, r, [cc, rr]) => c === cc && r === rr;

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const cx = G.x0 + (G.cols - 1) * G.dx / 2, cy = G.y0 + (G.rows - 1) * G.dy / 2;

  // 格子全体の横ずれと拡大率
  const sway = t => (t >= T.countFrom && t < T.countTo ? T.swayAmp * Math.sin(TAU * (t - T.countFrom) / T.swayPeriod) : 0);
  const pulse = t => {
    let k = 0;
    for (const p of TICKS) { const tau = t - p; if (tau >= 0 && tau < T.pulseDur) k = 1 - tau / T.pulseDur; }
    return 1 + (T.pulseScale - 1) * k;
  };
  const ring = (t, from, [c, r], color, ox, s) => {
    if (t < from) return;
    const rad = T.ringFrom + (T.ringTo - T.ringFrom) * clamp((t - from) / T.ringDur, 0, 1);
    const [x, y] = cell(c, r);
    ctx.save(); ctx.translate(cx + ox, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke(); ctx.restore();
  };

  function frame(t) {
    const alarm = T.alarm.some(a => t >= a && t < a + T.alarmDur);
    ctx.fillStyle = alarm ? '#3a1010' : '#101624'; ctx.fillRect(0, 0, W, H);

    const ox = sway(t), s = pulse(t);
    ctx.save(); ctx.translate(cx + ox, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    ctx.font = '900 56px "Noto Sans CJK JP"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8ecf5';
    for (let r = 0; r < G.rows; r++) {
      const show = clamp((t - (T.rowStart + r * T.rowStep)) / T.rowFade, 0, 1);
      for (let c = 0; c < G.cols; c++) {
        const k = is(c, r, G.karasu), sh = is(c, r, G.shima);
        let a = show;
        if (t >= T.answer && !k) a = sh && t >= T.shima ? 1 : T.dim;
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        const [x, y] = cell(c, r);
        ctx.fillText(k ? '烏' : sh ? '島' : '鳥', x, y);
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
    ring(t, T.answer, G.karasu, '#ff3b3b', ox, s);
    ring(t, T.shima, G.shima, '#3b9dff', ox, s);

    ui.title(t, '99%が見つけられない<br><b>1羽だけカラス</b><br>がいます', { to: T.titleTo });
    ui.header(t, '1羽だけ「烏」がいます', { from: T.headerFrom });
    if (t >= T.countFrom && t < T.countTo) {
      const n = Math.ceil(T.countTo - t);
      ui.counter(t, { pill: '残り', num: String(n), unit: '秒', color: t >= T.redFrom ? '#ff5a3c' : '#ffe033', popAt: T.countTo - n });
    }
    ui.stamp(t, T.stamps);
    ui.flash(t, T.answer);
    ui.big(t, [[T.answer, T.shima, 'ここ！', 'joy'], [T.shima, DUR, '「島」もいた', 'sad']]);
    ui.fade(t, DUR, T.endFade);
  }
  return { frame };
}
