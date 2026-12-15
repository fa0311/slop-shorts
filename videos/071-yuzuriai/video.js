// 071 全員が席をゆずり合った結果
// 台本は script.md。時刻と席の並び・立つ時刻は timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import {
  DUR, FPS, T, BUBBLES, CARS, PITCH, PER_CAR, PER_SIDE, SEAT_Z, DOORS_Z, BENCH,
  seatOf, STAND, emptySeats, offAt, STATION2, STATION3,
} from './timeline.js';

export const meta = { title: '全員が席をゆずり合った結果', duration: DUR, fps: FPS };

const N = CARS * PER_CAR;
const SHIRTS = [0x2f6fd6, 0xe0574f, 0x2a9d62, 0xf0b429, 0x8e5cc4, 0x3c4452, 0xf2f2f2, 0xe98a3c];
const PANTS = [0x2b3140, 0x3d4a5c, 0x5a4a3a, 0x222222];
const HAIRS = [0x1e1a18, 0x2b211b, 0x4a3426, 0x777777, 0x111111];
const SKIN = 0xf3cba8;
const EYE_M = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });

// ============ 乗客（自前の人形を InstancedMesh で） ============
function makePeople(n) {
  const g = new THREE.Group(), r = rng(7);
  const parts = {};
  const add = (name, geo, mat, count, shadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, count); m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; g.add(m); parts[name] = m; return m;
  };
  const torsoG = new THREE.CapsuleGeometry(0.5, 0.6, 6, 18);
  const headG = new THREE.SphereGeometry(0.54, 24, 16);
  const hairG = new THREE.SphereGeometry(0.575, 24, 12, 0, TAU, 0, Math.PI * 0.42); hairG.rotateX(-0.35);
  const eyeG = new THREE.SphereGeometry(0.075, 10, 8);
  const armG = new THREE.CapsuleGeometry(0.13, 0.6, 4, 10); armG.translate(0, -0.42, 0);
  const handG = new THREE.SphereGeometry(0.16, 12, 10); handG.translate(0, -0.86, 0);
  const thighG = new THREE.CapsuleGeometry(0.17, 0.33, 4, 10); thighG.translate(0, -0.25, 0);
  const shinG = new THREE.CapsuleGeometry(0.16, 0.36, 4, 10); shinG.translate(0, -0.3, 0);
  const shoeG = new THREE.BoxGeometry(0.26, 0.14, 0.42); shoeG.translate(0, -0.5, 0.08);
  const white = M(0xffffff, { roughness: 0.6 });
  add('torso', torsoG, white, n, true); add('head', headG, M(SKIN, { roughness: 0.7 }), n); add('hair', hairG, M(0xffffff, { roughness: 0.8 }), n);
  add('eye', eyeG, EYE_M, 2 * n); add('arm', armG, white, 2 * n); add('hand', handG, M(SKIN, { roughness: 0.7 }), 2 * n);
  add('thigh', thighG, M(0xffffff, { roughness: 0.8 }), 2 * n); add('shin', shinG, M(0xffffff, { roughness: 0.8 }), 2 * n); add('shoe', shoeG, M(0x1d1d1f), 2 * n);
  const c = new THREE.Color(), ph = [];
  for (let i = 0; i < n; i++) {
    const sh = SHIRTS[Math.floor(r() * SHIRTS.length)], pa = PANTS[Math.floor(r() * PANTS.length)];
    parts.torso.setColorAt(i, c.setHex(sh)); parts.hair.setColorAt(i, c.setHex(HAIRS[Math.floor(r() * HAIRS.length)]));
    for (const k of [0, 1]) { parts.arm.setColorAt(2 * i + k, c.setHex(sh)); parts.thigh.setColorAt(2 * i + k, c.setHex(pa)); parts.shin.setColorAt(2 * i + k, c.setHex(pa)); }
    ph.push([r() * TAU, r() * TAU, 0.6 + r() * 0.4]);
  }
  const base = new THREE.Matrix4(), P = new THREE.Matrix4(), R = new THREE.Matrix4(), O = new THREE.Matrix4(), HM = new THREE.Matrix4();
  // base·T(x,y,z)·Ry(ry)·Rx(rx)
  const piv = (x, y, z, rx = 0, ry = 0) => { P.makeTranslation(x, y, z); if (ry) P.multiply(R.makeRotationY(ry)); if (rx) P.multiply(R.makeRotationX(rx)); return O.multiplyMatrices(base, P); };
  // 姿勢 q = { x, z, yaw, k（0 座る→1 立つ）, aR, aL, hy, hp }
  function set(i, q) {
    const phi = (1 - q.k) * Math.PI / 2, hip = 0.55 + 0.5 * Math.cos(phi);
    base.makeRotationY(q.yaw).setPosition(q.x, 0, q.z);
    parts.torso.setMatrixAt(i, piv(0, hip + 0.55, 0));
    HM.copy(piv(0, hip + 1.55, 0, q.hp, q.hy));
    parts.head.setMatrixAt(i, HM); parts.hair.setMatrixAt(i, HM);
    for (const k of [0, 1]) {
      const sx = k ? -1 : 1;
      P.makeTranslation(sx * 0.2, 0.07, 0.49); parts.eye.setMatrixAt(2 * i + k, O.multiplyMatrices(HM, P));
      const a = piv(sx * 0.6, hip + 0.98, 0, k ? q.aL : q.aR); parts.arm.setMatrixAt(2 * i + k, a); parts.hand.setMatrixAt(2 * i + k, a);
      parts.thigh.setMatrixAt(2 * i + k, piv(sx * 0.22, hip, 0, -phi));
      const kn = piv(sx * 0.22, hip - 0.5 * Math.cos(phi), 0.5 * Math.sin(phi));
      parts.shin.setMatrixAt(2 * i + k, kn); parts.shoe.setMatrixAt(2 * i + k, kn);
    }
  }
  function flush() { for (const m of Object.values(parts)) m.instanceMatrix.needsUpdate = true; }
  return { g, set, flush, ph };
}

