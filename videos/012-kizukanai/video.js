// 012 ラーメンに集中しすぎて後ろに気づかない人
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// カメラは固定、場面の切り替えなし。窓の外の物の位置と大きさは、窓から見えるように台本から変えている（NOTES.md）。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makeSushi, makePlate, makeSwarm, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { DUR, FPS, T, STEPS, BUBBLES_MAN, BUBBLES_CHEF, ringR, ringT, ballR } from './timeline.js';

export const meta = { title: 'ラーメンに集中しすぎて後ろに気づかない人', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3();

// 立ち姿の人物の脚を、股を軸に振れるようにする（makeFigure の脚は軸がないため）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); p.add(l); l.position.set(0, -0.46, 0); return p; });
}

// ---- 店の中 ----
function makeShop(scene) {
  // 床・横の壁
  const floor = mesh(new THREE.PlaneGeometry(8, 12), M(0x6b4a2e, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 4.5); floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xe9dcc3, { roughness: 0.9 });
  for (const x of [-3.5, 3.5]) { const w = mesh(new THREE.BoxGeometry(0.2, 10, 12), wallM); w.position.set(x, 5, 4.5); scene.add(w); }
  // 奥の壁（窓の穴を残して4枚）
  const Z = -1.5, X0 = 1.9, Y0 = 2.0, Y1 = 5.3;
  for (const [w, h, x, y] of [[8, Y0, 0, Y0 / 2], [8, 10 - Y1, 0, (10 + Y1) / 2], [4, Y1 - Y0, -X0 - 2, (Y0 + Y1) / 2], [4, Y1 - Y0, X0 + 2, (Y0 + Y1) / 2]]) {
    const m = mesh(new THREE.BoxGeometry(w, h, 0.2), wallM); m.position.set(x, y, Z); m.receiveShadow = true; scene.add(m);
  }
  // 窓枠・縦の桟・外の桟
  const frameM = M(0x5a3a1e, { roughness: 0.6 });
  for (const [w, h, x, y] of [[2 * X0 + 0.24, 0.12, 0, Y0], [2 * X0 + 0.24, 0.12, 0, Y1], [0.12, Y1 - Y0, -X0, (Y0 + Y1) / 2], [0.12, Y1 - Y0, X0, (Y0 + Y1) / 2], [0.07, Y1 - Y0, 0, (Y0 + Y1) / 2]]) {
    const m = mesh(new THREE.BoxGeometry(w, h, 0.3), frameM); m.position.set(x, y, Z); scene.add(m);
  }
  const sill = mesh(new THREE.BoxGeometry(2 * X0 + 0.4, 0.08, 0.6), frameM); sill.position.set(0, Y0 - 0.04, Z - 0.3); scene.add(sill);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(2 * X0, Y1 - Y0), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.1, depthWrite: false }));
  glass.position.set(0, (Y0 + Y1) / 2, Z + 0.02); scene.add(glass);
  // 窓だけ真っ白にする板
  const whiteM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false });
  const white = new THREE.Mesh(new THREE.PlaneGeometry(2 * X0, Y1 - Y0), whiteM); white.position.set(0, (Y0 + Y1) / 2, Z - 0.05); scene.add(white);
  // 品書きの札（白い縦長の板4枚に黒い線）
  const menuT = canvasTex(64, 192, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; g.fillRect(w / 2 - 4, 16, 8, h - 32); g.fillRect(w / 2 - 14, 22, 28, 6); });
  for (let i = 0; i < 4; i++) { const m = mesh(new THREE.PlaneGeometry(0.32, 0.95), M(0xffffff, { map: menuT, roughness: 0.9 }), false); m.position.set(-1.35 + i * 0.9, 1.25, Z + 0.11); scene.add(m); }
  // カウンター（上面 y=1.75）と、その下の板
  const top = mesh(new THREE.BoxGeometry(6, 0.15, 1.1), M(0x8a5a2b, { roughness: 0.5 })); top.position.set(0, 1.675, 2.2); scene.add(top);
  const front = mesh(new THREE.BoxGeometry(6, 1.6, 0.1), M(0x6e4520, { roughness: 0.7 })); front.position.set(0, 0.8, 2.7); scene.add(front);
  return { white, whiteM };
}

