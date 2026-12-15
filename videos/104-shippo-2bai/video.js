// 104 もしも犬のしっぽが、ほめるたびに2倍速くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも犬のしっぽが、ほめるたびに2倍速くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, PRAISE, CUT, FALLS, clamp, lerp, sstep } = TL;
const UPV = V3(0, 1, 0), TMP = V3(), TMP2 = V3();

// ほめた瞬間の山（腕を上げる・笑う）
const cheerAt = t => { let k = 0; for (const p of PRAISE) k = Math.max(k, bump(t, p + 0.12, 0.18)); for (const f of FALLS) k = Math.max(k, bump(t, f.good + 0.12, 0.18)); return k; };
// 見た目の揺れの速さ（速すぎる分はぶれで扇形に見せる）
const wagVis = r => (r <= 32 ? r : 53.7);
const wagSamples = t => { const r = TL.wagRate(t); return r >= 32 ? 40 : r >= 8 ? 24 : 8; };

// ============ 犬（柴犬ふう） ============
function makeDog() {
  const g = new THREE.Group(), fur = M(0xe0913f, { roughness: 0.8 }), cream = M(0xfff1dc, { roughness: 0.8 }), black = new THREE.MeshBasicMaterial({ color: 0x151515 });
  const torso = new THREE.Group(); g.add(torso);
  const body = mesh(new THREE.CapsuleGeometry(0.4, 0.75, 8, 20), fur); body.rotation.x = Math.PI / 2; body.position.set(0, 0.05, 0.42); torso.add(body);
  const chest = mesh(new THREE.SphereGeometry(0.34, 20, 16), cream); chest.position.set(0, -0.05, 0.8); torso.add(chest);
  const head = new THREE.Group(); head.position.set(0, 0.42, 0.98); torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.44, 28, 20), fur));
  for (const x of [-0.18, 0.18]) { const c = mesh(new THREE.SphereGeometry(0.23, 16, 12), cream); c.position.set(x, -0.15, 0.22); head.add(c); }
  const snout = mesh(new THREE.SphereGeometry(0.2, 20, 14), cream); snout.scale.set(1.15, 0.85, 1.3); snout.position.set(0, -0.12, 0.38); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), black); nose.position.set(0, -0.04, 0.64); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5a1a1a })); mouth.scale.set(1, 0.7, 0.5); mouth.position.set(0, -0.27, 0.5); head.add(mouth);
  const tongue = mesh(new THREE.SphereGeometry(0.085, 12, 10), M(0xff6f86)); tongue.scale.set(1, 0.55, 1.25); tongue.position.set(0, -0.33, 0.56); head.add(tongue);
  // うれしい目（∩）
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 8, 16, Math.PI), black); e.position.set(s * 0.18, 0.1, 0.39); e.rotation.y = s * 0.4; head.add(e); }
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.16, 0.36, 4), fur); ear.position.set(s * 0.25, 0.4, 0.0); ear.rotation.set(0, 0, -s * 0.35); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.09, 0.22, 4), M(0xffb3a8)); inn.position.set(s * 0.25, 0.37, 0.07); inn.rotation.set(0, 0, -s * 0.35); head.add(inn);
  }
  const collar = mesh(new THREE.TorusGeometry(0.3, 0.06, 10, 28), M(0xd03a3a)); collar.position.set(0, -0.34, -0.1); collar.rotation.x = Math.PI / 2 + 0.3; head.add(collar);
  const ring = new THREE.Object3D(); ring.position.set(0, -0.42, 0.1); head.add(ring);
  const legGeo = new THREE.CylinderGeometry(0.11, 0.1, 1, 12), pawGeo = new THREE.SphereGeometry(0.13, 14, 10);
  const legs = [0, 1, 2, 3].map(() => { const l = mesh(legGeo, fur); const p = mesh(pawGeo, cream); g.add(l, p); return { l, p }; });
  const haunch = [0, 1].map(() => { const h = mesh(new THREE.SphereGeometry(0.3, 18, 14), fur); g.add(h); return h; });
  // しっぽ（上へ巻く）
  const tail = new THREE.Group(); tail.rotation.order = 'YXZ'; g.add(tail);
  const t1 = mesh(new THREE.CapsuleGeometry(0.15, 0.6, 6, 12), fur); t1.position.y = 0.38; tail.add(t1);
  const curl = new THREE.Group(); curl.position.y = 0.72; curl.rotation.x = 0.9; tail.add(curl);
  const t2 = mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 12), cream); t2.position.y = 0.2; curl.add(t2);
  // 速すぎて見えないしっぽのぶれ（扇形）
  const fanM = new THREE.MeshBasicMaterial({ color: 0xf0b070, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const fan = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32, Math.PI / 2 - 0.95, 1.9), fanM); g.add(fan);

  const SH = [V3(-0.22, -0.12, 0.82), V3(0.22, -0.12, 0.82)], HP = [V3(-0.24, -0.02, 0.02), V3(0.24, -0.02, 0.02)];
  const toG = v => TMP2.copy(v).applyMatrix4(torso.matrix);
  function seg(m, a, b) { m.position.addVectors(a, b).multiplyScalar(0.5); TMP.subVectors(b, a); const L = TMP.length(); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(UPV, TMP.normalize()); }
  // sit: 0 立つ / 1 座る。lift: おしりが浮く。dangle: 脚が垂れる。wag: しっぽの角度
  function pose({ sit = 1, lift = 0, dangle = 0, wag = 0, headTurn = 0, wiggle = 0, blur = 0 }) {
    torso.position.set(0, lerp(0.95, 0.5, sit) + 0.35 * lift, lerp(-0.45, -0.32, sit));
    torso.rotation.set(-0.95 * sit + 0.45 * lift, 0, wiggle); torso.updateMatrix();
    head.rotation.set(-torso.rotation.x, headTurn, -wiggle * 0.5);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, sh = toG(SH[i]).clone();
      const paw = V3(s * 0.21, 0.1, lerp(0.38, 0.36, sit)).lerp(sh.clone().add(V3(0, -0.85, 0.12)), dangle);
      seg(legs[i].l, sh, paw); legs[i].p.position.copy(paw);
      const hp = toG(HP[i]).clone();
      const bpaw = V3(s * 0.26, 0.1, lerp(-0.45, 0.14, sit)).lerp(hp.clone().add(V3(0, -0.8, 0.05)), dangle);
      seg(legs[2 + i].l, hp, bpaw); legs[2 + i].p.position.copy(bpaw);
      haunch[i].position.copy(hp).add(V3(s * 0.04, 0.02, 0)); haunch[i].scale.setScalar(lerp(0.55, 1, sit));
    }
    tail.position.copy(toG(V3(0, 0.24, -0.3))); tail.rotation.set(-0.3, 0, wag);
    fan.position.copy(tail.position); fan.rotation.set(-0.3, 0, 0); fanM.opacity = blur;
  }
  return { g, head, pose, ring };
}
// しっぽのぶれの濃さ（1秒に64回から）
const wagBlur = t => { const r = TL.wagRate(t); return r >= 64 ? 0.5 : r >= 32 ? 0.2 : 0; };
// 時刻 t のしっぽの角度
const wagAngle = t => { const r = TL.wagRate(t); return r ? 0.95 * Math.sin(TAU * wagVis(r) * t) : 0.15; };

