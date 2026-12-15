// 106 サンタ、不在票を入れる
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, T } = TL;
export const meta = { title: 'サンタ、不在票を入れる', duration: DUR, fps: FPS };

// ============ 小物 ============
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
function box(w, h, d, mat, x, y, z, parent, sh = true) { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, sh); m.position.set(x, y, z); parent.add(m); return m; }
const JP = px => `bold ${px}px "Noto Sans CJK JP"`;
// 区間 [a,b] で 0→1 になり、[c,d] で 1→0 に戻る
const win = (t, a, b, c, d) => sstep(a, b, t) * (1 - sstep(c, d, t));
const tmpV = V3();
const worldOf = o => o.getWorldPosition(V3());

// 立ち姿の人物の脚を、腰を軸に振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// 手の先の位置を取る目印
function handAnchor(arm) { const o = new THREE.Object3D(); o.position.set(0, -0.95, 0.06); arm.add(o); return o; }
// 腰から上を前へ倒す（脚はまっすぐのまま。腰の高さは 1.0）
function lean(p, a) { p.inner.rotation.x = a; p.inner.position.set(0, 1 - Math.cos(a), -Math.sin(a)); for (const l of p.legs) l.rotation.x = -a; }
// 歩く：脚と腕を振る
function walkPose(p, phase, amp = 0.55) { const s = Math.sin(phase); p.legs[0].rotation.x = amp * s; p.legs[1].rotation.x = -amp * s; }

// サンタ：赤い服、白いひげ、赤い帽子、黒い長靴、白い手袋、背中に白い袋
function makeSanta({ bag = true } = {}) {
  const f = makeFigure({ shirt: 0xd42a2a, standing: true });
  const legs = legPivots(f);
  const red = M(0xb81f24), white = M(0xffffff, { roughness: 0.9 }), black = M(0x1a1a1a, { roughness: 0.5 });
  for (const p of legs) { p.children[0].material = red; box(0.4, 0.34, 0.58, black, 0, -0.86, 0.08, p); }
  for (const a of [f.armR, f.armL]) a.children[1].material = white;
  const beard = mesh(new THREE.SphereGeometry(0.42, 24, 16), white); beard.position.set(0, -0.4, 0.27); beard.scale.set(1.05, 0.95, 0.62); f.head.add(beard);
  for (const s of [-1, 1]) { const mu = mesh(new THREE.CapsuleGeometry(0.075, 0.2, 4, 8), white, false); mu.rotation.z = s * 1.25; mu.position.set(s * 0.14, -0.13, 0.5); f.head.add(mu); }
  const hat = new THREE.Group(); hat.position.y = 0.3; f.head.add(hat);
  const cone = mesh(new THREE.ConeGeometry(0.5, 0.95, 24), M(0xd42a2a)); cone.position.set(0, 0.45, -0.05); cone.rotation.x = -0.35; hat.add(cone);
  const brim = mesh(new THREE.TorusGeometry(0.5, 0.11, 12, 32), white); brim.rotation.x = Math.PI / 2; hat.add(brim);
  const pom = mesh(new THREE.SphereGeometry(0.15, 16, 12), white); pom.position.set(0, 0.9, -0.21); hat.add(pom);
  const belt = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.17, 32), black); belt.position.y = 1.25; f.inner.add(belt);
  box(0.24, 0.2, 0.06, M(0xf5c542, { metalness: 0.6, roughness: 0.3 }), 0, 1.25, 0.53, f.inner, false);
  const trim = mesh(new THREE.TorusGeometry(0.42, 0.09, 10, 32), white); trim.rotation.x = Math.PI / 2; trim.position.y = 0.95; f.inner.add(trim);
  box(0.16, 0.85, 0.06, white, 0, 1.75, 0.49, f.inner, false);
  const sack = new THREE.Group(); f.inner.add(sack); sack.visible = bag;
  const sb = mesh(new THREE.SphereGeometry(0.72, 24, 16), M(0xf2efe6, { roughness: 0.95 })); sb.scale.set(1, 1.15, 0.85); sb.position.set(0, 1.85, -0.85); sack.add(sb);
  const neck = mesh(new THREE.CylinderGeometry(0.12, 0.25, 0.35, 16), M(0xf2efe6, { roughness: 0.95 })); neck.position.set(0, 2.75, -0.85); sack.add(neck);
  const tie = mesh(new THREE.TorusGeometry(0.14, 0.04, 8, 16), M(0xc9a227)); tie.rotation.x = Math.PI / 2; tie.position.set(0, 2.7, -0.85); sack.add(tie);
  return { ...f, legs, sack, handR: handAnchor(f.armR), handL: handAnchor(f.armL) };
}
// 子ども：水色のパジャマ、茶色の髪。0.78倍
function makeChild() {
  const f = makeFigure({ shirt: 0x8ec5ff, standing: true });
  const legs = legPivots(f); for (const p of legs) p.children[0].material = M(0x8ec5ff);
  const hairM = M(0x3a2a1e, { roughness: 0.8 });
  const hair = mesh(new THREE.SphereGeometry(0.58, 24, 12, 0, TAU, 0, Math.PI / 2), hairM); hair.rotation.x = -0.35; hair.position.y = 0.04; f.head.add(hair);
  const back = mesh(new THREE.SphereGeometry(0.56, 24, 16), hairM); back.position.set(0, 0.05, -0.12); back.scale.set(1, 0.9, 0.9); f.head.add(back);
  // ボタン
  for (const y of [1.45, 1.75, 2.05]) { const b = mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xffffff), false); b.position.set(0, y, 0.5); f.inner.add(b); }
  f.g.scale.setScalar(0.78);
  for (const e of f.eyes) e.scale.set(1.1, 0.45, 1); // 落ち着いた目（泣かない）
  return { ...f, legs, handR: handAnchor(f.armR), handL: handAnchor(f.armL) };
}
// トナカイ：+x 向き
function makeReindeer() {
  const g = new THREE.Group(), fur = M(0x8b5a2b, { roughness: 0.9 }), dark = M(0x4a2f17), light = M(0xe8d9c0);
  const body = mesh(new THREE.CapsuleGeometry(0.36, 0.95, 6, 16), fur); body.rotation.z = Math.PI / 2; body.position.y = 1.25; g.add(body);
  for (const [x, z] of [[0.45, 0.18], [0.45, -0.18], [-0.45, 0.18], [-0.45, -0.18]]) { const l = mesh(new THREE.CylinderGeometry(0.08, 0.07, 1.0, 10), fur); l.position.set(x, 0.5, z); g.add(l); const h = box(0.17, 0.1, 0.17, dark, x, 0.05, z, g); h.castShadow = false; }
  const neck = mesh(new THREE.CylinderGeometry(0.17, 0.24, 0.8, 12), fur); neck.position.set(0.75, 1.65, 0); neck.rotation.z = -0.6; g.add(neck);
  const head = mesh(new THREE.CapsuleGeometry(0.2, 0.35, 6, 12), fur); head.rotation.z = Math.PI / 2 - 0.25; head.position.set(1.12, 2.0, 0); g.add(head);
  const nose = mesh(new THREE.SphereGeometry(0.09, 12, 8), M(0x111111)); nose.position.set(1.42, 1.93, 0); g.add(nose);
  for (const z of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(1.2, 2.12, z * 1.25); g.add(e); }
  for (const s of [-1, 1]) {
    const a = new THREE.Group(); a.position.set(1.0, 2.2, s * 0.12); a.rotation.x = -s * 0.5; g.add(a);
    const m = mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.7, 6), light); m.position.y = 0.35; a.add(m);
    for (const [y, r] of [[0.3, 0.9], [0.55, -0.8]]) { const b = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.32, 6), light); b.position.set(0.08 * Math.sign(r), y + 0.12, 0); b.rotation.z = -r; a.add(b); }
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.2, 8), fur); ear.position.set(0.95, 2.12, s * 0.22); ear.rotation.x = -s * 1.2; g.add(ear);
  }
  const tail = mesh(new THREE.SphereGeometry(0.1, 8, 6), M(0xf5f0e6)); tail.position.set(-0.85, 1.4, 0); g.add(tail);
  const strap = mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 24), M(0xc62828)); strap.rotation.y = Math.PI / 2; strap.position.set(0.3, 1.25, 0); g.add(strap);
  const bell = mesh(new THREE.SphereGeometry(0.08, 12, 8), M(0xf5c542, { metalness: 0.7, roughness: 0.3 })); bell.position.set(0.3, 0.85, 0); g.add(bell);
  return g;
}
// そり：+x 向き
function makeSleigh() {
  const g = new THREE.Group(), red = M(0xc62828, { roughness: 0.4 }), gold = M(0xf5c542, { metalness: 0.7, roughness: 0.3 });
  const b = mesh(new RoundedBoxGeometry(2.4, 0.8, 1.3, 4, 0.15), red); b.position.y = 0.85; g.add(b);
  const back = mesh(new RoundedBoxGeometry(0.4, 1.1, 1.3, 4, 0.15), red); back.position.set(-1.1, 1.3, 0); g.add(back);
  const front = mesh(new THREE.TorusGeometry(0.4, 0.12, 10, 20, Math.PI), red); front.position.set(1.15, 1.05, 0); front.rotation.z = -Math.PI / 2; front.scale.z = 5; g.add(front);
  for (const z of [-0.55, 0.55]) {
    box(2.8, 0.07, 0.08, gold, 0, 0.1, z, g);
    const c = mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 16, Math.PI), gold); c.position.set(1.4, 0.38, z); c.rotation.z = -Math.PI / 2; g.add(c);
    for (const x of [-0.8, 0.6]) box(0.06, 0.45, 0.06, gold, x, 0.32, z, g);
  }
  box(2.42, 0.08, 1.32, gold, 0, 1.2, 0, g, false);
  // 積んだプレゼント
  for (const [x, c] of [[-0.4, 0x2f7df6], [0.25, 0x22b573]]) { box(0.55, 0.5, 0.55, M(c), x, 1.45, 0, g); box(0.57, 0.52, 0.1, M(0xf5c542), x, 1.45, 0, g, false); }
  return g;
}
// 白い紙（不在票）
function makeSlipMesh() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshStandardMaterial({ color: 0xffffff, map: slipTex(), roughness: 0.8, side: THREE.DoubleSide }));
  return m;
}
let _slipTex = null;
function slipTex() {
  if (_slipTex) return _slipTex;
  _slipTex = canvasTex(768, 1024, (g, w, h) => {
    g.fillStyle = '#fffdf4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e4572e'; g.fillRect(0, 0, w, 190);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = JP(100); g.fillText('ご不在連絡票', w / 2, 100);
    g.textAlign = 'left';
    const rows = [['お届け物：', 'プレゼント', 80], ['差出人：', 'サンタ', 104], ['保管期限：', '12月25日', 80]];
    rows.forEach(([a, b, fs], i) => {
      const y = 360 + i * 230;
      g.fillStyle = '#222222'; g.font = JP(60); g.fillText(a, 44, y);
      const wa = g.measureText(a).width;
      g.fillStyle = '#1f3fae'; g.font = JP(fs); g.fillText(b, 44 + wa, y);
      g.fillStyle = '#c9c2b0'; g.fillRect(40, y + 75, w - 80, 5);
    });
    g.strokeStyle = '#e4572e'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  });
  return _slipTex;
}
function signTex(lines, w = 512, h = 384) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#111111';
    const fs = lines.length > 1 ? 120 : 132;
    lines.forEach((s, i) => { g.font = JP(fs); const k = Math.min(1, (w * 0.9) / g.measureText(s).width); g.font = JP(Math.floor(fs * k)); g.fillText(s, w / 2, h / 2 + (i - (lines.length - 1) / 2) * fs * 1.15); });
  });
}
function textSprite(text, color, w = 256, h = 128) {
  const tex = canvasTex(w, h, (g) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = JP(h * 0.7); g.lineWidth = 12; g.strokeStyle = '#0b1430'; g.strokeText(text, w / 2, h / 2); g.fillStyle = color; g.fillText(text, w / 2, h / 2); });
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
}

