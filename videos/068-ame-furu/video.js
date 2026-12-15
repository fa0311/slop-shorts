// 068 傘を持っていない日だけ雨が降る
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { DUR, FPS, T, DAYS, dayAt, RAIN } from './timeline.js';

export const meta = { title: '傘を持っていない日だけ雨が降る', duration: DUR, fps: FPS };
const PI = Math.PI;

// ============ 傘（049 から写して、柄を長く・布を不透明に） ============
// 原点は握る所。+y に柄が伸び、U_LEN の所が布の頂点
const U_LEN = 2.4, U_R = 1.5;
function domeGeo() {
  const th = 1.0, R = U_R / Math.sin(th);
  const g = new THREE.SphereGeometry(R, 8, 4, PI / 8, TAU, 0, th); g.scale(1, 0.55, 1); g.translate(0, -R * 0.55, 0);
  return g;
}
function stickGeo() {
  const shaft = new THREE.CylinderGeometry(0.03, 0.03, U_LEN + 0.12, 8); shaft.translate(0, (U_LEN + 0.12) / 2 - 0.02, 0);
  const grip = new THREE.CylinderGeometry(0.06, 0.06, 0.36, 10); grip.translate(0, -0.18, 0);
  const hook = new THREE.TorusGeometry(0.13, 0.055, 8, 16, PI); hook.rotateZ(PI); hook.translate(0.13, -0.36, 0);
  const tip = new THREE.CylinderGeometry(0.03, 0.015, 0.2, 6); tip.translate(0, U_LEN + 0.16, 0);
  return mergeGeometries([shaft.toNonIndexed(), grip.toNonIndexed(), hook.toNonIndexed(), tip.toNonIndexed()]);
}
const DOME = domeGeo(), STICK = stickGeo();
const stickM = M(0x5a3a22, { roughness: 0.4 });
// 閉じた形 open=0、開いた形 open=1。flip が 1 で裏返る（布が上へ反る）
function canopyScale(open, out, flip = 0) { return out.set(lerp(0.1, 1, open), lerp(lerp(2.6, 1, open), -1.25, flip), lerp(0.1, 1, open)); }
function makeUmbrella(color) {
  const g = new THREE.Group();
  g.add(mesh(STICK, stickM));
  const can = new THREE.Group(); can.position.y = U_LEN; g.add(can);
  can.add(mesh(DOME, new THREE.MeshStandardMaterial({ color, roughness: 0.45, side: THREE.DoubleSide, flatShading: true })));
  can.add(new THREE.LineSegments(new THREE.EdgesGeometry(DOME, 20), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })));
  return { g, can };
}

