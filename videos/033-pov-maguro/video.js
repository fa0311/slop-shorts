// 033 回転寿司のマグロ視点
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 店は videos/001-kaiten-sushi/ から写した。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeSushi, makePlate, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '回転寿司のマグロ視点', duration: TL.DUR, fps: TL.FPS };
const { FPS, LAP_T, CUT, clamp, lerp, sstep, lapPhase, lapAt } = TL;
const FOV = 75, EYE = V3(0, 1.0, 0.55), PITCH = -0.28, SINK = -0.6;

// 自分（皿＋マグロ）とその目にあるカメラ
function makeRider(cam) {
  const g = new THREE.Group(); g.rotation.order = 'YXZ';
  const plate = makePlate(0xf5b301); plate.scale.setScalar(1.25); g.add(plate);
  const su = makeSushi('maguro'); su.scale.setScalar(1.1); su.position.y = 0.075; g.add(su);
  const head = new THREE.Group(); head.rotation.order = 'YXZ'; head.position.copy(EYE); g.add(head); head.add(cam);
  return { g, plate, su, head };
}
// 向き d（水平）を見る yaw
const yawOf = d => Math.atan2(-d.x, -d.z);
// 目を輝かせる白い光
function sparkle(fig) {
  return fig.eyes.map(e => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); s.position.set(0.025, 0.03, 0.06); e.add(s); return s; });
}

