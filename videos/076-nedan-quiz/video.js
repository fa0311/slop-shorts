// 076 どっちが高い？（値段クイズ）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'どっちが高い？', duration: TL.DUR, fps: TL.FPS };
const { FPS, Q, N, ANS, THINK, POP } = TL;

// 1 単位 = 100px（z=0 の面で）。物は幅 BOX_W・高さ BOX_H の枠いっぱいに、中心を (±2.7, 1.4) に置く
const VFOV = 30, DIST = 9.6 / Math.tan(VFOV / 2 * Math.PI / 180);
const BOX_W = 5.0, BOX_H = 7.0, CX = 2.7, CY = (960 - 820) / 100;
const WIN_S = 1.18, LOSE_S = 0.85;
const COL = { L: 0x1d3f7a, R: 0x7a1d2c, gold: 0xc99a1a, dim: 0x15151c };

// [左の名前, 左の値段, 右の名前, 右の値段, 正解（0=左, 1=右）]
const QS = [
  ['コンビニのおにぎり', '約150円', '水 500mL', '約110円', 0],
  ['ママチャリ', '約3万円', '新しいスマホ', '約12万円', 1],
  ['グランドピアノ', '約200万円', '軽自動車', '約150万円', 0],
  ['東京タワーの建設費<br>（1958年）', '約30億円', 'ジャンボジェット1機', '約400億円', 1],
  ['松阪牛 1kg', '約3万円', 'プリンターのインク<br>1kg ぶん', '約10万円以上', 1],
];

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
// a から b へ伸びる円柱
function tube(g, a, b, r, mat) {
  const d = V3().subVectors(b, a), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); g.add(m); return m;
}