// ============ 雲（顔つき） ============
function makeCloud() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const puffs = [[-2.5, -0.2, -0.2, 1.25], [-1.2, 0.45, -0.3, 1.6], [0.4, 0.65, -0.4, 1.75], [1.9, 0.3, -0.3, 1.45], [3.0, -0.25, -0.3, 1.05], [-0.6, -0.45, 0.4, 1.35], [0.9, -0.4, 0.4, 1.3]];
  for (const [x, y, z, r] of puffs) { const s = mesh(new THREE.SphereGeometry(r, 32, 20), mat, false); s.position.set(x, y, z); s.scale.y = 0.85; body.add(s); }
  // 顔は z = 1.62 の面に貼る
  const FZ = 1.62, black = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyes = [-0.6, 0.6].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), black); e.position.set(x, 0, FZ); e.scale.z = 0.5; g.add(e); return e; });
  const brows = [-0.6, 0.6].map(x => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.11, 0.08), black); b.position.set(x, 0.45, FZ); g.add(b); return b; });
  const arc = new THREE.TorusGeometry(0.38, 0.065, 8, 24, PI);
  const smile = new THREE.Mesh(arc, black); smile.rotation.z = PI; smile.position.set(0, -0.2, FZ); g.add(smile);
  const frown = new THREE.Mesh(arc, black); frown.position.set(0, -0.62, FZ); g.add(frown);
  const flat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.08), black); flat.position.set(0, -0.45, FZ); g.add(flat);
  const oh = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), black); oh.position.set(0, -0.5, FZ); oh.scale.set(1, 1.3, 0.4); g.add(oh);
  const cheekM = new THREE.MeshBasicMaterial({ color: 0xff9aa2, transparent: true, opacity: 0.7 });
  const cheeks = [-1.15, 1.15].map(x => { const c = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), cheekM); c.position.set(x, -0.3, FZ - 0.02); g.add(c); return c; });
  // 冷や汗
  const sweat = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshStandardMaterial({ color: 0x8fd0ff, roughness: 0.1, emissive: 0x3a7ab0, emissiveIntensity: 0.5 }));
  sweat.position.set(1.6, 0.5, FZ - 0.1); sweat.scale.set(0.8, 1.3, 0.6); g.add(sweat);
  return { g, mat, eyes, brows, smile, frown, flat, oh, sweat, cheeks };
}
// 表情：neutral / grin / watch / surprise / mutt / komaru
function setMood(c, mood, t) {
  const show = (m, on, s = 1) => m.scale.setScalar(on ? s : 0);
  show(c.smile, mood === 'grin' || mood === 'neutral', mood === 'grin' ? 1.25 : 0.7);
  c.smile.rotation.z = PI + (mood === 'grin' ? 0.18 : 0);
  show(c.frown, mood === 'komaru', 0.8);
  show(c.flat, mood === 'mutt' || mood === 'watch');
  c.oh.scale.set(mood === 'surprise' ? 1 : 0, mood === 'surprise' ? 1.3 : 0, 0.4);
  // 目：にやり＝細く、見る＝下を見る、驚き＝大きく
  const look = mood === 'watch' ? -0.2 : -0.08;
  c.eyes.forEach((e, i) => {
    const sx = mood === 'surprise' ? 1.5 : mood === 'grin' ? 1.3 : 1;
    const sy = mood === 'surprise' ? 1.9 : mood === 'grin' ? 0.35 : mood === 'mutt' ? 0.6 : 1.3;
    e.scale.set(sx, sy, 0.5);
    e.position.y = (mood === 'grin' ? 0.05 : look) + (mood === 'watch' ? 0.03 * Math.sin(t * 9) : 0);
  });
  // 眉：むっ＝内側が下がる、こまる＝外側が下がる
  const bk = mood === 'mutt' ? 1 : mood === 'komaru' ? -1 : 0;
  c.brows.forEach((b, i) => { b.scale.setScalar(bk ? 1 : 0); b.rotation.z = (i ? 1 : -1) * 0.45 * bk; });
  c.sweat.scale.set(mood === 'komaru' ? 0.8 : 0, mood === 'komaru' ? 1.3 : 0, 0.6);
  c.sweat.position.y = 0.5 - (mood === 'komaru' ? 0.3 * ((t * 0.8) % 1) : 0);
  c.cheeks.forEach(ch => ch.scale.setScalar(mood === 'mutt' ? 1.4 : mood === 'grin' ? 1 : 0));
}
function moodAt(t) {
  const d = dayAt(t).n;
  if (d === 1) return t < T.grin1 ? 'neutral' : 'grin';
  if (d === 2) return t < T.grin2 ? 'neutral' : 'grin';
  if (d === 3) return t < T.grin3 ? 'neutral' : 'grin';
  if (d === 4) return t < T.grin4 ? 'neutral' : 'grin';
  if (d === 5) return t < T.watch ? 'neutral' : t < T.open5 + 0.15 ? 'watch' : t < T.mutt ? 'surprise' : 'mutt';
  if (d === 7) return t < T.komaru ? 'neutral' : 'komaru';
  return 'neutral';
}

// ============ 人物 ============
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}

