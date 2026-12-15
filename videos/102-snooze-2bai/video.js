// 102 もしも目覚ましがスヌーズのたびに2倍うるさくなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも目覚ましがスヌーズのたびに2倍うるさくなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, R, CUT, DUR } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const C = hex => new THREE.Color(hex);
const P = V3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(), Mx = new THREE.Matrix4();

// ============ 手と腕（043 から写した） ============
function makeHand(skin) {
  const g = new THREE.Group(), m = M(skin, { roughness: 0.7 });
  const palm = mesh(new RoundedBoxGeometry(0.09, 0.3, 0.32, 3, 0.04), m); palm.position.z = 0.16; g.add(palm);
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.042, 0.16, 4, 8), m); f.rotation.x = Math.PI / 2; f.position.set(0, -0.11 + i * 0.073, 0.42 - Math.abs(i - 1.5) * 0.02); g.add(f); }
  const th = mesh(new THREE.CapsuleGeometry(0.045, 0.14, 4, 8), m); th.rotation.x = Math.PI / 2 - 0.7; th.position.set(0, 0.19, 0.14); g.add(th);
  g.scale.set(2.0, 1.3, 1.3);
  return g;
}
function makeArm(color) {
  const g = new THREE.Group();
  const a = mesh(new THREE.CapsuleGeometry(0.13, 1, 6, 12), M(color)); a.rotation.x = Math.PI / 2; g.add(a);
  return { g, a };
}
function placeArm(arm, from, to) {
  arm.g.position.copy(from); arm.g.up.set(0, 1, 0); arm.g.lookAt(to);
  const L = from.distanceTo(to); arm.a.scale.set(1, Math.max(0.05, (L - 0.1) / 1.26), 1); arm.a.position.z = L / 2;
}
function placeHand(h, wrist, dir, up) { h.position.copy(wrist); h.up.copy(up); h.lookAt(wrist.clone().add(dir)); }

// ============ 目覚まし時計（043 から写した。原点は本体の中心、文字盤が +z） ============
function makeClock() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const red = M(0xe5484d, { roughness: 0.35, metalness: 0.2 }), gold = M(0xd9b25a, { roughness: 0.3, metalness: 0.7 });
  const shell = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 40), red); shell.rotation.x = Math.PI / 2; body.add(shell);
  const faceT = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#fbf7ea'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, TAU); c.fill();
    c.fillStyle = '#222'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.beginPath(); c.arc(w / 2 + Math.sin(a) * 100, w / 2 - Math.cos(a) * 100, i % 3 ? 6 : 11, 0, TAU); c.fill(); }
  });
  const faceM = new THREE.MeshStandardMaterial({ map: faceT, roughness: 0.5 });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.25, 40), faceM); face.position.z = 0.101; body.add(face);
  const handM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.01), handM); hh.geometry.translate(0, 0.065, 0); hh.rotation.z = -7 / 12 * TAU; hh.position.z = 0.106; body.add(hh);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.01), handM); mh.geometry.translate(0, 0.1, 0); mh.position.z = 0.108; body.add(mh);
  const rim = mesh(new THREE.TorusGeometry(0.26, 0.025, 8, 40), gold); rim.position.z = 0.1; body.add(rim);
  const bells = [-1, 1].map(s => { const b = mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, TAU, 0, Math.PI / 2), gold); b.position.set(s * 0.17, 0.3, 0); b.rotation.z = -s * 0.5; body.add(b); return { b, s, base: b.position.clone(), rz: b.rotation.z }; });
  const post = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), gold); post.position.y = 0.36; body.add(post);
  const hammer = new THREE.Group(); hammer.position.y = 0.3; body.add(hammer);
  const hb = mesh(new THREE.SphereGeometry(0.035, 10, 8), gold); hb.position.y = 0.14; hammer.add(hb);
  for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 8), gold); l.position.set(s * 0.17, -0.31, 0); l.rotation.z = s * 0.4; body.add(l); }
  return { g, body, red, gold, faceM, hammer, bells };
}

// ============ 猫（023 から写した。前が +x） ============
const FUR = 0xe8913a, STRIPE = '#b8611f';
function stripeTex(vertical) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = STRIPE;
    for (let i = 0; i < 7; i++) { const p = (i + 0.3) / 7; if (vertical) g.fillRect(p * w, 0, w * 0.055, h); else g.fillRect(0, p * h, w, h * 0.055); }
  });
}
function makeCat() {
  const g = new THREE.Group();
  const furM = M(0xffffff, { map: stripeTex(false), roughness: 0.85 });
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), furM); body.rotation.z = Math.PI / 2; body.scale.set(0.95, 1, 1); g.add(body);
  const head = new THREE.Group(); head.position.set(0.5, 0.18, 0); g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 28, 20), plainM); skull.position.set(0.18, 0.08, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), whiteM); muzzle.position.set(0.4, -0.02, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.5, 0.04, 0); head.add(nose);
  const eyeM = M(0x1a1a12, { roughness: 0.2 }), eyes = [];
  for (const z of [-0.15, 0.15]) {
    const e = new THREE.Group(); e.position.set(0.42, 0.14, z); head.add(e); eyes.push(e);
    const ball = mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM, false); ball.scale.set(0.6, 1.2, 1); e.add(ball);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), plainM); ear.position.set(0.14, 0.38, z * 1.05); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.2, 0.36, z * 1.05); inn.rotation.set(z * -2, 0, -0.15); head.add(inn);
  }
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.12, 0), V3(-0.98, 0.35, 0), V3(-0.92, 0.6, 0)]);
  const tail = mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), M(0xffffff, { map: stripeTex(true), roughness: 0.85 })); g.add(tail);
  const legs = [];
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const p = new THREE.Group(); p.position.set(x, -0.2, z); g.add(p); legs.push(p);
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), plainM); l.position.y = -0.18; p.add(l);
    const pw = mesh(new THREE.SphereGeometry(0.1, 12, 8), whiteM); pw.position.set(0.03, -0.4, 0); pw.scale.set(1.2, 0.8, 1); p.add(pw);
  }
  return { g, head, eyes, legs };
}

// ============ 鳥（066 から写した。前が +x） ============
function wing(w, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -w * 0.35, 0, 0, w * 0.35, w, 0, w * 0.1], 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
}
function makeBird() {
  const g = new THREE.Group(), c = 0x15182a, bm = new THREE.MeshBasicMaterial({ color: c });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), bm); body.scale.set(1.8, 0.8, 0.8); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), bm); head.position.set(0.3, 0.06, 0); g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), bm); tail.rotation.z = Math.PI / 2; tail.position.set(-0.38, 0, 0); g.add(tail);
  const ws = [1, -1].map(s => { const p = new THREE.Group(); const m = wing(0.75, c); m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; p.add(m); g.add(p); return { p, s }; });
  return { g, flap(a) { for (const { p, s } of ws) p.rotation.x = -s * a; } };
}

