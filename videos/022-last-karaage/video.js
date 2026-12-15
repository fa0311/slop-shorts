// 022 最後の1個のからあげ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '最後の1個のからあげ', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const TABLE_R = 1.3, TABLE_H = 1.35, SEAT_R = 1.85;
const STICK = 1.41; // 肩から箸先まで（腕 0.86＋箸 0.55）
const K = V3(0, 1.55, 0); // からあげの中心（皿が中央にあるとき）
const KR = 0.24; // からあげの半径
const UP = V3(0, 1, 0);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// ---- からあげ：凸凹にした球を7個重ねる ----
function makeKaraage() {
  const g = new THREE.Group(), r = rng(22);
  const c0 = new THREE.Color(0xb9722d), c1 = new THREE.Color(0x8a4b16);
  const lumps = [[0, 0, 0, 0.12], [0.09, 0.02, 0.04, 0.09], [-0.08, 0.01, 0.05, 0.09], [0.02, 0.04, -0.09, 0.09], [-0.05, 0.08, -0.03, 0.08], [0.06, 0.08, 0.03, 0.07], [-0.02, -0.02, 0.1, 0.08]];
  for (const [x, y, z, s] of lumps) {
    const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, ph = r() * 10;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const d = 1 + 0.16 * Math.sin(vx * 7 + ph) * Math.sin(vy * 6 + ph * 2) * Math.sin(vz * 8 + ph * 3) + 0.07 * Math.sin(vx * 19 + vy * 17 + vz * 13 + ph);
      p.setXYZ(i, vx * d, vy * d * 0.85, vz * d);
    }
    geo.computeVertexNormals();
    const m = mesh(geo, M(c0.clone().lerp(c1, r()), { roughness: 0.8 })); m.scale.setScalar(s); m.position.set(x, y, z); g.add(m);
  }
  return g;
}

// ---- 居酒屋の大皿（からあげ・パセリつき） ----
function makePlatter() {
  const g = new THREE.Group();
  const d = mesh(new THREE.CylinderGeometry(0.48, 0.36, 0.06, 48), M(0xf4f1ea, { roughness: 0.25 })); d.position.y = 0.03; g.add(d);
  const rim = mesh(new THREE.TorusGeometry(0.44, 0.018, 8, 48), M(0x2b4c7e, { roughness: 0.3 }), false); rim.rotation.x = Math.PI / 2; rim.position.y = 0.062; g.add(rim);
  const kara = makeKaraage(); kara.scale.setScalar(1.4); kara.position.y = K.y - TABLE_H; g.add(kara);
  const pm = M(0x3f9b3a, { roughness: 0.8 }), pr = rng(5);
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.SphereGeometry(0.035, 10, 8), pm, false); s.position.set(-0.2 + pr() * 0.08, 0.09 + pr() * 0.03, -0.13 + pr() * 0.08); g.add(s); }
  return { g, kara };
}
function makeLemon() {
  const g = new THREE.Group();
  const peel = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 20, 1, false, 0, Math.PI), M(0xf5d33f, { roughness: 0.5 }));
  peel.rotation.z = Math.PI / 2; g.add(peel);
  return g;
}

// ---- 卓の小物 ----
function makeJug() {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.36, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, roughness: 0.05 })); glass.position.y = 0.18; g.add(glass);
  const beer = mesh(new THREE.CylinderGeometry(0.125, 0.12, 0.27, 24), M(0xf2b51c, { roughness: 0.3, emissive: 0x5a3a00, emissiveIntensity: 0.25 })); beer.position.y = 0.14; g.add(beer);
  const foam = mesh(new THREE.CylinderGeometry(0.135, 0.127, 0.08, 24), M(0xfffaf0, { roughness: 0.9 })); foam.position.y = 0.315; g.add(foam);
  const h = mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }), false); h.rotation.z = -Math.PI / 2; h.position.set(0.15, 0.18, 0); g.add(h);
  return g;
}
const makeSmallPlate = () => { const m = mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.035, 24), M(0xe6e0d6, { roughness: 0.6 })); m.position.y = 0.018; const g = new THREE.Group(); g.add(m); return g; };
function makeOshibori() { const m = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 14), M(0xf8f8f8, { roughness: 0.95 })); m.rotation.z = Math.PI / 2; m.position.y = 0.05; const g = new THREE.Group(); g.add(m); return g; }
function makeEdamameBowl() {
  const g = new THREE.Group();
  const b = mesh(new THREE.CylinderGeometry(0.17, 0.11, 0.1, 24), M(0x7a3b2e, { roughness: 0.6 })); b.position.y = 0.05; g.add(b);
  const pm = M(0x6fbf3a, { roughness: 0.6 }), r = rng(9);
  for (let i = 0; i < 10; i++) { const p = mesh(new THREE.CapsuleGeometry(0.025, 0.08, 4, 8), pm, false); p.position.set((r() - 0.5) * 0.18, 0.11 + r() * 0.03, (r() - 0.5) * 0.18); p.rotation.set(Math.PI / 2, 0, r() * TAU); g.add(p); }
  return g;
}