// ============ 車両 ============
const MAT = {};
function mats() {
  if (MAT.body) return MAT;
  MAT.body = M(0xd9dde2, { roughness: 0.45, metalness: 0.3 });
  MAT.inner = M(0xeef0f2, { roughness: 0.7 });
  MAT.green = M(0x22a05a, { roughness: 0.5 });
  MAT.floor = M(0xb59b7a, { roughness: 0.9 });
  MAT.dark = M(0x2a2d33, { roughness: 0.9 });
  MAT.seat = M(0x2c4a8c, { roughness: 0.9 });
  MAT.seatBase = M(0x8b8f96, { roughness: 0.6, metalness: 0.4 });
  MAT.silver = M(0xc9ced6, { metalness: 0.8, roughness: 0.25 });
  MAT.glass = new THREE.MeshStandardMaterial({ color: 0xcfe9f7, transparent: true, opacity: 0.14, roughness: 0.05, depthWrite: false, side: THREE.DoubleSide });
  MAT.door = M(0xc8ced6, { roughness: 0.4, metalness: 0.4 });
  MAT.doorWin = M(0x6f8796, { roughness: 0.2 });
  MAT.ceil = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, emissive: 0xffffff, emissiveIntensity: 0.25, side: THREE.DoubleSide });
  MAT.lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
  MAT.roof = M(0xb8bec6, { roughness: 0.6, metalness: 0.3 });
  return MAT;
}
const NONDOOR = [[-20.2, -16.6], [-14.6, -6.2], [-4.2, 4.2], [6.2, 14.6], [16.6, 20.2]];
function makeCar(c) {
  const m = mats(), car = new THREE.Group(); car.position.z = -PITCH * c;
  const box = (w, h, d, mt, x, y, z, parent = car, sh = false) => { const b = mesh(new THREE.BoxGeometry(w, h, d), mt, sh); b.position.set(x, y, z); b.receiveShadow = true; parent.add(b); return b; };
  // 床・床下・台車
  box(6, 0.3, 40.4, m.floor, 0, -0.15, 0);
  box(5.6, 0.6, 37, m.dark, 0, -0.6, 0);
  for (const z of [-14, 14]) { box(3.4, 0.6, 3.2, m.dark, 0, -1.0, z); for (const dz of [-1, 1]) for (const x of [-1.6, 1.6]) { const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.2, 18), m.dark); w.rotation.z = Math.PI / 2; w.position.set(x, -0.95, z + dz); car.add(w); } }
  // 側壁（窓・ドア）
  const doors = [];
  for (const s of [-1, 1]) {
    const x = s * 3.0;
    box(0.12, 1.1, 40.4, m.body, x, 3.85, 0);
    for (const [z0, z1] of NONDOOR) {
      const L = z1 - z0, mid = (z0 + z1) / 2;
      box(0.12, 1.4, L, m.body, x, 0.7, mid);
      box(0.04, 0.25, L, m.green, s * 3.07, 1.1, mid);
      const wins = L > 5 ? [[z0 + 0.3, mid - 0.2], [mid + 0.2, z1 - 0.3]] : [[z0 + 0.3, z1 - 0.3]];
      const pil = L > 5 ? [[z0, z0 + 0.3], [mid - 0.2, mid + 0.2], [z1 - 0.3, z1]] : [[z0, z0 + 0.3], [z1 - 0.3, z1]];
      for (const [a, b] of pil) box(0.12, 1.9, b - a, m.body, x, 2.35, (a + b) / 2);
      for (const [a, b] of wins) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(b - a, 1.9), m.glass); gl.rotation.y = Math.PI / 2; gl.position.set(x, 2.35, (a + b) / 2); car.add(gl); }
      // 長いす（台・背もたれ）。座面は InstancedMesh で別に描く
      box(0.9, 0.2, L - 0.1, m.seatBase, s * 2.45, 0.1, mid);
      box(0.14, 1.05, L - 0.1, m.seat, s * 2.86, 0.88, mid);
      // つり革の横棒
      const bar = mesh(new THREE.CylinderGeometry(0.035, 0.035, L, 8), m.silver); bar.rotation.x = Math.PI / 2; bar.position.set(s * 1.35, 3.6, mid); car.add(bar);
    }
    for (const dz of DOORS_Z) for (const side of [-1, 1]) {
      const d = new THREE.Group(); car.add(d);
      box(0.06, 3.3, 1.0, m.door, 0, 1.65, 0, d);
      for (const xx of [-0.035, 0.035]) box(0.01, 1.2, 0.6, m.doorWin, xx, 2.15, 0, d);
      d.position.set(s * 2.92, 0, dz + side * 0.5);
      doors.push({ d, s, dz, side });
    }
  }
  // 端の壁と連結部
  for (const ez of [-20.2, 20.2]) {
    box(2.3, 4.4, 0.12, m.inner, -1.85, 2.2, ez); box(2.3, 4.4, 0.12, m.inner, 1.85, 2.2, ez); box(1.4, 1.1, 0.12, m.inner, 0, 3.85, ez);
  }
  if (c < CARS - 1) { for (const x of [-0.85, 0.85]) box(0.1, 3.5, 1.6, m.dark, x, 1.75, -21.0); box(1.8, 0.1, 1.6, m.dark, 0, 3.5, -21.0); box(1.6, 0.1, 1.6, m.seatBase, 0, -0.05, -21.0); }
  // 屋根（天井の照明つき）。車内の場面では 1・2両目だけ外す
  const roof = new THREE.Group(); car.add(roof);
  box(6.3, 0.25, 40.6, m.roof, 0, 4.52, 0, roof);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6, 40.4), m.ceil); ceil.rotation.x = Math.PI / 2; ceil.position.y = 4.39; roof.add(ceil);
  for (const x of [-1.3, 1.3]) box(0.25, 0.05, 38, m.lamp, x, 4.35, 0, roof);
  return { car, doors, roof };
}