// ---------- 物 ----------
function makeOnigiri() {
  const g = new THREE.Group(), s = new THREE.Shape(), r = 0.18;
  // 角の丸い三角
  const P = [[0, 1.0], [-0.62, 0], [0.62, 0]];
  for (let i = 0; i < 3; i++) {
    const p = P[i], a = P[(i + 2) % 3], b = P[(i + 1) % 3];
    const pa = [p[0] + (a[0] - p[0]) * r, p[1] + (a[1] - p[1]) * r], pb = [p[0] + (b[0] - p[0]) * r, p[1] + (b[1] - p[1]) * r];
    if (i === 0) s.moveTo(...pa); else s.lineTo(...pa);
    s.quadraticCurveTo(p[0], p[1], ...pb);
  }
  s.closePath();
  const rice = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 8, curveSegments: 24 }), M(0xf4f1ea, { roughness: 0.85 }));
  rice.position.z = -0.11; g.add(rice);
  const nori = mesh(new RoundedBoxGeometry(0.5, 0.5, 0.48, 3, 0.04), M(0x1f2a1c, { roughness: 0.6 })); nori.position.set(0, 0.2, 0); g.add(nori);
  // ごま
  const R = rng(76);
  for (let i = 0; i < 12; i++) { const d = mesh(new THREE.SphereGeometry(0.018, 6, 4), M(0x2a2a2a)); d.scale.set(1, 1.6, 1); d.position.set((R() - 0.5) * 0.6, 0.5 + R() * 0.3, 0.24); g.add(d); }
  g.rotation.x = 0.15; return g;
}
function makeBottle() {
  const g = new THREE.Group(), pts = [];
  const prof = [[0, 0], [0.3, 0], [0.33, 0.05], [0.33, 1.1], [0.3, 1.25], [0.16, 1.5], [0.13, 1.56], [0.13, 1.62], [0, 1.62]];
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x, y));
  const bot = mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55 }));
  g.add(bot);
  const water = mesh(new THREE.CylinderGeometry(0.3, 0.29, 1.15, 40), new THREE.MeshStandardMaterial({ color: 0x5fb6f0, roughness: 0.1, transparent: true, opacity: 0.55 }), false); water.position.y = 0.62; g.add(water);
  const label = mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.42, 48, 1, true), M(0x1f7fd6, { roughness: 0.4 })); label.position.y = 0.62; g.add(label);
  const band = mesh(new THREE.CylinderGeometry(0.337, 0.337, 0.12, 48, 1, true), M(0xffffff, { roughness: 0.4 })); band.position.y = 0.62; g.add(band);
  const cap = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 32), M(0x2f8fe0, { roughness: 0.4 })); cap.position.y = 1.7; g.add(cap);
  return g;
}
function makeBike() {
  const g = new THREE.Group(), frame = M(0xdfe3ea, { metalness: 0.6, roughness: 0.3 }), tire = M(0x1b1b1b, { roughness: 0.9 }), dark = M(0x2a2a2a, { roughness: 0.6 });
  const RH = V3(-0.7, 0.5, 0), FH = V3(0.7, 0.5, 0), BB = V3(-0.08, 0.42, 0), ST = V3(-0.3, 1.05, 0), HT = V3(0.52, 1.15, 0), HB = V3(0.58, 0.85, 0);
  for (const c of [RH, FH]) {
    const w = mesh(new THREE.TorusGeometry(0.46, 0.045, 12, 48), tire); w.position.copy(c); g.add(w);
    const rim = mesh(new THREE.TorusGeometry(0.42, 0.015, 8, 48), frame); rim.position.copy(c); g.add(rim);
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; tube(g, c, V3(c.x + 0.42 * Math.cos(a), c.y + 0.42 * Math.sin(a), 0), 0.005, frame); }
  }
  // 低い下パイプ（ママチャリ）
  tube(g, HB, V3(0.2, 0.5, 0), 0.035, frame); tube(g, V3(0.2, 0.5, 0), BB, 0.035, frame);
  tube(g, BB, ST, 0.032, frame); tube(g, BB, RH, 0.025, frame); tube(g, V3(-0.27, 0.98, 0), RH, 0.022, frame);
  tube(g, HB, HT, 0.035, frame); tube(g, HB, FH, 0.025, frame);
  // ハンドル
  tube(g, HT, V3(0.4, 1.2, 0.32), 0.022, frame); tube(g, HT, V3(0.4, 1.2, -0.32), 0.022, frame);
  for (const z of [-0.32, 0.32]) { const gr = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 12), dark); gr.rotation.x = Math.PI / 2; gr.position.set(0.4, 1.2, z * 1.15); g.add(gr); }
  // サドル
  const sad = mesh(new RoundedBoxGeometry(0.3, 0.07, 0.18, 3, 0.03), M(0x3a2a20, { roughness: 0.7 })); sad.position.set(-0.32, 1.1, 0); g.add(sad);
  // かご
  const bask = mesh(new RoundedBoxGeometry(0.34, 0.26, 0.36, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.5, wireframe: true })); bask.position.set(0.8, 1.02, 0); g.add(bask);
  const baskB = mesh(new THREE.BoxGeometry(0.34, 0.02, 0.36), dark); baskB.position.set(0.8, 0.9, 0); g.add(baskB);
  // 荷台・泥よけ・チェーンカバー
  const rack = mesh(new THREE.BoxGeometry(0.42, 0.03, 0.18), dark); rack.position.set(-0.68, 0.98, 0); g.add(rack);
  tube(g, V3(-0.5, 0.97, 0), RH, 0.012, dark);
  const cc = mesh(new RoundedBoxGeometry(0.62, 0.14, 0.04, 2, 0.02), M(0x9aa1ab, { metalness: 0.5, roughness: 0.4 })); cc.position.set(-0.38, 0.46, 0.06); cc.rotation.z = 0.05; g.add(cc);
  g.rotation.y = 0.35; return g;
}
function makePhone() {
  const g = new THREE.Group();
  const t = canvasTex(440, 900, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3b5bdb'); gr.addColorStop(1, '#b23ad6'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    const cols = ['#ff5a5f', '#ffb400', '#34c759', '#0a84ff', '#ff9f0a', '#5e5ce6', '#30d158', '#ff375f', '#64d2ff', '#ffd60a', '#bf5af2', '#ff453a', '#32ade6', '#ffcc00', '#66d4cf', '#ac8e68', '#8e8e93', '#ff2d55', '#34c759', '#007aff'];
    for (let i = 0; i < 20; i++) { const x = 40 + (i % 4) * 95, y = 160 + Math.floor(i / 4) * 115; c.fillStyle = cols[i]; c.beginPath(); c.roundRect(x, y, 75, 75, 18); c.fill(); }
    c.fillStyle = '#111'; c.beginPath(); c.roundRect(w / 2 - 60, 24, 120, 34, 17); c.fill();
  });
  const b = mesh(new RoundedBoxGeometry(0.5, 1, 0.06, 4, 0.04), M(0x15171c, { roughness: 0.3, metalness: 0.4 })); b.position.y = 0.5; g.add(b);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.94), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 0.5, 0.031); g.add(s);
  g.rotation.set(-0.1, -0.25, 0.08); return g;
}
function makePiano() {
  const g = new THREE.Group(), black = M(0x0c0c0e, { roughness: 0.15, metalness: 0.3 });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.0, 0); s.lineTo(1.0, 0.45); s.bezierCurveTo(1.0, 0.8, 0.5, 0.9, 0.45, 1.4); s.bezierCurveTo(0.42, 1.75, 0.3, 1.85, 0, 1.85); s.closePath();
  const body = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 32 }), black);
  // 形は x-y 平面で書いたので、寝かせる（y → -z、厚みは上向き）
  body.rotation.x = -Math.PI / 2; body.position.set(-0.5, 0.6, 0.6); g.add(body);
  const inside = mesh(new THREE.ShapeGeometry(s, 32), M(0xb8863a, { roughness: 0.6 })); inside.scale.setScalar(0.94); inside.rotation.x = -Math.PI / 2; inside.position.set(-0.47, 0.905, 0.55); g.add(inside);
  // ふた（まっすぐな辺 x=0 を軸に開く）
  const hinge = new THREE.Group(); hinge.position.set(-0.5, 0.92, 0.6); g.add(hinge);
  const lid = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 32 }), black); lid.rotation.x = -Math.PI / 2; hinge.add(lid);
  hinge.rotation.z = 0.75;
  tube(g, V3(0.2, 0.9, -0.5), V3(-0.15, 1.45, -0.5), 0.012, black);
  // 鍵盤
  const keys = mesh(new THREE.BoxGeometry(1.0, 0.05, 0.2), M(0xf8f8f2, { roughness: 0.4 })); keys.position.set(0, 0.8, 0.72); g.add(keys);
  for (let k = 0; k < 36; k++) { if ([2, 6].includes(k % 7)) continue; const bk = mesh(new THREE.BoxGeometry(0.014, 0.04, 0.11), black); bk.position.set(-0.48 + k * 0.0275, 0.83, 0.68); g.add(bk); }
  const cheek = mesh(new THREE.BoxGeometry(1.08, 0.1, 0.26), black); cheek.position.set(0, 0.73, 0.72); g.add(cheek);
  // 脚
  for (const [x, z] of [[-0.42, 0.62], [0.42, 0.62], [-0.3, -1.05]]) { const l = mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.62, 12), black); l.position.set(x, 0.31, z); g.add(l); }
  const ped = mesh(new THREE.BoxGeometry(0.2, 0.5, 0.04), black); ped.position.set(0, 0.25, 0.55); g.add(ped);
  g.rotation.set(0.38, 0.55, 0); return g;
}
function makeCar() {
  const g = new THREE.Group(), paint = M(0xf2c230, { roughness: 0.35, metalness: 0.2 }), glass = M(0x1d2a38, { roughness: 0.1, metalness: 0.5 });
  const body = mesh(new RoundedBoxGeometry(1, 0.3, 0.6, 4, 0.06), paint); body.position.y = 0.24; g.add(body);
  const cab = mesh(new RoundedBoxGeometry(0.8, 0.34, 0.58, 4, 0.06), paint); cab.position.set(-0.06, 0.52, 0); g.add(cab);
  const win = mesh(new RoundedBoxGeometry(0.72, 0.22, 0.59, 3, 0.03), glass); win.position.set(-0.06, 0.55, 0); g.add(win);
  const ws = mesh(new THREE.BoxGeometry(0.02, 0.22, 0.5), glass); ws.position.set(0.345, 0.55, 0); g.add(ws);
  const pillar = mesh(new THREE.BoxGeometry(0.04, 0.24, 0.595), paint); pillar.position.set(-0.06, 0.55, 0); g.add(pillar);
  for (const x of [-0.32, 0.32]) for (const z of [-0.28, 0.28]) {
    const wh = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), M(0x1b1b1b, { roughness: 0.9 })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.13, z); g.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.085, 16), M(0xcfd3da, { metalness: 0.8, roughness: 0.3 })); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.13, z); g.add(hub);
  }
  for (const z of [-0.2, 0.2]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), glowM(0xfff6d0, 1.5)); l.position.set(0.49, 0.3, z); g.add(l); }
  const plate = mesh(new THREE.BoxGeometry(0.01, 0.07, 0.16), M(0xffe680)); plate.position.set(0.505, 0.18, 0); g.add(plate);
  g.rotation.set(0.3, -0.7, 0); return g;
}
function makeTower() {
  const g = new THREE.Group(), Ht = 3.0, pts = [];
  for (let i = 0; i <= 30; i++) { const y = Ht * i / 30; pts.push(new THREE.Vector2(0.05 + 0.75 * (1 - i / 30) ** 2.4, y)); }
  const tex = canvasTex(256, 1024, (c, w, h) => {
    c.fillStyle = '#e8481f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 7; i++) { c.fillStyle = '#f4f1ea'; c.fillRect(0, h * (0.05 + i * 0.1), w, h * 0.045); }
    c.strokeStyle = 'rgba(60,10,0,0.55)'; c.lineWidth = 4;
    for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 32); c.moveTo(w, y); c.lineTo(0, y + 32); c.stroke(); }
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(4, 1); tex.flipY = false;
  const geo = new THREE.LatheGeometry(pts, 4); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  const t = mesh(geo, M(0xffffff, { map: tex, roughness: 0.6 })); t.rotation.y = Math.PI / 4; g.add(t);
  // 脚の間のアーチ（下を抜く）
  for (const [y, r, h] of [[1.0, 0.36, 0.18], [1.85, 0.2, 0.1]]) {
    const d = mesh(new THREE.CylinderGeometry(r, r, h, 8), M(0xf4f1ea, { roughness: 0.4 })); d.position.y = y; d.rotation.y = Math.PI / 8; g.add(d);
    const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.45, 8), glowM(0x9fd2ff, 1.1)); w.position.y = y; w.rotation.y = Math.PI / 8; g.add(w);
  }
  const ant = mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.5, 8), M(0xe8481f)); ant.position.y = Ht + 0.2; g.add(ant);
  g.rotation.x = 0.08; return g;
}
function makeJet() {
  const g = new THREE.Group(), white = M(0xf2f4f7, { roughness: 0.35, metalness: 0.2 }), blue = M(0x1f4fb0, { roughness: 0.4 }), grey = M(0xb7bec8, { metalness: 0.6, roughness: 0.35 });
  const fus = mesh(new THREE.CapsuleGeometry(0.2, 2.4, 12, 32), white); fus.rotation.z = Math.PI / 2; g.add(fus);
  const hump = mesh(new THREE.CapsuleGeometry(0.15, 0.6, 8, 24), white); hump.rotation.z = Math.PI / 2; hump.position.set(0.85, 0.1, 0); g.add(hump);
  const stripe = mesh(new THREE.CylinderGeometry(0.203, 0.203, 2.2, 32, 1, true, Math.PI * 0.15, Math.PI * 0.7), blue); stripe.rotation.z = Math.PI / 2; stripe.rotation.y = 0; stripe.position.y = -0.02; g.add(stripe);
  const cock = mesh(new THREE.SphereGeometry(0.06, 12, 8), M(0x101820, { roughness: 0.1 })); cock.scale.set(1.2, 0.5, 1.8); cock.position.set(1.33, 0.08, 0); g.add(cock);
  // 主翼（後ろへ流れる）
  const wing = new THREE.Shape(); wing.moveTo(0, 0); wing.lineTo(-0.7, 1.6); wing.lineTo(-0.95, 1.6); wing.lineTo(-0.75, 0); wing.closePath();
  for (const s of [-1, 1]) {
    const w = mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.04, bevelEnabled: false }), white); w.rotation.x = s * Math.PI / 2; w.position.set(0.3, -0.08, 0); g.add(w);
    for (const d of [0.55, 1.05]) {
      const e = mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.32, 20), grey); e.rotation.z = Math.PI / 2; e.position.set(0.25 - d * 0.44 + 0.05, -0.2, s * d); g.add(e);
      const inlet = new THREE.Mesh(new THREE.CircleGeometry(0.06, 20), new THREE.MeshBasicMaterial({ color: 0x222222 })); inlet.rotation.y = Math.PI / 2; inlet.position.set(0.25 - d * 0.44 + 0.21 + 0.005, -0.2, s * d); g.add(inlet);
    }
    const st = new THREE.Shape(); st.moveTo(0, 0); st.lineTo(-0.3, 0.55); st.lineTo(-0.45, 0.55); st.lineTo(-0.35, 0); st.closePath();
    const hs = mesh(new THREE.ExtrudeGeometry(st, { depth: 0.03, bevelEnabled: false }), white); hs.rotation.x = s * Math.PI / 2; hs.position.set(-1.15, 0.02, 0); g.add(hs);
  }
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-0.4, 0.7); fin.lineTo(-0.6, 0.7); fin.lineTo(-0.5, 0); fin.closePath();
  const f = mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.04, bevelEnabled: false }), blue); f.position.set(-0.95, 0.12, -0.02); g.add(f);
  g.rotation.set(0.45, -0.55, 0.1); return g;
}
function makeBeef() {
  const g = new THREE.Group();
  const tex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#b5232f'; c.fillRect(0, 0, w, h); const R = rng(29);
    c.strokeStyle = 'rgba(255,240,235,0.85)'; c.lineCap = 'round';
    for (let i = 0; i < 70; i++) { c.lineWidth = 2 + 6 * R(); let x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; c.lineTo(x, y); } c.stroke(); }
    for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(255,235,230,0.7)'; c.beginPath(); c.arc(R() * w, R() * h, 1 + 3 * R(), 0, TAU); c.fill(); }
  });
  const meat = mesh(new RoundedBoxGeometry(1.3, 0.42, 0.9, 5, 0.12), M(0xffffff, { map: tex, roughness: 0.55 })); meat.position.y = 0.33; g.add(meat);
  const fat = mesh(new RoundedBoxGeometry(1.32, 0.1, 0.92, 3, 0.05), M(0xf6ead8, { roughness: 0.6 })); fat.position.y = 0.5; fat.scale.set(1, 1, 1); g.add(fat);
  fat.visible = false;
  const board = mesh(new RoundedBoxGeometry(1.7, 0.12, 1.2, 3, 0.04), M(0xb98245, { roughness: 0.75 })); board.position.y = 0.06; g.add(board);
  const leaf = mesh(new THREE.SphereGeometry(0.1, 12, 8), M(0x3f9a3a)); leaf.scale.set(1.4, 0.3, 0.8); leaf.position.set(0.6, 0.15, 0.42); g.add(leaf);
  g.rotation.set(0.85, -0.35, 0); return g;
}
function makeInk() {
  const g = new THREE.Group(), body = M(0x2b2d33, { roughness: 0.45 }), cols = [0x19b6e6, 0xe0218a, 0xf5d10f, 0x111111];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) {
    const c = new THREE.Group(); c.position.set((k - 1.5) * 0.3, 0, r * -0.5);
    const b = mesh(new RoundedBoxGeometry(0.24, 0.62, 0.42, 3, 0.03), body); b.position.y = 0.31; c.add(b);
    const lab = mesh(new THREE.BoxGeometry(0.245, 0.32, 0.36), M(cols[k], { roughness: 0.35 })); lab.position.set(0, 0.34, 0.03); c.add(lab);
    const wl = mesh(new THREE.BoxGeometry(0.247, 0.07, 0.3), M(0xffffff, { roughness: 0.4 })); wl.position.set(0, 0.44, 0.03); c.add(wl);
    g.add(c);
  }
  // こぼれたインクのしずく
  const drop = mesh(new THREE.SphereGeometry(0.12, 24, 16), M(0x111111, { roughness: 0.05, metalness: 0.2 })); drop.scale.set(1, 1.3, 1); drop.position.set(0.72, 0.16, 0.4); g.add(drop);
  const tip = mesh(new THREE.ConeGeometry(0.085, 0.16, 24), M(0x111111, { roughness: 0.05, metalness: 0.2 })); tip.position.set(0.72, 0.36, 0.4); g.add(tip);
  g.rotation.set(0.5, -0.45, 0); return g;
}