// 降る雪。位置は時刻 t だけで決まる
function makeSnow(scene, n, seed, [x0, x1], [y0, y1], [z0, z1], size = 0.09) {
  const r = rng(seed), base = [];
  for (let i = 0; i < n; i++) base.push([lerp(x0, x1, r()), r() * (y1 - y0), lerp(z0, z1, r()), 0.7 + 0.6 * r(), r() * TAU]);
  const pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const tex = canvasTex(32, 32, (g) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
  const p = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: tex, transparent: true, depthWrite: false, color: 0xffffff })); p.frustumCulled = false; scene.add(p);
  const H = y1 - y0;
  return t => { base.forEach(([x, y, z, v, ph], i) => { pos[i * 3] = x + 0.3 * Math.sin(t * 0.8 + ph); pos[i * 3 + 1] = y0 + ((((y - v * t) % H) + H) % H); pos[i * 3 + 2] = z; }); geo.attributes.position.needsUpdate = true; };
}
// 夜の場面の土台：空・雪の地面・月明かり
function nightBase(stage, { fov = 45 } = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1838); scene.fog = new THREE.Fog(0x0d1838, 30, 90);
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.55, sun: 0.9, pos: [-6, 14, 10], range: 14, env: 0.25 }); sun.color.set(0xa9bfff);
  scene.add(new THREE.AmbientLight(0x6a80c0, 0.5));
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0xdfe8f8, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 32, 16), glowM(0xfff4c8, 1.3)); moon.position.set(-22, 34, -70); scene.add(moon);
  return { scene, cam };
}
// 屋根と窓の少ない、遠くの家（夜は窓が暗い）
function farHouse(scene, x, z, col, night) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  box(7, 4.5, 6, M(col, { roughness: 0.9 }), 0, 2.25, 0, g);
  for (const s of [-1, 1]) { const r = box(7.6, 0.25, 3.7, M(night ? 0x2a3550 : 0x6b4a3a), 0, 5.2, s * 1.55, g); r.rotation.x = s * 0.55; }
  const snowR = box(7.6, 0.08, 0.6, M(0xffffff), 0, 6.1, 0, g, false);
  for (const xx of [-1.8, 1.8]) box(1.2, 1.0, 0.1, night ? new THREE.MeshBasicMaterial({ color: 0x0a1020 }) : M(0x9cc8e8), xx, 2.8, 3.02, g, false);
  return g;
}

