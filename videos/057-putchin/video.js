// 057 プッチンできないプリン
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'プッチンできないプリン', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const TT = 1.15;                         // 机の高さ
const CUP_H = 0.8, R_OPEN = 0.46, R_BASE = 0.32;
const PUD_H = 0.44, PUD_LOCAL = -0.4 + 0.28 + PUD_H / 2; // カップの中心から見たプリンの中心
const FIG0 = V3(0, 0, -1.15), AWAY = V3(1.3, 0, -2.55), HIP = 1.0;
const HOLD = V3(0.35, 2.25, -0.25), REST_CUP = V3(0.75, 1.85, -0.2);
const LAND = V3(0.8, PUD_H / 2, 1.25), FLIGHT = T.land - T.slip;
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const win = (t, a, b, e = 0.12) => sstep(a, a + e, t) * (1 - sstep(b - e, b, t));

// ============ 背景 ============
const tileTex = () => canvasTex(512, 512, (g, w) => {
  g.fillStyle = '#d9d0c2'; g.fillRect(0, 0, w, w);
  const c = w / 4;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f6f1e7' : '#efe7d8'; g.fillRect(i * c + 4, j * c + 4, c - 8, c - 8); }
}, [8, 5]);
const woodTex = (base, line, rep) => canvasTex(512, 512, (g, w) => {
  g.fillStyle = base; g.fillRect(0, 0, w, w);
  const r = rng(7);
  for (let i = 0; i < 60; i++) { g.strokeStyle = line; g.globalAlpha = 0.15 + 0.2 * r(); g.lineWidth = 2 + 4 * r(); const y = r() * w; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * r(), w * 0.6, y - 10 * r(), w, y); g.stroke(); }
  g.globalAlpha = 0.5; g.fillStyle = line; for (let k = 1; k < 4; k++) g.fillRect(0, k * w / 4 - 2, w, 4);
}, rep);

function makeRoom(scene) {
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: woodTex('#b07d4f', '#6b4527', [6, 6]), roughness: 0.8 }), false);
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(16, 9), M(0xffffff, { map: tileTex(), roughness: 0.6 }), false); wall.position.set(0, 4.5, -3.2); scene.add(wall);
  // 壁の棚と小物（台所らしさ）
  const shelf = box(3.4, 0.08, 0.4, M(0xffffff, { roughness: 0.5 })); shelf.position.set(0.3, 3.35, -3.0); scene.add(shelf);
  [[-1.0, 0xe5484d, 0.35], [-0.5, 0x2f7df6, 0.28], [0.9, 0x22b573, 0.42], [1.5, 0xf5b301, 0.3]].forEach(([x, c, h]) => {
    const j = mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 20), M(c, { roughness: 0.4 })); j.position.set(x, 3.39 + h / 2, -3.0); scene.add(j);
  });
  // 机：木の天板と4本脚
  const top = box(2.6, 0.08, 1.4, M(0xffffff, { map: woodTex('#c79461', '#8a5a33', [2, 1]), roughness: 0.55 })); top.position.set(0, TT - 0.04, 0.05); scene.add(top);
  for (const [x, z] of [[-1.2, -0.55], [1.2, -0.55], [-1.2, 0.65], [1.2, 0.65]]) { const l = box(0.1, TT - 0.08, 0.1, M(0x8a5a33)); l.position.set(x, (TT - 0.08) / 2, z); scene.add(l); }
}