// 枠（幅 BOX_W・高さ BOX_H）いっぱいに拡大し、見た目の中心を原点にする。{ g（位置と拡大率）, inner（揺らす） }
function fit(obj) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(V3()), c = box.getCenter(V3());
  const s = Math.min(BOX_W / size.x, BOX_H / size.y);
  const piv = new THREE.Group(); obj.position.sub(c); piv.add(obj);
  const inner = new THREE.Group(); inner.add(piv); inner.scale.setScalar(s);
  const g = new THREE.Group(); g.add(inner); g.scale.setScalar(0);
  return { g, inner };
}

const backOut = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const qAt = t => { let i = 0; while (i < N - 1 && t >= Q[i + 1]) i++; return i; };

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101018);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 0.5, 200); cam.position.set(0, 0, DIST); cam.lookAt(0, 0, 0);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [4, 8, 12], range: 8 }); sun.castShadow = false;
  // 左右の背景と真ん中の線
  const bgs = [-1, 1].map(s => { const p = new THREE.Mesh(new THREE.PlaneGeometry(40, 60), new THREE.MeshBasicMaterial({ color: s < 0 ? COL.L : COL.R })); p.position.set(s * 20, 0, -6); scene.add(p); return p; });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(0.08 * (DIST + 5.9) / DIST, 60), new THREE.MeshBasicMaterial({ color: 0xffffff })); line.position.z = -5.9; scene.add(line);
  // 光の筋（正解の側に出す）
  const rays = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (c, w) => {
    for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(255,240,170,0.35)'; c.beginPath(); c.moveTo(w / 2, w / 2); const a = i / 16 * TAU; c.arc(w / 2, w / 2, w / 2, a, a + TAU / 32); c.closePath(); c.fill(); }
  }), transparent: true, depthWrite: false }));
  rays.position.z = -5; scene.add(rays);

  const pairs = [[makeOnigiri(), makeBottle()], [makeBike(), makePhone()], [makePiano(), makeCar()], [makeTower(), makeJet()], [makeBeef(), makeInk()]]
    .map(p => p.map(fit));
  pairs.forEach(p => p.forEach((o, s) => { o.g.position.set(s ? CX : -CX, CY, 0); scene.add(o.g); }));

  const cL = new THREE.Color(COL.L), cR = new THREE.Color(COL.R), cG = new THREE.Color(COL.gold), cD = new THREE.Color(COL.dim);
  function update(t) {
    const cur = qAt(t), ak = sstep(ANS[cur], ANS[cur] + 0.25, t), win = QS[cur][4];
    pairs.forEach((p, i) => p.forEach((o, s) => {
      if (i !== cur) { o.g.scale.setScalar(0); return; }
      const grow = s === win ? lerp(1, WIN_S, backOut(ak)) : lerp(1, LOSE_S, ak);
      o.g.scale.setScalar(backOut((t - Q[i]) / POP) * grow);
      o.inner.rotation.y = 0.25 * Math.sin(0.9 * t + s * 2);
      // 5問目のため：小さく震える
      const tame = i === N - 1 && t > Q[i] + THINK.to && t < ANS[i] ? 1 : 0;
      o.g.position.x = (s ? CX : -CX) + tame * 0.05 * Math.sin(TAU * 11 * t + s);
      o.g.position.y = CY + tame * 0.04 * Math.cos(TAU * 9 * t + s);
    }));
    bgs[0].material.color.copy(cL).lerp(win === 0 ? cG : cD, ak);
    bgs[1].material.color.copy(cR).lerp(win === 1 ? cG : cD, ak);
    rays.position.x = win ? CX : -CX; rays.position.y = CY; rays.scale.setScalar(ak); rays.rotation.z = 0.3 * t;
  }
  return { scene, cam, update, samples: () => 8, bloom: t => 0.25 };
}