// 丼
function makeBowl(scene) {
  const g = new THREE.Group(); g.position.set(-0.75, 1.75, 2.1); scene.add(g);
  const bowl = mesh(new THREE.CylinderGeometry(0.48, 0.3, 0.32, 40, 1, true), M(0xc0392b, { roughness: 0.4, side: THREE.DoubleSide })); bowl.position.y = 0.16; g.add(bowl);
  const base = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 32), M(0xc0392b)); base.position.y = 0.01; g.add(base);
  const soup = new THREE.Group(); soup.position.y = 0.27; g.add(soup);
  const disc = mesh(new THREE.CircleGeometry(0.45, 40), M(0xe8b04a, { roughness: 0.3 }), false); disc.rotation.x = -Math.PI / 2; soup.add(disc);
  const noodleM = M(0xf3d98a, { roughness: 0.6 });
  for (const [r, x, z] of [[0.16, -0.08, 0.05], [0.12, 0.1, -0.06], [0.1, 0.02, 0.14]]) { const n = mesh(new THREE.TorusGeometry(r, 0.022, 8, 32), noodleM, false); n.rotation.x = -Math.PI / 2; n.position.set(x, 0.015, z); soup.add(n); }
  const narT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(64, 64, 62, 0, TAU); c.fill(); c.strokeStyle = '#f07aa6'; c.lineWidth = 7; c.beginPath(); for (let a = 0; a < 6 * Math.PI; a += 0.1) { const r = 4 + a * 2.6; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } c.stroke(); });
  const naruto = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 24), [M(0xffffff), M(0xffffff, { map: narT }), M(0xffffff)], false); naruto.position.set(0.2, 0.03, 0.15); soup.add(naruto);
  const r = rng(12), negiM = M(0x3fae49);
  for (let i = 0; i < 10; i++) { const n = mesh(new THREE.BoxGeometry(0.05, 0.02, 0.05), negiM, false); n.position.set(-0.2 + r() * 0.3, 0.03, -0.1 + r() * 0.3); n.rotation.y = r() * 3; soup.add(n); }
  const nori = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.01), M(0x111a14, { roughness: 0.8 }), false); nori.position.set(0.36, 0.1, -0.12); nori.rotation.set(0, Math.PI / 2, 0.3); soup.add(nori);
  // 湯気
  const steamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false });
  const steam = Array.from({ length: 5 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), steamM.clone()); m.userData.x = -0.2 + i * 0.1; scene.add(m); return m; });
  // 水のコップ
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.11, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.45, roughness: 0.05 })); cup.position.set(0.1, 1.9, 2.3); scene.add(cup);
  function update(t, soupY) {
    soup.position.y = 0.27 + soupY;
    steam.forEach((m, i) => { const k = ((t + i * 0.3) % 1.5) / 1.5; m.position.set(-0.75 + m.userData.x + 0.05 * Math.sin(t * 2 + i), 2.1 + 0.8 * k, 2.1); m.scale.setScalar(lerp(0.06, 0.2, k)); m.material.opacity = 0.28 * Math.sin(Math.PI * k); });
  }
  return { update };
}

// 猫（灰色、-x 向きに歩く）
function makeCat(scene) {
  const g = new THREE.Group(), m = M(0x666666, { roughness: 0.8 }); scene.add(g);
  const body = mesh(new THREE.BoxGeometry(0.5, 0.25, 0.2), m); body.position.y = 0.25; g.add(body);
  const head = new THREE.Group(); head.position.set(-0.3, 0.42, 0); g.add(head);
  head.add(mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), m));
  for (const z of [-0.06, 0.06]) { const e = mesh(new THREE.ConeGeometry(0.05, 0.1, 4), m); e.position.set(0, 0.14, z); head.add(e); }
  const tail = mesh(new THREE.BoxGeometry(0.04, 0.35, 0.04), m); tail.position.set(0.25, 0.45, 0); tail.rotation.z = -0.25; g.add(tail);
  const legs = [[-0.18, -0.06], [-0.18, 0.06], [0.18, -0.06], [0.18, 0.06]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 0.14, z); g.add(p); const l = mesh(new THREE.BoxGeometry(0.05, 0.14, 0.05), m); l.position.y = -0.07; p.add(l); return p; });
  return { g, legs };
}

