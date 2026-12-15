// 109 だるまさんが本当にころんだ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

const { FPS, DUR, T, R, CH_DT, KORO, KORO_DT, chant, stZ, WALL_Z } = TL;
export const meta = { title: 'だるまさんが本当にころんだ', duration: DUR, fps: FPS };
const PI = Math.PI;
const G = () => new THREE.Group();
const BLACK = new THREE.MeshBasicMaterial({ color: 0x111111 });

// ================= 人物 =================
// 立ち姿の人物の脚を、腰を軸に振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = G(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// 白目と黒目のある人物。root は体の中心（足元から 1.6 上）で、ここを軸に空中で回る
function makePerson(shirt, { cap = null, skin = 0xffd9b3, apron = false, band = null } = {}) {
  const f = makeFigure({ shirt, skin, cap, standing: true });
  const legs = legPivots(f); // [0] は x=-0.22（L 側）、[1] は x=+0.22（R 側）
  f.eyes.forEach(e => { e.visible = false; });
  const eyes = [-0.2, 0.2].map(x => {
    const grp = G(); grp.position.set(x, 0.1, 0.44); f.head.add(grp);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), M(0xffffff, { roughness: 0.3 })); w.scale.z = 0.55; grp.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), BLACK); p.scale.z = 0.4; p.position.z = 0.07; grp.add(p);
    return { grp, w, p };
  });
  const sweat = [[0.47, 0.25, 0.12], [-0.5, 0.1, 0.1]].map(([x, y, z]) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 14, 10), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, roughness: 0.1, emissive: 0x3a7fb0, emissiveIntensity: 0.5 }));
    d.scale.set(0.8, 1.3, 0.8); d.position.set(x, y, z); d.userData.y0 = y; f.head.add(d); return d;
  });
  if (apron) { const a = mesh(new THREE.BoxGeometry(0.85, 1.0, 0.08), M(0xf4f0e6)); a.position.set(0, 1.35, 0.47); f.inner.add(a); }
  if (band) { const b = mesh(new THREE.TorusGeometry(0.54, 0.06, 8, 32), M(band)); b.rotation.x = PI / 2; b.position.y = 0.22; f.head.add(b); }
  const root = G(); f.g.position.y = -1.6; root.add(f.g); root.position.y = 1.6;
  return {
    root, f, legs, eyes, sweat,
    // px, py：黒目の位置（-1〜1）、wide：見開き（0〜1）
    look(px, py, wide = 0) {
      for (const e of eyes) {
        e.w.scale.set(1 + 0.3 * wide, 1 + 0.3 * wide, 0.55);
        e.p.scale.set(1 - 0.4 * wide, 1 - 0.4 * wide, 0.4);
        e.p.position.set(px * 0.085 * (1 + 0.3 * wide), py * 0.075 * (1 + 0.3 * wide), 0.07);
      }
    },
    // k：汗の出方（0〜1）、tt：時刻（しずくが流れる）
    sweatAt(k, tt) { sweat.forEach((d, i) => { const ph = ((tt * 0.9 + i * 0.5) % 1); d.scale.setScalar(k > 0 ? 1 : 0); d.scale.set(0.8 * k, 1.3 * k, 0.8 * k); d.position.y = d.userData.y0 - 0.35 * ph; }); },
  };
}
// 姿勢。値は rad。lean は前かがみ（+）、tilt は横の傾き、a は腕、l は脚 [x, z]（x が負で前へ上がる）
const Z0 = { lean: 0, tilt: 0, dy: 0, aR: [0, 0], aL: [0, 0], lR: [0, 0], lL: [0, 0], hx: 0, hz: 0 };
const P = o => ({ ...Z0, ...o });
const POSES = [
  P({ aR: [0, 2.75], aL: [0, -2.75], hx: -0.2 }),                                   // 両手を上げる
  P({ lean: 0.12, aR: [-1.5, 0.1], aL: [1.0, 0], lR: [-0.75, 0], lL: [0.55, 0] }),   // 大股で手を前へ
  P({ dy: -0.12, lR: [0, 0.42], lL: [0, -0.42], aR: [-1.55, 0], aL: [-1.55, 0], hz: 0.25 }), // がに股で両手を前へ
  P({ tilt: -0.15, aR: [0, 2.95], aL: [0, -0.5], lL: [0, -0.4], hz: -0.25 }),        // 片手で空を指す
  P({ tilt: 0.22, lR: [-0.25, 1.15], aR: [0, 1.9], aL: [0, -1.3], hz: 0.2 }),        // 片足立ち（右脚を横へ上げる）
];
const walkPose = ph => { const s = Math.sin(ph); return P({ lean: 0.18, dy: -0.04, lR: [0.4 * s, 0], lL: [-0.4 * s, 0], aR: [-0.7 - 0.3 * s, 0.15], aL: [-0.7 + 0.3 * s, -0.15] }); };
function mix(a, b, k) {
  const o = {};
  for (const key in Z0) o[key] = Array.isArray(Z0[key]) ? [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)] : lerp(a[key], b[key], k);
  return o;
}
function applyPose(p, q) {
  const { f, legs } = p;
  f.inner.rotation.set(q.lean, 0, q.tilt); f.inner.position.y = q.dy;
  f.armR.rotation.set(q.aR[0], 0, q.aR[1]); f.armL.rotation.set(q.aL[0], 0, q.aL[1]);
  legs[1].rotation.set(q.lR[0], 0, q.lR[1]); legs[0].rotation.set(q.lL[0], 0, q.lL[1]);
  f.head.rotation.set(q.hx, 0, q.hz);
}
// 手の位置（世界座標）
const handPos = arm => arm.localToWorld(V3(0, -0.86, 0));

