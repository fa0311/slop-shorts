// 006 もしも満員電車が本当に「もう一歩奥へ」詰め続けたら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも満員電車が本当に「もう一歩奥へ」詰め続けたら', duration: TL.DUR, fps: TL.FPS };

const SANS = '"Noto Sans CJK JP", sans-serif';
const frac = x => x - Math.floor(x);
const deg = d => d * Math.PI / 180;
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

// 2D の px 位置を ui.bubble に渡すための入れ物（ui.bubble は three の Vector3 と cam を受け取るため）
const at2d = (x, y) => ({ clone: () => ({ project: () => ({ x: x / (W / 2) - 1, y: 1 - y / (H / 2) }) }) });

// ============ ホーム ============
const COL = { sky: '#cfe3f2', floor: '#8a8f98', line: '#f5c400', under: '#5b6068', body: '#d8dde3', stripe: '#2bb673', door: '#9aa3ad', doorShut: '#6b737d', glass: '#2c3642' };
const PCOL = ['#e5484d', '#2f7df6', '#22b573', '#f5b301', '#9b59b6'];
const CAR = { x0: 90, x1: 990, y0: 620, y1: 1050, r: 28, cx: 540 };
const STRIPE = { y0: 900, y1: 960 };
const WIN = { w: 150, h: 150, y: 680 };
const DOOR = { w: 110, h: 330 };
// 窓4枚とドア2枚を「窓・ドア・窓・窓・ドア・窓」の順に等間隔で並べる（台本に並びの指定がないため）
const PARTS = (() => {
  const seq = ['w', 'd', 'w', 'w', 'd', 'w'], used = 4 * WIN.w + 2 * DOOR.w, gap = (CAR.x1 - CAR.x0 - used) / (seq.length + 1);
  let x = CAR.x0 + gap; const wins = [], doors = [];
  for (const s of seq) { if (s === 'w') { wins.push(x); x += WIN.w + gap; } else { doors.push(x); x += DOOR.w + gap; } }
  return { wins, doors };
})();
const INNER = { x0: 120, x1: 960, y0: 670, y1: 1030 };
const SIGN = { x: 540, y: 648, w: 220, h: 56 };
const STAFF = { x: 150, y: 1180, head: 34, bodyW: 70, bodyH: 130, hatW: 80, hatH: 24, arm: 95 };
const BUBBLE_STAFF_POS = [280, 1000];       // 駅員の頭上。x=150 だと吹き出しが画面の左にはみ出すため右へずらした
const QUEUE = { n: 40, r: 12, from: [W + 20, 1170], to: [700, 1000] };
const BOARD = { x: 540, y: 520, w: 620, h: 80 };

const PCOLORS = (() => { const r = rng(6); return Array.from({ length: TL.PASSENGERS.drawCap }, () => PCOL[Math.floor(r() * PCOL.length)]); })();
// ひび：各窓に白い線5本（中心付近の1点から放射）
const CRACKS = (() => { const r = rng(61); return PARTS.wins.map(() => { const c = [20 + r() * 110, 20 + r() * 110]; return { c, lines: Array.from({ length: 5 }, (_, k) => { const a = TAU * (k + r() * 0.6) / 5, l = 50 + r() * 70; return [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l]; }) }; }); })();

