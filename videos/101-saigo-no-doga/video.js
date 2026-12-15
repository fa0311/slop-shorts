// 101 この動画には何もありません
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, clamp, lerp, sstep, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'この動画には何もありません', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const FUR = '#f2a541', STRIPE = '#c97424', LINE = '#3b2614', PINK = '#f49aa0', WHITE = '#fff8ee';

// ============ 背景 ============
// 白 → 水色。止まった画面にならないよう、明るさを ±2 だけゆっくり揺らす（見ても分からない量）
function drawBack(ctx, t) {
  const k = sstep(TL.BLUE0, TL.BLUE1, t), d = 2 * Math.sin(TAU * t / 4.5);
  const c = (a, b) => Math.round(lerp(a, b, k) + d);
  ctx.fillStyle = `rgb(${c(243, 184)},${c(243, 228)},${c(241, 250)})`;
  ctx.fillRect(0, 0, W, H);
}

// ============ 字 ============
function jolt(t) {
  let dx = 0, rot = 0;
  for (const [at, len, amp] of TL.JOLTS) {
    if (t < at || t >= at + len) continue;
    const x = t - at, env = 1 - x / len;
    dx += amp * env * Math.sin(TAU * 9 * x); rot += 0.03 * env * Math.sin(TAU * 7 * x + 1);
  }
  return { dx, rot };
}

function drawCard(ctx, t) {
  const card = TL.cardAt(t);
  if (!card || !card[1] || card === TL.CARDS[0]) return;   // 最初の札は ui.title で出す
  const [at, lines, max] = card;
  ctx.save();
  ctx.font = `bold ${max}px ${SANS}`;
  const wMax = Math.max(...lines.map(s => ctx.measureText(s).width));
  const size = Math.floor(max * Math.min(1, 960 / wMax));
  ctx.font = `bold ${size}px ${SANS}`;
  // 出た瞬間に少しだけ跳ねる
  const pop = 1 + 0.07 * Math.exp(-(t - at) * 16);
  // 猫を目で追う：猫のいる側へ傾き、少し下を見る
  const { k, x } = TL.lookAt(t), side = clamp((x - 540) / 640, -1, 1);
  const j = jolt(t);
  ctx.translate(540 + 70 * side * k + j.dx, 900 + 40 * k);
  ctx.rotate(0.2 * side * k + j.rot);
  ctx.scale(pop, pop);
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const lh = size * 1.25;
  lines.forEach((s, i) => ctx.fillText(s, 0, (i - (lines.length - 1) / 2) * lh));
  ctx.restore();
}

// ============ 猫 ============
// どれも足元の中心が原点。横向きは +x 向き
function shape(ctx, fill, path) {
  ctx.beginPath(); path(); ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = LINE; ctx.lineJoin = 'round'; ctx.stroke();
}
const ell = (ctx, x, y, rx, ry, r = 0) => () => ctx.ellipse(x, y, rx, ry, r, 0, TAU);
function tri(ctx, pts) { return () => { ctx.moveTo(...pts[0]); pts.slice(1).forEach(p => ctx.lineTo(...p)); ctx.closePath(); }; }
function tail(ctx, x0, y0, cx, cy, x1, y1) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = LINE; ctx.lineWidth = 38; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
  ctx.strokeStyle = FUR; ctx.lineWidth = 26; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.stroke();
}
function leg(ctx, x, y, ang, fill) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  shape(ctx, fill, () => ctx.roundRect(-18, -10, 36, 130, 16));
  ctx.restore();
}
function shadow(ctx, rx) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0, rx, 16, 0, 0, TAU); ctx.fill(); }

