// 003 金曜にデプロイした結果
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '金曜にデプロイした結果', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const BG0 = [0x0d, 0x11, 0x17], BG1 = [0x1a, 0x16, 0x40];
const rgb = c => `rgb(${c.map(Math.round).join(',')})`;

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

// ============ 端末の窓 ============
const WIN = { x: 60, y: 470, w: 960, h: 420, r: 24, bar: 64 };
const TXT = { x: WIN.x + 36, y: WIN.y + 100, lh: 58 };
const COL = { cmd: '#e6edf3', ok: '#3fb950' };

function drawTerminal(ctx, t) {
  rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.fillStyle = '#161b22'; ctx.fill();
  ctx.save(); rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.clip();
  ctx.fillStyle = '#21262d'; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.bar); ctx.restore();
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => circle(ctx, WIN.x + 40 + i * 40, WIN.y + WIN.bar / 2, 12, c));
  rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.lineWidth = 3; ctx.strokeStyle = '#30363d'; ctx.stroke();
  const lines = [['$ ' + TL.PUSH.text.slice(0, TL.typed(t, TL.PUSH)), COL.cmd]];
  if (t >= TL.DEPLOYING_AT) lines.push(['Deploying to production...', COL.cmd]);
  if (t >= TL.SUCCEEDED_AT) lines.push(['✔ Deploy succeeded', COL.ok]);
  ctx.font = 'bold 38px monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  lines.forEach(([text, color], i) => { ctx.fillStyle = color; ctx.fillText(text, TXT.x, TXT.y + i * TXT.lh); });
}

// ============ 送信失敗の通知 ============
const NOTE = { w: 420, h: 130, r: 16 };
// 通知 i の位置：rng(7) を順に3回引いて x, y, 回転
const SHEETS = (() => { const r = rng(7); return Array.from({ length: TL.ERR.maxSheets }, () => ({ x: 20 + r() * 620, y: 440 + r() * 1200, rot: (r() - 0.5) * 0.3 })); })();
// 通知 i が現れる時刻（件数 2^n が i+1 以上になった倍増の時刻）
const sheetAt = i => TL.ERR_T.find((_, n) => 2 ** n > i);