// ============ 家の前 ============
function buildHouse(scene) {
  const wallM = M(0xf2e2c2, { roughness: 0.9 });
  const box = (w, h, d, x, y, z, m, sh = true) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, sh); b.position.set(x, y, z); scene.add(b); return b; };
  // 壁（ドアの穴をあけて3枚）。正面は z = -1.5、高さ 3.9
  box(7, 3.9, 0.5, -0.95 - 3.5, 1.95, -1.75, wallM); box(7, 3.9, 0.5, 0.95 + 3.5, 1.95, -1.75, wallM);
  box(1.9, 0.3, 0.5, 0, 3.75, -1.75, wallM);
  // 屋根のひさし
  const roofM = M(0x5b6b7c, { roughness: 0.7 });
  const roof = box(16, 0.22, 1.4, 0, 4.0, -1.35, roofM); roof.rotation.x = 0.18;
  // 部屋の中（暗い）
  box(1.9, 3.6, 0.1, 0, 1.8, -3.0, new THREE.MeshBasicMaterial({ color: 0x2a2218 }), false);
  box(0.1, 3.6, 1.5, -0.95, 1.8, -2.25, M(0x3a3024), false); box(0.1, 3.6, 1.5, 0.95, 1.8, -2.25, M(0x3a3024), false);
  // ドア枠とドア（左の蝶番で外へ開く）
  const frameM = M(0x6b4a2e, { roughness: 0.6 });
  box(0.16, 3.6, 0.2, -0.95, 1.8, -1.45, frameM); box(0.16, 3.6, 0.2, 0.95, 1.8, -1.45, frameM); box(2.06, 0.16, 0.2, 0, 3.6, -1.45, frameM);
  const hinge = new THREE.Group(); hinge.position.set(-0.87, 0, -1.45); scene.add(hinge);
  const door = mesh(new THREE.BoxGeometry(1.74, 3.5, 0.1), M(0xa0643a, { roughness: 0.55 })); door.position.set(0.87, 1.75, 0); hinge.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.08, 12, 8), M(0xd9b44a, { metalness: 0.8, roughness: 0.3 })); knob.position.set(1.55, 1.7, 0.1); hinge.add(knob);
  // 窓（左）と表札（右）
  box(2.0, 1.6, 0.14, -3.2, 2.2, -1.45, frameM);
  const glass = mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.1, metalness: 0.2 }), false); glass.position.set(-3.2, 2.2, -1.37); scene.add(glass);
  box(0.06, 1.4, 0.16, -3.2, 2.2, -1.38, frameM); box(1.8, 0.06, 0.16, -3.2, 2.2, -1.38, frameM);
  box(0.8, 0.4, 0.06, 2.0, 2.4, -1.47, M(0xffffff));
  box(2.0, 1.6, 0.14, 3.6, 2.2, -1.45, frameM);
  const glass2 = glass.clone(); glass2.position.x = 3.6; scene.add(glass2);
  // 植木鉢（左）
  const pot = mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.6, 20), M(0xc0643a)); pot.position.set(-1.55, 0.3, -1.05); scene.add(pot);
  const leaf = mesh(new THREE.SphereGeometry(0.5, 16, 12), M(0x3f9e4a, { roughness: 0.8 })); leaf.position.set(-1.55, 0.95, -1.05); leaf.scale.y = 1.2; scene.add(leaf);
  // 傘立て（右）
  const stand = mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.85, 20, 1, true), M(0x8a96a8, { metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide })); stand.position.set(1.65, 0.425, -1.05); scene.add(stand);
  const rim = mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 24), M(0x6d7888, { metalness: 0.5 })); rim.rotation.x = PI / 2; rim.position.set(1.65, 0.85, -1.05); scene.add(rim);
  // 地面：玄関の石、歩道、車道
  const step = box(2.4, 0.12, 0.9, 0, 0.06, -1.0, M(0x9a9a96, { roughness: 0.8 }));
  const walkT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#b6b8bc'; g.fillRect(0, 0, w, h); g.fillStyle = '#a0a3a8'; g.fillRect(0, 0, w, 3); g.fillRect(0, 0, 3, h); }, [14, 6]);
  const walk = mesh(new THREE.PlaneGeometry(28, 12), M(0xffffff, { map: walkT, roughness: 0.6 }), false); walk.rotation.x = -PI / 2; walk.position.set(0, 0, 4.5); scene.add(walk);
  const grass = mesh(new THREE.PlaneGeometry(40, 30), M(0x6aa85a, { roughness: 0.9 }), false); grass.rotation.x = -PI / 2; grass.position.set(0, -0.01, -15); scene.add(grass);
  return { hinge, step };
}

