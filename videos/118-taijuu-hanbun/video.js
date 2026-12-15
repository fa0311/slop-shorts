// 118 もしも体重が毎日半分になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも体重が毎日半分になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, DAYS, EV, END, dayAt, beepAt } = TL;
const UPV = V3(0, 1, 0), TMP = V3(), TMP2 = V3();

// ============ 主人公 ============
function makeHero({ shirt = 0x2f7df6, hair = 0x2a2018 } = {}) {
  const f = makeFigure({ shirt, standing: true });
  const hm = M(hair, { roughness: 0.9 });
  const dome = mesh(new THREE.SphereGeometry(0.585, 24, 12, 0, TAU, 0, 1.25), hm); dome.rotation.x = -0.4; f.head.add(dome);
  f.g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return f;
}
// 姿勢は毎コマ全部を決め直す
function pose(f, { up = 0, spread = 0, hold = 0, slump = 0, lookX = 0, lookY = 0, joy = 0, sad = 0, wow = 0, squint = 0, lean = 0, wob = 0 } = {}) {
  const zR = 0.12 + 1.35 * spread + 2.45 * up, xR = -2.7 * hold;
  f.armR.rotation.set(xR - 0.25 * up, 0, lerp(zR, 0.55, hold) + wob);
  f.armL.rotation.set(xR - 0.25 * up, 0, -lerp(zR, 0.55, hold) - wob);
  f.inner.rotation.set(0.16 * slump + lean, 0, 0);
  f.head.rotation.set(lookX + 0.25 * slump, lookY, 0);
  const ey = (1 + 0.5 * wow) * (1 - 0.75 * Math.max(squint, joy * 0.8)) * (1 - 0.3 * sad);
  f.eyes.forEach(e => e.scale.set(1 + 0.5 * wow, ey, 1));
  f.mouth.scale.set(1 + 1.1 * joy + 0.5 * wow - 0.2 * sad, 0.5 + 1.7 * joy + 1.6 * wow - 0.25 * sad, 0.4);
}

// ============ 体重計（台＋柱＋表示板） ============
const LABELS = ['', ...DAYS.map(d => d.num + d.unit), '0.0kg'];
function makeScale() {
  const g = new THREE.Group();
  const white = M(0xe9edf2, { roughness: 0.4 }), steel = M(0x8a94a3, { metalness: 0.5, roughness: 0.35 });
  const base = mesh(new RoundedBoxGeometry(1.5, 0.2, 1.2, 3, 0.06), white); base.position.y = 0.1; g.add(base);
  const pad = mesh(new THREE.BoxGeometry(1.2, 0.02, 0.9), M(0x7d8794, { roughness: 0.9 })); pad.position.y = 0.205; g.add(pad);
  const foot = mesh(new THREE.BoxGeometry(0.55, 0.12, 0.3), white); foot.position.set(0.9, 0.06, -0.35); g.add(foot);
  const col = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.9, 12), steel); col.position.set(1.05, 1.05, -0.35); g.add(col);
  const box = mesh(new RoundedBoxGeometry(1.9, 1.0, 0.2, 3, 0.07), M(0x3b4250, { roughness: 0.5 })); box.position.set(1.3, 2.35, -0.35); g.add(box);
  const texs = LABELS.map(s => canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#cfe8c4'; c.fillRect(0, 0, w, h); c.fillStyle = '#10261a';
    let fs = 200; c.font = `bold ${fs}px "Noto Sans CJK JP"`; const mw = c.measureText(s).width; if (mw > 470) { fs = Math.floor(fs * 470 / mw); c.font = `bold ${fs}px "Noto Sans CJK JP"`; }
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, w / 2, h / 2 + 10);
  }));
  const scrM = new THREE.MeshBasicMaterial({ map: texs[0] });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.84), scrM); scr.position.set(1.3, 2.35, -0.245); g.add(scr);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, set(i) { scrM.map = texs[i]; } };
}
// 時刻 t の表示（ピッの前は空）
const displayIdx = t => { const d = dayAt(t); return t >= beepAt(d) ? d + 1 : (d > 0 ? 0 : 0); };