// ============ 場面1: 店内（1〜12周目） ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 400);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [5, 14, 7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 0); scene.add(warm);

  const grass = mesh(new THREE.PlaneGeometry(600, 600), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; scene.add(grass);
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(15, 15.5), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -0.75); scene.add(floor);
  // 遠くのビル（壁がはがれたあとに見える）
  const br = rng(5), bm = M(0xe8dcc8, { roughness: 0.9 });
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + br() * 0.2, r = 30 + br() * 20, h = 5 + br() * 16; const b = mesh(new THREE.BoxGeometry(5, h, 5), bm, false); b.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); scene.add(b); }
  // 壁4枚と天井（はがれて飛ぶ）
  const wallM = M(0x8c3b2a, { roughness: 0.9 });
  const pieces = [];
  const ceil = mesh(new THREE.BoxGeometry(15.4, 0.3, 16), M(0x3a2a22, { roughness: 0.9 }), false); ceil.position.set(0, 8, -0.75); scene.add(ceil);
  pieces.push({ m: ceil, base: ceil.position.clone(), dir: V3(0.2, 1, -0.3).normalize(), axis: 'x' });
  for (const [x, z, ry, len] of [[0, -8.5, 0, 15.4], [-7.5, -0.75, Math.PI / 2, 15.5], [0, 7.0, 0, 15.4], [7.5, -0.75, Math.PI / 2, 15.5]]) {
    const wl = mesh(new THREE.BoxGeometry(len, 8, 0.4), wallM, false); wl.position.set(x, 4, z); wl.rotation.y = ry; scene.add(wl);
    pieces.push({ m: wl, base: wl.position.clone(), ry, dir: V3(x, 0, z).normalize() });
  }
  const menuT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a14'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.fillText('まぐろ  サーモン  玉子', 30, h / 2); });
  const menu = mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshStandardMaterial({ map: menuT, roughness: 0.9 }), false); menu.position.set(0, 4.6, 0.21); pieces[1].m.add(menu);

  // カウンターとレーン
  const counter = mesh(new THREE.CylinderGeometry(3.75, 3.75, 1.0, 72), M(0xd9a05b, { roughness: 0.5 })); counter.position.y = 0.5; scene.add(counter);
  const edge = mesh(new THREE.TorusGeometry(3.75, 0.06, 8, 96), M(0x6b3f1d)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.0; scene.add(edge);
  const belt = mesh(new THREE.RingGeometry(2.45, 3.5, 96), M(0x2d3340, { roughness: 0.4, metalness: 0.3 }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 1.012; scene.add(belt);
  const island = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.35, 64), M(0xf2e3c6)); island.position.y = 0.675; scene.add(island);
  const islandTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 64), M(0x8a5a2b), false); islandTop.position.y = 1.36; scene.add(islandTop);
  // ほかの皿
  const TYPES = ['salmon', 'tamago', 'ebi', 'kappa', 'salmon', 'tamago', 'ebi'], RIMS = [0x2f7df6, 0xe5484d, 0x22b573, 0x8b5cf6, 0x2f7df6, 0xe5484d, 0x22b573];
  const others = TYPES.map((ty, i) => { const pl = makePlate(RIMS[i]); pl.scale.setScalar(1.25); const su = makeSushi(ty); su.position.y = 0.06; pl.add(su); scene.add(pl); return { pl, off: (i + 1) / 8 * TAU }; });

  // 板前
  const chef = makeFigure({ shirt: 0xffffff, chef: true }); chef.g.position.set(0, -0.35, 0); chef.g.scale.setScalar(0.85); chef.stool.visible = false; scene.add(chef.g);
  // 主人公と客
  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xffcf33, sticks: true }); hero.g.position.set(0, SINK, -5.0); hero.g.scale.setScalar(1.3); scene.add(hero.g);
  const spark = sparkle(hero);
  const SHIRTS = [0xe5484d, 0x22b573, 0x8b5cf6, 0xf59e0b, 0x14b8a6, 0xec4899];
  const extras = SHIRTS.map((c, i) => {
    const a = -Math.PI / 2 + (i + 1) * TAU / 7, f = makeFigure({ shirt: c });
    f.g.position.set(Math.cos(a) * 4.75, SINK, Math.sin(a) * 4.75); f.g.lookAt(0, SINK, 0); scene.add(f.g); return f;
  });

  const rider = makeRider(cam); scene.add(rider.g);
  const PHI0 = -Math.PI / 2 + 0.85 * TAU, R = 3.0;
  const ang = t => PHI0 - TAU * lapPhase(t);
  const v = V3(), o = V3(), d = V3();
  function update(t) {
    const a = ang(t);
    rider.g.position.set(Math.cos(a) * R, 1.02, Math.sin(a) * R);
    v.set(Math.sin(a), 0, -Math.cos(a)); o.set(Math.cos(a), 0, Math.sin(a));
    const beta = lerp(-1.35, 0.42, sstep(1.2, 2.2, t));
    d.copy(v).multiplyScalar(Math.cos(beta)).addScaledVector(o, Math.sin(beta));
    rider.g.rotation.set(0, yawOf(d), 0.06 * sstep(WIND0, 9.5, t));
    const sh = 0.004 + 0.08 * sstep(TL.PEEL[0] - 0.4, 9.5, t);
    rider.head.position.set(EYE.x + sh * Math.sin(t * 53), EYE.y + sh * Math.sin(t * 67 + 1), EYE.z);
    rider.head.rotation.set(PITCH + 0.05 * sstep(1.2, 2.2, t), 0, 0.5 * sh * Math.sin(t * 47));
    others.forEach(p => { const b = a + p.off; p.pl.position.set(Math.cos(b) * R, 1.02, Math.sin(b) * R); p.pl.rotation.y = -b; });
    // 板前：はじめはこちらを見る。3周目から回り出す
    chef.g.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)) - TAU * lapPhase(t) * 0.5 * sstep(4.6, 6.4, t);
    // 主人公
    const wind = sstep(WIND0, 7.6, t);
    let reach = 0;
    for (const n of TL.REACH_N) reach = Math.max(reach, bump(t, TL.PASS(n) - 0.12, n === 1 ? 0.3 : 0.16));
    hero.inner.rotation.x = 0.3 * reach - 0.45 * wind + 0.04 * wind * Math.sin(t * 50);
    hero.armR.rotation.x = -(0.35 + 1.2 * reach) * (1 - wind) - 2.6 * wind; hero.armR.rotation.z = 0.25 * (1 - reach);
    hero.armL.rotation.x = -0.3 - 2.3 * wind; hero.armL.rotation.z = -0.25;
    hero.head.rotation.x = -0.25 + 0.2 * reach + 0.1 * wind * Math.sin(t * 41);
    const glow = sstep(1.8, 2.3, t) * (1 - sstep(3.2, 3.6, t));
    const ey = 1 + 0.4 * glow + 0.7 * sstep(4.0, 6.5, t); hero.eyes.forEach(e => e.scale.setScalar(ey)); spark.forEach(s => s.scale.setScalar(glow + 0.001));
    hero.mouth.scale.set(1 + wind, 0.5 + 0.8 * glow + 1.6 * sstep(4.0, 6.5, t), 0.4);
    const ct = t - TL.CAP_T;
    if (ct > 0) { hero.cap.position.set(Math.sin(ct * 3) * 0.6, 0.12 + 6 * ct - 2 * ct * ct, -9 * ct); hero.cap.rotation.set(ct * 9, ct * 4, 0); }
    else { hero.cap.position.set(0, 0.12, 0); hero.cap.rotation.set(-0.55, 0, 0); }
    extras.forEach((e, k) => { e.inner.rotation.x = -0.35 * wind + 0.03 * wind * Math.sin(t * 40 + k); e.eyes.forEach(x => x.scale.setScalar(1 + 0.8 * sstep(4.0, 6.0, t))); e.mouth.scale.set(1, 0.5 + 1.5 * sstep(4.5, 6.5, t), 0.4); });
    // 天井と壁：震えてからはがれて飛ぶ
    pieces.forEach((p, i) => {
      const tau = t - TL.PEEL[i], rattle = sstep(TL.PEEL[0] - 0.4, TL.PEEL[0], t);
      p.m.position.copy(p.base);
      if (tau <= 0) { p.m.position.y += 0.06 * rattle * Math.sin(t * 61 + i * 2); if (p.ry !== undefined) p.m.rotation.set(0.02 * rattle * Math.sin(t * 43 + i), p.ry, 0); return; }
      p.m.position.addScaledVector(p.dir, 12 * tau + 20 * tau * tau); p.m.position.y += 9 * tau;
      if (p.ry !== undefined) p.m.rotation.set(-2.2 * tau * Math.sign(p.base.z || 1), p.ry, 1.5 * tau * Math.sign(p.base.x || 0));
      else p.m.rotation.set(1.4 * tau, 0, 0.8 * tau);
    });
  }
  const WIND0 = TL.WIND;
  const samples = t => { const deg = (lapPhase(t + 1 / FPS) - lapPhase(t)) * 360; return Math.round(clamp(deg * 0.6 / 0.45, 8, 48)); };
  return { scene, cam, update, samples, bloom: () => 0.2 };
}

