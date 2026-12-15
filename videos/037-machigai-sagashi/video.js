// 037 間違いは1つだけ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 上下2枚の絵は、同じ作り方の部屋を2つの scene に作り、自前の stage.js（lib/stage3d.js の写し）で画面の上下に描く。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage } from './stage.js';
import { V3, M, mesh, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import { DUR, FPS, T, CH, countAt, VP_A, VP_B } from './timeline.js';

export const meta = { title: '間違いは1つだけ', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
// 出現：0→1 を少し行き過ぎてから戻す
const grow = (t, at, len = 0.25) => { const k = clamp((t - at) / len, 0, 1); return k <= 0 ? 0 : k < 1 ? Math.sin(k * Math.PI / 2) * 1.15 : 1 + 0.15 * Math.exp(-(t - at - len) * 10) * Math.cos((t - at - len) * 20); };

// ============ 壁の絵：空・緑の丘・三角の山。雪の右側のぎざぎざが A は3段、B は2段 ============
const PW = 2.8, PH = 2.0;
const CAM = { fov: 48, y: 2.35, z: 7.3, ly: 1.95 };
function paintingTex(isB) {
  return canvasTex(560, 400, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#6fb6f0'); sky.addColorStop(1, '#cfe9fb');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    // 山（頂点 280,60、裾 80〜480 の y=320）
    g.fillStyle = '#5d6f8a'; g.beginPath(); g.moveTo(280, 60); g.lineTo(480, 320); g.lineTo(80, 320); g.closePath(); g.fill();
    g.fillStyle = '#4b5b73'; g.beginPath(); g.moveTo(280, 60); g.lineTo(480, 320); g.lineTo(330, 320); g.closePath(); g.fill();
    // 雪。斜面上の y=170 まで。右側のぎざぎざは A が3段、B が2段
    const xr = y => 280 + (y - 60) * 200 / 260, xl = y => 280 - (y - 60) * 200 / 260;
    const right = isB
      ? [[xr(170), 170], [352, 138], [336, 172], [314, 140], [298, 170]]
      : [[xr(170), 170], [356, 140], [344, 170], [330, 140], [316, 170], [302, 140], [292, 168]];
    const left = [[280, 146], [264, 172], [250, 142], [236, 170], [xl(170), 170]];
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(280, 60);
    for (const [x, y] of [...right, ...left]) g.lineTo(x, y);
    g.closePath(); g.fill();
    // 手前の丘
    g.fillStyle = '#5fb04a'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 300); g.quadraticCurveTo(160, 250, 300, 310); g.quadraticCurveTo(440, 360, w, 290); g.lineTo(w, h); g.closePath(); g.fill();
    g.fillStyle = '#4a9a3a'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 350); g.quadraticCurveTo(250, 320, w, 370); g.lineTo(w, h); g.closePath(); g.fill();
    // 太陽
    g.fillStyle = '#ffe680'; g.beginPath(); g.arc(470, 80, 34, 0, TAU); g.fill();
  });
}
// 雪の中心（絵の中の位置）。テクスチャの (290,140) あたり
const SNOW_LOCAL = V3((290 / 560 - 0.5) * PW, (0.5 - 140 / 400) * PH, 0.08);

