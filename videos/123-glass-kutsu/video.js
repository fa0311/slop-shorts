// 103 ガラスの靴が全員にぴったりだった
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { FPS, DUR, TRY, T, COUNT, STAMPS } from './timeline.js';

export const meta = { title: 'ガラスの靴が全員にぴったりだった', duration: DUR, fps: FPS };

const SKIN = 0xf6d2b0;
const S = V3(0, 0, 0.9);       // クッションの中心（地面）
const CUSH = 0.08;             // クッションの厚み
const A = 0.3;                 // 靴のかかとの上がり（ラジアン）
const OFF = V3(-60, 0, 60);    // 出番でない人を置く場所
const F0 = V3(-1.5, 0, 0.6), F1 = V3(-2.4, 0, 0.6); // 行列の先頭と2番目
const EXIT = V3(-4.8, 0, 5.2);  // はき終わった人が帰る先（画面の左手前）
const ROAD_X = -5.5;
const win = (t, a, b, e = 0.2) => sstep(a - e, a, t) * (1 - sstep(b, b + e, t));
const lerpV = (a, b, k) => V3(lerp(a.x, b.x, k), lerp(a.y, b.y, k), lerp(a.z, b.z, k));
const yawOf = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const lerpAng = (a, b, k) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return a + d * k; };