// ============ 飼い主 ============
function makeOwner() {
  const f = makeFigure({ shirt: 0x22b573, standing: true });
  const hairM = M(0x4a3020, { roughness: 0.9 });
  const dome = mesh(new THREE.SphereGeometry(0.585, 24, 12, 0, TAU, 0, 1.3), hairM); dome.rotation.x = -0.5; f.head.add(dome);
  const tufts = [-0.32, -0.16, 0, 0.16, 0.32].map((x, i) => {
    const p = new THREE.Group(); p.position.set(x, 0.28 - Math.abs(x) * 0.3, -0.36); f.head.add(p);
    const m = mesh(new THREE.CapsuleGeometry(0.11, 0.36, 6, 10), hairM); m.position.y = 0.24; p.add(m); return p;
  });
  const hands = [f.armR, f.armL].map(a => a.children[1]);
  // point: 指さし、cheer: ほめる、wind: 風、grab: リードを両手で持つ、panic: あわてる
  function pose(t, { point = 0, cheer = 0, wind = 0, grab = 0, panic = 0 }) {
    const up = -2.95;
    f.armR.rotation.x = lerp(-0.15 - 1.3 * point - 2.3 * cheer, up, grab); f.armR.rotation.z = lerp(0.15, 0.12, grab);
    f.armL.rotation.x = lerp(-0.15 - 2.0 * cheer, up, grab); f.armL.rotation.z = lerp(-0.15, -0.12, grab);
    f.inner.rotation.x = 0.14 * wind * (1 - grab);
    const ey = 1 + 0.6 * panic; f.eyes.forEach(e => e.scale.set(ey, ey * (1 - 0.45 * wind * (1 - panic)), 1));
    f.mouth.scale.set(1 + 0.8 * cheer + 0.4 * panic, 0.5 + 0.6 * cheer + 1.6 * panic, 0.4);
    tufts.forEach((p, i) => { p.rotation.x = lerp(-2.7, -1.5, wind) + 0.28 * wind * Math.sin(t * (37 + i * 7) + i); p.rotation.z = (i - 2) * 0.12; });
  }
  const handMid = () => { const a = hands[0].getWorldPosition(V3()), b = hands[1].getWorldPosition(V3()); return a.add(b).multiplyScalar(0.5); };
  return { f, pose, handMid };
}