// ============ プリン一式 ============
const rAt = y => lerp(R_OPEN, R_BASE, (y + CUP_H / 2) / CUP_H); // カップの中心から見た高さ y での内側の半径
function makeCup() {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R_BASE, R_OPEN, CUP_H, 48, 1, true), plastic); wall.renderOrder = 2; g.add(wall);
  const base = new THREE.Mesh(new THREE.CircleGeometry(R_BASE, 48), plastic); base.rotation.x = -Math.PI / 2; base.position.y = CUP_H / 2; base.renderOrder = 2; g.add(base);
  const rimM = M(0xffffff, { roughness: 0.3 });
  const rim = mesh(new THREE.TorusGeometry(R_OPEN + 0.01, 0.018, 8, 48), rimM, false); rim.rotation.x = Math.PI / 2; rim.position.y = -CUP_H / 2; g.add(rim);
  // カップの縁の線（透明でも形が分かるように）
  for (const y of [-0.2, 0.0, 0.2]) { const r = mesh(new THREE.TorusGeometry(rAt(y) + 0.004, 0.005, 6, 48), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.2 }), false); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  // カラメル：カップの底（いまは上）に張りつく
  const car = mesh(new THREE.CylinderGeometry(rAt(CUP_H / 2) - 0.005, rAt(CUP_H / 2 - 0.08) - 0.005, 0.08, 40), M(0x6e3510, { roughness: 0.18 }), false);
  car.position.y = CUP_H / 2 - 0.04; g.add(car);
  // つまみ：底の中央。根元を軸に前へ倒れる
  const tab = new THREE.Group(); tab.position.y = CUP_H / 2; g.add(tab);
  const tabM = M(0xffffff, { roughness: 0.35 });
  const plate = box(0.11, 0.13, 0.016, tabM, false); plate.position.y = 0.065; tab.add(plate);
  const ring = mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 20), tabM, false); ring.position.y = 0.16; tab.add(ring);
  return { g, tab, car };
}
// プリン本体：裾の広い回転体。毎コマ元の頂点から形を作り直す（足し込まない）
function makePudding() {
  const g = new THREE.Group();
  const prof = [new THREE.Vector2(0, 0), new THREE.Vector2(0.37, 0), new THREE.Vector2(0.395, 0.015)];
  for (let k = 0; k <= 12; k++) { const y = 0.03 + (PUD_H - 0.03) * k / 12; prof.push(new THREE.Vector2(rAt(-0.12 + y) - 0.012, y)); }
  prof.push(new THREE.Vector2(0, PUD_H));
  const geo = new THREE.LatheGeometry(prof, 56); geo.translate(0, -PUD_H / 2, 0);
  const body = mesh(geo, M(0xf5c234, { roughness: 0.28 }), true); g.add(body);
  const base = Float32Array.from(geo.attributes.position.array);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1206 });
  const eyes = [-0.12, 0.12].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), eyeM); g.add(e); e.userData.x = x; return e; });
  // 形：s はつぶれ（負なら下へ伸びる）、grip はふんばる膨らみ、lean は裾の横ゆれ
  function shape({ s = 0, grip = 0, lean = 0, eye = 0, squint = 0, look = 0 }) {
    const p = geo.attributes.position.array;
    for (let i = 0; i < p.length; i += 3) {
      const x = base[i], y = base[i + 1], z = base[i + 2], h = (y + PUD_H / 2) / PUD_H;
      const f = 1 + s * 0.9 * (1 - h) + grip * 0.05 * Math.sin(Math.PI * h);
      p[i] = x * f + lean * 0.06 * (1 - h) ** 2; p[i + 1] = PUD_H / 2 - (PUD_H / 2 - y) * (1 - s); p[i + 2] = z * f;
    }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    const ey = PUD_H / 2 - PUD_H * 0.22 * (1 - s), er = rAt(-0.12 + PUD_H * 0.78) - 0.012;
    for (const e of eyes) {
      e.position.set(e.userData.x + look * 0.03, ey, Math.sqrt(er * er - e.userData.x ** 2) * (1 + grip * 0.04));
      e.scale.set(eye * 1.0, eye * lerp(1.35, 0.22, squint), eye * 0.5);
    }
  }
  return { g, shape, eyes };
}
function makeDryer() {
  const g = new THREE.Group(), red = M(0xe5484d, { roughness: 0.35 }), dark = M(0x2a2a2a, { roughness: 0.5 });
  const body = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 24), red); body.rotation.x = Math.PI / 2; g.add(body);
  const back = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24), dark); back.rotation.x = Math.PI / 2; back.position.z = -0.18; g.add(back);
  const noz = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.14, 20), dark); noz.rotation.x = Math.PI / 2; noz.position.z = 0.23; g.add(noz);
  const handle = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 6, 12), red); handle.position.set(0, -0.18, -0.04); g.add(handle);
  return g;
}
const unitCyl = (r, mat) => { const m = mesh(new THREE.CylinderGeometry(r, r, 1, 16), mat); return m; };
function between(m, a, b) { const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.scale.set(1, d.length(), 1); }
function makeSpoon() {
  const g = new THREE.Group(), s = M(0xd0d4da, { metalness: 0.85, roughness: 0.2 });
  const h = mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.34, 10), s); h.position.y = 0.17; g.add(h);
  const b = mesh(new THREE.SphereGeometry(0.075, 16, 10), s); b.scale.set(1, 1.35, 0.3); b.position.y = 0.4; g.add(b);
  return g;
}

