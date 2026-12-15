// 044 のコースと物理。video.js（ブラウザ、window.Matter）と audio.mjs（node、matter-js）の両方から呼ぶ。
// 物理は1歩ずつ進める計算なので、全コマぶんを先に計算して配列にためる。絵と音はこの配列を読むだけ。
import * as TL from './timeline.js';
import { rng, sstep } from '../../lib/util.js';

export const BALL_R = 30;
export const NF = Math.round(TL.DUR * TL.FPS) + 1;
const SPF = TL.STEPS, SPS = TL.FPS * SPF;
const stepOf = t => Math.round(t * SPS);

// ============ コース（世界の座標、px。1〜2つ目は +y が下、3つ目は +x が下） ============
// seg: 板（両端・厚さ・種類）、peg: 丸い物、cup: 受け皿（中心 x、底の y、内のり、深さ）
export const CUP_IN = 72, CUP_D = 64, CUP_WALL = 16;
export const CUP1 = { x: 540, floor: 3350 }, CUP2 = { x: 540, floor: 6690 };
export const SPRING = { x: 540, y: 4300, w: 460, h: 30 };
export const WHEEL = { x: 540, y: 2250, R: 230, n: 6, w: 24, omega: 1.5 };
export const FIELD = { x0: 1250, x1: 3300, yc: 6720, half: 420 }; // 3つ目（横の重力）の部品が並ぶ範囲
export const BLUE0 = { x: -260, y: 4590 };

export function course() {
  const segs = [], pegs = [];
  const seg = (x1, y1, x2, y2, th = 40, kind = 'wood') => segs.push({ x1, y1, x2, y2, th, kind });
  // ---- 1つ目：坂 → くぎ → 水車 → じょうご ----
  seg(60, -400, 60, 3000, 30, 'rail'); seg(1020, -400, 1020, 3000, 30, 'rail');
  seg(70, 300, 720, 640);                      // 坂
  for (let i = 0; i < 7; i++) {                // くぎの列
    const odd = i % 2, y = 860 + i * 130;
    for (let j = 0; j < (odd ? 5 : 6); j++) pegs.push({ x: 200 + j * 136 + (odd ? 68 : 0), y, r: 14, kind: 'peg' });
  }
  seg(70, 1880, 420, 2010); seg(1010, 1880, 660, 2010); // 水車の上で真ん中へ寄せる
  seg(70, 2620, 494, 2930); seg(1010, 2620, 586, 2930); // じょうご
  seg(494, 2930, 494, 3070, 20); seg(586, 2930, 586, 3070, 20);
  // ---- 2つ目：ばね → 2回通る → 青と並走 ----
  seg(290, 3480, 290, 4360, 30, 'rail'); seg(790, 3480, 790, 4250, 30, 'rail');
  for (const [x, y] of [[420, 3760], [660, 3760], [540, 3960]]) pegs.push({ x, y, r: 26, kind: 'bumper' });
  seg(290, 4480, 720, 4620);                   // 右の道へ寄せる板
  seg(120, 4780, 120, 6300, 30, 'rail'); seg(960, 4520, 960, 6300, 30, 'rail');
  seg(540, 4700, 540, 6280, 20, 'rail');       // 仕切り
  seg(-330, 4600, 125, 4760);                  // 青いボールの出てくる管（下の板）
  seg(-330, 4450, 125, 4610, 20, 'rail');      // 管の上の板
  for (const y of [4900, 5080]) for (const x of y === 4900 ? [240, 420] : [330]) { pegs.push({ x, y, r: 16, kind: 'peg' }); pegs.push({ x: 1080 - x, y, r: 16, kind: 'peg' }); }
  for (let i = 0; i < 4; i++) {                // 左右の道のジグザグの棚（左右対称）
    const y = 5280 + i * 250, [xa, xb] = i % 2 ? [525, 215] : [135, 440];
    seg(xa, y, xb, y + 100, 30); seg(1080 - xa, y, 1080 - xb, y + 100, 30);
  }
  seg(120, 6300, 470, 6480, 50); seg(960, 6300, 610, 6480, 50); // 合流のじょうご
  seg(495, 6470, 495, 6530, 20); seg(585, 6470, 585, 6530, 20); // 受け皿の真上へ落とす短い筒
  // ---- 3つ目：重力が横。くぎはかっぱ巻き、板は皿 ----
  const { x0, x1, yc, half } = FIELD;
  seg(1000, yc - half, x1 + 200, yc - half, 34, 'rail'); seg(1000, yc + half, x1 + 200, yc + half, 34, 'rail');
  const R = rng(4401);
  let col = 0;
  for (let x = x0; x < x1; x += 300, col++) {
    if (col % 2 === 0) for (const dy of [-300, 0, 300]) pegs.push({ x: x + (R() - 0.5) * 40, y: yc + dy + (col % 4 ? 150 : 0) - 75 + (R() - 0.5) * 40, r: 44, kind: 'maki' });
    else for (const dy of [-170, 170]) {
      const a = (dy < 0 ? 1 : -1) * 0.45, L = 230, cx = x, cy = yc + dy;
      // 重力 +x に対して傾いた皿（中心から ±L/2）
      seg(cx - Math.sin(a) * L / 2, cy - Math.cos(a) * L / 2, cx + Math.sin(a) * L / 2, cy + Math.cos(a) * L / 2, 22, 'plate');
    }
  }
  return { segs, pegs };
}

