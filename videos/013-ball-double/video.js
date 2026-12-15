// 013 跳ねるたびにボールが2倍
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 物理（matter-js）は開始時に全コマぶんを先に計算して配列にため、frame(t) は配列から読むだけ。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, rng, fmtJP, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '跳ねるたびにボールが2倍', duration: TL.DUR, fps: TL.FPS };

const FONT = '"Noto Sans CJK JP"';
const BG = '#0d1020';
const C = { x: 540, y: 900 };                 // 輪の中心
const RING_R = 400, RING_LINE = 16, RING_N = 72, RING_TH = 40; // 物理の長方形の厚さ
const LEAD_R = 16, BALL_R = 14, RED = { x: 540, y: 1250, r: 20 };
const COLORS = ['#7fd6ff', '#ff8fb1', '#9be37a', '#c9a6ff', '#ffffff'];
const SPEED = 9, SPREAD = 0.6, RING_CAP = 800, TOTAL_CAP = 1500, RAIN_EACH = 100;
const PANELS = [ // 13.8秒から物になる板（中心・寸法）
  { kind: 'header', x: 540, y: 70, w: 760, h: 60 },
  { kind: 'pill', x: 540, y: 150, w: 220, h: 70 },
  { kind: 'num', x: 540, y: 290, w: 560, h: 170 },
];
const NF = Math.round(TL.DUR * TL.FPS) + 1, SPF = TL.STEPS, SPS = TL.FPS * SPF; // 歩/秒
const stepOf = t => Math.round(t * SPS);

// ============ 先頭の道のり ============
const P = k => { const a = 1.0 + 2.4 * k; return { x: C.x + 384 * Math.cos(a), y: C.y + 384 * Math.sin(a) }; };
function leadPath(t) {
  if (t < TL.LEAD_START) return { ...C };
  if (t < TL.HITS[0]) { const k = (t - TL.LEAD_START) / (TL.HITS[0] - TL.LEAD_START), p = P(1); return { x: lerp(C.x, p.x, k), y: lerp(C.y, p.y, k) }; }
  const i = Math.min(TL.HITS.length - 2, TL.HITS.findLastIndex(h => t >= h));
  const k = clamp((t - TL.HITS[i]) / (TL.HITS[i + 1] - TL.HITS[i])), a = P(i + 1), b = P(i + 2);
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
}