// ============ ガラスの靴 ============
// 足形（XY 平面。y が −0.25 でつま先、+0.25 でかかと）
function footShape(grow = 0) {
  const pts = [];
  const hw = y => {
    let w = y < 0 ? 0.1 : 0.1 - 0.022 * (y / 0.25);
    if (y < -0.12) w *= Math.sqrt(Math.max(0, 1 - ((y + 0.12) / 0.13) ** 2));
    if (y > 0.2) w *= Math.sqrt(Math.max(0, 1 - ((y - 0.2) / 0.05) ** 2));
    return Math.max(w, 0.006);
  };
  const N = 40;
  for (let i = 0; i <= N; i++) { const y = -0.25 + 0.5 * i / N; pts.push([hw(y) + grow, y * (1 + grow * 4)]); }
  for (let i = N - 1; i >= 1; i--) { const y = -0.25 + 0.5 * i / N; pts.push([-hw(y) - grow, y * (1 + grow * 4)]); }
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}
const insoleTex = canvasTex(256, 640, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#cdeaf5'); gr.addColorStop(1, '#a9d8ec'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  // かかと側（上）に小さな札
  g.fillStyle = '#ffffff'; g.strokeStyle = '#1d3a8a'; g.lineWidth = 6;
  g.beginPath(); g.roundRect(46, 74, 164, 136, 12); g.fill(); g.stroke();
  g.fillStyle = '#1d3a8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 58px "Noto Sans CJK JP"';
  g.fillText('FREE', w / 2, 112); g.fillText('SIZE', w / 2, 172);
});
const glassM = new THREE.MeshStandardMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.42, roughness: 0.04, metalness: 0.3, emissive: 0x5fd0ff, emissiveIntensity: 0.55, depthWrite: false, side: THREE.DoubleSide });
function makeShoe() {
  const root = new THREE.Group(), tilt = new THREE.Group(); root.add(tilt);
  tilt.rotation.x = A; tilt.position.y = 0.25 * Math.sin(A) + 0.012;
  const flat = geo => { geo.rotateX(-Math.PI / 2); return geo; };
  const sole = new THREE.Mesh(flat(new THREE.ExtrudeGeometry(footShape(0.012), { depth: 0.025, bevelEnabled: false })), glassM); tilt.add(sole);
  const ins = flat(new THREE.ShapeGeometry(footShape(), 1));
  const pos = ins.attributes.position, uv = ins.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.11) / 0.22, (-pos.getZ(i) + 0.27) / 0.54);
  const insole = new THREE.Mesh(ins, new THREE.MeshStandardMaterial({ map: insoleTex, roughness: 0.85 }));
  insole.position.y = 0.027; tilt.add(insole);
  // 側面（外形から足形をくり抜いた壁）
  const ring = footShape(0.014); ring.holes.push(new THREE.Path(footShape().getPoints()));
  const wall = new THREE.Mesh(flat(new THREE.ExtrudeGeometry(ring, { depth: 0.1, bevelEnabled: false, curveSegments: 4 })), glassM); wall.position.y = 0.01; tilt.add(wall);
  // つま先のおおい
  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, TAU, 0, Math.PI / 2), glassM); cap.scale.set(0.114, 0.1, 0.15); cap.position.set(0, 0.03, 0.1); tilt.add(cap);
  // かかとの細い柱
  const hy = tilt.position.y + 0.2 * Math.sin(A), hz = -0.2 * Math.cos(A);
  const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.014, hy, 16), glassM); heel.position.set(0, hy / 2, hz); root.add(heel);
  return { root, tilt };
}
// きらめき（4本の光の星）
const starTex = canvasTex(128, 128, (g, w) => {
  const c = w / 2; const gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(200,245,255,0.8)'); gr.addColorStop(1, 'rgba(120,220,255,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(c, c, c * 0.35, 0, TAU); g.fill();
  g.fillStyle = 'rgba(230,250,255,0.95)';
  for (const r of [0, Math.PI / 2]) { g.save(); g.translate(c, c); g.rotate(r); g.beginPath(); g.moveTo(-c, 0); g.quadraticCurveTo(0, 5, c, 0); g.quadraticCurveTo(0, -5, -c, 0); g.fill(); g.restore(); }
});
const starM = () => new THREE.SpriteMaterial({ map: starTex, color: 0xd8f6ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });

// ============ 人物（膝と足のある脚） ============
function makePerson(o = {}) {
  const f = makeFigure({ shirt: o.shirt ?? 0x3b82f6, skin: o.skin ?? SKIN, standing: true });
  for (const l of f.inner.children.filter(c => c.isMesh && c.geometry.type === 'CapsuleGeometry' && Math.abs(c.position.y - 0.54) < 1e-6)) f.inner.remove(l);
  const legM = M(o.leg ?? 0x2b3140), legs = [];
  [-0.22, 0.22].forEach((x, i) => {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, 0); f.inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 12), legM); th.position.y = -0.24; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.48; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.13, 0.3, 6, 12), legM); sh.position.y = -0.22; knee.add(sh);
    const foot = new THREE.Group(); foot.position.y = -0.445; knee.add(foot);
    const fc = (o.feet ?? [0x3a2a20, 0x3a2a20])[i];
    const fm = mesh(new RoundedBoxGeometry(0.2, 0.13, 0.4, 3, 0.06), fc === 'glass' ? glassM : M(fc, { roughness: 0.5 })); fm.position.z = 0.08; foot.add(fm);
    if (fc === SKIN || fc === 'bare') { fm.material = M(o.skin ?? SKIN, { roughness: 0.7 }); for (let k = 0; k < 4; k++) { const toe = mesh(new THREE.SphereGeometry(0.035, 10, 8), fm.material); toe.position.set(-0.07 + k * 0.047, 0.02, 0.28); foot.add(toe); } }
    const anchor = new THREE.Object3D(); anchor.position.z = 0.08; foot.add(anchor);
    legs.push({ hip, knee, foot, anchor });
  });
  if (o.dress) {
    const dm = M(o.dress, { roughness: 0.55, side: THREE.DoubleSide });
    const sk = mesh(new THREE.CylinderGeometry(0.42, o.skirtR ?? 0.82, 0.95, 32, 1, true), dm); sk.position.y = 0.9; f.inner.add(sk);
    if (o.frill) { const fr = mesh(new THREE.TorusGeometry(o.skirtR ?? 0.82, 0.07, 8, 40), M(o.frill)); fr.rotation.x = Math.PI / 2; fr.position.y = 0.44; f.inner.add(fr); }
  }
  if (o.belly) f.body.scale.set(1.22, 1, 1.22);
  if (o.hair) {
    const hm = M(o.hair, { roughness: 0.6 });
    const h = mesh(new THREE.SphereGeometry(0.585, 24, 12, 0, TAU, 0, Math.PI * 0.52), hm); h.rotation.x = -0.38; h.position.y = 0.03; f.head.add(h);
    if (o.bun) { const b = mesh(new THREE.SphereGeometry(0.24, 16, 12), hm); b.position.set(0, 0.5, -0.3); f.head.add(b); }
    if (o.long) { const b = mesh(new RoundedBoxGeometry(1.0, 1.0, 0.3, 3, 0.12), hm); b.position.set(0, -0.3, -0.36); f.head.add(b); }
  }
  if (o.hat) { // つば広の帽子と羽根
    const hm = M(o.hat);
    const brim = mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.05, 32), hm); brim.position.y = 0.42; brim.rotation.x = -0.15; f.head.add(brim);
    const top = mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.32, 24), hm); top.position.y = 0.58; top.rotation.x = -0.15; f.head.add(top);
    const fe = mesh(new THREE.SphereGeometry(0.2, 16, 10), M(o.feather ?? 0xffffff)); fe.scale.set(0.5, 2.2, 0.5); fe.position.set(0.42, 0.85, -0.1); fe.rotation.z = -0.5; f.head.add(fe);
  }
  if (o.bowler) {
    const hm = M(o.bowler);
    const brim = mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.05, 28), hm); brim.position.y = 0.38; f.head.add(brim);
    const top = mesh(new THREE.SphereGeometry(0.5, 24, 12, 0, TAU, 0, Math.PI / 2), hm); top.scale.y = 0.9; top.position.y = 0.38; f.head.add(top);
  }
  if (o.beret) { const b = mesh(new THREE.SphereGeometry(0.6, 24, 12), M(o.beret)); b.scale.set(1, 0.38, 1); b.position.set(0, 0.42, -0.05); f.head.add(b); }
  if (o.mustache) for (const s of [-1, 1]) { const m = mesh(new THREE.CapsuleGeometry(0.05, 0.16, 4, 8), M(0x3a2414)); m.rotation.z = s * 1.2; m.position.set(s * 0.12, -0.1, 0.52); f.head.add(m); }
  if (o.crown) {
    const gold = M(0xf5c542, { metalness: 0.85, roughness: 0.25 });
    const ring = mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.2, 28, 1, true), gold); ring.position.y = 0.58; f.head.add(ring);
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, sp = mesh(new THREE.ConeGeometry(0.07, 0.24, 10), gold); sp.position.set(0.36 * Math.sin(a), 0.78, 0.36 * Math.cos(a)); f.head.add(sp); }
    const gem = mesh(new THREE.SphereGeometry(0.06, 12, 8), M(0xe0203a, { roughness: 0.2 })); gem.position.set(0, 0.58, 0.385); f.head.add(gem);
  }
  if (o.cape) {
    const cp = mesh(new THREE.BoxGeometry(1.3, 2.0, 0.06), M(o.cape, { roughness: 0.7 })); cp.position.set(0, 1.12, -0.55); cp.rotation.x = 0.1; f.inner.add(cp);
    const belt = mesh(new THREE.TorusGeometry(0.53, 0.05, 8, 32), M(0xf5c542, { metalness: 0.7, roughness: 0.3 })); belt.rotation.x = Math.PI / 2; belt.position.y = 1.22; f.inner.add(belt);
    for (const s of [-1, 1]) { const ep = mesh(new THREE.SphereGeometry(0.2, 16, 10), M(0xf5c542, { metalness: 0.7, roughness: 0.3 })); ep.scale.y = 0.5; ep.position.set(s * 0.58, 2.06, 0); f.inner.add(ep); }
  }
  if (o.scale) f.g.scale.setScalar(o.scale);
  f.legs = legs; f.kind = 'human'; f.hipY = 1.0; f.legL = 0.925; f.fitLeg = 1;
  return f;
}

