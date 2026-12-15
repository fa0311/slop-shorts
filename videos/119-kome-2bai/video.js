// 119 ほうびは米1粒、毎日2倍で
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ほうびは米1粒、毎日2倍で', duration: TL.DUR, fps: TL.FPS };
const { FPS, STAGES, T, clamp, lerp, sstep, stageAt } = TL;
const D = new THREE.Object3D();
const fract = x => x - Math.floor(x);

// ============ 絵柄 ============
const riceTex = rep => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, a = r() * TAU;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = r() < 0.5 ? '#ffffff' : '#e9e3d0'; g.strokeStyle = 'rgba(150,140,115,.55)'; g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(0, 0, 9, 5, 0, 0, TAU); g.fill(); g.stroke(); g.restore();
  }
}, rep);
const tatamiTex = rep => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#c9c27a'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,115,60,.35)'; g.lineWidth = 2;
  for (let y = 4; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.fillStyle = '#2c3a2a'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14);
  g.fillStyle = 'rgba(60,50,20,.5)'; g.fillRect(0, 0, 4, h);
}, rep);
const sackTex = () => canvasTex(256, 320, (g, w, h) => {
  g.fillStyle = '#e8d9ad'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,120,60,.35)'; g.lineWidth = 2;
  for (let x = 0; x < w; x += 6) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.fillStyle = '#c0392b'; g.font = 'bold 170px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('米', w / 2, h / 2 + 10);
});
const SACK = sackTex();
const grainTex = () => canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#f7f4ea'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(200,190,160,.6)'; g.lineWidth = 6; for (let k = 0; k < 8; k++) { const x = k * w / 8; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } });
const sackMats = () => { const s = M(0xe8d9ad, { roughness: 0.95 }), f = M(0xffffff, { map: SACK, roughness: 0.95 }); return [s, s, s, s, f, s]; };

// ============ 人物 ============
function seatLegs(f, col) {
  const legs = new THREE.Group(); f.g.add(legs);
  for (const x of [-0.24, 0.24]) { const l = mesh(new THREE.CapsuleGeometry(0.19, 0.55, 6, 12), M(col)); l.rotation.x = Math.PI / 2; l.position.set(x, 0.2, 0.35); legs.add(l); }
  const stand = f.inner.children.filter(o => o.geometry?.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 0.01);
  stand.forEach(o => { o.material = M(col); });
  f.setSeated = on => { legs.visible = on; stand.forEach(o => { o.visible = !on; }); f.inner.position.y = on ? -0.6 : 0; };
  return f;
}

function makeSamurai({ kimono, kata, hakama, lord }) {
  const f = seatLegs(makeFigure({ shirt: kimono, standing: true }), hakama);
  const hairM = M(0x2a2a30, { roughness: 0.5 });
  const hair = mesh(new THREE.SphereGeometry(0.575, 32, 16, Math.PI / 2 + 1.45, TAU - 2.9, Math.PI * 0.26, Math.PI * 0.38), hairM); f.head.add(hair);
  const knot = mesh(new THREE.CapsuleGeometry(0.075, 0.36, 4, 10), hairM); knot.rotation.x = Math.PI / 2; knot.position.set(0, 0.6, -0.02); f.head.add(knot);
  const bun = mesh(new THREE.SphereGeometry(0.11, 12, 10), hairM); bun.position.set(0, 0.55, -0.3); f.head.add(bun);
  const brows = [-0.2, 0.2].map(x => { const b = mesh(new THREE.BoxGeometry(0.2, lord ? 0.07 : 0.045, 0.04), hairM, false); b.position.set(x, 0.22, 0.5); f.head.add(b); return b; });
  f.brows = brows;
  // 肩衣と袴
  const kM = M(kata, { roughness: 0.75 }), hM = M(hakama, { roughness: 0.8 });
  const wing = mesh(new THREE.BoxGeometry(1.65, 0.12, 0.62), kM); wing.position.set(0, 2.08, 0); f.inner.add(wing);
  for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.3, 0.9, 0.08), kM); p.position.set(s * 0.22, 1.62, 0.46); p.rotation.z = s * 0.18; f.inner.add(p); }
  if (lord) {
    const crestT = canvasTex(128, 128, (g, w) => { g.fillStyle = '#f5c542'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.45, 0, TAU); g.fill(); g.fillStyle = '#6a2c91'; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 26, w / 2 + Math.sin(a) * 26, 16, 0, TAU); g.fill(); } });
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.13, 24), new THREE.MeshStandardMaterial({ map: crestT, roughness: 0.6 })); c.position.set(s * 0.55, 2.145, 0.12); c.rotation.x = -Math.PI / 2; f.inner.add(c); }
    const mus = mesh(new THREE.CapsuleGeometry(0.04, 0.26, 4, 8), hairM); mus.rotation.z = Math.PI / 2; mus.position.set(0, -0.08, 0.52); f.head.add(mus);
    f.mouth.position.y = -0.21;
  }
  const hak = mesh(new THREE.CylinderGeometry(0.55, 0.74, 0.95, 24), hM); hak.position.y = 0.72; f.inner.add(hak);
  f.setSeated(true);
  return f;
}

// 殿様の右手の指（数えるのに使う）
function addFingers(f) {
  const hand = f.armR.children[1], skin = M(0xffd9b3, { roughness: 0.7 }), fingers = [];
  [-0.12, -0.04, 0.04, 0.12].forEach((x, i) => { const p = new THREE.Group(); p.position.set(x, -0.1, 0.02); hand.add(p); const c = mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), skin); c.position.y = -0.12; p.add(c); fingers.push(p); });
  const tp = new THREE.Group(); tp.position.set(-0.14, -0.02, 0.06); tp.rotation.z = -0.9; hand.add(tp); const th = mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 8), skin); th.position.y = -0.1; tp.add(th); fingers.unshift(tp);
  f.fingers = fingers;
}

const handOf = arm => arm.children[1].getWorldPosition(V3());

function makeGrain(s = 1) {
  const g = mesh(new THREE.SphereGeometry(1, 20, 14), M(0xfbf8ee, { roughness: 0.4 }));
  g.scale.set(0.045 * s, 0.035 * s, 0.075 * s); return g;
}

function makeSack(s = 1) { const m = mesh(new RoundedBoxGeometry(0.8, 1.0, 0.55, 4, 0.2), sackMats()); m.scale.setScalar(s); return m; }