// ============ 犬（104 から写した柴犬ふう） ============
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
  const tail = new THREE.Group(); g.add(tail);
  const t1 = mesh(new THREE.CapsuleGeometry(0.15, 0.6, 6, 12), fur); t1.position.y = 0.38; tail.add(t1);
  const curl = new THREE.Group(); curl.position.y = 0.72; curl.rotation.x = 0.9; tail.add(curl);
  const t2 = mesh(new THREE.CapsuleGeometry(0.14, 0.3, 6, 12), cream); t2.position.y = 0.2; curl.add(t2);
  const SH = [V3(-0.22, -0.12, 0.82), V3(0.22, -0.12, 0.82)], HP = [V3(-0.24, -0.02, 0.02), V3(0.24, -0.02, 0.02)];
  const toG = v => TMP2.copy(v).applyMatrix4(torso.matrix);
  function seg(m, a, b) { m.position.addVectors(a, b).multiplyScalar(0.5); TMP.subVectors(b, a); const L = TMP.length(); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(UPV, TMP.normalize()); }
  // sit: 0 立つ / 1 座る。run: 走る脚の振り（-1〜1）
  function pose({ sit = 1, wag = 0, run = 0 }) {
    torso.position.set(0, lerp(0.95, 0.5, sit), lerp(-0.45, -0.32, sit));
    torso.rotation.set(-0.95 * sit, 0, 0); torso.updateMatrix();
    head.rotation.set(-torso.rotation.x, 0, 0);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1, sh = toG(SH[i]).clone();
      const paw = V3(s * 0.21, 0.1, lerp(0.38 + 0.45 * run, 0.36, sit));
      seg(legs[i].l, sh, paw); legs[i].p.position.copy(paw);
      const hp = toG(HP[i]).clone();
      const bpaw = V3(s * 0.26, 0.1, lerp(-0.45 - 0.45 * run, 0.14, sit));
      seg(legs[2 + i].l, hp, bpaw); legs[2 + i].p.position.copy(bpaw);
      haunch[i].position.copy(hp).add(V3(s * 0.04, 0.02, 0)); haunch[i].scale.setScalar(lerp(0.55, 1, sit));
    }
    tail.position.copy(toG(V3(0, 0.24, -0.3))); tail.rotation.set(-0.3, 0, wag);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, pose, ring };
}
function makeLeash(scene) {
  const N = 16, mat = M(0xd03a3a, { roughness: 0.6 }), geo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8);
  const segs = Array.from({ length: N }, () => { const m = mesh(geo, mat); scene.add(m); return m; });
  const pts = Array.from({ length: N + 1 }, () => V3()), c = V3();
  return function set(a, b, len = 4.4) {
    const d = a.distanceTo(b), sag = Math.max(0, len - d) * 0.6; c.addVectors(a, b).multiplyScalar(0.5); c.y -= sag;
    for (let i = 0; i <= N; i++) { const u = i / N; pts[i].set(0, 0, 0).addScaledVector(a, (1 - u) ** 2).addScaledVector(c, 2 * u * (1 - u)).addScaledVector(b, u * u); pts[i].y = Math.max(pts[i].y, 0.04); }
    segs.forEach((m, i) => { m.position.addVectors(pts[i], pts[i + 1]).multiplyScalar(0.5); TMP.subVectors(pts[i + 1], pts[i]); m.scale.set(1, TMP.length() + 0.02, 1); m.quaternion.setFromUnitVectors(UPV, TMP.normalize()); });
  };
}
const handMid = f => { const a = f.armR.children[1].getWorldPosition(V3()), b = f.armL.children[1].getWorldPosition(V3()); return a.add(b).multiplyScalar(0.5); };

// ============ 扇風機 ============
function makeFan() {
  const g = new THREE.Group(), wh = M(0xdfe6ee, { roughness: 0.4 });
  const base = mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.15, 32), wh); base.position.y = 0.075; g.add(base);
  const pole = mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 12), wh); pole.position.y = 1.0; g.add(pole);
  const head = new THREE.Group(); head.position.y = 2.0; g.add(head);
  const motor = mesh(new THREE.CapsuleGeometry(0.22, 0.3, 6, 16), wh); motor.rotation.x = Math.PI / 2; motor.position.z = -0.35; head.add(motor);
  for (const z of [-0.05, 0.22]) { const r = mesh(new THREE.TorusGeometry(0.75, 0.025, 8, 48), wh); r.position.z = z; head.add(r); }
  for (let k = 0; k < 12; k++) { const s = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 6), wh); s.rotation.z = k * Math.PI / 12; s.position.z = 0.22; head.add(s); }
  const blades = new THREE.Group(); blades.position.z = 0.08; head.add(blades);
  const bladeM = M(0x8fd0ff, { roughness: 0.3 });
  for (let k = 0; k < 3; k++) { const p = new THREE.Group(); p.rotation.z = k * TAU / 3; blades.add(p); const b = mesh(new THREE.SphereGeometry(1, 24, 12), bladeM); b.scale.set(0.24, 0.34, 0.03); b.position.y = 0.38; b.rotation.y = 0.35; p.add(b); }
  const hub = mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.14, 24), M(0x5aa9e6)); hub.rotation.x = Math.PI / 2; blades.add(hub);
  return { g, head, blades };
}