// ============ 馬 ============
function makeHorse() {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const coat = M(0x8b5a2b, { roughness: 0.6 }), dark = M(0x2a1a10, { roughness: 0.7 });
  const body = mesh(new THREE.CapsuleGeometry(0.5, 1.3, 8, 20), coat); body.rotation.x = Math.PI / 2; body.position.y = 1.75; inner.add(body);
  const neck = mesh(new THREE.CapsuleGeometry(0.26, 0.75, 6, 14), coat); neck.position.set(0, 2.35, 0.95); neck.rotation.x = 0.65; inner.add(neck);
  const mane = mesh(new THREE.BoxGeometry(0.12, 0.25, 1.0), dark); mane.position.set(0, 2.55, 0.8); mane.rotation.x = 0.92; inner.add(mane);
  const head = new THREE.Group(); head.position.set(0, 2.85, 1.3); inner.add(head);
  const skull = mesh(new RoundedBoxGeometry(0.38, 0.4, 0.85, 4, 0.14), coat); skull.rotation.x = 0.75; skull.position.set(0, -0.12, 0.2); head.add(skull);
  const blaze = mesh(new THREE.BoxGeometry(0.1, 0.02, 0.55), M(0xffffff)); blaze.rotation.x = 0.75; blaze.position.set(0, 0.0, 0.25); blaze.translateY(0.2); head.add(blaze);
  for (const s of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(s * 0.19, 0.1, 0.08); head.add(e);
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.24, 10), coat); ear.position.set(s * 0.11, 0.3, -0.12); ear.rotation.x = -0.2; head.add(ear);
  }
  const tail = mesh(new THREE.CapsuleGeometry(0.1, 0.7, 6, 10), dark); tail.position.set(0, 1.55, -1.25); tail.rotation.x = -0.45; inner.add(tail);
  const legs = [];
  for (const [x, z] of [[-0.28, 0.65], [0.28, 0.65], [-0.28, -0.7], [0.28, -0.7]]) {
    const hip = new THREE.Group(); hip.position.set(x, 1.45, z); inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.13, 0.45, 6, 10), coat); th.position.y = -0.33; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.7; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.09, 0.45, 6, 10), coat); sh.position.y = -0.3; knee.add(sh);
    const foot = new THREE.Group(); foot.position.y = -0.68; knee.add(foot);
    const hoof = mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 16), dark); foot.add(hoof);
    const anchor = new THREE.Object3D(); foot.add(anchor);
    legs.push({ hip, knee, foot, anchor });
  }
  return { g, inner, head, legs, kind: 'horse', hipY: 1.45, legL: 1.38, fitLeg: 0 };
}

// ============ 姿勢 ============
// p: 人物または馬。walk: 0〜1（歩きの強さ）、ph: 歩きの位相、k: 足を靴へ入れる度合い、th: 入れきったときの腿の角度
function pose(p, { walk = 0, ph = 0, k = 0, th = 0, kneel = 0, sit = 0 } = {}) {
  p.inner.position.y = 0; p.inner.rotation.x = 0;
  for (const l of p.legs) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); l.foot.rotation.set(0, 0, 0); }
  const sw = Math.sin(ph);
  if (p.kind === 'horse') {
    const s = [sw, -sw, -sw, sw];
    p.legs.forEach((l, i) => { l.hip.rotation.x = 0.45 * s[i] * walk; l.knee.rotation.x = 0.6 * Math.max(0, -s[i]) * walk * (i < 2 ? -1 : 1); l.foot.rotation.x = -(l.hip.rotation.x + l.knee.rotation.x); });
    p.inner.position.y = 0.06 * Math.abs(sw) * walk;
  } else {
    p.legs[0].hip.rotation.x = 0.5 * sw * walk; p.legs[1].hip.rotation.x = -0.5 * sw * walk;
    p.legs[0].knee.rotation.x = 0.7 * Math.max(0, -sw) * walk; p.legs[1].knee.rotation.x = 0.7 * Math.max(0, sw) * walk;
    p.armR.rotation.set(0.4 * sw * walk, 0, 0.12); p.armL.rotation.set(-0.4 * sw * walk, 0, -0.12);
    p.inner.position.y = 0.05 * Math.abs(sw) * walk;
    if (kneel > 0) {
      p.inner.position.y = -0.47 * kneel;
      p.legs[0].knee.rotation.x = 1.55 * kneel; p.legs[0].foot.rotation.x = -0.5 * kneel;
      p.legs[1].hip.rotation.x = -1.5 * kneel; p.legs[1].knee.rotation.x = 1.5 * kneel;
    }
    if (sit > 0) {
      p.inner.position.y = -0.43 * sit;
      for (const l of p.legs) { l.hip.rotation.x = -1.5 * sit; l.knee.rotation.x = 1.5 * sit; }
    }
  }
  if (k > 0) {
    const l = p.legs[p.fitLeg], up = Math.sin(Math.PI * k);
    l.hip.rotation.x = lerp(l.hip.rotation.x, th, k) - 0.45 * up;
    l.knee.rotation.x = lerp(l.knee.rotation.x, 0, k) + 1.0 * up;
    l.foot.rotation.x = -(l.hip.rotation.x + l.knee.rotation.x) + (p.kind === 'horse' ? 0 : A * k);
  }
}