// 1軒目の家（陸屋根の2階建て）。正面は z=4、玄関は x=3.0、インターホンとポストは x=1.55
const DOOR_X = 3.0, FRONT = 4.0, BELL = V3(1.55, 2.6, 4.06), SLOT = V3(1.55, 1.62, 4.32);
function makeHouse(scene, night) {
  const g = new THREE.Group(); scene.add(g);
  const wallM = M(0xeae3d6, { roughness: 0.9 }), trimM = M(0x5b616b, { roughness: 0.7 }), metal = M(0xb9bec6, { metalness: 0.4, roughness: 0.4 });
  box(10, 7.4, 8, wallM, 0, 3.7, 0, g);
  box(10.3, 0.5, 0.3, trimM, 0, 7.65, 4.0, g); box(10.3, 0.5, 0.3, trimM, 0, 7.65, -4.0, g);
  box(0.3, 0.5, 8.3, trimM, 5.0, 7.65, 0, g); box(0.3, 0.5, 8.3, trimM, -5.0, 7.65, 0, g);
  box(10.1, 0.14, 8.1, trimM, 0, 3.75, 0, g);
  if (night) { const s = box(9.7, 0.06, 7.7, M(0xf4f8ff), 0, 7.43, 0, g, false); s.receiveShadow = true; }
  const glassM = night ? new THREE.MeshBasicMaterial({ color: 0x0a1020 }) : M(0x9cc8e8, { roughness: 0.1, metalness: 0.3 });
  const win = (x, y, w, h) => { box(w + 0.2, h + 0.2, 0.1, metal, x, y, FRONT + 0.02, g, false); box(w, h, 0.1, glassM, x, y, FRONT + 0.06, g, false); box(0.08, h, 0.12, metal, x, y, FRONT + 0.07, g, false); };
  win(-2.6, 1.9, 2.8, 1.7); win(-2.6, 5.6, 1.8, 1.3); win(DOOR_X, 5.6, 1.6, 1.3);
  // 玄関：枠、奥の暗がり、扉（右端を軸に外へ開く）、取っ手、庇、明かり、段
  box(1.8, 3.95, 0.14, M(0x3a3330), DOOR_X, 1.97, FRONT + 0.03, g, false);
  box(1.5, 3.6, 0.05, new THREE.MeshBasicMaterial({ color: 0x2a2018 }), DOOR_X, 1.8, FRONT + 0.1, g, false);
  const door = new THREE.Group(); door.position.set(DOOR_X + 0.75, 0, FRONT + 0.16); g.add(door);
  box(1.5, 3.6, 0.1, M(0x7a5536, { roughness: 0.6 }), -0.75, 1.8, 0, door);
  for (const y of [0.9, 2.7]) box(1.2, 0.04, 0.02, M(0x5e3f26), -0.75, y, 0.06, door, false);
  box(0.08, 0.5, 0.1, M(0xd4b26a, { metalness: 0.7, roughness: 0.3 }), -1.32, 1.8, 0.1, door, false);
  box(2.6, 0.12, 1.3, trimM, DOOR_X, 4.1, FRONT + 0.65, g);
  const lamp = box(0.4, 0.2, 0.25, glowM(0xffd08a, night ? 1.6 : 0.9), DOOR_X, 3.95, FRONT + 0.3, g, false);
  box(2.4, 0.2, 0.8, M(0xa9adb3), DOOR_X, 0.1, FRONT + 0.4, g);
  // インターホン
  box(0.34, 0.46, 0.08, M(0x2c2f35), BELL.x, BELL.y, FRONT + 0.04, g, false);
  const btn = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), glowM(0x9ad0ff, night ? 1.4 : 0.8)); btn.position.set(BELL.x, BELL.y - 0.1, FRONT + 0.085); g.add(btn);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshBasicMaterial({ color: 0x000000 })); lens.position.set(BELL.x, BELL.y + 0.1, FRONT + 0.085); g.add(lens);
  // ポスト（紺の箱、上に投入口）
  box(0.7, 0.55, 0.3, M(0x2f4f6f, { roughness: 0.5 }), SLOT.x, 1.45, FRONT + 0.15, g);
  box(0.46, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: 0x050505 }), SLOT.x, 1.6, FRONT + 0.31, g, false);
  // 道
  const path = mesh(new THREE.PlaneGeometry(2.4, 10), M(night ? 0x8d96a8 : 0x9a9ea5, { roughness: 1 }), false); path.rotation.x = -Math.PI / 2; path.position.set(DOOR_X, 0.01, FRONT + 5); g.add(path);
  if (night) { const L = new THREE.PointLight(0xffc070, 9, 9, 1.4); L.position.set(DOOR_X - 0.6, 3.6, FRONT + 1.4); g.add(L); }
  return { g, door, btn };
}
// 街灯
function streetLight(scene, x, z, on) {
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 10), M(0x50555e)); pole.position.set(x, 3, z); scene.add(pole);
  const arm = box(0.9, 0.08, 0.08, M(0x50555e), x + 0.4, 5.95, z, scene);
  const lamp = box(0.5, 0.15, 0.3, glowM(0xffe2a8, on ? 2.0 : 0.7), x + 0.8, 5.85, z, scene, false);
  if (on) { const L = new THREE.PointLight(0xffd59a, 14, 14, 1.3); L.position.set(x + 0.8, 5.5, z); scene.add(L); }
}