// ============ ベッドまわり（部屋と落ちで共通） ============
// ベッドは z 方向に長い。枕が奥（-z）、足が手前（+z）。枕元の台は左（-x）
const BED = { x: 0, z: -0.2, len: 3.6, wid: 1.9, top: 0.62 };
const STAND = V3(-1.55, 0, -1.55), CLOCK_P = V3(-1.5, 1.52, -1.6), CLOCK_S = 1.6;
function makeBedSet(scene) {
  const bedM = M(0x8a5a36, { roughness: 0.6 });
  const frame = box(BED.wid + 0.1, 0.4, BED.len, bedM); frame.position.set(BED.x, 0.22, BED.z); scene.add(frame);
  const headB = box(BED.wid + 0.1, 1.5, 0.15, bedM); headB.position.set(BED.x, 0.75, BED.z - BED.len / 2); scene.add(headB);
  const mat = mesh(new RoundedBoxGeometry(BED.wid, 0.22, BED.len - 0.1, 3, 0.08), M(0xf6f3ec, { roughness: 0.9 })); mat.position.set(BED.x, 0.52, BED.z); scene.add(mat);
  const pillow = mesh(new RoundedBoxGeometry(1.3, 0.26, 0.75, 3, 0.12), M(0xffffff, { roughness: 0.9 })); pillow.position.set(BED.x, 0.74, -1.55); pillow.rotation.x = 0.25; scene.add(pillow);
  const quiltT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#3f7fd0'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fb0ea'; for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) { g.beginPath(); g.arc(x + 16, y + 16, 11, 0, TAU); g.fill(); } }, [2, 3]);
  const quilt = mesh(new RoundedBoxGeometry(BED.wid + 0.25, 0.62, 2.75, 4, 0.28), M(0xffffff, { map: quiltT, roughness: 0.95 })); quilt.position.set(BED.x, 0.92, 0.15); scene.add(quilt);
  // 人物（腰を軸に寝かせる。頭が奥）
  const pivot = new THREE.Group(); pivot.position.set(BED.x, 0.7, -0.2); scene.add(pivot);
  const man = makeFigure({ shirt: 0xf2c14e }); man.stool.visible = false; man.g.position.y = -1.0; man.g.scale.setScalar(0.85); pivot.add(man.g);
  const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI / 2.1), M(0x3a2a20, { roughness: 0.8 })); hair.position.y = 0.06; hair.rotation.x = -0.35; man.head.add(hair);
  man.armR.visible = man.armL.visible = false;
  const arm = makeArm(0xf2c14e), hand = makeHand(0xffd9b3); scene.add(arm.g, hand);
  // 台と時計とコップ
  const table = box(0.85, 0.9, 0.85, bedM); table.position.set(STAND.x, 0.45, STAND.z); scene.add(table);
  const drawer = box(0.6, 0.06, 0.02, M(0x5e3b22)); drawer.position.set(STAND.x, 0.6, STAND.z + 0.43); scene.add(drawer);
  const clock = makeClock(); clock.g.position.copy(CLOCK_P); clock.g.scale.setScalar(CLOCK_S); clock.g.rotation.y = 0.45; scene.add(clock.g);
  const glass = new THREE.Group(); glass.position.set(-1.8, 0.9, -1.15); glass.scale.setScalar(1.5); scene.add(glass);
  const drops = Array.from({ length: 6 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: 0x7fc8ff, roughness: 0.1 })); glass.add(d); return d; });
  const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.42, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xdff3ff, transparent: true, opacity: 0.35, roughness: 0.05, side: THREE.DoubleSide })); gl.position.y = 0.21; glass.add(gl);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.115, 0.28, 24), new THREE.MeshStandardMaterial({ color: 0x5fb6ff, transparent: true, opacity: 0.75, roughness: 0.1 })); water.position.y = 0.15; glass.add(water);
  const surf = new THREE.Mesh(new THREE.CircleGeometry(0.135, 24), new THREE.MeshStandardMaterial({ color: 0x9fd6ff, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide })); surf.rotation.x = -Math.PI / 2; surf.position.y = 0.29; glass.add(surf);
  // 音の輪（時計から広がる）
  const ringM = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: C(0xfff1a0).multiplyScalar(1.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const rings = ringM.map(m => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 8, 64), m); scene.add(r); return r; });

  // 寝姿（sit=0）から起き上がり（sit=1）
  function pose(t, sit, eyesOpen) {
    pivot.rotation.x = lerp(-Math.PI / 2 + 0.3, -0.05, sit);
    pivot.position.set(BED.x, lerp(0.7, 0.62, sit), lerp(-0.2, -0.6, sit));
    man.head.rotation.x = lerp(0.35, 0, sit);
    const breathe = 0.02 * Math.sin(t * 2.2) * (1 - sit);
    man.body.scale.set(1 + breathe, 1, 1 + breathe);
    man.eyes.forEach(e => e.scale.set(1 + 0.25 * eyesOpen, lerp(0.12, 1.35, eyesOpen), 1));
    man.mouth.scale.set(1, lerp(0.35, 0.9, eyesOpen), 0.4);
    quilt.scale.set(1, lerp(1, 0.75, sit), 1); quilt.position.set(BED.x, lerp(0.92, 0.82, sit), lerp(0.15, 0.4, sit));
  }
  // 手が時計を止める。k は -1（出ていない）か、たたく時刻からの秒数。reach は手を伸ばす秒数
  const rest = V3(-0.55, 0.95, -0.6), top = V3(-1.35, 2.6, -1.25), hit = V3(-1.5, 2.2, -1.55);
  function slap(k, reach) {
    let wrist = null;
    if (k > -reach && k < 0.4) {
      if (k < 0) { const a = 1 - (-k / reach); wrist = a < 0.65 ? lerpV(rest, top, sstep(0, 0.65, a)) : lerpV(top, hit, ((a - 0.65) / 0.35) ** 2); }
      else if (k < 0.12) wrist = hit.clone();
      else wrist = lerpV(hit, rest, sstep(0.12, 0.4, k));
    }
    arm.g.visible = hand.visible = !!wrist;
    if (wrist) { placeArm(arm, V3(-0.45, 0.95, -0.85), wrist); placeHand(hand, wrist, V3(-0.2, -1, -0.15).normalize(), V3(0, 0, -1)); }
    return k >= 0 && k < 0.4 ? Math.exp(-k * 12) : 0;
  }
  // 鳴っている時計と音の輪。level は 0〜1（うるささの目安）
  function ring(t, on, since, level, cam) {
    const sh = on ? Math.sin(TAU * 14 * t) : 0;
    clock.body.rotation.z = (0.1 + 0.15 * level) * sh; clock.body.position.y = on ? (0.03 + 0.06 * level) * Math.abs(sh) : 0;
    clock.hammer.rotation.z = 0.6 * sh;
    rings.forEach((r, j) => {
      const a = on ? ((since / 0.36 + j / 3) % 1) : 0;
      r.position.copy(CLOCK_P).add(V3(0, 0.15, 0.1)); r.quaternion.copy(cam.quaternion);
      r.scale.setScalar(on ? (0.45 + a * (0.9 + 2.6 * level)) : 0.001);
      ringM[j].opacity = on ? 0.65 * (1 - a) : 0;
    });
  }
  const anchor = () => man.head.getWorldPosition(V3()).add(V3(0, 0.75, 0.2));
  return { man, pivot, quilt, clock, glass, drops, water, surf, gl, table, pose, slap, ring, anchor };
}