// 受け皿の壁（底は別。1つ目は底が抜けるので）
function cupBodies(Bodies, c, opts) {
  const xl = c.x - CUP_IN / 2 - CUP_WALL / 2, xr = c.x + CUP_IN / 2 + CUP_WALL / 2, h = CUP_D + CUP_WALL, yc = c.floor - CUP_D / 2 + CUP_WALL / 2;
  const walls = [Bodies.rectangle(xl, yc, CUP_WALL, h, opts), Bodies.rectangle(xr, yc, CUP_WALL, h, opts)];
  const floor = Bodies.rectangle(c.x, c.floor + CUP_WALL / 2, CUP_IN + 2 * CUP_WALL, CUP_WALL, opts);
  return { walls, floor };
}

// ============ 物理の先行計算 ============
export function simulate(Matter) {
  const { Engine, Bodies, Body, Composite, Events } = Matter;
  const engine = Engine.create({ gravity: { x: 0, y: 1, scale: 0.003 } });
  engine.positionIterations = 10; engine.velocityIterations = 8;
  const world = engine.world;
  const { segs, pegs } = course();
  const ST = (len, extra = {}) => ({ isStatic: true, friction: 0.02, restitution: 0.35, plugin: { len }, ...extra });
  for (const s of segs) {
    const L = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
    Composite.add(world, Bodies.rectangle((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, L, s.th, ST(L, { angle: Math.atan2(s.y2 - s.y1, s.x2 - s.x1), chamfer: { radius: Math.min(s.th / 2 - 1, 10) } })));
  }
  for (const p of pegs) Composite.add(world, Bodies.circle(p.x, p.y, p.r, ST(p.r * 2, { restitution: p.kind === 'bumper' ? 0.7 : 0.45 })));
  // 水車：真ん中の丸と羽根。毎歩、角度を時刻から決める
  const W = WHEEL, wparts = [Bodies.circle(W.x, W.y, 40)];
  for (let i = 0; i < W.n; i++) { const a = i / W.n * Math.PI * 2, m = W.R / 2 + 20; wparts.push(Bodies.rectangle(W.x + Math.cos(a) * m, W.y + Math.sin(a) * m, W.R - 40, W.w, { angle: a })); }
  const wheel = Body.create({ parts: wparts, isStatic: true, friction: 0.05, restitution: 0.3, plugin: { len: W.R } });
  Composite.add(world, wheel);
  // 受け皿
  const c1 = cupBodies(Bodies, CUP1, ST(CUP_IN)), c2 = cupBodies(Bodies, CUP2, ST(CUP_IN, { plugin: { len: CUP_IN, cup2: true } }));
  Composite.add(world, [...c1.walls, c1.floor, ...c2.walls, c2.floor]);
  // ばね
  const pad = Bodies.rectangle(SPRING.x, SPRING.y + SPRING.h / 2, SPRING.w, SPRING.h, ST(SPRING.w, { plugin: { len: SPRING.w, spring: true } }));
  Composite.add(world, pad);
  // ボール
  const BALL = { restitution: 0.4, friction: 0.02, frictionAir: 0.01, density: 0.002 };
  const red = Bodies.circle(160, 300 - BALL_R - 20, BALL_R, BALL), blue = Bodies.circle(BLUE0.x, BLUE0.y, BALL_R, BALL);
  Body.setStatic(red, true); Body.setStatic(blue, true); // 作ってから止める（作るときに止めると、動かしたとき質量が壊れる）
  Composite.add(world, [red, blue]);

  const ev = { enter1: null, spring: null, padAway: null, enter2: null, rim: null, empty: null, stop3: null, hits: [] };
  let t = 0;
  Events.on(engine, 'collisionStart', e => {
    for (const pr of e.pairs) {
      const a = pr.bodyA.parent, b = pr.bodyB.parent;
      for (const [ball, who, o] of [[a, 'red', b], [b, 'red', a], [a, 'blue', b], [b, 'blue', a]]) {
        if (ball !== (who === 'red' ? red : blue)) continue;
        const n = pr.collision.normal, ov = o.velocity || { x: 0, y: 0 };
        const vn = Math.abs((ball.velocity.x - ov.x) * n.x + (ball.velocity.y - ov.y) * n.y);
        if (who === 'red' && o.plugin.spring && ev.spring === null) { ev.spring = t; Body.setVelocity(red, { x: -0.6, y: -40 }); }
        if (who === 'red' && ev.rim === null && ev.enter2 !== null && (o === blue || o.plugin.cup2)) { ev.rim = t; Body.setVelocity(red, { x: 5, y: -3.5 }); }
        const len = o === blue || o === red ? BALL_R * 2 : o.plugin.len;
        if (vn > 1.2 && len) ev.hits.push({ t, len, who, v: vn });
      }
    }
  });

  const red_ = new Float32Array(NF * 2), blue_ = new Float32Array(NF * 2);
  const last = (NF - 1) * SPF;
  let floor1 = true, blueStill = false;
  for (let s = 0; s <= last; s++) {
    t = s / SPS;
    if (s === stepOf(TL.RED_GO)) Body.setStatic(red, false);
    if (s === stepOf(TL.BLUE_GO)) { Body.setStatic(blue, false); Body.setVelocity(blue, { x: 3, y: 0 }); }
    if (ev.enter1 === null && red.position.y > CUP1.floor - CUP_D && Math.abs(red.position.x - CUP1.x) < CUP_IN / 2) ev.enter1 = t;
    if (floor1 && s === stepOf(TL.OPEN1)) { floor1 = false; Composite.remove(world, c1.floor); }
    if (ev.spring !== null) { // ばねは1回打ったら横へ引っこむ
      const k = sstep(ev.spring + 0.5, ev.spring + 0.9, t); if (k > 0 && ev.padAway === null) ev.padAway = t;
      Body.setPosition(pad, { x: SPRING.x + 560 * k, y: SPRING.y + SPRING.h / 2 });
    }
    if (ev.enter2 === null && blue.position.y > CUP2.floor - CUP_D && Math.abs(blue.position.x - CUP2.x) < CUP_IN / 2) ev.enter2 = t;
    if (!blueStill && ev.enter2 !== null && t > ev.enter2 + 0.35) { blueStill = true; Body.setStatic(blue, true); Body.setPosition(blue, { x: CUP2.x, y: CUP2.floor - BALL_R }); }
    if (s === stepOf(TL.GRAV)) { engine.gravity.x = 1; engine.gravity.y = 0; Body.setVelocity(red, { x: red.velocity.x, y: red.velocity.y * 0.3 }); red.frictionAir = 0.012; }
    if (ev.empty === null && red.position.x > FIELD.x1 + 250) { ev.empty = t; red.frictionAir = 0.015; } // 何もない空間に出た
    if (s === stepOf(TL.BRAKE)) red.frictionAir = 0.06;
    if (s === stepOf(TL.GOAL3)) { Body.setStatic(red, true); ev.stop3 = { x: red.position.x, y: red.position.y }; }
    Body.setAngle(wheel, W.omega * t, true);
    if (s % SPF === 0) { const f = s / SPF; red_[f * 2] = red.position.x; red_[f * 2 + 1] = red.position.y; blue_[f * 2] = blue.position.x; blue_[f * 2 + 1] = blue.position.y; }
    if (s === last) break;
    Engine.update(engine, 1000 / 60);
  }
  return { red: red_, blue: blue_, ev };
}