// ============ 場面1：1軒目（夜） ============
function buildNight1(stage) {
  const { scene, cam } = nightBase(stage);
  const house = makeHouse(scene, true);
  farHouse(scene, -13, -6, 0xb8b0a0, true); farHouse(scene, 13.5, -7, 0xa9b3ba, true); farHouse(scene, 1, -22, 0xbab0a8, true);
  streetLight(scene, -5.2, 7.2, true);
  const updSnow = makeSnow(scene, 700, 3, [-12, 12], [0, 16], [-4, 15]);
  const sleigh = makeSleigh(); sleigh.position.set(-2.9, 7.4, -0.6); scene.add(sleigh);
  for (const z of [-1.3, 0.1]) { const r = makeReindeer(); r.position.set(0.1, 7.4, z - 0.3); scene.add(r); }
  const santa = makeSanta(); scene.add(santa.g);
  const zzz = textSprite('Zzz', '#cfe0ff'); scene.add(zzz);
  // 書く紙とペン
  const slip = makeSlipMesh(); scene.add(slip);
  const pen = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.3, 8), M(0x222222), false); pen.position.set(0, -0.98, 0.15); pen.rotation.x = 1.2; santa.armR.add(pen);
  // ため息の白い息
  const puffM = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const puffs = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), puffM()); scene.add(m); return m; });

  const ROOF = V3(2.3, 7.4, 1.8), LAND = V3(0.4, 0, 6.3), STAND = V3(0.55, 0, 5.05);
  const FACE_BELL = 2.55, FACE_CAM = 0.6;
  function update(t) {
    // 位置
    let p = ROOF.clone(), rotY = 0;
    if (t >= T.jump && t < T.land) {
      const k = (t - T.jump) / (T.land - T.jump);
      p.lerpVectors(ROOF, LAND, k); p.y = lerp(ROOF.y, 0, k * k) + 1.6 * Math.sin(Math.PI * k) * (1 - k);
      rotY = lerp(0, 0.6, k);
    } else if (t >= T.land) {
      const k = sstep(T.walk0, T.walk1, t);
      p.lerpVectors(LAND, STAND, k);
      rotY = t < T.walk0 ? 0.6 : lerp(Math.PI - 0.2, FACE_BELL, sstep(T.walk1 - 0.2, T.walk1, t));
      if (t < T.walk1) rotY = lerp(0.6, Math.PI - 0.2, sstep(T.walk0, T.walk0 + 0.2, t));
      // ため息で手前を向き、書き終えたらポストへ戻る
      rotY = lerp(rotY, FACE_CAM, sstep(T.sigh - 0.3, T.sigh - 0.05, t) * (1 - sstep(T.write1, T.post0 + 0.05, t)));
    }
    santa.g.position.copy(p); santa.g.rotation.y = rotY;
    walkPose(santa, TAU * 1.6 * (t - T.walk0), t >= T.walk0 && t < T.walk1 ? 0.6 : 0);
    // 着地でつぶれる
    santa.inner.scale.y = 1 - 0.15 * bump(t, T.land + 0.05, 0.12);
    // 見回す
    santa.head.rotation.y = t < T.jump ? 0.9 * Math.sin(TAU * (t - T.look0) / 1.8) * win(t, T.look0, T.look0 + 0.2, T.look1 - 0.2, T.look1) : 0;
    // ため息：肩を落とす
    const sighK = bump(t, T.sigh + 0.25, 0.35);
    santa.head.rotation.x = 0.25 * sighK + 0.3 * win(t, T.write0, T.write0 + 0.1, T.write1, T.write1 + 0.1);
    santa.inner.rotation.x = 0.08 * sighK;
    // 腕
    let aL = 0, aR = 0;
    aL = -1.35 * (bump(t, T.ping1, 0.35) + bump(t, T.ping2, 0.35));
    const writing = win(t, T.write0 - 0.15, T.write0, T.write1, T.write1 + 0.1);
    aL += -1.1 * writing; aR = (-1.0 + 0.12 * Math.sin(TAU * 4 * t)) * writing;
    santa.armR.rotation.z = 0.35 * writing; santa.armL.rotation.z = -0.25 * writing;
    const posting = win(t, T.post0, T.post0 + 0.2, T.katan1 + 0.1, T.katan1 + 0.3);
    aL += -0.75 * posting;
    santa.armL.rotation.x = aL; santa.armR.rotation.x = aR;
    pen.visible = writing > 0.5;
    santa.g.updateMatrixWorld(true);
    // 紙：書く間は左手、投入口へ入って消える
    const hl = worldOf(santa.handL);
    if (t < T.write0 - 0.15 || t >= T.katan1) slip.scale.setScalar(0);
    else {
      slip.scale.setScalar(1);
      const k = sstep(T.post0 + 0.15, T.katan1, t);
      slip.position.lerpVectors(hl.add(V3(0, 0.1, 0)), SLOT.clone().add(V3(0, 0.1, 0)), k);
      slip.lookAt(cam.position); slip.rotation.z += 0.0;
      if (k > 0) { slip.rotation.set(-Math.PI / 2 * k * 0.9, 0, 0); slip.position.y -= 0.25 * sstep(0.7, 1, k); }
    }
    // 白い息
    const mouth = worldOf(santa.head).add(V3(0, -0.25, 0));
    const dir = cam.position.clone().sub(mouth).setY(0).normalize();
    puffs.forEach((m, i) => {
      const k = (t - T.sigh - i * 0.1) / 0.9;
      if (k < 0 || k > 1) { m.scale.setScalar(0); return; }
      m.scale.setScalar(lerp(0.12, 0.45, k)); m.material.opacity = 0.75 * (1 - k);
      m.position.copy(mouth).addScaledVector(dir, 0.4 + 1.3 * k).add(V3(0, 0.3 * k, 0));
    });
    // Zzz（2階の窓）
    zzz.position.set(DOOR_X - 1.3, 6.7 + 0.15 * Math.sin(TAU * 0.7 * t), FRONT + 0.4); zzz.scale.set(1.6, 0.8, 1);
    zzz.material.opacity = 0.75 + 0.25 * Math.sin(TAU * 0.7 * t);
    updSnow(t);
    // カメラ：屋根 → 玄関
    const k = sstep(2.7, 3.5, t);
    const c1 = V3(-0.2, lerp(12.8, 12.3, sstep(0, 2.7, t)), lerp(16, 14.8, sstep(0, 2.7, t))), l1 = V3(-0.2, 8.6, 0);
    const c2 = V3(lerp(5.4, 5.0, sstep(3.5, T.slip, t)), 4.3, lerp(16.0, 15.0, sstep(3.5, T.slip, t))), l2 = V3(1.3, 3.6, 4);
    cam.position.lerpVectors(c1, c2, k); cam.lookAt(tmpV.lerpVectors(l1, l2, k));
  }
  const anchors = { santa: () => worldOf(santa.head).add(V3(0, 1.3, 0)) };
  return { scene, cam, update, samples: t => (t > T.jump - 0.1 && t < T.land + 0.2 ? 12 : t > 2.6 && t < 3.6 ? 8 : 4), bloom: () => 0.35, anchors };
}

// ============ 場面2：不在票に寄る ============
function buildSlip(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1838);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 1.2));
  const slip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.267), new THREE.MeshBasicMaterial({ map: slipTex() })); slip.rotation.z = -0.04; scene.add(slip);
  // サンタの手（白い手袋と赤い袖）が右下を持つ
  const sleeve = mesh(new THREE.CapsuleGeometry(0.34, 1.4, 6, 16), M(0xd42a2a), false); sleeve.position.set(2.3, -2.9, 0.4); sleeve.rotation.z = 0.9; scene.add(sleeve);
  const cuff = mesh(new THREE.TorusGeometry(0.36, 0.12, 10, 24), M(0xffffff, { roughness: 0.9 }), false); cuff.position.set(1.72, -2.47, 0.4); cuff.rotation.set(0, Math.PI / 2, 0.9 + Math.PI / 2); scene.add(cuff);
  const glove = mesh(new THREE.SphereGeometry(0.42, 20, 14), M(0xffffff, { roughness: 0.9 }), false); glove.position.set(1.35, -2.1, 0.35); glove.scale.set(1, 0.85, 0.6); scene.add(glove);
  const l = new THREE.DirectionalLight(0xffffff, 1.4); l.position.set(-2, 3, 5); scene.add(l);
  const updSnow = makeSnow(scene, 160, 9, [-3, 3], [-5, 5], [-4, -1], 0.07);
  function update(t) {
    updSnow(t);
    const k = sstep(T.slip, T.b1, t);
    cam.position.set(0, -0.1, lerp(8.7, 8.2, k)); cam.lookAt(0, -0.1, 0);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.1, anchors: {} };
}