// ---- 人物（白目と黒目、箸、スマホつき） ----
function makePerson(scene, shirt, deg) {
  const f = makeFigure({ shirt });
  const a = deg * Math.PI / 180, pos = V3(Math.cos(a) * SEAT_R, 0, Math.sin(a) * SEAT_R);
  f.g.position.copy(pos); f.g.lookAt(0, 0, 0); scene.add(f.g);
  const fwd = pos.clone().negate().normalize(), side = UP.clone().cross(fwd).normalize();
  f.eyes.forEach(e => e.scale.setScalar(0));
  const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff }), pupM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyes = [-0.2, 0.2].map(x => {
    const c = V3(x * 1.1, 0.08, 0.37);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), whiteM); w.position.copy(c); f.head.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), pupM); f.head.add(p);
    return { c, p };
  });
  // 箸
  const sm = M(0xf0d9a8, { roughness: 0.5 });
  for (const dx of [-0.03, 0.03]) { const s = mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.6, 8), sm); s.position.set(dx, -0.86 - 0.27, 0); f.armR.add(s); }
  const tip = new THREE.Object3D(); tip.position.set(0, -STICK, 0); f.armR.add(tip);
  // スマホ（左手）
  const phone = mesh(new THREE.BoxGeometry(0.22, 0.38, 0.03), M(0x111111, { roughness: 0.3 }), false); phone.position.set(0, -0.98, 0.04); f.armL.add(phone);
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.33), glowM(0xbfe3ff, 1.6)); s.position.z = 0.017; phone.add(s); }
  // 卓の小物（各人の前）
  const at = (k, s, y = TABLE_H) => pos.clone().addScaledVector(fwd, k).addScaledVector(side, s).setY(y);
  const plate = makeSmallPlate(); plate.position.copy(at(1.0, 0.3)); scene.add(plate);
  const jug = makeJug(); jug.position.copy(at(0.9, -0.45)); jug.rotation.y = a; scene.add(jug);
  const osh = makeOshibori(); osh.position.copy(at(0.68, -0.05)); osh.rotation.y = -a; scene.add(osh);
  return { ...f, pos, fwd, side, eyes, tip, phone, plateAt: at(1.0, 0.3, TABLE_H + 0.06), at };
}