// ============ リード ============
function makeLeash(scene) {
  const N = 16, mat = M(0xd03a3a, { roughness: 0.6 }), geo = new THREE.CylinderGeometry(0.035, 0.035, 1, 8);
  const segs = Array.from({ length: N }, () => { const m = mesh(geo, mat); scene.add(m); return m; });
  const pts = Array.from({ length: N + 1 }, () => V3()), c = V3();
  return function set(a, b, len = 3.2) {
    const d = a.distanceTo(b), sag = Math.max(0, len - d) * 0.6; c.addVectors(a, b).multiplyScalar(0.5); c.y -= sag;
    for (let i = 0; i <= N; i++) { const u = i / N; pts[i].set(0, 0, 0).addScaledVector(a, (1 - u) ** 2).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(b, u * u); pts[i].y = Math.max(pts[i].y, 0.04); }
    segs.forEach((m, i) => { m.position.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5); TMP.subVectors(pts[i + 1], pts[i]); m.scale.set(1, TMP.length() + 0.02, 1); m.quaternion.setFromUnitVectors(UPV, TMP.normalize()); });
  };
}

// 犬と、リードでぶら下がる飼い主をまとめて置く
function placePair(dog, owner, leash, t, { pos, rotY, ownerPos, ownerRotY, hang = 1, grab = 1, wind = 0, dogPose = {}, ownerPose = {}, groundEnd = null }) {
  dog.g.position.copy(pos); dog.g.rotation.set(0, rotY, 0);
  dog.pose({ wag: wagAngle(t), blur: wagBlur(t), ...dogPose }); dog.g.updateMatrixWorld(true);
  const ring = dog.ring.getWorldPosition(V3());
  owner.pose(t, { grab, wind, cheer: cheerAt(t), ...ownerPose });
  owner.f.g.position.copy(ownerPos); owner.f.g.rotation.set(0, ownerRotY, 0.05 * hang * Math.sin(t * 2.3));
  if (hang > 0) owner.f.g.position.y = Math.max(ownerPos.y, lerp(ownerPos.y, ring.y - 1.0 - 2.82, hang));
  owner.f.g.updateMatrixWorld(true);
  leash(ring, groundEnd || owner.handMid());
  return ring;
}