// ============ 場面3：2〜4軒目（夜） ============
// 宅配ボックスに自転車が入らない
function buildBox(stage) {
  const { scene, cam } = nightBase(stage, { fov: 50 });
  const wall = box(16, 14, 1, M(0x9da2aa, { roughness: 0.9 }), 0, 7, -0.5, scene);
  for (let i = 0; i < 4; i++) box(16, 0.08, 0.06, M(0x868b93), 0, 4.2 + i * 2.8, 0.02, scene, false);
  const floor = box(9, 0.1, 5, M(0x7a7f87), 0, 0.05, 2.4, scene);
  const ceilL = box(3, 0.08, 0.6, glowM(0xffffff, 1.4), 0, 4.6, 1.6, scene, false);
  const L = new THREE.PointLight(0xfff0d8, 12, 12, 1.3); L.position.set(0.5, 4.3, 3.2); scene.add(L);
  // 宅配ボックス 3列×4段。中段の真ん中だけ扉が開いている
  const frameM = M(0x50565e, { roughness: 0.5 }), doorM = M(0xc9ced6, { metalness: 0.35, roughness: 0.35 });
  box(3.4, 3.6, 0.9, frameM, 0, 1.8, 0.45, scene);
  const OPEN = V3(0, 1.45, 0.92);
  let openDoor = null;
  for (const [i, x] of [-1.08, 0, 1.08].entries()) for (const [j, y] of [0.6, 1.45, 2.3, 3.15].entries()) {
    if (i === 1 && j === 1) {
      box(0.9, 0.7, 0.04, new THREE.MeshBasicMaterial({ color: 0x0c0d10 }), x, y, 0.89, scene, false);
      openDoor = new THREE.Group(); openDoor.position.set(x - 0.49, y, 0.93); scene.add(openDoor);
      box(0.98, 0.78, 0.05, doorM, 0.49, 0, 0, openDoor);
      continue;
    }
    box(0.98, 0.78, 0.05, doorM, x, y, 0.93, scene);
    box(0.06, 0.2, 0.05, M(0x333333), x + 0.36, y, 0.98, scene, false);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: canvasTex(780, 150, (g, w, h) => { g.fillStyle = '#1d3b6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = JP(104); g.fillText('宅配ボックス', w / 2, h / 2 + 4); }) }));
  plate.position.set(0, 3.95, 0.92); scene.add(plate);
  // 自転車（前は -z）
  const bike = new THREE.Group(); scene.add(bike);
  const tyre = M(0x151515, { roughness: 0.8 }), frm = M(0x2f7df6, { roughness: 0.4 }), chrome = M(0xcfd3d8, { metalness: 0.7, roughness: 0.25 });
  for (const z of [-0.66, 0.66]) { const w = mesh(new THREE.TorusGeometry(0.5, 0.055, 10, 32), tyre); w.rotation.y = Math.PI / 2; w.position.set(0, 0.55, z); bike.add(w); const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10), chrome); hub.rotation.z = Math.PI / 2; hub.position.set(0, 0.55, z); bike.add(hub);
    for (let s = 0; s < 4; s++) { const sp = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 4), chrome, false); sp.rotation.x = s * Math.PI / 4; sp.position.set(0, 0.55, z); bike.add(sp); } }
  const tube = (a, b, r = 0.045, mat = frm) => { const d = b.clone().sub(a), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), mat); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); bike.add(m); };
  const P = { rear: V3(0, 0.55, 0.66), front: V3(0, 0.55, -0.66), bb: V3(0, 0.5, 0.05), seat: V3(0, 1.05, 0.28), head: V3(0, 1.08, -0.45) };
  tube(P.rear, P.bb); tube(P.bb, P.seat); tube(P.seat, P.head); tube(P.bb, P.head); tube(P.rear, P.seat); tube(P.head, P.front, 0.04, chrome);
  tube(P.head, V3(0, 1.3, -0.4), 0.04, chrome); tube(V3(-0.32, 1.3, -0.4), V3(0.32, 1.3, -0.4), 0.035, chrome);
  const seat = mesh(new RoundedBoxGeometry(0.16, 0.08, 0.3, 2, 0.03), tyre); seat.position.set(0, 1.12, 0.3); bike.add(seat);
  const basket = box(0.42, 0.28, 0.3, chrome, 0, 1.05, -0.72, bike);
  const santa = makeSanta(); scene.add(santa.g);
  const slip = makeSlipMesh(); scene.add(slip);
  const updSnow = makeSnow(scene, 400, 11, [-8, 8], [0, 12], [3.2, 12]);
  const HOLD = V3(0.1, 0.9, 2.5), STAND = V3(0.3, 0, 3.75);
  function update(t) {
    santa.g.position.copy(STAND); santa.g.rotation.y = Math.PI - 0.15;
    const holding = sstep(T.bike0 + 0.2, T.bike1, t) * (1 - sstep(T.gan2 + 0.3, T.gan2 + 0.5, t));
    santa.armL.rotation.x = santa.armR.rotation.x = -1.25 * holding - 1.0 * win(t, T.katan2 - 0.45, T.katan2 - 0.3, T.katan2 + 0.05, T.katan2 + 0.25) * 0 ;
    santa.armR.rotation.x += -1.1 * win(t, T.katan2 - 0.45, T.katan2 - 0.3, T.katan2 + 0.05, T.katan2 + 0.25);
    santa.inner.rotation.x = 0.12 * holding;
    // 自転車：袋から出て、前へ押し込み、2回はじかれる。あきらめて横に置く
    if (t < T.bike0) bike.scale.setScalar(0);
    else {
      const k = sstep(T.bike0, T.bike1, t);
      bike.scale.setScalar(lerp(0.3, 1, sstep(T.bike0, T.bike0 + 0.25, t)));
      const from = V3(0.3, 3.2, 4.3);
      bike.position.lerpVectors(from, HOLD, k); bike.position.y += 1.2 * Math.sin(Math.PI * k);
      let z = HOLD.z;
      for (const g of [T.gan1, T.gan2]) { const d = Math.abs(t - g); if (d < 0.25) z = 2.07 + 0.43 * d / 0.25; }
      bike.position.z += z - HOLD.z;
      bike.rotation.set(0.12 * (bump(t, T.gan1 + 0.05, 0.1) + bump(t, T.gan2 + 0.05, 0.1)), 0, 0.15 * Math.sin(TAU * 3 * (t - T.gan1)) * win(t, T.gan1, T.gan1 + 0.05, T.gan2 + 0.3, T.gan2 + 0.4));
      const down = sstep(T.gan2 + 0.3, T.gan2 + 0.55, t);
      bike.position.lerp(V3(-2.0, 0, 2.9), down); bike.rotation.y = lerp(0, 1.3, down);
    }
    // 扉は不在票を入れて閉める
    openDoor.rotation.y = -1.9 * (1 - sstep(T.katan2 - 0.15, T.katan2, t));
    santa.g.updateMatrixWorld(true);
    if (t < T.katan2 - 0.5 || t >= T.katan2) slip.scale.setScalar(0);
    else {
      slip.scale.setScalar(1); const k = sstep(T.katan2 - 0.4, T.katan2 - 0.15, t);
      slip.position.lerpVectors(worldOf(santa.handR), OPEN.clone().add(V3(0, 0, -0.1)), k); slip.rotation.set(0, 0, 0);
    }
    updSnow(t);
    const k = sstep(T.b1, T.b2, t);
    cam.position.set(lerp(-5.4, -5.0, k), 2.9, lerp(8.0, 7.5, k)); cam.lookAt(-0.2, 1.7, 1.8);
  }
  return { scene, cam, update, samples: t => (t > T.bike0 && t < T.gan2 + 0.6 ? 8 : 3), bloom: () => 0.3, anchors: {} };
}
// 小さい家の正面（2・3軒目）。正面は z=0、玄関は x=0
function smallHouse(scene, wallCol, sign) {
  box(10, 5.2, 1, M(wallCol, { roughness: 0.9 }), 0, 2.6, -0.5, scene);
  box(10.6, 0.3, 1.8, M(0x3d3630), 0, 5.3, 0.4, scene);
  box(10.6, 0.12, 1.8, M(0xf4f8ff), 0, 5.5, 0.4, scene, false);
  box(1.8, 3.95, 0.14, M(0x3a3330), 0, 1.97, 0.03, scene, false);
  const door = box(1.5, 3.6, 0.1, M(0x7a5536, { roughness: 0.6 }), 0, 1.8, 0.12, scene);
  box(0.08, 0.5, 0.1, M(0xd4b26a, { metalness: 0.7, roughness: 0.3 }), 0.57, 1.8, 0.2, scene, false);
  box(2.4, 0.2, 0.9, M(0xa9adb3), 0, 0.1, 0.45, scene);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(sign.w, sign.h), new THREE.MeshBasicMaterial({ map: signTex(sign.lines, 512, Math.round(512 * sign.h / sign.w)) }));
  s.position.set(0, sign.y, 0.18); scene.add(s);
  for (const x of [-3.4, 3.4]) box(1.8, 1.5, 0.1, new THREE.MeshBasicMaterial({ color: 0x0a1020 }), x, 2.4, 0.02, scene, false);
  const lamp = box(0.3, 0.3, 0.2, glowM(0xffd08a, 1.6), -1.25, 3.4, 0.12, scene, false);
  const L = new THREE.PointLight(0xffc070, 8, 9, 1.4); L.position.set(-0.6, 3.6, 1.6); scene.add(L);
  return { door };
}
function buildOkihai(stage) {
  const { scene, cam } = nightBase(stage, { fov: 50 });
  smallHouse(scene, 0xd9c7a7, { w: 1.3, h: 0.9, y: 2.45, lines: ['置き配OK'] });
  const santa = makeSanta(); scene.add(santa.g);
  // プレゼントの箱（赤に金のリボン）
  const gift = new THREE.Group(); scene.add(gift);
  box(0.8, 0.7, 0.8, M(0xd7263d, { roughness: 0.5 }), 0, 0.35, 0, gift);
  box(0.82, 0.72, 0.14, M(0xf5c542), 0, 0.35, 0, gift, false); box(0.14, 0.72, 0.82, M(0xf5c542), 0, 0.35, 0, gift, false);
  const thumb = mesh(new THREE.CapsuleGeometry(0.09, 0.22, 4, 8), M(0xffffff, { roughness: 0.9 }), false); thumb.position.set(0, -0.92, 0.24); thumb.rotation.x = Math.PI / 2; santa.armL.add(thumb);
  const updSnow = makeSnow(scene, 400, 13, [-8, 8], [0, 12], [1, 12]);
  function update(t) {
    santa.g.position.set(1.75, 0, 2.2);
    const bend = win(t, T.place0, T.place0 + 0.2, T.place1, T.place1 + 0.15);
    const facing = sstep(T.place1, T.thumb, t);
    santa.g.rotation.y = lerp(-2.6, -0.2, facing);
    lean(santa, 0.55 * bend);
    const hold = 1 - sstep(T.place1, T.place1 + 0.1, t);
    const up = sstep(T.thumb - 0.1, T.thumb + 0.05, t);
    santa.armR.rotation.x = -1.1 * hold; santa.armL.rotation.x = -1.1 * hold - 1.3 * up; santa.armL.rotation.z = -0.5 * up;
    thumb.visible = t >= T.thumb - 0.05;
    for (const e of santa.eyes) e.scale.y = t >= T.thumb ? 0.35 : 1;
    santa.g.updateMatrixWorld(true);
    const hands = worldOf(santa.handL).add(worldOf(santa.handR)).multiplyScalar(0.5);
    const k = sstep(T.place0, T.place1, t);
    gift.position.lerpVectors(hands.add(V3(0, -0.35, 0)), V3(-0.15, 0.2, 0.55), k);
    if (t >= T.place1) gift.position.set(-0.15, 0.2, 0.55);
    gift.rotation.y = 0.3;
    updSnow(t);
    const kc = sstep(T.b2, T.b3, t);
    cam.position.set(lerp(0.0, 0.2, kc), 2.6, lerp(8.8, 8.2, kc)); cam.lookAt(1.1, 2.0, 0.8);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.3, anchors: {} };
}
function buildJikan(stage) {
  const { scene, cam } = nightBase(stage, { fov: 50 });
  smallHouse(scene, 0xc6d3c9, { w: 1.2, h: 1.05, y: 2.55, lines: ['時間指定', '19〜21時'] });
  // 扉の郵便受け
  box(0.6, 0.14, 0.04, M(0xc0c4ca, { metalness: 0.6, roughness: 0.3 }), 0, 1.25, 0.19, scene, false);
  const SLOT3 = V3(0, 1.3, 0.22);
  const santa = makeSanta(); scene.add(santa.g);
  // 腕時計
  const watch = new THREE.Group(); watch.position.set(0, -0.68, 0.14); santa.armL.add(watch);
  const wf = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 20), M(0x222222)); wf.rotation.x = Math.PI / 2; watch.add(wf);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g) => { g.fillStyle = '#0d1d10'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#7dff9a'; g.font = JP(48); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('2:00', 64, 66); }) }));
  face.position.z = 0.03; watch.add(face);
  const slip = makeSlipMesh(); scene.add(slip);
  const updSnow = makeSnow(scene, 400, 17, [-8, 8], [0, 12], [1, 12]);
  function update(t) {
    santa.g.position.set(1.9, 0, 1.9);
    const look = win(t, T.watch0, T.watch0 + 0.2, T.watch1 - 0.1, T.watch1 + 0.05);
    const post = win(t, T.watch1, T.watch1 + 0.15, T.katan3, T.katan3 + 0.2);
    santa.g.rotation.y = lerp(-0.6, -1.9, post);
    santa.armL.rotation.set(-1.6 * look, 0, 0.55 * look);
    santa.head.rotation.x = 0.4 * look; santa.head.rotation.y = 0.3 * look;
    santa.armR.rotation.x = -1.15 * post;
    santa.g.updateMatrixWorld(true);
    if (t < T.watch1 || t >= T.katan3) slip.scale.setScalar(0);
    else { slip.scale.setScalar(1); const k = sstep(T.watch1 + 0.1, T.katan3, t); slip.position.lerpVectors(worldOf(santa.handR), SLOT3, k); slip.rotation.set(-Math.PI / 2 * k, 0, 0); }
    updSnow(t);
    const kc = sstep(T.b3, T.room, t);
    cam.position.set(lerp(-0.6, -0.4, kc), 2.7, lerp(8.6, 7.9, kc)); cam.lookAt(0.9, 2.1, 0.8);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.3, anchors: {} };
}