// ============ 場面1: 部屋（0日・1日目・3日目・8日目・15日目） ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [5, 14, 10], range: 10, env: 0.35 });
  const lamp = new THREE.PointLight(0xfff0d8, 8, 20); lamp.position.set(0, 4.8, 0.5); scene.add(lamp);
  const LX = -4.2, BZ = -4, CY = 5.4;
  const outside = mesh(new THREE.PlaneGeometry(400, 400), M(0x7dbb58, { roughness: 1 }), false); outside.rotation.x = -Math.PI / 2; outside.position.y = -0.03; outside.receiveShadow = true; scene.add(outside);
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b98550'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ad7a47' : '#c48f59'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.45)'; g.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(11, 10), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(LX + 5.5, 0, BZ + 5); floor.receiveShadow = true; scene.add(floor);
  const rug = mesh(new THREE.CircleGeometry(2.0, 40), M(0xe9b949, { roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(0.4, 0.01, 0.3); rug.receiveShadow = true; scene.add(rug);
  const wallM = M(0xf1e6d2, { roughness: 0.9 });
  // 奥の壁（窓の穴 x −1.2〜2.0, y 1.0〜4.4）
  const WX0 = -1.2, WX1 = 2.0, WY0 = 1.0, WY1 = 4.4;
  const wb = (x0, x1, y0, y1) => { const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.3), wallM); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, BZ - 0.15); m.receiveShadow = true; scene.add(m); };
  wb(LX, WX0, 0, CY); wb(WX1, 6.8, 0, CY); wb(WX0, WX1, 0, WY0); wb(WX0, WX1, WY1, CY);
  const frM = M(0xffffff, { roughness: 0.5 });
  for (const [x, y, w, h] of [[WX0, (WY0 + WY1) / 2, 0.12, WY1 - WY0], [WX1, (WY0 + WY1) / 2, 0.12, WY1 - WY0], [(WX0 + WX1) / 2, WY0, WX1 - WX0 + 0.12, 0.12], [(WX0 + WX1) / 2, WY1, WX1 - WX0 + 0.12, 0.12]]) { const m = mesh(new THREE.BoxGeometry(w, h, 0.36), frM); m.position.set(x, y, BZ - 0.15); scene.add(m); }
  for (const [x, s] of [[WX0 - 0.35, 1], [WX1 + 0.35, -1]]) { const c = mesh(new THREE.BoxGeometry(0.6, 3.9, 0.12), M(0x6fb3a8, { roughness: 1 })); c.position.set(x, 2.75, BZ + 0.1); scene.add(c); }
  const lw = mesh(new THREE.BoxGeometry(0.3, CY, 10), wallM); lw.position.set(LX - 0.15, CY / 2, BZ + 5); lw.receiveShadow = true; scene.add(lw);
  const ceil = mesh(new THREE.BoxGeometry(11, 0.2, 10), M(0xfaf5ea, { roughness: 1 }), false); ceil.castShadow = false; ceil.position.set(LX + 5.5, CY + 0.1, BZ + 5); scene.add(ceil);
  const light = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.15, 24), new THREE.MeshBasicMaterial({ color: 0xfff6e0 }), false); light.position.set(0.4, CY - 0.07, 0.3); scene.add(light);
  // 棚と植木と時計
  const shelf = mesh(new THREE.BoxGeometry(2.2, 2.4, 1.0), M(0x9c6b3e)); shelf.position.set(3.4, 1.2, -3.45); scene.add(shelf);
  for (let i = 0; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(0.6, 0.45, 0.18), M([0xe5484d, 0x22b573, 0x2f7df6, 0xffcf33, 0x8b5cf6, 0xff8a3c][i])); b.position.set(2.6 + i * 0.32, 1.95, -3.0); scene.add(b); }
  const pot = mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 16), M(0xc8663b)); pot.position.set(-3.4, 0.3, 2.6); scene.add(pot);
  for (const [x, y, z, r] of [[-3.4, 1.2, 2.6, 0.6], [-3.7, 1.7, 2.7, 0.45], [-3.1, 1.6, 2.5, 0.45]]) { const s = mesh(new THREE.SphereGeometry(r, 16, 12), M(0x4f9a3c)); s.position.set(x, y, z); scene.add(s); }
  const clock = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 24), M(0xffffff)); clock.rotation.x = Math.PI / 2; clock.position.set(-2.6, 3.9, BZ + 0.05); scene.add(clock);
  // 窓の外
  for (const [x, z, h, c] of [[-6, -14, 4, 0xf2e6cf], [3, -16, 5, 0xdcd3f0], [9, -13, 3.5, 0xf7c9b6]]) { const hb = mesh(new THREE.BoxGeometry(5, h, 4), M(c)); hb.position.set(x, h / 2, z); scene.add(hb); const rf = mesh(new THREE.ConeGeometry(3.8, 2, 4), M(0xb5443a)); rf.rotation.y = Math.PI / 4; rf.position.set(x, h + 1, z); scene.add(rf); }
  const tree = mesh(new THREE.SphereGeometry(2.2, 16, 12), M(0x4f9a3c)); tree.position.set(-1, 4, -10); scene.add(tree);

  const scale = makeScale(); scene.add(scale.g);
  const hero = makeHero(); scene.add(hero.g);
  const fan = makeFan(); fan.g.position.set(1.2, 0, 1.4); fan.g.rotation.y = -2.356; scene.add(fan.g);
  // 目が回る星
  const starsM = M(0xffd23f, { emissive: 0xffb000, emissiveIntensity: 0.6 });
  const dizzy = Array.from({ length: 5 }, () => { const s = mesh(new THREE.OctahedronGeometry(0.16), starsM); scene.add(s); return s; });
  // 風の線
  const windM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, depthWrite: false });
  const wr = rng(5), winds = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.04), windM); scene.add(m); return { m, y: 0.6 + wr() * 3.8, z: -3.2 + wr() * 5, ph: wr() }; });
  // くしゃみのしぶき
  const NS = 40, spr = rng(9), spray = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), M(0xcfeaff, { roughness: 0.2 }), NS); spray.frustumCulled = false; scene.add(spray);
  const sp = Array.from({ length: NS }, () => V3((spr() - 0.5) * 1.6, (spr() - 0.4) * 1.2, 1).normalize().multiplyScalar(4 + spr() * 5));
  const D = new THREE.Object3D();

  function update(t) {
    const d = dayAt(t); scale.set(displayIdx(t));
    fan.blades.rotation.z = 0; windM.opacity = 0; fan.g.visible = d === 4; dizzy.forEach(s => s.scale.setScalar(0));
    for (let i = 0; i < NS; i++) { D.position.set(0, -50, 0); D.scale.setScalar(0); D.updateMatrix(); spray.setMatrixAt(i, D.matrix); }
    hero.g.rotation.set(0, 0.12, 0); hero.head.scale.set(1, 1, 1);
    let camP = V3(0.5, 2.6, 8.6), look = V3(0.4, 2.4, 0), fov = 50;
    if (d === 0) {
      scale.g.position.set(0, 0, 0); hero.g.position.set(-0.15, 0.2, 0.05);
      const lk = sstep(0.45, 0.85, t), sl = sstep(0.8, 1.4, t);
      pose(hero, { lookY: 0.55 * lk * (1 - 0.5 * sl), lookX: 0.3 * lk, slump: sl, sad: sl });
      camP.set(0.55, 2.7, lerp(8.8, 8.2, sstep(0, 2.3, t))); look.set(0.45, 2.15, 0);
    } else if (d === 1) {
      scale.g.position.set(0, 0, 0);
      const t0 = TL.JUMP, tb = EV.bonk, tl = TL.LAND;
      let y = 0.2;
      if (t > t0 && t < tb) { const k = (t - t0) / (tb - t0); y = 0.2 + 2.1 * (1 - (1 - k) ** 2); }
      else if (t >= tb && t < tl) { const k = (t - tb) / (tl - tb); y = 2.3 - 2.1 * k * k; }
      hero.g.position.set(-0.15, y, 0.05);
      const hit = bump(t, tb + 0.04, 0.06); hero.head.scale.set(1 + 0.12 * hit, 1 - 0.2 * hit, 1 + 0.12 * hit);
      const after = sstep(tb, tb + 0.25, t);
      pose(hero, { up: sstep(TL.DAYS[1].t + 0.35, t0, t) * (1 - after), hold: after, joy: sstep(2.5, 2.7, t) * (1 - after), squint: after, wow: 0.6 * bump(t, tb + 0.1, 0.12) });
      if (t > tb) { const hp = hero.head.getWorldPosition(V3()); dizzy.forEach((s, i) => { const a = i * TAU / 5 + (t - tb) * 5; s.position.set(hp.x + Math.cos(a) * 0.8, hp.y + 0.75, hp.z + Math.sin(a) * 0.5); s.rotation.y = t * 4; s.scale.setScalar(sstep(tb, tb + 0.1, t)); }); }
      camP.set(0.5, 1.7, 10.0); look.set(0.45, 3.0, 0);
    } else if (d === 2) {
      scale.g.position.set(1.4, 0, 0);
      const u = clamp((t - EV.hop) / TL.HOP, 0, 3), k = Math.min(Math.floor(u), 2), fr = u - k;
      const y = u >= 3 ? 0 : (k === 0 ? lerp(0.2, 0, fr) : 0) + 1.6 * 4 * fr * (1 - fr);
      hero.g.position.set(1.25 - 1.35 * u, y, 0.05 + 0.15 * u);
      hero.g.rotation.set(0, lerp(0.12, -0.55, sstep(EV.hop - 0.2, EV.hop, t)), 0);
      pose(hero, { spread: 0.55 * sstep(EV.hop - 0.1, EV.hop + 0.1, t), wow: sstep(EV.hop, EV.hop + 0.2, t), lookY: 0.4 * sstep(4.6, 4.8, t) * (1 - sstep(4.8, 4.9, t)), lookX: 0.25 * bump(t, 4.7, 0.15), wob: 0.25 * Math.sin(t * 7) * sstep(EV.hop, EV.hop + 0.2, t) });
      camP.set(-0.3, 3.2, 11.6); look.set(-0.4, 2.3, 0);
    } else if (d === 4) {
      scale.g.position.set(-0.5, 0, -0.4);
      const on = sstep(EV.fan - 0.05, EV.fan + 0.3, t);
      fan.blades.rotation.z = -TAU * (t > EV.fan ? 3 * (t - EV.fan) ** 2 * 6 : 0);
      windM.opacity = 0.55 * on;
      winds.forEach((w, i) => { const ph = ((t * 2.4 + w.ph) % 1), q = lerp(0.1, 0.95, ph), o = w.z * 0.45; w.m.position.set(1.2 - 4.75 * q + o * 0.7, w.y, 1.4 - 4.75 * q - o * 0.7); w.m.rotation.y = -Math.PI / 4; });
      const fly = sstep(EV.fan + 0.1, EV.fan + 0.55, t), shake = sstep(EV.fan + 0.5, EV.fan + 0.6, t);
      hero.g.position.set(lerp(-0.65, -3.55, fly) + 0.03 * shake * Math.sin(t * 43), lerp(0.2, 0.3, fly) + 0.9 * Math.sin(Math.PI * fly), lerp(-0.35, -3.35, fly));
      hero.g.rotation.set(0, lerp(0.12, 0.75, fly), lerp(0, -0.18, fly) + 0.5 * Math.sin(Math.PI * fly));
      pose(hero, { spread: 0.85 * fly + 0.35 * shake, up: 0.1 * shake, wow: sstep(EV.fan + 0.05, EV.fan + 0.2, t), squint: 0.6 * shake, lean: -0.18 * shake, wob: 0.06 * shake * Math.sin(t * 37) });
      camP.set(1.7, 3.5, 7.8); look.set(-1.5, 2.1, -1.6);
    } else {
      // 15日目：窓の前でくしゃみ
      scale.g.position.set(0.55, 0, -2.6);
      const inh = sstep(TL.INHALE, EV.sneeze, t), sn = t >= EV.sneeze ? 1 : 0, tau = t - EV.sneeze - 0.02;
      if (tau <= 0) { hero.g.position.set(0.4, 0.2, -2.55); hero.g.rotation.set(0, 0.05, 0); }
      else {
        const z = -2.55 - 10 * tau - 6 * tau * tau, y = 0.2 + 1.2 * sstep(0, 0.12, tau) + 3.2 * Math.max(0, tau - 0.2) ** 1.4;
        hero.g.position.set(0.4 + 1.5 * tau, y, z);
        const out = Math.max(0, tau - 0.17); hero.g.rotation.set(-out * 9, 0.05 + out * 3, out * 2);
      }
      pose(hero, { lookX: -0.35 * inh * (1 - sn) + 0.35 * sn * (1 - sstep(EV.sneeze + 0.15, EV.sneeze + 0.4, t)), squint: inh, wow: sn * 0.8, spread: 0.6 * sn, up: 0.3 * sn });
      if (tau > 0 && tau < 0.8) {
        const m0 = V3(0.4, 0.2 + 2.38, -2.55 + 0.52);
        sp.forEach((v, i) => { D.position.copy(m0).addScaledVector(v, tau); D.position.y -= 2 * tau * tau; D.scale.setScalar(1 - tau / 0.8); D.updateMatrix(); spray.setMatrixAt(i, D.matrix); });
      }
      camP.set(0.6, 2.9, 6.4); look.set(0.55, 2.4, -3);
    }
    spray.instanceMatrix.needsUpdate = true;
    cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(camP); cam.lookAt(look);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples: t => (dayAt(t) === 4 && t > EV.fan ? 16 : 8), bloom: () => 0.15, anchors };
}