// ============ 町 ============
const winTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#6b4a2e'; g.fillRect(0, 0, w, 10); g.fillRect(0, h / 2 - 6, w, 12); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  for (const [x, y] of [[48, 36], [148, 36], [48, 150], [148, 150]]) {
    g.fillStyle = '#4a3220'; g.fillRect(x - 6, y - 6, 72, 82);
    g.fillStyle = '#7fb8e0'; g.fillRect(x, y, 60, 70);
    g.fillStyle = '#4a3220'; g.fillRect(x + 27, y, 6, 70); g.fillRect(x, y + 32, 60, 6);
  }
});
const cobbleTex = (rep) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#a99a86'; g.fillRect(0, 0, w, h);
  const r = rng(77);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const v = 150 + r() * 50 | 0; g.fillStyle = `rgb(${v + 20},${v + 8},${v - 10})`;
    g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 + 2, y * 32 + 2, 28, 28, 7); g.fill();
  }
}, rep);
function roofGeo(w, d, h) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.25, 0), new THREE.Vector2(w / 2 + 0.25, 0), new THREE.Vector2(0, h)]);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d + 0.4, bevelEnabled: false }); geo.translate(0, 0, -(d + 0.4) / 2); return geo;
}
function buildTown(scene) {
  const grass = mesh(new THREE.PlaneGeometry(600, 600), M(0x7fb35a, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.02; scene.add(grass);
  const plaza = mesh(new THREE.PlaneGeometry(34, 22), new THREE.MeshStandardMaterial({ map: cobbleTex([10, 6.5]), roughness: 0.9 }), false); plaza.rotation.x = -Math.PI / 2; plaza.position.set(-2, 0, 4); scene.add(plaza);
  const road = mesh(new THREE.PlaneGeometry(6.5, 150), new THREE.MeshStandardMaterial({ map: cobbleTex([2, 46]), roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(ROAD_X, -0.01, -80); scene.add(road);
  for (const z of [-40, -75]) { const cr = mesh(new THREE.PlaneGeometry(120, 5), new THREE.MeshStandardMaterial({ map: cobbleTex([36, 1.5]), roughness: 0.9 }), false); cr.rotation.x = -Math.PI / 2; cr.position.set(ROAD_X, -0.012, z); scene.add(cr); }
  const wallCols = [0xfff1d6, 0xf7d9c4, 0xe9f0d8, 0xfde4b8, 0xdfe7f2], roofCols = [0xc2452d, 0x9a4b2a, 0x4f6d8f, 0xb8562e];
  const wallMs = wallCols.map(c => new THREE.MeshStandardMaterial({ color: c, map: winTex, roughness: 0.85 })), roofMs = roofCols.map(c => M(c, { roughness: 0.7 }));
  const r = rng(103);
  const house = (x, z, w, d, h, rotY = 0) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const b = mesh(new THREE.BoxGeometry(w, h, d), wallMs[Math.floor(r() * wallMs.length)]); b.position.y = h / 2; g.add(b);
    const rf = mesh(roofGeo(w, d, 1.6 + r() * 1.2), roofMs[Math.floor(r() * roofMs.length)]); rf.position.y = h; g.add(rf);
    if (r() < 0.5) { const ch = mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), M(0x8a6a58)); ch.position.set(w * 0.25, h + 1.2, 0); g.add(ch); }
  };
  // 道の両側
  for (const side of [-1, 1]) {
    for (let z = -9; z > -150; z -= 5.2) {
      if (Math.abs(z + 40) < 4.5 || Math.abs(z + 75) < 4.5) continue;
      const h = 4.5 + r() * 2.5;
      house(ROAD_X + side * (3.25 + 2.6), z, 4.6, 4.6, h, side * Math.PI / 2);
      house(ROAD_X + side * (3.25 + 8.2), z - 1.5, 4.8, 4.6, h + 1.2, side * Math.PI / 2);
    }
  }
  // 広場のまわり
  for (let z = -5; z < 14; z += 5.3) { house(-19, z, 4.6, 5, 5 + r() * 2, Math.PI / 2); house(14, z, 4.6, 5, 5 + r() * 2, -Math.PI / 2); }
  for (let x = 4; x < 16; x += 5.4) house(x, -9, 4.8, 4.6, 5 + r() * 2);
  for (let x = -12.5; x > -20; x -= 5.4) house(x, -9, 4.8, 4.6, 5 + r() * 2);
  // 城（道の先の丘の上）
  const cz = -150, castle = new THREE.Group(); castle.position.set(ROAD_X, 0, cz); scene.add(castle);
  const hill = mesh(new THREE.SphereGeometry(40, 48, 24), M(0x6fa24c, { roughness: 1 }), false); hill.scale.y = 0.25; castle.add(hill);
  const white = M(0xf4f1ea, { roughness: 0.7 }), blue = M(0x3d6fd1, { roughness: 0.5 });
  const keep = mesh(new THREE.BoxGeometry(26, 20, 14), white, false); keep.position.y = 19; castle.add(keep);
  for (let k = 0; k < 9; k++) { const c = mesh(new THREE.BoxGeometry(1.6, 1.6, 14.4), white, false); c.position.set(-12 + k * 3, 29.8, 0); castle.add(c); }
  const tower = (x, z, r0, h) => {
    const tw = mesh(new THREE.CylinderGeometry(r0, r0, h, 28), white, false); tw.position.set(x, 9 + h / 2, z); castle.add(tw);
    const cn = mesh(new THREE.ConeGeometry(r0 * 1.25, r0 * 2.6, 28), blue, false); cn.position.set(x, 9 + h + r0 * 1.3, z); castle.add(cn);
    const fl = mesh(new THREE.BoxGeometry(2.2, 1.3, 0.1), M(0xe5484d), false); fl.position.set(x + 1.1, 9 + h + r0 * 2.6 + 0.9, z); castle.add(fl);
    const pole = mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), white, false); pole.position.set(x, 9 + h + r0 * 2.6 + 0.6, z); castle.add(pole);
  };
  tower(-14, 7, 3.2, 26); tower(14, 7, 3.2, 26); tower(-9, -6, 2.6, 30); tower(9, -6, 2.6, 30); tower(0, 0, 4.2, 36);
  const gate = mesh(new THREE.BoxGeometry(5, 7, 0.3), M(0x5a3a22), false); gate.position.set(0, 12.5, 7.1); castle.add(gate);
}

// 玉座のような椅子（足もとが原点、+z が前）
function makeChair() {
  const g = new THREE.Group(), gold = M(0xd9a93a, { metalness: 0.7, roughness: 0.3 }), red = M(0xb3202a, { roughness: 0.8 });
  const seat = mesh(new RoundedBoxGeometry(1.0, 0.16, 0.9, 3, 0.05), red); seat.position.y = 0.56; g.add(seat);
  const back = mesh(new RoundedBoxGeometry(1.0, 1.5, 0.14, 3, 0.05), red); back.position.set(0, 1.3, -0.42); g.add(back);
  const frame = mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 24, Math.PI), gold); frame.position.set(0, 2.05, -0.42); g.add(frame);
  for (const [x, z] of [[-0.44, 0.38], [0.44, 0.38], [-0.44, -0.4], [0.44, -0.4]]) { const l = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), gold); l.position.set(x, 0.25, z); g.add(l); }
  return g;
}