// ================= だるま =================
function darumaTex() {
  return canvasTex(2048, 1024, (c, w, h) => {
    c.fillStyle = '#c4141c'; c.fillRect(0, 0, w, h);
    const fx = 512, fy = 430; // 顔の中心（+z 向き）
    // 金の模様（横と背中）
    c.strokeStyle = '#f2c14e'; c.lineWidth = 16; c.lineCap = 'round';
    for (const cx of [fx - 360, fx + 360, fx + 760, fx + 1180]) for (const cy of [520, 760]) {
      c.beginPath(); for (let a = 0; a < 4.5 * PI; a += 0.1) { const r = 6 + a * 11; const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a) * 0.9; a === 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    }
    c.lineWidth = 12;
    for (const y of [880, 905]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    // 腹の「福」
    c.fillStyle = '#f2c14e'; c.font = 'bold 210px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', fx, 760);
    // 顔
    c.fillStyle = '#f7ead0'; c.strokeStyle = '#e0a93a'; c.lineWidth = 18;
    c.beginPath(); c.ellipse(fx, fy, 260, 200, 0, 0, TAU); c.fill(); c.stroke();
    // 目
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff'; c.beginPath(); c.ellipse(fx + s * 105, fy - 40, 62, 56, 0, 0, TAU); c.fill();
      c.lineWidth = 8; c.strokeStyle = '#111'; c.stroke();
      c.fillStyle = '#111'; c.beginPath(); c.arc(fx + s * 105, fy - 38, 36, 0, TAU); c.fill();
      // まゆ（太い黒の弧）
      c.lineWidth = 26; c.beginPath(); c.arc(fx + s * 115, fy - 30, 115, s > 0 ? -2.3 : -2.2 + 0.4, s > 0 ? -1.0 + 0.1 : -0.85); c.stroke();
    }
    // 鼻
    c.lineWidth = 10; c.beginPath(); c.arc(fx, fy + 30, 22, 0.2, PI - 0.2); c.stroke();
    // ひげ（口ひげ）
    c.fillStyle = '#111';
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(fx, fy + 70); c.quadraticCurveTo(fx + s * 90, fy + 40, fx + s * 175, fy + 95); c.quadraticCurveTo(fx + s * 90, fy + 80, fx, fy + 100); c.fill(); }
    // 口
    c.fillStyle = '#9a1b1b'; c.beginPath(); c.ellipse(fx, fy + 120, 30, 12, 0, 0, TAU); c.fill();
    // あごひげ
    c.lineWidth = 9; c.strokeStyle = '#111';
    for (let i = -5; i <= 5; i++) { c.beginPath(); c.moveTo(fx + i * 22, fy + 148); c.quadraticCurveTo(fx + i * 26, fy + 175, fx + i * 30 + 6, fy + 200); c.stroke(); }
  });
}
function makeDaruma() {
  const g = G(), ball = mesh(new THREE.SphereGeometry(R, 64, 40), M(0xffffff, { map: darumaTex(), roughness: 0.28 }));
  ball.rotation.order = 'XYZ'; g.add(ball);
  return { g, ball };
}