// 蔵
function makeKura() {
  const g = new THREE.Group();
  const wall = mesh(new THREE.BoxGeometry(6, 6.5, 5), M(0xf4f1ea, { roughness: 0.9 })); wall.position.y = 3.25; g.add(wall);
  const namT = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#4a4f57'; c.fillRect(0, 0, w, h); c.strokeStyle = '#eeeeee'; c.lineWidth = 5; for (let x = -64; x < w + 64; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 64, h); c.moveTo(x + 64, 0); c.lineTo(x, h); c.stroke(); } }, [3, 1]);
  const base = mesh(new THREE.BoxGeometry(6.06, 1.4, 5.06), M(0xffffff, { map: namT, roughness: 0.8 })); base.position.y = 0.7; g.add(base);
  const roof = mesh(new THREE.ConeGeometry(1, 1, 4), M(0x2b2f36, { roughness: 0.7 })); roof.rotation.y = Math.PI / 4; roof.scale.set(5.4, 2.6, 4.6); roof.position.y = 7.8; g.add(roof);
  const eave = mesh(new THREE.BoxGeometry(7, 0.35, 6), M(0x2b2f36)); eave.position.y = 6.6; g.add(eave);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshBasicMaterial({ color: 0x0d0b0a })); hole.position.set(0, 1.6, 2.52); g.add(hole);
  const doors = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 1.2, 0, 2.55); g.add(p); const d = mesh(new THREE.BoxGeometry(1.2, 3.2, 0.25), M(0xe9e4d8)); d.position.set(-s * 0.6, 1.6, 0.13); p.add(d); return { p, s }; });
  // 中の米ぶくろ（戸口に積んである）
  const stock = new THREE.Group(); g.add(stock);
  [[-0.6, 0.5], [0, 0.5], [0.6, 0.5], [-0.3, 1.5], [0.3, 1.5], [0, 2.5]].forEach(([x, y]) => { const s = makeSack(1); s.position.set(x, y, 2.3); s.rotation.y = 0.05 * x; stock.add(s); });
  return { g, doors, stock };
}

// 馬と荷車
function makeCart() {
  const g = new THREE.Group(), wood = M(0x9a6a3a, { roughness: 0.8 }), brown = M(0x7a4a26, { roughness: 0.7 }), dark = M(0x2d1f14);
  const bed = mesh(new THREE.BoxGeometry(3.8, 0.22, 2.1), wood); bed.position.set(0.6, 1.35, 0); g.add(bed);
  for (const z of [-1.15, 1.15]) {
    const w = mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 28), dark); w.position.set(0.6, 0.85, z); g.add(w);
    for (let i = 0; i < 4; i++) { const s = mesh(new THREE.BoxGeometry(1.6, 0.07, 0.07), wood); s.position.set(0.6, 0.85, z); s.rotation.z = i * Math.PI / 4; g.add(s); }
  }
  for (const z of [-0.5, 0.5]) { const s = mesh(new THREE.BoxGeometry(2.6, 0.1, 0.1), wood); s.position.set(-2.4, 1.45, z); g.add(s); }
  const pile = [];
  for (let l = 0; l < 4; l++) for (let ix = 0; ix < 4 - l; ix++) for (let iz = 0; iz < 3 - (l > 1 ? 1 : 0); iz++) pile.push([0.6 + (ix - (3 - l) / 2) * 0.88, 1.75 + l * 0.52, (iz - (2 - (l > 1 ? 1 : 0)) / 2) * 0.62]);
  pile.forEach(([x, y, z], i) => { const s = makeSack(0.95); s.rotation.set(Math.PI / 2, 0, 0.1 * Math.sin(i * 7)); s.scale.set(1.05, 0.95, 0.95); s.position.set(x, y, z); g.add(s); });
  // 馬（-x を向く）
  const horse = new THREE.Group(); horse.position.set(-3.6, 0, 0); g.add(horse);
  const body = mesh(new THREE.CapsuleGeometry(0.55, 1.5, 8, 16), brown); body.rotation.z = Math.PI / 2; body.position.y = 1.85; horse.add(body);
  const legs = [[-0.75, -0.3], [-0.75, 0.3], [0.75, -0.3], [0.75, 0.3]].map(([x, z]) => { const l = mesh(new THREE.CylinderGeometry(0.12, 0.1, 1.5, 10), brown); l.position.set(x, 0.75, z); horse.add(l); return l; });
  const neck = mesh(new THREE.CapsuleGeometry(0.3, 0.9, 6, 12), brown); neck.position.set(-1.2, 2.55, 0); neck.rotation.z = -0.7; horse.add(neck);
  const head = mesh(new RoundedBoxGeometry(0.85, 0.4, 0.38, 3, 0.12), brown); head.position.set(-1.75, 2.95, 0); head.rotation.z = 0.5; horse.add(head);
  const mane = mesh(new THREE.BoxGeometry(0.9, 0.18, 0.12), dark); mane.position.set(-1.05, 2.85, 0); mane.rotation.z = -0.7; horse.add(mane);
  const tail = mesh(new THREE.CapsuleGeometry(0.08, 0.7, 4, 8), dark); tail.position.set(1.4, 1.7, 0); tail.rotation.z = 0.5; horse.add(tail);
  return { g, legs };
}

// 天守
function makeCastle() {
  const g = new THREE.Group();
  const stone = M(0x8d8a83, { roughness: 1 }), white = M(0xf6f4ef, { roughness: 0.9 }), roofM = M(0x33404d, { roughness: 0.7 });
  const base = mesh(new THREE.CylinderGeometry(1, 1.35, 1, 4), stone); base.rotation.y = Math.PI / 4; base.scale.set(20, 12, 20); base.position.y = 6; g.add(base);
  let y = 12;
  [[22, 8], [17, 7], [12, 7], [8, 6]].forEach(([w, h], i) => {
    const b = mesh(new THREE.BoxGeometry(w, h, w * 0.85), white); b.position.y = y + h / 2; g.add(b);
    const r = mesh(new THREE.CylinderGeometry(0.35, 1, 1, 4), roofM); r.rotation.y = Math.PI / 4; r.scale.set(w * 0.95, 3.2, w * 0.85); r.position.y = y + h + 1.2; g.add(r);
    y += h + 2.2; if (i === 3) y += 1.5;
  });
  const top = mesh(new THREE.ConeGeometry(1, 1, 4), roofM); top.rotation.y = Math.PI / 4; top.scale.set(6, 5, 5); top.position.y = y + 1; g.add(top);
  return g;
}