// UFO（銀の円盤＋水色の発光の半球＋下面に黄色い発光の球6個）
function makeUFO(scene) {
  const g = new THREE.Group(); scene.add(g);
  const disc = mesh(new THREE.SphereGeometry(1.6, 48, 16), M(0xc9ced6, { roughness: 0.25, metalness: 0.7 }), false); disc.scale.y = 0.25 / 1.6; g.add(disc);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.7, 32, 16, 0, TAU, 0, Math.PI / 2), glowM(0x7fd6ff, 1.3)); dome.position.y = 0.1; g.add(dome);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), glowM(0xffe14a, 2)); l.position.set(Math.cos(a) * 1.05, -0.17, Math.sin(a) * 1.05); g.add(l); }
  return g;
}
// 牛（白い胴に黒い斑点、頭、角、脚、尾、桃色の乳）。+x 向き
function makeCow(scene) {
  const g = new THREE.Group(), white = M(0xf4f4f0, { roughness: 0.8 }), black = M(0x1b1b1b, { roughness: 0.8 }); scene.add(g);
  const body = new THREE.Group(); body.position.y = 1.15; g.add(body);
  body.add(mesh(new THREE.BoxGeometry(1.6, 0.9, 0.8), white, false));
  for (const [x, y, z, w, h] of [[-0.35, 0.1, 0.405, 0.45, 0.35], [0.35, -0.1, 0.405, 0.35, 0.3], [-0.1, 0.05, -0.405, 0.5, 0.4], [0.45, 0.15, -0.405, 0.3, 0.3]]) { const s = mesh(new THREE.BoxGeometry(w, h, 0.02), black, false); s.position.set(x, y, z); body.add(s); }
  const head = mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), white, false); head.position.set(0.95, 0.25, 0); body.add(head);
  const nose = mesh(new THREE.BoxGeometry(0.12, 0.22, 0.4), M(0xf2a5b5), false); nose.position.set(1.24, 0.15, 0); body.add(nose);
  for (const z of [-0.18, 0.18]) { const h = mesh(new THREE.ConeGeometry(0.05, 0.22, 8), M(0xe8e0c8), false); h.position.set(0.95, 0.6, z); h.rotation.x = z > 0 ? 0.5 : -0.5; body.add(h); }
  const tail = mesh(new THREE.BoxGeometry(0.05, 0.5, 0.05), white, false); tail.position.set(-0.83, 0.05, 0); tail.rotation.z = 0.3; body.add(tail);
  const udder = mesh(new THREE.SphereGeometry(0.18, 16, 12), M(0xf2a5b5), false); udder.position.set(-0.3, -0.5, 0); body.add(udder);
  const legs = [[-0.6, -0.28], [-0.6, 0.28], [0.6, -0.28], [0.6, 0.28]].map(([x, z]) => { const p = new THREE.Group(); p.position.set(x, -0.4, z); body.add(p); const l = mesh(new THREE.BoxGeometry(0.18, 0.75, 0.18), white, false); l.position.y = -0.37; p.add(l); return p; });
  return { g, body, legs };
}