// ================= 小物 =================
function makeTree(s = 1) {
  const g = G();
  const tr = mesh(new THREE.CylinderGeometry(0.55 * s, 0.75 * s, 6 * s, 14), M(0x7a5232, { roughness: 0.9 })); tr.position.y = 3 * s; g.add(tr);
  const leaf = M(0x3f9a3a, { roughness: 0.8 });
  for (const [x, y, z, r] of [[0, 7, 0, 2.8], [1.8, 6.2, 0.4, 2.0], [-1.7, 6.4, -0.3, 2.1], [0.3, 8.6, -0.2, 2.0]]) { const b = mesh(new THREE.SphereGeometry(r * s, 20, 14), leaf); b.position.set(x * s, y * s, z * s); g.add(b); }
  return g;
}
function makeShrine() {
  const g = G(), wood = M(0x9b5b2e), roof = M(0x4a4d57, { roughness: 0.5 });
  const body = mesh(new THREE.BoxGeometry(5, 3.4, 4), wood); body.position.y = 1.9; g.add(body);
  const floor = mesh(new THREE.BoxGeometry(6, 0.4, 5), M(0x8a8a86)); floor.position.y = 0.2; g.add(floor);
  for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(6.4, 0.25, 3.4), roof); r.position.set(0, 4.3, s * 1.25); r.rotation.x = s * 0.55; g.add(r); }
  const door = mesh(new THREE.BoxGeometry(2.2, 2.2, 0.1), M(0xd8c9a0)); door.position.set(0, 1.7, 2.02); g.add(door);
  const rope = mesh(new THREE.CylinderGeometry(0.15, 0.15, 3, 10), M(0xe8dcb0)); rope.rotation.z = PI / 2; rope.position.set(0, 3.2, 2.2); g.add(rope);
  return g;
}
function makeTorii() {
  const g = G(), red = M(0xe0452a), blk = M(0x222222);
  for (const x of [-1.6, 1.6]) { const p = mesh(new THREE.CylinderGeometry(0.2, 0.22, 4.2, 12), red); p.position.set(x, 2.1, 0); g.add(p); }
  const top = mesh(new THREE.BoxGeometry(4.6, 0.3, 0.5), blk); top.position.y = 4.35; g.add(top);
  const nuki = mesh(new THREE.BoxGeometry(3.8, 0.25, 0.3), red); nuki.position.y = 3.6; g.add(nuki);
  return g;
}
function makeDog() {
  const g = G(), col = M(0xd09a5a), dark = M(0x5a3a1e);
  const torso = G(); torso.position.y = 0.72; g.add(torso);
  const body = mesh(new THREE.CapsuleGeometry(0.3, 0.8, 6, 14), col); body.rotation.x = PI / 2; torso.add(body);
  const head = G(); head.position.set(0, 0.35, 0.65); torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.32, 18, 14), col));
  const snout = mesh(new THREE.BoxGeometry(0.24, 0.2, 0.3), col); snout.position.set(0, -0.08, 0.3); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), BLACK); nose.position.set(0, -0.02, 0.46); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.BoxGeometry(0.12, 0.3, 0.1), dark); ear.position.set(s * 0.25, 0.12, -0.02); ear.rotation.z = s * 0.3; head.add(ear);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), BLACK); e.position.set(s * 0.12, 0.1, 0.28); head.add(e);
  }
  const collar = mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20), M(0xe5484d)); collar.position.set(0, 0.2, 0.45); torso.add(collar);
  const leg = (x, z) => { const p = G(); p.position.set(x, -0.1, z); torso.add(p); const m = mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 10), col); m.position.y = -0.3; p.add(m); return p; };
  const front = [leg(0.17, 0.4), leg(-0.17, 0.4)], back = [leg(0.17, -0.4), leg(-0.17, -0.4)];
  const tail = G(); tail.position.set(0, 0.15, -0.6); torso.add(tail);
  const tm = mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.5, 8), col); tm.position.y = 0.25; tail.add(tm);
  return { g, torso, head, front, back, tail, collar };
}
function makeBike() {
  const g = G(), frameM = M(0x1aa39a, { roughness: 0.4 }), tire = M(0x222222);
  for (const z of [-0.95, 0.95]) {
    const wh = mesh(new THREE.TorusGeometry(0.6, 0.07, 10, 32), tire); wh.rotation.y = PI / 2; wh.position.set(0, 0.67, z); g.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 8), M(0xaaaaaa)); hub.rotation.z = PI / 2; hub.position.set(0, 0.67, z); g.add(hub);
  }
  const bar = (a, b, r = 0.06, m = frameM) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A); const c = mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m); c.position.copy(A).add(B).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(c); };
  bar([0, 0.67, -0.95], [0, 0.8, 0]); bar([0, 0.8, 0], [0, 1.45, -0.35]); bar([0, 1.45, -0.35], [0, 1.35, 0.7]); bar([0, 0.8, 0], [0, 1.35, 0.7]);
  bar([0, 1.35, 0.7], [0, 0.67, 0.95]); bar([0, 1.35, 0.7], [0, 1.8, 0.75]); bar([-0.45, 1.8, 0.75], [0.45, 1.8, 0.75], 0.05, M(0x333333));
  const seat = mesh(new THREE.BoxGeometry(0.3, 0.1, 0.5), M(0x222222)); seat.position.set(0, 1.52, -0.38); g.add(seat);
  const basket = mesh(new THREE.BoxGeometry(0.6, 0.4, 0.45), M(0x777777, { metalness: 0.5 })); basket.position.set(0, 1.65, 1.05); g.add(basket);
  return g;
}

// ================= 公園 =================
const hill = z => 9 * sstep(-9, -24, z);
// 球が地面に接する高さ（断面で、接点を少しずつずらして一番高いところ）
const hillY = z => { let y = 0; for (let i = -24; i <= 24; i++) { const dz = R * i / 25; y = Math.max(y, hill(z + dz) + Math.sqrt(R * R - dz * dz)); } return y; };
const KID_X = [-3, -1.5, 0, 1.5, 3], KID_Z0 = -7, WALK_V = 1.1, WALK = 1.8;
const kidWalked = t => WALK_V * (clamp(t - T.c1, 0, WALK) + clamp(t - T.c2, 0, WALK));
const KID_ZF = KID_Z0 + 2 * WALK_V * WALK;
const D_TOP = -26, S_DON = R * PI / 2, HIT_S = (KID_ZF - R * 0.8) - (D_TOP + S_DON), ROLL_T = T.hitKids - T.don, HIT_V = HIT_S * 1.6 / ROLL_T;
// だるまの道のり（公園）
function parkS(t) {
  if (t < T.wobble) return 0;
  if (t < T.koro2) { const k = (t - T.wobble) / (T.koro2 - T.wobble); return R * (0.08 + 0.17 * k) * Math.sin(TAU * 1.25 * k); }
  if (t < T.don) { const k = (t - T.koro2) / (T.don - T.koro2); return R * (0.25 + (PI / 2 - 0.25) * k * k); }
  const tau = t - T.don;
  if (tau < ROLL_T) return S_DON + HIT_S * (tau / ROLL_T) ** 1.6;
  return S_DON + HIT_S + HIT_V * (tau - ROLL_T);
}
const ONI = V3(-4.7, 0, 6.6), ONI_FACE = -PI - Math.atan2(4.7, 9.6); // 子どものほうを向く
function oniYaw(t) {
  const a = -PI / 2, b = ONI_FACE;
  if (t < T.back1) return lerp(a, b, sstep(T.turn1, T.turn1 + 0.25, t));
  if (t < T.c2) return lerp(b, a, sstep(T.back1, T.back1 + 0.25, t));
  return lerp(a, b, sstep(T.turn2, T.turn2 + 0.25, t));
}
// ころんだ のあいだ鬼が見ているか（0〜1）
const oniLooking = t => (t < T.back1 + 0.1 ? sstep(T.turn1, T.turn1 + 0.2, t) : sstep(T.turn2, T.turn2 + 0.2, t));
const shake = (t, a) => V3(a * (Math.sin(t * 61) + 0.5 * Math.sin(t * 83)), a * (Math.sin(t * 71 + 1) + 0.5 * Math.sin(t * 47)), 0);