// 座面・光る座面・つり革（全車両ぶん）
function makeSeats() {
  const g = new THREE.Group(), m = mats();
  const cush = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.18, 1.12), m.seat, N);
  const glow = new THREE.InstancedMesh(new THREE.BoxGeometry(0.92, 0.06, 1.1), new THREE.MeshBasicMaterial({ color: 0x8fe4ff }), N);
  const band = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.42, 0.03), M(0xf0f0f0), N);
  const ring = new THREE.InstancedMesh(new THREE.TorusGeometry(0.12, 0.028, 8, 20), M(0xffffff, { roughness: 0.4 }), N);
  for (const x of [cush, glow, band, ring]) { x.frustumCulled = false; x.receiveShadow = true; g.add(x); }
  const D = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const { s, z } = seatOf(i);
    D.position.set(s * 2.42, 0.29, z); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); D.updateMatrix(); cush.setMatrixAt(i, D.matrix);
    D.position.set(s * 1.35, 3.38, z + s * 0.6); D.updateMatrix(); band.setMatrixAt(i, D.matrix);
    D.position.set(s * 1.35, 3.05, z + s * 0.6); D.rotation.set(0, Math.PI / 2, 0); D.updateMatrix(); ring.setMatrixAt(i, D.matrix);
  }
  const Z = new THREE.Matrix4().makeScale(0, 0, 0);
  function setGlow(i, k) {
    if (k <= 0) { glow.setMatrixAt(i, Z); return; }
    const { s, z } = seatOf(i);
    D.position.set(s * 2.42, 0.4, z); D.rotation.set(0, 0, 0); D.scale.set(k, 1, k); D.updateMatrix(); glow.setMatrixAt(i, D.matrix);
  }
  return { g, setGlow, flush: () => { glow.instanceMatrix.needsUpdate = true; } };
}