// ============ 場面1: 城（広間・中庭・上空） ============
function buildMain(stage) {
  const scene = new THREE.Scene(); const sky = 0xbfe0ff; scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 300, 1400);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 3000);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [8, 20, 14], range: 40, env: 0.35, size: 4096 });
  const warm = new THREE.PointLight(0xffd9a0, 6, 14); warm.position.set(0, 4.5, 3); scene.add(warm);

  // 地面
  const grass = mesh(new THREE.PlaneGeometry(4000, 4000), M(0x86a85a, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.y = -1.25; scene.add(grass);
  const yard = mesh(new THREE.PlaneGeometry(64, 74), M(0xd8cfb8, { roughness: 1 }), false); yard.rotation.x = -Math.PI / 2; yard.position.set(0, -1.2, -10); scene.add(yard);
  // 城壁（中庭のまわり）
  const wallM = M(0x9a968c, { roughness: 1 }), capM = M(0x33404d);
  for (const [x, z, w, d] of [[0, -47, 64, 2], [0, 27, 64, 2], [-32, -10, 2, 74], [32, -10, 2, 74]]) {
    const wl = mesh(new THREE.BoxGeometry(w, 6, d), wallM); wl.position.set(x, 1.8, z); scene.add(wl);
    const cp = mesh(new THREE.BoxGeometry(w + 0.6, 0.6, d + 0.6), capM); cp.position.set(x, 5.1, z); scene.add(cp);
  }

  // 広間の床（畳）
  const floor = mesh(new THREE.BoxGeometry(14, 1.2, 17), [M(0x6b4a2b), M(0x6b4a2b), M(0xffffff, { map: tatamiTex([7.8, 9.4]), roughness: 0.9 }), M(0x6b4a2b), M(0x6b4a2b), M(0x6b4a2b)]);
  floor.position.set(0, -0.6, 5.8); scene.add(floor);
  // 上段（殿様の席）
  const dais = mesh(new THREE.BoxGeometry(2.8, 0.25, 2.6), [M(0x3a2a1a), M(0x3a2a1a), M(0xffffff, { map: tatamiTex([1.4, 2.6]), roughness: 0.9 }), M(0x3a2a1a), M(0x3a2a1a), M(0x3a2a1a)]);
  dais.position.set(-1.05, 0.125, -0.6); scene.add(dais);
  // ふすま（金地に松）
  const fusT = canvasTex(2048, 720, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#e9c25a'); gr.addColorStop(1, '#c99a2e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,240,180,.35)'; const r = rng(3); for (let i = 0; i < 40; i++) g.fillRect(r() * w, r() * h, 60 + r() * 120, 40 + r() * 70);
    g.strokeStyle = '#5a3b1e'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(380, h); g.bezierCurveTo(420, 520, 300, 380, 520, 240); g.bezierCurveTo(700, 120, 1100, 200, 1350, 150); g.stroke();
    g.lineWidth = 24; g.beginPath(); g.moveTo(800, 175); g.lineTo(950, 330); g.moveTo(1150, 170); g.lineTo(1400, 300); g.stroke();
    g.fillStyle = '#2f6b3a'; for (const [x, y, s] of [[520, 220, 1], [760, 150, 1.2], [1000, 140, 1], [1330, 130, 1.3], [960, 330, 0.9], [1420, 300, 1], [1700, 220, 0.8]]) for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(x + (k - 2) * 60 * s, y + Math.sin(k * 2) * 18, 80 * s, 34 * s, 0, 0, TAU); g.fill(); }
  });
  const panels = [-3.75, -1.25, 1.25, 3.75].map((x, i) => {
    const tex = fusT.clone(); tex.repeat.set(0.25, 1); tex.offset.set(i * 0.25, 0); tex.needsUpdate = true;
    const p = mesh(new THREE.BoxGeometry(2.5, 3.6, 0.08), [M(0x3a2a1a), M(0x3a2a1a), M(0x3a2a1a), M(0x3a2a1a), M(0xffffff, { map: tex, roughness: 0.55, metalness: 0.2 }), M(0xc99a2e)]);
    p.position.set(x, 1.8, -2.65 - (i % 2) * 0.09); scene.add(p);
    const frame = mesh(new THREE.BoxGeometry(2.5, 0.08, 0.1), M(0x1e1610)); frame.position.set(0, 1.78, 0); p.add(frame);
    return { p, x, s: i < 2 ? -1 : 1 };
  });
  for (const x of [-5.15, 5.15]) { const pl = mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), M(0x5a3d22)); pl.position.set(x, 2.1, -2.65); scene.add(pl); }
  const ranmaT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a3d22'; g.fillRect(0, h - 26, w, 26); g.fillRect(0, 0, w, 18); for (let i = 1; i < 4; i++) g.fillRect(i * w / 4 - 8, 0, 16, h); g.strokeStyle = '#7a5a36'; g.lineWidth = 6; for (let i = 0; i < 4; i++) { const x0 = i * w / 4 + 40, x1 = (i + 1) * w / 4 - 40; for (let k = 0; k < 6; k++) { const x = x0 + (x1 - x0) * k / 5; g.beginPath(); g.moveTo(x, 50); g.lineTo(x, h - 50); g.stroke(); } g.strokeRect(x0, 50, x1 - x0, h - 100); } });
  const ranma = mesh(new THREE.BoxGeometry(10.6, 2.6, 0.2), M(0xffffff, { map: ranmaT, roughness: 0.9 })); ranma.position.set(0, 5.1, -2.7); scene.add(ranma);
  const beam = mesh(new THREE.BoxGeometry(10.6, 0.22, 0.26), M(0x5a3d22)); beam.position.set(0, 3.71, -2.65); scene.add(beam);
  // 上空から見たときの広間の屋根
  const hall = new THREE.Group(); scene.add(hall);
  const hb = mesh(new THREE.BoxGeometry(14, 4.5, 17), M(0xf4f1ea)); hb.position.set(0, 2.25, 5.8); hall.add(hb);
  const hr = mesh(new THREE.ConeGeometry(1, 1, 4), M(0x33404d)); hr.rotation.y = Math.PI / 4; hr.scale.set(12, 5, 14); hr.position.set(0, 7, 5.8); hall.add(hr);

  // 蔵3つ
  const kuras = [-9, 0, 9].map(x => { const k = makeKura(); k.g.position.set(x, -1.2, -30); scene.add(k.g); return k; });
  // 馬の荷車
  const cart = makeCart(); cart.g.position.set(2.4, -1.2, -12.5); scene.add(cart.g);
  // 運ぶ家来の列
  const carriers = Array.from({ length: 6 }, () => {
    const f = makeFigure({ shirt: 0x5c7a96, standing: true });
    const s = makeSack(0.8); s.rotation.set(Math.PI / 2, 0, 0.3); s.position.set(0.45, 2.45, 0); f.inner.add(s);
    f.armL.rotation.x = 0; f.armR.rotation.set(-2.6, 0, 0.2); scene.add(f.g); return f;
  });
  // 米の山（40日目から）
  const prof = []; for (let i = 0; i <= 24; i++) { const r = i / 24; prof.push(new THREE.Vector2(r, Math.pow(1 - r * r, 0.85))); }
  prof.reverse();
  const pile = mesh(new THREE.LatheGeometry(prof, 64), M(0xffffff, { map: riceTex([30, 8]), roughness: 0.85 })); scene.add(pile);
  // 天守と城下の家
  const castle = makeCastle(); castle.position.set(-60, -1.2, -95); scene.add(castle);
  const hr2 = rng(17), houses = [];
  while (houses.length < 520) {
    const x = (hr2() - 0.5) * 900, z = -100 + (hr2() - 0.5) * 900;
    if (Math.abs(x) < 40 && z > -55 && z < 35) continue;
    if (Math.hypot(x + 60, z + 95) < 30 || Math.hypot(x - 5, z + 115) < 70) continue;
    houses.push([x, z, 5 + hr2() * 4, 0.3 + hr2() * 0.5, hr2() * 0.5]);
  }
  const hBody = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xd8c9a8), houses.length);
  const hRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1, 4), M(0x4a4038), houses.length);
  houses.forEach(([x, z, s, , ry], i) => {
    D.position.set(x, -1.2 + s * 0.3, z); D.rotation.set(0, ry, 0); D.scale.set(s, s * 0.6, s * 0.8); D.updateMatrix(); hBody.setMatrixAt(i, D.matrix);
    D.position.set(x, -1.2 + s * 0.6 + s * 0.25, z); D.rotation.set(0, ry + Math.PI / 4, 0); D.scale.set(s * 1.0, s * 0.5, s * 0.9); D.updateMatrix(); hRoof.setMatrixAt(i, D.matrix);
  });
  for (const m of [hBody, hRoof]) { m.frustumCulled = false; scene.add(m); }

  // 2人
  const lord = makeSamurai({ kimono: 0x7d3fa8, kata: 0x5b2a80, hakama: 0x3b2a55, lord: true }); addFingers(lord); scene.add(lord.g);
  const kerai = makeSamurai({ kimono: 0x5f86ad, kata: 0x34506e, hakama: 0x2a3446 }); scene.add(kerai.g);
  // 汗
  const sweatM = new THREE.MeshStandardMaterial({ color: 0x9fdcff, roughness: 0.1, emissive: 0x2a6a9a });
  const sweat = [[-0.34, 0], [0.36, 0.35], [0.05, 0.7]].map(([x, ph]) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), sweatM); s.scale.set(1, 1.5, 1); lord.head.add(s); return { s, x, ph }; });
  // そろばん
  const soro = new THREE.Group(); scene.add(soro);
  const sw = M(0x3a2414);
  for (const [w, h, x, y] of [[1.1, 0.07, 0, 0.22], [1.1, 0.07, 0, -0.22], [0.07, 0.5, -0.55, 0], [0.07, 0.5, 0.55, 0], [1.1, 0.04, 0, 0.1]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.08), sw); b.position.set(x, y, 0); soro.add(b); }
  const bead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 10, 6), M(0x8a3b1e, { roughness: 0.5 }), 45);
  for (let r = 0; r < 9; r++) for (let k = 0; k < 5; k++) { D.position.set(-0.44 + r * 0.11, k === 0 ? 0.16 : -0.17 + k * 0.06, 0); D.rotation.set(0, 0, 0); D.scale.set(1, 0.6, 1); D.updateMatrix(); bead.setMatrixAt(r * 5 + k, D.matrix); }
  soro.add(bead);

  // 品物
  const grain1 = makeGrain(2.2); scene.add(grain1);
  const sanpo = new THREE.Group(); sanpo.position.set(0.15, 0, 1.0); scene.add(sanpo);
  const hin = M(0xe8cfa0, { roughness: 0.7 });
  const sb = mesh(new THREE.BoxGeometry(0.5, 0.36, 0.5), hin); sb.position.y = 0.18; sanpo.add(sb);
  const st = mesh(new THREE.BoxGeometry(0.8, 0.05, 0.8), hin); st.position.y = 0.385; sanpo.add(st);
  for (const [x, z, w, d] of [[0, 0.38, 0.8, 0.04], [0, -0.38, 0.8, 0.04], [0.38, 0, 0.04, 0.8], [-0.38, 0, 0.04, 0.8]]) { const e = mesh(new THREE.BoxGeometry(w, 0.1, d), hin); e.position.set(x, 0.44, z); sanpo.add(e); }
  const gr = rng(9);
  const grains16 = Array.from({ length: 16 }, (_, i) => { const g = makeGrain(1.4); sanpo.add(g); return { g, x: (gr() - 0.5) * 0.45, z: (gr() - 0.5) * 0.45, ry: gr() * TAU, ts: T.pour + i * 0.025 }; });
  const bowl = new THREE.Group(); scene.add(bowl);
  const bw = mesh(new THREE.CylinderGeometry(0.3, 0.17, 0.26, 32), M(0x2a3d6b, { roughness: 0.35 })); bw.position.y = 0.13; bowl.add(bw);
  const heap = mesh(new THREE.SphereGeometry(0.3, 24, 12, 0, TAU, 0, Math.PI / 2), M(0xffffff, { map: riceTex([2, 1]), roughness: 0.6 })); heap.position.y = 0.26; heap.scale.y = 0.75; bowl.add(heap);
  const sack = makeSack(1); scene.add(sack);

  // カメラ（段ごとに引く）
  const CAM_INTRO = [[0, 2.35, 7.1], [0, 1.8, 0]];
  const CAMS = [
    [[0.1, 1.7, 6.0], [0.05, 1.8, 0.3]],
    [[0.15, 2.3, 7.2], [0.1, 1.75, 0.3]],
    [[0.1, 2.6, 8.4], [0.1, 1.95, 0]],
    [[0.1, 2.9, 9.6], [0.1, 1.9, 0]],
    [[0, 2.7, 10.5], [0, 2.0, -8]],
    [[0, 3.4, 13], [0, 2.8, -20]],
    [[70, 230, 175], [-5, 0, -72]],
  ];
  const cp = V3(), cl = V3(), cp0 = V3(), cl0 = V3(), tmp = V3();
  const LORD_AT = V3(-0.85, 0.25, -0.3), KERAI_AT = V3(0.85, 0, 0.35);
  const LORD_RY = Math.PI / 2 - 0.75, KERAI_RY = -Math.PI / 2 + 0.75;
  const talk = (list, t) => list.some(b => t >= b[0] && t < b[1]) ? 1 + 0.9 * Math.abs(Math.sin(t * 17)) : 1;

  function poseDefault(f) {
    f.armR.rotation.set(-0.25, 0, 0.12); f.armL.rotation.set(-0.25, 0, -0.12);
    f.inner.rotation.set(0, 0, 0); f.head.rotation.set(0, 0, 0);
    f.eyes.forEach(e => e.scale.set(1, 1, 1)); f.mouth.scale.set(1.4, 0.7, 0.4); f.mouth.rotation.z = 0; f.mouth.position.x = 0;
    f.brows.forEach((b, i) => { b.rotation.z = 0; b.position.y = 0.22; });
    if (f.fingers) f.fingers.forEach(p => { p.scale.y = 1; });
  }

  function update(t) {
    const ending = t >= T.end, n = stageAt(t);
    poseDefault(lord); poseDefault(kerai);
    lord.g.position.y = 0; kerai.g.position.y = 0;
    // ===== 落ち（立場が入れかわる） =====
    if (ending) {
      kerai.setSeated(true); kerai.g.position.copy(LORD_AT); kerai.g.rotation.set(0, LORD_RY, 0);
      lord.setSeated(true); lord.g.position.copy(KERAI_AT); lord.g.rotation.set(0, KERAI_RY, 0);
      const sm = sstep(T.smirk, T.smirk + 0.3, t);
      lord.eyes.forEach(e => e.scale.set(1, lerp(1, 0.4, sm), 1));
      lord.mouth.scale.set(lerp(1.4, 2.2, sm), lerp(0.7, 0.55, sm) * talk(TL.BUB_LORD, t), 0.4); lord.mouth.rotation.z = 0.35 * sm; lord.mouth.position.x = 0.1 * sm;
      lord.brows[0].rotation.z = -0.25 * sm; lord.brows[1].rotation.z = 0.25 * sm;
      lord.head.rotation.set(0.12 * sm, 0, -0.1 * sm);
      lord.armR.rotation.set(-0.55, 0, 0.1); lord.armL.rotation.set(-0.55, 0, -0.1);
      kerai.mouth.scale.set(1.6, 0.8 * talk(TL.BUB_KERAI, t), 0.4); kerai.eyes.forEach(e => e.scale.set(1, 0.85, 1));
      const ku = sstep(T.knifeUp, T.knifeUp + 0.4, t);
      kerai.armR.rotation.set(-0.25 - 1.0 * ku, 0, 0.12); kerai.head.rotation.x = 0.05;
      knife.visible = ku > 0; kerai.g.updateMatrixWorld(true);
      knife.position.copy(handOf(kerai.armR)); knife.rotation.set(0, 0.6, -0.6 - 0.6 * ku); knife.scale.setScalar(0.45);
      panels.forEach(o => o.p.position.x = o.x);
      for (const k of kuras) { k.doors.forEach(d => { d.p.rotation.y = 0; }); k.stock.visible = true; }
      carriers.forEach(f => { f.g.visible = false; });
      pile.visible = false; grain1.visible = false; sack.visible = false; bowl.visible = false; soro.visible = false; hall.visible = false;
      sweat.forEach(s => { s.s.visible = false; }); grains16.forEach(g => { g.g.visible = false; });
      const push = sstep(T.end, T.cut1Cut, t);
      cam.position.set(0, 2.35 - 0.1 * push, 7.1 - 0.6 * push); cam.lookAt(0, 1.8, 0);
      return;
    }
    knife.visible = false;
    // ===== 家来 =====
    kerai.setSeated(true); kerai.g.position.copy(KERAI_AT); kerai.g.rotation.set(0, KERAI_RY, 0);
    kerai.mouth.scale.set(1.6, 0.8 * talk(TL.BUB_KERAI, t), 0.4); kerai.eyes.forEach(e => e.scale.set(1, 0.9, 1));
    const recv = sstep(T.give1 - 0.4, T.give1, t) * (1 - sstep(T.pour - 0.3, T.pour, t));
    kerai.armR.rotation.set(-0.25 - 0.95 * recv, 0, 0.12 - 0.35 * recv); kerai.armL.rotation.set(-0.25 - 0.95 * recv, 0, -0.12 + 0.35 * recv);
    kerai.head.rotation.x = 0.12 * recv;

    // ===== 殿様 =====
    const standing = t >= T.stand && t < T.kneel;
    const rise = sstep(T.stand, T.stand + 0.25, t);
    lord.setSeated(!standing); lord.g.position.copy(LORD_AT); lord.g.rotation.set(0, LORD_RY, 0);
    if (standing) lord.g.position.y = 0.25 - 0.6 * (1 - rise);
    const laugh = Math.max(sstep(5.6, 5.9, t) * (1 - sstep(7.7, 7.95, t)), sstep(9.0, 9.2, t) * (1 - sstep(10.05, 10.2, t)));
    const grin = sstep(7.8, 8.0, t) * (1 - sstep(9.0, 9.1, t)) + sstep(10.1, 10.3, t) * (1 - sstep(11.9, 12.05, t));
    const bounce = laugh * 0.05 * Math.abs(Math.sin(t * TAU * 3));
    lord.inner.rotation.x = -0.12 * laugh;
    lord.inner.position.y += bounce;
    lord.head.rotation.x = -0.3 * laugh;
    let ey = lerp(1, 0.22, laugh); ey = lerp(ey, 0.35, grin);
    lord.eyes.forEach(e => e.scale.set(1, ey, 1));
    lord.mouth.scale.set(lerp(1.4, 2.4, Math.max(laugh, grin)), lerp(0.7, 2.2, laugh) * (grin > 0.5 ? 0.45 : 1) * talk(TL.BUB_LORD, t), 0.4);
    // 1日目：指で1粒つまんで渡す
    const give = sstep(T.give1 - 0.35, T.give1, t) * (1 - sstep(T.land1 + 0.1, T.land1 + 0.45, t));
    lord.armR.rotation.set(-0.25 - 1.05 * give, 0, 0.12 - 0.3 * give);
    // 5日目：三方に手をかざす
    const pourA = sstep(T.pour - 0.3, T.pour - 0.05, t) * (1 - sstep(T.pour + 0.45, T.pour + 0.7, t));
    if (pourA > 0) lord.armR.rotation.set(-0.25 - 1.05 * pourA, 0, 0.12 - 0.45 * pourA);
    // 20日目：笑いが消える。指を折って数える
    const cnt = n >= 3 && t < T.stand ? sstep(STAGES[3].t, STAGES[3].t + 0.25, t) : 0;
    if (cnt > 0) {
      lord.eyes.forEach(e => e.scale.set(1.25, 1.25, 1)); lord.mouth.scale.set(0.9, 0.35, 0.4);
      lord.armR.rotation.set(-0.25 - 2.05 * cnt, 0, 0.35 * cnt); lord.head.rotation.x = 0.1 * cnt;
      lord.fingers.forEach((p, i) => { p.scale.y = t > T.count + i * 0.13 ? 0.3 : 1; });
      lord.brows.forEach((b, i) => { b.rotation.z = (i ? 0.25 : -0.25) * -cnt; });
    }
    // 28日目：立ち上がって驚く
    if (standing && t < STAGES[5].t) {
      lord.eyes.forEach(e => e.scale.setScalar(1.6)); lord.mouth.scale.set(1.2, 2.3, 0.4);
      lord.armR.rotation.set(-0.9, 0, 0.5); lord.armL.rotation.set(-0.9, 0, -0.5); lord.inner.rotation.x = -0.1;
      lord.brows.forEach(b => { b.position.y = 0.3; });
    }
    // 40日目〜：汗、そろばんを持つ手がふるえる
    const shiver = t >= STAGES[5].t && t < T.kneel;
    soro.visible = shiver;
    sweat.forEach(s => { s.s.visible = shiver; const u = fract((t - STAGES[5].t) * 1.3 + s.ph); s.s.position.set(s.x, 0.3 - 0.45 * u, 0.42 + 0.06 * Math.cos(s.x * 3)); });
    if (shiver) {
      const tr = Math.sin(TAU * 11 * t);
      lord.eyes.forEach(e => e.scale.setScalar(1.35)); lord.mouth.scale.set(1.8, 0.35 + 0.1 * tr, 0.4);
      lord.brows.forEach((b, i) => { b.rotation.z = i ? -0.35 : 0.35; b.position.y = 0.27; });
      lord.armR.rotation.set(-1.25 + 0.04 * tr, 0, 0.35); lord.armL.rotation.set(-1.25 - 0.04 * tr, 0, -0.35);
      lord.inner.rotation.z = 0.015 * tr;
      lord.g.updateMatrixWorld(true);
      soro.position.copy(handOf(lord.armR)).add(handOf(lord.armL)).multiplyScalar(0.5); soro.position.y += 0.12 + 0.03 * tr;
      soro.rotation.set(-0.5, lord.g.rotation.y - Math.PI / 2, 0.04 * tr);
    }
    // ひざをつく
    if (t >= T.kneel) {
      const k = sstep(T.kneel, T.kneel + 0.3, t);
      lord.g.position.y = 0.25; lord.g.rotation.y = 0.3;
      lord.inner.rotation.x = 0.5 * k; lord.head.rotation.x = -0.45 * k;
      lord.armR.rotation.set(-0.75 * k, 0, 0.25); lord.armL.rotation.set(-0.75 * k, 0, -0.25);
      lord.eyes.forEach(e => e.scale.set(1.1, 0.18, 1)); lord.mouth.scale.set(1.5, 0.45 * talk(TL.BUB_LORD, t), 0.4);
      lord.brows.forEach((b, i) => { b.rotation.z = i ? -0.4 : 0.4; });
    }

    // ===== 品物 =====
    scene.updateMatrixWorld(true);
    grain1.visible = t >= T.give1 - 0.35 && t < T.pour;
    if (grain1.visible) {
      const k = sstep(T.give1, T.land1, t), from = handOf(lord.armR), to = handOf(kerai.armR).add(handOf(kerai.armL)).multiplyScalar(0.5);
      grain1.position.lerpVectors(from, to, k); grain1.position.y += 0.1 + 0.2 * Math.sin(Math.PI * k) + (k >= 1 ? 0.06 : 0);
      grain1.rotation.set(0, 0.6, 0);
    }
    grains16.forEach(o => {
      o.g.visible = t >= o.ts && t < STAGES[2].t + 0.1; const tau = t - o.ts;
      o.g.position.set(o.x, Math.max(0.45, 1.6 - 7 * tau * tau), o.z); o.g.rotation.set(Math.PI / 2 * 0, o.ry, 0);
    });
    sanpo.visible = t >= T.pour - 0.5;
    sanpo.scale.setScalar(sstep(T.pour - 0.5, T.pour - 0.3, t) || 0.001);
    bowl.visible = t >= T.bowl;
    { const tau = t - T.bowl; bowl.position.set(0.15, Math.max(0.41, 0.41 + 2.5 - 30 * tau * tau), 1.0); }
    sack.visible = t >= T.sack;
    { const tau = t - T.sack; sack.position.set(0.3, Math.max(0.5, 0.5 + 4 - 40 * tau * tau), 1.75); sack.rotation.set(0, -0.2, 0.05); }

    // ===== 中庭 =====
    const op = sstep(T.open, T.open + 0.4, t);
    panels.forEach(o => { o.p.position.x = o.x + o.s * 5.2 * op; });
    for (const k of kuras) { k.doors.forEach(d => { d.p.rotation.y = d.s * 1.9 * op; }); k.stock.visible = t < T.empty; }
    carriers.forEach((f, j) => {
      f.g.visible = t >= T.open && t < T.empty;
      const u = fract((t - T.open) * 0.55 + j / 6);
      const a = V3(-0.2, -1.2, -27.0), b = V3(1.6, -1.2, -13.8);
      f.g.position.lerpVectors(a, b, u); f.g.position.y += 0.06 * Math.abs(Math.sin(t * 12 + j));
      f.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    });
    cart.legs.forEach((l, i) => { l.rotation.z = t >= T.open ? 0.15 * Math.sin(t * 8 + i * 1.6) : 0; });
    // 米の山
    const p1 = sstep(T.empty, T.empty + 0.35, t), p2 = sstep(T.fly, T.flyEnd, t);
    pile.visible = p1 > 0;
    const R = lerp(7, 62, p2) * p1, Hh = lerp(6.5, 92, p2) * p1;
    pile.scale.set(Math.max(R, 0.01), Math.max(Hh, 0.01), Math.max(R, 0.01));
    pile.position.set(lerp(2.0, 5, p2), -1.2, lerp(-19, -115, p2));
    cart.g.visible = t >= T.open - 0.1;
    hall.visible = t >= T.fly + 0.1 && t < T.kneelCut;
    beam.visible = !(t >= T.kneelCut && t < T.end); ranma.visible = t < T.open || t >= T.end;

    // ===== カメラ =====
    if (t >= T.kneelCut) {
      const k = sstep(T.kneelCut, T.quiet + 0.4, t);
      cam.position.set(-0.95, 1.7 + 0.1 * k, 8.4 - 0.4 * k); cam.lookAt(-0.95, 2.3, -6);
      return;
    }
    if (n < 0) { cp.fromArray(CAM_INTRO[0]); cl.fromArray(CAM_INTRO[1]); cam.position.copy(cl).addScaledVector(tmp.copy(cp).sub(cl), 1 - 0.015 * t); cam.lookAt(cl); return; }
    const S = STAGES[n].t, dur = n === 6 ? T.flyEnd - S : 0.45, ck = sstep(S - 0.05, S + dur, t);
    if (n === 0) { cp0.fromArray(CAM_INTRO[0]); cl0.fromArray(CAM_INTRO[1]); } else { cp0.fromArray(CAMS[n - 1][0]); cl0.fromArray(CAMS[n - 1][1]); }
    cp.fromArray(CAMS[n][0]); cl.fromArray(CAMS[n][1]);
    cp.lerpVectors(cp0, cp, ck); cl.lerpVectors(cl0, cl, ck);
    const drift = 1 + 0.04 * Math.max(0, t - S - dur);
    cam.position.copy(cl).addScaledVector(tmp.copy(cp).sub(cl), drift); cam.lookAt(cl);
  }
  // 新しい殿様の小刀
  const knife = makeKnife(); scene.add(knife);
  // 吹き出しが画面の端で切れないよう、頭の上から少し中央へ寄せる
  const toCenter = v => { v.x -= Math.sign(v.x - cam.position.x) * 0.45; return v; };
  const anchors = {
    lord: () => toCenter(lord.head.getWorldPosition(V3()).add(V3(0, 0.95, 0))),
    kerai: () => toCenter(kerai.head.getWorldPosition(V3()).add(V3(0, 0.95, 0))),
  };
  const samples = t => (t >= T.fly - 0.05 && t < T.flyEnd + 0.05 ? 16 : t >= T.open && t < T.kneelCut ? 6 : 4);
  return { scene, cam, update, samples, bloom: () => 0.15, anchors };
}