// ============ 場面2: 街の空 → 雲 ============
function buildSky(stage) {
  const scene = new THREE.Scene(); const sky = new THREE.Color(0x9fd4ff); scene.background = sky.clone();
  scene.fog = new THREE.Fog(0x9fd4ff, 120, 900);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 3000);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [70, 150, 60], range: 150, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(6000, 6000), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const road = mesh(new THREE.PlaneGeometry(250, 250), M(0x6b707b, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; scene.add(road);
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 20); });
  const r = rng(11), NG = 20, SP = 6, bs = [];
  const pal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0, 0xf0e2a8];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) {
    if (Math.abs(ix) <= 1 && Math.abs(iz) <= 1) continue; if (r() < 0.12) continue;
    bs.push({ x: ix * SP, z: iz * SP, h: 3 + r() ** 2 * 27, col: pal[Math.floor(r() * pal.length)] });
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 1, 4), M(0xffffff, { map: winT, roughness: 0.8 }), bs.length);
  const D = new THREE.Object3D(), c = new THREE.Color();
  bs.forEach((b, i) => { D.position.set(b.x, b.h / 2, b.z); D.scale.set(1, b.h, 1); D.updateMatrix(); bm.setMatrixAt(i, D.matrix); bm.setColorAt(i, c.setHex(b.col)); });
  bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  // 雲
  const NC = 500, cr = rng(17);
  const cm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), M(0xffffff, { roughness: 1 }), NC);
  for (let i = 0; i < NC; i++) { const a = cr() * TAU, rr = 260 * Math.sqrt(cr()), s = 6 + cr() * 10; D.position.set(Math.cos(a) * rr, 70 + cr() * 25, Math.sin(a) * rr); D.scale.set(s * 1.6, s * 0.6, s); D.updateMatrix(); cm.setMatrixAt(i, D.matrix); }
  scene.add(cm);
  const rider = makeRider(cam); scene.add(rider.g);
  const f = V3(), o = V3(), d = V3(), white = new THREE.Color(0xf4f8ff);
  function update(t) {
    const tau = t - CUT.sonic, th = 1.4 * tau + 0.25 * tau * tau, R = 18 + 25 * tau, h = 3 + 90 * sstep(0.4, 3.0, tau);
    rider.g.position.set(Math.cos(th) * R, h, Math.sin(th) * R);
    f.set(-Math.sin(th), 0, Math.cos(th)); o.set(Math.cos(th), 0, Math.sin(th));
    const beta = 0.3; d.copy(f).multiplyScalar(Math.cos(beta)).addScaledVector(o, Math.sin(beta));
    rider.g.rotation.set(0, yawOf(d), -0.15);
    const sh = 0.03;
    rider.head.position.set(EYE.x + sh * Math.sin(t * 53), EYE.y + sh * Math.sin(t * 67 + 1), EYE.z);
    rider.head.rotation.set(PITCH + lerp(-0.05, 0.25, sstep(0, 3, tau)), 0, 0);
    // 雲に入ると白くなる
    const k = sstep(2.2, 3.0, tau);
    scene.fog.color.copy(sky).lerp(white, k); scene.background.copy(sky).lerp(white, k);
    scene.fog.near = lerp(120, 2, k); scene.fog.far = lerp(900, 40, k);
  }
  return { scene, cam, update, samples: () => 24, bloom: () => 0.25 };
}