// ============ 外の景色 ============
function makeOutside(scene) {
  const gTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#7d8f6a'; g.fillRect(0, 0, w, h); const r = rng(5);
    for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#6f8260' : '#8c9d76'; g.fillRect(r() * w, r() * h, 6 + r() * 14, 4 + r() * 8); }
  }, [60, 120]);
  const ground = mesh(new THREE.PlaneGeometry(600, 1200), new THREE.MeshStandardMaterial({ map: gTex, roughness: 1 }), false);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -1.36, -200); ground.receiveShadow = true; scene.add(ground);
  const bTex = canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#8b8378'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a4636'; g.fillRect(0, 0, w, 70); g.fillStyle = '#9a9a9a'; g.fillRect(8, 0, 6, 70); g.fillRect(w - 14, 0, 6, 70);
  }, [1, 1200 / 1.6]);
  const bed = mesh(new THREE.PlaneGeometry(5, 1200), new THREE.MeshStandardMaterial({ map: bTex, roughness: 1 }), false);
  bed.rotation.x = -Math.PI / 2; bed.position.set(0, -1.34, -200); bed.receiveShadow = true; scene.add(bed);
  for (const x of [-1.6, 1.6]) { const r = mesh(new THREE.BoxGeometry(0.12, 0.14, 1200), M(0xb8bec6, { metalness: 0.8, roughness: 0.3 })); r.position.set(x, -1.28, -200); scene.add(r); }
  // 電柱と遠くの建物（位置は走った距離から毎回計算）
  const poles = [], NP = 22;
  for (let i = 0; i < NP; i++) for (const x of [-9, -16]) {
    const p = new THREE.Group(); scene.add(p);
    const c = mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 10), M(0x8d9096)); c.position.y = 3.1; p.add(c);
    const a = mesh(new THREE.BoxGeometry(3, 0.16, 0.16), M(0x6d7076)); a.position.y = 7.0; p.add(a);
    p.position.x = x; poles.push({ p, i });
  }
  const blds = [], br = rng(9), NB = 18;
  for (let i = 0; i < NB; i++) for (const s of [-1, 1]) {
    const h = 8 + br() * 22, w = 8 + br() * 8;
    const b = mesh(new THREE.BoxGeometry(w, h, 10 + br() * 8), M([0xc9c2b6, 0xaab4c0, 0xd8cfc0, 0x9aa6b2][Math.floor(br() * 4)], { roughness: 1 }), false);
    b.position.set(s * (42 + br() * 25), h / 2 - 1.36, 0); scene.add(b); blds.push({ b, i, s });
  }
  // ホーム（走った距離 0、STATION2 は右、STATION3 は左）
  const env = new THREE.Group(); scene.add(env);
  const plat = (s, ez) => {
    const p = new THREE.Group(); p.position.z = ez; env.add(p);
    const b = mesh(new THREE.BoxGeometry(8, 1.36, 50), M(0x9aa0a8, { roughness: 0.9 })); b.position.set(s * 7.25, -0.68, 0); b.receiveShadow = true; p.add(b);
    const y = mesh(new THREE.BoxGeometry(0.25, 0.02, 50), M(0xf5c400), false); y.position.set(s * 4.0, 0.01, 0); p.add(y);
  };
  plat(1, 0); plat(1, STATION2); plat(-1, STATION3);
  const mod = (a, b) => ((a % b) + b) % b;
  function update(off) {
    env.position.z = -off;
    gTex.offset.y = -mod(off / 10, 1); bTex.offset.y = -mod(off / 1.6, 1);
    for (const { p, i } of poles) p.position.z = 60 - mod(i * 30 + off, NP * 30);
    for (const { b, i, s } of blds) b.position.z = 80 - mod(i * 40 + (s > 0 ? 17 : 0) + off * 0.98, NB * 40);
  }
  return { update };
}