// ============ 場面1: 部屋（1〜12回目） ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x30406e);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.55, sun: 1.1, pos: [3, 10, 8], range: 7, env: 0.35 });
  const lamp = new THREE.PointLight(0xffd9a8, 10, 14, 1.4); lamp.position.set(0.5, 3.8, 1.5); scene.add(lamp);
  const RW = 2.7, RH = 4.6, WZ = -2.3;
  const wallM = M(0xe9dcc6, { roughness: 0.9 });
  // 奥の壁：窓2つとドアの穴を残して箱で組む
  const holes = [[-0.85, 0.85, 1.55, 3.25], [-2.45, -1.15, 1.85, 3.25], [1.25, 2.45, 0, 3.1]];
  const xs = [-RW, ...holes.flatMap(h => [h[0], h[1]]).sort((a, b) => a - b), RW];
  for (let i = 0; i < xs.length - 1; i++) {
    const x0 = xs[i], x1 = xs[i + 1], hole = holes.find(h => Math.abs(h[0] - x0) < 1e-6);
    const piece = (y0, y1) => { if (y1 - y0 < 0.01) return; const m = box(x1 - x0, y1 - y0, 0.2, wallM); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WZ - 0.1); scene.add(m); };
    if (hole) { piece(0, hole[2]); piece(hole[3], RH); } else piece(0, RH);
  }
  for (const s of [-1, 1]) { const m = mesh(new THREE.PlaneGeometry(14, RH), wallM, false); m.position.set(s * RW, RH / 2, 4.7); m.rotation.y = -s * Math.PI / 2; scene.add(m); }
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a7774d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5f3b'; g.lineWidth = 4; for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [3, 7]);
  const floor = mesh(new THREE.PlaneGeometry(2 * RW, 14), M(0xffffff, { map: wood, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.001, 4.7); scene.add(floor);
  const rug = mesh(new THREE.CircleGeometry(1.1, 40), M(0xc95f5f, { roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(1.6, 0.01, 1.8); scene.add(rug);
  // 窓枠
  const frameM = M(0x6b4a2f, { roughness: 0.6 });
  for (const [x0, x1, y0, y1] of holes.slice(0, 2)) {
    for (const [w, h, x, y] of [[x1 - x0 + 0.2, 0.12, (x0 + x1) / 2, y1 + 0.06], [x1 - x0 + 0.2, 0.12, (x0 + x1) / 2, y0 - 0.06], [0.1, y1 - y0, x0 - 0.05, (y0 + y1) / 2], [0.1, y1 - y0, x1 + 0.05, (y0 + y1) / 2], [0.07, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2]]) { const f = box(w, h, 0.28, frameM); f.position.set(x, y, WZ); scene.add(f); }
  }
  // ドア枠と開いたドア、廊下
  for (const [w, h, x, y] of [[0.12, 3.1, 1.19, 1.55], [0.12, 3.1, 2.51, 1.55], [1.44, 0.12, 1.85, 3.16]]) { const f = box(w, h, 0.3, frameM); f.position.set(x, y, WZ); scene.add(f); }
  const door = box(1.2, 3.05, 0.08, M(0xb98a5a)); door.geometry.translate(0.6, 0, 0); door.position.set(1.25, 1.53, WZ - 0.15); door.rotation.y = 1.9; scene.add(door);
  const hallM = M(0xcbbfa8, { roughness: 0.9 });
  const hallBack = box(4, RH, 0.2, hallM); hallBack.position.set(1.85, RH / 2, -5.2); scene.add(hallBack);
  const hallFloor = mesh(new THREE.PlaneGeometry(4, 3), M(0x8f6a45), false); hallFloor.rotation.x = -Math.PI / 2; hallFloor.position.set(1.85, 0.002, -3.8); scene.add(hallFloor);
  const hallLamp = new THREE.PointLight(0xfff0d0, 6, 6, 1.5); hallLamp.position.set(1.85, 3.5, -3.6); scene.add(hallLamp);
  // 窓の外（明け方の町の影）
  const outT = canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1d2b5a'); gr.addColorStop(0.7, '#6a6fa8'); gr.addColorStop(1, '#f0a77a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rng(5); g.fillStyle = '#1a1f3a'; let x = 0; while (x < w) { const bw = 40 + r() * 90, bh = 60 + r() * 160; g.fillRect(x, h - bh, bw, bh); g.fillStyle = '#ffd98a'; for (let k = 0; k < 4; k++) if (r() < 0.4) g.fillRect(x + 8 + r() * (bw - 20), h - bh + 12 + r() * (bh - 30), 8, 10); g.fillStyle = '#1a1f3a'; x += bw + 4; }
  });
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(30, 15), new THREE.MeshBasicMaterial({ map: outT })); outside.position.set(0, 4.5, -14); scene.add(outside);
  // 窓ガラス（9回目に割れる）
  const paneM = new THREE.MeshStandardMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1 });
  const panes = holes.slice(0, 2).map(([x0, x1, y0, y1]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), paneM); p.position.set((x0 + x1) / 2, (y0 + y1) / 2, WZ); scene.add(p); return p; });
  const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
  const shines = holes.slice(0, 2).map(([x0, x1, y0, y1]) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.08, (y1 - y0) * 0.7), shineM); p.position.set(x0 + (x1 - x0) * 0.3, (y0 + y1) / 2, WZ + 0.01); p.rotation.z = -0.6; scene.add(p); return p; });
  const NS = 170, sr = rng(31);
  const shardGeo = new THREE.BufferGeometry(); shardGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.16, 0, -0.12, -0.1, 0, 0.13, -0.07, 0], 3)); shardGeo.computeVertexNormals();
  const shards = new THREE.InstancedMesh(shardGeo, new THREE.MeshStandardMaterial({ color: 0xe6f6ff, emissive: 0x6a8aa8, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), NS); shards.frustumCulled = false; scene.add(shards);
  const sh = Array.from({ length: NS }, () => { const hk = holes[sr() < 0.6 ? 0 : 1]; return { p: V3(lerp(hk[0], hk[1], sr()), lerp(hk[2], hk[3], sr()), WZ), v: V3((sr() - 0.5) * 4, 1 + sr() * 3, 3 + sr() * 6), sp: [sr() * 14, sr() * 14, sr() * 14], s: 0.6 + sr() * 1.4 }; });
  // カーテン
  const curM = M(0x7fa7c9, { roughness: 0.95 });
  const curtains = [];
  for (const [x0, x1] of [[-0.85, 0.85], [-2.45, -1.15]]) for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.32, 2.2, 0.08), curM); c.geometry.translate(0, -1.1, 0); const x = s < 0 ? x0 - 0.12 : x1 + 0.12; c.position.set(x, 3.6, WZ + 0.25); scene.add(c); curtains.push({ c, x }); }

  const set = makeBedSet(scene);
  // 猫（ふとんの足元で寝ている）
  const cat = makeCat(); scene.add(cat.g);
  // 家族（6回目に入口へ）
  const fam = [[0x3c6e47, 0.86, V3(2.0, 0, -2.55), 0x2b2b2b], [0xe86a92, 0.8, V3(1.5, 0, -1.95), 0x5a3020], [0xffa83a, 0.62, V3(2.05, 0, -1.45), 0x3a2a20]].map(([shirt, s, pos, hairC], i) => {
    const f = makeFigure({ shirt, standing: true }); f.g.scale.setScalar(s); scene.add(f.g);
    const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI / 2.1), M(hairC, { roughness: 0.8 })); hair.position.y = 0.06; hair.rotation.x = -0.35; f.head.add(hair);
    return { f, pos, delay: [0.12, 0, 0.06][i] };
  });

  const camA = V3(-0.3, 4.9, 3.4), lookA = V3(-0.55, 0.95, -1.05);
  const camB = V3(0.15, 5.6, 6.3), lookB = V3(0.05, 1.35, -1.35);
  const camC = V3(0.0, 6.6, 8.6), lookC = V3(0.0, 1.7, -1.3);
  function update(t) {
    const n = TL.snoozeAt(t);
    // ---- 鳴る・止める ----
    let on = false, since = 0, lv = 0, squash = 0;
    if (t >= TL.R0 && t < TL.H0) { on = true; since = t - TL.R0; }
    for (let k = 1; k <= TL.ROOM_N; k++) { const r0 = R[k - 1], h = TL.slapT(k); if (t >= r0 && t < h) { on = true; since = t - r0; lv = Math.min(1, k / 12); } }
    // 手（いちばん新しくたたいた／たたこうとしている回）
    let k = -1, reach = 0.3;
    for (let i = 0; i <= TL.ROOM_N; i++) { const h = TL.slapT(i), g = i === 0 ? 0.8 : Math.min(0.32, 0.5 * (h - R[i - 1])); if (t > h - g) { k = t - h; reach = g; } }
    squash = set.slap(k, reach);
    set.ring(t, on, since, lv, cam);
    set.clock.body.scale.set(1 + 0.12 * squash, 1 - 0.2 * squash, 1);
    set.pose(t, 0, 0);
    // ---- 3回目：コップの水、猫 ----
    const shakeAmp = on ? (n >= 3 ? 0.25 + 0.04 * n : 0.04 * n) : 0;
    set.surf.rotation.set(-Math.PI / 2 + shakeAmp * 0.6 * Math.sin(TAU * 7 * t), 0, shakeAmp * 0.5 * Math.sin(TAU * 5 * t + 1));
    set.surf.position.y = 0.29 + (on ? shakeAmp * 0.06 * Math.sin(TAU * 9 * t) : 0);
    set.glass.position.set(-1.8 + (on ? 0.012 * n * Math.sin(TAU * 13 * t) : 0), 0.9 + (on && n >= 6 ? 0.03 * Math.abs(Math.sin(TAU * 11 * t)) : 0), -1.15);
    set.drops.forEach((d, i) => { const a = ((t * 2.6 + i / 6) % 1), go = on && n >= 3; d.visible = go; d.position.set(0.09 * Math.cos(i * 2.1) * (1 + a), 0.3 + 0.55 * a - 0.9 * a * a, 0.09 * Math.sin(i * 2.1) * (1 + a)); });
    const ct = t - TL.stepT(3);
    const catHome = V3(0.3, 1.43, 0.95), CS = 0.75;
    if (ct < 0) {
      cat.g.position.copy(catHome); cat.g.rotation.set(0, -1.2, 0); cat.legs.forEach(l => { l.rotation.z = 0; }); cat.eyes.forEach(e => e.scale.set(1, 0.15, 1)); cat.g.scale.set(CS, CS * 0.8, CS);
    } else {
      cat.eyes.forEach(e => e.scale.setScalar(1.7));
      // 真上に跳び上がって、右手前へ走って逃げる
      const b = V3(2.9, 0.33, 2.4);
      if (ct < 0.5) { const u = ct / 0.5; cat.g.position.copy(catHome); cat.g.position.y += 1.6 * Math.sin(Math.PI * u); cat.g.rotation.set(0, -1.2, 0.3 * Math.sin(Math.PI * u)); cat.g.scale.set(CS, CS * (1 + 0.25 * Math.sin(Math.PI * u)), CS); cat.legs.forEach((l, i) => { l.rotation.z = (i < 2 ? -0.8 : 0.8) * Math.sin(Math.PI * u); }); }
      else { const u = clamp((ct - 0.5) / 0.55); cat.g.position.lerpVectors(catHome, b, u); cat.g.position.y += 0.6 * Math.sin(Math.PI * Math.min(1, u * 2)) + 0.1 * Math.abs(Math.sin(ct * 22)); cat.g.rotation.set(0, Math.atan2(-(b.z - catHome.z), b.x - catHome.x), 0); cat.g.scale.setScalar(CS); cat.legs.forEach((l, i) => { l.rotation.z = 0.9 * Math.sin(ct * 24 + (i % 2) * Math.PI); }); }
      cat.g.visible = ct < 1.2;
    }
    // ---- 6回目：家族が入口に ----
    fam.forEach(({ f, pos, delay }, i) => {
      const ft = t - TL.stepT(6) - delay;
      if (ft < 0) { f.g.visible = false; return; }
      f.g.visible = true;
      const u = sstep(0, 0.35, ft);
      f.g.position.set(pos.x, 0.05 * Math.abs(Math.sin(ft * 20)) * (1 - u), lerp(-4.2, pos.z, u));
      const up = sstep(0.1, 0.35, ft);
      f.armR.rotation.set(-0.35 * up, 0, (Math.PI + 0.15) * up); f.armL.rotation.set(-0.35 * up, 0, -(Math.PI + 0.15) * up);
      f.eyes.forEach(e => e.scale.set(1.3, 0.25, 1)); f.mouth.scale.set(2.2, 2.2, 0.4);
      const jolt = on ? 0.04 * Math.sin(TAU * 9 * t + i) : 0;
      f.inner.rotation.set(-0.12 * sstep(TL.stepT(9), TL.stepT(9) + 0.2, t) + jolt, 0, 0.05 * Math.sin(t * 5 + i));
    });
    // ---- 9回目：窓ガラスが全部割れる ----
    const gt = t - TL.stepT(9);
    panes.forEach(p => { p.visible = gt < 0; }); shines.forEach(p => { p.visible = gt < 0; });
    sh.forEach((s, i) => {
      if (gt < 0) { Mx.makeScale(0, 0, 0); shards.setMatrixAt(i, Mx); return; }
      P.copy(s.p).addScaledVector(s.v, gt); P.y += -4.9 * gt * gt; if (P.y < 0.03) P.y = 0.03;
      Q.setFromEuler(E.set(s.sp[0] * gt, s.sp[1] * gt, s.sp[2] * gt)); Mx.compose(P, Q, S.setScalar(s.s)); shards.setMatrixAt(i, Mx);
    });
    shards.instanceMatrix.needsUpdate = true;
    curtains.forEach(({ c, x }, i) => { const blow = sstep(TL.stepT(9), TL.stepT(9) + 0.25, t); c.rotation.x = -1.2 * blow + (blow > 0 && on ? 0.15 * Math.sin(TAU * 6 * t + i) : 0); c.rotation.z = 0.1 * blow * Math.sin(t * 7 + i); });
    // ---- カメラ ----
    const kB = sstep(TL.stepT(6), TL.stepT(6) + 0.5, t), kC = sstep(TL.stepT(9), TL.stepT(9) + 0.55, t);
    const push = 0.25 * sstep(0, TL.stepT(6), t);
    const cp = lerpV(lerpV(camA, lookA, push * 0.2), camB, kB).lerp(camC, kC), lk = lerpV(lookA, lookB, kB).lerp(lookC, kC);
    const shk = on ? 0.006 + 0.011 * n : 0.004;
    cp.x += shk * Math.sin(t * 53); cp.y += shk * Math.sin(t * 61 + 1);
    cam.position.copy(cp); cam.lookAt(lk);
  }
  const samples = t => (t > TL.stepT(9) - 0.1 ? 10 : 6);
  return { scene, cam, update, samples, bloom: () => 0.22, anchors: { hero: set.anchor } };
}