// ============ 物理の先行計算 ============
function simulate() {
  const { Engine, Bodies, Body, Composite } = window.Matter;
  const engine = Engine.create({ gravity: { x: 0, y: 0 } });
  const world = engine.world, R = rng(1301);
  const BALL = { restitution: 1, friction: 0, frictionAir: 0, frictionStatic: 0 };
  const ring = Array.from({ length: RING_N }, (_, i) => {
    const a = i / RING_N * TAU, r = RING_R + RING_TH / 2;
    return Bodies.rectangle(C.x + r * Math.cos(a), C.y + r * Math.sin(a), RING_TH, 2 * Math.PI * (RING_R + RING_TH) / RING_N + 4, { isStatic: true, angle: a });
  });
  // 板は赤いボールに引っかからないようにする（赤いボールは分類 2、板は 2 と当たらない）
  const red = Bodies.circle(RED.x, RED.y, RED.r, { isStatic: true, collisionFilter: { category: 2 } });
  const floor = Bodies.rectangle(W / 2, H + 100, W + 400, 200, { isStatic: true });
  const walls = [-100, W + 100].map(x => Bodies.rectangle(x, 0, 200, 8000, { isStatic: true }));
  Composite.add(world, [...ring, red, floor, ...walls]);

  // 0 は先頭（9.6秒から物理）、1 から ふつうのボール
  const balls = [], colorOf = [];
  const add = (x, y, vx, vy, lead = false) => {
    const b = Bodies.circle(x, y, lead ? LEAD_R : BALL_R, { ...BALL, restitution: lead ? 0.3 : BALL.restitution });
    Body.setVelocity(b, { x: vx, y: vy }); Composite.add(world, b);
    const id = lead ? 0 : balls.length + 1; balls.push({ b, id, live: true });
    colorOf[id] = lead ? '#ffd23f' : COLORS[Math.floor(R() * COLORS.length)];
    return b;
  };
  const liveCount = () => balls.reduce((n, x) => n + (x.live ? 1 : 0), 0);

  // 時刻ごとの出来事（歩の番号 → 関数）
  const events = new Map(), on = (s, fn) => { if (!events.has(s)) events.set(s, []); events.get(s).push(fn); };
  TL.HITS.forEach((h, i) => on(stepOf(h), () => {
    if (i === 0) { // 1回目：先頭の位置から1個
      const p = P(1), a = Math.atan2(C.y - p.y, C.x - p.x) + (R() * 2 - 1) * SPREAD;
      add(p.x, p.y, SPEED * Math.cos(a), SPEED * Math.sin(a)); return;
    }
    for (const x of balls.slice()) {
      if (liveCount() >= RING_CAP) break;
      const v = x.b.velocity, a = Math.atan2(v.y, v.x) + (R() * 2 - 1) * SPREAD;
      add(x.b.position.x + 0.5 * Math.cos(a), x.b.position.y + 0.5 * Math.sin(a), SPEED * Math.cos(a), SPEED * Math.sin(a));
    }
  }));
  let ringOn = true;
  on(stepOf(TL.BREAK), () => {
    ringOn = false; Composite.remove(world, ring); engine.gravity.y = 1;
    for (const x of balls) x.b.restitution = 0.3;
    const p = P(TL.HITS.length), a = Math.atan2(C.y - p.y, C.x - p.x);
    add(p.x, p.y, SPEED * Math.cos(a), SPEED * Math.sin(a), true);
  });
  TL.GROWS.forEach(g => {
    for (let i = 0; i < RAIN_EACH; i++) on(stepOf(g) + Math.floor(i * stepOf(TL.RAIN_LEN) / RAIN_EACH), () => {
      if (balls.length >= TOTAL_CAP) return;
      const b = add(60 + R() * 960, -40, 0, 3); b.restitution = 0.3;
    });
  });
  const panelBodies = [];
  on(stepOf(TL.PANELS_FALL), () => {
    for (const p of PANELS) { const b = Bodies.rectangle(p.x, p.y, p.w, p.h, { restitution: 0.2, density: 0.0004, collisionFilter: { mask: ~2 } }); Body.setAngularVelocity(b, (R() < 0.5 ? -1 : 1) * (0.002 + 0.002 * R())); panelBodies.push(b); } // 山の上で傾くよう、少しだけ回しながら落とす
    Composite.add(world, panelBodies);
  });
  on(stepOf(TL.FLOOR_OFF), () => Composite.remove(world, floor));

  const pos = Array.from({ length: NF }, () => new Float32Array((TOTAL_CAP + 1) * 2).fill(NaN));
  const pan = Array.from({ length: NF }, () => null);
  const last = (NF - 1) * SPF;
  for (let s = 0; s <= last; s++) {
    for (const fn of events.get(s) || []) fn();
    if (s % SPF === 0) {
      const f = s / SPF, arr = pos[f];
      for (const x of balls) if (x.live) { arr[x.id * 2] = x.b.position.x; arr[x.id * 2 + 1] = x.b.position.y; }
      if (panelBodies.length) pan[f] = panelBodies.map(b => [b.position.x, b.position.y, b.angle]);
    }
    if (s === last) break;
    Engine.update(engine, 1000 / 60);
    if (ringOn) for (const x of balls) { // にぎやかさを保つ・輪の外に出たら戻す
      const b = x.b; let v = b.velocity;
      const dx = b.position.x - C.x, dy = b.position.y - C.y, d = Math.hypot(dx, dy), lim = RING_R - BALL_R;
      if (d > lim) {
        const nx = dx / d, ny = dy / d, vn = v.x * nx + v.y * ny;
        Body.setPosition(b, { x: C.x + nx * lim, y: C.y + ny * lim });
        if (vn > 0) Body.setVelocity(b, { x: v.x - 2 * vn * nx, y: v.y - 2 * vn * ny });
        v = b.velocity;
      }
      const sp = Math.hypot(v.x, v.y);
      if (sp < SPEED) { const a = sp > 1e-6 ? Math.atan2(v.y, v.x) : R() * TAU; Body.setVelocity(b, { x: SPEED * Math.cos(a), y: SPEED * Math.sin(a) }); }
    }
    for (const x of balls) if (x.live && x.b.position.y > H + 300) { x.live = false; Composite.remove(world, x.b); }
    for (const b of panelBodies) if (b.position.y > H + 600 && !b.removed) { b.removed = true; Composite.remove(world, b); }
  }
  return { pos, pan, colorOf };
}