// 人物：上体を腰で曲げられるように組み直す（019 の makeFather と同じ方法）
function makePerson() {
  const f = makeFigure({ shirt: 0x2f7df6, standing: true });
  const upper = new THREE.Group(); upper.position.y = HIP;
  const legs = [];
  for (const c of [...f.inner.children]) {
    if (c.isMesh && c.geometry.type === 'CapsuleGeometry' && Math.abs(c.position.y - 0.54) < 0.01) { legs.push(c); continue; }
    c.position.y -= HIP; upper.add(c);
  }
  f.inner.add(upper);
  const legPiv = legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, HIP, 0); l.position.set(0, 0.54 - HIP, 0); p.add(l); f.inner.add(p); return p; });
  const hair = mesh(new THREE.SphereGeometry(0.565, 32, 16, 0, TAU, 0, Math.PI * 0.42), M(0x2a1d14, { roughness: 0.8 }), false); hair.rotation.x = -0.4; f.head.add(hair);
  const hands = [f.armR, f.armL].map(a => { const o = new THREE.Object3D(); o.position.y = -0.86; a.add(o); return o; });
  return { ...f, upper, legPiv, hands };
}
const DOWN = V3(0, -1, 0), qq = new THREE.Quaternion();
// 腕を世界座標の target へ向ける。k=0 で下ろしたまま
function aim(arm, target, k) {
  arm.quaternion.identity(); arm.scale.y = 1; arm.children[1].scale.y = 1;
  if (k <= 0 || !target) return;
  arm.parent.updateWorldMatrix(true, false);
  const d = arm.parent.worldToLocal(target.clone()).sub(arm.position), len = d.length();
  qq.setFromUnitVectors(DOWN, d.normalize()); arm.quaternion.slerp(qq, k);
  const s = lerp(1, clamp(len / 0.86, 0.8, 1.3), k); arm.scale.y = s; arm.children[1].scale.y = 1 / s;
}

// ============ 時刻から決まる量 ============
// 皿とカップを乗せた台（皿の底の位置）
function assyPos(t) {
  const p = V3(0, TT, 0);
  const sh = win(t, T.shake, T.dryer - 0.05, 0.2);
  p.y += 0.3 * sh + 0.06 * Math.sin(TAU * 4 * (t - T.shake - 0.2)) * win(t, T.shake + 0.2, T.dryer - 0.2, 0.08);
  p.y += 0.55 * win(t, T.vac + 0.05, T.vacDown + 0.25, 0.3);
  p.x += 0.012 * Math.sin(TAU * 12 * t) * win(t, T.vacLet, T.vacDown, 0.1);
  return p;
}
const dropAt = t => 0.012 * sstep(T.mm, T.mm + 0.15, t)
  + 0.12 * sstep(T.sneak1, T.sneak1End, t) * (1 - sstep(T.zip1, T.zip1 + 0.1, t))
  + 0.12 * sstep(T.sneak2, T.sneak2End, t) * (1 - sstep(T.zip2, T.zip2 + 0.1, t));
// カップの中心と回転（z 軸まわり）
function cupAt(t) {
  const c = assyPos(t).add(V3(0, 0.05 + CUP_H / 2, 0));
  const tap = TL.TAPS.reduce((a, x) => a + (t >= x ? Math.exp(-(t - x) * 14) : 0), 0);
  c.y -= 0.015 * tap;
  if (t >= T.lift) c.lerp(HOLD, sstep(T.lift, T.liftEnd, t));
  if (t >= T.flipEnd) c.lerp(REST_CUP, sstep(T.flipEnd, T.flipEnd + 0.7, t));
  return { c, rot: Math.PI * sstep(T.flip, T.flipEnd, t), squash: 0.04 * tap };
}
const rotZ = (v, a) => V3(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a), v.z);
// プリンがカップについている間の中心
const pudInCup = t => { const { c, rot } = cupAt(t); return c.add(rotZ(V3(0, PUD_LOCAL - dropAt(t), 0), rot)); };
const P0 = pudInCup(T.slip), ROT0 = cupAt(T.slip).rot;
const VEL = V3((LAND.x - P0.x) / FLIGHT, (LAND.y - P0.y + 4.9 * FLIGHT * FLIGHT) / FLIGHT, (LAND.z - P0.z) / FLIGHT);