function makeKnife() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(3.0, 0); sh.quadraticCurveTo(3.4, 0.05, 3.6, 0.5); sh.lineTo(0, 0.55); sh.closePath();
  const blade = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 1 }), M(0xd9dee5, { metalness: 0.9, roughness: 0.22 }));
  blade.position.z = -0.025; g.add(blade);
  const guard = mesh(new THREE.BoxGeometry(0.14, 0.75, 0.22), M(0xb08a3a, { metalness: 0.7, roughness: 0.35 })); guard.position.set(-0.07, 0.28, 0); g.add(guard);
  const handle = mesh(new RoundedBoxGeometry(1.9, 0.48, 0.24, 3, 0.1), M(0x2a1c14, { roughness: 0.7 })); handle.position.set(-1.1, 0.28, 0); g.add(handle);
  return g;
}

// ============ 場面2: 寄り（小刀で1粒を半分に） ============
function buildCut(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1e14);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [3, 9, 6], range: 6, env: 0.4 });
  const boardT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e2c793'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(150,110,60,.35)'; g.lineWidth = 3; for (let i = 0; i < 26; i++) { g.beginPath(); g.moveTo(0, i * 20 + 6); g.bezierCurveTo(w * 0.3, i * 20 + 14, w * 0.6, i * 20 - 4, w, i * 20 + 8); g.stroke(); } });
  const board = mesh(new THREE.BoxGeometry(8, 0.3, 12), M(0xffffff, { map: boardT, roughness: 0.75 })); board.position.y = -0.15; scene.add(board);
  // 米1粒（z=0 で半分に分かれる）
  const S = 1.3, gM = M(0xfbf8ef, { roughness: 0.3 }), faceM = M(0xfffdf6, { roughness: 0.6 });
  const halves = [0, 1].map(i => {
    const h = new THREE.Group(); scene.add(h);
    const sp = mesh(new THREE.SphereGeometry(1, 48, 24, i ? Math.PI : 0, Math.PI), gM); h.add(sp);
    const cap = mesh(new THREE.CircleGeometry(1, 48), faceM); cap.rotation.y = i ? 0 : Math.PI; h.add(cap);
    h.scale.set(0.55 * S, 0.45 * S, 1.0 * S); return h;
  });
  // 刻み目（米粒らしく見せる筋）
  const knife = makeKnife(); scene.add(knife);
  function update(t) {
    const sep = sstep(T.cut1, T.cut1 + 0.15, t);
    halves.forEach((h, i) => { h.position.set(0, 0.45 * S - 0.02, i ? -0.05 * sep : 0.45 * sep); h.rotation.set(i ? 0 : 0.0, 0, i ? 0 : -0.12 * sep); });
    // 1日目の刃
    let y = 4.5, z = 0;
    if (t < T.day2) {
      const down = sstep(T.cut1Cut + 0.1, T.cut1, t);
      y = lerp(4.5, 0.0, down); z = 0.2 * sstep(T.cut1, T.cut1 + 0.15, t);
    } else {
      // 2日目：手前の半分の、そのまた半分に刃を入れる
      const up = sstep(T.day2, T.day2 + 0.1, t), down = sstep(T.day2 + 0.1, T.cut2, t); y = lerp(lerp(0, 2.5, up), 0.15, down); z = lerp(0.2, 0.45 + 0.5 * S, up);
    }
    knife.position.set(-0.9, y, z); knife.rotation.set(0, 0, 0);
    cam.position.set(0.3, 4.8, 6.0); cam.lookAt(0, 0.3, -0.35);
  }
  const samples = t => ((t > T.cut1Cut + 0.05 && t < T.hold1 + 0.05) || t > T.day2 ? 8 : 1);
  return { scene, cam, update, samples, bloom: () => 0.12 };
}