// ============ 猫（017 の猫を写した香箱座り） ============
function makeCat(furHex, darkHex) {
  const g = new THREE.Group();
  const fur = M(furHex, { roughness: 0.85 }), dark = M(darkHex, { roughness: 0.85 }), white = M(0xfff4e6, { roughness: 0.85 }), pink = M(0xf2a0a8);
  const torso = mesh(new THREE.CapsuleGeometry(1.25, 2.4, 8, 20), fur); torso.rotation.x = Math.PI / 2; torso.scale.set(1, 1, 0.85); torso.position.set(0, 1.05, -0.3); g.add(torso);
  for (let i = 0; i < 3; i++) { const s = mesh(new THREE.TorusGeometry(1.2, 0.12, 6, 24, Math.PI * 0.8), dark, false); s.rotation.set(0, Math.PI / 2, Math.PI * 0.1); s.position.set(0, 1.1, -1.5 + i * 0.9); s.scale.set(1, 0.88, 1); g.add(s); }
  for (const x of [-0.55, 0.55]) { const p = mesh(new THREE.SphereGeometry(0.38, 12, 10), white); p.scale.set(1, 0.7, 1.3); p.position.set(x, 0.28, 1.7); g.add(p); }
  const head = new THREE.Group(); head.position.set(0, 2.1, 1.65); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(1.0, 24, 18), fur));
  const muz = mesh(new THREE.SphereGeometry(0.45, 16, 12), white, false); muz.scale.set(1.2, 0.8, 0.8); muz.position.set(0, -0.3, 0.75); head.add(muz);
  const nose = mesh(new THREE.SphereGeometry(0.09, 8, 6), pink, false); nose.position.set(0, -0.12, 1.0); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.4, 0.75, 4), fur); ear.position.set(0.5 * s, 0.85, 0); ear.rotation.set(0, Math.PI / 4, -0.35 * s); head.add(ear);
    const inner = mesh(new THREE.ConeGeometry(0.22, 0.45, 4), pink, false); inner.position.set(0.5 * s, 0.82, 0.12); inner.rotation.set(0, Math.PI / 4, -0.35 * s); head.add(inner);
    const eye = mesh(new THREE.SphereGeometry(0.15, 12, 8), M(0x1a1a1a, { roughness: 0.2 }), false); eye.scale.set(1, 1.2, 0.6); eye.position.set(0.37 * s, 0.12, 0.87); head.add(eye);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.7, -2.6); g.add(tail);
  const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.6, -0.2, -0.8), V3(1.6, -0.3, -0.6), V3(2.0, -0.3, 0.6), V3(1.8, -0.2, 1.6)]);
  tail.add(mesh(new THREE.TubeGeometry(curve, 40, 0.26, 10), fur));
  const outer = new THREE.Group(); g.scale.setScalar(0.24); outer.add(g);
  return { g: outer, head, tail };
}

// ============ 魚 ============
function makeFish(hex) {
  const g = new THREE.Group(), m = M(hex, { roughness: 0.4 });
  const body = mesh(new THREE.SphereGeometry(0.3, 20, 14), m); body.scale.set(1.3, 0.7, 0.45); g.add(body);
  const tail = mesh(new THREE.ConeGeometry(0.22, 0.32, 4), m); tail.rotation.z = Math.PI / 2; tail.scale.z = 0.3; tail.position.x = -0.5; g.add(tail);
  for (const z of [-0.12, 0.12]) { const e = mesh(new THREE.SphereGeometry(0.045, 8, 6), M(0x111111, { roughness: 0.2 }), false); e.position.set(0.24, 0.06, z); g.add(e); }
  return g;
}