// ============ 場面1: 庭 ============
function buildYard(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 16, 9], range: 16, env: 0.3 });
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7dbb58'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#6aa84a' : '#8fcb68'; g.fillRect(r() * w, r() * h, 3, 9); } }, [40, 40]);
  const ground = mesh(new THREE.PlaneGeometry(300, 300), M(0xffffff, { map: grassT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // 塀
  const woodM = M(0xc8935a, { roughness: 0.85 });
  for (let x = -16; x <= 16; x += 0.5) { const b = mesh(new THREE.BoxGeometry(0.4, 1.7, 0.1), woodM); b.position.set(x, 0.85, -5); scene.add(b); }
  for (const y of [0.5, 1.3]) { const r = mesh(new THREE.BoxGeometry(33, 0.15, 0.12), woodM); r.position.set(0, y, -5.1); scene.add(r); }
  // 家
  const house = new THREE.Group(); house.position.set(-5, 0, -9); scene.add(house);
  const wall = mesh(new THREE.BoxGeometry(7, 4.5, 6), M(0xf2e6cf)); wall.position.y = 2.25; house.add(wall);
  const roof = mesh(new THREE.ConeGeometry(5.4, 3, 4), M(0xb5443a)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.9); roof.position.y = 6.0; house.add(roof);
  for (const x of [-1.8, 1.8]) { const w = mesh(new THREE.BoxGeometry(1.3, 1.2, 0.1), M(0x5b7da3)); w.position.set(x, 3.0, 3.02); house.add(w); }
  const door = mesh(new THREE.BoxGeometry(1.1, 2.0, 0.1), M(0x7a4b2a)); door.position.set(0, 1.0, 3.02); house.add(door);
  // 木
  const trunk = mesh(new THREE.CylinderGeometry(0.3, 0.4, 3.5, 10), M(0x7a5232)); trunk.position.set(6.5, 1.75, -8); scene.add(trunk);
  for (const [x, y, z, r] of [[6.5, 4.6, -8, 2.1], [5.4, 4.0, -7.4, 1.5], [7.6, 4.1, -7.6, 1.5]]) { const s = mesh(new THREE.SphereGeometry(r, 20, 14), M(0x4f9a3c)); s.position.set(x, y, z); scene.add(s); }

  // 落ち葉
  const NL = 80, lr = rng(17), leafM = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 });
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 0.2), leafM, NL); leaves.frustumCulled = false; scene.add(leaves);
  const lcol = [0xe8792a, 0xf2b630, 0xd0452f, 0xc9682a], cc = new THREE.Color();
  const lf = Array.from({ length: NL }, (_, i) => { leaves.setColorAt(i, cc.setHex(lcol[i % 4])); return { x: -3.5 + lr() * 9, z: -2.5 + lr() * 5.5, yaw: lr() * TAU, ts: PRAISE[2] + lr() * 0.4, v: 2 + lr() * 3, u: 1.5 + lr() * 2, ph: lr() * TAU }; });
  const D = new THREE.Object3D();
  // ごはん皿
  const bowl = new THREE.Group(); scene.add(bowl);
  bowl.add(mesh(new THREE.CylinderGeometry(0.38, 0.3, 0.18, 24), M(0xc7ccd4, { metalness: 0.7, roughness: 0.3 })));
  const food = mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 20), M(0x8a5a2b)); food.position.y = 0.07; bowl.add(food);

  const dog = makeDog(), owner = makeOwner(); dog.g.scale.setScalar(1.15); scene.add(dog.g, owner.f.g);
  const leash = makeLeash(scene);
  const P6 = PRAISE[5], P7 = PRAISE[6], P8 = PRAISE[7];
  const dogY = t => 1.5 * sstep(P6, P6 + 0.45, t) + 3.3 * sstep(P7, P7 + 0.5, t) + 9.2 * sstep(P8, P8 + 0.7, t) + 0.08 * Math.sin(t * 5) * sstep(P6, P6 + 0.4, t);
  const look = V3();
  function update(t) {
    const shift = sstep(P7, P7 + 0.5, t), Y = dogY(t), wind = sstep(PRAISE[2], PRAISE[2] + 0.3, t);
    const rate = TL.wagRate(t), wig = rate >= 8 ? 0.07 * Math.sin(TAU * wagVis(rate) * t + 1) * (rate >= 32 ? 0.4 : 1) : 0;
    const grab = sstep(P6 - 0.1, P6 + 0.15, t);
    const dangle = sstep(P7 + 0.05, P7 + 0.3, t) * (1 - sstep(TL.RESIT - 0.1, TL.RESIT + 0.05, t));
    const ring = placePair(dog, owner, leash, t, {
      pos: V3(lerp(1.15, 0.6, shift), Y, 0), rotY: lerp(-0.4, -0.4, shift),
      ownerPos: V3(lerp(-1.15, 0.2, shift), 0, lerp(0.2, 0.3, shift)), ownerRotY: lerp(0.8, 0.35, shift),
      hang: grab, grab, wind,
      dogPose: { sit: sstep(1.0, TL.SIT, t), lift: sstep(PRAISE[4], PRAISE[4] + 0.25, t) * (1 - sstep(P6, P6 + 0.3, t)), dangle, wiggle: wig },
      ownerPose: { point: 1 - sstep(1.1, 1.5, t) + bump(t, TL.OSUWARI2 + 0.2, 0.25) * (1 - grab) },
      groundEnd: t < P6 ? V3(-0.6, 0.04, 1.0) : null,
    });
    // 落ち葉
    for (let i = 0; i < NL; i++) {
      const l = lf[i], tau = t - l.ts;
      if (tau < 0) { D.position.set(l.x, 0.03, l.z); D.rotation.set(-Math.PI / 2, 0, l.yaw); }
      else { D.position.set(l.x - l.v * tau - 0.8 * tau * tau, 0.03 + l.u * tau + 0.4 * Math.sin(tau * 4 + l.ph), l.z + 0.9 * Math.sin(tau * 3 + l.ph)); D.rotation.set(tau * 7 + l.ph, tau * 5, tau * 3); }
      D.updateMatrix(); leaves.setMatrixAt(i, D.matrix);
    }
    leaves.instanceMatrix.needsUpdate = true;
    const bt = t - PRAISE[3];
    if (bt < 0) { bowl.position.set(2.7, 0.09, 1.4); bowl.rotation.set(0, 0, 0); }
    else { bowl.position.set(2.7 + 6 * bt, 0.09 + 3.5 * bt, 1.4 - 1.5 * bt); bowl.rotation.set(bt * 9, bt * 4, bt * 6); }
    // カメラ：大ごとになるたびに引く
    const feet = owner.f.g.position.y, top = Y + 2.4;
    const mid = lerp(1.5 + 0.3 * wind, (top + feet) / 2, sstep(P6, P6 + 0.5, t));
    const Dc = lerp(9.6, 9.0, sstep(0, 1.8, t)) + 2.0 * sstep(PRAISE[2], PRAISE[2] + 0.5, t) + 0.55 * Y;
    const sh = 0.03 * sstep(PRAISE[4], PRAISE[4] + 0.3, t) * (1 + Y * 0.1);
    look.set(0.1, mid + 0.02 * Dc, 0);
    cam.position.set(0.1 + sh * Math.sin(t * 53), mid + 0.4 + sh * Math.sin(t * 61), Dc); cam.lookAt(look);
  }
  const anchors = { hero: () => owner.f.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)) };
  return { scene, cam, update, samples: wagSamples, bloom: () => 0.15, anchors };
}