// ============ おばあさん・酔った会社員 ============
function makeGrandma() {
  const f = makeFigure({ shirt: 0x7b3fa0, skin: 0xf0c9a6, standing: true });
  const hairM = M(0xf2f2f2, { roughness: 0.8 });
  const cap = mesh(new THREE.SphereGeometry(0.58, 24, 12, 0, TAU, 0, Math.PI * 0.45), hairM); cap.rotation.x = -0.35; f.head.add(cap);
  const bun = mesh(new THREE.SphereGeometry(0.24, 16, 12), hairM); bun.position.set(0, 0.42, -0.42); f.head.add(bun);
  const cane = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.15, 8), M(0x7a4a22)); cane.position.y = -1.4; f.armL.add(cane);
  const hook = mesh(new THREE.TorusGeometry(0.12, 0.05, 8, 16, Math.PI), M(0x7a4a22)); hook.position.set(-0.12, -0.84, 0); hook.rotation.y = Math.PI; f.armL.add(hook);
  f.g.scale.setScalar(0.85);
  return f;
}
function makeDrunk() {
  const f = makeFigure({ shirt: 0xf6f6f6, skin: 0xf2a48c, standing: true });
  const tieM = M(0xd62828, { roughness: 0.6 });
  const band = mesh(new THREE.TorusGeometry(0.55, 0.07, 10, 32), tieM); band.rotation.x = Math.PI / 2 - 0.25; band.position.y = 0.22; f.head.add(band);
  for (const [x, rz] of [[-0.1, 0.35], [0.12, -0.2]]) { const tail = mesh(new THREE.BoxGeometry(0.16, 0.6, 0.04), tieM); tail.position.set(x, 0.0, -0.6); tail.rotation.set(0.3, 0, rz); f.head.add(tail); }
  const tie = mesh(new THREE.BoxGeometry(0.16, 0.7, 0.05), M(0x223a7a)); tie.position.set(0, 1.85, 0.5); f.inner.add(tie);
  return f;
}