// ============ 場面2: 町の上空（13〜23回目） ============
function buildTown(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c1433);
  scene.fog = new THREE.Fog(0x0c1433, 400, 1400);
  const cam = new THREE.PerspectiveCamera(46, W / H, 1, 5000);
  scene.add(new THREE.HemisphereLight(0x8aa0ff, 0x202030, 0.6));
  const moon = new THREE.DirectionalLight(0xc8d2ff, 1.4); moon.position.set(-60, 120, 40); scene.add(moon);
  const SP = 4.2, NG = 22;
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#2b3550'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5a3a'; g.fillRect(30, 30, 196, 196); g.strokeStyle = '#4a5370'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }, [2 * NG + 1, 2 * NG + 1]);
  const ground = mesh(new THREE.PlaneGeometry((2 * NG + 1) * SP, (2 * NG + 1) * SP), M(0xffffff, { map: groundT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const far = mesh(new THREE.PlaneGeometry(8000, 8000), M(0x1d2a2a, { roughness: 1 }), false); far.rotation.x = -Math.PI / 2; far.position.y = -0.2; scene.add(far);
  const r = rng(17), hs = [];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) {
    if (ix === 0 && iz === 0) continue;
    const x = ix * SP + (r() - 0.5) * 0.6, z = iz * SP + (r() - 0.5) * 0.6, d = Math.hypot(x, z);
    if (d > NG * SP) continue;
    hs.push({ x, z, d, ry: (r() < 0.5 ? 0 : Math.PI / 2), h: 1.4 + r() * 1.2, roof: [0x7a3b2e, 0x3d4f73, 0x55606b, 0x6b4a2f][Math.floor(r() * 4)] });
  }
  const N = hs.length, D = new THREE.Object3D(), col = new THREE.Color();
  const bodyIM = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1, 2.6), M(0xffffff, { roughness: 0.9 }), N);
  const roofGeo = new THREE.ConeGeometry(2.05, 1.3, 4); roofGeo.rotateY(Math.PI / 4); roofGeo.translate(0, 0.65, 0);
  const roofIM = new THREE.InstancedMesh(roofGeo, M(0xffffff, { roughness: 0.8 }), N);
  const winT = canvasTex(64, 32, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(8, 8, 18, 16); g.fillRect(38, 8, 18, 16); });
  const winIM = new THREE.InstancedMesh(new THREE.BoxGeometry(2.64, 0.8, 2.64), new THREE.MeshBasicMaterial({ map: winT, color: C(0xffc860).multiplyScalar(2.0), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N);
  const poolT = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const poolGeo = new THREE.PlaneGeometry(7, 7); poolGeo.rotateX(-Math.PI / 2);
  const poolIM = new THREE.InstancedMesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolT, color: C(0xffd080).multiplyScalar(1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), N);
  for (const m of [bodyIM, roofIM, winIM, poolIM]) { m.frustumCulled = false; scene.add(m); }
  hs.forEach((h, i) => {
    D.position.set(h.x, h.h / 2, h.z); D.rotation.set(0, h.ry, 0); D.scale.set(1, h.h, 1); D.updateMatrix(); bodyIM.setMatrixAt(i, D.matrix);
    bodyIM.setColorAt(i, col.setHex(0xb8b2a6));
    D.position.set(h.x, h.h, h.z); D.scale.set(1, 1, 1); D.updateMatrix(); roofIM.setMatrixAt(i, D.matrix); roofIM.setColorAt(i, col.setHex(h.roof));
    h.th = CUT.town + Math.log(Math.max(h.d, 4.01) / 4) / TL.LK;
  });
  // 主人公の家（赤い屋根、いつも明るい）
  const home = new THREE.Group(); scene.add(home);
  const hb = mesh(new THREE.BoxGeometry(3.6, 2.4, 3.6), M(0xf3ead8)); hb.position.y = 1.2; home.add(hb);
  const hr = mesh(new THREE.ConeGeometry(2.8, 1.8, 4), M(0xd83a2e)); hr.rotation.y = Math.PI / 4; hr.position.y = 3.3; home.add(hr);
  const hw = new THREE.Mesh(new THREE.BoxGeometry(3.64, 1.1, 3.64), new THREE.MeshBasicMaterial({ map: winT, color: C(0xffe090).multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); hw.position.y = 1.3; home.add(hw);
  // 音の輪（地面を走る白い輪）と、明かりの前線
  const pulseM = [0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const pulses = pulseM.map(m => { const p = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 128), m); p.rotation.x = -Math.PI / 2; p.position.y = 3; scene.add(p); return p; });
  const frontM = new THREE.MeshBasicMaterial({ color: C(0xffb050).multiplyScalar(2.5), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const front = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 160), frontM); front.rotation.x = -Math.PI / 2; front.position.y = 2.5; scene.add(front);
  // 雲（18回目に音の輪で丸く吹き飛ぶ）
  const CY = 95, NC = 900, cr = rng(23);
  const cloudIM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a7088 }), NC); cloudIM.frustumCulled = false; scene.add(cloudIM);
  const cl = Array.from({ length: NC }, () => { const rr = Math.sqrt(cr()) * 520, a = cr() * TAU; return { rr, a, y: CY + (cr() - 0.5) * 10, s: [10 + cr() * 14, 4 + cr() * 4, 10 + cr() * 14], k: 0.85 + cr() * 0.3 }; });
  const cloudRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 160), new THREE.MeshBasicMaterial({ color: C(0xffffff).multiplyScalar(2.2), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); cloudRing.rotation.x = -Math.PI / 2; cloudRing.position.y = CY + 2; scene.add(cloudRing);
  // 鳥の群れ（雲の上を飛んでいて、輪が来ると向きを変える）
  const br = rng(41), birds = Array.from({ length: 26 }, () => { const b = makeBird(); b.g.scale.setScalar(15); scene.add(b.g); return { b, p: V3(-230 + br() * 120, CY + 20 + br() * 15, -140 + br() * 110), ph: br() * TAU }; });

  function update(t) {
    const L = TL.LR(t), t18 = TL.stepT(18);
    hs.forEach((h, i) => {
      const on = t >= h.th, u = on ? clamp((t - h.th) / 0.15) : 0;
      D.position.set(h.x, h.h / 2 + 0.05, h.z); D.rotation.set(0, h.ry, 0); D.scale.setScalar(u * 1.0 + 0.0001); D.scale.y = (h.h * 0.8) * u + 0.0001; D.updateMatrix(); winIM.setMatrixAt(i, D.matrix);
      D.position.set(h.x, 0.05, h.z); D.rotation.set(0, 0, 0); D.scale.setScalar(u + 0.0001); D.updateMatrix(); poolIM.setMatrixAt(i, D.matrix);
    });
    winIM.instanceMatrix.needsUpdate = true; poolIM.instanceMatrix.needsUpdate = true;
    front.scale.setScalar(L); frontM.opacity = 0.85 * (1 - sstep(70, 90, L));
    // 音の輪：直近の4回分
    pulses.forEach((p, j) => {
      const idx = TL.snoozeAt(t) - 1 - j;
      if (idx < 12 || idx > 22) { pulseM[j].opacity = 0; return; }
      const a = t - R[idx]; p.scale.setScalar(4 + a * (90 + 50 * (idx - 12))); pulseM[j].opacity = 0.45 * Math.exp(-a * 2.6);
    });
    // 雲
    const cIn = sstep(TL.R[16], t18 - 0.05, t), C_ = t >= t18 ? TL.CR(t) : 0;
    cl.forEach((c, i) => {
      let rr = c.rr; if (C_ > rr) rr = C_ * (1 + 0.08 * (c.k - 0.85));
      const pushed = C_ > c.rr ? 1 : 0;
      P.set(Math.cos(c.a) * rr, c.y + pushed * 4, Math.sin(c.a) * rr);
      Q.identity(); S.set(c.s[0] * (1 - 0.35 * pushed), c.s[1], c.s[2] * (1 - 0.35 * pushed)).multiplyScalar(cIn + 0.0001);
      Mx.compose(P, Q, S); cloudIM.setMatrixAt(i, Mx);
    });
    cloudIM.instanceMatrix.needsUpdate = true;
    cloudRing.visible = t >= t18; cloudRing.scale.setScalar(Math.max(1, C_)); cloudRing.material.opacity = 0.9 * (1 - sstep(t18 + 1.2, t18 + 1.8, t));
    birds.forEach(({ b, p, ph }, i) => {
      const v = 55, tt = t - CUT.town;
      const pos = p.clone().add(V3(v * tt, 0, 0));
      let dir = V3(1, 0, 0);
      const hitR = Math.hypot(pos.x, pos.z);
      if (t >= t18 && C_ > hitR - 15) {
        // 輪が届いた時刻を解く
        const th = t18 + Math.log(Math.max(hitR - 15, 12) / 12) / TL.CK, ht = Math.max(0, t - th);
        const hp = p.clone().add(V3(v * (th - CUT.town), 0, 0)), out = V3(hp.x, 0, hp.z).normalize();
        const turn = sstep(0, 0.35, ht);
        dir = V3(1, 0, 0).lerp(out, turn).normalize();
        pos.copy(hp).addScaledVector(V3(1, 0, 0), v * Math.min(ht, 0.15)).addScaledVector(out, v * 1.6 * Math.max(0, ht - 0.1));
      }
      b.g.position.copy(pos); b.g.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
      b.flap(0.8 * Math.sin(TAU * 4 * t + ph));
      b.g.visible = t > TL.R[16];
    });
    // カメラ：明かりの輪が画面幅の8割に入る距離。18回目からは雲の輪に合わせてさらに引く
    let Dc = Math.max(40, L * 4.6);
    if (t > TL.R[15]) Dc = Math.max(Dc, lerp(200, 360, sstep(TL.R[15], t18, t)));
    if (t >= t18) Dc = Math.max(Dc, 360 + 300 * sstep(t18, t18 + 1.6, t));
    Dc = Math.min(Dc, 700);
    const sh = Dc * 0.002;
    cam.position.set(sh * Math.sin(t * 51), Dc * 0.86 + sh * Math.sin(t * 63), Dc * 0.5); cam.lookAt(0, 0, -Dc * 0.04);
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.6 };
}