function buildPark(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0x9fd8ff, 70, 170);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.65, sun: 1.7, pos: [12, 26, 20], range: 34 });
  const gg = new THREE.PlaneGeometry(160, 160, 160, 160); gg.rotateX(-PI / 2);
  const pa = gg.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, hill(pa.getZ(i)) * (1 - 0.15 * (pa.getX(i) / 60) ** 2));
  gg.computeVertexNormals();
  const grass = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6cbf4a'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? '#5fae40' : '#7ccc58'; c.fillRect(r() * w, r() * h, 3, 6); } }, [40, 40]);
  const ground = mesh(gg, M(0xffffff, { map: grass, roughness: 0.95 }), false); scene.add(ground);
  // 坂の小道（茶色の帯）
  const path = mesh(new THREE.PlaneGeometry(8, 24, 1, 48), M(0xc8a874, { roughness: 1 }), false); path.geometry.rotateX(-PI / 2);
  { const p = path.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i) - 18; p.setZ(i, z); p.setY(i, hill(z) + 0.03); } path.geometry.computeVertexNormals(); } scene.add(path);
  const shrine = makeShrine(); shrine.position.set(0, 9, -33); scene.add(shrine);
  const torii = makeTorii(); torii.position.set(7, 9, -26); scene.add(torii);
  const tree = makeTree(0.75); tree.position.set(ONI.x - 1.6, 0, ONI.z - 0.3); scene.add(tree);
  for (const [x, z, s] of [[-14, -30, 1.1], [13, -34, 1.2], [-20, -10, 1], [18, -14, 0.9], [-12, -40, 1.3], [22, -2, 1], [16, 6, 0.8]]) { const tr = makeTree(s); tr.position.set(x, hill(z), z); scene.add(tr); }
  const dar = makeDaruma(); scene.add(dar.g);
  const KIDC = [0x2f7df6, 0xffc83d, 0x22b573, 0xff5fa2, 0xff8a00];
  const kids = KIDC.map(c => { const p = makePerson(c); scene.add(p.root); return p; });
  const oni = makePerson(0xf4f4f4, { cap: 0xe5484d }); scene.add(oni.root);
  const kr = rng(109), spin = kids.map(() => ({ ax: V3(kr() - 0.5, kr() - 0.5, kr() - 0.5).normalize(), w: 5 + kr() * 4, vx: 0, vy: 15 + kr() * 3 }));
  const ONI_IDLE = P({ lean: 0.15, hx: 0.5, aR: [-2.4, -0.6], aL: [-2.4, 0.6] }), ONI_SEE = P({ aR: [0, 0.15], aL: [0, -0.15] });
  const q = new THREE.Quaternion();

  function update(t) {
    // だるま
    const s = parkS(t), z = D_TOP + s;
    dar.g.position.set(0, hillY(z), z); dar.ball.rotation.x = s / R;
    // 子ども
    const walked = kidWalked(t);
    const walking1 = t >= T.c1 && t < T.koro1, walking2 = t >= T.c2 && t < T.koro2;
    const fz1 = sstep(T.koro1, T.freeze1, t) * (1 - sstep(T.back1 + 0.1, T.c2, t));
    const fz2 = sstep(T.koro2, T.freeze2, t);
    kids.forEach((k, i) => {
      const ph = TAU * 1.4 * (t - T.c1) + i * 1.3;
      const base = (walking1 || walking2) ? walkPose(ph) : mix(Z0, walkPose(ph), 0);
      const walkK = (walking1 ? sstep(T.c1, T.c1 + 0.2, t) : walking2 ? sstep(T.c2, T.c2 + 0.2, t) : 0);
      let pose = mix(Z0, walkPose(ph), walkK);
      pose = mix(pose, POSES[i], Math.max(fz1, fz2));
      applyPose(k, pose);
      k.root.rotation.set(0, 0, 0); k.root.position.set(KID_X[i], 1.6, KID_Z0 + walked);
      // 目：後ろを見る
      const lk = sstep(T.look, T.look + 0.2, t);
      k.look(lerp(0, i < 2 ? 1 : -1, lk), lerp(0, 0.55, lk), 0.6 * lk);
      k.sweatAt(sstep(T.sweat, T.sweat + 0.3, t), t);
      // はね飛ばされる
      const tau = t - T.hitKids;
      if (tau > 0) {
        const sp = spin[i];
        k.root.position.set(KID_X[i] * (1 + 0.6 * tau), 1.6 + sp.vy * tau - 4 * tau * tau, KID_ZF + 3 * tau);
        k.root.quaternion.copy(q.setFromAxisAngle(sp.ax, sp.w * tau));
      }
    });
    // 鬼
    oni.root.position.set(ONI.x, 1.6, ONI.z); oni.root.rotation.set(0, oniYaw(t), 0);
    applyPose(oni, mix(ONI_IDLE, ONI_SEE, oniLooking(t)));
    const wide = sstep(T.don + 0.6, T.don + 0.9, t);
    oni.look(wide * 0.15 * Math.sin(t * 70), wide * 0.15 * Math.sin(t * 57), wide);
    oni.f.mouth.scale.set(1, 0.5 + 1.5 * wide, 0.4);
    oni.sweatAt(sstep(T.sweat, T.sweat + 0.3, t), t);
    kids.forEach(k => k.f.mouth.scale.set(1, 0.5 + 1.2 * sstep(T.look, T.look + 0.2, t), 0.4));
    // 地面のゆれ（だるまが近いほど強い）
    const rumble = t > T.don ? (t < T.don + 0.4 ? 0.25 * (1 - (t - T.don) / 0.4) : 0) + clamp((z + 30) / 25, 0, 1) * 0.12 * (t > T.don + 0.2 ? 1 : 0) : 0;
    // カメラ
    if (t < T.camKids) {
      const k = sstep(T.don, T.camKids, t);
      cam.position.set(-3.6, 4.2, lerp(15.5, 14.5, k)); cam.lookAt(-1.4, 5.0, -12);
    } else if (t < T.camOni) {
      const k = (t - T.camKids) / (T.camOni - T.camKids);
      cam.position.set(0.75, 2.6, 6.6 - 0.6 * k); cam.lookAt(0.75, 4.4, -8);
    } else if (t < T.camWide) {
      const dir = V3(Math.sin(ONI_FACE), 0, Math.cos(ONI_FACE)), k = (t - T.camOni) / (T.camWide - T.camOni);
      cam.position.copy(ONI).addScaledVector(dir, 3.8 - 0.5 * k).setY(2.9); cam.lookAt(ONI.x, 2.75, ONI.z);
    } else {
      const k = sstep(T.hitKids, T.cut, t);
      cam.position.set(9, 4 + 2 * k, 15); cam.lookAt(0, lerp(3.5, 14, k), lerp(-4, 0, k));
    }
    cam.position.add(shake(t, t >= T.camKids && t < T.camWide ? rumble * 0.25 : rumble));
  }
  const samples = t => (t > T.koro2 && t < T.cut && !(t >= T.camKids && t < T.camWide) ? 24 : 8);
  return { scene, cam, update, samples, bloom: () => 0.2 };
}