// ============ 部屋（A と B で同じ作り。B だけ変化を付ける） ============
function buildRoom(stage, isB) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1c2230);
  const cam = new THREE.PerspectiveCamera(CAM.fov, VP_A[2] / VP_A[3], 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [5, 12, 9], range: 9, env: 0.35 }); scene.add(sun.target);
  const room = new THREE.Group(); scene.add(room); // 宇宙で消える物

  // 床（フローリング）
  const woodT = canvasTex(512, 512, (g, w) => {
    const r = rng(17);
    for (let i = 0; i < 8; i++) {
      const c = 150 + Math.floor(r() * 30); g.fillStyle = `rgb(${c + 26},${Math.floor(c * 0.72)},${Math.floor(c * 0.42)})`; g.fillRect(0, i * 64, w, 64);
      g.fillStyle = 'rgba(50,25,8,.6)'; g.fillRect(0, i * 64, w, 2); g.fillRect(Math.floor(r() * w), i * 64, 3, 64);
    }
  }, [2, 1.4]);
  const floor = mesh(new THREE.PlaneGeometry(12, 8), M(0xffffff, { map: woodT, roughness: 0.5 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 1; room.add(floor);
  // ラグ
  const rugT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e4d6b8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b089'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 42 + 16, w, 6); g.strokeStyle = '#9a7a52'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); });
  const rug = mesh(new THREE.BoxGeometry(4.6, 0.04, 3.0), M(0xffffff, { map: rugT, roughness: 1 }), false); rug.position.set(-0.4, 0.02, 0.4); room.add(rug);
  // 奥の壁（窓の穴 x −4.5〜−2.1、y 1.8〜3.6 を空ける）
  const wallM = M(0xefe6d6, { roughness: 0.95 }), sideM = M(0xe2d5bf, { roughness: 0.95 });
  for (const [w, h, x, y] of [[1.5, 4.6, -5.25, 2.3], [8.1, 4.6, 1.95, 2.3], [2.4, 1.8, -3.3, 0.9], [2.4, 1.0, -3.3, 4.1]]) { const p = mesh(new THREE.BoxGeometry(w, h, 0.2), wallM, false); p.position.set(x, y, -3.1); room.add(p); }
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.2, 4.6, 8.4), sideM, false); w.position.set(6.1 * s, 2.3, 1); room.add(w); }
  const ceil = mesh(new THREE.BoxGeometry(12.4, 0.2, 8.4), M(0xf6f1e8, { roughness: 0.95 }), false); ceil.position.set(0, 4.7, 1); room.add(ceil);
  const baseM = M(0xffffff, { roughness: 0.5 });
  const base = mesh(new THREE.BoxGeometry(12, 0.25, 0.06), baseM, false); base.position.set(0, 0.125, -2.98); room.add(base);
  // 窓の外：空（光る板）と窓枠
  const skyT = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc4ff'); gr.addColorStop(1, '#e3f4ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (const [x, y, r] of [[70, 120, 26], [100, 110, 34], [135, 125, 24], [190, 60, 18], [212, 55, 24]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: skyT })); sky.position.set(-3.3, 2.7, -7); room.add(sky);
  const frM = M(0xffffff, { roughness: 0.4 });
  for (const [w, h, x, y] of [[2.6, 0.14, -3.3, 3.6], [2.6, 0.14, -3.3, 1.8], [0.14, 1.9, -4.5, 2.7], [0.14, 1.9, -2.1, 2.7], [0.08, 1.8, -3.3, 2.7]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.25), frM, false); f.position.set(x, y, -2.98); room.add(f); }
  const sill = mesh(new THREE.BoxGeometry(2.8, 0.08, 0.35), frM, false); sill.position.set(-3.3, 1.76, -2.85); room.add(sill);

  // 壁の絵（宇宙でも残る）
  const painting = new THREE.Group(); painting.position.set(2.6, 2.95, -2.98); scene.add(painting);
  const frame = mesh(new THREE.BoxGeometry(PW + 0.24, PH + 0.24, 0.1), M(0x7a4a24, { roughness: 0.5 }), false); frame.position.z = 0.05; painting.add(frame);
  const canvasM = new THREE.MeshStandardMaterial({ map: paintingTex(isB), roughness: 0.8, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), canvasM); pic.position.z = 0.11; painting.add(pic);
  // 赤い丸（正解）
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 48), glowM(0xff2a2a, 1.4)); ring.position.copy(SNOW_LOCAL); ring.position.z = 0.16; ring.scale.setScalar(0); painting.add(ring);

  // ソファ
  const sofaM = M(0x3f7fd0, { roughness: 0.9 }), legM = M(0x3a2414, { roughness: 0.5 });
  const sofa = new THREE.Group(); sofa.position.set(-0.6, 0, -2.2); scene.add(sofa);
  const sb = (w, h, d, x, y, z, r = 0.08, m = sofaM) => { const p = mesh(new RoundedBoxGeometry(w, h, d, 3, r), m); p.position.set(x, y, z); sofa.add(p); return p; };
  sb(3.4, 0.35, 1.1, 0, 0.42, 0); sb(1.5, 0.26, 0.95, -0.77, 0.72, 0.1); sb(1.5, 0.26, 0.95, 0.77, 0.72, 0.1); sb(3.2, 0.9, 0.28, 0, 1.0, -0.42); sb(0.3, 0.7, 1.1, -1.7, 0.75, 0); sb(0.3, 0.7, 1.1, 1.7, 0.75, 0);
  const pil = sb(0.7, 0.6, 0.22, 1.15, 1.05, -0.15, 0.1, M(0xf0c75e, { roughness: 0.9 })); pil.rotation.set(-0.2, -0.2, 0.15);
  for (const x of [-1.55, 1.55]) for (const z of [-0.4, 0.4]) { const l = mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.25, 10), legM); l.position.set(x, 0.12, z); sofa.add(l); }
  // ローテーブル
  const table = new THREE.Group(); table.position.set(-0.4, 0, 0.5); scene.add(table);
  const tblM = M(0x8a5a34, { roughness: 0.45 });
  const top = mesh(new THREE.BoxGeometry(1.8, 0.08, 0.9), tblM); top.position.y = 0.55; table.add(top);
  for (const x of [-0.8, 0.8]) for (const z of [-0.35, 0.35]) { const l = mesh(new THREE.BoxGeometry(0.07, 0.52, 0.07), tblM); l.position.set(x, 0.26, z); table.add(l); }
  const mug = mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.2, 16), M(0xffffff, { roughness: 0.3 })); mug.position.set(0.4, 0.69, 0.05); table.add(mug);
  const book = mesh(new THREE.BoxGeometry(0.45, 0.06, 0.32), M(0xd7263d, { roughness: 0.6 })); book.position.set(-0.35, 0.62, 0); book.rotation.y = 0.3; table.add(book);
  // 観葉植物（幹は伸びる）
  const plant = new THREE.Group(); plant.position.set(4.6, 0, -1.8); scene.add(plant);
  const pot = mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.6, 20), M(0xc8643c, { roughness: 0.7 })); pot.position.y = 0.3; plant.add(pot);
  const soil = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 20), M(0x3b2a1e, { roughness: 1 }), false); soil.position.y = 0.58; plant.add(soil);
  const trunk = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1, 10), M(0x6b4a2a, { roughness: 0.8 })); trunk.position.y = 0.6; plant.add(trunk);
  trunk.geometry.translate(0, 0.5, 0);
  const crown = new THREE.Group(); plant.add(crown);
  trunk.scale.y = 1.6; crown.position.y = 2.2;
  const leafM = M(0x2f8d3a, { roughness: 0.6 }), lr = rng(23);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, rr = i ? 0.45 : 0; const lf = mesh(new THREE.SphereGeometry(0.42 + 0.1 * lr(), 14, 10), leafM); lf.position.set(Math.cos(a) * rr, (i ? -0.05 : 0.25) + 0.2 * lr(), Math.sin(a) * rr); crown.add(lf); }
  // 天井の穴（B のみ）と破片
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.9, 9), new THREE.MeshBasicMaterial({ color: 0x0d0a08 })); hole.rotation.x = Math.PI / 2; hole.position.set(4.6, 4.59, -1.8); hole.scale.setScalar(0); room.add(hole);
  const debris = []; const dr = rng(5);
  for (let i = 0; i < 6; i++) { const d = mesh(new THREE.BoxGeometry(0.3, 0.12, 0.25), M(0xf6f1e8, { roughness: 0.95 })); d.scale.setScalar(0); room.add(d); debris.push({ d, vx: (dr() - 0.5) * 3, vz: (dr() - 0.3) * 2.5, vy: 1 + dr() * 2, spin: 3 + dr() * 5 }); }

  // 猫（茶トラ）と2匹目（B のみ、灰色）
  const cat = makeCat(0xe39a4c, 0xb8692b); cat.g.position.set(1.7, 0, 0.5); cat.g.rotation.y = -0.45; scene.add(cat.g);
  const cat2 = makeCat(0x8d8f96, 0x5b5d63); cat2.g.position.set(2.9, 0, 0.1); cat2.g.rotation.y = -0.85; cat2.g.scale.setScalar(0); scene.add(cat2.g);

  // 窓の外の巨大な目（B のみ）
  const eye = new THREE.Group(); eye.position.set(-3.3, -1.5, -4.6); room.add(eye);
  const eyeParts = [];
  const ew = new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 24), M(0xf4f0e8, { roughness: 0.3 })); ew.scale.set(1.25, 0.95, 0.5); eye.add(ew); eyeParts.push(ew);
  const iris = new THREE.Group(); eye.add(iris);
  const ir = new THREE.Mesh(new THREE.CircleGeometry(0.62, 32), M(0x7a4b1e, { roughness: 0.3 })); ir.position.z = 0.76; iris.add(ir);
  const pu = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshBasicMaterial({ color: 0x050505 })); pu.position.z = 0.77; iris.add(pu);
  const hl = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(0.15, 0.18, 0.78); iris.add(hl);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(1.55, 32, 16, 0, TAU, 0, 0.9), M(0xe0a882, { roughness: 0.7 })); lid.scale.set(1.25, 0.95, 0.55); eye.add(lid);
  const skin = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), M(0xe8b48e, { roughness: 0.8 })); skin.position.z = -0.6; eye.add(skin);

  // 水（B のみ）と魚
  const water = new THREE.Mesh(new THREE.BoxGeometry(11.96, 1, 7.96), new THREE.MeshStandardMaterial({ color: 0x2f8fe0, transparent: true, opacity: 0.42, roughness: 0.15, depthWrite: false }));
  water.position.set(0, 0, 1); water.scale.y = 0.0001; water.visible = false; room.add(water);
  const fr = rng(9), fishes = [];
  for (let i = 0; i < 5; i++) { const f = makeFish([0xff8a1e, 0xffd23f, 0xe5484d, 0xff8a1e, 0x2fd0c0][i]); f.scale.setScalar(0); scene.add(f); fishes.push({ f, y: 1.2 + i * 0.6, z: -1.5 + fr() * 4.5, amp: 3 + fr() * 1.8, w: 0.7 + fr() * 0.5, ph: fr() * TAU }); }

  // 宇宙（B のみ）
  const space = new THREE.Group(); space.visible = false; scene.add(space);
  space.add(makeStars(1500, 3, 120));
  const earth = makeEarth(V3(1, 0.4, 0.6).normalize()); earth.g.position.set(-9, -13, -32); space.add(earth.g);

  const camP = V3(), camL = V3(), zoomP = V3(2.6, 2.95, 0.9), zoomL = V3(2.6, 2.95, -3);
  const camBase = (t) => {
    const k = sstep(0, DUR, t); camP.set(0, CAM.y, CAM.z - 0.35 * k); camL.set(0, CAM.ly, 0);
    // 正解の場面だけ絵へ寄って、また引く
    const z = sstep(T.zoomIn, T.zoomInEnd, t) * (1 - sstep(T.zoomOut, T.zoomOutEnd, t));
    cam.position.lerpVectors(camP, zoomP, z); cam.lookAt(camL.lerp(zoomL, z));
  };

  function update(t) {
    camBase(t);
    // 正解の赤い丸（A と B 両方）
    ring.scale.setScalar(grow(t, T.circle, 0.25));
    if (!isB) return;
    // 1. 猫が2匹になる
    cat2.g.scale.setScalar(grow(t, CH.cat2));
    // 2. ソファが浮く
    const sofaK = sstep(CH.sofa, CH.sofa + 0.4, t), bob = t > CH.sofa ? 0.12 * Math.sin((t - CH.sofa) * 2.4) * sstep(CH.sofa + 0.3, CH.sofa + 0.8, t) : 0;
    sofa.position.set(-0.6, 1.3 * sofaK + bob, -2.2); sofa.rotation.set(0, 0, 0.05 * Math.sin((t - CH.sofa) * 1.7) * sofaK);
    // 3. 窓の外に巨大な目
    const eyeK = sstep(CH.eye, CH.eye + 0.35, t);
    eye.position.y = -1.5 + 4.2 * eyeK; iris.position.x = 0.35 * Math.sin((t - CH.eye) * 2.2) * eyeK;
    // 4. 植物が天井を突き破って伸びる
    const pk = sstep(CH.plant, CH.plant + 0.5, t), ph = 1.6 + 5.4 * pk;
    trunk.scale.set(1 + 0.6 * pk, ph, 1 + 0.6 * pk); crown.position.y = 0.6 + ph; crown.scale.setScalar(1 + 0.5 * pk);
    hole.scale.setScalar(t >= CH.plant + 0.18 ? 1 : 0);
    for (const b of debris) {
      const tau = t - CH.plant - 0.18;
      if (tau < 0 || tau > 1.4) { b.d.scale.setScalar(0); continue; }
      b.d.scale.setScalar(1);
      b.d.position.set(4.6 + b.vx * tau, Math.max(0.06, 4.5 + b.vy * tau - 4.9 * tau * tau), -1.8 + b.vz * tau);
      b.d.rotation.set(b.spin * tau, b.spin * 0.7 * tau, 0);
    }
    // 5. 水が満ちて魚が泳ぐ
    const wk = sstep(CH.water, CH.water + 0.6, t), inSpace = t >= CH.space;
    water.visible = wk > 0 && !inSpace; water.scale.y = Math.max(0.0001, 4.58 * wk); water.position.y = 2.29 * wk;
    const floatW = sstep(CH.water + 0.3, CH.water + 1.2, t);
    // 6. 宇宙
    room.visible = !inSpace; space.visible = inSpace;
    scene.background.setHex(inSpace ? 0x02030a : 0x1c2230);
    const st = Math.max(0, t - CH.space);
    earth.g.rotation.y = 0.05 * t; earth.u.ct.value = t * 0.05;
    const drift = (o, x0, y0, z0, vx, vy, vz, rx, ry, rz) => { o.position.set(x0 + vx * st, y0 + vy * st, z0 + vz * st); o.rotation.set(rx * st, ry * st, rz * st); };
    // 猫2匹：水で少し浮かび、宇宙でくるくるただよう
    const catLift = 0.5 * floatW;
    cat.g.position.set(1.4 - 0.06 * st, catLift + 0.11 * st + 0.08 * Math.sin(t * 2), 0.5); cat.g.rotation.set(0.22 * st, -0.45 + 0.12 * st, 0.1 * st);
    cat2.g.position.set(2.9 - 0.12 * st, catLift + 0.07 * st + 0.08 * Math.sin(t * 2 + 1), 0.1); cat2.g.rotation.set(-0.2 * st, -0.85 - 0.15 * st, -0.12 * st);
    if (inSpace) {
      sofa.position.set(-0.6 - 0.22 * st, 1.3 - 0.06 * st, -2.2); sofa.rotation.set(0.03 * st, 0.04 * st, 0.05 * st);
      drift(table, -0.4, 0, 0.5, -0.12, 0.1, 0, 0.08, 0, -0.06);
      drift(plant, 4.6, 0, -1.8, 0.05, -0.08, 0, 0, 0, -0.03);
      painting.rotation.z = 0.04 * Math.sin(st * 0.9);
    }
    // 魚（左右に往復。向きは進む方向）。宇宙では絵にかからないよう左側に寄る
    const toLeft = sstep(CH.space, CH.space + 2, t);
    fishes.forEach((o, i) => {
      o.f.scale.setScalar(grow(t, CH.water + 0.3 + i * 0.08));
      const a = o.w * (t - CH.water) + o.ph;
      const x = o.amp * Math.sin(a) * (1 - 0.55 * toLeft) - 2.6 * toLeft, y = o.y + (1.0 + i * 0.4 - o.y) * toLeft;
      o.f.position.set(x, y + 0.15 * Math.sin(a * 2), o.z);
      o.f.rotation.set(0, Math.cos(a) >= 0 ? 0 : Math.PI, 0.25 * Math.sin(st * 1.3 + i));
    });
  }
  return { scene, cam, update };
}