// ---------- 自前の文字（第n問、名前と値段、残り時間の輪） ----------
function createLabels() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const num = mk('left:540px;top:150px;font-size:110px;transform:translateX(-50%)');
  const names = [270, 810].map(x => mk(`left:${x}px;top:1215px;line-height:1.1;-webkit-text-stroke:12px #000;transform-origin:50% 0`));
  const prices = [270, 810].map(x => mk(`left:${x}px;top:1345px;-webkit-text-stroke:18px #000;transform-origin:50% 30%`));
  const ring = document.createElement('div'); ring.style.cssText = 'position:absolute;left:540px;top:820px;width:190px;height:190px;margin:-95px 0 0 -95px;opacity:0';
  ring.innerHTML = '<svg width="190" height="190" viewBox="0 0 190 190"><circle cx="95" cy="95" r="88" fill="#000"/><circle cx="95" cy="95" r="76" fill="#fff"/><circle class="arc" cx="95" cy="95" r="66" fill="none" stroke="#ffcc00" stroke-width="20" transform="rotate(-90 95 95)" stroke-dasharray="414.7" stroke-dashoffset="0"/></svg><div class="n" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:bold 92px \'Noto Sans CJK JP\';color:#111"></div>';
  root.appendChild(ring);
  const arc = ring.querySelector('.arc'), rn = ring.querySelector('.n');
  const pop = tau => 1 + 0.45 * Math.exp(-Math.max(0, tau) * 14);
  return function draw(t) {
    const i = qAt(t), q = QS[i], ans = t >= ANS[i];
    num.innerHTML = `第<span style="color:#ffe033">${i + 1}</span>問／5`; num.style.opacity = t >= TL.NUM_FROM ? 1 : 0;
    for (const s of [0, 1]) {
      const name = q[s * 2];
      names[s].innerHTML = name; names[s].style.fontSize = Math.min(62, Math.floor(500 / Math.max(...name.split('<br>').map(x => x.length)))) + 'px';
      names[s].style.opacity = t >= Q[i] ? 1 : 0; names[s].style.transform = `translateX(-50%) scale(${pop(t - Q[i])})`;
      const pr = prices[s], winner = q[4] === s, two = name.includes('<br>');
      pr.style.top = (two ? 1395 : 1335) + 'px';
      if (ans) {
        pr.textContent = q[s * 2 + 1];
        const base = Math.min(winner ? 112 : 84, Math.floor(510 / q[s * 2 + 1].length));
        pr.style.fontSize = base + 'px'; pr.style.color = winner ? '#ffe033' : '#d0d0d0';
        pr.style.transform = `translateX(-50%) scale(${pop(t - ANS[i])})`;
      } else {
        pr.textContent = '？円'; pr.style.fontSize = '96px'; pr.style.color = '#fff'; pr.style.transform = 'translateX(-50%)';
      }
      pr.style.opacity = t >= Q[i] ? 1 : 0;
    }
    // 残り時間の輪
    const a = t - Q[i], left = clamp((THINK.to - a) / (THINK.to - THINK.from), 0, 1);
    arc.setAttribute('stroke-dashoffset', String(414.7 * (1 - left)));
    const tame = i === N - 1 && a > THINK.to && !ans;
    arc.setAttribute('stroke', left < 0.34 || tame ? '#e5484d' : '#ffcc00');
    rn.textContent = left > 0 ? String(Math.ceil(left * 3)) : '0';
    const beat = tame ? 1 + 0.12 * Math.abs(Math.sin(Math.PI * (a - THINK.to) * 2)) : 1;
    ring.style.opacity = t >= Q[i] && !ans ? 1 : 0;
    ring.style.transform = `scale(${backOut(a / POP) * beat})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), labels = createLabels();
  function frame(t) {
    stage.draw(main, t, FPS);
    labels(t);
    ui.title(t, '<b>どっちが高い？</b><br>最後の1問は、<br>だれも当たらない', TL.TITLE);
    ui.header(t, '最後の1問は、だれも当たらない', TL.HEADER);
    ui.fade(t, TL.DUR, TL.FADE);
  }
  return { frame };
}