// ============ 場面3: 手のひらのかけら ============
function buildPalm(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1e14);
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.55, sun: 1.2, pos: [2, 9, 5], range: 6, env: 0.3 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: tatamiTex([3, 6]), roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; floor.position.y = -1.6; scene.add(floor);
  const skin = M(0xe8b88e, { roughness: 0.75 });
  const hand = new THREE.Group(); scene.add(hand);
  const palm = mesh(new THREE.SphereGeometry(1, 40, 24), skin); palm.scale.set(1.55, 0.38, 1.75); hand.add(palm);
  [[-1.05, -0.35], [-0.38, -0.08], [0.32, -0.08], [0.98, -0.28]].forEach(([x, dz], i) => {
    const len = [1.1, 1.45, 1.35, 1.0][i];
    const f = mesh(new THREE.CapsuleGeometry(0.27, len, 8, 16), skin); f.rotation.x = Math.PI / 2 - 0.12; f.position.set(x, 0.12, -1.5 - len / 2 + dz); hand.add(f);
  });
  const th = mesh(new THREE.CapsuleGeometry(0.3, 1.1, 8, 16), skin); th.rotation.set(Math.PI / 2, 0, 0.9); th.position.set(-1.75, 0.08, 0.45); hand.add(th);
  const wrist = mesh(new THREE.CylinderGeometry(1.0, 1.1, 2.2, 32), skin); wrist.rotation.x = Math.PI / 2; wrist.position.set(0, -0.1, 2.3); wrist.scale.set(1.15, 0.55, 1); hand.add(wrist);
  const sleeve = mesh(new THREE.CylinderGeometry(1.5, 1.7, 3, 32), M(0x7d3fa8, { roughness: 0.8 })); sleeve.rotation.x = Math.PI / 2; sleeve.position.set(0, -0.1, 4.2); hand.add(sleeve);
  // 手のひらのしわ
  const lineM = new THREE.MeshBasicMaterial({ color: 0xd3a27a });
  for (const [x, z, w, r] of [[-0.1, -0.6, 2.2, 0.15], [0.2, 0.2, 1.8, -0.25], [-0.55, 0.5, 1.4, 1.0]]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.035), lineM); l.rotation.set(-Math.PI / 2, 0, r); l.position.set(x, 0.385, z); hand.add(l); }
  // 見えないほど小さいかけら
  const bit = mesh(new THREE.SphereGeometry(1, 12, 8), M(0xffffff, { roughness: 0.4, emissive: 0x333333 })); bit.scale.set(0.04, 0.03, 0.06); bit.position.set(0.12, 0.39, -0.1); hand.add(bit);
  function update(t) {
    const k = sstep(T.palm, T.palm + 0.25, t);
    hand.position.set(0, -0.25 * (1 - k), 0);
    cam.position.set(0, 6.6, 2.6); cam.lookAt(0, 0.2, -0.45);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.1 };
}