// ============ 場面3: 宇宙（24〜29回目） ============
const nightVS = 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
// 地球の色は lib/parts.js の earthFS を写した。夜の側を、家から広がる輪の内側だけ朝の明るさで塗る
const nightFS = `varying vec3 vP; uniform vec3 sunDir; uniform vec3 home; uniform float prog; uniform float pulse;
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
void main(){ vec3 p=normalize(vP); float h=fbm(p*2.1+vec3(3.7,1.3,8.1)); float land=smoothstep(.5,.52,h);
 vec3 ocean=mix(vec3(.01,.07,.28),vec3(.03,.25,.55),smoothstep(.3,.5,h));
 vec3 lc=mix(vec3(.12,.38,.1),vec3(.5,.42,.24),smoothstep(.54,.68,h));
 float ice=smoothstep(.78,.86,abs(p.y)+(h-.5)*.3);
 vec3 col=mix(ocean,lc,land); col=mix(col,vec3(.95),ice);
 float night=1.-smoothstep(-0.05,0.25,dot(p,sunDir));
 float ang=acos(clamp(dot(p,home),-1.,1.)); float lit=1.-smoothstep(prog-0.12,prog,ang);
 float front=exp(-pow((ang-prog)/0.05,2.))*step(0.01,prog)*night;
 vec3 c=col*1.25*vec3(1.08,.98,.85)+vec3(1.,.85,.6)*front*(1.2+1.5*pulse);
 gl_FragColor=vec4(c,clamp(lit*night+front,0.,1.)); }`;
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(1, 0.25, -0.35).normalize();
  scene.add(makeStars(2600, 4, 2500));
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const camDir = V3(Math.sin(-0.25), 0.3, Math.cos(-0.25)).normalize();
  const home = sunDir.clone().multiplyScalar(0.15).add(V3(0, 0.75, 0)).addScaledVector(camDir, 0.3).normalize();
  const u = { sunDir: { value: sunDir }, home: { value: home }, prog: { value: 0 }, pulse: { value: 0 } };
  const glow = new THREE.Mesh(new THREE.SphereGeometry(10.04, 128, 64), new THREE.ShaderMaterial({ uniforms: u, vertexShader: nightVS, fragmentShader: nightFS, transparent: true, depthWrite: false }));
  earth.g.add(glow);
  // 家の場所の目印（光る点）
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), glowM(0xff5a3c, 3)); pin.position.copy(home).multiplyScalar(10.05); earth.g.add(pin);
  function update(t) {
    const t0 = CUT.space;
    earth.u.ct.value = t * 0.02;
    u.prog.value = lerp(0.05, Math.PI + 0.3, clamp((t - t0) / (TL.EARTH_DONE - t0)) ** 1.3);
    let pl = 0; for (let i = 23; i < 29; i++) pl = Math.max(pl, bump(t, R[i] + 0.05, 0.08)); u.pulse.value = pl;
    pin.scale.setScalar(1 + 0.8 * pl);
    const Dc = lerp(36, 46, sstep(t0, CUT.end, t)), az = -0.25 + (t - t0) * 0.05, sh = 0.04 * pl;
    cam.position.set(Math.sin(az) * Dc * 0.95 + sh, Dc * 0.3, Math.cos(az) * Dc * 0.95); cam.lookAt(0, 0.5 * (1 - sstep(t0, CUT.end, t)), 0);
  }
  return { scene, cam, update, samples: () => 2, bloom: () => 0.45 };
}