// ============ 場面4：朝の居間とスマホ ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xfff4e0);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [-4, 9, 7], range: 7 });
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c99a63'; g.fillRect(0, 0, w, h); g.fillStyle = '#b5864f'; for (let i = 0; i < 8; i++) g.fillRect(0, i * 32, w, 2); }, [6, 6]);
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M(0xffffff, { map: wood, roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  box(14, 9, 0.2, M(0xf3ead8, { roughness: 0.9 }), 0, 4.5, -3.1, scene);
  box(14, 0.25, 0.1, M(0xffffff), 0, 0.12, -2.95, scene, false);
  // 窓（朝の光）
  box(2.6, 2.4, 0.1, M(0xffffff), -0.6, 3.6, -2.98, scene, false);
  box(2.3, 2.1, 0.05, glowM(0xdff1ff, 1.25), -0.6, 3.6, -2.92, scene, false);
  box(0.06, 2.1, 0.06, M(0xffffff), -0.6, 3.6, -2.88, scene, false);
  for (const x of [-2.2, 1.0]) box(0.7, 3.0, 0.12, M(0xf0a8a0, { roughness: 0.9 }), x, 3.5, -2.85, scene);
  // ツリー（下には何もない）
  const tree = new THREE.Group(); tree.position.set(-1.5, 0, -1.7); scene.add(tree);
  box(0.6, 0.5, 0.6, M(0x8b5a2b), 0, 0.25, 0, tree);
  const skirt = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.03, 32), M(0xc62828), false); skirt.position.y = 0.02; tree.add(skirt);
  const green = M(0x1f7a3a, { roughness: 0.8 });
  for (const [y, r, h] of [[1.3, 1.25, 1.5], [2.3, 0.95, 1.3], [3.2, 0.65, 1.1]]) { const c = mesh(new THREE.ConeGeometry(r, h, 24), green); c.position.y = y; tree.add(c); }
  const shape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 0.14 : 0.32; i ? shape.lineTo(rr * Math.cos(a), rr * Math.sin(a)) : shape.moveTo(rr * Math.cos(a), rr * Math.sin(a)); }
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: false }), glowM(0xffd23f, 1.3)); star.position.y = 3.95; tree.add(star);
  const r = rng(21), cols = [0xd7263d, 0xf5c542, 0x2f7df6, 0xffffff];
  for (let i = 0; i < 16; i++) { const y = 0.8 + r() * 2.7, rad = (y < 2 ? 1.25 - (y - 0.55) * 0.55 : y < 2.9 ? 0.95 - (y - 1.65) * 0.62 : 0.65 - (y - 2.65) * 0.55) * 0.9, a = r() * TAU;
    const o = mesh(new THREE.SphereGeometry(0.09, 12, 8), M(cols[i % 4], { metalness: 0.4, roughness: 0.3 }), false); o.position.set(rad * Math.sin(a), y, rad * Math.cos(a)); tree.add(o); }
  // 玄関の扉と、内側のポスト受け（不在票が見えている）
  const DX = 2.4;
  box(1.6, 3.7, 0.12, M(0x3a3330), DX, 1.85, -2.98, scene, false);
  box(1.4, 3.5, 0.1, M(0x7a5536, { roughness: 0.6 }), DX, 1.75, -2.9, scene);
  box(0.7, 0.45, 0.3, M(0x8a9099, { metalness: 0.3, roughness: 0.5 }), DX, 1.7, -2.7, scene);
  const inSlip = makeSlipMesh(); scene.add(inSlip);
  const child = makeChild(); scene.add(child.g);
  const phone = new THREE.Group(); phone.position.set(0, -0.98, 0.12); child.armR.add(phone);
  box(0.22, 0.4, 0.04, M(0x111111, { roughness: 0.3 }), 0, 0, 0, phone, false);
  const scr = box(0.19, 0.36, 0.01, glowM(0xcfe6ff, 1.2), 0, 0, -0.025, phone, false);
  const updSnow = () => {};
  function update(t) {
    child.g.position.set(1.9, 0, -1.75);
    const turn = sstep(T.slipOut + 0.15, T.look, t);
    child.g.rotation.y = lerp(Math.PI - 0.35, -0.3, turn);
    const reach = win(t, T.room + 0.1, T.slipOut - 0.15, T.slipOut + 0.05, T.slipOut + 0.25);
    const hold = sstep(T.slipOut + 0.05, T.look, t);
    const phoneK = sstep(T.phoneOut, T.phoneOut + 0.35, t);
    child.armL.rotation.x = -1.75 * reach - 1.25 * hold * (1 - 0.6 * phoneK);
    child.armR.rotation.x = -1.25 * hold * (1 - phoneK) + 0.35 * bump(t, T.phoneOut - 0.05, 0.15) - 1.55 * phoneK;
    child.armL.rotation.z = -0.35 * hold; child.armR.rotation.z = 0.35 * hold * (1 - phoneK);
    child.head.rotation.x = 0.35 * hold;
    phone.visible = t >= T.phoneOut + 0.05;
    child.g.updateMatrixWorld(true);
    // 不在票：ポスト受けから左手へ
    if (t < T.slipOut) { inSlip.position.set(2.4, 2.0, -2.62); inSlip.rotation.set(-0.15, 0, 0); }
    else { inSlip.position.copy(worldOf(child.handL)).add(V3(0, 0.15, 0)); inSlip.rotation.set(0, child.g.rotation.y + Math.PI, 0); inSlip.rotateX(0.6); }
    const k = sstep(T.room, T.phone, t);
    cam.position.set(lerp(0.0, 1.3, k), lerp(2.9, 2.3, k), lerp(7.2, 4.6, k)); cam.lookAt(lerp(0.2, 1.5, k), lerp(2.0, 1.7, k), -1.6);
  }
  return { scene, cam, update, samples: t => (t > T.slipOut - 0.4 && t < T.phoneOut + 0.5 ? 6 : 3), bloom: () => 0.25, anchors: {} };
}
function phoneTex(pressed) {
  return canvasTex(460, 920, (g, w, h) => {
    g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e4572e'; g.fillRect(0, 0, w, 120);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = JP(40); g.fillText('再配達のお申し込み', w / 2, 66);
    g.textAlign = 'left'; g.fillStyle = '#333'; g.font = JP(28);
    g.fillText('お届け物：プレゼント', 30, 180); g.fillText('差出人：サンタ', 30, 230);
    g.fillStyle = '#111'; g.font = JP(34); g.fillText('ご希望の日時', 30, 330);
    ['12月26日　午前中', '12月26日　14〜16時', '12月26日　19〜21時'].forEach((s, i) => {
      const y = 470 + i * 130, on = pressed && i === 0;
      g.fillStyle = on ? '#2fb35a' : '#ffffff'; g.strokeStyle = on ? '#2fb35a' : '#c6cad2'; g.lineWidth = 4;
      g.beginPath(); g.roundRect(30, y - 50, w - 60, 100, 18); g.fill(); g.stroke();
      g.fillStyle = on ? '#ffffff' : '#222'; g.font = JP(36); g.textAlign = 'center'; g.fillText(s, w / 2, y + 2); g.textAlign = 'left';
    });
  });
}
function buildPhone(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1e4cc);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.8, sun: 1.2, pos: [-3, 5, 8], range: 5 });
  const body = mesh(new RoundedBoxGeometry(2.5, 5.0, 0.25, 4, 0.2), M(0x161616, { roughness: 0.3 })); scene.add(body);
  const texA = phoneTex(false), texB = phoneTex(true);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.6), new THREE.MeshBasicMaterial({ map: texA })); scr.position.z = 0.13; scene.add(scr);
  const skin = M(0xffd9b3, { roughness: 0.7 }), pj = M(0x8ec5ff);
  for (const s of [-1, 1]) { const h = mesh(new THREE.SphereGeometry(0.5, 20, 14), skin); h.position.set(s * 1.35, -1.9, 0.05); h.scale.set(0.7, 1, 0.8); scene.add(h); const sl = mesh(new THREE.CapsuleGeometry(0.45, 1.6, 6, 16), pj); sl.position.set(s * 1.6, -3.4, -0.2); sl.rotation.z = -s * 0.2; scene.add(sl); }
  // 人さし指（先が原点）
  const finger = new THREE.Group(); finger.rotation.z = 0.55; scene.add(finger);
  const f1 = mesh(new THREE.CapsuleGeometry(0.15, 0.7, 6, 12), skin); f1.position.y = -0.5; finger.add(f1);
  const palm = mesh(new THREE.SphereGeometry(0.42, 16, 12), skin); palm.position.set(0, -1.25, -0.05); palm.scale.set(1, 1.1, 0.7); finger.add(palm);
  const fs = mesh(new THREE.CapsuleGeometry(0.42, 1.4, 6, 12), pj); fs.position.set(0, -2.5, -0.1); finger.add(fs);
  const BTN = V3(0.1, -0.35, 0.3);
  function update(t) {
    scr.material.map = t >= T.tap ? texB : texA;
    const k = sstep(T.phone + 0.1, T.tap - 0.1, t);
    finger.position.lerpVectors(V3(2.2, -3.2, 0.6), BTN, k);
    finger.position.z -= 0.12 * bump(t, T.tap, 0.08);
    finger.position.lerp(V3(1.0, -1.6, 0.6), sstep(T.tap + 0.25, T.day, t) * 0.6);
    const kc = sstep(T.phone, T.day, t);
    cam.position.set(0, -0.2, lerp(8.6, 8.2, kc)); cam.lookAt(0, -0.2, 0);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.1, anchors: {} };
}