// 人物の立ち位置・向き
function personAt(t) {
  const out = sstep(T.walk, T.away, t), back = sstep(T.ret, T.retEnd, t);
  const pos = FIG0.clone().lerp(AWAY, out * (1 - back));
  let ry = Math.PI * sstep(T.walk, T.walk + 0.3, t);
  ry -= Math.PI * sstep(T.look1, T.look1 + 0.15, t);
  ry += Math.PI * sstep(T.turnAway, T.turnAway + 0.2, t);
  ry -= Math.PI * sstep(T.look2, T.look2 + 0.15, t);
  const walking = win(t, T.walk, T.away, 0.1) + win(t, T.ret, T.retEnd, 0.1);
  return { pos, ry, walking };
}

// ============ カメラ ============
// [開始, 位置, 見る点]。開始から 0.35秒で前のカットからなめらかに移る
const SHOTS = [
  [0, V3(0, 2.5, 4.2), V3(0, 1.95, -0.2)],
  [1.2, V3(0, 2.15, 2.8), V3(0, 1.97, 0)],
  [T.tap, V3(0, 2.2, 2.9), V3(0, 2.0, 0)],
  [T.shake, V3(0, 2.4, 3.4), V3(0, 2.2, 0)],
  [T.dryer, V3(0.2, 2.15, 3.0), V3(0.2, 1.97, 0)],
  [T.vac, V3(0.05, 2.35, 3.6), V3(0.05, 2.2, 0)],
  [T.walk, V3(-0.3, 2.2, 3.4), V3(0.55, 1.8, -1.0)],
  [T.retEnd, V3(0.15, 2.4, 3.8), V3(0.15, 1.95, -0.3)],
  [T.flipEnd, V3(0.5, 2.4, 6.6), V3(0.5, 1.12, 0.3)],
];
const PUSH = [[2.6, 4.6, 0.05], [T.away, T.ret, 0.08], [T.land, TL.DUR, 0.06]];
function camAt(t, cam) {
  let p = SHOTS[0][1].clone(), l = SHOTS[0][2].clone();
  for (const [a, pos, look] of SHOTS) { const k = a === 1.2 ? sstep(1.2, T.reachEnd, t) : sstep(a, a + 0.35, t); p.lerp(pos, k); l.lerp(look, k); }
  for (const [a, b, amt] of PUSH) p.lerp(l, amt * sstep(a, b, t));
  cam.position.copy(p); cam.lookAt(l);
}