// ============ 場面4: がれきの町とベッド（30回目と落ち） ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9d9e6);
  scene.fog = new THREE.Fog(0xc9d9e6, 30, 140);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.1, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [8, 16, 10], range: 10, env: 0.35 });
  const ground = mesh(new THREE.PlaneGeometry(600, 600), M(0x9a8a76, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a7774d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5f3b'; g.lineWidth = 4; for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(5.4, 5.6), M(0xffffff, { map: wood, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, -0.2); scene.add(floor);
  // がれき
  const NR = 1400, rr = rng(61), pal = [0xb8b2a6, 0xd8cfc0, 0x7a3b2e, 0x3d4f73, 0x55606b, 0x6b4a2f, 0x8f8f8f, 0xc7a27a];
  const rub = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.9 }), NR); rub.castShadow = rub.receiveShadow = true; scene.add(rub);
  const c = new THREE.Color();
  for (let i = 0; i < NR; i++) {
    const d = 3.4 + rr() ** 0.8 * 110, a = rr() * TAU, s = 0.3 + rr() ** 2 * 2.6 * (0.5 + d / 60);
    P.set(Math.cos(a) * d, s * 0.2, Math.sin(a) * d); if (Math.abs(P.x) < 3 && P.z > -3.5 && P.z < 3) P.x = Math.sign(P.x || 1) * (3 + rr());
    Q.setFromEuler(E.set((rr() - 0.5) * 1.2, rr() * TAU, (rr() - 0.5) * 1.2)); S.set(s * (0.6 + rr()), s * (0.3 + rr() * 0.5), s * (0.6 + rr()));
    Mx.compose(P, Q, S); rub.setMatrixAt(i, Mx); rub.setColorAt(i, c.setHex(pal[Math.floor(rr() * pal.length)]));
  }
  // 折れた壁と柱
  const stubM = M(0xd8cfc0, { roughness: 0.9 });
  for (let i = 0; i < 70; i++) {
    const d = 5 + rr() * 80, a = rr() * TAU, w = 1.5 + rr() * 4, h = 0.6 + rr() * 2.8;
    const s = box(w, h, 0.3, stubM); s.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); s.rotation.set((rr() - 0.5) * 0.3, rr() * TAU, (rr() - 0.5) * 0.2); scene.add(s);
  }
  // 部屋の壁の根元だけ残る
  for (const [w, x, z, ry] of [[2.2, -1.6, -2.4, 0], [1.6, 1.9, -2.4, 0], [2.4, -2.8, -0.6, Math.PI / 2]]) { const s = box(w, 0.5 + rr() * 0.4, 0.2, M(0xe9dcc6)); s.position.set(x, 0.3, z); s.rotation.y = ry; scene.add(s); }
  const set = makeBedSet(scene);
  // 煙（30回目にぽんと出る）
  const smokeM = new THREE.MeshLambertMaterial({ color: 0x777777, transparent: true, opacity: 0 });
  const puffs = [0, 1, 2, 3].map(i => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), smokeM); scene.add(s); return { s, d: V3((i - 1.5) * 0.25, 0.3 + (i % 2) * 0.15, 0.1) }; });
  const redLight = new THREE.PointLight(0xff2a1a, 0, 6, 1.5); redLight.position.copy(CLOCK_P).add(V3(0.3, 0.2, 0.5)); scene.add(redLight);
  // 母
  const mom = makeFigure({ shirt: 0xe86a92, standing: true }); mom.g.scale.setScalar(0.8); mom.g.position.set(1.4, 0, -1.7); mom.g.rotation.y = -Math.PI / 2; scene.add(mom.g);
  const mh = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI / 2.1), M(0x5a3020, { roughness: 0.8 })); mh.position.y = 0.06; mh.rotation.x = -0.35; mom.head.add(mh);
  const apron = mesh(new THREE.BoxGeometry(0.8, 0.9, 0.1), M(0xffffff)); apron.position.set(0, 1.35, 0.45); mom.inner.add(apron);

  const camClose = V3(-0.95, 2.9, 2.3), lookClose = V3(-1.15, 1.4, -1.35);
  const camWide = V3(0, 30, 30), lookWide = V3(0, 0, -4);
  const camMom = V3(-0.5, 3.4, 3.1), lookMom = V3(0.35, 1.1, -1.4);
  function update(t) {
    const t0 = CUT.end, tp = t - CUT.pop;
    // 時計：赤く光って、ぽんと壊れる
    const glowK = sstep(t0, CUT.pop, t) * (tp < 0 ? 1 : 0);
    set.clock.red.emissive.setHex(0xff1a0a); set.clock.red.emissiveIntensity = 0.7 * glowK;
    set.clock.red.color.setHex(tp < 0 ? 0xe5484d : 0x3a2626);
    redLight.intensity = 5 * glowK;
    const on = tp < 0;
    set.ring(t, on, t - t0, 1, cam);
    set.clock.body.scale.setScalar(on ? 1 + 0.12 * glowK * (0.5 + 0.5 * Math.sin(TAU * 9 * t)) : 1);
    if (!on) {
      const u = sstep(0, 0.25, tp);
      set.clock.body.rotation.set(-1.3 * u, 0, 0.15 * u); set.clock.body.position.set(0, -0.12 * u, -0.05 * u);
      set.clock.hammer.rotation.z = 0;
      set.clock.bells.forEach(({ b, s, base, rz }) => { const k = Math.min(tp, 0.7); b.position.set(base.x + s * 0.5 * k, base.y + 2.2 * k - 3.6 * k * k, base.z + 0.1 * k); b.rotation.z = rz - s * 8 * k; });
      set.clock.hammer.position.y = 0.3 + Math.max(0, 1.8 * Math.min(tp, 0.6) - 3 * Math.min(tp, 0.6) ** 2);
    } else { set.clock.bells.forEach(({ b, base, rz }) => { b.position.copy(base); b.rotation.z = rz; }); set.clock.hammer.position.y = 0.3; }
    puffs.forEach(({ s, d }, i) => { const k = clamp(tp / 0.8); s.visible = tp > 0 && tp < 0.8; s.position.copy(CLOCK_P).addScaledVector(d, 1 + 2 * k); s.position.y += 0.5 * k; s.scale.setScalar(0.5 + 2.2 * k); });
    smokeM.opacity = tp > 0 ? 0.8 * (1 - clamp(tp / 0.8)) : 0;
    set.slap(-1, 0.3);
    // 主人公：最後まで寝ていて、ごはんで起きる
    const open = sstep(CUT.open, CUT.open + 0.06, t), sit = sstep(CUT.sit, CUT.sit + 0.5, t);
    set.pose(t, sit, open);
    // 母が耳もとへ
    const lean = sstep(20.2, 20.6, t) * (1 - sstep(CUT.open, CUT.open + 0.3, t));
    mom.inner.rotation.x = 0.4 * lean; mom.g.position.x = lerp(1.4, 1.25, lean);
    mom.armR.rotation.x = -1.2 * lean; mom.armR.rotation.z = 0.5 * lean;
    mom.eyes.forEach(e => e.scale.set(1, 0.6 + 0.4 * (1 - lean), 1)); mom.mouth.scale.set(1, 0.5 + 0.6 * bump(t, 21.1, 0.4), 0.4);
    // カメラ
    let cp, lk;
    const shk = on ? 0.02 * glowK : 0;
    if (t < CUT.reveal) { const z = sstep(t0, CUT.reveal, t) * 0.25; cp = lerpV(camClose, lookClose, z); lk = lookClose.clone(); }
    else if (t < CUT.push) { const k = sstep(CUT.reveal, CUT.reveal + 1.35, t); cp = lerpV(lerpV(camClose, lookClose, 0.25), camWide, k); lk = lerpV(lookClose, lookWide, k); cp.y += 1.5 * (t - CUT.reveal); }
    else { const k = sstep(CUT.push, CUT.push + 0.55, t); const wide = camWide.clone(); wide.y += 1.5 * (CUT.push - CUT.reveal); cp = lerpV(wide, camMom, k); lk = lerpV(lookWide, lookMom, k); cp.lerp(lk, 0.06 * sstep(CUT.push + 0.6, DUR, t)); }
    cp.x += shk * Math.sin(t * 57); cp.y += shk * Math.sin(t * 67);
    cam.position.copy(cp); cam.lookAt(lk);
  }
  const anchors = { hero: set.anchor, mom: () => mom.head.getWorldPosition(V3()).add(V3(0.2, 0.85, 0)) };
  return { scene, cam, update, samples: t => (t > CUT.reveal && t < CUT.push + 0.6 ? 10 : 4), bloom: t => (t < CUT.pop ? 0.3 : 0.2), anchors };
}

const HEADER = 'スヌーズのたびに2倍うるさい目覚まし';
const STAMPS = TL.STEPS.map(([n, text]) => [TL.stepT(n), text]);

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), town = buildTown(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < CUT.town ? room : t < CUT.space ? town : t < CUT.end ? space : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも目覚ましが<br><b style="font-size:92px">スヌーズのたびに2倍</b><br>うるさくなったら');
    ui.header(t, HEADER, { to: CUT.quiet });
    const n = TL.snoozeAt(t);
    if (n > 0 && t < CUT.quiet) ui.counter(t, { pill: `スヌーズ${n}回目`, num: TL.loudText(n), unit: '倍', color: n >= 24 ? '#fff' : n >= 13 ? '#ff5a3c' : '#ffe033', popAt: R[n - 1] });
    ui.stamp(t, STAMPS);
    ui.bubble(t, TL.BUBBLES, sc.anchors?.hero?.(), sc.cam, 0);
    ui.bubble(t, TL.MOM_BUBBLE, sc.anchors?.mom?.(), sc.cam, 1);
    ui.flash(t, CUT.town); ui.flash(t, CUT.space, { pre: 0.15, post: 0.4 }); ui.flash(t, CUT.end, { pre: 0.15, post: 0.4 });
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