// ============ 場面2: 空 ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fc8ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 600);
  lights(scene, stage, { amb: 0.7, sun: 1.5, pos: [8, 20, 12], range: 14, env: 0.35 });
  const NC = 280, cr = rng(29), clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), M(0xffffff, { roughness: 1 }), NC); clouds.frustumCulled = false; scene.add(clouds);
  const D = new THREE.Object3D();
  for (let i = 0; i < NC; i++) {
    if (i < 260) { D.position.set((cr() - 0.5) * 110, -1.5 + cr() * 1.8, -70 + cr() * 78); D.scale.setScalar(1.8 + cr() * 3.5); }
    else { D.position.set((cr() - 0.5) * 16, -9 + cr() * 6, -6 + cr() * 5); D.scale.setScalar(1.0 + cr() * 1.4); }
    D.updateMatrix(); clouds.setMatrixAt(i, D.matrix);
  }
  // 飛行機
  const plane = new THREE.Group(); scene.add(plane);
  const white = M(0xf4f6fa, { roughness: 0.4 }), blue = M(0x2a5bd7);
  const body = mesh(new THREE.CylinderGeometry(1.7, 1.7, 34, 40), white); body.rotation.z = Math.PI / 2; plane.add(body);
  const nose = mesh(new THREE.SphereGeometry(1.7, 32, 20), white); nose.scale.set(1.8, 1, 1); nose.position.x = -17; plane.add(nose);
  const tailCone = mesh(new THREE.ConeGeometry(1.7, 5, 32), white); tailCone.rotation.z = -Math.PI / 2; tailCone.position.x = 19.5; plane.add(tailCone);
  const fin = mesh(new THREE.BoxGeometry(3.5, 4, 0.3), blue); fin.position.set(19, 3, 0); fin.rotation.z = -0.4; plane.add(fin);
  const wing = mesh(new THREE.BoxGeometry(5, 0.3, 16), white); wing.position.set(3, -0.9, -8.5); wing.rotation.y = 0.35; plane.add(wing);
  const stripe = mesh(new THREE.BoxGeometry(34, 0.32, 0.08), blue); stripe.position.set(0, -0.25, 1.66); plane.add(stripe);
  const winM = M(0x223355, { roughness: 0.2, metalness: 0.3 });
  for (let x = -15; x <= 15; x += 1.4) { if (Math.abs(x) < 0.5) continue; const w = mesh(new THREE.BoxGeometry(0.6, 0.78, 0.08), winM); w.position.set(x, 0.42, 1.66); plane.add(w); }
  const frame = mesh(new THREE.TorusGeometry(0.47, 0.08, 10, 28), M(0xb8c0cc)); frame.position.set(0, 0.42, 1.72); plane.add(frame);
  const backing = mesh(new THREE.CircleGeometry(0.47, 28), winM); backing.position.set(0, 0.42, 1.665); plane.add(backing);
  const pax = makeFigure({ shirt: 0xe5484d }); pax.stool.visible = false; pax.g.scale.setScalar(0.7); pax.g.position.set(0, 0.42 - 2.55 * 0.7, 1.72 - 0.28); plane.add(pax.g); pax.body.visible = pax.armR.visible = pax.armL.visible = false;

  const dog = makeDog(), owner = makeOwner(); dog.g.scale.setScalar(1.15); scene.add(dog.g, owner.f.g);
  const leash = makeLeash(scene);
  const P10 = PRAISE[9], P11 = PRAISE[10];
  const skyY = t => -9 + 13 * sstep(CUT.sky - 0.25, CUT.sky + 0.45, t) + 0.3 * sstep(CUT.sky + 0.6, P11, t) + 14 * sstep(P11, CUT.space, t) ** 1.5;
  const sky = new THREE.Color(), deep = new THREE.Color(0x0b1a44), light = new THREE.Color(0x8fc8ff);
  function update(t) {
    const Y = skyY(t), look = sstep(P10 - 0.05, P10 + 0.25, t) * (1 - sstep(P11 + 0.2, P11 + 0.5, t));
    placePair(dog, owner, leash, t, {
      pos: V3(0.9, Y, 0), rotY: lerp(-0.6, -1.75, look), ownerPos: V3(0.6, -50, 0.4), ownerRotY: 0.3, hang: 1, grab: 1,
      dogPose: { sit: 1, headTurn: 0.25 * look },
      ownerPose: { panic: 0.5 },
    });
    // 飛行機：右から来て、窓が犬の横で止まる
    const px = -1.7 + 26 * (1 - sstep(CUT.sky + 0.1, P10 + 0.05, t)) - 1.0 * Math.max(0, t - P10);
    plane.position.set(px, 4.2 + 1.5, -3.5);
    pax.head.rotation.set(0, 0.5 * look + 0.1, 0); const ey = 1 + 0.8 * look; pax.eyes.forEach(e => e.scale.setScalar(ey)); pax.mouth.scale.set(1, 0.5 + 1.5 * look, 0.4);
    scene.background = sky.copy(light).lerp(deep, sstep(P11, CUT.space, t));
    const ty = Y + 0.6 - 2.5 * sstep(P11, CUT.space, t), Dc = 12 + 14 * sstep(P11, CUT.space, t);
    cam.position.set(-0.3, ty + 1.2, Dc); cam.lookAt(-0.3, ty, 0);
  }
  const anchors = { hero: () => owner.f.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)) };
  return { scene, cam, update, samples: wagSamples, bloom: () => 0.15, anchors };
}