// ================= 商店街 =================
const SHOPS = ['八百屋', '本屋', '喫茶', '薬局', 'パン', '魚屋', '花屋', '銭湯', '肉屋', '酒屋', '理髪', '文具'];
function makeShop(name, color, side, h) {
  const g = G();
  const body = mesh(new THREE.BoxGeometry(6, h, 6), M(color, { roughness: 0.85 })); body.position.y = h / 2; g.add(body);
  const front = mesh(new THREE.PlaneGeometry(4.6, 2.6), M(0x2c3440, { roughness: 0.3, emissive: 0x332a18, emissiveIntensity: 0.6 })); front.rotation.y = -side * PI / 2; front.position.set(-side * 3.01, 1.5, 0); g.add(front);
  const awn = mesh(new THREE.BoxGeometry(1.6, 0.12, 5.8), M([0xe5484d, 0x2f7df6, 0x22b573, 0xff8a00][name.length % 4])); awn.position.set(-side * 3.7, 3.2, 0); awn.rotation.z = side * 0.35; g.add(awn);
  const tex = canvasTex(512, 160, (c, w, hh) => { c.fillStyle = '#fbf3df'; c.fillRect(0, 0, w, hh); c.strokeStyle = '#333'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, hh - 10); c.fillStyle = '#222'; c.font = 'bold 110px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, hh / 2 + 6); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.3), M(0xffffff, { map: tex, roughness: 0.7 })); sign.rotation.y = -side * PI / 2; sign.position.set(-side * 3.02, 4.4, 0); g.add(sign);
  // 道へ突き出した看板（カメラから読める向き）
  const blade = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.75), M(0xffffff, { map: tex, roughness: 0.7, side: THREE.DoubleSide })); blade.position.set(-side * 4.2, 5.6, 2.5); g.add(blade);
  return g;
}
function buildStreet(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0x9fd8ff, 60, 140);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [10, 26, 16], range: 34 });
  const road = mesh(new THREE.PlaneGeometry(12, 120), M(0x5b5f66, { roughness: 0.95 }), false); road.rotation.x = -PI / 2; road.position.z = -20; scene.add(road);
  const tiles = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#c9c2b4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a59d8e'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); }, [2, 60]);
  for (const s of [-1, 1]) { const sw = mesh(new THREE.PlaneGeometry(3, 120), M(0xffffff, { map: tiles, roughness: 0.95 }), false); sw.rotation.x = -PI / 2; sw.position.set(s * 7.5, 0.06, -20); scene.add(sw); }
  for (let z = 14; z > -36; z -= 4) { const l = mesh(new THREE.PlaneGeometry(0.25, 2), M(0xf2f2f2), false); l.rotation.x = -PI / 2; l.position.set(0, 0.02, z); scene.add(l); }
  const r = rng(7), cols = [0xe9dcc4, 0xd7c4a8, 0xcfd8dc, 0xf1e3d3, 0xd9cbb8, 0xbfc9b5];
  let n = 0;
  for (const s of [-1, 1]) for (let z = 13; z > -36; z -= 6.2) {
    const name = s < 0 && Math.abs(z - (-4.6)) < 3.2 ? '八百屋' : SHOPS[1 + (n++ % (SHOPS.length - 1))];
    const sh = makeShop(name, cols[Math.floor(r() * cols.length)], s, 6 + r() * 4); sh.position.set(s * 12, 0, z); scene.add(sh);
  }
  // 突き当たりの塀と、その向こうの家
  const blocks = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#bdb8ae'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8f8a80'; c.lineWidth = 4; for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 32); c.stroke(); } } }, [6, 1]);
  const wall = mesh(new THREE.BoxGeometry(28, 3.8, 0.7), M(0xffffff, { map: blocks, roughness: 0.95 })); wall.position.set(0, 1.9, WALL_Z); scene.add(wall);
  for (const [x, w, h, c] of [[-7, 8, 6, 0xf0e6d6], [4, 9, 7, 0xe3ddd0], [14, 7, 6, 0xf4ecdf]]) {
    const hs = mesh(new THREE.BoxGeometry(w, h, 6), M(c)); hs.position.set(x, h / 2, WALL_Z - 5); scene.add(hs);
    const rf = mesh(new THREE.ConeGeometry(w * 0.75, 2.6, 4), M(0x5a4a7a)); rf.rotation.y = PI / 4; rf.scale.z = 0.7; rf.position.set(x, h + 1.3, WALL_Z - 5); scene.add(rf);
  }
  for (const [x, z] of [[-6.8, 6], [6.8, -6], [-6.8, -18], [6.8, -28]]) { const p = mesh(new THREE.CylinderGeometry(0.16, 0.2, 9, 10), M(0x9a9a96)); p.position.set(x, 4.5, z); scene.add(p); }

  const dar = makeDaruma(); scene.add(dar.g);
  // 八百屋
  const zOf = th => stZ(th) - R * 0.8;
  const shopZ = zOf(T.hitShop), bikeZ = zOf(T.hitBike), dogZ = zOf(T.hitDog);
  const stall = G(); stall.position.set(-6.3, 0, shopZ - 0.3); scene.add(stall);
  { const tb = mesh(new THREE.BoxGeometry(2.4, 1.2, 3.6), M(0x9b6b3e)); tb.position.y = 0.6; stall.add(tb);
    const vr = rng(11), vc = [[0xe5322d, 0.22], [0x5aa33a, 0.35], [0xff8a1e, 0.18], [0x7d3c98, 0.2]];
    for (let i = 0; i < 26; i++) { const [c, rr] = vc[i % 4]; const v = mesh(new THREE.SphereGeometry(rr, 12, 10), M(c, { roughness: 0.5 })); v.position.set((vr() - 0.5) * 2, 1.25 + rr * 0.6, (vr() - 0.5) * 3.2); stall.add(v); } }
  const shop = makePerson(0x2f6db5, { apron: true, band: 0xffffff }); scene.add(shop.root);
  const daikon = G(); { const d = mesh(new THREE.CylinderGeometry(0.16, 0.06, 1.3, 10), M(0xf7f5ee)); daikon.add(d); for (const a of [-0.4, 0, 0.4]) { const l = mesh(new THREE.BoxGeometry(0.12, 0.7, 0.04), M(0x4f9e35)); l.position.set(0, 0.95, 0); l.rotation.z = a; daikon.add(l); } }
  daikon.position.set(0, -1.15, 0.1); daikon.rotation.x = PI; shop.f.armR.add(daikon);
  // 自転車の人
  const bike = G(); bike.add(makeBike()); scene.add(bike);
  const rider = makePerson(0xe5484d, { cap: 0x222222 }); rider.root.position.set(0, 1.6 + 0.5, -0.35); bike.add(rider.root);
  // 犬をつれた人と犬
  const walker = makePerson(0x8e5cd6); scene.add(walker.root);
  const dog = makeDog(); const dogRoot = G(); dog.g.position.y = -0.7; dogRoot.add(dog.g); dog.g.scale.setScalar(1.5); scene.add(dogRoot);
  const leash = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), M(0xe5484d), false); scene.add(leash);
  // 着地する子ども
  const KIDC = [0x2f7df6, 0xffc83d, 0x22b573, 0xff5fa2, 0xff8a00];
  const kids = KIDC.map(c => { const p = makePerson(c); scene.add(p.root); return p; });
  const LAND_X = [-3.4, -1.8, -0.2, 1.4, 3.0], LAND_Z = -23, ORDER = [2, 0, 3, 1, 4];
  const kr = rng(55), kspin = kids.map(() => ({ ax: V3(kr() - 0.5, kr() - 0.5, kr() - 0.5).normalize(), w: 4 + kr() * 3 }));
  const pr = rng(77), pspin = [0, 1, 2, 3].map(() => ({ ax: V3(pr() - 0.5, pr() - 0.5, pr() - 0.5).normalize(), w: 4 + pr() * 3 }));
  const q = new THREE.Quaternion();
  const STOP_Z = WALL_Z + 0.35 + R, REST_Z = STOP_Z + 0.8, ROLL_REST = -PI / 2 - 4 * PI;
  const SHOP_IDLE = P({ aR: [-0.4, 0.3] }), SHOP_FZ = P({ aR: [0, 2.6], aL: [0, -1.1], lL: [0, -0.5], tilt: 0.1, hz: -0.15 });
  const RIDE = p => P({ lean: 0.3, aR: [-1.25, 0.15], aL: [-1.25, -0.15], lR: [-1.35 + 0.35 * Math.sin(p), 0], lL: [-1.35 - 0.35 * Math.sin(p), 0] });
  const RIDE_FZ = P({ aR: [0, 2.6], aL: [0, -2.6], lR: [-1.1, 0.8], lL: [-1.1, -0.8], hx: -0.2 });
  const WALK_FZ = P({ aR: [-0.3, 1.1], aL: [0, -2.7], lL: [1.1, 0], lean: 0.15, hz: 0.2 });
  // 飛ばされた人：pose はそのまま、位置と回転だけ変わる
  const fly = (obj, base, tau, sp, side) => {
    obj.position.set(base.x + side * 2.5 * tau, base.y + 16 * tau - 5 * tau * tau, base.z - 7 * tau);
    obj.quaternion.copy(q.setFromAxisAngle(sp.ax, sp.w * tau));
  };
  const seeK = (th, t) => sstep(th - T.SEE, th - T.SEE + 0.15, t);

  function update(t) {
    // だるま
    let z = Math.max(stZ(t), STOP_Z);
    if (t > T.wall) z = STOP_Z + 0.8 * sstep(T.wall, T.wall + 0.5, t);
    dar.g.position.set(0, R, z);
    let roll = ROLL_REST + (z - REST_Z) / R;
    if (t > T.rise) {
      const k = sstep(T.rise, T.riseEnd, t), tau = Math.max(0, t - T.riseEnd);
      roll = lerp(ROLL_REST, -4 * PI, k) + (t > T.riseEnd ? 0.1 * Math.sin(TAU * 1.1 * tau) * Math.exp(-2.2 * tau) : 0);
    }
    dar.ball.rotation.x = roll;
    // 八百屋
    {
      const k = seeK(T.hitShop, t), tau = t - T.hitShop;
      applyPose(shop, mix(P({ aR: [-0.4 - 0.5 * Math.sin(t * 6), 0.3] }), SHOP_FZ, k));
      shop.look(0, 0.1, k); shop.f.mouth.scale.set(1, 0.5 + 1.5 * k, 0.4);
      shop.root.position.set(-3.3, 1.6, shopZ); shop.root.rotation.set(0, 0, 0);
      if (tau > 0) fly(shop.root, V3(-3.3, 1.6, shopZ), tau, pspin[0], -1);
    }
    // 自転車
    {
      const k = seeK(T.hitBike, t), tau = t - T.hitBike, tf = T.hitBike - T.SEE;
      const zz = bikeZ - 1.6 * Math.max(0, tf - t);
      applyPose(rider, mix(RIDE(t * 7), RIDE_FZ, k)); rider.look(0, 0.1, k); rider.f.mouth.scale.set(1, 0.5 + 1.5 * k, 0.4);
      bike.position.set(2.8, 0, zz); bike.rotation.set(0, 0, 0);
      if (tau > 0) { const b = V3(2.8, 0, bikeZ); bike.position.set(b.x + 2.5 * tau, 16 * tau - 5 * tau * tau, b.z - 7 * tau); bike.quaternion.copy(q.setFromAxisAngle(pspin[1].ax, pspin[1].w * tau)); }
    }
    // 犬をつれた人と犬
    {
      const k = seeK(T.hitDog, t), tau = t - T.hitDog;
      applyPose(walker, mix(walkPose(t * 7), WALK_FZ, k)); walker.look(0, 0.1, k); walker.f.mouth.scale.set(1, 0.5 + 1.5 * k, 0.4);
      walker.root.position.set(-2.6, 1.6, dogZ); walker.root.rotation.set(0, 0, 0);
      const sw = 0.4 * Math.sin(t * 9) * (1 - k);
      dog.front[0].rotation.x = lerp(sw, -1.5, k); dog.front[1].rotation.x = -sw; dog.back[0].rotation.x = -sw; dog.back[1].rotation.x = sw;
      dog.tail.rotation.x = lerp(-0.5 + 0.3 * Math.sin(t * 12), -0.2, k); dog.head.rotation.set(-0.3 * k, 0, 0.35 * k); dog.torso.rotation.x = -0.25 * k;
      dogRoot.position.set(0.6, 0.7, dogZ + 0.3); dogRoot.rotation.set(0, 0, 0);
      if (tau > 0) { fly(walker.root, V3(-2.6, 1.6, dogZ), tau, pspin[2], -1); fly(dogRoot, V3(0.6, 0.7, dogZ + 0.3), tau * 1.05, pspin[3], 1); }
      // 引きひも
      walker.root.updateMatrixWorld(true); dogRoot.updateMatrixWorld(true);
      const a = handPos(walker.f.armR), b = dog.collar.localToWorld(V3(0, 0, 0)), d = b.clone().sub(a);
      leash.position.copy(a).add(b).multiplyScalar(0.5); leash.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); leash.scale.set(1, d.length(), 1);
    }
    // 空から子ども
    kids.forEach((kd, i) => {
      const tl = T.land[ORDER.indexOf(i)], dt = Math.max(0, tl - t);
      applyPose(kd, POSES[i]);
      kd.root.position.set(LAND_X[i], 1.6 + 20 * dt * dt + (t < tl - 2 ? 100 : 0), LAND_Z);
      kd.root.quaternion.copy(q.setFromAxisAngle(kspin[i].ax, kspin[i].w * dt));
      // 片足立ちの子がぐらっ
      if (i === 4) {
        const sk = t > T.sway ? Math.sin(TAU * 1.5 * (t - T.sway)) * Math.exp(-1.6 * (t - T.sway)) : 0;
        kd.f.inner.rotation.z = POSES[4].tilt + 0.3 * sk; kd.f.inner.rotation.x = 0.06 * sk;
        kd.look(0, lerp(0, -0.8, sstep(T.sway, T.sway + 0.2, t)), sstep(T.sway, T.sway + 0.2, t));
      } else {
        const lk = sstep(T.sway, T.sway + 0.2, t);
        kd.look(lk * (i < 4 ? 1 : 0), 0, lk * 0.6);
      }
      kd.f.mouth.scale.set(1, 0.5 + (t > T.sway ? 1.2 : 0), 0.4);
      kd.sweatAt(t > T.sway ? 1 : 0, t);
    });
    // カメラ：だるまの後ろを追う
    const cz = Math.max(z, STOP_Z) + 12, end = sstep(T.wall, T.land[0], t);
    cam.position.set(lerp(2.5, 0, end), lerp(16, 8.5, end), lerp(cz, -9.5, end));
    cam.lookAt(0, lerp(1, 0.6, end), lerp(z - 16, -30, end));
    const rumble = t < T.wall ? 0.1 : t < T.wall + 0.5 ? 0.35 * (1 - (t - T.wall) / 0.5) : 0;
    const landK = T.land.reduce((a, tl) => a + (t > tl && t < tl + 0.2 ? 0.06 * (1 - (t - tl) / 0.2) : 0), 0);
    cam.position.add(shake(t, rumble + landK));
  }
  const samples = t => (t < T.wall + 0.6 ? 24 : t < T.land[4] + 0.2 ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.2 };
}