// ============ 場面2: 庭（5日目・10日目・20日目） ============
const heroRiseY = t => (t < TL.RISE ? 0.2 : 0.2 + 1.5 * (Math.exp(1.15 * (t - TL.RISE)) - 1));
function buildYard(stage) {
  const scene = new THREE.Scene(); const SKY = new THREE.Color(0x8fd0ff), NIGHT = new THREE.Color(0x101848);
  scene.background = SKY.clone(); scene.fog = new THREE.Fog(SKY.clone(), 60, 260);
  const cam = new THREE.PerspectiveCamera(48, W / H, 0.1, 3000);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 16, 10], range: 16, env: 0.3 });
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7dbb58'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#6aa84a' : '#8fcb68'; g.fillRect(r() * w, r() * h, 3, 9); } }, [120, 120]);
  const ground = mesh(new THREE.PlaneGeometry(1200, 1200), M(0xffffff, { map: grassT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const woodM = M(0xc8935a, { roughness: 0.85 });
  for (let x = -16; x <= 22; x += 0.5) { const b = mesh(new THREE.BoxGeometry(0.4, 1.7, 0.1), woodM); b.position.set(x, 0.85, -5.5); scene.add(b); }
  // 主人公の家
  const house = new THREE.Group(); house.position.set(-4, 0, -10); scene.add(house);
  const hw = mesh(new THREE.BoxGeometry(12, 5, 7), M(0xf2e6cf)); hw.position.y = 2.5; house.add(hw);
  const roof = mesh(new THREE.ConeGeometry(9, 3.2, 4), M(0xb5443a)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.65); roof.position.y = 6.6; house.add(roof);
  for (const x of [-3.5, 3.5]) { const w = mesh(new THREE.BoxGeometry(2, 1.6, 0.1), M(0x5b7da3)); w.position.set(x, 3.0, 3.52); house.add(w); }
  const door = mesh(new THREE.BoxGeometry(1.3, 2.4, 0.1), M(0x7a4b2a)); door.position.set(0, 1.2, 3.52); house.add(door);
  // 遠くの家々
  const tr = rng(31), hgeo = new THREE.BoxGeometry(1, 1, 1), rgeo = new THREE.ConeGeometry(0.75, 0.5, 4);
  const NH = 140, hs = new THREE.InstancedMesh(hgeo, M(0xffffff), NH), rs = new THREE.InstancedMesh(rgeo, M(0xffffff), NH), Dh = new THREE.Object3D(), cc = new THREE.Color();
  const hcol = [0xf2e6cf, 0xdcd3f0, 0xf7c9b6, 0xcfd8e3, 0xf0e2a8], rcol = [0xb5443a, 0x3a4252, 0x2f6db5, 0x5b4a3a];
  for (let i = 0; i < NH; i++) {
    let x, z; do { x = (tr() - 0.5) * 220; z = (tr() - 0.5) * 220; } while (Math.hypot(x, z + 6) < 22 || (z > -6 && Math.abs(x) < 30));
    const s = 5 + tr() * 4, h = 3.5 + tr() * 3;
    Dh.position.set(x, h / 2, z); Dh.rotation.set(0, Math.round(tr()) * Math.PI / 2, 0); Dh.scale.set(s, h, s * 0.8); Dh.updateMatrix(); hs.setMatrixAt(i, Dh.matrix); hs.setColorAt(i, cc.setHex(hcol[i % 5]));
    Dh.position.set(x, h + 1.4, z); Dh.rotation.set(0, Math.PI / 4, 0); Dh.scale.set(s * 1.0, 5.5, s * 0.85); Dh.updateMatrix(); rs.setMatrixAt(i, Dh.matrix); rs.setColorAt(i, cc.setHex(rcol[i % 4]));
  }
  hs.castShadow = rs.castShadow = true; scene.add(hs, rs);
  // 物ほしざお
  const CLX = -6, POLE_Y = 5.0, POLE_Z = -0.45;
  const postM = M(0x9aa3ad, { metalness: 0.4, roughness: 0.4 });
  for (const x of [CLX - 3.2, CLX + 3.2]) { const p = mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.4, 12), postM); p.position.set(x, 2.7, POLE_Z); scene.add(p); const b = mesh(new THREE.BoxGeometry(0.7, 0.12, 0.7), postM); b.position.set(x, 0.06, POLE_Z); scene.add(b); }
  const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.2, 12), M(0x2f7df6, { roughness: 0.3 })); pole.rotation.z = Math.PI / 2; pole.position.set(CLX, POLE_Y, POLE_Z); scene.add(pole);
  const towels = [[CLX - 2.2, 0xffcf33], [CLX + 2.2, 0xe5484d]].map(([x, c]) => { const g = new THREE.Group(); g.position.set(x, POLE_Y, POLE_Z); const tw = mesh(new THREE.BoxGeometry(1.2, 1.8, 0.04), M(c, { roughness: 1 })); tw.position.y = -0.9; g.add(tw); scene.add(g); return g; });
  const pinM = M(0xff9f1c, { roughness: 0.5 });
  const pins = [0, 1].map(() => { const p = mesh(new THREE.BoxGeometry(0.14, 0.42, 0.1), pinM); scene.add(p); return p; });
  // たんぽぽ（黄の花と白いわた毛の玉）
  const fr = rng(41), stemM = M(0x3f8a3a), yel = M(0xffd23f, { roughness: 0.6 }), puffM = M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.15 });
  const puffPos = [];
  for (let i = 0; i < 70; i++) {
    const x = (fr() - 0.5) * 26 + 2, z = -4.5 + fr() * 8.5; if (Math.abs(x + 0.15) < 0.9 && Math.abs(z) < 0.8) continue;
    const h = 0.35 + fr() * 0.4, puff = i % 3 === 0;
    const s = mesh(new THREE.CylinderGeometry(0.025, 0.025, h, 6), stemM, false); s.position.set(x, h / 2, z); scene.add(s);
    const head = mesh(new THREE.SphereGeometry(puff ? 0.24 : 0.16, 14, 10), puff ? puffM : yel); head.position.set(x, h, z); if (!puff) head.scale.y = 0.5; scene.add(head);
    if (puff) puffPos.push({ head, p: V3(x, h, z) });
  }
  // わた毛（20日目に飛ぶ）
  const NF = 120, fluffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), NF); fluffs.frustumCulled = false; scene.add(fluffs);
  const wr = rng(77), near = puffPos.filter(o => Math.hypot(o.p.x, o.p.z) < 6);
  const fl = Array.from({ length: NF }, (_, i) => ({ o: near[i % near.length], dx: (wr() - 0.5) * 0.5, dz: (wr() - 0.5) * 0.5, k: 0.75 + wr() * 0.5, sx: (wr() - 0.5) * 2.5, sz: (wr() - 0.5) * 1.6, ts: EV.fluff + wr() * 0.25, ph: wr() * TAU }));
  // 雲
  const cloudM = M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 }), cr = rng(55);
  for (let i = 0; i < 26; i++) { const g = new THREE.Group(); g.position.set((cr() - 0.5) * 60, 20 + cr() * 12, -10 - cr() * 25); for (let k = 0; k < 5; k++) { const s = mesh(new THREE.SphereGeometry(1.6 + cr() * 1.8, 14, 10), cloudM, false); s.position.set((k - 2) * 1.8, cr() * 0.8, (cr() - 0.5) * 1.5); g.add(s); } scene.add(g); }
  const stars = makeStars(1500, 12, 800); stars.material.transparent = true; stars.material.opacity = 0; scene.add(stars);

  const scale = makeScale(), hero = makeHero(), dog = makeDog(), mom = makeHero({ shirt: 0xe5484d, hair: 0x5a3a22 }), leash = makeLeash(scene);
  dog.g.scale.setScalar(1.15); scene.add(scale.g, hero.g, dog.g, mom.g);
  const D = new THREE.Object3D();

  function update(t) {
    const d = dayAt(t); scale.set(displayIdx(t));
    dog.g.visible = mom.g.visible = d === 3 || d === 5; dog.g.visible = d === 3; mom.g.visible = d === 5;
    pins.forEach(p => p.scale.setScalar(0)); leash(V3(0, -9, 0), V3(0.1, -9, 0), 0.2);
    for (let i = 0; i < NF; i++) { D.position.set(0, -50, 0); D.scale.setScalar(0); D.updateMatrix(); fluffs.setMatrixAt(i, D.matrix); }
    puffPos.forEach(o => o.head.scale.setScalar(1));
    towels.forEach((g, i) => { g.rotation.set(0.12 * Math.sin(t * 2.5 + i), 0, 0.05 * Math.sin(t * 3 + i)); });
    scene.background.copy(SKY); scene.fog.color.copy(SKY); stars.material.opacity = 0; scene.fog.near = 60; scene.fog.far = 260;
    hero.g.rotation.set(0, 0.12, 0); hero.head.scale.set(1, 1, 1);
    const camP = V3(), look = V3();
    if (d === 3) {
      // 5日目：犬の散歩
      scale.g.position.set(0, 0, 0);
      const tau = Math.max(0, t - EV.run), dx = 9 * tau * tau / (tau + 0.35);
      const turn = sstep(EV.run - 0.25, EV.run, t);
      dog.g.position.set(2.2 + dx, 0.12 * Math.abs(Math.sin(t * 14)) * turn, 0.7);
      dog.g.rotation.set(0, lerp(-0.5, Math.PI / 2, turn), 0);
      dog.pose({ sit: 1 - turn, wag: 0.8 * Math.sin(t * 12), run: turn * Math.sin(t * 14) }); dog.g.updateMatrixWorld(true);
      const ring = dog.ring.getWorldPosition(V3());
      const lift = sstep(EV.run + 0.1, EV.run + 0.55, t), flap = Math.sin(t * 6.5);
      if (lift <= 0) { hero.g.position.set(-0.15, 0.2, 0.05); hero.g.rotation.set(0, 0.25, 0); pose(hero, { up: 0.12, lookY: 0.3, joy: 0.4 }); hero.armR.rotation.set(-0.7, 0, 0.3); }
      else {
        const kite = V3(ring.x - 3.6, ring.y + 2.9 + 0.35 * flap, 0.4);
        hero.g.position.lerpVectors(V3(-0.15, 0.2, 0.05), kite, lift);
        hero.g.rotation.set(0, 0.15, -lift * (1.25 + 0.15 * flap));
        pose(hero, { up: 0.9 * lift, wow: lift, wob: 0.1 * Math.sin(t * 9) });
        hero.armR.rotation.z = hero.armL.rotation.z = 0; hero.armR.rotation.x = hero.armL.rotation.x = -3.05;
      }
      hero.g.updateMatrixWorld(true);
      const hand = lift <= 0 ? hero.armR.children[1].getWorldPosition(V3()) : handMid(hero);
      leash(ring, hand, 4.6);
      const follow = sstep(EV.run, EV.run + 0.8, t), cx = lerp(1.0, dog.g.position.x - 1.6, follow), dist = lerp(10.5, 15, sstep(EV.run, EV.run + 1.2, t));
      camP.set(cx + 0.5, 3.0 + 1.2 * follow, dist); look.set(cx, 2.2 + 1.4 * follow, 0);
    } else if (d === 5) {
      // 10日目：物ほしざお
      scale.g.position.set(CLX - 0.4, 0, 0.3);
      const lf = sstep(TL.LIFT[0], TL.LIFT[1], t), hung = t >= EV.clip ? 1 : 0, Yh = POLE_Y - 2.0 - 0.12;
      const sw = hung * 0.12 * Math.sin((t - EV.clip) * 5.5);
      hero.g.position.set(CLX - 0.55, lerp(0.2, Yh, lf) + 0.04 * Math.sin((t - EV.clip) * 7) * hung, lerp(0.35, POLE_Z + 0.42, lf));
      hero.g.rotation.set(0, 0.12, sw);
      pose(hero, { wow: 0.6 * lf + 0.3 * sstep(10.4, 10.6, t), spread: 0.25 * lf, joy: 0.3 * hung, lookX: -0.1 * lf });
      mom.g.position.set(lerp(CLX - 2.3, CLX - 1.65, sstep(10.35, 10.6, t)), 0, 0.5); mom.g.rotation.set(0, 0.6, 0);
      const reach = sstep(10.35, 10.6, t) * (1 - sstep(EV.clip + 0.15, EV.clip + 0.5, t));
      pose(mom, { joy: 0.8, lookY: 0.2 });
      mom.armR.rotation.set(-1.2 - 1.6 * lf * reach, 0, 0.1); mom.armL.rotation.set(-1.2 - 1.6 * lf * reach, 0, -0.1);
      mom.armR.rotation.x *= reach > 0 ? 1 : 0.1; mom.armL.rotation.x *= reach > 0 ? 1 : 0.1;
      if (hung) { hero.g.updateMatrixWorld(true); [hero.armR, hero.armL].forEach((a, i) => { const p = pins[i]; a.getWorldPosition(p.position); p.position.y = POLE_Y - 0.02; p.position.z = POLE_Z + 0.12; p.scale.setScalar(sstep(EV.clip, EV.clip + 0.08, t)); p.rotation.set(0, 0, 0); }); }
      camP.set(CLX + 0.4, 3.7, 10.6); look.set(CLX + 0.1, 3.1, 0);
    } else {
      // 20日目：わた毛といっしょに空へ（そのまま静けさまで）
      scale.g.position.set(0, heroRiseY(t - 0.7) * 0.85, 0); scale.g.rotation.set(0.3 * sstep(14.6, 15.5, t) * Math.sin(t), 0.4 * Math.max(0, t - 14.8), 0);
      const Y = heroRiseY(t), tau = t - TL.RISE;
      hero.g.position.set(-0.15 + 0.4 * Math.sin(Math.max(0, tau) * 1.3), Y, 0.05);
      hero.g.rotation.set(0, 0.12 + 0.15 * Math.sin(t * 0.9), 0.08 * Math.sin(t * 1.7) * sstep(TL.RISE, TL.RISE + 0.4, t));
      pose(hero, { spread: 0.7 * sstep(TL.RISE - 0.1, TL.RISE + 0.3, t), wow: sstep(EV.fluff, EV.fluff + 0.3, t), wob: 0.12 * Math.sin(t * 3) });
      fl.forEach((f, i) => {
        const a = t - f.ts; if (a <= 0) return;
        const yy = f.o.p.y + Math.max(0, heroRiseY(t) - 0.2) * f.k + 1.3 * a;
        const spread = 1 + yy * 0.08;
        D.position.set(f.o.p.x * (1 - sstep(0, 1.5, a) * 0.4) + f.dx + f.sx * spread * sstep(0, 1, a) + 0.3 * Math.sin(t * 2 + f.ph), yy, f.o.p.z + f.dz + f.sz * spread * sstep(0, 1, a));
        D.scale.setScalar(1.2 + yy * 0.02); D.updateMatrix(); fluffs.setMatrixAt(i, D.matrix);
      });
      puffPos.forEach(o => { if (Math.hypot(o.p.x, o.p.z) < 6) o.head.scale.setScalar(1 - 0.75 * sstep(EV.fluff, EV.fluff + 0.3, t)); });
      const dk = sstep(TL.DARK[0], TL.DARK[1], t);
      scene.background.copy(SKY).lerp(NIGHT, dk); scene.fog.color.copy(scene.background); stars.material.opacity = sstep(TL.DARK[0] + 0.3, TL.DARK[1] + 0.2, t);
      scene.fog.near = 60 + Y; scene.fog.far = 260 + 3 * Y;
      const Dc = lerp(9.5, 22, sstep(14.3, 17.4, t)) - 3 * sstep(TL.QUIET, END, t);
      camP.set(0.6, Y + 2.0 + Dc * 0.12, Dc); look.set(0.3, Y + 1.7 + Dc * 0.05, 0);
      stars.position.copy(camP);
    }
    fluffs.instanceMatrix.needsUpdate = true;
    cam.position.copy(camP); cam.lookAt(look);
    sun.position.set(6 + camP.x, 16 + (d === 7 ? heroRiseY(t) : 0), 10); sun.target.position.set(camP.x, d === 7 ? heroRiseY(t) : 0, 0); sun.target.updateMatrixWorld();
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples: t => (dayAt(t) === 3 ? 12 : 8), bloom: () => 0.18, anchors };
}