function drawSheet(ctx, s, scale) {
  ctx.save(); ctx.translate(s.x + NOTE.w / 2, s.y + NOTE.h / 2); ctx.rotate(s.rot); ctx.scale(scale, scale); ctx.translate(-NOTE.w / 2, -NOTE.h / 2);
  rrect(ctx, 0, 0, NOTE.w, NOTE.h, NOTE.r); ctx.fillStyle = '#5b5fc7'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#9ea2ff'; ctx.stroke();
  circle(ctx, 50, NOTE.h / 2, 28, '#fff');
  ctx.fillStyle = '#5b5fc7'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold 40px ${SANS}`; ctx.fillText('!', 50, NOTE.h / 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff'; ctx.font = `bold 30px ${SANS}`; ctx.fillText('送信できませんでした', 100, 48);
  ctx.fillStyle = '#dcdcff'; ctx.font = `bold 22px ${SANS}`; ctx.fillText('もう一度お試しください', 100, 88);
  ctx.restore();
}

function drawSheets(ctx, t) {
  const n = Math.min(TL.errCount(t), TL.ERR.maxSheets);
  for (let i = 0; i < n; i++) { const at = sheetAt(i); drawSheet(ctx, SHEETS[i], lerp(1.4, 1.0, clamp((t - at) / TL.ERR.pop))); }
}

// 倍増の瞬間の揺れ（8px、0.15秒で減衰、x と y の両方）
function shake(t) {
  const n = TL.errStep(t); if (n < 0) return [0, 0];
  const tau = t - TL.ERR_T[n]; if (tau >= TL.ERR.shakeDecay) return [0, 0];
  const a = TL.ERR.shake * (1 - tau / TL.ERR.shakeDecay);
  return [a * Math.cos(TAU * 20 * tau), a * Math.sin(TAU * 27 * tau + 1)];
}

// ============ 着信の画面 ============
const CALLBOX = { w: 760, h: 300, r: 40 };
function drawCall(ctx, t) {
  const dx = t < TL.DEAD_AT ? TL.CALL.amp * Math.sin(TAU * TL.CALL.hz * (t - TL.CALL.from)) : 0;
  const x = 540 - CALLBOX.w / 2 + dx, y = 960 - CALLBOX.h / 2, cx = x + CALLBOX.w / 2;
  rrect(ctx, x, y, CALLBOX.w, CALLBOX.h, CALLBOX.r); ctx.fillStyle = '#1f2937'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const dead = t >= TL.DEAD_AT;
  ctx.font = `bold 44px ${SANS}`; ctx.fillStyle = dead ? '#f85149' : '#9ca3af'; ctx.fillText(dead ? '接続できません' : '着信中…', cx, y + 80);
  ctx.font = `bold 110px ${SANS}`; ctx.fillStyle = '#fff'; ctx.fillText('上司', cx, y + 195);
}

// ============ 温泉 ============
function drawOnsen(ctx, t, ending) {
  ctx.fillStyle = '#f7e9c9'; ctx.fillRect(0, 0, W, H);
  ellipse(ctx, 540, 1150, 420, 180, '#7fd0e8');
  ellipse(ctx, 520, 1060, 190, 120, '#a9743f');
  ellipse(ctx, 690, 1000, 95, 75, '#a9743f');
  circle(ctx, 725, 935, 22, '#8a5a2b'); circle(ctx, 720, 985, 10, '#222222'); circle(ctx, 775, 1005, 12, '#5b3a1c');
  circle(ctx, 680, 915, 30, '#ffd23f');
  if (ending) {
    // 浮かぶPC：上下に 8px、2秒周期
    const dy = 8 * Math.sin(TAU * t / 2);
    rrect(ctx, 250, 1010 + dy, 170, 110, 10); ctx.fillStyle = '#9aa3ad'; ctx.fill();
    ctx.fillStyle = '#5b5fc7'; ctx.fillRect(262, 1020 + dy, 146, 86);
    ctx.fillStyle = '#fff'; ctx.font = `bold 60px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 262 + 146 / 2, 1020 + 86 / 2 + dy);
  }
  ellipse(ctx, 540, 1200, 420, 130, '#7fd0e8');
  ctx.save(); ctx.globalAlpha = 0.5;
  for (let i = 0; i < 3; i++) { const f = t * 0.5 + i / 3; circle(ctx, 420 + i * 120, 860 - 90 * (f - Math.floor(f)), 26, '#fff'); }
  ctx.restore();
  if (!ending) {
    ctx.fillStyle = '#5b3a1c'; ctx.font = `bold 64px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('その頃、カピバラは', 540, 1440); ctx.fillText('温泉に入っていた', 540, 1530);
  }
}

function zoomAt(t) {
  const s = TL.ZOOM.spans.find(([f, e]) => t >= f && t < e);
  return s ? lerp(1, s[2], (t - s[0]) / (s[1] - s[0])) : 1;
}

export default function ({ ui }) {
  const { ctx } = createStage2D();

  function frame(t) {
    const cut = TL.inCut(t), ending = t >= TL.ENDING.at;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const z = zoomAt(t), [zx, zy] = TL.ZOOM.center;
    if (cut || ending) {
      ctx.translate(zx, zy); ctx.scale(z, z); ctx.translate(-zx, -zy);
      drawOnsen(ctx, t, ending);
    } else {
      const k = clamp((t - TL.BG_FADE.from) / (TL.BG_FADE.to - TL.BG_FADE.from));
      ctx.fillStyle = rgb(BG0.map((c, i) => lerp(c, BG1[i], k))); ctx.fillRect(0, 0, W, H);
      const [sx, sy] = shake(t);
      ctx.translate(sx, sy);
      ctx.translate(zx, zy); ctx.scale(z, z); ctx.translate(-zx, -zy);
      drawTerminal(ctx, t);
      drawSheets(ctx, t);
      if (t >= TL.CALL.from) drawCall(ctx, t);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, '金曜に<br><b>デプロイ</b><br>した結果', TL.TITLE);
    if (!cut) {
      ui.header(t, '金曜にデプロイした結果', { from: TL.HEADER_FROM });
      if (t >= TL.ERR.start && t < TL.COUNTER_TO) {
        const n = TL.errStep(t);
        ui.counter(t, { pill: '障害報告', num: t >= TL.STOP_AT ? '13万' : fmtJP(TL.errCount(t)), unit: '件', color: '#9ea2ff', popAt: TL.ERR_T[n] });
      }
      ui.stamp(t, TL.STAMPS);
      for (const [text, from, to] of TL.NOTES) ui.note(t, text, from, to);
      ui.big(t, TL.BIG);
    }
    ui.flash(t, TL.FLASH.at, TL.FLASH);
    ui.fade(t, TL.ENDING.at, TL.ENDING.half);
    ui.fade(t, TL.END_FADE.at, TL.END_FADE.half);
  }
  return { frame };
}