function build(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9d3f0);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 1500);
  const sun = lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [4, 12, 9], range: 7, env: 0.35 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const shop = makeShop(scene), bowl = makeBowl(scene);
  const SKY = new THREE.Color(0xa9d3f0), SPACE = new THREE.Color(0x02030a);

  // ---- 窓の外：昼の世界（14.4秒で消える） ----
  const world = new THREE.Group(); scene.add(world);
  const ground = mesh(new THREE.PlaneGeometry(1200, 1200), M(0x7f8a7a, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -602); world.add(ground);
  // 雲
  const cloudM = M(0xffffff, { roughness: 1 });
  const clouds = [[-20, 22, -110, 9], [10, 28, -140, 12], [32, 20, -120, 8]].map(([x, y, z, s]) => { const c = mesh(new THREE.SphereGeometry(1, 20, 12), cloudM, false); c.scale.set(s, s * 0.35, s * 0.5); c.userData = { x, y, z }; world.add(c); return c; });
  // ビル 40個（窓から見える範囲に置く）
  const winT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#4e6680'; for (let y = 0; y < 10; y++) for (let x = 0; x < 4; x++) g.fillRect(10 + x * 30, 10 + y * 24, 18, 14); });
  const br = rng(31), C0 = new THREE.Color(0x8d99a8), C1 = new THREE.Color(0xb9c3cf);
  const RC = V3(0, 10, -55), RING_TILT = 0.7; // 寿司の輪の中心。輪が見えるようカメラ側へ傾ける
  const bs = Array.from({ length: 40 }, (_, i) => {
    const z = lerp(-62, -125, br()), half = 1.9 * (9.2 - z) / 10.7 * 1.15, x = lerp(-half, half, (i + br()) / 40);
    const h = 6 + 20 * br() ** 1.5, w = 3 + br() * 3, col = C0.clone().lerp(C1, br());
    const mat = M(col, { map: winT, roughness: 0.85 });
    const bot = mesh(new THREE.BoxGeometry(w, 1, w), mat, false), top = mesh(new THREE.BoxGeometry(w, 1, w), mat, false); world.add(bot, top);
    const d = Math.hypot(x - RC.x, z - RC.z);
    const th = ringT(d);
    return { x, z, h, w, d, bot, top, th: d <= 70 ? th : Infinity, sp: [br() - 0.5, br() - 0.5], v: 0.7 + br() * 0.8 };
  });
  // 猫
  const cat = makeCat(scene);
  // UFO・光の柱・牛（窓から見えるよう、台本の位置より手前・大きめ）
  const UFO_S = 1.8, UFO_P = V3(1.6, 9, -35);
  const ufo = makeUFO(world); ufo.scale.setScalar(UFO_S);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff2a0, transparent: true, opacity: 0.25, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * UFO_S, 2.5 * UFO_S, 1, 32, 1, true), beamM); world.add(beam);
  const cow = makeCow(world); cow.g.scale.setScalar(UFO_S);
  // 寿司の輪（001 と同じ）
  const NP = 150, swarm = makeSwarm(NP, 5), pr = rng(21);
  const ringG = new THREE.Group(); ringG.position.copy(RC); ringG.rotation.x = RING_TILT; world.add(ringG); ringG.add(swarm.g);
  swarm.g.children.forEach(m => { m.castShadow = false; });
  const pa = Array.from({ length: NP }, () => [pr() * TAU, 0.94 + pr() * 0.12, pr() * 0.6]);
  const ringGlowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(3), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 200), ringGlowM); ringGlow.rotation.x = Math.PI / 2; ringG.add(ringGlow);
  // 巨人（窓に全身が入るよう、台本より遠く・小さめ）
  const G_S = 5.6, G_Z = -70, G_X0 = 24, G_X1 = -4.5;
  const giant = makeFigure({ shirt: 0x22b573, standing: true }); giant.g.scale.setScalar(G_S); world.add(giant.g);
  const gLegs = legPivots(giant);
  const gMeshes = []; giant.g.traverse(o => { if (o.isMesh) { o.castShadow = false; gMeshes.push({ o, m: o.material }); } });
  const blackM = new THREE.MeshBasicMaterial({ color: 0x000000 });
  // 巨人の目
  const eye = new THREE.Group(); scene.add(eye);
  const eyeWhite = mesh(new THREE.SphereGeometry(1.5, 32, 24), M(0xffffff, { roughness: 0.4 }), false); eye.add(eyeWhite);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.65, 24, 16), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.add(pupil);
  // 光の球（005 と同じ）
  const ballC = V3(12, 2, -75);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), glowM(0xfff2c0, 1.4, { transparent: true, opacity: 0.9, depthWrite: false })); ball.position.copy(ballC); world.add(ball);

  // ---- 窓の外：宇宙（14.4秒から） ----
  const space = new THREE.Group(); scene.add(space);
  const stars = makeStars(2500, 4, 400); space.add(stars);
  const earth = makeEarth(V3(0.5, 0.5, 0.7).normalize()); earth.atmo.visible = false;
  earth.g.scale.setScalar(1.2); earth.g.position.set(-11, 15, -120); earth.g.rotation.set(0.5, 0.4, 0.3);
  earth.halves[0].position.y = 3; earth.halves[1].position.y = -3; space.add(earth.g);
  const plate = makePlate(0xf5b301), kappa = makeSushi('kappa'); kappa.position.y = 0.06; plate.add(kappa); plate.scale.setScalar(2.5); space.add(plate);

  // ---- 人物 ----
  const man = makeFigure({ shirt: 0xe5484d, sticks: true }); man.g.scale.setScalar(0.95); man.g.position.set(-0.75, 0, 1.2); scene.add(man.g);
  const chef = makeFigure({ shirt: 0xffffff, chef: true, standing: true }); chef.g.position.set(1.25, 0, 0.1); scene.add(chef.g);
  const chefLook = Math.atan2(0 - 1.25, -1.5 - 0.1); // 窓の中央を向く

  const camPos = V3(0, 3.2, 9.2), look = V3(0, 2.9, 0);
  function update(t) {
    // カメラ（固定。18.4秒までに4%寄る。巨人の足音でゆれる）
    let sh = 0; for (const s of STEPS) if (t >= s) sh += 0.06 * Math.exp(-(t - s) * 10) * Math.cos((t - s) * 60);
    cam.position.copy(look).addScaledVector(camPos.clone().sub(look), 1 - 0.04 * clamp(t / T.end)); cam.position.y += sh;
    cam.lookAt(look.x, look.y + sh, look.z);

    const isSpace = t >= T.space;
    world.visible = !isSpace; space.visible = isSpace;
    scene.background = isSpace ? SPACE : SKY;
    // 店の中の明るさ（光の球で 0.5→1.2、白が引くと戻る）
    hemi.intensity = lerp(0.5, 1.2, sstep(T.ballFrom, T.space, t)) - 0.7 * sstep(T.space, T.space + T.whiteOut, t);
    // 窓だけ真っ白
    shop.whiteM.opacity = sstep(T.white - 0.25, T.white, t) * (1 - sstep(T.space, T.space + T.whiteOut, t));

    // ---- 男：1.2秒で1往復。出来事に反応しない ----
    const ph = (t % T.eat) / T.eat, cyc = -0.9 - 1.0 * (0.5 - 0.5 * Math.cos(TAU * ph));
    const pause = sstep(T.pauseFrom - 0.15, T.pauseFrom, t) * (1 - sstep(T.pauseTo, T.pauseTo + 0.15, t));
    const done = sstep(T.eatEnd, T.eatEnd + 0.3, t);
    const ax = lerp(lerp(cyc, -0.9, pause), -0.35, done);
    man.armR.rotation.x = ax; man.armR.rotation.z = -0.55 * clamp((-0.9 - ax) / 1.0); // 口へ上げるとき内側へ寄せる
    man.armL.rotation.x = -0.85 * (1 - done) - 0.3 * done; man.armL.rotation.z = -0.1;
    man.head.rotation.x = (0.25 + 0.2 * pause) * (1 - sstep(T.lookUp, T.lookUp + 0.4, t));
    man.head.rotation.y = 0.6 * sstep(T.turnHead, T.turnHead + 0.35, t);
    // 丼のスープ（巨人の足音で 0.02 上下）
    let soupY = 0; for (const s of STEPS) if (t >= s) soupY += 0.02 * Math.exp(-(t - s) * 8) * Math.sin((t - s) * 30);
    bowl.update(t, soupY);

    // ---- 大将 ----
    const turn = sstep(T.chefTurn, T.chefTurn + 0.25, t), run = sstep(T.chefRun, T.chefRun + T.chefRunDur, t);
    const runTurn = sstep(T.chefRun, T.chefRun + 0.12, t);
    chef.g.rotation.y = lerp(lerp(0, chefLook, turn), Math.PI / 2, runTurn);
    chef.g.position.x = lerp(1.25, 4.6, run);
    const yu = (1 - turn) * (0.5 - 0.5 * Math.cos(TAU * t)); // 湯切り（1秒に1往復）
    const up = sstep(T.chefArms, T.chefArms + 0.25, t);
    chef.armR.rotation.x = lerp(-0.7 - 0.6 * yu, -0.2, turn) * (1 - up) - 2.8 * up;
    chef.armL.rotation.x = -0.2 * (1 - up) - 2.8 * up; chef.armR.rotation.z = 0.15 * up; chef.armL.rotation.z = -0.15 * up;
    chef.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * sstep(T.chefEyes, T.chefEyes + 0.1, t)));
    chef.inner.rotation.x = 0.25 * runTurn;

    // ---- 猫 ----
    const ck = clamp((t - T.catFrom) / (T.catTo - T.catFrom));
    cat.g.visible = t >= T.catFrom && t <= T.catTo;
    cat.g.position.set(lerp(2.2, -2.2, ck), 2.0, -1.75);
    cat.legs.forEach((l, i) => { l.rotation.z = 0.5 * Math.sin(TAU * 2.5 * t + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)); });

    // ---- 雲 ----
    clouds.forEach((c, i) => c.position.set(c.userData.x + t * (1.2 + i * 0.3), c.userData.y, c.userData.z));

    // ---- UFO と牛 ----
    const down = sstep(T.ufoIn, T.ufoDown, t), away = clamp((t - T.beamOff) / (T.ufoOut - T.beamOff));
    ufo.visible = t >= T.ufoIn && t < T.ufoOut + 0.05;
    ufo.position.set(UFO_P.x + 40 * away * away, lerp(30, UFO_P.y, down) + 30 * away * away, UFO_P.z);
    ufo.rotation.y = t * 2;
    beam.visible = t >= T.beamOn && t < T.beamOff;
    beam.scale.y = UFO_P.y; beam.position.set(UFO_P.x, UFO_P.y / 2, UFO_P.z);
    beamM.opacity = 0.25 * sstep(T.beamOn, T.beamOn + 0.15, t);
    const lift = sstep(T.cowFrom, T.cowTo, t), cowTop = UFO_P.y - 0.3 * UFO_S - 1.6 * UFO_S;
    cow.g.visible = t < T.cowTo;
    cow.g.position.set(UFO_P.x, lift * cowTop, UFO_P.z);
    cow.g.rotation.set(0, 0.6 + 1.4 * lift, 0.25 * lift * Math.sin(t * 3));
    cow.g.scale.setScalar(UFO_S * (1 - 0.6 * sstep(T.cowTo - 0.25, T.cowTo, t)));
    cow.legs.forEach((l, i) => { l.rotation.z = lift > 0 && lift < 1 ? 0.6 * Math.sin(TAU * 4 * t + i * 1.7) : 0; });

    // ---- 寿司の輪 ----
    const R = ringR(t), ringOn = t >= T.ringFrom && t < T.ringTo + 1.0;
    swarm.g.visible = ringGlow.visible = ringOn;
    if (ringOn) {
      const rot = -t * 2.2;
      for (let i = 0; i < NP; i++) { const a = pa[i][0] + rot; P.set(Math.cos(a) * R * pa[i][1], pa[i][2] * 6, Math.sin(a) * R * pa[i][1]); Q.setFromEuler(E.set(0, -a, 0)); swarm.set(i, P, Q, 6); }
      swarm.flush();
      ringGlow.scale.set(R, R, 1 + R * 6); ringGlow.position.set(0, 1.5, 0);
    }
    // ---- 巨人 ----
    const gk = clamp((t - T.giantFrom) / (T.giantStop - T.giantFrom));
    const gx = lerp(G_X0, G_X1, gk), walking = t >= T.giantFrom && t < T.giantStop;
    const sw = walking ? Math.sin(Math.PI * (t - T.giantFrom) / T.giantStep) : 0;
    const vanish = t >= T.shadow + 0.15;
    giant.g.visible = t >= T.giantFrom - 0.05 && !vanish;
    giant.g.position.set(gx, 0, G_Z); giant.g.rotation.y = -Math.PI / 2 + 0.7;
    gLegs[0].rotation.x = 0.5 * sw; gLegs[1].rotation.x = -0.5 * sw;
    giant.armR.rotation.x = 0.5 * sw; giant.armL.rotation.x = -0.5 * sw;
    const sil = t >= T.shadow - 0.25 && t < T.shadow + 0.15;
    for (const g of gMeshes) g.o.material = sil ? blackM : g.m;

    // ---- ビル（輪で上が飛ぶ → 0.3倍、巨人の足で 0.1倍） ----
    for (const b of bs) {
      const crushed = Math.abs(b.z - G_Z) < 7 && t >= T.giantFrom && gx < b.x + b.w * 0.5 + 2;
      const cut = t >= b.th, hb = b.h * (crushed ? 0.1 : cut ? 0.3 : 0.3);
      b.bot.scale.set(1, hb, 1); b.bot.position.set(b.x, hb / 2, b.z);
      const ht = b.h * 0.7;
      if (crushed && !cut) { b.top.visible = false; continue; }
      b.top.visible = true; b.top.scale.set(1, ht, 1);
      if (!cut) { b.top.position.set(b.x, b.h * 0.3 + ht / 2, b.z); b.top.rotation.set(0, 0, 0); continue; }
      const tau = t - b.th, ox = (b.x - RC.x) / b.d, oz = (b.z - RC.z) / b.d, v = b.v * (8 + R * 0.5);
      b.top.position.set(b.x + ox * v * tau, b.h * 0.3 + ht / 2 + (9 + R * 0.35) * tau - 16 * tau * tau, b.z + oz * v * tau);
      b.top.rotation.set(oz * tau * 3 + b.sp[0] * tau * 2, b.sp[1] * tau * 3, -ox * tau * 3);
      if (b.top.position.y < -ht) b.top.visible = false;
    }

    // ---- 巨人の目 ----
    const eyeIn = sstep(T.eyeIn, T.eyeInEnd, t), eyeOut = sstep(T.eyeOut, T.eyeOutEnd, t);
    eye.visible = t >= T.eyeIn && t < T.eyeOutEnd;
    eye.position.set(0.9, 3.7 + 6 * (1 - eyeIn) + 6 * eyeOut, -3.6);
    const blink = 1 - 0.9 * Math.sin(Math.PI * clamp((t - T.blink) / T.blinkDur));
    eye.scale.set(1, blink, 1);
    const toMan = sstep(T.eyeInEnd, T.eyeInEnd + 0.2, t);
    pupil.position.set(-0.3 * toMan, -0.1 * toMan, 1.0);

    // ---- 光の球（店の壁を越えないよう半径を 70 で止める） ----
    ball.visible = t >= T.ballFrom;
    ball.scale.setScalar(Math.min(ballR(t), 70));

    // ---- 宇宙 ----
    stars.rotation.y = -(t - T.space) * 0.02;
    earth.u.ct.value = t * 0.02;
    const kk = clamp((t - T.kappaFrom) / (T.kappaTo - T.kappaFrom));
    plate.visible = t >= T.kappaFrom && t <= T.kappaTo;
    plate.position.set(lerp(3, -3, kk), 3.9, -3); plate.rotation.set(0.5, t * 1.2, 0.15);
  }
  const anchors = {
    man: () => man.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)),
    chef: () => { const p = chef.head.getWorldPosition(V3()); p.x = Math.min(p.x, 1.0); return p.add(V3(0, 1.2, 0)); },
  };
  const samples = t => (t >= T.ringFrom && t < T.ringTo + 1 ? 10 : 8);
  const bloom = t => (t >= T.space ? 0.3 : 0.2 + 0.3 * (t >= T.ufoIn && t < T.ufoOut ? 1 : 0) + 1.0 * sstep(T.ballFrom, T.white, t) * (1 - sstep(T.space, T.space + T.whiteOut, t)));
  return { scene, cam, update, samples, bloom, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = build(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'ラーメンに集中しすぎて<br><b>後ろに気づかない人</b>', { from: 0, to: T.titleTo });
    ui.header(t, '後ろに気づかない人', { from: T.headerFrom, to: T.end });
    if (t >= T.counterFrom && t < T.end) ui.counter(t, { pill: '気づいた回数', num: '0', unit: '回', popAt: T.counterFrom });
    ui.bubble(t, BUBBLES_MAN, main.anchors.man(), main.cam, 0);
    ui.bubble(t, BUBBLES_CHEF, main.anchors.chef(), main.cam, 1);
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