// ============ 場面3: 宇宙（地球を回る） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 6000);
  const sunDir = V3(0.2, 0.9, 0.4).normalize();
  scene.add(makeStars(3000, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.45)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const rider = makeRider(cam); scene.add(rider.g);
  const LAT = 0.75, m4 = new THREE.Matrix4(), p = V3(), up = V3(), f = V3(), right = V3();
  function update(t) {
    const tau = t - CUT.space, phi = 1.0 * tau + 0.46 * tau * tau, Dc = lerp(12.5, 13.2, tau / 3.5);
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.05;
    p.set(Math.cos(LAT) * Math.cos(phi), Math.sin(LAT), Math.cos(LAT) * Math.sin(phi)).multiplyScalar(Dc);
    up.copy(p).normalize(); f.set(-Math.sin(phi), 0, Math.cos(phi)); right.copy(f).cross(up).normalize();
    m4.makeBasis(right, up, f.clone().negate()); rider.g.quaternion.setFromRotationMatrix(m4);
    rider.g.position.copy(p).addScaledVector(up, -EYE.y);
    const sh = 0.004 + 0.02 * sstep(14.8, 16.0, t);
    rider.head.position.set(EYE.x + sh * Math.sin(t * 53), EYE.y + sh * Math.sin(t * 67 + 1), EYE.z);
    rider.head.rotation.set(PITCH - 0.3, 0, 0);
  }
  return { scene, cam, update, samples: () => 32, bloom: t => 0.35 + 0.9 * sstep(15.0, 16.0, t) };
}