// 横向きの頭（hx, hy が中心）
function sideHead(ctx, hx, hy, blink) {
  shape(ctx, FUR, tri(ctx, [[hx - 52, hy - 30], [hx - 40, hy - 112], [hx + 2, hy - 62]]));
  shape(ctx, FUR, tri(ctx, [[hx + 8, hy - 66], [hx + 42, hy - 114], [hx + 62, hy - 30]]));
  ctx.fillStyle = PINK; ctx.beginPath(); ctx.moveTo(hx + 18, hy - 64); ctx.lineTo(hx + 40, hy - 96); ctx.lineTo(hx + 50, hy - 50); ctx.fill();
  shape(ctx, FUR, ell(ctx, hx, hy, 76, 70));
  // 額のしま
  ctx.strokeStyle = STRIPE; ctx.lineWidth = 8; ctx.lineCap = 'round';
  [[-20, -58], [0, -62], [20, -58]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(hx + x, hy + y); ctx.lineTo(hx + x + 4, hy + y + 22); ctx.stroke(); });
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.ellipse(hx + 44, hy + 26, 34, 24, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = PINK; ctx.beginPath(); ctx.moveTo(hx + 66, hy + 6); ctx.lineTo(hx + 80, hy + 6); ctx.lineTo(hx + 74, hy + 16); ctx.fill();
  ctx.fillStyle = LINE; ctx.beginPath(); ctx.ellipse(hx + 30, hy - 12, 10, blink ? 2 : 15, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 3;
  [-8, 4, 16].forEach(dy => { ctx.beginPath(); ctx.moveTo(hx + 56, hy + 24); ctx.lineTo(hx + 120, hy + 24 + dy * 1.4); ctx.stroke(); });
}

// 歩く猫（横向き）。p は歩みの位相
function catWalk(ctx, p, sway) {
  shadow(ctx, 170);
  const bob = -6 * Math.abs(Math.sin(p)), a = 0.42 * Math.sin(p), b = -a;
  ctx.save(); ctx.translate(0, bob);
  tail(ctx, -130, -160, -230 + 20 * sway, -170, -210 + 30 * sway, -300);
  // 奥の脚（少し暗く）
  leg(ctx, -95, -120, b, STRIPE); leg(ctx, 95, -120, a, STRIPE);
  ctx.restore();
  leg(ctx, -105, -116 + bob, a, FUR); leg(ctx, 85, -116 + bob, b, FUR);
  ctx.save(); ctx.translate(0, bob);
  shape(ctx, FUR, ell(ctx, 0, -160, 160, 72));
  ctx.strokeStyle = STRIPE; ctx.lineWidth = 12; ctx.lineCap = 'round';
  [-70, -20, 30].forEach(x => { ctx.beginPath(); ctx.moveTo(x, -226); ctx.quadraticCurveTo(x + 14, -195, x + 4, -168); ctx.stroke(); });
  sideHead(ctx, 150, -235 + 4 * Math.sin(p * 2), false);
  ctx.restore();
}

// 座った猫（横向き）
function catSitSide(ctx, sway) {
  shadow(ctx, 140);
  tail(ctx, -70, -18, 40, 10, 130 + 10 * sway, -30 - 20 * Math.abs(sway));
  shape(ctx, FUR, ell(ctx, -40, -95, 95, 95));
  shape(ctx, FUR, ell(ctx, 10, -185, 85, 140, 0.25));
  leg(ctx, 55, -150, 0, FUR); leg(ctx, 25, -150, 0, FUR);
  ctx.strokeStyle = STRIPE; ctx.lineWidth = 12; ctx.lineCap = 'round';
  [-110, -70].forEach(y => { ctx.beginPath(); ctx.moveTo(-110, y - 40); ctx.quadraticCurveTo(-80, y - 20, -60, y); ctx.stroke(); });
  sideHead(ctx, 50, -330, false);
}

// 座った猫（正面）
function catFront(ctx, sway, blink) {
  shadow(ctx, 160);
  tail(ctx, 90, -30, 200 + 20 * sway, -40, 190 + 40 * sway, -180);
  shape(ctx, FUR, ell(ctx, -95, -60, 58, 62)); shape(ctx, FUR, ell(ctx, 95, -60, 58, 62));
  shape(ctx, FUR, ell(ctx, 0, -150, 115, 145));
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.ellipse(0, -150, 58, 90, 0, 0, TAU); ctx.fill();
  shape(ctx, WHITE, ell(ctx, -38, -14, 34, 20)); shape(ctx, WHITE, ell(ctx, 38, -14, 34, 20));
  const hy = -330;
  shape(ctx, FUR, tri(ctx, [[-92, hy - 30], [-78, hy - 130], [-20, hy - 80]]));
  shape(ctx, FUR, tri(ctx, [[92, hy - 30], [78, hy - 130], [20, hy - 80]]));
  ctx.fillStyle = PINK;
  ctx.beginPath(); ctx.moveTo(-74, hy - 60); ctx.lineTo(-74, hy - 106); ctx.lineTo(-40, hy - 78); ctx.fill();
  ctx.beginPath(); ctx.moveTo(74, hy - 60); ctx.lineTo(74, hy - 106); ctx.lineTo(40, hy - 78); ctx.fill();
  shape(ctx, FUR, ell(ctx, 0, hy, 108, 92));
  ctx.strokeStyle = STRIPE; ctx.lineWidth = 9; ctx.lineCap = 'round';
  [-22, 0, 22].forEach(x => { ctx.beginPath(); ctx.moveTo(x, hy - 88); ctx.lineTo(x, hy - 60); ctx.stroke(); });
  ctx.fillStyle = WHITE; ctx.beginPath(); ctx.ellipse(-26, hy + 34, 34, 26, 0, 0, TAU); ctx.ellipse(26, hy + 34, 34, 26, 0, 0, TAU); ctx.fill();
  // 目（まばたき）
  [-44, 44].forEach(x => {
    ctx.fillStyle = LINE; ctx.beginPath(); ctx.ellipse(x, hy - 8, 15, blink ? 2 : 24, 0, 0, TAU); ctx.fill();
    if (!blink) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 5, hy - 16, 6, 0, TAU); ctx.fill(); }
  });
  ctx.fillStyle = PINK; ctx.beginPath(); ctx.moveTo(-12, hy + 16); ctx.lineTo(12, hy + 16); ctx.lineTo(0, hy + 28); ctx.fill();
  ctx.strokeStyle = LINE; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-11, hy + 32, 11, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.arc(11, hy + 32, 11, 0, Math.PI); ctx.stroke();
  ctx.lineWidth = 3;
  [-10, 4, 18].forEach(dy => {
    ctx.beginPath(); ctx.moveTo(-50, hy + 30); ctx.lineTo(-140, hy + 30 + dy * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(50, hy + 30); ctx.lineTo(140, hy + 30 + dy * 1.5); ctx.stroke();
  });
}