// ============ 降る物 ============
// 雨：箱の中に線。h0 で上から順に落ちてくる
const BOX = { x0: -6, x1: 6, z0: -1.3, z1: 7, top: 9 };
function buildRain(scene, N, seed, color, len, speed) {
  const r = rng(seed), base = Array.from({ length: N }, () => [r(), r(), r(), 0.85 + 0.3 * r()]);
  const pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; scene.add(lines);
  // area(u, w) → [x, z]、top は降り始めの高さ
  return (tau, k, area, top) => {
    lines.visible = k > 0.01 && tau >= 0; mat.opacity = 0.8 * k;
    if (!lines.visible) return;
    base.forEach(([u, v, w, sp], i) => {
      const [x, z] = area(u, w);
      let y = top + v * top - speed * sp * tau;
      if (y < 0) y = ((y % top) + top) % top;
      pos.set([x, y, z, x + len * 0.1, y + len, z], i * 6);
    });
    geo.attributes.position.needsUpdate = true;
  };
}
function buildSnow(scene) {
  const N = 700, r = rng(70), base = Array.from({ length: N }, () => [r(), r(), r(), 0.7 + 0.6 * r(), r() * TAU]);
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.5 }), N);
  m.frustumCulled = false; scene.add(m);
  const mx = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  return tau => {
    base.forEach(([u, v, w, sp, ph], i) => {
      if (tau < 0) { m.setMatrixAt(i, Z); return; }
      let y = BOX.top + v * BOX.top - 2.2 * sp * tau;
      if (y < 0) y = ((y % BOX.top) + BOX.top) % BOX.top;
      const x = lerp(BOX.x0, BOX.x1, u) + 0.25 * Math.sin(1.7 * tau + ph), z = lerp(BOX.z0, BOX.z1, w);
      m.setMatrixAt(i, mx.makeTranslation(x, y, z));
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

// ============ 場面 ============
const SHIRT = 0x2f7df6, SHIRT_WET = 0x1a4590, SKIN = 0xffd9b3, PANTS = 0x2b3140;
const SKY = { sun: new THREE.Color(0x6cc0ff), rain: new THREE.Color(0x7d8898), hot: new THREE.Color(0xffc35a), snow: new THREE.Color(0xb4c2d2) };
const rainK = t => { let k = 0; for (const [a, b] of RAIN) k = Math.max(k, sstep(a - 0.2, a + 0.3, t) * (1 - sstep(b - 0.3, b, t))); return k; };

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = SKY.sun.clone();
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.1, 200);
  const sunL = lights(scene, stage, { amb: 0.75, sun: 1.6, pos: [5, 12, 10], range: 9 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const house = buildHouse(scene);

  // 太陽
  const sunM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1a0).multiplyScalar(1.6) });
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), sunM); scene.add(sunBall);
  // 雲
  const cloud = makeCloud(); cloud.g.position.set(0, 5.6, -6); scene.add(cloud.g);

  // 主人公
  const f = makeFigure({ shirt: SHIRT, standing: true }); scene.add(f.g);
  const legs = legPivots(f);
  const bodyMats = [f.body.material, f.armR.children[0].material, f.armL.children[0].material];
  const legMats = legs.map(p => p.children[0].material);
  // 水着と浮き輪
  const trunks = mesh(new THREE.CylinderGeometry(0.53, 0.5, 0.5, 24), M(0x2f7df6)); trunks.position.y = 1.12; f.inner.add(trunks);
  const ringT = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e5484d'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  const ring = mesh(new THREE.TorusGeometry(0.8, 0.26, 16, 40), M(0xffffff, { map: ringT, roughness: 0.35 })); ring.rotation.x = PI / 2; ring.position.y = 1.4; f.inner.add(ring);
  // 電球
  const bulb = new THREE.Group(); bulb.position.y = 4.35; f.inner.add(bulb);
  bulb.add(new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe066).multiplyScalar(1.5) })));
  const bulbBase = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.3, 16), M(0x9aa0a8, { metalness: 0.6 })); bulbBase.position.y = -0.42; bulb.add(bulbBase);

  // 傘：いつもの赤い1本と、6日目の10本
  const umb = makeUmbrella(0xe5484d); scene.add(umb.g);
  const COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x8b5cf6, 0xff7a45, 0x14b8a6, 0xec4899, 0x2f7df6, 0xffd23f, 0x4a5568];
  const ten = COLS.map(c => { const u = makeUmbrella(c); f.inner.add(u.g); return u; });
  // 傘の中の小さな雲
  const mini = new THREE.Group(); mini.position.y = U_LEN - 0.42; umb.g.add(mini);
  const miniM = new THREE.MeshStandardMaterial({ color: 0x8c96a4, roughness: 1, emissive: 0x8c96a4, emissiveIntensity: 0.2 });
  for (const [x, y, z, r] of [[-0.35, 0, 0, 0.3], [0, 0.08, 0.05, 0.36], [0.35, 0, 0, 0.28], [0.05, -0.05, 0.25, 0.26]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), miniM); s.position.set(x, y, z); mini.add(s); }
  const miniEyes = [-0.12, 0.12].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1b1b1b })); e.position.set(x, 0.02, 0.36); mini.add(e); return e; });

  // 水滴（ずぶぬれ・汗）
  const dropM = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.1, transparent: true, opacity: 0.9, emissive: 0x3a7ab0, emissiveIntensity: 0.4 });
  const drops = Array.from({ length: 10 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), dropM); scene.add(d); return d; });

  const updRain = buildRain(scene, 1600, 3, 0xe4eef8, 0.55, 15);
  const updMiniRain = buildRain(scene, 90, 5, 0xbfe0ff, 0.35, 9);
  const updSnow = buildSnow(scene);

  const tmp = V3(), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e0 = new THREE.Euler();
  // 傘の置き方（体の中の位置と向き）
  const P = {
    stand: { p: [1.65, U_LEN + 0.1, -1.05], r: [PI, 0.4, 0.06], world: true },
    arm: { p: [-0.62, 1.55, 0.2], r: [0.15, 0, PI / 2 + 0.22] },
    hand: { p: [0.78, 1.0, 0.2], r: [PI, 0, 0.12] },
    back: { p: [0.15, 0.95, -0.62], r: [0, 0, -0.38] },
    up: { p: [0.6, 1.45, 0.67], r: [0, 0, 0] },
  };
  function placeUmb(a, b, k) {
    // a, b の間を k で補う（どちらも体の中の座標。stand だけ世界の座標なので体に直す）
    const A = toLocal(a), B = toLocal(b);
    umb.g.position.set(lerp(A.p.x, B.p.x, k), lerp(A.p.y, B.p.y, k), lerp(A.p.z, B.p.z, k));
    umb.g.quaternion.copy(A.q).slerp(B.q, k);
  }
  function toLocal(s) {
    const p = V3(...s.p), q = new THREE.Quaternion().setFromEuler(e0.set(...s.r));
    if (s.world) { f.inner.updateWorldMatrix(true, false); f.inner.worldToLocal(p); q.premultiply(q0.copy(f.inner.getWorldQuaternion(q1)).invert()); }
    return { p, q };
  }
  f.inner.add(umb.g);

  function update(t) {
    const day = dayAt(t), d = day.n, tau = t - day.start, nextStart = (DAYS[d] || { start: DUR }).start;
    // 歩く：戸口の中 z=-1.9 から z1 まで
    const wk = clamp((t - day.walk) / day.len, 0, 1), moving = wk > 0 && wk < 1;
    const z = lerp(-1.9, day.z1, sstep(0, 1, wk) * 0.3 + wk * 0.7), dist = (z + 1.9);
    f.g.position.set(0, 0, z); f.g.rotation.y = 0;
    const sw = moving ? 0.65 * Math.sin(dist * 2.6) : 0;
    legs[0].rotation.x = -sw; legs[1].rotation.x = sw;
    f.armL.rotation.set(sw * 0.8, 0, 0); f.armR.rotation.set(-sw * 0.8, 0, 0);
    f.inner.rotation.set(0, 0, 0); f.inner.position.y = moving ? 0.06 * Math.abs(Math.sin(dist * 2.6)) : 0;
    f.head.rotation.set(0, 0, 0);
    house.hinge.rotation.y = -1.45 * sstep(day.start, day.start + 0.3, t);

    // 空・雲・太陽
    const rk = rainK(t), hot = d === 6 ? sstep(T.d6, T.d6 + 0.5, t) : 0, snowy = d === 7 ? sstep(T.komaru - 0.2, T.snow, t) : 0;
    scene.background.copy(SKY.sun).lerp(SKY.rain, rk).lerp(SKY.hot, hot).lerp(SKY.snow, snowy);
    sunL.intensity = lerp(1.6, 0.7, Math.max(rk, snowy)) + 0.9 * hot; hemi.intensity = lerp(0.75, 0.6, rk) + 0.25 * hot;
    sunL.color.setHex(hot > 0.5 ? 0xffd9a0 : 0xfff2dd);
    const sunVis = 1 - Math.max(rk, snowy);
    if (d === 6) { sunBall.position.set(0, 6.6, -9); sunBall.scale.setScalar(lerp(1.2, 2.6, hot) * (1 + 0.04 * Math.sin(t * 6))); }
    else { sunBall.position.set(3.6, 7.6, -9); sunBall.scale.setScalar(1.0 * sunVis); }
    cloud.g.visible = d !== 6;
    cloud.mat.color.setHex(0xffffff).lerp(new THREE.Color(0x7f8896), Math.max(rk, snowy * 0.5));
    cloud.mat.emissiveIntensity = lerp(0.25, 0.05, rk);
    cloud.g.position.set(0.05 * Math.sin(t * 0.9), 5.6 + 0.08 * Math.sin(t * 1.7), -6);
    cloud.g.rotation.z = 0.03 * Math.sin(t * 1.3);
    setMood(cloud, moodAt(t), t);

    // 服の色
    const wet = (d === 2 && t > T.rain2 + 0.4) || (d === 4 && t > T.rain4 + 0.4) || (d === 5 && t > T.sad5);
    const swim = d === 7;
    bodyMats.forEach(m => m.color.setHex(swim ? SKIN : wet ? SHIRT_WET : SHIRT));
    legMats.forEach(m => m.color.setHex(swim ? SKIN : PANTS));
    trunks.visible = ring.visible = swim;

    // 表情
    let ex = 1, ey = 1, mx = 1, my = 0.5;
    if (wet) { ex = 1.1; ey = 0.35; mx = 1.3; my = 0.3; f.inner.rotation.x = 0.12; f.head.rotation.x = 0.15; }
    if (d === 1 || d === 3) { ey = 0.75; mx = 1.4; my = 0.3; } // 傘がじゃま
    if (d === 5 && t >= T.doya && t < T.sad5) { ex = 1.4; ey = 0.28; mx = 2.6; my = 0.9; f.head.rotation.x = -0.18; }
    if (d === 5 && t < T.walk5) { f.head.rotation.z = 0.15 * sstep(T.d5, T.bulb, t); }
    if (d === 6) { const fl = sstep(T.flip6, T.flip6 + 0.1, t); ex = lerp(1.2, 1.6, fl); ey = lerp(0.3, 1.6, fl); mx = lerp(1.3, 1, fl); my = lerp(1.2, 2.0, fl); }
    if (swim) { const fl = sstep(T.flat7, T.flat7 + 0.1, t); ex = lerp(1, 2.2, fl); ey = lerp(1.1, 0.16, fl); mx = lerp(1.6, 1.6, fl); my = lerp(0.6, 0.22, fl); }
    f.eyes.forEach(e => e.scale.set(ex, ey, 1)); f.mouth.scale.set(mx, my, 0.4);

    // 電球
    const bk = d === 5 ? clamp((t - T.bulb) / 0.12, 0, 1) * (1 + 0.4 * Math.exp(-(t - T.bulb) * 10)) * (1 - sstep(T.walk5 - 0.15, T.walk5, t)) : 0;
    bulb.scale.setScalar(t >= T.bulb ? bk : 0);

    // 傘
    umb.g.visible = d !== 6;
    mini.scale.setScalar(0);
    let open = 0;
    if (day.umb === 'stand' || day.umb === 'none') placeUmb(P.stand, P.stand, 0);
    else if (day.umb === 'arm') { placeUmb(P.arm, P.arm, 0); f.armL.rotation.set(0.1, 0, -0.25); }
    else if (day.umb === 'back') {
      if (t < T.hide) { placeUmb(P.hand, P.hand, 0); f.armR.rotation.set(-0.15, 0, 0.1); }
      else if (t < T.open5) { placeUmb(P.hand, P.back, sstep(T.hide, T.hide + 0.3, t)); f.armR.rotation.set(0.6 * sstep(T.hide, T.hide + 0.3, t), 0, 0.1); }
      else {
        placeUmb(P.back, P.up, sstep(T.open5, T.open5 + 0.2, t)); open = sstep(T.open5 + 0.1, T.open5 + 0.3, t);
        f.armR.rotation.set(lerp(0.6, -0.9, sstep(T.open5, T.open5 + 0.2, t)), 0, 0);
      }
      const mk = clamp((t - T.mini) / 0.25, 0, 1);
      mini.scale.setScalar(mk * (1 + 0.3 * Math.exp(-(t - T.mini) * 8)) * (t >= T.mini ? 1 : 0));
    }
    canopyScale(open, umb.can.scale);

    // 6日目：10本
    ten.forEach((u, i) => {
      u.g.visible = d === 6;
      if (d !== 6) return;
      const k = i / (ten.length - 1), ok = sstep(T.open6, T.open6 + 0.25, t), fl = sstep(T.flip6, T.flip6 + 0.15, t);
      // かつぐ：右肩から扇形 → 開く：頭の上で花束のように → 裏返る
      u.g.position.set(lerp(0.75, 0.45, ok), lerp(1.95, 2.1, ok), lerp(0.25, 0.4, ok) - 0.02 * i);
      const rz = lerp(lerp(0.45, -1.0, k), lerp(0.85, -0.85, k), ok) - 0.35 * fl + 0.06 * fl * Math.sin(t * 13 + i);
      u.g.rotation.set(lerp(-0.45, -0.15 + 0.12 * Math.sin(i * 2.1), ok), 0.3 * i, rz);
      canopyScale(0.72 * ok, u.can.scale, fl);
    });
    if (d === 6) f.armR.rotation.set(lerp(-0.5, -2.9, sstep(T.open6, T.open6 + 0.25, t)), 0, 0);
    if (d === 6 && t > T.flip6) f.inner.rotation.z = -0.08 * sstep(T.flip6, T.flip6 + 0.2, t);

    // 降る物
    scene.updateMatrixWorld(true);
    const rainStart = RAIN.find(([a, b]) => t >= a - 0.2 && t < b) || [0, 0];
    updRain(t - rainStart[0], rk, (u, w) => [lerp(BOX.x0, BOX.x1, u), lerp(BOX.z0, BOX.z1, w)], BOX.top);
    umb.g.getWorldPosition(tmp);
    const miniOn = d === 5 && t >= T.minirain;
    const top = tmp.y + U_LEN - 0.5;
    const cx = tmp.x, cz = tmp.z;
    updMiniRain(t - T.minirain, miniOn ? 1 : 0, (u, w) => { const a = u * TAU, r = 1.15 * Math.sqrt(w); return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; }, Math.max(0.5, top));
    updSnow(d === 7 ? t - T.snow : -1);

    // 水滴：ぬれている間は頭からしたたる、6日目は汗が飛ぶ
    f.head.getWorldPosition(tmp);
    const sweat = d === 6 && t > T.sweat;
    drops.forEach((dr, i) => {
      const k = ((t * 1.5 + i / drops.length) % 1 + 1) % 1, ang = i * 2.4;
      dr.visible = wet || sweat;
      if (sweat) { const s = i % 2 ? 1 : -1; dr.position.set(tmp.x + s * (0.55 + 1.2 * k), tmp.y + 0.3 + 1.2 * k - 2.6 * k * k, tmp.z + 0.2); dr.scale.set(1.2, 1.6, 1.2).multiplyScalar(1 - 0.4 * k); }
      else { dr.position.set(tmp.x + 0.55 * Math.cos(ang), tmp.y - 0.1 - 2.4 * k * k, tmp.z + 0.55 * Math.sin(ang) + 0.1); dr.scale.set(1, 1.5, 1).multiplyScalar(1 - 0.5 * k); }
    });

    // カメラ：日ごとに少しずつ寄る
    const push = sstep(day.start, nextStart, t);
    scene.updateMatrixWorld(true); { const bad = []; scene.traverse(o => { if (o.matrixWorld.elements.some(v => !isFinite(v))) bad.push(o.type + ':' + (o.geometry?.type || '')); if (o.isInstancedMesh && o.instanceMatrix.array.some(v => !isFinite(v))) bad.push('inst:' + o.geometry.type); if (o.isLineSegments && o.geometry.attributes.position.array.some(v => !isFinite(v))) bad.push('line'); }); if (bad.length) throw new Error('NAN ' + t + ' ' + bad.slice(0, 5).join(',')); }
    cam.position.set(0, 2.6, 11.6 - 0.6 * push); cam.lookAt(0, 2.1 + 0.05 * push, 1.5);
  }
  const samples = t => (t > T.flip6 - 0.2 && t < T.d7 ? 16 : 8);
  const bloom = t => (dayAt(t).n === 6 ? 0.55 : t > T.bulb && t < T.walk5 ? 0.45 : 0.22);
  return { scene, cam, update, samples, bloom };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  ui.el.title.style.fontSize = '84px';
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '傘を<b style="font-size:94px">持っていない日だけ</b><br><span style="font-size:112px">雨が降る</span>', { from: 0, to: T.titleEnd });
    ui.header(t, '傘を持っていない日だけ雨が降る', { from: T.titleEnd, to: DUR });
    if (t >= T.titleEnd) { const d = dayAt(t); ui.counter(t, { pill: `${d.n}日目`, popAt: Math.max(d.start, T.titleEnd) }); }
    for (const d of DAYS.slice(1)) ui.flash(t, d.start, { pre: 0.06, post: 0.25 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