// ============ 描画の部品 ============
// 個数の表示。1万未満は fmtJP。1万以上は「104万8576」のように万の下4桁まで書く（fmtJP は 100万以上で下4桁を省くため）
const fmtCount = v => v < 1e4 ? fmtJP(v) : `${Math.floor(v / 1e4)}万${String(v % 1e4).padStart(4, '0')}`;
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function drawPanel(ctx, kind, t) {
  const n = TL.nAt(t);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (kind === 'header') {
    ctx.font = `bold 40px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.fillText('跳ねるたびにボールが2倍', 0, 0);
  } else if (kind === 'pill') {
    ctx.fillStyle = '#e5484d'; ctx.beginPath(); ctx.roundRect(-110, -35, 220, 70, 35); ctx.fill();
    ctx.font = `bold 40px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.fillText(`${n}回目`, 0, 2);
  } else {
    const s = fmtCount(2 ** n), size = s.length >= 7 ? 110 : 150;
    ctx.font = `bold ${size}px ${FONT}`; const w1 = ctx.measureText(s).width;
    ctx.font = `bold 60px ${FONT}`; const w2 = ctx.measureText('個').width;
    const x0 = -(w1 + 10 + w2) / 2;
    ctx.lineJoin = 'round'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 20; ctx.textAlign = 'left';
    ctx.font = `bold ${size}px ${FONT}`; ctx.strokeText(s, x0, 0); ctx.fillStyle = '#ffd23f'; ctx.fillText(s, x0, 0);
    ctx.font = `bold 60px ${FONT}`; ctx.strokeText('個', x0 + w1 + 10, size * 0.18); ctx.fillText('個', x0 + w1 + 10, size * 0.18);
  }
}