// ============ 場面3: 宇宙（落ち） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141c52);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 4000);
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.35;
  scene.add(new THREE.AmbientLight(0x99aaff, 0.7)); const sunL = new THREE.DirectionalLight(0xfff4e0, 2.0); sunL.position.set(4, 6, 8); scene.add(sunL);
  const earth = makeEarth(V3(0.5, 0.5, 0.7).normalize()); earth.g.position.set(-9, -11, -34); earth.g.scale.setScalar(1.3); scene.add(earth.g);
  const hero = makeHero(), scale = makeScale(); scene.add(hero.g, scale.g);
  function update(t) {
    const tau = t - END;
    earth.u.ct.value = t * 0.03; earth.g.rotation.y = t * 0.04;
    scale.set(t >= TL.FINAL_BEEP ? LABELS.length - 1 : 0);
    // 体重計：右上から回りながら近づき、足の下で止まる
    const k = sstep(END, TL.ARRIVE, t), spin = 1 - k;
    scale.g.position.set(lerp(4.8, 0, k), lerp(5.2, 0, k) + 0.05 * Math.sin(tau * 1.4) * spin, lerp(-6, 0, k));
    scale.g.rotation.set(1.6 * spin * Math.sin(tau * 0.8) + 0.6 * spin, 2.4 * spin, 1.1 * spin);
    // 主人公：うかぶ → 足をのせる → 表示を見る → ガッツポーズ（そこからは止める）
    const st = sstep(TL.STEP, TL.STEP + 0.25, t), fl = 1 - st;
    hero.g.position.set(-0.3, lerp(0.45 + 0.1 * Math.sin(tau * 1.5), 0.2, st), 0.05);
    hero.g.rotation.set(0.05 * Math.sin(tau * 0.9) * fl, 0.12, 0.07 * Math.sin(tau * 1.1) * fl);
    const look = sstep(TL.FINAL_BEEP + 0.05, TL.FINAL_BEEP + 0.25, t) * (1 - sstep(TL.GUTS - 0.05, TL.GUTS + 0.15, t));
    const g = sstep(TL.GUTS, TL.HOLD - 0.05, t);
    const seeScale = sstep(19.0, 19.6, t) * (1 - st);
    pose(hero, { spread: 0.35 * fl, lookY: 0.55 * look + 0.45 * seeScale, lookX: 0.3 * look + 0.2 * seeScale, wow: 0.5 * look + 0.4 * seeScale, up: g, joy: g, wob: 0.08 * Math.sin(tau * 1.3) * fl });
    if (g > 0) { hero.armR.rotation.x = hero.armL.rotation.x = -0.3 * g; hero.armR.rotation.z = lerp(hero.armR.rotation.z, 2.85, g); hero.armL.rotation.z = -hero.armR.rotation.z; }
    cam.position.set(0.55, 2.3, 10.4); cam.lookAt(0.55, 1.7, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples: t => (t < TL.STEP + 0.3 ? 6 : 1), bloom: () => 0.15, anchors };
}

const TITLE = 'もしも体重が<br><b>毎日半分</b><br>になったら';
const HEADER = 'もしも体重が毎日半分になったら';
const STAMPS = DAYS.map((d, i) => (d.stamp ? [beepAt(i), d.stamp] : null)).filter(Boolean);

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), yard = buildYard(stage), space = buildSpace(stage);
  const pick = t => (t >= END ? space : [3, 5, 7].includes(dayAt(t)) ? yard : room);
  ui.el.title.style.top = '1290px';

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, TITLE);
    ui.header(t, HEADER, { from: 1.45, to: END });
    const n = dayAt(t), d = DAYS[n];
    ui.counter(t, { pill: d.pill, num: d.num, unit: d.unit, color: n >= 7 ? '#ffffff' : n >= 4 ? '#ff5a3c' : '#ffe033', popAt: beepAt(n) });
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[0.6, 2.1, 'あと3kg…']], sc.anchors.hero(), sc.cam, 0);
    for (let i = 1; i < DAYS.length; i++) ui.flash(t, DAYS[i].t, { pre: 0.06, post: 0.22 });
    ui.fade(t, END, 0.3); ui.fade(t, TL.DUR, 0.5);
  }
  return { frame };
}