// ============ 場面5：12月26日、昼 ============
function buildDay(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fcaf5);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [-6, 14, 10], range: 12 });
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0xb8bfa8, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const r = rng(31); for (let i = 0; i < 14; i++) { const m = mesh(new THREE.SphereGeometry(1, 16, 8), M(0xffffff, { roughness: 1 }), false); m.scale.set(0.6 + r() * 1.2, 0.15 + r() * 0.15, 0.5 + r()); m.position.set(-12 + r() * 24, 0, 6.5 + r() * 6); if (Math.abs(m.position.x - DOOR_X) < 2.5) m.position.x += 5; scene.add(m); }
  const house = makeHouse(scene, false);
  farHouse(scene, -13, -6, 0xb8b0a0, false); farHouse(scene, 13.5, -7, 0xa9b3ba, false); farHouse(scene, 1, -22, 0xbab0a8, false);
  streetLight(scene, -5.2, 7.2, false);
  const santa = makeSanta({ bag: false }); scene.add(santa.g);
  // 台車と箱。台車は +x 向き、取っ手は後ろ（-x）
  const cart = new THREE.Group(); scene.add(cart);
  box(1.4, 0.1, 0.9, M(0x2f6fb0, { roughness: 0.5 }), 0, 0.25, 0, cart);
  for (const [x, z] of [[-0.55, -0.35], [-0.55, 0.35], [0.55, -0.35], [0.55, 0.35]]) { const w = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 14), M(0x222222)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.1, z); cart.add(w); }
  for (const z of [-0.38, 0.38]) box(0.06, 1.3, 0.06, M(0x9aa0a8, { metalness: 0.6, roughness: 0.3 }), -0.68, 0.9, z, cart);
  box(0.07, 0.07, 0.85, M(0x222222), -0.68, 1.52, 0, cart);
  const card = M(0xc49a6c, { roughness: 0.85 }), tape = M(0xa77b4f);
  box(1.0, 0.7, 0.8, card, 0.05, 0.65, 0, cart); box(1.02, 0.02, 0.12, tape, 0.05, 1.0, 0, cart, false);
  box(0.75, 0.55, 0.62, card, 0.05, 1.275, 0, cart); box(0.77, 0.02, 0.1, tape, 0.05, 1.555, 0, cart, false);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshBasicMaterial({ map: canvasTex(168, 120, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4572e'; g.fillRect(0, 0, w, 22); g.fillStyle = '#999'; for (let i = 0; i < 4; i++) g.fillRect(12, 38 + i * 20, w - 70, 5); g.strokeStyle = '#999'; g.lineWidth = 3; g.strokeRect(w - 52, 40, 40, 40); }) }));
  label.rotation.x = -Math.PI / 2; label.position.set(-0.05, 1.56, 0.08); cart.add(label);
  const mark = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), new THREE.MeshBasicMaterial({ color: 0xd7263d })); mark.rotation.x = -Math.PI / 2; mark.position.set(0.08, 1.565, 0.04); cart.add(mark);
  const child = makeChild(); scene.add(child.g);
  const hanko = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 12), M(0x2b2b2b), false); hanko.position.set(0, -1.02, 0.06); child.armL.add(hanko);
  const CART_END = 2.65, PATH_Z = 5.35;
  function update(t) {
    // 台車の位置：入ってきて止まり、最後にまた押して出ていく
    let cx = lerp(-3.2, CART_END, sstep(T.day, T.arrive, t) * 0.5 + 0.5 * clamp((t - T.day) / (T.arrive - T.day), 0, 1));
    if (t >= T.leave) { const tau = t - T.leave; cx = CART_END + 0.9 * tau * tau + 0.4 * tau; }
    cart.position.set(cx, 0, PATH_Z);
    const moving = t < T.arrive || t >= T.leave;
    santa.g.position.set(cx - 1.45, 0, PATH_Z);
    walkPose(santa, TAU * 1.5 * t, moving ? 0.55 : 0);
    // 向き：+x。インターホンを押すとき壁へ、扉が開いたら子どもへ
    const toWall = win(t, T.ping3 - 0.35, T.ping3 - 0.2, T.ping3 + 0.15, T.ping3 + 0.35);
    const toChild = win(t, T.door1 - 0.1, T.door1 + 0.15, T.bow1, T.leave);
    santa.g.rotation.y = Math.PI / 2 + 0.9 * toWall + 0.5 * toChild;
    const push = 1 - Math.max(toWall, toChild);
    santa.armL.rotation.x = -1.0 * push; santa.armR.rotation.x = -1.0 * push - 1.6 * toWall;
    // おじぎ
    const bowA = 0.6 * win(t, T.bow0, T.bow0 + 0.2, T.bow1 - 0.15, T.bow1);
    lean(santa, bowA);
    walkPose(santa, TAU * 1.5 * t, moving ? 0.55 : 0);
    // 扉と子ども
    const open = sstep(T.door0, T.door1, t);
    house.door.rotation.y = -1.7 * open;
    child.g.visible = t >= T.door0 + 0.15;
    child.g.position.set(DOOR_X, 0, FRONT + 0.4 + 0.25 * sstep(T.door1, T.door1 + 0.3, t));
    child.g.rotation.y = -0.25;
    const press = win(t, T.hanko - 0.45, T.hanko - 0.15, T.hanko + 0.2, T.hanko + 0.45);
    child.armL.rotation.x = -1.35 * press - 0.12 * bump(t, T.hanko, 0.08);
    hanko.visible = t > T.door1;
    mark.visible = t >= T.hanko;
    const kc = sstep(T.day, T.ping3, t);
    cam.position.set(lerp(8.5, 7.2, kc), lerp(4.2, 3.5, kc), lerp(15.5, 12.6, kc) - 0.4 * sstep(T.ping3, DUR, t)); cam.lookAt(lerp(1.0, 1.9, kc), lerp(2.6, 2.2, kc), 4.8);
  }
  const anchors = { santa: () => worldOf(santa.head).add(V3(0, 1.25, 0)) };
  return { scene, cam, update, samples: t => (t < T.arrive || t > T.leave ? 8 : 4), bloom: () => 0.15, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const S = { n1: buildNight1(stage), slip: buildSlip(stage), box: buildBox(stage), oki: buildOkihai(stage), jikan: buildJikan(stage), room: buildRoom(stage), phone: buildPhone(stage), day: buildDay(stage) };
  const pick = t => (t < T.slip ? S.n1 : t < T.b1 ? S.slip : t < T.b2 ? S.box : t < T.b3 ? S.oki : t < T.room ? S.jikan : t < T.phone ? S.room : t < T.day ? S.phone : S.day);
  // 隅の時計
  const root = document.getElementById('ui');
  const clock = document.createElement('div'); clock.className = 't';
  clock.style.cssText = 'right:36px;top:168px;font-size:58px;-webkit-text-stroke:0;color:#fff;background:rgba(10,16,40,.78);border:5px solid #fff;border-radius:22px;padding:4px 26px 10px;transform-origin:100% 0';
  root.appendChild(clock);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>サンタ</b>、<br>不在票を入れる', { to: T.title });
    ui.header(t, 'サンタ、不在票を入れる');
    const c = TL.CLOCK.find(([a, b]) => t >= a && t < b);
    clock.style.opacity = c ? 1 : 0; if (c) clock.textContent = c[2];
    clock.style.transform = `scale(${1 + 0.45 * bump(t, (T.watch0 + T.watch1) / 2, 0.35)})`;
    ui.stamp(t, TL.STAMPS);
    ui.bubble(t, [[TL.VOICE.t, TL.VOICE.to, TL.VOICE.text]], sc.anchors.santa?.(), sc.cam, 0);
    for (const c of TL.CUTS) ui.flash(t, c, { pre: 0.05, post: 0.25 });
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