// 車両の状態 { sx: 幅の倍率, dx: 横の移動, n: 回数, doors: ドアの色, doorsOnTop }
function drawCar(ctx, st) {
  const base = ctx.getTransform();
  const carT = () => { ctx.setTransform(base); ctx.translate(CAR.cx + st.dx, 0); ctx.scale(st.sx, 1); ctx.translate(-CAR.cx, 0); };
  carT();
  rrect(ctx, CAR.x0, CAR.y0, CAR.x1 - CAR.x0, CAR.y1 - CAR.y0, CAR.r); ctx.fillStyle = COL.body; ctx.fill();
  ctx.fillStyle = COL.stripe; ctx.fillRect(CAR.x0, STRIPE.y0, CAR.x1 - CAR.x0, STRIPE.y1 - STRIPE.y0);
  const doors = () => { ctx.fillStyle = st.doorColor; for (const x of PARTS.doors) ctx.fillRect(x, CAR.y1 - DOOR.h, DOOR.w, DOOR.h); };
  if (!st.doorsOnTop) doors();
  ctx.fillStyle = COL.glass; for (const x of PARTS.wins) ctx.fillRect(x, WIN.y, WIN.w, WIN.h);
  // 乗客：窓（n≥8 は車両全体）で切り抜く
  ctx.save();
  ctx.beginPath();
  if (st.n >= TL.CAR.fullFrom) ctx.roundRect(CAR.x0, CAR.y0, CAR.x1 - CAR.x0, CAR.y1 - CAR.y0, CAR.r);
  else for (const x of PARTS.wins) ctx.rect(x, WIN.y, WIN.w, WIN.h);
  ctx.clip();
  ctx.setTransform(base);
  drawPassengers(ctx, st);
  ctx.restore();
  carT();
  if (st.doorsOnTop) doors();
  if (st.n >= TL.CAR.crackFrom) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    PARTS.wins.forEach((x, i) => { const { c, lines } = CRACKS[i]; ctx.beginPath(); for (const [ex, ey] of lines) { ctx.moveTo(x + c[0], WIN.y + c[1]); ctx.lineTo(x + ex, WIN.y + ey); } ctx.stroke(); });
  }
  ctx.setTransform(base);
  // 行き先表示（字が横に伸びないよう、幅の倍率はかけない）
  const sx = SIGN.x + st.dx;
  ctx.fillStyle = '#000'; ctx.fillRect(sx - SIGN.w / 2, SIGN.y - SIGN.h / 2, SIGN.w, SIGN.h);
  ctx.fillStyle = '#ff9a1f'; ctx.font = `bold 36px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('各停　奥', sx, SIGN.y + 2);
}

// 車内に格子状に敷き詰める。半径 = 格子の間隔×0.45。丸は幅の倍率で伸ばさず、位置だけ車両に合わせる
function drawPassengers(ctx, st) {
  const N = Math.min(TL.PASSENGERS.base * 2 ** st.n, TL.PASSENGERS.drawCap);
  const x0 = CAR.cx + (INNER.x0 - CAR.cx) * st.sx + st.dx, w = (INNER.x1 - INNER.x0) * st.sx, h = INNER.y1 - INNER.y0;
  const s = Math.sqrt(w * h / N), cols = Math.max(1, Math.round(w / s)), rows = Math.ceil(N / cols);
  const gx = w / cols, gy = h / rows, r = 0.45 * Math.min(gx, gy);
  for (let i = 0; i < N; i++) {
    const c = i % cols, rr = Math.floor(i / cols);
    circle(ctx, x0 + (c + 0.5) * gx, INNER.y0 + (rr + 0.5) * gy, r, PCOLORS[i]);
  }
}

function drawStaff(ctx, t, pose) {
  const { x, y } = STAFF, top = y - STAFF.bodyH / 2, hy = top - STAFF.head + 2, sh = [x + 18, top + 22];
  // 腕（体の後ろに描く）
  ctx.strokeStyle = '#1d2a4d'; ctx.lineWidth = 18; ctx.lineCap = 'round';
  let end;
  if (pose.salute) end = [x + 24, hy - 14];
  else if (pose.down) end = [sh[0] + 10, sh[1] + STAFF.arm];
  else { const a = deg(-40 - pose.swing); end = [sh[0] + Math.cos(a) * STAFF.arm, sh[1] + Math.sin(a) * STAFF.arm]; }
  ctx.beginPath(); ctx.moveTo(sh[0], sh[1]); ctx.lineTo(end[0], end[1]); ctx.stroke();
  circle(ctx, end[0], end[1], 11, '#f1c9a5');
  rrect(ctx, x - STAFF.bodyW / 2, top, STAFF.bodyW, STAFF.bodyH, 22); ctx.fillStyle = '#1d2a4d'; ctx.fill();
  circle(ctx, x, hy, STAFF.head, '#f1c9a5');
  // 目（向きを見せるため。右を向くときは右へ寄せる）
  const ex = pose.right ? 12 : 0;
  circle(ctx, x - 11 + ex, hy + 4, 4, '#222'); circle(ctx, x + 11 + ex, hy + 4, 4, '#222');
  ctx.fillStyle = '#1d2a4d'; ctx.fillRect(x - STAFF.hatW / 2, hy - STAFF.head - STAFF.hatH + 10, STAFF.hatW, STAFF.hatH);
}

// 腕の振り：時刻 at から 0.2秒で 20度動いて戻る
const swingAt = (t, times) => { let a = 0; for (const s of times) { const k = (t - s) / TL.ARM.swing; if (k >= 0 && k < 1) a = TL.ARM.deg * Math.sin(Math.PI * k); } return a; };

function drawPlatform(ctx) {
  ctx.fillStyle = COL.sky; ctx.fillRect(0, 0, W, H);
}
function drawFloor(ctx) {
  ctx.fillStyle = COL.floor; ctx.fillRect(0, 1050, W, 250);
  ctx.fillStyle = COL.line; ctx.fillRect(0, 1070 - 7, W, 14);
  ctx.fillStyle = COL.under; ctx.fillRect(0, 1300, W, H - 1300);
}

function drawQueue(ctx, t, n) {
  const sp = 0.5 + 0.25 * n;
  for (let i = 0; i < QUEUE.n; i++) {
    const p = frac(t * sp + i / QUEUE.n);
    circle(ctx, lerp(QUEUE.from[0], QUEUE.to[0], p), lerp(QUEUE.from[1], QUEUE.to[1], p), QUEUE.r, PCOL[i % PCOL.length]);
  }
}

function sceneHome(ctx, t) {
  const n = TL.stepN(t);
  const sx = n >= TL.CAR.widthFrom ? Math.min(1 + TL.CAR.widthPer * n, TL.CAR.widthMax) : 1;
  const shake = n >= TL.CAR.shakeFrom ? TL.CAR.shakeAmp * Math.sin(TAU * TL.CAR.shakeHz * t) : 0;
  drawPlatform(ctx);
  drawCar(ctx, { sx, dx: shake, n, doorColor: COL.door, doorsOnTop: false });
  drawFloor(ctx);
  drawQueue(ctx, t, n);
  drawStaff(ctx, t, { swing: swingAt(t, TL.STEP_T) });
}

function sceneEnding(ctx, t) {
  drawPlatform(ctx);
  if (t < TL.SCENE.empty) {
    const dx = t >= TL.SCENE.depart ? TL.DEPART.k * (t - TL.SCENE.depart) ** 2 : 0;
    drawCar(ctx, { sx: TL.CAR.widthMax, dx, n: TL.N_MAX, doorColor: t >= TL.SCENE.doors ? COL.doorShut : COL.body, doorsOnTop: true });
  }
  drawFloor(ctx);
  if (t >= TL.BOARD_AT) {
    ctx.fillStyle = '#000'; ctx.fillRect(BOARD.x - BOARD.w / 2, BOARD.y - BOARD.h / 2, BOARD.w, BOARD.h);
    ctx.fillStyle = '#ff9a1f'; ctx.font = `bold 40px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('次の電車：空いてます', BOARD.x, BOARD.y + 2);
  }
  const salute = t >= TL.SCENE.doors && t < TL.SCENE.depart;
  drawStaff(ctx, t, { swing: swingAt(t, [TL.ARM_WAVE_END]), salute, down: t >= TL.SCENE.empty, right: t >= TL.SCENE.empty });
}