// ================= 自前の文字（掛け声と「動いた人」） =================
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const call = mk('left:540px;top:250px;font-size:94px;-webkit-text-stroke:18px #000;');
  const moved = mk('left:540px;top:1450px;font-size:80px;-webkit-text-stroke:16px #000;');
  const rounds = [[T.c1, T.koro1, T.back1], [T.c2, T.koro2, T.camKids]];
  return function draw(t) {
    const rd = rounds.find(([a, , e]) => t >= a && t < e);
    if (rd) {
      const list = [...chant(rd[0]), ...KORO.map((c, i) => [rd[1] + i * KORO_DT, c])].filter(x => t >= x[0]);
      const last = list[list.length - 1];
      call.innerHTML = list.map(([, c], i) => (i >= 6 ? `<span style="color:#ffe033">${c}</span>` : c)).join('');
      call.style.opacity = 1 - sstep(rd[2] - 0.2, rd[2], t);
      call.style.transform = `translate(-50%,-50%) scale(${0.85 + 0.15 * pop(t - last[0])})`;
    } else call.style.opacity = 0;
    if (t >= T.c1) {
      const popAt = [T.hitDog + 0.4, T.final].filter(x => t >= x).pop() ?? -9;
      const big = t >= T.final ? 1.35 : 1;
      moved.innerHTML = '動いた人：<span style="color:#ffe033;font-size:120px">0</span>人';
      moved.style.opacity = sstep(T.c1, T.c1 + 0.3, t);
      moved.style.transform = `translate(-50%,-50%) scale(${big * pop(t - popAt)})`;
    } else moved.style.opacity = 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), park = buildPark(stage), street = buildStreet(stage), text = createText();
  function frame(t) {
    stage.draw(t < T.cut ? park : street, t, FPS);
    ui.title(t, '<b>だるまさん</b>が<br>本当にころんだ', { to: T.title });
    ui.header(t, 'だるまさんが本当にころんだ');
    text(t);
    ui.flash(t, T.cut, { pre: 0.1, post: 0.3 });
    ui.fade(t, DUR, 0.25);
  }
  return { frame };
}