export default function ({ ui }) {
  const stage = createStage();
  const A = buildRoom(stage, false), B = buildRoom(stage, true);
  // 左上の丸札「A」「B」（字幕ではないので自前の DOM）
  const root = document.getElementById('ui');
  for (const [txt, vp] of [['A', VP_A], ['B', VP_B]]) {
    const e = document.createElement('div'); e.textContent = txt;
    Object.assign(e.style, { position: 'absolute', left: '22px', top: vp[1] + 18 + 'px', width: '96px', height: '96px', borderRadius: '50%', background: txt === 'A' ? '#2f7df6' : '#e5484d', border: '7px solid #fff', boxSizing: 'border-box', color: '#fff', font: 'bold 62px "Noto Sans CJK JP"', lineHeight: '84px', textAlign: 'center', boxShadow: '0 4px 0 rgba(0,0,0,.4)' });
    root.appendChild(e);
  }
  // A と B の間の白い線
  const line = document.createElement('div');
  Object.assign(line.style, { position: 'absolute', left: 0, top: VP_A[1] + VP_A[3] + 'px', width: '1080px', height: VP_B[1] - VP_A[1] - VP_A[3] + 'px', background: '#fff' });
  root.appendChild(line);
  const numEl = ui.el.counter.querySelector('.num');
  // 上 290px に収めるため、題名・常時表示・秒読みを上へ詰め、秒読みは札と数を横1列にする。札は A と B の境目に出す
  Object.assign(ui.el.title.style, { top: '34px' });
  Object.assign(ui.el.header.style, { top: '26px' });
  Object.assign(ui.el.counter.style, { top: '96px', display: 'flex', alignItems: 'center', gap: '24px' });
  Object.assign(ui.el.counter.querySelector('.row').style, { marginTop: '0' });
  Object.assign(ui.el.stamp.style, { top: VP_A[1] + VP_A[3] - 70 + 'px' });
  function frame(t) {
    stage.drawSplit([{ sc: A, vp: VP_A }, { sc: B, vp: VP_B }], t, FPS, { samples: t < CH.cat2 - 0.1 ? 1 : 6, bloom: 0.25, bg: 0x101218 });
    ui.title(t, '<b>間違いは1つだけ</b><br>10秒で見つけろ', { from: 0, to: T.titleTo });
    ui.header(t, '間違いは1つだけ', { from: T.header });
    if (t >= T.count0) {
      const n = countAt(t), popAt = n === 10 ? T.count0 : T.count0 + T.tick * (10 - n);
      ui.counter(t, { pill: 'のこり', num: String(n), unit: '秒', color: n <= 3 ? '#ff4d4d' : '#ffe033', popAt });
      numEl.style.fontSize = '120px';
    }
    ui.stamp(t, [[T.stamp, '正解：山の雪', T.stampDur]]);
    ui.fade(t, T.fadeAt, 0.25);
  }
  return { frame };
}