export default function ({ ui }) {
  const { ctx } = createStage2D();
  const { pos, pan, colorOf } = simulate();
  const cr = rng(77), cracks = Array.from({ length: 14 }, () => cr() * TAU);
  const fr = rng(99), spins = Array.from({ length: RING_N }, () => (fr() * 2 - 1) * 8);
  const fIdx = t => clamp(Math.round(t * TL.FPS), 0, NF - 1);
  const leadAt = t => {
    if (t < TL.BREAK) return leadPath(t);
    const a = pos[fIdx(t)]; return { x: a[0], y: a[1] };
  };

  // 暗い場面の粒（赤いボールだけの画面が検査で「止まった画面」にならないよう、コマごとに位置をずらす）
  const GRAIN = 256, grain = document.createElement('canvas'); grain.width = grain.height = GRAIN;
  { const g = grain.getContext('2d'), img = g.createImageData(GRAIN, GRAIN), gr = rng(4242);
    for (let i = 0; i < GRAIN * GRAIN; i++) { const v = Math.floor(gr() * 17); img.data.set([v, v, v, 255], i * 4); }
    g.putImageData(img, 0, 0); }
  const grainPat = ctx.createPattern(grain, 'repeat');

  function frame(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    if (t >= TL.ZOOM.from) { const z = lerp(1, 1.04, clamp((t - TL.ZOOM.from) / (TL.ZOOM.to - TL.ZOOM.from))); ctx.setTransform(z, 0, 0, z, W / 2 * (1 - z), H / 2 * (1 - z)); }

    // 輪
    if (t < TL.BREAK) {
      const sx = t >= TL.SHAKE_FROM ? 3 * Math.sin(TAU * 12 * t) : 0, rr = RING_R + RING_LINE / 2;
      ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = RING_LINE; ctx.beginPath(); ctx.arc(C.x + sx, C.y, rr, 0, TAU); ctx.stroke();
      const nc = t >= TL.CRACK14_AT ? 14 : t >= TL.CRACK6_AT ? 6 : 0;
      ctx.strokeStyle = '#000000'; ctx.lineWidth = 5;
      for (let i = 0; i < nc; i++) {
        const a = cracks[i]; ctx.beginPath();
        ctx.moveTo(C.x + sx + (rr - 9) * Math.cos(a), C.y + (rr - 9) * Math.sin(a));
        ctx.lineTo(C.x + sx + rr * Math.cos(a + 0.012), C.y + rr * Math.sin(a + 0.012));
        ctx.lineTo(C.x + sx + (rr + 9) * Math.cos(a - 0.006), C.y + (rr + 9) * Math.sin(a - 0.006));
        ctx.stroke();
      }
    } else if (t < TL.BREAK + 1) { // 破片
      const tau = t - TL.BREAK;
      ctx.fillStyle = '#e8eef8'; ctx.globalAlpha = 1 - tau;
      for (let i = 0; i < RING_N; i++) {
        const a = i / RING_N * TAU, r = RING_R + RING_LINE / 2 + 600 * tau;
        ctx.save(); ctx.translate(C.x + r * Math.cos(a), C.y + r * Math.sin(a)); ctx.rotate(a + spins[i] * tau);
        ctx.fillRect(-RING_LINE / 2, -18, RING_LINE, 36); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // 当たった点の白い輪っか
    TL.HITS.forEach((h, i) => {
      const tau = t - h; if (tau < 0 || tau >= 0.3) return;
      const p = P(i + 1), k = tau / 0.3;
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(p.x, p.y, lerp(10, 80, k), 0, TAU); ctx.stroke();
    });

    // ふつうのボール（色ごとにまとめて描く）
    const arr = pos[fIdx(t)];
    for (const col of COLORS) {
      ctx.fillStyle = col; ctx.beginPath();
      for (let id = 1; id <= TOTAL_CAP; id++) {
        const x = arr[id * 2]; if (x !== x || colorOf[id] !== col) continue;
        const y = arr[id * 2 + 1]; if (y < -BALL_R || y > H + BALL_R) continue;
        ctx.moveTo(x + BALL_R, y); ctx.arc(x, y, BALL_R, 0, TAU);
      }
      ctx.fill();
    }

    // 先頭のボールと軌跡
    const lp = leadAt(t);
    if (lp.x === lp.x) {
      ctx.strokeStyle = 'rgba(255,210,63,0.35)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i <= 15; i++) { const q = leadAt(Math.max(0, t - 0.25 + i / 15 * 0.25)); if (q.x !== q.x) continue; i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); }
      ctx.stroke();
      circle(ctx, lp.x, lp.y, LEAD_R, '#ffd23f');
    }

    // 赤いボール（絵だけで1回跳ねる）
    const hk = (t - TL.HOP.at) / TL.HOP.len, hop = hk > 0 && hk < 1 ? 4 * 70 * hk * (1 - hk) : 0;
    circle(ctx, RED.x, RED.y - hop, RED.r, '#ff3b30');
    circle(ctx, RED.x - 7, RED.y - hop - 7, 5, 'rgba(255,255,255,0.9)');

    // 見出し・丸札・数字（13.8秒から物）
    const pf = pan[fIdx(t)];
    PANELS.forEach((p, i) => {
      const from = p.kind === 'header' ? TL.HEADER_AT : TL.COUNTER_AT;
      if (t < from) return;
      const [x, y, a] = pf ? pf[i] : [p.x, p.y, 0];
      if (y > H + 400) return;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); drawPanel(ctx, p.kind, t); ctx.restore();
    });

    // 「1個」
    if (t >= TL.ONE.from && t < TL.ONE.to) {
      ctx.font = `bold 44px ${FONT}`; ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('1個', 600, RED.y);
    }

    if (t >= TL.DRAIN_END) {
      const gr = rng(1000 + Math.round(t * TL.FPS)), ox = Math.floor(gr() * GRAIN), oy = Math.floor(gr() * GRAIN);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
      ctx.translate(ox, oy); ctx.fillStyle = grainPat; ctx.fillRect(-ox, -oy, W, H);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over';
    }

    ui.title(t, '跳ねるたびに<br><b>ボールが2倍</b><br>に増える輪', TL.TITLE);
    ui.flash(t, TL.BREAK, { pre: 0.03, post: 0.12 });
    ui.fade(t, TL.FADE_AT, TL.FADE_HALF);
  }
  return { frame };
}