// ============ 世界（1つの場面を3つのカメラで撮る） ============
function buildWorld(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6f7);
  lights(scene, stage, { amb: 0.6, sun: 1.35, pos: [10, 22, 12], range: 24, env: 0.35 });
  const out = makeOutside(scene);
  const cars = []; for (let c = 0; c < CARS; c++) { const k = makeCar(c); scene.add(k.car); cars.push(k); }
  const seats = makeSeats(); scene.add(seats.g);
  const ppl = makePeople(N); scene.add(ppl.g);
  const gm = makeGrandma(); scene.add(gm.g);
  const dk = makeDrunk(); scene.add(dk.g);

  const speaker = t => { for (const b of BUBBLES) if (t >= b[0] && t < b[1]) return b[3]; return null; };
  const DRUNK_C = V3(-2.45, 1.2, 1.9);
  const q = { x: 0, z: 0, yaw: 0, k: 0, aR: 0, aL: 0, hy: 0, hp: 0 };
  function poseOf(i, t, mode) {
    const { c, s, z } = seatOf(i), ts = STAND[i], [p1, p2, amp] = ppl.ph[i];
    const k = sstep(ts, ts + 0.35, t);
    q.k = k; q.yaw = -s * Math.PI / 2; q.hy = 0; q.hp = 0;
    q.x = s * lerp(2.55, 1.35, k); q.z = z;
    // 押し合い（立ってから、ゆっくり前後に押される）
    const push = k * sstep(ts + 0.4, ts + 1.2, t);
    q.z += push * 0.09 * amp * Math.sin(TAU * 0.6 * t + p1); q.x += push * 0.05 * Math.sin(TAU * 0.45 * t + p2);
    // 腕：座ると膝の上、立つとつり革。最初に立った人は 9.4秒までつり革を持たない
    const grab = c === 0 && ts < T.g7end ? Math.max(ts + 0.5, 9.4 + (ts - 2) * 0.03) : ts + 0.45;
    const g = sstep(grab, grab + 0.35, t);
    q.aR = lerp(lerp(-0.4, 0, k), -3.0, g); q.aL = lerp(-0.4, 0, k);
    if (speaker(t) === i) q.aR = lerp(q.aR, -1.3, sstep(0, 0.15, t - ts));
    // 最後：寝た人を見下ろす
    if (mode === 'C' && c === 0) {
      const lk = sstep(T.look0, T.look1, t) * (0.8 + 0.2 * Math.sin(p1));
      const dx = DRUNK_C.x - q.x, dz = DRUNK_C.z - q.z, d = Math.hypot(dx, dz);
      let ty = Math.atan2(dx, dz) - q.yaw; ty = Math.atan2(Math.sin(ty), Math.cos(ty));
      q.yaw += ty * lk * 0.75; q.hy = ty * lk * 0.25; q.hp = lk * clamp(1.1 - d * 0.08, 0.35, 0.75);
    }
    return q;
  }
  const headPos = (i, t, mode) => { const p = poseOf(i, t, mode); const hip = 0.55 + 0.5 * Math.sin(p.k * Math.PI / 2); return V3(p.x, hip + 1.55, p.z); };

  function update(t, mode) {
    out.update(offAt(t));
    // 屋根：車内の場面では 1・2両目を外して上から見せる
    cars.forEach((k, c) => { k.roof.scale.setScalar(mode !== 'B' && c < 2 ? 0 : 1); });
    // ドア：最初の駅（右）、2つ目の駅（右）、最後の駅（左）で開く
    const openR = mode === 'A' ? 1 - sstep(T.doorClose0, T.doorClose1, t) : mode === 'B' ? sstep(T.door2, T.door2 + 0.4, t) : 0;
    const openL = mode === 'C' ? 1 - sstep(T.door3close, T.door3close + 0.4, t) : 0;
    for (const k of cars) for (const d of k.doors) { const o = d.s > 0 ? openR : openL; d.d.position.z = d.dz + d.side * (0.5 + 0.98 * o); }
    for (let i = 0; i < N; i++) {
      ppl.set(i, poseOf(i, t, mode));
      let gk = sstep(STAND[i] + 0.15, STAND[i] + 0.45, t);
      const { c, s, j } = seatOf(i);
      if (mode === 'C' && c === 0 && s < 0 && j >= BENCH[0] && j <= BENCH[1]) gk *= 1 - sstep(T.lieCount - 0.15, T.lieCount + 0.1, t);
      seats.setGlow(i, gk);
    }
    ppl.flush(); seats.flush();
    // おばあさん
    gm.g.scale.setScalar(mode === 'C' ? 0 : 0.85);
    gm.armL.rotation.set(-0.25, 0, 0); gm.armR.rotation.set(0, 0, 0); gm.inner.rotation.set(0.12, 0, 0);
    let gp, gy;
    if (t < T.gOut0) {
      const u = sstep(T.gWalk0, T.gWalk1, t);
      gp = u < 0.5 ? V3(3.8, 0, 5.2).lerp(V3(0.1, 0, 4.4), u * 2) : V3(0.1, 0, 4.4).lerp(V3(-0.35, 0, 0.0), u * 2 - 1);
      if (u < 0.5) gy = -Math.PI / 2 - 0.2; else gy = lerp(-Math.PI + 0.12, -Math.PI / 2, sstep(0.75, 1, u));
      gp.y = Math.abs(Math.sin(u * 14)) * 0.06 * (u > 0 && u < 1 ? 1 : 0);
      const sp = speaker(t);
      if (sp === 'g') { gm.armR.rotation.set(-1.3, 0, 0.35 * Math.sin(TAU * 2.2 * t)); }
      gy += -0.35 * sstep(T.s2 - 0.4, T.s2, t) * (1 - sstep(T.s3 + 0.6, T.s3 + 1.0, t));
    } else {
      const u = sstep(T.gOut0, T.gOut1, t);
      gp = u < 0.5 ? V3(-0.35, 0, 0.0).lerp(V3(0, 0, 4.8), u * 2) : V3(0, 0, 4.8).lerp(V3(5.2, 0, 6.4), u * 2 - 1);
      gy = u < 0.5 ? 0 : lerp(Math.PI / 2, 0.5, sstep(0.7, 1, u));
      gp.y = Math.abs(Math.sin(u * 14)) * 0.06 * (u > 0 && u < 1 ? 1 : 0);
      const w = sstep(T.gWave, T.gWave + 0.25, t);
      gm.armR.rotation.set(-2.7 * w, 0, w * (0.3 + 0.45 * Math.sin(TAU * 2 * t)));
    }
    gm.g.position.copy(gp); gm.g.rotation.y = gy;
    // 酔った会社員
    dk.g.scale.setScalar(mode === 'C' ? 1 : 0);
    {
      const u = sstep(T.dWalk0, T.dWalk1, t), lk = sstep(T.lie0, T.lie1, t);
      const stand = V3(-4.8, 0, 5.2).lerp(V3(-2.2, 0, 4.9), u);
      const lie = V3(-2.45, 0.88, 3.4);
      dk.g.position.copy(stand.lerp(lie, lk));
      dk.g.rotation.order = 'YXZ';
      dk.g.rotation.set(-Math.PI / 2 * lk, lerp(Math.PI / 2 + 0.3, 0, lk), (1 - lk) * 0.14 * Math.sin(TAU * 1.3 * t));
      dk.armR.rotation.set(lerp(-0.5, -2.9, lk), 0, 0); dk.armL.rotation.set(lerp(-0.3, -0.2, lk), 0, lerp(0, -0.5, lk));
      const zz = sstep(T.lie1, T.lie1 + 0.3, t);
      for (const e of dk.eyes) e.scale.set(1, lerp(1, 0.15, zz), 1);
      dk.mouth.scale.set(1, lerp(0.5, 1.6, zz), 0.4);
    }
  }
  const anchors = {
    who: (id, t, mode) => id === 'g' ? gm.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) : headPos(id, t, mode).add(V3(0, 0.95, 0)),
  };
  return { scene, update, anchors, gm };
}

