// 030 あと5秒で終わる動画
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, lerp, clamp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'あと5秒で終わる動画', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const { BAR, BALL } = TL;

function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }

// ============ 温泉のカピバラ（003 の場面を写し、1.25倍にして 60px 上げる） ============
const ONSEN = { cx: 540, cy: 1000, s: 1.25, dy: -60 };
const blinking = t => TL.BLINKS.some(b => t >= b && t < b + TL.BLINK_LEN);

function drawOnsen(ctx, t) {
  ctx.fillStyle = '#f7e9c9'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(ONSEN.cx, ONSEN.cy + ONSEN.dy); ctx.scale(ONSEN.s, ONSEN.s); ctx.translate(-ONSEN.cx, -ONSEN.cy);
  // 湯船の縁の石
  [[150, 1170, 70, 46], [260, 1260, 80, 50], [930, 1170, 70, 46], [820, 1265, 80, 50], [540, 1330, 90, 40]].forEach(([x, y, rx, ry]) => ellipse(ctx, x, y, rx, ry, '#9c968c'));
  ellipse(ctx, 540, 1150, 420, 180, '#7fd0e8');
  ellipse(ctx, 520, 1060, 190, 120, '#a9743f');
  ellipse(ctx, 690, 1000, 95, 75, '#a9743f');
  circle(ctx, 725, 935, 22, '#8a5a2b');
  ellipse(ctx, 720, 985, 10, blinking(t) ? 1.5 : 10, '#222222');
  circle(ctx, 775, 1005, 12, '#5b3a1c');
  // みかん
  circle(ctx, 680, 915, 30, '#ff9a1f');
  ellipse(ctx, 688, 884, 10, 5, '#3d8b3d');
  ellipse(ctx, 540, 1200, 420, 130, '#7fd0e8');
  ctx.save(); ctx.globalAlpha = 0.5;
  for (let i = 0; i < 3; i++) { const f = t * 0.5 + i / 3; circle(ctx, 420 + i * 120, 860 - 90 * (f - Math.floor(f)), 26, '#fff'); }
  ctx.restore();
  ctx.restore();
}

// ============ 動画プレーヤーの部品 ============
function drawShade(ctx) {
  const g = ctx.createLinearGradient(0, 1180, 0, 1720);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = g; ctx.fillRect(0, 1180, W, 540);
}

function drawControls(ctx) {
  ctx.fillStyle = '#fff';
  // 一時停止
  ctx.fillRect(100, 1588, 14, 44); ctx.fillRect(128, 1588, 14, 44);
  // 音量
  ctx.beginPath(); ctx.moveTo(190, 1600); ctx.lineTo(206, 1600); ctx.lineTo(226, 1584); ctx.lineTo(226, 1636); ctx.lineTo(206, 1620); ctx.lineTo(190, 1620); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(228, 1610, 18, -0.8, 0.8); ctx.stroke();
  ctx.beginPath(); ctx.arc(228, 1610, 32, -0.8, 0.8); ctx.stroke();
  // 全画面
  ctx.lineWidth = 6;
  [[940, 1590, 1, 1], [980, 1590, -1, 1], [940, 1630, 1, -1], [980, 1630, -1, -1]].forEach(([x, y, sx, sy]) => {
    ctx.beginPath(); ctx.moveTo(x, y + 14 * sy); ctx.lineTo(x, y); ctx.lineTo(x + 14 * sx, y); ctx.stroke();
  });
}

function shakeX(t) { const { from, to, hz, amp } = TL.SHAKE; return t >= from && t < to ? amp * Math.sin(TAU * hz * (t - from)) * sstep(from, from + 0.1, t) : 0; }

function drawBar(ctx, t) {
  const { knob, end } = TL.barAt(t), dx = shakeX(t) * 0.5, y = BAR.y;
  ctx.lineCap = 'round'; ctx.lineWidth = BAR.h;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(BAR.x0, y); ctx.lineTo(end + dx, y); ctx.stroke();
  ctx.strokeStyle = '#ff1f3d'; ctx.beginPath(); ctx.moveTo(BAR.x0, y); ctx.lineTo(knob + dx, y); ctx.stroke();
  ctx.lineCap = 'butt';
  if (t < TL.FALL) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 8; circle(ctx, knob + dx, y, BAR.r, '#fff'); ctx.restore(); }
}