// 箸先を目標の点に置く：体の前傾を探して肩からの距離を STICK に合わせ、右腕をその向きへ回す
const _s = V3(), _l = V3(), _d = V3(), DOWN = V3(0, -1, 0);
function aim(p, target) {
  const dist = lean => { p.inner.rotation.x = lean; p.g.updateMatrixWorld(true); return p.inner.localToWorld(_s.copy(p.armR.position)).distanceTo(target); };
  let lo = -0.35, hi = 0.6;
  if (dist(lo) <= STICK) hi = lo; else if (dist(hi) >= STICK) lo = hi;
  else for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; if (dist(m) > STICK) lo = m; else hi = m; }
  p.inner.rotation.x = (lo + hi) / 2; p.g.updateMatrixWorld(true);
  p.inner.worldToLocal(_l.copy(target)); _d.copy(_l).sub(p.armR.position).normalize();
  p.armR.quaternion.setFromUnitVectors(DOWN, _d);
}
// 顔を headT へ（重み w）、黒目を eyeT へ向ける
function look(p, headT, w, eyeT) {
  p.g.updateMatrixWorld(true);
  p.inner.worldToLocal(_l.copy(headT));
  const dx = _l.x, dz = _l.z - 0.2, dy = _l.y - 2.55;
  p.head.rotation.set(clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -0.3, 0.3) * w, clamp(Math.atan2(dx, dz), -1.1, 1.1) * w, 0, 'YXZ');
  p.head.updateMatrixWorld(true);
  p.head.worldToLocal(_l.copy(eyeT));
  for (const e of p.eyes) {
    _d.copy(_l).sub(e.c).normalize(); _d.z = Math.max(_d.z, 0.3); _d.normalize();
    e.p.position.copy(e.c).addScaledVector(_d, 0.12);
  }
}
// 区間 [[時刻, 値], ...] を時刻で補間（ベクトル）
function track(keys, t, out) {
  if (t <= keys[0][0]) return out.copy(keys[0][1]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1];
    if (t < t1) return out.lerpVectors(a, b, sstep(t0, t1, t));
  }
  return out.copy(keys[keys.length - 1][1]);
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1c14);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.1, pos: [3, 10, 6], range: 5 });
  const warm = new THREE.PointLight(0xffc27a, 5, 14); warm.position.set(0, 4.8, 0.5); scene.add(warm);
  // 床（板目）と奥の壁
  const floorT = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#654429' : '#73502f'; g.fillRect(0, i * 64, w, 64); g.fillStyle = 'rgba(30,15,5,.6)'; g.fillRect(0, i * 64, w, 3); g.fillRect((i * 173) % 480, i * 64, 3, 64); } }, [6, 6]);
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: floorT, roughness: 0.85 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(14, 7), M(0x3b2a20, { roughness: 0.9 }), false); wall.position.set(0, 3.5, -4.5); scene.add(wall);
  ['からあげ', '枝豆', '生ビール', '焼き鳥', 'だし巻き'].forEach((s, i) => {
    const tx = canvasTex(128, 512, (g, w, h) => { g.fillStyle = '#f3e6c4'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a10'; g.font = 'bold 86px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'top'; [...s].forEach((c, k) => g.fillText(c, w / 2, 20 + k * 94)); });
    const m = mesh(new THREE.PlaneGeometry(0.42, 1.68), M(0xffffff, { map: tx, roughness: 0.9 }), false); m.position.set(-1.8 + i * 0.9, 2.6, -4.48); scene.add(m);
  });
  for (const x of [-3.2, 3.2]) {
    const ch = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), glowM(0xff4a2a, 1.4)); ch.scale.y = 1.3; ch.position.set(x, 2.7, -4.0); scene.add(ch);
    for (const y of [0.55, -0.55]) { const r = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 16), M(0x111111), false); r.position.set(x, 2.7 + y * 1.1, -4.0); scene.add(r); }
  }
  // テーブル
  const top = mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 0.1, 64), M(0x8a5a2b, { roughness: 0.55 })); top.position.y = TABLE_H - 0.05; scene.add(top);
  const edge = mesh(new THREE.TorusGeometry(TABLE_R, 0.05, 8, 64), M(0x5e3a1a)); edge.rotation.x = Math.PI / 2; edge.position.y = TABLE_H - 0.05; scene.add(edge);
  const leg = mesh(new THREE.CylinderGeometry(0.18, 0.5, TABLE_H - 0.1, 24), M(0x3a2414)); leg.position.y = (TABLE_H - 0.1) / 2; scene.add(leg);
  // 大皿・レモン・湯気
  const platter = makePlatter(); scene.add(platter.g);
  const lemon = makeLemon(); scene.add(lemon);
  const puffs = [], pr = rng(31);
  for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); scene.add(m); puffs.push({ m, ph: i * 0.15, dx: (pr() - 0.5) * 0.2, dz: (pr() - 0.5) * 0.2 }); }
  // 4人
  const P = [makePerson(scene, 0xe5484d, 205), makePerson(scene, 0x2f7df6, 252), makePerson(scene, 0x22b573, 288), makePerson(scene, 0xf5b301, 335)];
  const [A, B, C, D] = P;
  const bowl = makeEdamameBowl(); bowl.position.set(Math.cos(228 * Math.PI / 180) * 0.92, TABLE_H, Math.sin(228 * Math.PI / 180) * 0.92); scene.add(bowl);
  const pod = mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), M(0x6fbf3a, { roughness: 0.6 }), false); scene.add(pod);
  // 店員（エプロンと三角巾）
  const clerk = makeFigure({ shirt: 0xf4f4f4, standing: true }); scene.add(clerk.g);
  const apron = mesh(new THREE.BoxGeometry(0.78, 1.0, 0.08), M(0x2b3a67, { roughness: 0.8 })); apron.position.set(0, 1.25, 0.46); clerk.inner.add(apron);
  const bandana = mesh(new THREE.SphereGeometry(0.565, 24, 12, 0, TAU, 0, Math.PI / 2.2), M(0xffffff, { roughness: 0.8 })); bandana.rotation.x = -0.35; bandana.position.y = 0.05; clerk.head.add(bandana);
  const knot = mesh(new THREE.ConeGeometry(0.12, 0.3, 10), M(0xffffff, { roughness: 0.8 })); knot.position.set(0, 0.15, -0.58); knot.rotation.x = -2.2; clerk.head.add(knot);

  // 箸先の目標
  const restOf = p => p.plateAt.clone().add(V3(0, 0.04, 0));
  const near = (p, gap) => K.clone().addScaledVector(p.fwd, -(KR + gap)).add(V3(0, 0.04, 0)); // からあげから gap 手前
  const lemonHome = V3(0.2, TABLE_H + 0.09, 0.14);
  const podFace = A.pos.clone().addScaledVector(A.fwd, 1.1).setY(2.35);
  const keysA = [[T.aReach, restOf(A)], [T.aStop, near(A, 0.25)], [T.aBack, near(A, 0.25)], [T.aBackEnd, restOf(A)], [T.edaGo, restOf(A)], [T.edaGrab, bowl.position.clone().add(V3(0, 0.14, 0))], [T.edaUp, podFace], [T.edaEat + 0.3, podFace], [T.edaEat + 0.8, restOf(A)]];
  const bcStop = p => K.clone().addScaledVector(p.fwd, -0.3).add(V3(0, 0.22, 0));
  const keysBC = p => [[T.bcReach, restOf(p)], [T.bcStop, bcStop(p)], [T.bcBack, bcStop(p)], [T.bcBackEnd, restOf(p)]];
  const keysD = [[T.dReach, restOf(D)], [T.dGrab, lemonHome.clone().add(V3(0, 0.03, 0))], [T.dDrop, D.plateAt.clone().add(V3(0, 0.07, 0))], [T.dDrop + 0.5, restOf(D)]];
  const tracks = [keysA, keysBC(B), keysBC(C), keysD];
  const tipT = V3(), headT = V3(), eyeT = V3(), tmp = V3(), hands = V3(), h2 = V3();
  const clerkFrom = V3(3.9, 0, 2.2), clerkAt = V3(Math.cos(0.52) * 1.95, 0, Math.sin(0.52) * 1.95), clerkTo = V3(6.5, 0, 3.6);

  function update(t) {
    // 店員と大皿
    const cin = sstep(T.clerkIn, T.clerkAt, t), cout = sstep(T.lift, T.gone, t);
    clerk.g.position.lerpVectors(clerkFrom, clerkAt, cin).lerp(clerkTo, cout);
    clerk.g.lookAt(lerp(0, 8, cout), 0, lerp(0, 5, cout));
    const walk = Math.sin(TAU * 2 * t) * (cin * (1 - cin) * 4 + cout * (1 - cout) * 4);
    clerk.inner.rotation.x = 0.25 * sstep(17.7, T.clerkAt, t) * (1 - cout * 0.6);
    const reach = sstep(17.7, T.clerkAt, t);
    clerk.armR.rotation.set(-lerp(0.2 + 0.3 * walk, 1.25, reach), 0, 0.35 * reach);
    clerk.armL.rotation.set(-lerp(0.2 - 0.3 * walk, 1.25, reach), 0, -0.35 * reach);
    clerk.g.updateMatrixWorld(true);
    clerk.armR.localToWorld(hands.set(0, -0.86, 0)); clerk.armL.localToWorld(h2.set(0, -0.86, 0)); hands.add(h2).multiplyScalar(0.5).add(V3(0, -0.12, 0));
    platter.g.position.set(0, TABLE_H, 0).lerp(hands, sstep(T.clerkAt, T.lift, t));
    const kw = platter.kara.getWorldPosition(tmp).clone();
    // レモン
    if (t < T.dGrab) lemon.position.copy(lemonHome);
    lemon.rotation.set(0, 0.6, 0);
    // 湯気
    const steam = 1 - sstep(T.steamOff, T.steamGone, t);
    puffs.forEach(p => {
      const k = (((t - p.ph * 8) % 1.2) + 1.2) % 1.2 / 1.2;
      p.m.scale.setScalar(lerp(0.04, 0.12, k));
      p.m.position.set(kw.x + p.dx + 0.04 * Math.sin(TAU * k + p.ph * 9), kw.y + 0.15 + 0.5 * k, kw.z + p.dz);
      p.m.material.opacity = 0.5 * Math.sin(Math.PI * k) * steam;
    });
    // 4人
    const phone = sstep(T.skip, T.phoneUp, t) * (1 - sstep(T.hour, T.phoneDown, t));
    const creep = sstep(T.creep, T.creepEnd, t), downK = sstep(T.down, T.downEnd, t);
    P.forEach((p, i) => {
      // 箸先
      track(tracks[i], t, tipT);
      if (t >= T.creep) tipT.lerpVectors(restOf(p), near(p, 0.1), creep).lerp(restOf(p), downK);
      aim(p, tipT);
      // 左手のスマホ
      p.armL.rotation.set(-lerp(0.75, 2.05, phone), 0, -0.15 * phone);
      // 目線：既定はからあげ
      eyeT.copy(kw); headT.copy(kw); let hw = 0.6;
      if (i > 0) { const k = sstep(T.look, T.lookEnd, t) * (1 - sstep(T.aBackEnd, T.edaUp, t)); A.head.getWorldPosition(tmp); eyeT.lerp(tmp, k); headT.lerp(tmp, k); }
      if (i === 0 && t > T.edaGo && t < T.edaEat + 0.8) { eyeT.copy(pod.position); headT.copy(pod.position); }
      if (i === 3 && t > T.dReach && t < T.dDrop + 0.5) { eyeT.copy(lemon.position); headT.copy(lemon.position); }
      if (i === 1 || i === 2) { const k = sstep(6.5, 6.8, t) * (1 - sstep(T.bcBack, T.bcBackEnd, t)); const o = P[3 - i].head.getWorldPosition(tmp); eyeT.lerp(o, k); }
      if (phone > 0) { p.phone.getWorldPosition(tmp); headT.lerp(tmp, phone); hw = lerp(0.6, 0.9, phone); }
      look(p, headT, hw, eyeT);
      p.head.getWorldPosition(tmp); p.phone.lookAt(tmp);
      // 表情：にらみ合いで目を細める、皿が消えたら目を丸く
      const stare = sstep(T.creep, T.creepEnd, t) * (1 - sstep(T.clerkIn, T.clerkAt, t));
      const shock = sstep(T.lift, T.gone, t) * (1 - sstep(T.down, T.downEnd, t) * 0.5);
      p.head.children.filter(c => c.geometry?.parameters?.radius === 0.16).forEach(w => w.scale.set(1 + 0.2 * shock, (1 - 0.45 * stare) * (1 + 0.2 * shock), 1));
      p.mouth.scale.set(1 + 0.3 * shock, 0.5 + 1.2 * shock, 0.4);
    });
    // 持たれる物（枝豆・レモン）は箸先に付く
    A.tip.getWorldPosition(tmp);
    if (t < T.edaGrab) pod.scale.setScalar(0);
    else { pod.scale.setScalar(t < T.edaEat ? 1 : 0); pod.position.copy(tmp); pod.rotation.set(0, 0, Math.PI / 2); }
    if (t >= T.dGrab) {
      D.tip.getWorldPosition(tmp);
      if (t < T.dDrop) lemon.position.copy(tmp).add(V3(0, -0.02, 0));
      else lemon.position.copy(D.plateAt).add(V3(0, 0.05, 0));
    }
    // カメラ
    const push = sstep(T.hour, T.clerkIn, t);
    cam.position.set(0, lerp(8.4, 7.6, push), lerp(6.4, 5.6, push));
    cam.lookAt(0, lerp(2.5, 2.4, push), lerp(-1.3, -1.1, push));
  }
  const headTop = p => () => { const q = p.head.getWorldPosition(V3()); return q.add(V3(-q.x * 0.45, 0.95, 0)); };
  const anchors = { A: headTop(A), B: () => headTop(B)().add(V3(-0.45, 0.1, 0)), C: () => headTop(C)().add(V3(0.45, -0.25, 0)), D: headTop(D), clerk: () => V3(clerkAt.x * 0.4, 3.6, clerkAt.z), end0: () => V3(-0.55, 3.9, -1.2), end1: () => V3(0.45, 3.3, -0.6) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), a = main.anchors, cam = main.cam;
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '最後の1個の<br><b>からあげ</b><br>誰が取る？', { to: T.title });
    ui.header(t, '最後の1個のからあげ', { from: T.header });
    if (t >= T.title) { const e = TL.elapsed(t); ui.counter(t, { pill: '経過', num: e.num, unit: e.unit, popAt: e.popAt }); }
    const B = TL.BUB;
    ui.bubble(t, [...B.A, ...B.D], t < 8 ? a.A() : a.D(), cam, 0);
    ui.bubble(t, B.B, a.B(), cam, 0);
    ui.bubble(t, B.C, a.C(), cam, 1);
    ui.bubble(t, B.clerk, a.clerk(), cam, 1);
    ui.bubble(t, B.end0, a.end0(), cam, 0);
    ui.bubble(t, B.end1, a.end1(), cam, 1);
    ui.stamp(t, TL.STAMPS);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