// ============ カメラ ============
function keyCam(keys, t, cam) {
  let k = 0; while (k + 1 < keys.length && t >= keys[k + 1][0]) k++;
  const a = keys[k], b = keys[Math.min(k + 1, keys.length - 1)];
  const u = b === a ? 0 : sstep(a[1], b[0], t);
  const p = V3(...a[2]).lerp(V3(...b[2]), u), q = V3(...a[3]).lerp(V3(...b[3]), u);
  cam.position.copy(p); cam.lookAt(q);
}
// [保持の開始, 保持の終わり（ここから次へ動く）, 位置, 見る点]
const KEYS_A = [
  [0, 1.1, [4.2, 8.2, 11.5], [-0.8, 1.4, 1.0]],
  [2.1, 6.4, [0.2, 5.4, 9.4], [-0.1, 2.6, -0.6]],
  [7.6, 9.4, [4.4, 9.0, 11.0], [-0.3, 1.2, -1.2]],
  [11.0, 12.3, [7.0, 16.5, 17.5], [0, 0.4, -6.5]],
];
const FLY_P = new THREE.CatmullRomCurve3([V3(7.0, 16.5, 17.5), V3(3.0, 9.0, -4), V3(0, 3.0, -15), V3(0, 3.0, -22.5), V3(0, 7.5, -30)]);
const FLY_Q = new THREE.CatmullRomCurve3([V3(0, 0.4, -6.5), V3(0, 1.0, -16), V3(0, 1.8, -26), V3(0, 1.4, -36), V3(0, 0.6, -50)]);
const KEYS_B = [
  [T.cut1, T.cut1, [6.0, 4.6, 9.0], [0, 1.4, -22]],
  [17.6, T.cut2, [9.0, 4.2, 13.0], [1.8, 1.6, -5]],
];
const KEYS_C = [
  [T.cut2, T.cut2, [-1.4, 10.5, 9.5], [-2.3, 0.6, 1.8]],
  [DUR, DUR, [-1.8, 8.4, 6.6], [-2.3, 0.6, 1.8]],
];

