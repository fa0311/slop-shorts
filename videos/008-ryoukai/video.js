// 008 もしも「了解です」に全員が「了解です」と返す決まりだったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも「了解です」に全員が「了解です」と返す決まりだったら', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const CHAT_BG = '#1b1d29';

function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

// 件数の表示。fmtJP に「兆」を足したもの（fmtJP は億までしかない）
function fmtCount(v) {
  if (v < 1e4) return Math.round(v).toLocaleString('en');
  if (v < 1e8) { const man = Math.floor(v / 1e4), r = Math.round(v % 1e4); return man + '万' + (man < 100 ? String(r).padStart(4, '0') : ''); }
  if (v < 1e12) return Math.floor(v / 1e8) + '億' + Math.round((v % 1e8) / 1e4) + '万';
  return Math.floor(v / 1e12) + '兆' + Math.floor((v % 1e12) / 1e8) + '億';
}

// ============ チャット画面 ============
const CHAT = { top: 430, bar: 500, bottom: 1300, rowBottom: 1280, rowH: 140 };

function drawChatFrame(ctx, badge) {
  ctx.fillStyle = CHAT_BG; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#242736'; ctx.fillRect(0, CHAT.top, W, CHAT.bar - CHAT.top);
  ctx.fillStyle = '#fff'; ctx.font = `bold 34px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('# 全体連絡（5）', 40, (CHAT.top + CHAT.bar) / 2);
  if (badge) {
    const cx = W - 60, cy = (CHAT.top + CHAT.bar) / 2;
    circle(ctx, cx, cy, 26, '#e5484d');
    ctx.fillStyle = '#fff'; ctx.font = `bold 22px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('99+', cx, cy + 1);
  }
}

// 1行を描く。yb は行の下端。person が -1 なら中央寄せの灰色の行
function drawRow(ctx, yb, person, text, alpha, stretch) {
  const top = yb - CHAT.rowH, cy = yb - CHAT.rowH / 2;
  ctx.save(); ctx.globalAlpha = alpha;
  if (stretch !== 1) { ctx.translate(0, cy); ctx.scale(1, stretch); ctx.translate(0, -cy); }
  if (person < 0) {
    ctx.fillStyle = '#9aa3b2'; ctx.font = `bold 32px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, cy);
  } else {
    const p = TL.PEOPLE[person];
    circle(ctx, 76, cy, 34, p.color);
    ctx.fillStyle = '#fff'; ctx.font = `bold 32px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.name[0], 76, cy + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = '#9aa3b2'; ctx.font = `bold 28px ${SANS}`; ctx.fillText(p.name, 130, top + 14);
    ctx.fillStyle = '#fff'; ctx.font = `bold 56px ${SANS}`; ctx.fillText(text, 130, top + 64);
  }
  ctx.restore();
}

// 時刻 t の行の配置を返す：[{ yb, person, text, alpha, stretch }]
// rows は [時刻, 人, 本文] の並び。flow があれば、その開始以降は「流れた行数」で位置を決める
function layoutRows(t, rows, flow) {
  const out = [];
  if (flow && t >= flow.at) {
    const n = flow.count(t), stretch = flow.rate(t) > TL.STRETCH_RATE;
    const kTop = Math.max(0, Math.floor(n - 1 - (CHAT.rowBottom - CHAT.bar) / CHAT.rowH) - 2);
    for (let k = kTop; k < Math.ceil(n) + 1; k++) {
      const yb = CHAT.rowBottom - CHAT.rowH * (n - 1 - k);
      const [, person, text] = k < rows.length ? rows[k] : [0, TL.flowPerson(k), TL.OK];
      out.push({ yb, person, text, alpha: stretch ? 0.5 : 1, stretch: stretch ? 2 : 1 });
    }
    return out;
  }
  const e = rows.map(([at]) => sstep(at, at + TL.ROW.rise, t));
  for (let k = 0; k < rows.length; k++) {
    if (t < rows[k][0]) continue;
    let later = 0; for (let j = k + 1; j < rows.length; j++) later += e[j];
    out.push({ yb: CHAT.rowBottom - CHAT.rowH * later + TL.ROW.lift * (1 - e[k]), person: rows[k][1], text: rows[k][2], alpha: e[k], stretch: 1 });
  }
  return out;
}

function drawRows(ctx, list) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, CHAT.bar, W, CHAT.bottom - CHAT.bar); ctx.clip();
  for (const r of list) if (r.yb > CHAT.bar && r.yb - CHAT.rowH < CHAT.bottom) drawRow(ctx, r.yb, r.person, r.text, r.alpha, r.stretch);
  ctx.restore();
}