// ============ 場面4: 光速のあと（漂う → 箸 → 顔） ============
function makeHand() {
  const g = new THREE.Group(); // 原点は箸の先
  const arm = new THREE.Group(); g.add(arm);
  arm.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(0.15, 0.5, -0.85).normalize());
  const L = 1.24, pivots = [-1, 1].map(s => { const pv = new THREE.Group(); pv.position.set(s * 0.04, L, 0); arm.add(pv); const st = mesh(new THREE.CylinderGeometry(0.024, 0.016, L, 8), M(0x8a5a2b), false); st.position.y = -L / 2; pv.add(st); return pv; });
  const hand = mesh(new THREE.SphereGeometry(0.21, 20, 14), M(0xffd9b3, { roughness: 0.7 }), false); hand.position.set(0, L + 0.08, 0); arm.add(hand);
  const sleeve = mesh(new THREE.CapsuleGeometry(0.19, 1.4, 6, 16), M(0x2f7df6), false); sleeve.position.set(0, L + 0.95, 0); arm.add(sleeve);
  return { g, open: a => pivots.forEach((pv, i) => { pv.rotation.z = (i ? -1 : 1) * a; }) };
}
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 4000);
  scene.add(makeStars(2200, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.25;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.6));
  const l1 = new THREE.DirectionalLight(0xfff4e0, 1.6); l1.position.set(2, 5, -8); scene.add(l1);
  const l2 = new THREE.DirectionalLight(0xfff4e0, 1.0); l2.position.set(4, 6, 8); scene.add(l2);
  const earth = makeEarth(V3(0.3, 0.6, 0.7).normalize()); earth.g.position.set(25, -40, -110); scene.add(earth.g);
  // 主人公（後ろにいる。振り向くと顔）
  const HD = V3(0, 1.0, 3.6);
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.scale.setScalar(1.3); hero.g.rotation.y = Math.PI; hero.g.position.set(HD.x, HD.y - 2.55 * 1.3, HD.z); scene.add(hero.g);
  hero.armR.visible = false; hero.stool.visible = false; hero.armL.rotation.x = -0.3;
  hero.mouth.material = new THREE.MeshBasicMaterial({ color: 0x4a1418 });
  const spark = sparkle(hero);
  hero.g.updateMatrixWorld(true);
  const mouthW = hero.mouth.getWorldPosition(V3());
  const rider = makeRider(cam); scene.add(rider.g);
  const hand = makeHand(); rider.g.add(hand.g);
  const eye = V3(), E1 = V3(HD.x, HD.y - 0.12, HD.z - 1.6), E2 = mouthW.clone().add(V3(0, 0, -0.25)), off = V3(), Y = V3(0, 1, 0);
  const drift = (t, out) => { const tau = t - CUT.light; return out.set(0.15 * Math.sin(0.4 * tau), 0.1 * Math.sin(0.3 * tau), 0); };
  function update(t) {
    const tau = t - CUT.light, k = sstep(CUT.grab + 0.05, CUT.face, t), dk = sstep(CUT.dive, CUT.dive + 0.7, t);
    // 目の位置
    drift(Math.min(t, CUT.grab + 0.05), eye);
    eye.lerp(E1, k); eye.y += 1.0 * Math.sin(Math.PI * k); eye.lerp(E2, dk);
    const yaw = Math.PI * k, pitch = lerp(PITCH, 0, k) + 0.6 * Math.sin(Math.PI * k);
    rider.g.rotation.set(0, yaw, 0.06 * Math.sin(0.5 * tau) * (1 - k));
    off.copy(EYE).applyAxisAngle(Y, yaw); rider.g.position.copy(eye).sub(off);
    rider.head.position.copy(EYE); rider.head.rotation.set(pitch, 0, 0);
    // 皿：つかまれたら下へ離れる
    const gt = Math.max(0, t - CUT.grab);
    rider.plate.position.set(0, -2.5 * gt * gt - 0.4 * gt, 0.3 * gt); rider.plate.rotation.set(gt * 2, 0, gt);
    // 箸：正面から近づき、閉じてつかむ。顔の場面では右へ回る
    const a = sstep(CUT.hand, CUT.grab - 0.05, t);
    hand.g.position.set(lerp(0.5, 0, a), lerp(2.5, 0.22, a), lerp(-9, -0.2, a));
    hand.open(lerp(0.16, 0.12, sstep(CUT.grab - 0.1, CUT.grab, t)));
    hand.g.rotation.set(0, -1.3 * k, 0);
    // 顔：口が開く
    const op = sstep(CUT.open, CUT.open + 0.8, t);
    hero.mouth.scale.set(1 + 2.6 * op, 0.5 + 4 * op, 0.4 + 0.6 * op);
    hero.eyes.forEach(e => e.scale.setScalar(1.3 - 0.2 * op)); spark.forEach(s => s.scale.setScalar(1));
    hero.head.rotation.x = -0.1 * op;
  }
  const samples = t => (t > CUT.grab && t < CUT.face + 0.1 ? 24 : t > CUT.dive ? 8 : 2);
  return { scene, cam, update, samples, bloom: () => 0.25 };
}

const NOTES = TL.VOICE.map(([a, b, text]) => [a, b, text]);

export default function ({ ui }) {
  const stage = createStage();
  const shop = buildShop(stage), sky = buildSky(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < CUT.sonic ? shop : t < CUT.space ? sky : t < CUT.light ? space : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '回転寿司の<br><b>マグロ視点</b>');
    ui.header(t, '回転寿司のマグロ視点', { to: CUT.face });
    if (t >= 1.7 && t < CUT.hand) {
      const n = lapAt(t), light = t >= CUT.light;
      ui.counter(t, { pill: n + '周目', label: light ? '' : '時速', num: light ? '光速' : fmtJP(TL.speedKmh(n)), unit: light ? '' : 'km', color: n >= 28 ? '#fff' : n >= 13 ? '#ff5a3c' : '#ffe033', popAt: LAP_T[n - 1] });
    }
    for (const [a, b, text] of NOTES) ui.note(t, text, a, b);
    ui.flash(t, CUT.sonic, { pre: 0.08, post: 0.45 }); ui.flash(t, CUT.space, { pre: 0.25, post: 0.4 }); ui.flash(t, CUT.light, { pre: 0.2, post: 1.0 });
    ui.fade(t, CUT.end, 0.5);
  }
  return { frame };
}
