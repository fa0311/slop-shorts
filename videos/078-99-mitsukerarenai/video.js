// 078 99%が見つけられない「猫」。002-karasu の作りを写す。台本は script.md
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp } from '../../lib/util.js';
import { DUR, FPS, T, TICKS, TICKS2, G } from './timeline.js';

export const meta = { title: '99%が見つけられない「猫」', duration: DUR, fps: FPS };

const cell = (c, r) => [G.x0 + c * G.dx, G.y0 + r * G.dy];
const is = (c, r, [cc, rr]) => c === cc && r === rr;

// 横向きの猫（右向き）。原点が足もとの中心、高さ約 56px。walk は脚の動きの位相
function drawCat(ctx, x, y, s, walk, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineCap = 'round';
  // しっぽ
  ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-18, -20); ctx.quadraticCurveTo(-34, -24, -30, -46); ctx.stroke();
  // 脚
  ctx.lineWidth = 6;
  const legs = [-14, -6, 10, 18];
  legs.forEach((lx, i) => {
    const sw = walk === null ? 0 : 5 * Math.sin(walk + (i % 2) * Math.PI);
    ctx.beginPath(); ctx.moveTo(lx, -14); ctx.lineTo(lx + sw, 0); ctx.stroke();
  });
  // 胴
  ctx.beginPath(); ctx.ellipse(0, -20, 22, 11, 0, 0, TAU); ctx.fill();
  // 頭と耳
  ctx.beginPath(); ctx.arc(22, -34, 12, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(13, -40); ctx.lineTo(14, -56); ctx.lineTo(23, -45); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(24, -45); ctx.lineTo(32, -56); ctx.lineTo(34, -39); ctx.closePath(); ctx.fill();
  // 目
  ctx.fillStyle = '#101624'; ctx.beginPath(); ctx.arc(27, -36, 2.4, 0, TAU); ctx.fill();
  ctx.restore();
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const cx = G.x0 + (G.cols - 1) * G.dx / 2, cy = G.y0 + (G.rows - 1) * G.dy / 2;
  const q2 = t => t >= T.q2;

  const sway = t => {
    if (t >= T.countFrom && t < T.countTo) return T.swayAmp * Math.sin(TAU * (t - T.countFrom) / T.swayPeriod);
    if (t >= T.count2From && t < T.count2To) return T.swayAmp * Math.sin(TAU * (t - T.count2From) / T.swayPeriod);
    return 0;
  };
  const pulse = t => {
    let k = 0;
    for (const p of [...TICKS, ...TICKS2]) { const tau = t - p; if (tau >= 0 && tau < T.pulseDur) k = 1 - tau / T.pulseDur; }
    return 1 + (T.pulseScale - 1) * k;
  };
  const ring = (t, from, to, [c, r], color, ox, s) => {
    if (t < from || t >= to) return;
    const rad = T.ringFrom + (T.ringTo - T.ringFrom) * clamp((t - from) / T.ringDur, 0, 1);
    const [x, y] = cell(c, r);
    ctx.save(); ctx.translate(cx + ox, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    ctx.strokeStyle = color; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.stroke(); ctx.restore();
  };

  function frame(t) {
    const alarm = [...T.alarm, ...T.alarm2].some(a => t >= a && t < a + T.alarmDur);
    ctx.fillStyle = alarm ? '#3a1010' : '#101624'; ctx.fillRect(0, 0, W, H);

    const ox = sway(t), s = pulse(t);
    const second = q2(t);
    const rowStart = second ? T.q2RowStart : T.rowStart;
    const ans = second ? T.answer2 : T.answer;
    const target = second ? G.cat : G.neko;
    ctx.save(); ctx.translate(cx + ox, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
    ctx.font = 'bold 56px "Noto Sans CJK JP"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#e8ecf5';
    for (let r = 0; r < G.rows; r++) {
      const show = clamp((t - (rowStart + r * T.rowStep)) / T.rowFade, 0, 1);
      for (let c = 0; c < G.cols; c++) {
        const k = is(c, r, target);
        let a = show;
        if (t >= ans && !k) a = T.dim;
        if (a <= 0) continue;
        ctx.globalAlpha = a;
        const [x, y] = cell(c, r);
        if (second && k) {
          if (t < T.walkFrom) drawCat(ctx, x - 4, y + 28, 1, null, '#e8ecf5');
        } else ctx.fillText(second ? '猫' : k ? '猫' : '描', x, y);
      }
    }
    ctx.restore(); ctx.globalAlpha = 1;
    ring(t, T.answer, T.q2, G.neko, '#ff3b3b', ox, s);
    ring(t, T.answer2, T.walkFrom, G.cat, '#ff3b3b', ox, s);

    // にゃ
    const [catX, catY] = cell(...G.cat);
    if (t >= T.nya && t < T.walkTo) {
      const k = clamp((t - T.nya) / 0.15, 0, 1);
      ctx.save(); ctx.translate(catX + 30, catY - 80); ctx.scale(k, k);
      ctx.font = 'bold 72px "Noto Sans CJK JP"'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffe033'; ctx.fillText('にゃ', 0, 0); ctx.restore();
    }
    // 歩いて画面の外へ（右へ）
    if (t >= T.walkFrom) {
      const tau = t - T.walkFrom, k = clamp(tau / (T.walkTo - T.walkFrom), 0, 1);
      const x = catX - 4 + (W + 120 - catX) * k * k;
      drawCat(ctx, x, catY + 28, 1 + 0.6 * clamp(tau / 0.2, 0, 1), tau * 18, '#e8ecf5');
    }

    ui.title(t, '99%が見つけられない<br><b>猫</b><br>見つけたら天才', { to: T.titleTo });
    ui.header(t, '「猫」が1つだけ　見つけたら天才', { from: T.headerFrom, to: T.q2 });
    ui.header(t, '2問目　本物の猫が1匹', { from: T.q2 });
    if (t >= T.countFrom && t < T.countTo) {
      const n = Math.ceil(T.countTo - t);
      ui.counter(t, { pill: '残り', num: String(n), unit: '秒', color: t >= T.redFrom ? '#ff5a3c' : '#ffe033', popAt: T.countTo - n });
    }
    if (t >= T.count2From && t < T.count2To) {
      const n = Math.ceil(T.count2To - t);
      ui.counter(t, { pill: '残り', num: String(n), unit: '秒', color: t >= T.red2From ? '#ff5a3c' : '#ffe033', popAt: T.count2To - n });
    }
    ui.flash(t, T.answer);
    ui.flash(t, T.answer2);
    ui.fade(t, DUR, T.endFade);
  }
  return { frame };
}