// ============ 行列（InstancedMesh） ============
function queueSlots() {
  const out = [], r = rng(31);
  const add = (x, z, yaw) => out.push({ x: x + (r() - 0.5) * 0.2, z: z + (r() - 0.5) * 0.2, yaw: yaw + (r() - 0.5) * 0.5, ph: r() * TAU, c: r(), dress: r() < 0.45, s: 0.92 + r() * 0.14 });
  for (let x = -3.3; x > ROAD_X - 0.1; x -= 0.95) add(x, 0.6, Math.PI / 2);
  for (let z = -0.4; z > -4; z -= 0.95) add(ROAD_X, z, 0);
  for (let z = -4.5; z > -146; z -= 0.95) for (const dx of [-1.95, -0.65, 0.65, 1.95]) add(ROAD_X + dx, z, 0);
  for (const cz of [-40, -75]) for (const side of [-1, 1]) for (let d = 4.2; d < 60; d += 0.95) for (const dz of [-0.8, 0.8]) add(ROAD_X + side * d, cz + dz, -side * Math.PI / 2);
  return out;
}
function makeCrowd(slots) {
  const n = slots.length, g = new THREE.Group();
  const geo = {
    body: new THREE.CapsuleGeometry(0.5, 0.6, 4, 12).translate(0, 1.55, 0),
    head: new THREE.SphereGeometry(0.54, 14, 10).translate(0, 2.55, 0),
    hair: new THREE.SphereGeometry(0.585, 14, 8, 0, TAU, 0, Math.PI * 0.5).rotateX(-0.38).translate(0, 2.58, 0),
    leg: new THREE.CapsuleGeometry(0.15, 0.75, 4, 8),
    skirt: new THREE.CylinderGeometry(0.42, 0.8, 0.95, 16, 1, true).translate(0, 0.9, 0),
    eye: new THREE.SphereGeometry(0.075, 8, 6),
  };
  const im = (gg, m, c) => { const x = new THREE.InstancedMesh(gg, m, c); x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; g.add(x); return x; };
  const body = im(geo.body, M(0xffffff), n), head = im(geo.head, M(SKIN, { roughness: 0.7 }), n), hair = im(geo.hair, M(0xffffff, { roughness: 0.6 }), n);
  const leg = im(geo.leg, M(0x2b3140), 2 * n), skirt = im(geo.skirt, M(0xffffff, { side: THREE.DoubleSide }), n), eye = im(geo.eye, new THREE.MeshBasicMaterial({ color: 0x1b1b1b }), 2 * n);
  eye.castShadow = false;
  const shirts = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xff8a3d, 0x6b7a99, 0xd94f8a], hairs = [0x3a2414, 0x1b1b1b, 0x8a5a2b, 0xd9b26a, 0x9a9a9a];
  const c = new THREE.Color();
  slots.forEach((s, i) => { const r = rng(i * 7 + 1); body.setColorAt(i, c.setHex(shirts[Math.floor(r() * shirts.length)])); skirt.setColorAt(i, c.setHex(shirts[Math.floor(r() * shirts.length)])); hair.setColorAt(i, c.setHex(hairs[Math.floor(r() * hairs.length)])); });
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), Q = new THREE.Quaternion(), P = V3(), SC = V3();
  const LL = new THREE.Matrix4().makeTranslation(-0.22, 0.54, 0), LR = new THREE.Matrix4().makeTranslation(0.22, 0.54, 0);
  const EL = new THREE.Matrix4().makeTranslation(-0.2, 2.62, 0.49), ER = new THREE.Matrix4().makeTranslation(0.2, 2.62, 0.49);
  return {
    g,
    set(t, on) {
      slots.forEach((s, i) => {
        if (!on) { for (const m of [body, head, hair, skirt]) m.setMatrixAt(i, Z); for (const m of [leg, eye]) { m.setMatrixAt(2 * i, Z); m.setMatrixAt(2 * i + 1, Z); } return; }
        P.set(s.x, 0.04 * Math.abs(Math.sin(t * 2.2 + s.ph)), s.z); Q.setFromAxisAngle(V3(0, 1, 0), s.yaw + 0.15 * Math.sin(t * 1.3 + s.ph));
        B.compose(P, Q, SC.set(s.s, s.s, s.s));
        body.setMatrixAt(i, B); head.setMatrixAt(i, B); hair.setMatrixAt(i, B); skirt.setMatrixAt(i, s.dress ? B : Z);
        leg.setMatrixAt(2 * i, X.multiplyMatrices(B, LL)); leg.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, LR));
        eye.setMatrixAt(2 * i, X.multiplyMatrices(B, EL)); eye.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, ER));
      });
      for (const m of [body, head, hair, skirt, leg, eye]) m.instanceMatrix.needsUpdate = true;
    },
  };
}