// 半分ずつの間、バーの右端を丸い窓で大写しにする。倍率は 10×1.76^(k−1)（k は半分にした回数）
const LENS = { x: 860, y: 1090, r: 130 };
function drawLens(ctx, t) {
  const h0 = TL.HALF[0][0], g0 = TL.GROW[0][0];
  if (t < h0 || t >= g0 + 0.25) return;
  const sc = sstep(h0, h0 + 0.25, t) * (1 - sstep(g0, g0 + 0.25, t));
  let k = 0; TL.HALF.forEach(([a], i) => { k += sstep(a, a + 0.25, t); });
  const M = 10 * 1.76 ** (k - 1), { knob } = TL.barAt(Math.min(t, g0 - 0.001));
  const endX = LENS.x + 80, knobX = endX - (BAR.x0 + BAR.w - knob) * M;
  ctx.save(); ctx.translate(LENS.x, LENS.y); ctx.scale(sc, sc); ctx.translate(-LENS.x, -LENS.y);
  // 窓とバーの右端を結ぶ線
  ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(LENS.x + 60, LENS.y + LENS.r - 12); ctx.lineTo(BAR.x0 + BAR.w, BAR.y - 26); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(LENS.x, LENS.y, LENS.r, 0, TAU); ctx.clip();
  ctx.fillStyle = '#2b2b33'; ctx.fillRect(LENS.x - LENS.r, LENS.y - LENS.r, LENS.r * 2, LENS.r * 2);
  ctx.lineWidth = 26; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(LENS.x - 200, LENS.y); ctx.lineTo(endX, LENS.y); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#ff1f3d'; ctx.beginPath(); ctx.moveTo(LENS.x - 200, LENS.y); ctx.lineTo(knobX, LENS.y); ctx.stroke();
  circle(ctx, knobX, LENS.y, 40, '#fff');
  ctx.restore();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(LENS.x, LENS.y, LENS.r, 0, TAU); ctx.stroke();
  ctx.restore();
}

// 残り時間の大きな数字
function drawRemain(ctx, t) {
  const { v, at } = TL.remain(t), s = v === null ? '？' : String(v);
  const pop = 1 + 0.3 * Math.exp(-(t - at) * 16);
  ctx.save(); ctx.translate(540 + shakeX(t), 1420); ctx.scale(pop, pop);
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 14;
  let big = 210; ctx.font = `bold ${big}px ${SANS}`;
  const small = 64, gap = 18;
  ctx.font = `bold ${small}px ${SANS}`; const wl = ctx.measureText('残り').width, wu = ctx.measureText('秒').width;
  ctx.font = `bold ${big}px ${SANS}`; let wn = ctx.measureText(s).width;
  const maxN = 900 - wl - wu - gap * 2;
  if (wn > maxN) { big = Math.floor(big * maxN / wn); ctx.font = `bold ${big}px ${SANS}`; wn = ctx.measureText(s).width; }
  const total = wl + wn + wu + gap * 2; let x = -total / 2;
  ctx.textAlign = 'left';
  ctx.font = `bold ${small}px ${SANS}`; ctx.fillText('残り', x, 0); x += wl + gap;
  ctx.font = `bold ${big}px ${SANS}`; ctx.fillStyle = v === null ? '#ffe033' : '#fff'; ctx.fillText(s, x, 0); x += wn + gap;
  ctx.fillStyle = '#fff'; ctx.font = `bold ${small}px ${SANS}`; ctx.fillText('秒', x, 0);
  ctx.restore();
}

// 外れて跳ね回るつまみ
function drawBall(ctx, t) {
  if (t < TL.FALL) return;
  const [x, y] = TL.ballAt(t), r = lerp(BAR.r, BALL.r, sstep(TL.FALL, TL.FALL + 0.3, t));
  // 頭に乗った瞬間につぶれる
  const sq = t >= TL.LAND ? 0.25 * Math.exp(-(t - TL.LAND) * 10) * Math.cos(TAU * 3 * (t - TL.LAND)) : 0;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.4)'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, y + r * sq, r * (1 + sq), r * (1 - sq), 0, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(60,60,70,0.6)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}

function drawEnding(ctx, t) {
  if (t < TL.END_TEXT) return;
  const text = t < TL.MORE_TEXT ? '終わりです' : 'まだ見て'.slice(0, Math.min(4, Math.floor((t - TL.MORE_TEXT) / 0.05) + 1));
  ctx.save(); ctx.font = `bold 56px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 12; ctx.fillStyle = '#fff';
  ctx.fillText(text, 540, 960); ctx.restore();
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // 止まって見えないよう、つまみが外れてから終わりまで画面全体を 4% ゆっくり拡大する
    const z = lerp(1, 1.04, clamp((t - TL.FALL) / (TL.DUR - TL.FALL)));
    ctx.translate(540, 960); ctx.scale(z, z); ctx.translate(-540, -960);
    drawOnsen(ctx, t);
    drawShade(ctx);
    drawBar(ctx, t);
    drawControls(ctx);
    drawRemain(ctx, t);
    drawLens(ctx, t);
    drawBall(ctx, t);
    drawEnding(ctx, t);
    ui.title(t, 'この動画は<br><b>あと5秒</b>で<br>終わります', TL.TITLE);
  }
  return { frame };
}
