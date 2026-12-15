// 003 金曜17時にデプロイした結果
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '金曜17時にデプロイした結果', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const BG0 = [0x0d, 0x11, 0x17], BG1 = [0x3d, 0x0a, 0x0a];
const rgb = c => `rgb(${c.map(Math.round).join(',')})`;

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }

// ============ 端末の窓 ============
const WIN = { x: 60, y: 470, w: 960, h: 560, r: 24, bar: 64 };
const TXT = { x: WIN.x + 36, y: WIN.y + 110, lh: 58 };
const COL = { cmd: '#e6edf3', ok: '#3fb950', ng: '#f85149' };

function drawTerminal(ctx, lines, cursor) {
  rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.fillStyle = '#161b22'; ctx.fill();
  ctx.save(); rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.clip();
  ctx.fillStyle = '#21262d'; ctx.fillRect(WIN.x, WIN.y, WIN.w, WIN.bar); ctx.restore();
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(WIN.x + 40 + i * 40, WIN.y + WIN.bar / 2, 12, 0, TAU); ctx.fill(); });
  rrect(ctx, WIN.x, WIN.y, WIN.w, WIN.h, WIN.r); ctx.lineWidth = 3; ctx.strokeStyle = '#30363d'; ctx.stroke();
  ctx.font = '38px monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  lines.forEach(([text, color], i) => { ctx.fillStyle = color; ctx.fillText(text, TXT.x, TXT.y + i * TXT.lh); });
  if (cursor) { ctx.fillStyle = '#fff'; ctx.fillRect(TXT.x, TXT.y + lines.length * TXT.lh, 20, 40); }
}

function terminalLines(t) {
  if (t >= TL.BLACKOUT.at) {
    const lines = [['$ ' + TL.REVERT.text.slice(0, TL.typed(t, TL.REVERT)), COL.cmd]];
    if (t >= TL.REVERT_ERROR_AT) lines.push(['error: could not revert', COL.ng]);
    return lines;
  }
  const lines = [['$ ' + TL.PUSH.text.slice(0, TL.typed(t, TL.PUSH)), COL.cmd]];
  if (t >= TL.DEPLOYING_AT) lines.push(['Deploying to production...', COL.cmd]);
  if (t >= TL.SUCCEEDED_AT) lines.push(['✔ Deploy succeeded', COL.ok]);
  return lines;
}

// ============ 時計 ============
function drawClock(ctx) {
  ctx.font = `900 64px ${SANS}`; ctx.fillStyle = '#8b949e'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('金 17:00', 540, 1130);
}

// ============ エラー通知 ============
const NOTE = { w: 440, h: 120, r: 16 };
// 通知 i の位置：rng(7) を順に引いて x, y, 回転
const SHEETS = (() => { const r = rng(7); return Array.from({ length: TL.ERR.maxSheets }, () => ({ x: 20 + r() * 600, y: 440 + r() * 1100, rot: (r() - 0.5) * 0.3 })); })();
// 通知 i が現れる時刻（件数が i+1 以上になった時刻）
const sheetAt = i => TL.ERR_T.find((_, k) => 2 ** k > i);

function drawSheet(ctx, s, scale) {
  ctx.save(); ctx.translate(s.x + NOTE.w / 2, s.y + NOTE.h / 2); ctx.rotate(s.rot); ctx.scale(scale, scale); ctx.translate(-NOTE.w / 2, -NOTE.h / 2);
  rrect(ctx, 0, 0, NOTE.w, NOTE.h, NOTE.r); ctx.fillStyle = '#da3633'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ff7b72'; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.font = `bold 40px ${SANS}`; ctx.fillText('500 Error', 28, 14);
  ctx.font = `26px ${SANS}`; ctx.fillText('Internal Server Error', 28, 72);
  ctx.restore();
}

function drawSheets(ctx, t) {
  SHEETS.forEach((s, i) => {
    const at = sheetAt(i); if (at === undefined || t < at) return;
    drawSheet(ctx, s, lerp(1.4, 1.0, clamp((t - at) / TL.ERR.pop)));
  });
}