export default function ({ ui }) {
  const stage = createStage(), world = buildWorld(stage);
  const mk = (mode, camFn, samples, bloom) => {
    const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 900);
    return { scene: world.scene, cam, update(t) { world.update(t, mode); camFn(t, cam); }, samples, bloom };
  };
  const scA = mk('A', (t, cam) => {
    if (t < T.fly0) keyCam(KEYS_A, t, cam);
    else { const u = sstep(T.fly0, T.fly1, t); cam.position.copy(FLY_P.getPoint(u)); cam.lookAt(FLY_Q.getPoint(u)); }
  }, t => (t > T.fly0 ? 12 : 8), t => 0.45 + 0.25 * sstep(9.6, 11.0, t));
  const scB = mk('B', (t, cam) => keyCam(KEYS_B, t, cam), () => 10, () => 0.35);
  const scC = mk('C', (t, cam) => keyCam(KEYS_C, t, cam), () => 8, () => 0.45);
  function frame(t) {
    const sc = t < T.cut1 ? scA : t < T.cut2 ? scB : scC;
    stage.draw(sc, t, FPS);
    const mode = sc === scA ? 'A' : sc === scB ? 'B' : 'C';
    ui.title(t, '全員が<br><b>席をゆずり合った</b><br>結果', { from: 0, to: T.titleEnd });
    ui.header(t, '全員が席をゆずり合った結果', { from: T.titleEnd, to: DUR });
    if (t >= T.titleEnd) { const e = emptySeats(t); ui.counter(t, { pill: '空席', num: fmtJP(e.n), unit: '席', popAt: e.last }); }
    // 吹き出しは2枠を交互に使う
    BUBBLES.forEach((b, k) => { if (t >= b[0] && t < b[1]) ui.bubble(t, [[b[0], b[1], b[2]]], world.anchors.who(b[3], t, mode), sc.cam, k % 2); });
    ui.flash(t, T.cut1, { pre: 0.08, post: 0.25 });
    ui.fade(t, T.cut2, 0.15);
    ui.fade(t, DUR, 0.25);
  }
  return { frame };
}