// ============ 街（真上） ============
const CITY_CAR = [540, 900];
const BLOCK = { size: 40, step: 60 };
const BLOCKS = (() => { const b = []; for (let y = 0; y < H; y += BLOCK.step) for (let x = 0; x < W; x += BLOCK.step) b.push([x + 10, y + 10]); return b; })();
// 流れの直線12本：画面の端から車両へ
const FLOW_LINES = Array.from({ length: TL.CITY.lines }, (_, k) => {
  const a = TAU * (k + 0.5) / TL.CITY.lines, dx = Math.cos(a), dy = Math.sin(a);
  const L = Math.min(dx > 0 ? (W - CITY_CAR[0]) / dx : dx < 0 ? -CITY_CAR[0] / dx : 1e9, dy > 0 ? (H - CITY_CAR[1]) / dy : dy < 0 ? -CITY_CAR[1] / dy : 1e9);
  return [CITY_CAR[0] + dx * L, CITY_CAR[1] + dy * L];
});
const FLOW_PH = (() => { const r = rng(12); return Array.from({ length: TL.CITY.flow }, () => r()); })();

function sceneCity(ctx, t) {
  ctx.fillStyle = '#101826'; ctx.fillRect(0, 0, W, H);
  const rad = TL.CITY.r * (TL.stepNCont(t) - TL.CITY.n0);
  for (const [x, y] of BLOCKS) {
    ctx.fillStyle = '#1c2a44'; ctx.fillRect(x, y, BLOCK.size, BLOCK.size);
    const cx = x + BLOCK.size / 2, cy = y + BLOCK.size / 2;
    if (Math.hypot(cx - CITY_CAR[0], cy - CITY_CAR[1]) < rad) continue;
    ctx.fillStyle = '#ffd23f';
    for (const [ox, oy] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) { ctx.beginPath(); ctx.arc(cx + ox, cy + oy, 3, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = '#e8eef8';
  for (let i = 0; i < TL.CITY.flow; i++) {
    const [sx, sy] = FLOW_LINES[i % TL.CITY.lines], p = frac(t * TL.CITY.speed + FLOW_PH[i]);
    ctx.beginPath(); ctx.arc(lerp(sx, CITY_CAR[0], p), lerp(sy, CITY_CAR[1], p), 4, 0, TAU); ctx.fill();
  }
  rrect(ctx, CITY_CAR[0] - 30, CITY_CAR[1] - 10, 60, 20, 6); ctx.fillStyle = '#fff'; ctx.fill();
}

// ============ 地球 ============
const EARTH = { x: 540, y: 880, r: 380 };
const JAPAN = [700, 760];
const STARS = (() => { const r = rng(21); return Array.from({ length: 300 }, () => [r() * W, r() * H, 1 + r() * 1.5]); })();
const LANDS = (() => { const r = rng(22); return Array.from({ length: 7 }, () => { const a = r() * TAU, d = r() * EARTH.r * 0.75; return [EARTH.x + Math.cos(a) * d, EARTH.y + Math.sin(a) * d, 50 + r() * 90, 30 + r() * 60, r() * Math.PI]; }); })();
// 明かり300個。日本から遠いものほど早く消える（12.4〜13.2秒）
const LIGHTS = (() => {
  const r = rng(23), list = Array.from({ length: 300 }, () => { const a = r() * TAU, d = Math.sqrt(r()) * (EARTH.r - 12); return [EARTH.x + Math.cos(a) * d, EARTH.y + Math.sin(a) * d]; });
  const dist = list.map(([x, y]) => Math.hypot(x - JAPAN[0], y - JAPAN[1])), dmax = Math.max(...dist);
  return list.map((p, i) => [p[0], p[1], TL.SCENE.earth + (TL.SCENE.earthCalm - TL.SCENE.earth) * (1 - dist[i] / dmax)]);
})();
// 弧16本：地球の各所から日本へ
const ARCS = (() => { const r = rng(24); return Array.from({ length: 16 }, (_, k) => {
  const a = TAU * (k + r() * 0.5) / 16, d = EARTH.r * (0.55 + r() * 0.35), s = [EARTH.x + Math.cos(a) * d, EARTH.y + Math.sin(a) * d];
  const m = [(s[0] + JAPAN[0]) / 2, (s[1] + JAPAN[1]) / 2], ox = m[0] - EARTH.x, oy = m[1] - EARTH.y, ol = Math.hypot(ox, oy) || 1;
  return [s, [m[0] + ox / ol * 160, m[1] + oy / ol * 160]];
}); })();
const bez = (s, c, e, p) => [(1 - p) ** 2 * s[0] + 2 * (1 - p) * p * c[0] + p * p * e[0], (1 - p) ** 2 * s[1] + 2 * (1 - p) * p * c[1] + p * p * e[1]];

function sceneEarth(ctx, t) {
  ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff'; for (const [x, y, r] of STARS) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  circle(ctx, EARTH.x, EARTH.y, EARTH.r, '#2a6fdb');
  ctx.save(); ctx.beginPath(); ctx.arc(EARTH.x, EARTH.y, EARTH.r, 0, TAU); ctx.clip();
  ctx.fillStyle = '#3aa35b'; for (const [x, y, rx, ry, rot] of LANDS) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#ffd23f';
  for (const [x, y, off] of LIGHTS) if (t < off) { ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
  if (t < TL.SCENE.earthCalm) {
    ctx.fillStyle = '#e8eef8';
    for (const [s, c] of ARCS) for (let j = 0; j < 30; j++) { const [x, y] = bez(s, c, JAPAN, frac(t * TL.CITY.speed + j / 30)); ctx.beginPath(); ctx.arc(x, y, 4, 0, TAU); ctx.fill(); }
  }
  circle(ctx, JAPAN[0], JAPAN[1], 9, '#fff');
}

const COUNTER_W = 720;   // 数字の欄に使ってよい幅（px）

function zoomAt(t) {
  const s = TL.ZOOM.spans.find(([f, e]) => t >= f && t < e);
  return s ? lerp(1, s[2], (t - s[0]) / (s[1] - s[0])) : 1;
}

export default function ({ ui }) {
  const { ctx } = createStage2D();

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const z = zoomAt(t), [zx, zy] = TL.ZOOM.center;
    ctx.translate(zx, zy); ctx.scale(z, z); ctx.translate(-zx, -zy);
    if (t < TL.SCENE.city) sceneHome(ctx, t);
    else if (t < TL.SCENE.earth) sceneCity(ctx, t);
    else if (t < TL.SCENE.ending) sceneEarth(ctx, t);
    else sceneEnding(ctx, t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    ui.title(t, 'もしも満員電車が<br><b>本当にもう一歩奥へ</b><br>詰め続けたら', TL.TITLE);
    ui.header(t, '本当に「もう一歩奥へ」詰め続けたら', TL.HEADER);
    if (t >= TL.COUNTER.from && t < TL.COUNTER.to) {
      const n = TL.stepN(t), all = n >= TL.N_MAX;
      ui.counter(t, { pill: `${n}歩目`, label: '乗客', num: all ? '81億' : fmtJP(TL.passengers(n)), unit: all ? '人（全員）' : '人', color: n >= TL.COUNTER.redFrom ? '#ff4d4d' : '#ffe033', popAt: TL.STEP_T[n - 1] });
      // 「50億3316万」のような長い数字が画面からはみ出さないよう、文字数に応じて小さくする
      const num = ui.el.counter.querySelector('.num');
      num.style.fontSize = Math.min(parseFloat(num.style.fontSize), Math.floor(COUNTER_W / num.textContent.length)) + 'px';
    }
    ui.bubble(t, TL.BUBBLE_STAFF, at2d(...BUBBLE_STAFF_POS), null, 0);
    const cb = TL.BUBBLE_CAR.find(([f, e]) => t >= f && t < e);
    if (cb) ui.bubble(t, [cb], at2d(...cb[3]), null, 1);
    ui.stamp(t, TL.STAMPS);
    ui.note(t, ...TL.NOTE);
    ui.big(t, TL.BIG);
    for (const f of TL.FLASHES) ui.flash(t, f);
    ui.fade(t, TL.FADE.at, TL.FADE.half);
    ui.fade(t, TL.END_FADE.at, TL.END_FADE.half);
  }
  return { frame };
}