// 件数が増えた瞬間の揺れ（0.15秒で減衰）
function shake(t) {
  const k = TL.errStep(t); if (k < 0) return [0, 0];
  const tau = t - TL.ERR_T[k]; if (tau >= TL.ERR.shakeDecay) return [0, 0];
  const a = TL.ERR.shake * (1 - tau / TL.ERR.shakeDecay);
  return [a * Math.cos(TAU * 20 * tau), a * Math.sin(TAU * 27 * tau + 1)];
}

// ============ 着信の画面 ============
const CALLBOX = { w: 760, h: 300, r: 40 };
function drawCall(ctx, dx) {
  const x = 540 - CALLBOX.w / 2 + dx, y = 960 - CALLBOX.h / 2;
  rrect(ctx, x, y, CALLBOX.w, CALLBOX.h, CALLBOX.r); ctx.fillStyle = '#1f2937'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `44px ${SANS}`; ctx.fillStyle = '#9ca3af'; ctx.fillText('着信中…', x + CALLBOX.w / 2, y + 80);
  ctx.font = `bold 110px ${SANS}`; ctx.fillStyle = '#fff'; ctx.fillText('上司', x + CALLBOX.w / 2, y + 195);
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  // 30Hz の震えは 30fps だと毎コマ同じ位置になるので、1コマの間の8時刻を重ねてぶれとして描く
  const off = document.createElement('canvas'); off.width = W; off.height = H; const octx = off.getContext('2d');
  const CALL_SAMPLES = 8;

  function frame(t) {
    const after = t >= TL.BLACKOUT.at;
    const [sx, sy] = after ? [0, 0] : shake(t);
    const bk = after ? 0 : sstep(TL.BG_FADE.from, TL.BG_FADE.to, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = rgb(BG0.map((c, i) => lerp(c, BG1[i], bk))); ctx.fillRect(0, 0, W, H);
    ctx.translate(sx, sy);
    const z = 1 + TL.ZOOM.amount * TL.ZOOM.spans.reduce((a, [f, e]) => (t >= f ? clamp((t - f) / (e - f)) : a), 0);
    ctx.translate(TL.ZOOM.center[0], TL.ZOOM.center[1]); ctx.scale(z, z); ctx.translate(-TL.ZOOM.center[0], -TL.ZOOM.center[1]);
    const cursorOn = t >= TL.CURSOR.from && Math.floor((t - TL.CURSOR.from) / TL.CURSOR.blink + 1e-6) % 2 === 0;
    drawTerminal(ctx, terminalLines(t), cursorOn);
    if (!after) {
      drawClock(ctx);
      drawSheets(ctx, t);
      if (t >= TL.CALL.from) {
        for (let j = 0; j < CALL_SAMPLES; j++) {
          const ts = t + j / (TL.FPS * CALL_SAMPLES);
          octx.clearRect(0, 0, W, H); drawCall(octx, TL.CALL.amp * Math.sin(TAU * TL.CALL.hz * (ts - TL.CALL.from) + 0.5));
          ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 / (j + 1); ctx.drawImage(off, 0, 0); ctx.restore();
        }
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, '金曜17時に<br><b>デプロイ</b><br>した結果', TL.TITLE);
    ui.header(t, '金曜17時にデプロイした結果', { from: TL.HEADER_FROM });
    if (t >= TL.ERR.start && t < TL.COUNTER_TO) {
      const k = TL.errStep(t);
      ui.counter(t, { pill: 'エラー', num: fmtJP(TL.errCount(t)), unit: '件', color: '#ff5a3c', popAt: TL.ERR_T[k] });
    }
    ui.stamp(t, TL.STAMPS);
    ui.big(t, TL.BIG);
    ui.fade(t, TL.BLACKOUT.at, TL.BLACKOUT.half);
  }
  return { frame };
}