// ============ 場面3: 宇宙と落ち ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 3000);
  scene.add(makeStars(2200, 6, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x9aa8ff, 0.6)); const sun = new THREE.DirectionalLight(0xfff4e0, 2.2); sun.position.set(6, 8, 10); scene.add(sun);
  const earth = makeEarth(V3(0.4, 0.6, 0.7).normalize()); earth.g.scale.setScalar(3); earth.g.position.set(0, -38, -22); scene.add(earth.g);
  const dog = makeDog(), owner = makeOwner(); dog.g.scale.setScalar(1.15); scene.add(dog.g, owner.f.g);
  const leash = makeLeash(scene);
  function update(t) {
    const off = TL.fallOffset(t), falling = TL.stopped(t) ? 1 : 0;
    const panic = Math.max(falling, sstep(-0.3, -1.5, off));
    placePair(dog, owner, leash, t, {
      pos: V3(0.4, 0.6 + off + 0.1 * Math.sin(t * 1.7), 0), rotY: -0.6, ownerPos: V3(0.1, -50, 0.4), ownerRotY: 0.25, hang: 1, grab: 1,
      dogPose: { sit: 1 }, ownerPose: { panic },
    });
    earth.g.rotation.set(0, 0.4 + t * 0.02, Math.PI / 2); earth.u.ct.value = t * 0.02;
    const Dc = lerp(8.5, 12.5, sstep(CUT.space, CUT.space + 1.4, t)) - 0.5 * sstep(CUT.quiet, 21, t) - 3.0 * sstep(21, 22.8, t);
    const ly = lerp(1.0, 1.7, sstep(21, 22.8, t));
    cam.position.set(0.1, ly + 1.0, Dc); cam.lookAt(0.1, ly, 0);
  }
  const anchors = { hero: () => owner.f.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)) };
  return { scene, cam, update, samples: wagSamples, bloom: () => 0.3, anchors };
}