const HEADER = 'ほうびは米1粒、毎日2倍で';
const STAMPS = STAGES.map((s, i) => (s.stamp ? [TL.STAMP_AT(i), s.stamp, i === TL.LONG ? 1.75 : Math.min(1.15, (STAGES[i + 1]?.t ?? 99) - s.t)] : null)).filter(Boolean);

export default function ({ ui }) {
  const stage = createStage();
  const main = buildMain(stage), cut = buildCut(stage), palm = buildPalm(stage);
  function frame(t) {
    const sc = t < T.cut1Cut ? main : t < T.palm ? cut : palm;
    stage.draw(sc, t, FPS);
    ui.title(t, 'ほうびは米1粒、<br><b>毎日2倍</b>で', { to: T.titleTo });
    ui.header(t, HEADER);
    const n = stageAt(t);
    if (n >= 0 && t < T.end - 0.4) {
      const st = STAGES[n];
      ui.counter(t, { pill: st.day + '日目', num: st.num, unit: '粒', color: n >= 6 ? '#fff' : n >= 3 ? '#ff5a3c' : '#ffe033', popAt: st.t });
    }
    if (t >= T.cut1Cut) {
      if (t < T.cut1) ui.counter(t, { pill: '1日目', num: '1', unit: '粒', color: '#ffe033', popAt: T.cut1Cut });
      else if (t < T.day2) ui.counter(t, { pill: '1日目', num: '1/2', unit: '粒', color: '#ffe033', popAt: T.cut1 });
      else ui.counter(t, { pill: '2日目', num: '1/4', unit: '粒', color: '#ffe033', popAt: T.day2 });
    }
    const longOn = t >= TL.STAMP_AT(TL.LONG) && t < TL.STAMP_AT(TL.LONG) + 1.75;
    ui.el.stamp.style.fontSize = longOn ? '66px' : '';
    ui.stamp(t, STAMPS);
    const longBub = t >= 10.3 && t < 11.9;
    ui.el.bubbles[0].style.fontSize = longBub ? '54px' : '';
    if (sc === main) {
      ui.bubble(t, TL.BUB_LORD, main.anchors.lord(), main.cam, 0);
      ui.bubble(t, TL.BUB_KERAI, main.anchors.kerai(), main.cam, 1);
    }
    ui.fade(t, T.end, 0.4); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
