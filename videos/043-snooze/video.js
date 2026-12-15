// 043 あと5分が積み重なると
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'あと5分が積み重なると', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, B, DUR } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const lerpV = (a, b, k) => a.clone().lerp(b, k);
const C = hex => new THREE.Color(hex);
const mixC = (a, b, k) => C(a).lerp(C(b), clamp(k));

// ============ 手（手首が原点、指が +z、手のひらは x 方向を向く薄い板）と腕（039 から写した） ============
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
  arm.g.position.copy(from); arm.g.up.set(0, 0, -1); arm.g.lookAt(to);
  const L = from.distanceTo(to); arm.a.scale.set(1, (L - 0.1) / 1.26, 1); arm.a.position.z = L / 2;
}
function placeHand(h, wrist, dir, up) { h.position.copy(wrist); h.up.copy(up); h.lookAt(wrist.clone().add(dir)); }

// ============ 目覚まし時計（原点は本体の中心、文字盤が +z） ============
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
  // 7:00 の針
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.13, 0.01), handM); hh.geometry.translate(0, 0.065, 0); hh.rotation.z = -7 / 12 * TAU; hh.position.z = 0.106; body.add(hh);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.01), handM); mh.geometry.translate(0, 0.1, 0); mh.position.z = 0.108; body.add(mh);
  const rim = mesh(new THREE.TorusGeometry(0.26, 0.025, 8, 40), gold); rim.position.z = 0.1; body.add(rim);
  // ベル2つと台
  const bells = [-1, 1].map(s => { const b = mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, TAU, 0, Math.PI / 2), gold); b.position.set(s * 0.17, 0.3, 0); b.rotation.z = -s * 0.5; body.add(b); return b; });
  const post = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 8), gold); post.position.y = 0.36; body.add(post);
  const hammer = new THREE.Group(); hammer.position.y = 0.3; body.add(hammer);
  const hb = mesh(new THREE.SphereGeometry(0.035, 10, 8), gold); hb.position.y = 0.14; hammer.add(hb);
  for (const s of [-1, 1]) { const l = mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.14, 8), gold); l.position.set(s * 0.17, -0.31, 0); l.rotation.z = s * 0.4; body.add(l); }
  // ほこり（灰色の薄い層）
  const dustM = M(0xa8a39a, { roughness: 1 });
  const dust = [mesh(new THREE.SphereGeometry(0.15, 16, 8, 0, TAU, 0, Math.PI / 2), dustM, false), mesh(new THREE.SphereGeometry(0.15, 16, 8, 0, TAU, 0, Math.PI / 2), dustM, false)];
  dust.forEach((d, i) => { d.scale.set(1, 0.35, 1); d.position.set((i ? 1 : -1) * 0.17, 0.36, 0); body.add(d); });
  const dustTop = mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.05, 30), dustM, false); dustTop.rotation.x = Math.PI / 2; dustTop.scale.set(1, 1.05, 1); body.add(dustTop);
  // さびの斑点（文字盤の上にも出す）
  const rustT = canvasTex(256, 256, (c, w, h) => {
    const r = rng(43); c.clearRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${120 + r() * 60 | 0},${50 + r() * 30 | 0},20,${0.5 + r() * 0.5})`; c.beginPath(); c.arc(r() * w, r() * h, 6 + r() * 26, 0, TAU); c.fill(); }
  });
  const rustM = new THREE.MeshStandardMaterial({ map: rustT, transparent: true, roughness: 1, depthWrite: false });
  const rustFace = new THREE.Mesh(new THREE.CircleGeometry(0.29, 40), rustM); rustFace.position.z = 0.112; body.add(rustFace);
  return { g, body, red, gold, faceM, hammer, dust, dustTop, rustM };
}

// ============ 外の物 ============
function makeTree(extM) {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.35, 0.55, 4, 12), extM(0x6b4a2f)); trunk.position.y = 2; g.add(trunk);
  const leafM = extM(0x3e9b3a);
  for (const [x, y, z, r] of [[0, 5.2, 0, 2.2], [-1.4, 4.4, 0.4, 1.6], [1.5, 4.5, 0.2, 1.6], [0.2, 6.5, -0.2, 1.5]]) { const s = mesh(new THREE.SphereGeometry(r, 20, 14), leafM); s.position.set(x, y, z); g.add(s); }
  return { g, leafM };
}
function makeBuilding(extM, w, d, seed) {
  const r = rng(seed);
  const tex = canvasTex(128, 256, (c, cw, ch) => {
    c.fillStyle = '#8d99a8'; c.fillRect(0, 0, cw, ch);
    for (let y = 8; y < ch; y += 18) for (let x = 8; x < cw; x += 20) { c.fillStyle = r() < 0.4 ? '#ffe9a8' : '#4d5868'; c.fillRect(x, y, 12, 11); }
  });
  const m = extM(0xffffff); m.map = tex;
  const b = mesh(new THREE.BoxGeometry(w, 1, d), m); b.geometry.translate(0, 0.5, 0);
  return b;
}
function makeCar(color) {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(2.4, 0.6, 1.1, 4, 0.25), M(color, { roughness: 0.3, metalness: 0.3 })); g.add(body);
  const dome = mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fe8ff, roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.8 })); dome.position.set(0.15, 0.28, 0); dome.scale.set(1.3, 0.9, 1); g.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.08, 8, 24), glowM(0x7ff7ff, 2)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.35; g.add(ring);
  const ring2 = ring.clone(); ring.position.x = -0.65; ring2.position.x = 0.65; g.add(ring2);
  return g;
}
function makeDino() {
  const g = new THREE.Group(), m = M(0x5e8c4a, { roughness: 0.8 }), belly = M(0xa9c27a, { roughness: 0.8 });
  const body = mesh(new THREE.SphereGeometry(1, 24, 16), m); body.scale.set(2.4, 1.3, 1.2); body.position.y = 3.6; g.add(body);
  const bel = mesh(new THREE.SphereGeometry(1, 20, 12), belly); bel.scale.set(2.0, 1.0, 1.0); bel.position.set(0, 3.25, 0.25); g.add(bel);
  // 首（前 = +x）と頭
  const neck = mesh(new THREE.CapsuleGeometry(0.45, 3.2, 8, 16), m); neck.position.set(2.6, 5.4, 0); neck.rotation.z = -0.62; g.add(neck);
  const head = mesh(new THREE.SphereGeometry(0.62, 20, 14), m); head.scale.set(1.5, 0.85, 0.9); head.position.set(3.75, 7.0, 0); g.add(head);
  for (const z of [-0.35, 0.35]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(3.95, 7.2, z); g.add(e); }
  // 尾（後ろ = -x）
  const tail = new THREE.Group(); tail.position.set(-2.2, 3.7, 0); g.add(tail);
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.SphereGeometry(0.75 - i * 0.11, 14, 10), m); s.position.set(-i * 0.7, -i * 0.28 - i * i * 0.02, 0); tail.add(s); }
  // 脚4本（上端で回る）
  const legs = [];
  for (const [x, z, ph] of [[1.4, 0.65, 0], [1.4, -0.65, Math.PI], [-1.3, 0.65, Math.PI], [-1.3, -0.65, 0]]) {
    const p = new THREE.Group(); p.position.set(x, 3.2, z); g.add(p);
    const l = mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 14), m); l.position.y = -1.6; p.add(l);
    legs.push({ p, ph });
  }
  return { g, legs, tail };
}

// ============ 寝室 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x87c6ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [-6, 14, -16], range: 7, env: 0.35 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  // 部屋を明るく保つ電球色の明かり
  const lamp = new THREE.PointLight(0xffe2b8, 14, 14, 1.4); lamp.position.set(0, 4.6, 4); scene.add(lamp);

  // ---- 外の物（色は昼夜で暗くする） ----
  const ext = [];
  const extM = hex => { const m = new THREE.MeshLambertMaterial({ color: hex }); ext.push({ m, base: C(hex) }); return m; };
  const setBase = (m, hex) => { ext.find(e => e.m === m).base.copy(hex instanceof THREE.Color ? hex : C(hex)); };
  const groundM = extM(0x6aa84f);
  const ground = mesh(new THREE.PlaneGeometry(400, 300), groundM, false); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -152.2); scene.add(ground);
  const hillM = extM(0x4f8a3c);
  for (const [x, z, r] of [[-30, -110, 22], [8, -130, 28], [40, -100, 20]]) { const h = mesh(new THREE.SphereGeometry(r, 24, 12), hillM, false); h.scale.y = 0.45; h.position.set(x, 0, z); scene.add(h); }
  const sunM = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), sunM); scene.add(sunBall);
  const tree = makeTree(extM); tree.g.position.set(-2.4, 0, -16); scene.add(tree.g);
  const bld = [];
  for (const [x, z, w, h, s] of [[-8, -26, 3.5, 6, 1], [-4, -32, 3, 8, 2], [-0.5, -24, 3.2, 5, 3], [3, -30, 3.6, 7, 4], [7, -25, 3, 6, 5], [10, -33, 3.5, 8, 6], [-11, -34, 3.5, 5, 7]]) {
    const b = makeBuilding(extM, w, 3, s); b.position.set(x, 0, z); scene.add(b); bld.push({ b, h });
  }
  const cars = [0xff5fa2, 0x3ec7ff, 0xffd23f].map(c => { const k = makeCar(c); scene.add(k); return k; });
  const dino = makeDino(); dino.g.position.set(-16, 0, -18); scene.add(dino.g);
  const volcano = new THREE.Group(); volcano.position.set(10, 0, -60); scene.add(volcano);
  const vc = mesh(new THREE.ConeGeometry(12, 12, 24, 1, true), extM(0x5a3a2a), false); vc.position.y = 6; volcano.add(vc);
  const lava = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.4, 20), glowM(0xff5a1a, 1.5)); lava.position.y = 11.6; volcano.add(lava);
  const smokeM = new THREE.MeshLambertMaterial({ color: 0x6a5f58, transparent: true, opacity: 0.85 });
  const smoke = [0, 1, 2, 3].map(i => { const s = new THREE.Mesh(new THREE.SphereGeometry(2.2 + i * 0.6, 14, 10), smokeM); volcano.add(s); return s; });

  // ---- 部屋 ----
  const RW = 3.2, RH = 6, WZ = -2, WX = 2.0, WY0 = 1.2, WY1 = 5.4;
  const wallM = M(0xe9dcc6, { roughness: 0.9 });
  const wallPiece = (w, h, x, y) => { const m = box(w, h, 0.2, wallM); m.position.set(x, y, WZ - 0.1); scene.add(m); };
  wallPiece(RW - WX, RH, -(RW + WX) / 2, RH / 2); wallPiece(RW - WX, RH, (RW + WX) / 2, RH / 2);
  wallPiece(2 * WX, WY0, 0, WY0 / 2); wallPiece(2 * WX, RH - WY1, 0, (RH + WY1) / 2);
  for (const s of [-1, 1]) { const m = mesh(new THREE.PlaneGeometry(14, RH), wallM, false); m.position.set(s * RW, RH / 2, 5); m.rotation.y = -s * Math.PI / 2; scene.add(m); }
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a7774d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5f3b'; g.lineWidth = 4; for (let y = 0; y < h; y += 42) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [3, 6]);
  const floor = mesh(new THREE.PlaneGeometry(2 * RW, 14), M(0xffffff, { map: wood, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.001, 5); scene.add(floor);
  const ceil = mesh(new THREE.PlaneGeometry(2 * RW, 14), M(0xf2ece0, { roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, RH, 5); scene.add(ceil);
  // 窓枠と窓台、カーテン
  const frameM = M(0x6b4a2f, { roughness: 0.6 });
  for (const [w, h, x, y] of [[2 * WX + 0.28, 0.14, 0, WY1 + 0.07], [2 * WX + 0.28, 0.14, 0, WY0 - 0.07], [0.14, WY1 - WY0, -WX - 0.07, (WY0 + WY1) / 2], [0.14, WY1 - WY0, WX + 0.07, (WY0 + WY1) / 2], [0.08, WY1 - WY0, 0, (WY0 + WY1) / 2]]) { const f = box(w, h, 0.3, frameM); f.position.set(x, y, WZ); scene.add(f); }
  const sill = box(2 * WX + 0.5, 0.1, 0.45, frameM); sill.position.set(0, WY0 - 0.12, WZ + 0.2); scene.add(sill);
  const curM = M(0x7fa7c9, { roughness: 0.95 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = mesh(new THREE.CylinderGeometry(0.13, 0.13, RH - 0.6, 10), curM); c.position.set(s * (WX + 0.25 + i * 0.22), (RH - 0.6) / 2 + 0.3, WZ + 0.3 + (i % 2) * 0.08); scene.add(c); }
  const rod = box(2 * RW, 0.06, 0.06, frameM); rod.position.set(0, RH - 0.25, WZ + 0.3); scene.add(rod);

  // ベッド
  const bedM = M(0x8a5a36, { roughness: 0.6 });
  const bedX = 0.2, bedZ = 0.35;
  const frame = box(3.9, 0.35, 2.1, bedM); frame.position.set(bedX, 0.2, bedZ); scene.add(frame);
  const head = box(0.15, 1.3, 2.1, bedM); head.position.set(bedX - 2.0, 0.65, bedZ); scene.add(head);
  const mat = mesh(new RoundedBoxGeometry(3.8, 0.22, 2.0, 3, 0.08), M(0xf6f3ec, { roughness: 0.9 })); mat.position.set(bedX, 0.42, bedZ); scene.add(mat);
  const pillow = mesh(new RoundedBoxGeometry(0.9, 0.22, 1.1, 3, 0.1), M(0xffffff, { roughness: 0.9 })); pillow.position.set(-1.25, 0.6, bedZ - 0.1); scene.add(pillow);
  const quiltT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f0a63a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6c46e'; for (let y = 0; y < h; y += 64) for (let x = (y / 64 % 2) * 32; x < w; x += 64) { g.beginPath(); g.arc(x + 16, y + 16, 10, 0, TAU); g.fill(); } }, [2, 2]);
  const quilt = mesh(new RoundedBoxGeometry(2.85, 1.2, 2.05, 4, 0.35), M(0xffffff, { map: quiltT, roughness: 0.95 })); quilt.position.set(0.72, 1.05, bedZ); scene.add(quilt);

  // 人物（腰を回して起き上がる）
  const pivot = new THREE.Group(); pivot.position.set(0.35, 1.12, bedZ); scene.add(pivot);
  const man = makeFigure({ shirt: 0x6c8fd6 }); man.stool.visible = false; man.g.position.y = -1.0; pivot.add(man.g);
  // 髪
  const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI / 2.1), M(0x3a2a20, { roughness: 0.8 })); hair.position.y = 0.06; hair.rotation.x = -0.25; man.head.add(hair);

  // たたく腕と手
  const arm = makeArm(0x6c8fd6), hand = makeHand(0xffd9b3); scene.add(arm.g, hand);

  // 枕元の台と時計
  const table = box(0.8, 0.9, 0.8, bedM); table.position.set(-2.4, 0.45, 0.45); scene.add(table);
  const tableDust = box(0.78, 0.02, 0.78, M(0xa8a39a, { roughness: 1 }), false); tableDust.position.set(-2.4, 0.91, 0.45); scene.add(tableDust);
  const clock = makeClock(); clock.g.position.set(-2.4, 1.28, 0.45); clock.g.rotation.y = 0.35; scene.add(clock.g);

  // 植物：鉢と伸びるつる
  const pot = mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.55, 20), M(0xb5653a, { roughness: 0.8 })); pot.position.set(2.55, 0.28, -1.4); scene.add(pot);
  const soil = mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.04, 20), M(0x3b2a1e)); soil.position.set(2.55, 0.54, -1.4); scene.add(soil);
  const vinePts = [V3(2.55, 0.5, -1.4), V3(2.5, 1.4, -1.45), V3(2.7, 2.4, -1.5), V3(2.5, 3.4, -1.55), V3(2.75, 4.4, -1.6), V3(2.6, 5.4, -1.7), V3(2.4, 5.9, -1.5), V3(1.6, 5.92, -1.2), V3(0.6, 5.9, -1.4), V3(-0.4, 5.92, -1.1), V3(-1.4, 5.9, -1.3)];
  const curve = new THREE.CatmullRomCurve3(vinePts);
  const SEG = 160, RAD = 6;
  const vine = mesh(new THREE.TubeGeometry(curve, SEG, 0.06, RAD, false), M(0x3f8f3a, { roughness: 0.7 }), false); scene.add(vine);
  const leafM = M(0x4caf43, { roughness: 0.6, side: THREE.DoubleSide });
  const leaves = [];
  const lr = rng(7);
  for (let i = 0; i < 34; i++) {
    const u = 0.02 + i / 34 * 0.97, p = curve.getPointAt(u);
    const l = mesh(new THREE.SphereGeometry(0.2, 12, 8), leafM, false); l.scale.set(1, 0.25, 0.6);
    l.position.copy(p).add(V3((lr() - 0.5) * 0.3, (lr() - 0.5) * 0.2, 0.15 + lr() * 0.1)); l.rotation.set(lr() * 2, lr() * 6, lr() * 2); scene.add(l);
    leaves.push({ l, u });
  }

  // ---- 状態の計算 ----
  const lastBang = t => { let k = -1; for (let i = 0; i < B.length; i++) if (t >= B[i] + TL.HAND.start) k = i; return k; };
  function sunAngle(t) {
    if (t < T.noonFrom) return 0.3;
    if (t < T.cycFrom) return lerp(0.3, Math.PI / 2, sstep(T.noonFrom, T.noonTo, t));
    if (t < T.cycTo) { const k = (t - T.cycFrom) / (T.cycTo - T.cycFrom); return Math.PI / 2 + T.cycles * TAU * (k * k * (3 - 2 * k)); }
    return Math.PI / 2 + 0.25;
  }
  function update(t) {
    // ---- 時代 ----
    const era = t < T.waste ? (t < T.city1 ? 'nature' : 'city') : t < B[B.length - 1] ? 'waste' : 'end';
    const a = sunAngle(t), el = Math.sin(a);
    const day = sstep(-0.15, 0.35, el), dusk = Math.exp(-(((el - 0.08) / 0.22) ** 2)) * (era === 'nature' ? 1 : 0.6);
    let sky = mixC(0x0b1238, 0x6fbff5, day).lerp(C(0xffa060), dusk * 0.6);
    let sunR = 3, sunCol = C(0xfff2b0), sunPos = V3(-16 * Math.cos(a), 3 + 18 * el, -90);
    let light = day;
    // 地面と木
    const sea = T.seasons;
    const season = t < sea[0] ? 0 : t < sea[1] ? 1 : t < sea[2] ? 2 : 3;
    const sk = i => sstep(sea[i], sea[i] + 0.3, t);
    let leafC = mixC(0x3e9b3a, 0xe0662a, sk(0)).lerp(C(0xf4f6f8), sk(1)).lerp(C(0xffb7d0), sk(2));
    let groundC = mixC(0x6aa84f, 0xf4f6f8, sk(1) - sk(2) * 0.85), hillC = mixC(0x4f8a3c, 0xe8ecef, sk(1) - sk(2) * 0.85);
    tree.g.scale.setScalar(era === 'nature' ? 1 : 1 - sstep(T.city1, T.city1 + 0.3, t));
    tree.g.visible = tree.g.scale.x > 0.01;
    // 街
    const cityK1 = sstep(T.city1, T.city1 + T.cityRise, t), cityK2 = sstep(T.city2, T.city2 + T.cityRise, t);
    for (const { b, h } of bld) { const hh = era === 'city' ? h * (cityK1 + cityK2) : 0; b.scale.set(1, Math.max(hh, 0.001), 1); b.visible = hh > 0.01; }
    if (era === 'city') { groundC = mixC(groundC, 0x77797d, cityK1); hillC = mixC(hillC, 0x6c7a70, cityK1); }
    cars.forEach((c, i) => {
      const k = (t - T.cars[i]) / T.carDur, on = era === 'city' && k > 0 && k < 1;
      c.visible = on; c.position.set(lerp(-9, 9, k) * (i === 1 ? -1 : 1), 3.6 + i * 1.1, -11 - i * 1.5); c.scale.setScalar(1.4); c.rotation.y = i === 1 ? Math.PI : 0;
      c.rotation.z = 0.06 * Math.sin(t * 9 + i);
    });
    // 荒れ地と恐竜
    const isWaste = era === 'waste';
    volcano.visible = isWaste;
    smoke.forEach((s, i) => { const k = ((t * 0.5 + i / 4) % 1); s.position.set(k * 4, 13 + k * 12, 0); s.scale.setScalar(0.6 + k); });
    dino.g.visible = isWaste && t > T.dinoFrom - 0.01;
    if (isWaste) {
      sky = C(0xe7a36a); light = 0.9; groundC = C(0x9b6b3f); hillC = C(0x7c5232);
      sunPos = V3(-9, 16, -90);
      const dk = clamp((t - T.dinoFrom) / (T.dinoTo - T.dinoFrom));
      dino.g.position.set(lerp(-7, 6, dk), 0, -15); dino.g.scale.setScalar(0.82);
      const ph = (t - T.dinoFrom) * TAU * 1.2;
      dino.legs.forEach(L => { L.p.rotation.z = 0.35 * Math.sin(ph + L.ph); });
      dino.g.position.y = 0.12 * Math.abs(Math.sin(ph));
      dino.tail.rotation.y = 0.15 * Math.sin(ph * 0.5);
    }
    if (era === 'end') {
      const k = sstep(T.swellFrom, T.swellTo, t);
      sky = mixC(0xd9773f, 0x2a0606, k); groundC = mixC(0x7a4a2a, 0x2a120c, k); hillC = mixC(0x5a3620, 0x1e0c08, k);
      sunR = lerp(3.5, 15, k); sunCol = mixC(0xffd070, 0xff3010, Math.min(1, k * 1.6));
      sunPos = V3(-0.3, lerp(14, 11.5, k), -95); light = lerp(0.8, 0.5, k);
    }
    scene.background.copy(sky);
    sunBall.position.copy(sunPos); sunBall.scale.setScalar(sunR); sunM.color.copy(sunCol).multiplyScalar(era === 'end' ? 1.6 : 1.4);
    sunBall.visible = era === 'end' || era === 'waste' || el > -0.2;
    groundM && setBase(groundM, groundC); setBase(hillM, hillC); setBase(tree.leafM, leafC);
    const lk = lerp(0.22, 1, light);
    for (const e of ext) e.m.color.copy(e.base).multiplyScalar(lk);
    // 部屋の明かり
    sun.position.copy(sunPos).normalize().multiplyScalar(20);
    sun.intensity = 1.6 * light; sun.color.copy(era === 'end' ? C(0xff7a50) : C(0xfff2dd).lerp(C(0xffb070), dusk));
    hemi.intensity = lerp(0.3, 0.6, light);
    lamp.intensity = lerp(16, 8, light);

    // ---- 時計：ほこり、さび ----
    const dustK = sstep(T.dustFrom, T.dustTo, t), rustK = sstep(T.rustFrom, T.rustTo, t);
    clock.red.color.copy(mixC(0xe5484d, 0x9a8f88, dustK * 0.75).lerp(C(0x7a3d1c), rustK));
    clock.red.roughness = lerp(0.35, 1, Math.max(dustK * 0.6, rustK));
    clock.gold.color.copy(mixC(0xd9b25a, 0xa49a86, dustK * 0.7).lerp(C(0x8a4a22), rustK)); clock.gold.metalness = lerp(0.7, 0.1, Math.max(dustK, rustK));
    clock.faceM.color.copy(mixC(0xffffff, 0xcfc6ad, dustK));
    const dv = dustK * (1 - rustK * 0.5);
    clock.dust.forEach(d => { d.visible = dv > 0.02; d.scale.set(1.05, 0.4 * dv, 1.05); });
    clock.dustTop.visible = dv > 0.02; clock.dustTop.scale.set(1.04 * dv + 0.001, 1.05, 1.04 * dv + 0.001); clock.dustTop.position.y = 0.0;
    clock.dustTop.visible = false; // 本体の上は上のほこり山で足りる
    tableDust.visible = dustK > 0.02; tableDust.scale.y = 1 + dustK * 2;
    clock.rustM.opacity = rustK;

    // ---- 時計が鳴る・たたかれる ----
    let ring = 0, squash = 0;
    B.forEach((b, i) => {
      if (t >= b - TL.ringLead(i) && t < b) ring = 1;
      if (t >= b && t < b + 0.4) squash = Math.max(squash, Math.exp(-(t - b) * 12));
    });
    const sh = ring ? Math.sin(TAU * 12 * t) : 0;
    clock.body.rotation.z = 0.12 * sh; clock.body.position.y = ring ? 0.03 * Math.abs(sh) : 0;
    clock.hammer.rotation.z = 0.6 * sh;
    clock.body.scale.set(1 + 0.1 * squash, 1 - 0.18 * squash, 1);

    // ---- 人物 ----
    const sit = sstep(T.sitFrom, T.sitTo, t), str = sstep(T.stretchFrom, T.stretchTo, t);
    pivot.rotation.z = lerp(Math.PI / 2, 0, sit);
    pivot.position.set(lerp(0.35, -0.45, sit), lerp(1.12, 0.62, sit), bedZ);
    quilt.scale.y = lerp(1, 0.7, sit); quilt.position.y = lerp(1.05, 0.9, sit);
    const awake = sstep(T.sitFrom + 0.3, T.sitFrom + 0.5, t);
    man.eyes.forEach(e => e.scale.set(1, lerp(0.12, 1, awake) * (1 - 0.8 * Math.exp(-(((t - 20.6) / 0.08) ** 2))), 1));
    man.mouth.scale.set(1, lerp(0.5, 2.2, str * (1 - sstep(20.4, 20.8, t))), 0.4);
    man.armR.visible = man.armL.visible = sit > 0.5;
    man.armR.rotation.z = lerp(0.15, Math.PI - 0.35, str); man.armL.rotation.z = -lerp(0.15, Math.PI - 0.35, str);
    man.inner.rotation.x = -0.15 * str * (1 - sstep(20.3, 20.9, t));
    // たたく手
    let hk = -1, bi = -1;
    for (let i = 0; i < B.length; i++) { const r = t - B[i]; if (r >= TL.HAND.start && r < TL.HAND.back) { hk = r; bi = i; } }
    pivot.updateMatrixWorld(true);
    const shoulder = man.armR.getWorldPosition(V3());
    const rest = V3(-0.35, 1.5, 0.75), top = V3(-1.9, 2.75, 0.6), hit = V3(-2.05, 1.86, 0.5);
    let wrist = null;
    if (hk > -1 && sit === 0) {
      const H_ = TL.HAND;
      if (hk < H_.top) { const k = sstep(H_.start, H_.top, hk); wrist = lerpV(rest, top, k); wrist.y += 0.3 * Math.sin(Math.PI * k); }
      else if (hk < 0) wrist = lerpV(top, hit, ((hk - H_.top) / -H_.top) ** 2);
      else if (hk < H_.hold) wrist = hit.clone();
      else wrist = lerpV(hit, rest, sstep(H_.hold, H_.back, hk));
    }
    arm.g.visible = hand.visible = !!wrist;
    if (wrist) { placeArm(arm, shoulder, wrist); placeHand(hand, wrist, V3(-1, -0.25, -0.1).normalize(), V3(0, 0, 1)); }

    // ---- 植物 ----
    const grow = lerp(0.04, 1, sstep(T.plantFrom, T.plantTo, t));
    vine.geometry.setDrawRange(0, Math.floor(SEG * grow) * RAD * 6);
    leaves.forEach(({ l, u }) => { const s = clamp((grow - u) / 0.06); l.visible = s > 0; l.scale.set(s, 0.25 * s, 0.6 * s); });

    // ---- カメラ（全編で4%寄る） ----
    const push = sstep(0, DUR, t) * 0.04;
    const cp = V3(-0.3, 3.4, 11), look = V3(-0.3, 2.05, -2);
    cam.position.copy(lerpV(cp, look, push)); cam.lookAt(look);
  }
  const anchors = { hero: () => man.head.getWorldPosition(V3()).add(V3(0.2, 0.75, 0)) };
  const samples = t => (t > T.cycFrom && t < T.cycTo ? 16 : 8);
  const bloom = t => (t > B[B.length - 1] ? 0.5 : 0.25);
  return { scene, cam, update, samples, bloom, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage);
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>あと5分</b>が<br>積み重なると', { from: 0, to: T.title });
    ui.header(t, 'あと5分が積み重なると', { from: T.header });
    let n = 0; B.forEach((b, i) => { if (t >= b) n = i + 1; });
    if (n > 0) {
      let s = TL.SLEPT[0]; for (const x of TL.SLEPT) if (n >= x[0]) s = x;
      ui.counter(t, { pill: `スヌーズ ${n}回目`, label: '寝すごし', num: s[1], unit: s[2], popAt: B[n - 1] });
    }
    ui.bubble(t, TL.BUBBLES, room.anchors.hero(), room.cam);
    ui.flash(t, T.waste, { pre: 0.05, post: 0.3 });
    ui.fade(t, T.end, 0.3);
  }
  return { frame };
}