const HEADER = 'もしも犬のしっぽが ほめるたびに2倍';
const BUBBLES = [[0.2, 1.2, 'おすわり！'],
  ...PRAISE.map((p, i) => [p, Math.min(p + 0.6, i === 6 ? TL.OSUWARI2 : 99), 'いい子！']),
  [TL.OSUWARI2, PRAISE[7], 'おすわり！'],
  ...FALLS.flatMap(f => [[f.bad, f.badTo, f.badText], [f.good, f.goodTo, f.goodText]])];
const STAMPS = TL.STAMPS.map(([n, text]) => [PRAISE[n - 1], text]);

export default function ({ ui }) {
  const stage = createStage();
  const yard = buildYard(stage), sky = buildSky(stage), space = buildSpace(stage);
  const pick = t => (t < CUT.sky ? yard : t < CUT.space ? sky : space);
  ui.el.title.style.top = '1290px';

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも犬のしっぽが<br><b>ほめるたびに2倍</b><br>速くなったら');
    ui.header(t, HEADER);
    const n = TL.praiseCount(t), rate = TL.wagRate(t);
    ui.counter(t, { pill: n ? `ほめた${n}回目` : 'ほめる前', label: '1秒に', num: String(rate), unit: '回', color: rate === 0 ? '#8fd3ff' : t >= CUT.space ? '#ffffff' : n >= 7 ? '#ff5a3c' : '#ffe033', popAt: TL.changeAt(t) });
    ui.stamp(t, STAMPS);
    ui.bubble(t, BUBBLES, sc.anchors.hero(), sc.cam, 0);
    ui.flash(t, CUT.sky, { pre: 0.08, post: 0.35 }); ui.flash(t, CUT.space, { pre: 0.15, post: 0.45 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