const FLOW_A = { at: TL.FLOW_A.at, count: TL.flowA, rate: TL.flowRateA };
const FLOW_E = { at: TL.FLOW_E.at, count: TL.flowE, rate: () => TL.FLOW_E.v };

function drawSceneA(ctx, t) {
  const g = TL.genAt(t);
  const amp = g >= TL.SHAKE_A.fromGen ? Math.min(TL.SHAKE_A.max, TL.SHAKE_A.per * (g - 4)) : 0;
  ctx.fillStyle = CHAT_BG; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(amp * Math.sin(TAU * TL.SHAKE_A.hz * t), 0);
  drawChatFrame(ctx, g >= TL.BADGE_GEN);
  drawRows(ctx, layoutRows(t, TL.ROWS_A, FLOW_A));
  ctx.restore();
}

function drawSceneE(ctx, t) {
  drawChatFrame(ctx, false);
  drawRows(ctx, layoutRows(t, TL.ROWS_E, FLOW_E));
  if (t >= TL.TYPING.from && t < TL.TYPING.to) {
    const dots = Math.floor((t - TL.TYPING.from) / TL.TYPING.step + 1e-6) % 4;
    ctx.fillStyle = '#9aa3b2'; ctx.font = `bold 24px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(TL.TYPING.text + '・'.repeat(dots), TL.TYPING.x, TL.TYPING.y);
  }
}

// ============ 温泉（003 の drawOnsen の割り込み部分を写したもの。下の2行の文言は除いた） ============
function drawOnsen(ctx, t) {
  ctx.fillStyle = '#f7e9c9'; ctx.fillRect(0, 0, W, H);
  ellipse(ctx, 540, 1150, 420, 180, '#7fd0e8');
  ellipse(ctx, 520, 1060, 190, 120, '#a9743f');
  ellipse(ctx, 690, 1000, 95, 75, '#a9743f');
  circle(ctx, 725, 935, 22, '#8a5a2b'); circle(ctx, 720, 985, 10, '#222222'); circle(ctx, 775, 1005, 12, '#5b3a1c');
  circle(ctx, 680, 915, 30, '#ffd23f');
  ellipse(ctx, 540, 1200, 420, 130, '#7fd0e8');
  ctx.save(); ctx.globalAlpha = 0.5;
  for (let i = 0; i < 3; i++) { const f = t * 0.5 + i / 3; circle(ctx, 420 + i * 120, 860 - 90 * (f - Math.floor(f)), 26, '#fff'); }
  ctx.restore();
}

function drawSceneB(ctx, t) {
  drawOnsen(ctx, t);
  // 白字は明るい背景で読めないので、字幕と同じく黒い縁を付ける
  ctx.font = `bold 44px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.lineJoin = 'round'; ctx.lineWidth = 10; ctx.strokeStyle = '#000'; ctx.strokeText('その頃、カピバラは', 540, 470);
  ctx.fillStyle = '#fff'; ctx.fillText('その頃、カピバラは', 540, 470);
  if (t >= TL.CAPY_BUBBLE.from && t < TL.CAPY_BUBBLE.to) {
    const s = 1 + 0.55 * Math.exp(-(t - TL.CAPY_BUBBLE.from) * 16);
    const bx = 700, by = 800, w = 300, h = 110;
    ctx.save(); ctx.translate(bx, by + h / 2 + 30); ctx.scale(s, s); ctx.translate(-bx, -(by + h / 2 + 30));
    ctx.beginPath(); ctx.roundRect(bx - w / 2, by - h / 2, w, h, 40);
    ctx.moveTo(bx - 20, by + h / 2); ctx.lineTo(bx + 10, by + h / 2 + 30); ctx.lineTo(bx + 20, by + h / 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#111'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fillRect(bx - 17, by + h / 2 - 6, 34, 8);
    ctx.fillStyle = '#111'; ctx.font = `bold 54px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(TL.OK, bx, by + 2);
    ctx.restore();
  }
}

// ============ サーバー室 ============
const RACK = { x0: 95, y0: 470, w: 180, h: 260, dx: 230, dy: 300, cols: 4, rows: 3, lamps: 12, lampR: 7 };
const RACKS = Array.from({ length: RACK.cols * RACK.rows }, (_, i) => ({ i, x: RACK.x0 + RACK.dx * (i % RACK.cols), y: RACK.y0 + RACK.dy * Math.floor(i / RACK.cols) }));
const N_RACK = RACKS.length;
const redAt = i => TL.RED.from + (TL.RED.to - TL.RED.from) * (i + 1) / N_RACK;

function drawSceneC(ctx, t) {
  ctx.fillStyle = '#0e1118'; ctx.fillRect(0, 0, W, H);
  const dx = TL.RACK_SHAKE.amp * Math.sin(TAU * TL.RACK_SHAKE.hz * t);
  const on = Math.floor(t * TL.LAMP_HZ * 2 + 1e-6) % 2 === 0;
  for (const r of RACKS) {
    const x = r.x + dx, red = t >= redAt(r.i) - 1e-6;
    ctx.fillStyle = '#2a2f3a'; ctx.fillRect(x, r.y, RACK.w, RACK.h);
    const col = red ? (on ? '#ff4d4f' : '#5a1f20') : (on ? '#3fb950' : '#18401f');
    for (let m = 0; m < RACK.lamps; m++) circle(ctx, x + RACK.w / 2, r.y + 20 + m * 20, RACK.lampR, col);
  }
  if (t >= TL.SMOKE.from) {
    const S = TL.SMOKE;
    for (const r of RACKS) for (let p = 0; p < 3; p++) {
      const start = S.from + p * S.gap; if (t < start) continue;
      const tau = ((t - start) % S.life + S.life) % S.life, k = tau / S.life;
      ctx.save(); ctx.globalAlpha = lerp(S.a0, 0, k);
      circle(ctx, r.x + dx + RACK.w / 2, r.y - S.rise * tau, lerp(S.r0, S.r1, k), '#8a8f99');
      ctx.restore();
    }
  }
}

// ============ 接続エラーの札 ============
const CARD = { cx: 540, cy: 860, w: 760, h: 300, r: 40 };
function drawSceneD(ctx, t) {
  ctx.fillStyle = CHAT_BG; ctx.fillRect(0, 0, W, H);
  const z = lerp(1, TL.ZOOM_D.scale, clamp((t - TL.ZOOM_D.from) / (TL.ZOOM_D.to - TL.ZOOM_D.from)));
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  rrect(ctx, CARD.cx - CARD.w / 2, CARD.cy - CARD.h / 2, CARD.w, CARD.h, CARD.r); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9aa3b2'; ctx.font = `bold 80px ${SANS}`; ctx.fillText('⚠', CARD.cx, CARD.cy - 60);
  ctx.fillStyle = '#000'; ctx.font = `bold 56px ${SANS}`; ctx.fillText('接続できません', CARD.cx, CARD.cy + 70);
  ctx.restore();
}

// 「2748億7791万」のような長い数字は既定の大きさだと画面の幅からはみ出すので小さくする
function fitCounter(ui) {
  const n = ui.el.counter.querySelector('.num');
  if (n.textContent.length >= 9) n.style.fontSize = '92px';
  else if (n.textContent.length >= 7) n.style.fontSize = '110px';
}

const counterColor = g => { let c = TL.COUNTER_COLOR[0][1]; for (const [from, col] of TL.COUNTER_COLOR) if (g >= from) c = col; return c; };

export default function ({ ui }) {
  const { ctx } = createStage2D();

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sc = TL.sceneAt(t);
    if (sc === 'A') drawSceneA(ctx, t);
    else if (sc === 'B') drawSceneB(ctx, t);
    else if (sc === 'C') drawSceneC(ctx, t);
    else if (sc === 'D') drawSceneD(ctx, t);
    else drawSceneE(ctx, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, 'もしも『了解です』に<br><b>全員が『了解です』</b><br>と返す決まりだったら', TL.TITLE);
    ui.header(t, '全員が「了解です」と返す決まり', TL.HEADER);
    const g = TL.genAt(t);
    if (g >= 1 && t < TL.HEADER.to) {
      ui.counter(t, { pill: `${g}巡目`, label: TL.OK, num: fmtCount(TL.genCount(g)), unit: '件', color: counterColor(g), popAt: TL.GEN_T[g - 1] });
      fitCounter(ui);
    }
    let e = null; for (const x of TL.COUNTER_E) if (t >= x[0]) e = x;
    if (e) ui.counter(t, { pill: `${e[1]}巡目`, label: TL.OK, num: fmtCount(TL.genCount(e[1])), unit: '件', popAt: e[0] });
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.big(t, TL.BIG);
    ui.flash(t, TL.FLASH_C.at, TL.FLASH_C);
    ui.fade(t, TL.FADE_D.at, TL.FADE_D.half);
    ui.fade(t, TL.FADE_E.at, TL.FADE_E.half);
    ui.fade(t, TL.END_FADE.at, TL.END_FADE.half);
  }
  return { frame };
}