const CAT_SCALE = 0.95;
function drawCat(ctx, t) {
  const c = TL.catAt(t);
  if (c.mode === 'none') return;
  const sway = Math.sin(TAU * t / 2.6);
  ctx.save(); ctx.translate(c.x, TL.CAT_Y); ctx.scale(CAT_SCALE, CAT_SCALE);
  if (c.mode === 'walk') { ctx.scale(c.dir, 1); catWalk(ctx, (c.x * c.dir) / 55, sway); }
  else if (c.mode === 'sit') {
    // 腰を下ろす（少しつぶれて戻る）／こちらを向く前半（横幅が縮む）
    const sq = 1 - 0.08 * Math.sin(Math.PI * clamp((t - TL.SIT) / TL.SIT_LEN));
    const turn = 1 - clamp((t - TL.TURN) / (TL.TURN_LEN / 2));
    ctx.scale(-Math.max(0.02, turn), sq); catSitSide(ctx, sway);
  } else {
    const turn = clamp((t - TL.TURN - TL.TURN_LEN / 2) / (TL.TURN_LEN / 2));
    const blink = TL.BLINKS.some(b => t >= b && t < b + 0.15);
    ctx.scale(Math.max(0.02, turn), 1); catFront(ctx, sway, blink);
  }
  ctx.restore();
}

// ============ 小さなボン ============
const PUFFS = (() => { const r = rng(101); return Array.from({ length: 7 }, () => ({ a: r() * TAU, d: 20 + 40 * r(), rise: 70 + 70 * r(), r: 34 + 22 * r() })); })();
function drawBoom(ctx, t) {
  const b = t - TL.BOOM.t;
  if (b < 0 || b > 2.4) return;
  const { x, y } = TL.BOOM;
  // 煙
  PUFFS.forEach(p => {
    const k = sstep(0, 0.4, b), al = 0.75 * (1 - sstep(0.9, 2.3, b));
    ctx.fillStyle = `rgba(120,120,125,${al})`;
    ctx.beginPath(); ctx.arc(x + Math.cos(p.a) * p.d * (0.5 + k), y + Math.sin(p.a) * p.d * 0.6 - p.rise * b, p.r * (0.4 + 0.8 * k + 0.3 * b), 0, TAU); ctx.fill();
  });
  // 光（とげとげ）
  if (b < 0.3) {
    const R = 120 * sstep(0, 0.08, b), al = 1 - sstep(0.12, 0.3, b);
    [['#ffb020', 1], ['#fff070', 0.55]].forEach(([col, s]) => {
      ctx.fillStyle = col; ctx.globalAlpha = al; ctx.beginPath();
      for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, rr = R * s * (i % 2 ? 0.5 : 1); ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  // 「白い画面」なので、共通の周辺減光を消す
  const vig = document.getElementById('vig'); if (vig) vig.style.display = 'none';
  // 最初の札「この動画には」は題名を兼ねる。ui.title を、ほかの札と同じ見た目（黒・150px・中央）にして出す
  Object.assign(ui.el.title.style, { color: '#111', webkitTextStroke: '0', fontSize: '150px', fontWeight: 'bold', top: `${900 - 86}px` });
  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBack(ctx, t);
    drawBoom(ctx, t);
    drawCat(ctx, t);
    drawCard(ctx, t);
    if (t < TL.CARDS[1][0]) ui.title(t, TL.CARDS[0][1][0], { from: -0.3, to: TL.DUR });
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