// ============ 場面 ============
function buildMain(stage) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4f9ee8'); gr.addColorStop(0.6, '#9fd0f5'); gr.addColorStop(1, '#d8eefb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog(0xcfe6f7, 90, 420);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 600);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [6, 14, 8], range: 9 });
  buildTown(scene);

  // クッションと靴
  const cush = mesh(new RoundedBoxGeometry(0.95, CUSH, 0.8, 3, 0.03), M(0xb3202a, { roughness: 0.85 })); cush.position.set(S.x, CUSH / 2, S.z); scene.add(cush);
  for (const [x, z] of [[-0.47, -0.4], [0.47, -0.4], [-0.47, 0.4], [0.47, 0.4]]) { const ts = mesh(new THREE.SphereGeometry(0.05, 10, 8), M(0xf5c542, { metalness: 0.6, roughness: 0.3 })); ts.position.set(S.x + x, CUSH / 2, S.z + z); scene.add(ts); }
  const shoe = makeShoe(); scene.add(shoe.root);
  const shoeHome = V3(S.x, CUSH, S.z); shoe.root.position.copy(shoeHome); shoe.root.updateMatrixWorld(true);
  const target = shoe.tilt.localToWorld(V3(0, 0.027 + 0.07, -0.02));
  const sparks = []; const sr = rng(5);
  for (let i = 0; i < 7; i++) { const sp = new THREE.Sprite(starM()); sp.userData = { p: V3((sr() - 0.5) * 0.4, 0.05 + sr() * 0.25, (sr() - 0.5) * 0.5), w: 2 + sr() * 3, ph: sr() * TAU }; shoe.root.add(sp); sparks.push(sp); }
  const burst = new THREE.Sprite(starM()); burst.position.set(0, 0.15, 0); shoe.root.add(burst);

  // 人物
  const P = {
    sis1: makePerson({ shirt: 0xff5fa2, dress: 0xff5fa2, frill: 0xfff07a, hair: 0xe0a030, long: true, hat: 0xc2185b, feather: 0xfff07a, leg: 0xffd9e8, feet: [0xc2185b, 0xc2185b] }),
    sis2: makePerson({ shirt: 0x34b36a, dress: 0x34b36a, frill: 0xffffff, hair: 0x5a2d14, bun: true, leg: 0xf0e6c8, feet: [0x1f6e3d, 0x1f6e3d] }),
    mom: makePerson({ shirt: 0x6a2c91, dress: 0x4a1d6b, skirtR: 0.9, hair: 0x9a9a9a, bun: true, leg: 0x2a1a33, feet: [0x1b1b1b, 0x1b1b1b], scale: 1.06 }),
    servant: makePerson({ shirt: 0x2f8f4e, leg: 0xf5c542, beret: 0x1f5e33, hair: 0x5a3a20, feet: [0x3a2a20, 0x3a2a20] }),
    man: makePerson({ shirt: 0x8a5a3a, belly: true, mustache: true, bowler: 0x2b2b2b, leg: 0x4a4038, feet: [0x2b1d14, 0x2b1d14] }),
    horse: makeHorse(),
    personA: makePerson({ shirt: 0xe07b2a, hair: 0x1b1b1b, leg: 0x3d4a6b }),
    girl: makePerson({ shirt: 0x5fa8ff, dress: 0x4f8ef0, frill: 0xdcecff, hair: 0xe8c060, bun: true, leg: SKIN, feet: ['glass', SKIN] }),
    old: makePerson({ shirt: 0xc9763a, dress: 0x8a4a2a, hair: 0xd8d8d8, bun: true, leg: 0x5a4a3a, feet: [0x3a2a20, 0x3a2a20] }),
    prince: makePerson({ shirt: 0xf6f4ee, leg: 0xf6f4ee, hair: 0xe8c060, crown: true, cape: 0xc8202f, feet: [0xf6f4ee, 0xf6f4ee] }),
  };
  for (const p of Object.values(P)) scene.add(p.g);
  const chair = makeChair(), CHAIR = V3(2.15, 0, -1.65), CHAIR_YAW = -0.5; chair.position.copy(CHAIR); chair.rotation.y = CHAIR_YAW; scene.add(chair);
  const fwd = V3(Math.sin(CHAIR_YAW), 0, Math.cos(CHAIR_YAW));
  const PR_HOME = CHAIR.clone().addScaledVector(fwd, 0.75), SEAT = CHAIR.clone().addScaledVector(fwd, 0.05);
  const SV_HOME = V3(0.75, 0, -0.35), SV_YAW = -0.35;

  // はく位置（足が靴にちょうど入る立ち位置）を先に計算する
  const yawFit = { horse: Math.PI / 2 - 0.35 };
  const spot = {}, th = {};
  for (const [id, p] of Object.entries(P)) {
    if (!TRY[id]) continue;
    const sc = p.g.scale.x, h = p.hipY * sc;
    th[id] = -Math.acos(clamp((h - target.y) / (p.legL * sc), -1, 1));
    p.g.position.set(0, 0, 0); p.g.rotation.y = yawFit[id] ?? 0; pose(p, { k: 1, th: th[id] }); p.g.updateMatrixWorld(true);
    const a = p.legs[p.fitLeg].anchor.getWorldPosition(V3());
    spot[id] = V3(target.x - a.x, target.y - a.y, target.z - a.z);
  }
  const ENTRY = id => V3(-5.5, 0, spot[id].z);

  // 汎用の「来て、はいて、帰る」
  function trier(id, t, { E = ENTRY(id), X = EXIT, wout = 0.8, yawEnd = null, hideBefore = -1, hideAfter = 99, stay = false } = {}) {
    const p = P[id], tm = TRY[id], Pp = spot[id], yf = yawFit[id] ?? 0;
    if (t < hideBefore || t >= hideAfter) { p.g.position.copy(OFF); pose(p); return { k: 0 }; }
    const rd = Math.min(0.5, tm.fit - tm.in1), k = sstep(tm.fit - rd, tm.fit, t) * (1 - sstep(tm.out, tm.out + 0.25, t));
    const o0 = tm.out + 0.25, o1 = o0 + wout;
    let pos, yaw, walk = 0;
    if (t < tm.in0) { pos = E; yaw = yawOf(E, Pp); }
    else if (t < tm.in1) { pos = lerpV(E, Pp, sstep(tm.in0, tm.in1, t)); yaw = yawOf(E, Pp); walk = 1; }
    else if (t < o0 || stay) { pos = Pp; yaw = lerpAng(yawOf(E, Pp), yf, sstep(tm.in1 - 0.15, tm.in1 + 0.15, t)); }
    else if (t < o1) { pos = lerpV(Pp, X, sstep(o0, o1, t)); yaw = lerpAng(yf, yawOf(Pp, X), sstep(o0 - 0.1, o0 + 0.15, t)); walk = 1; }
    else { pos = X; yaw = yawEnd ?? yawOf(Pp, X); }
    p.g.position.copy(pos); p.g.rotation.y = yaw;
    return { k, walk, th: th[id], ph: t * 13 };
  }

  const slots = queueSlots(), crowd = makeCrowd(slots); scene.add(crowd.g);
  const hand = (p, arm = 'armR') => p[arm].localToWorld(V3(0, -0.9, 0.05));

  function update(t) {
    // 1〜6人目
    for (const id of ['sis1', 'sis2', 'mom', 'man']) { const s = trier(id, t, { hideAfter: T.wide }); pose(P[id], s); }
    { const s = trier('horse', t, { hideAfter: T.wide, X: V3(-6, 0, -3) }); pose(P.horse, s); }
    // 家来：ひざまずいて待ち、自分の番だけ立つ
    {
      const s = trier('servant', t, { E: SV_HOME, X: SV_HOME, wout: 0.35, yawEnd: SV_YAW });
      const tm = TRY.servant, back = tm.out + 0.25 + 0.35;
      if (t < tm.in0 || t >= back + 0.05) P.servant.g.rotation.y = t < tm.in0 ? SV_YAW : lerpAng(P.servant.g.rotation.y, SV_YAW, sstep(back, back + 0.2, t));
      const kneel = (1 - sstep(tm.in0 - 0.3, tm.in0, t)) + sstep(back, back + 0.25, t);
      pose(P.servant, { ...s, kneel });
      if (kneel > 0.5) { P.servant.armR.rotation.set(-0.9 * kneel, 0, 0.1); P.servant.armL.rotation.set(-0.9 * kneel, 0, -0.1); }
    }
    // 行列の人（9.3秒から）
    { const s = trier('personA', t, { E: OFF, hideBefore: T.wide }); pose(P.personA, s); }
    // 娘：行列の先頭で待ち、はいて、靴を拾って次の人に渡し、帰る
    {
      const p = P.girl, tm = TRY.girl;
      if (t < T.wide) { p.g.position.copy(OFF); pose(p); }
      else if (t < tm.in0) { p.g.position.copy(F0); p.g.rotation.y = Math.PI / 2; pose(p); }
      else if (t < T.girlExit0) {
        const s = trier('girl', t, { E: F0, stay: true }); p.g.rotation.y = lerpAng(p.g.rotation.y, -Math.PI / 2 - 0.4, sstep(T.pick1, T.pass0, t));
        pose(p, s);
        const bend = win(t, T.pick0 - 0.1, T.pick1 - 0.1, 0.15);
        p.inner.rotation.x = 0.45 * bend;
        p.armR.rotation.x = -0.5 * bend - 1.25 * sstep(T.pick1 - 0.05, T.pass0, t) * (1 - sstep(T.pass1, T.pass1 + 0.15, t));
      } else {
        const a = spot.girl, k = sstep(T.girlExit0, T.girlExit0 + 0.9, t);
        p.g.position.copy(lerpV(a, EXIT, k)); p.g.rotation.y = lerpAng(-Math.PI / 2 - 0.4, yawOf(a, EXIT), sstep(T.girlExit0 - 0.1, T.girlExit0 + 0.15, t));
        pose(p, { walk: k < 1 ? 1 : 0, ph: t * 13 });
      }
    }
    // おばあさん：2番目→先頭→靴を受け取って置く
    {
      const p = P.old, near = V3(-0.85, 0, 0.62);
      if (t < T.wide) { p.g.position.copy(OFF); pose(p); }
      else {
        let pos = F1, walk = 0;
        if (t >= T.oldFront0) { pos = lerpV(F1, F0, sstep(T.oldFront0, T.oldFront1, t)); walk = win(t, T.oldFront0, T.oldFront1, 0.01); }
        if (t >= T.put0 - 0.4) { pos = lerpV(F0, near, sstep(T.put0 - 0.4, T.put0, t)); walk = win(t, T.put0 - 0.4, T.put0, 0.01); }
        if (t >= T.put1 + 0.1) { pos = lerpV(near, F0, sstep(T.put1 + 0.1, T.put1 + 0.5, t)); walk = win(t, T.put1 + 0.1, T.put1 + 0.5, 0.01); }
        p.g.position.copy(pos); p.g.rotation.y = Math.PI / 2;
        pose(p, { walk, ph: t * 11 });
        p.inner.rotation.x = 0.12 + 0.4 * win(t, T.put0, T.put1, 0.15);
        p.armR.rotation.x = -1.25 * sstep(T.pass0 - 0.1, T.pass0 + 0.1, t) * (1 - sstep(T.put1, T.put1 + 0.2, t)) - 0.3 * win(t, T.put0, T.put1, 0.15);
      }
    }
    // 王子
    {
      const p = P.prince;
      p.head.rotation.set(0, 0, 0);
      for (const e of p.eyes) e.scale.set(1, 1, 1);
      p.mouth.scale.set(1, 0.5, 0.4);
      if (t < T.wide) {
        p.g.position.copy(PR_HOME); p.g.rotation.y = CHAIR_YAW; pose(p);
        const up1 = sstep(T.joy0, T.joy0 + 0.25, t) * (1 - sstep(T.joy1 - 0.3, T.joy1, t));
        const up2 = 0.55 * sstep(T.freeze - 0.25, T.freeze, t) * (1 - sstep(6.3, 7.2, t));
        const up = Math.max(up1, up2), bounce = up1 * 0.25 * Math.sin((t - T.joy0) * 14);
        p.armR.rotation.set(-2.7 * up + bounce, 0, 0.35 * up); p.armL.rotation.set(-2.7 * up - bounce, 0, -0.35 * up);
        p.g.position.y = up1 * 0.12 * Math.abs(Math.sin((t - T.joy0) * 7));
        if (up1 > 0.1) p.mouth.scale.set(2.2, 1.6, 0.4);
        const frz = win(t, T.q0 - 0.2, T.q1, 0.2); for (const e of p.eyes) e.scale.setScalar(1 + 0.6 * frz);
      } else if (t < TRY.prince.in0) {
        const sit = 1 - sstep(T.stand0, T.stand1, t);
        p.g.position.copy(lerpV(PR_HOME, SEAT, sit)); p.g.rotation.y = CHAIR_YAW; pose(p, { sit });
        p.inner.rotation.x = 0.3 * sit; p.head.rotation.x = 0.4 * sit;
        p.armR.rotation.set(-2.75 * sit, 0, -0.25 * sit); p.armL.rotation.set(-2.75 * sit, 0, 0.25 * sit);
        for (const e of p.eyes) e.scale.set(1, lerp(1, 0.2, sit), 1);
      } else {
        const s = trier('prince', t, { E: PR_HOME, stay: true }); pose(p, s);
        p.g.position.z -= 0.6 * sstep(TRY.prince.out + 0.25, TRY.prince.out + 0.6, t);
        const sky = sstep(T.sky0, T.sky1, t);
        p.head.rotation.x = -0.75 * sky; p.inner.rotation.x = -0.08 * sky;
        p.armR.rotation.z = 0.12 + 0.25 * sky; p.armL.rotation.z = -0.12 - 0.25 * sky;
        p.mouth.scale.set(1, lerp(0.5, 1.4, sky), 0.4);
      }
    }
    crowd.set(t, t >= T.wide);
    scene.updateMatrixWorld(true);

    // 靴の位置（娘が拾い、おばあさんに渡し、おばあさんが置く）
    let sp = shoeHome;
    if (t >= T.pick0 && t < T.put1) {
      const hg = hand(P.girl).add(V3(0, -0.05, 0)), ho = hand(P.old).add(V3(0, -0.05, 0));
      if (t < T.pick1) sp = lerpV(shoeHome, hg, sstep(T.pick0, T.pick1, t));
      else if (t < T.pass0) sp = hg;
      else if (t < T.pass1) sp = lerpV(hg, ho, sstep(T.pass0, T.pass1, t));
      else if (t < T.put0) sp = ho;
      else sp = lerpV(ho, shoeHome, sstep(T.put0, T.put1, t));
    }
    shoe.root.position.copy(sp); shoe.root.updateMatrixWorld(true);
    // きらめき
    let lastFit = -9; for (const f of STAMPS) if (t >= f) lastFit = f;
    const fade = 1 - sstep(T.in0, T.in0 + 0.8, t), tau = t - lastFit;
    for (const s of sparks) { const u = s.userData, v = Math.max(0, Math.sin(t * u.w + u.ph)) ** 6; s.position.copy(u.p); s.scale.setScalar((0.04 + 0.16 * v + 0.2 * Math.exp(-tau * 4)) * fade + 1e-4); }
    burst.scale.setScalar(tau >= 0 && tau < 0.8 ? 1.1 * Math.sin(Math.min(1, tau / 0.12) * Math.PI / 2) * Math.exp(-tau * 4.5) * fade + 1e-4 : 1e-4);
    burst.material.rotation = t * 1.5;

    // カメラ
    const tag = shoe.tilt.localToWorld(V3(0, 0.03, -0.13));
    let cp, cl;
    if (t < T.wide) {
      const A0 = { p: V3(0.55, 2.4, 10.0 - 0.6 * t / T.wide), l: V3(0.55, 1.7, 0) };
      const C = { p: S.clone().add(V3(1.0, 0.8, 2.6)), l: S.clone().add(V3(0, 0.3, 0)) };
      const kc = sstep(T.close0, T.close1, t) * (1 - sstep(T.close2, T.close3, t));
      cp = lerpV(A0.p, C.p, kc); cl = lerpV(A0.l, C.l, kc);
    } else if (t < T.cut2) {
      const k = sstep(T.wide + 0.05, T.wide1, t);
      cp = lerpV(V3(3.5, 4.0, 9.5), V3(8, 24, 28), k); cl = lerpV(V3(0.3, 1.6, 0), V3(ROAD_X, 4, -60), k);
    } else {
      const B = { p: V3(-0.1, 2.4, 10.6 - 0.6 * (t - T.cut2) / 5.5), l: V3(-0.1, 1.7, 0) };
      const head = P.prince.head.getWorldPosition(V3());
      const L = { p: V3(1.5, 1.0, 5.6), l: head.clone().add(V3(0, 0.9, 0)) };
      const I = { p: tag.clone().add(V3(0, 0.95 - 0.15 * sstep(T.in1, DUR, t), 0.08)), l: tag };
      const kl = sstep(T.low0, T.low1, t), ki = sstep(T.in0, T.in1, t);
      cp = lerpV(lerpV(B.p, L.p, kl), I.p, ki); cl = lerpV(lerpV(B.l, L.l, kl), I.l, sstep(T.in0, T.in0 + 0.7, t));
    }
    cam.position.copy(cp); cam.lookAt(cl);
  }
  const anchors = { prince: () => P.prince.head.getWorldPosition(V3()).add(V3(0, 1.05, 0)) };
  return { scene, cam, update, samples: t => (t > T.in1 ? 4 : 8), bloom: t => lerp(0.45, 0.1, sstep(T.in0, T.in1, t)), anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>ガラスの靴</b>が<br>全員にぴったりだった');
    ui.header(t, 'ガラスの靴が全員にぴったりだった');
    if (t >= 1.7) {
      let cur = COUNT[0]; for (const c of COUNT) if (t >= c[0]) cur = c;
      ui.counter(t, { label: 'ぴったり', num: cur[1], unit: cur[1] === '全国民' ? '' : '人', popAt: cur[0] });
    }
    ui.bubble(t, [[T.q0, T.q1, '？']], main.anchors.prince(), main.cam);
    ui.stamp(t, STAMPS.map(f => [f, 'ぴったり', 0.75]));
    ui.flash(t, T.wide, { pre: 0.08, post: 0.3 });
    ui.flash(t, T.cut2, { pre: 0.08, post: 0.3 });
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