// ============ 場面 ============
function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9e1d3);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [2.5, 8, 6], range: 4, env: 0.45 });
  makeRoom(scene);
  const plate = new THREE.Group(); scene.add(plate);
  const pl = mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.05, 48), M(0xffffff, { roughness: 0.25 })); pl.position.y = 0.025; plate.add(pl);
  const plRim = mesh(new THREE.TorusGeometry(0.6, 0.02, 8, 48), M(0x7fa6d9, { roughness: 0.3 }), false); plRim.rotation.x = Math.PI / 2; plRim.position.y = 0.05; plate.add(plRim);
  const cup = makeCup(); scene.add(cup.g);
  const pud = makePudding(); scene.add(pud.g);
  const person = makePerson(); scene.add(person.g);
  const dryer = makeDryer(); scene.add(dryer);
  const heatM = [], heat = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0, depthWrite: false }); heatM.push(m); const r = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), m); scene.add(r); heat.push(r); }
  const grey = M(0x8f96a3, { metalness: 0.4, roughness: 0.35 });
  const nozzle = unitCyl(0.06, grey); scene.add(nozzle);
  const mouth = mesh(new THREE.CylinderGeometry(0.16, 0.07, 0.1, 24), grey); scene.add(mouth);
  const hose = unitCyl(0.055, M(0x3d4350, { roughness: 0.7 })); scene.add(hose);
  const tea = new THREE.Group(); scene.add(tea);
  const teaB = mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 20), M(0x3f8f5a, { roughness: 0.4 })); tea.add(teaB);
  const spoon = makeSpoon(); scene.add(spoon);
  // 床に散るしずく
  const r = rng(57), drops = [];
  for (let i = 0; i < 7; i++) { const m = mesh(new THREE.SphereGeometry(0.05 + 0.03 * r(), 12, 8), M(0xf7cd4f, { roughness: 0.3 }), false); const a = (i / 7) * TAU + r() * 0.5; drops.push({ m, dx: Math.cos(a), dz: Math.sin(a), d: 0.55 + 0.4 * r(), vy: 1.2 + 1.2 * r() }); scene.add(m); }
  const hide = o => { o.position.set(0, -50, 0); o.scale.setScalar(0.0001); };

  function update(t) {
    // ---- 人物の体 ----
    const pa = personAt(t);
    person.g.position.copy(pa.pos); person.g.rotation.y = pa.ry;
    const sw = Math.sin(TAU * 2.4 * t) * pa.walking;
    person.legPiv[0].rotation.x = 0.7 * sw; person.legPiv[1].rotation.x = -0.7 * sw;
    const lean = 0.35 * win(t, T.reach, T.backEnd, 0.4) + 0.3 * win(t, T.tap - 0.2, T.shake + 0.1, 0.3) + 0.35 * win(t, T.shake, T.dryer, 0.2)
      + 0.15 * win(t, T.dryer, T.vac, 0.2) + 0.3 * win(t, T.vac, T.walk, 0.25) + 0.25 * win(t, T.lift - 0.2, T.flipEnd + 0.5, 0.3);
    person.upper.rotation.x = lean;
    person.head.rotation.set(0, 0, 0);
    const ending = sstep(T.land + 0.2, T.land + 0.45, t), stare = win(t, T.look1, T.turnAway, 0.08) + win(t, T.look2, T.ret + 0.3, 0.08);
    person.eyes.forEach(e => e.scale.set(1 + 0.8 * ending + 0.3 * stare, lerp(1 + 0.3 * stare, 0.16, ending), 1));
    person.mouth.scale.set(lerp(1, 1.5, ending), lerp(0.5, 0.18, ending), 0.4);
    // ---- 皿・カップ ----
    const ap = assyPos(t); plate.position.copy(ap);
    const { c, rot, squash } = cupAt(t);
    cup.g.position.copy(c); cup.g.rotation.set(0.5 * sstep(T.flipEnd, T.flipEnd + 0.7, t), 0, rot); cup.g.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    cup.tab.rotation.x = Math.PI / 2 * 0.95 * sstep(T.snap - 0.05, T.snap + 0.05, t);
    // ---- プリン ----
    const eye = t >= T.eyes ? Math.min(1, (t - T.eyes) / 0.12) * (1 + 0.4 * Math.exp(-(t - T.eyes) * 10)) : 0;
    const tapS = TL.TAPS.reduce((a, x) => a + (t >= x ? 0.09 * Math.exp(-(t - x) * 7) * Math.cos((t - x) * 26) : 0), 0);
    const effort = win(t, T.shake, T.walk, 0.15);
    let s = tapS + 0.06 * Math.sin(TAU * 4 * (t - T.shake - 0.2)) * win(t, T.shake + 0.2, T.dryer - 0.2, 0.08)
      + 0.03 * win(t, T.dryer, T.vac, 0.2) - 0.12 * win(t, T.vacOn, T.vacDown, 0.2)
      - 0.08 * (win(t, T.sneak1, T.zip1, 0.2) + win(t, T.sneak2, T.zip2, 0.2))
      + 0.1 * (Math.exp(-Math.max(0, t - T.zip1) * 8) * (t >= T.zip1 ? 1 : 0) + Math.exp(-Math.max(0, t - T.zip2) * 8) * (t >= T.zip2 ? 1 : 0));
    s += 0.012 * Math.sin(TAU * 1.2 * t) * effort;
    const lean2 = Math.sin(TAU * 2.5 * t) * win(t, T.dryer, T.vac, 0.2) + 0.6 * Math.sin(TAU * 6 * t) * win(t, T.vacOn, T.vacDown, 0.1);
    const sneaking = win(t, T.sneak1 - 0.2, T.zip1 + 0.3, 0.15) + win(t, T.sneak2 - 0.2, T.zip2 + 0.3, 0.15);
    const fallen = t >= T.slip;
    pud.shape(fallen ? { eye, squint: 0.85 * sstep(T.land, T.land + 0.05, t) } : { s, grip: effort, lean: lean2, eye, squint: effort, look: sneaking });
    if (!fallen) {
      pud.g.position.copy(pudInCup(t)); pud.g.rotation.set(0, 0, rot); pud.g.scale.setScalar(1);
    } else if (t < T.land) {
      const tau = t - T.slip;
      pud.g.position.copy(P0).addScaledVector(VEL, tau); pud.g.position.y -= 4.9 * tau * tau;
      pud.g.rotation.set(0, 0, lerp(ROT0, TAU, tau / FLIGHT)); pud.g.scale.setScalar(1);
    } else {
      const tau = t - T.land, sy = 0.32 + 0.12 * Math.exp(-tau * 6) * Math.cos(tau * 22), sx = 1 + 0.4 * sstep(0, 0.08, tau);
      pud.g.rotation.set(0, 0.4, 0); pud.g.scale.set(sx, sy, sx); pud.g.position.set(LAND.x, PUD_H / 2 * sy, LAND.z);
    }
    for (const d of drops) {
      const tau = t - T.land; if (tau < 0) { hide(d.m); continue; }
      const k = 1 - Math.exp(-tau * 6); d.m.scale.set(1, 0.6, 1);
      d.m.position.set(LAND.x + d.dx * d.d * k, Math.max(0.03, 0.03 + d.vy * tau - 4.9 * tau * tau), LAND.z + d.dz * d.d * k);
    }
    // ---- 腕 ----
    const front = V3(Math.sin(pa.ry), 0, Math.cos(pa.ry));
    let tR = null, kR = 0, tL = null, kL = 0;
    const tabTop = c.clone().add(V3(0, CUP_H / 2 + 0.12, 0.04));
    if (t < T.tap) {
      kR = sstep(T.reach, T.reachEnd, t) * (1 - sstep(T.back, T.backEnd, t));
      tR = tabTop.clone().add(V3(0.05, 0.02, 0.05 + 0.12 * sstep(T.snap - 0.05, T.snap + 0.1, t)));
    } else if (t < T.shake) {
      kR = win(t, T.tap, T.shake, 0.25);
      const up = TL.TAPS.reduce((a, x) => Math.min(a, 1 - Math.exp(-(((t - x) / 0.07) ** 2))), 1);
      tR = c.clone().add(V3(0.08, CUP_H / 2 + 0.05 + 0.18 * up, 0.05));
    } else if (t < T.dryer) {
      kR = kL = win(t, T.shake - 0.15, T.dryer, 0.2);
      tR = ap.clone().add(V3(0.62, 0.05, 0.05)); tL = ap.clone().add(V3(-0.62, 0.05, 0.05));
    } else if (t < T.vac) {
      kR = win(t, T.dryer, T.vac, 0.2); tR = V3(0.95, 1.72, 0.12);
    } else if (t < T.walk) {
      kL = sstep(T.vac - 0.1, T.vac + 0.15, t) * (1 - sstep(T.vacLet - 0.05, T.vacLet + 0.15, t)) + sstep(T.vacDown - 0.1, T.vacDown + 0.1, t) * (1 - sstep(T.walk - 0.1, T.walk, t));
      tL = ap.clone().add(V3(-0.62, 0.05, 0.05));
      kR = win(t, T.vac, T.walk, 0.3);
    } else if (t < T.ret) {
      // 湯のみを口へ（振り向いている間は胸の前）
      const drink = 1 - stare;
      kR = sstep(T.walk + 0.3, T.away, t);
      tR = person.head.getWorldPosition(V3()).addScaledVector(front, lerp(0.75, 0.5, drink)).add(V3(0, lerp(-0.75, -0.35, drink), 0));
    } else if (t >= T.retEnd - 0.2) {
      kL = sstep(T.retEnd - 0.2, T.retEnd + 0.2, t);
      tL = person.g.position.clone().add(V3(-0.5, 1.9, 0.65));
      if (t >= T.lift - 0.3) { kR = sstep(T.lift - 0.3, T.lift, t); tR = c.clone().add(rotZ(V3(0, CUP_H / 2 + 0.06, 0), rot)).lerp(c.clone().add(V3(0.5, -0.1, -0.1)), sstep(T.flipEnd - 0.2, T.flipEnd + 0.4, t)); }
    }
    // 掃除機の先：皿の下に当てる
    const vacK = win(t, T.vac, T.walk, 0.3), nT = ap.clone().add(V3(0.22 + 1.2 * (1 - sstep(T.vac, T.vacOn, t)), -0.06, 0.05));
    nT.x += 1.2 * sstep(T.vacDown + 0.25, T.walk, t);
    const nB = nT.clone().add(V3(0.45, -0.6, 0.45));
    if (t >= T.vac && t < T.walk) tR = nT.clone().lerp(nB, 0.55);
    aim(person.armR, tR, kR); aim(person.armL, tL, kL);
    const hR = person.hands[0].getWorldPosition(V3()), hL = person.hands[1].getWorldPosition(V3());
    // ---- 持ち物 ----
    if (t >= T.dryer - 0.1 && t < T.vac + 0.1) {
      dryer.scale.setScalar(sstep(T.dryer - 0.1, T.dryer + 0.05, t) * (1 - sstep(T.vac - 0.05, T.vac + 0.1, t)) + 1e-4);
      dryer.position.copy(hR).add(V3(0, 0.2, 0.04)); dryer.lookAt(c.x, c.y, c.z);
      const tip = dryer.localToWorld(V3(0, 0, 0.3));
      heat.forEach((h, i) => {
        const ph = (t * 1.6 + i / heat.length) % 1;
        h.position.copy(tip).lerp(c, ph * 0.85); h.lookAt(c); h.scale.setScalar(1 + 2.2 * ph);
        heatM[i].opacity = 0.75 * Math.sin(Math.PI * ph) * win(t, T.dryer + 0.1, T.vac - 0.05, 0.15);
      });
    } else { hide(dryer); heat.forEach(h => hide(h)); }
    if (vacK > 0.001 || (t >= T.vac && t < T.walk)) {
      between(nozzle, nT.clone().add(V3(0, -0.05, 0)), nB); nozzle.scale.x = nozzle.scale.z = 1;
      mouth.position.copy(nT); mouth.quaternion.copy(nozzle.quaternion); mouth.scale.setScalar(1);
      between(hose, nB, V3(1.9, 0, 0.9));
    } else { hide(nozzle); hide(mouth); hide(hose); }
    if (t >= T.walk + 0.25 && t < T.ret + 0.2) {
      tea.scale.setScalar(sstep(T.walk + 0.25, T.walk + 0.4, t) * (1 - sstep(T.ret, T.ret + 0.2, t)) + 1e-4);
      tea.position.copy(hR).add(V3(0, 0.08, 0)).addScaledVector(front, 0.05);
    } else hide(tea);
    if (t >= T.retEnd - 0.1) {
      spoon.scale.setScalar(sstep(T.retEnd - 0.1, T.retEnd + 0.05, t) * 1.2 + 1e-4);
      spoon.position.copy(hL).add(V3(0, -0.05, 0.05)); spoon.rotation.set(0.5, 0, -0.35);
    } else hide(spoon);
    camAt(t, cam);
  }
  const samples = t => (t >= T.flip && t < T.land + 0.3) || (t >= T.shake && t < T.dryer) || (t >= T.walk && t < T.away) ? 16 : 8;
  return { scene, cam, update, samples, bloom: () => 0.15, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  ui.el.stamp.style.top = '1490px'; // 皿とプリンのすき間を札で隠さない
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>プッチン</b>できない<br>プリン', { to: T.title });
    ui.header(t, 'プッチンできないプリン');
    if (t >= T.title) {
      const n = Math.floor(Math.max(0, Math.min(t, T.land) - T.snap));
      ui.counter(t, { pill: '待ち時間', num: String(n), unit: '秒', popAt: n > 0 ? T.snap + n : T.snap });
      // 落ちでは人物の顔（横線の目）を見せるため、数字を消す
      ui.el.counter.style.opacity = 1 - sstep(T.counterOff, T.counterOff + 0.3, t);
    }
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, T.land, { pre: 0.03, post: 0.2 });
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
