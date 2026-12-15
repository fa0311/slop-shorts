// 060 お賽銭の額で神様の対応が変わる
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'お賽銭の額で神様の対応が変わる', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, THROWS, FLIGHT } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const cyl = (r1, r2, h, mat, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
const glowM = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, ...o });
const addM = (hex, op = 0.5) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const hide = o => o.scale.setScalar(0.0001);
const win = (t, a, b, e = 0.15) => sstep(a, a + e, t) * (1 - sstep(b - e, b, t));
function between(m, a, b) { const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.scale.set(1, d.length(), 1); }

const RED = 0xc8281e, WOOD = 0x8a5530;
const HERO0 = V3(0.75, 0, 2.45), HERO1 = V3(0.75, 0, 1.95);
const SLOT = V3(0, 0.98, 1.0), RELEASE = V3(0.15, 2.35, 1.7);
const LABELS = ['1', '5', '100', '1,000', '1万', '100万'];

// ============ 絵柄 ============
const gravelTex = () => canvasTex(512, 512, (g, w) => {
  g.fillStyle = '#c9c3b8'; g.fillRect(0, 0, w, w); const r = rng(3);
  for (let i = 0; i < 2500; i++) { const v = 150 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(r() * w, r() * w, 3 + r() * 4, 3 + r() * 4); }
}, [24, 24]);
const stoneTex = () => canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#8f8b84'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d6a64'; g.lineWidth = 6;
  for (let y = 0; y < h; y += 128) { g.strokeRect(3, y + 3, w / 2 - 6, 122); g.strokeRect(w / 2 + 3, y + 3 + 64, w / 2 - 6, 122); }
}, [1, 8]);
const skyTex = () => canvasTex(16, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f6fd0'); gr.addColorStop(0.42, '#6fa8ea'); gr.addColorStop(0.5, '#d4e8f8'); gr.addColorStop(1, '#d4e8f8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
// 格子戸：木の桟だけ描き、すき間は透明（奥の光が見える）
const latticeTex = () => canvasTex(256, 640, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#7a4a26';
  g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18); g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
  for (let x = 1; x < 6; x++) g.fillRect(x * w / 6 - 5, 0, 10, h);
  for (let y = 1; y < 14; y++) g.fillRect(0, y * h / 14 - 5, w, 10);
  g.fillRect(0, h * 0.72, w, h * 0.28);
});
const ropeTex = () => canvasTex(64, 512, (g, w, h) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = ['#d8262e', '#f4f1ea', '#5b2c86'][i % 3]; g.save(); g.translate(0, i * h / 16); g.transform(1, 0.5, 0, 1, 0, 0); g.fillRect(-w, 0, w * 3, h / 16); g.restore(); }
});
const strawTex = () => canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#d9c27a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a88a45'; g.lineWidth = 5;
  for (let x = -h; x < w; x += 22) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); }
}, [6, 1]);
const hounouTex = () => canvasTex(512, 220, (g, w, h) => {
  g.fillStyle = '#5c3418'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f2d27a'; g.font = 'bold 150px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('奉 納', w / 2, h / 2 + 6);
});
const billTex = (bg, ink, text) => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16);
  g.beginPath(); g.arc(w * 0.72, h / 2, 34, 0, TAU); g.stroke();
  g.fillStyle = ink; g.font = 'bold 44px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w * 0.33, h / 2);
});
const receiptTex = () => canvasTex(600, 800, (g, w, h) => {
  g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1b1b';
  g.font = 'bold 150px "Noto Sans CJK JP"'; g.fillText('領収書', w / 2, 150);
  g.fillRect(70, 245, w - 140, 6);
  g.font = 'bold 64px "Noto Sans CJK JP"'; g.textAlign = 'left'; g.fillText('上様', 80, 340);
  g.textAlign = 'center'; g.font = 'bold 84px "Noto Sans CJK JP"'; g.fillText('¥1,000,000-', w / 2, 480);
  g.fillRect(70, 540, w - 140, 4);
  g.strokeStyle = '#d0262e'; g.lineWidth = 10; g.beginPath(); g.arc(w - 140, 670, 70, 0, TAU); g.stroke();
  g.beginPath(); g.arc(w - 140, 670, 50, 0, TAU); g.stroke();
});

// ============ 背景 ============
function makeWorld(scene) {
  const skyM = new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), skyM); scene.add(sky);
  const ground = mesh(new THREE.PlaneGeometry(160, 160), M(0xffffff, { map: gravelTex(), roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const path = mesh(new THREE.PlaneGeometry(2.6, 32), M(0xffffff, { map: stoneTex(), roughness: 0.9 }), false); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.01, 17.5); scene.add(path);
  // 森
  const r = rng(11), leafM = [M(0x2f6b35, { roughness: 0.9 }), M(0x3d7d3a, { roughness: 0.9 }), M(0x265a2c, { roughness: 0.9 })], trunkM = M(0x5a3d26);
  const spots = [];
  for (let i = 0; i < 16; i++) spots.push([-11 + i * 1.5 + r() * 0.6, -6.5 - r() * 4]);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) spots.push([s * (5.2 + r() * 2.5), -2 + i * 3.2 + r()]);
  for (const [x, z] of spots) {
    const h = 3 + r() * 3, tr = cyl(0.25, 0.32, h, trunkM, 10); tr.position.set(x, h / 2, z); scene.add(tr);
    for (let k = 0; k < 4; k++) { const rad = 1.5 + r() * 1.1, b = mesh(new THREE.SphereGeometry(rad, 16, 12), leafM[k % 3]); b.position.set(x + (r() - 0.5) * 2, h + 0.6 + k * 0.9 + r() * 0.5, z + (r() - 0.5) * 1.5); scene.add(b); }
  }
  // 灯籠
  const st = M(0x9c978e, { roughness: 0.9 });
  for (const x of [-3.7, 3.7]) {
    const g = new THREE.Group(); g.position.set(x, 0, 4.2);
    const a = cyl(0.35, 0.45, 0.3, st, 6); a.position.y = 0.15; const b = cyl(0.16, 0.16, 1.3, st, 12); b.position.y = 0.95;
    const c = box(0.75, 0.6, 0.75, st); c.position.y = 1.9; const d = mesh(new THREE.ConeGeometry(0.75, 0.5, 6), st); d.position.y = 2.45;
    g.add(a, b, c, d); scene.add(g);
  }
  // 鳥居
  const torii = new THREE.Group(); torii.position.set(0, 0, 16); scene.add(torii);
  const tr = M(0xd7261e, { roughness: 0.5 }), blk = M(0x1c1a1a, { roughness: 0.5 });
  for (const x of [-2.4, 2.4]) { const p = cyl(0.22, 0.26, 5.1, tr); p.position.set(x, 2.55, 0); const base = cyl(0.32, 0.34, 0.35, blk); base.position.set(x, 0.17, 0); torii.add(p, base); }
  const kasa = box(7.0, 0.3, 0.55, blk); kasa.position.y = 5.45; const shima = box(6.4, 0.32, 0.45, tr); shima.position.y = 5.15;
  const nuki = box(5.8, 0.28, 0.28, tr); nuki.position.y = 4.25; const gaku = box(0.22, 0.6, 0.2, tr); gaku.position.y = 4.7;
  torii.add(kasa, shima, nuki, gaku);
  return { skyM };
}

function makeShrine(scene) {
  const red = M(RED, { roughness: 0.5 }), wood = M(0xa8784c, { roughness: 0.8 }), roofM = M(0x4a3428, { roughness: 0.9 }), white = M(0xf2efe6, { roughness: 0.8 });
  const deck = box(7.0, 0.6, 4.9, wood); deck.position.set(0, 0.3, -2.15); scene.add(deck);
  const step = box(2.2, 0.3, 0.35, wood); step.position.set(0, 0.15, 0.45); scene.add(step);
  // 建物の奥（前の面は奥の光）
  const innerM = glowM(0x2a1a10);
  const body = mesh(new THREE.BoxGeometry(5.8, 3.0, 3.2), [white, white, white, white, innerM, white]); body.position.set(0, 2.1, -2.75); scene.add(body);
  // 柱と梁
  for (const x of [-2.9, -1.0, 1.0, 2.9]) { const p = cyl(0.15, 0.15, 3.3, red, 16); p.position.set(x, 2.25, -0.6); scene.add(p); }
  const beam = box(6.4, 0.3, 0.3, red); beam.position.set(0, 3.75, -0.6); scene.add(beam);
  const nuki = box(6.2, 0.18, 0.2, red); nuki.position.set(0, 3.2, -0.6); scene.add(nuki);
  const upper = box(5.8, 0.55, 0.1, white); upper.position.set(0, 3.42, -1.05); scene.add(upper);
  // 格子戸（中央2枚）と左右の格子窓
  const lat = new THREE.MeshStandardMaterial({ map: latticeTex(), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
  const doorG = new THREE.PlaneGeometry(1.0, 2.55);
  const doors = [-0.5, 0.5].map(x => { const d = new THREE.Mesh(doorG, lat); d.position.set(x, 1.88, -1.0); d.castShadow = true; scene.add(d); return d; });
  for (const x of [-1.95, 1.95]) for (const dx of [-0.47, 0.47]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 2.55), lat); d.position.set(x + dx, 1.88, -1.0); scene.add(d); }
  // 屋根（檜皮葺の切妻）
  const zF = 1.0, zR = -1.85, zB = -4.7, yE = 3.95, yR = 6.3;
  const slope = (z0) => { const dz = zR - z0, dy = yR - yE, L = Math.hypot(dz, dy) + 0.25; const p = box(8.2, 0.28, L, roofM); p.position.set(0, (yE + yR) / 2, (z0 + zR) / 2); p.rotation.x = (z0 > zR ? 1 : -1) * Math.atan2(dy, Math.abs(dz)); scene.add(p); };
  slope(zF); slope(zB);
  const ridge = box(8.4, 0.35, 0.5, M(0x2b211b)); ridge.position.set(0, yR + 0.15, zR); scene.add(ridge);
  const sh = new THREE.Shape(); sh.moveTo(-zF, yE); sh.lineTo(-zR, yR); sh.lineTo(-zB, yE); sh.closePath();
  for (const x of [-3.95, 3.95]) { const tri = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0xf2efe6, side: THREE.DoubleSide })); tri.rotation.y = Math.PI / 2; tri.position.x = x; scene.add(tri); }
  // 千木（屋根の両端の交差した木）
  for (const x of [-4.0, 4.0]) for (const s of [-1, 1]) { const c = box(0.14, 1.5, 0.16, M(0x2b211b)); c.position.set(x, yR + 0.5, zR); c.rotation.x = s * 0.55; scene.add(c); }
  // しめ縄（中央の柱の間）と紙垂
  const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20, x = lerp(-1.15, 1.15, u); pts.push(V3(x, 3.45 - 0.3 * (1 - (2 * u - 1) ** 2), -0.42)); }
  const rope = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.15, 14), M(0xffffff, { map: strawTex(), roughness: 0.9 })); scene.add(rope);
  const paperM = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: 0.6 });
  const shide = [-0.65, 0.65].map(x => {
    const g = new THREE.Group(); g.position.set(x, 3.45 - 0.3 * (1 - (x / 1.15) ** 2) - 0.12, -0.3); scene.add(g);
    for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.17), paperM); p.position.set(k % 2 ? 0.07 : -0.07, -0.1 - k * 0.15, 0); g.add(p); }
    return g;
  });
  // 鈴と鈴の縄（ひもの上端を軸に揺れる）
  const bell = new THREE.Group(); bell.position.set(0, 3.6, -0.28); scene.add(bell);
  const gold = M(0xe2b23a, { metalness: 0.85, roughness: 0.25 });
  const ball = mesh(new THREE.SphereGeometry(0.26, 32, 20), gold); ball.position.y = -0.42; bell.add(ball);
  const slit = mesh(new THREE.TorusGeometry(0.262, 0.02, 8, 32), M(0x3a2a10)); slit.position.y = -0.47; slit.rotation.x = Math.PI / 2; bell.add(slit);
  const hang = cyl(0.03, 0.03, 0.2, gold, 8); hang.position.y = -0.1; bell.add(hang);
  const cord = mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.0, 16), M(0xffffff, { map: ropeTex(), roughness: 0.8 })); cord.position.y = -1.7; bell.add(cord);
  const tassel = cyl(0.08, 0.13, 0.25, M(0xd8262e), 12); tassel.position.y = -2.8; bell.add(tassel);
  // 奥の光の点光源
  const glowLight = new THREE.PointLight(0xffc860, 0, 8, 1.5); glowLight.position.set(0, 2.0, -0.4); scene.add(glowLight);
  return { doors, innerM, bell, shide, glowLight };
}

function makeSaisenBox(scene) {
  const g = new THREE.Group(); g.position.set(0, 0, 1.0); scene.add(g);
  const wm = M(WOOD, { roughness: 0.7 }), dark = M(0x5c3418, { roughness: 0.7 });
  const b = mesh(new RoundedBoxGeometry(2.0, 0.85, 0.8, 3, 0.03), wm); b.position.y = 0.425; g.add(b);
  const rim = [[2.06, 0.1, 0.1, 0, 0.9, 0.36], [2.06, 0.1, 0.1, 0, 0.9, -0.36], [0.1, 0.1, 0.8, 0.98, 0.9, 0], [0.1, 0.1, 0.8, -0.98, 0.9, 0]];
  for (const [w, h, d, x, y, z] of rim) { const m = box(w, h, d, dark); m.position.set(x, y, z); g.add(m); }
  // 格子（上面の横木。中央が低いV字）
  for (let i = 0; i < 7; i++) { const z = -0.3 + i * 0.1, s = box(1.9, 0.06, 0.055, wm); s.position.set(0, 0.86 + 0.12 * Math.abs(z) / 0.3, z); g.add(s); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshStandardMaterial({ map: hounouTex(), roughness: 0.7 })); sign.position.set(0, 0.45, 0.405); g.add(sign);
  return g;
}

// ============ 人とお金 ============
function makeMiko() {
  const f = makeFigure({ shirt: 0xf7f7f7, standing: true });
  const hakama = cyl(0.5, 0.7, 1.25, M(0xd8262e, { roughness: 0.6 })); hakama.position.y = 0.62; f.inner.add(hakama);
  const hair = mesh(new THREE.SphereGeometry(0.585, 24, 16, 0, TAU, 0, Math.PI * 0.56), M(0x17110e, { roughness: 0.5 })); hair.rotation.x = -0.55; hair.position.set(0, 0.03, -0.04); f.head.add(hair);
  const tail = mesh(new THREE.CapsuleGeometry(0.13, 0.7, 6, 12), M(0x17110e, { roughness: 0.5 })); tail.position.set(0, -0.55, -0.5); f.head.add(tail);
  const ribbon = box(0.5, 0.16, 0.08, M(0xf7f7f7)); ribbon.position.set(0, -0.15, -0.56); f.head.add(ribbon);
  const gold = M(0xf0c040, { metalness: 0.8, roughness: 0.25 });
  for (let k = 0; k < 5; k++) { const s = mesh(new THREE.SphereGeometry(0.07, 10, 8), gold); s.position.set(0.1 * Math.cos(k * 1.3), -1.08 - k * 0.06, 0.1 * Math.sin(k * 1.3)); f.armR.add(s); }
  return f;
}

function makeCoin(kind) {
  if (kind === 0) { const c = cyl(0.13, 0.13, 0.03, M(0xdfe3e8, { metalness: 0.9, roughness: 0.3 }), 32); c.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(c); return g; }
  if (kind === 1) { const c = mesh(new THREE.TorusGeometry(0.1, 0.045, 12, 32), M(0xe2b23a, { metalness: 0.9, roughness: 0.25 })); const g = new THREE.Group(); g.add(c); return g; }
  if (kind === 2) { const c = cyl(0.16, 0.16, 0.035, M(0xd7dbe0, { metalness: 0.9, roughness: 0.25 }), 32); c.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(c); return g; }
  const tex = kind === 3 ? billTex('#b9dcef', '#2b5d86', '千円') : billTex('#e6cfa6', '#6b4524', '壱万円');
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
  const g = new THREE.Group(); g.add(p); return g;
}
function makeBundle() {
  const g = new THREE.Group();
  const tex = billTex('#e6cfa6', '#6b4524', '壱万円');
  const side = M(0xe8dcc0, { roughness: 0.9 }), top = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  g.add(mesh(new THREE.BoxGeometry(0.62, 0.32, 0.31), [side, side, top, side, side, side]));
  const band = box(0.14, 0.33, 0.32, M(0xffffff)); g.add(band);
  return g;
}

function makeBird() {
  const g = new THREE.Group(), gray = M(0x9aa0aa, { roughness: 0.7 });
  const body = mesh(new THREE.SphereGeometry(0.2, 16, 12), gray); body.scale.set(0.9, 0.85, 1.5); g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.12, 14, 10), M(0x6c7380)); head.position.set(0, 0.17, 0.26); g.add(head);
  const neck = mesh(new THREE.SphereGeometry(0.11, 12, 8), M(0x4f8a7a, { metalness: 0.4 })); neck.position.set(0, 0.08, 0.2); g.add(neck);
  const beak = mesh(new THREE.ConeGeometry(0.035, 0.1, 8), M(0xf0a060)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.16, 0.4); g.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), glowM(0xff7a30)); e.position.set(s * 0.08, 0.2, 0.33); g.add(e); }
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.12, 0.06, 0); const w = box(0.55, 0.03, 0.28, gray); w.position.x = s * 0.28; p.add(w); g.add(p); return p; });
  const tail = box(0.16, 0.03, 0.22, M(0x6c7380)); tail.position.set(0, 0.02, -0.35); g.add(tail);
  g.scale.setScalar(1.7);
  return { g, wings };
}

function makeDragon(scene) {
  const g = new THREE.Group(); scene.add(g);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc933, metalness: 0.75, roughness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.5 });
  const redM = M(0xd8262e);
  const N = 46, segs = [];
  for (let i = 0; i < N; i++) {
    const r = lerp(0.42, 0.12, i / (N - 1)), s = mesh(new THREE.SphereGeometry(r, 16, 12), gold);
    if (i % 3 === 1 && i < N - 4) { const sp = mesh(new THREE.ConeGeometry(r * 0.45, r * 1.2, 8), redM); sp.position.y = r * 1.05; s.add(sp); }
    g.add(s); segs.push(s);
  }
  const head = new THREE.Group(); g.add(head);
  const skull = mesh(new RoundedBoxGeometry(0.7, 0.55, 0.8, 3, 0.18), gold); head.add(skull);
  const snout = mesh(new RoundedBoxGeometry(0.5, 0.36, 0.55, 3, 0.12), gold); snout.position.set(0, -0.06, 0.55); head.add(snout);
  const jaw = mesh(new RoundedBoxGeometry(0.44, 0.12, 0.5, 2, 0.05), redM); jaw.position.set(0, -0.28, 0.5); head.add(jaw);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), glowM(new THREE.Color(0xff3020).multiplyScalar(2))); eye.position.set(s * 0.25, 0.15, 0.3); head.add(eye);
    const horn = mesh(new THREE.ConeGeometry(0.07, 0.7, 10), M(0xfff2c0)); horn.position.set(s * 0.2, 0.45, -0.3); horn.rotation.x = -0.9; head.add(horn);
    const wh = cyl(0.015, 0.008, 1.1, gold, 6); wh.position.set(s * 0.55, -0.05, 0.75); wh.rotation.set(0.3, 0, s * 1.1); head.add(wh);
  }
  return { g, segs, head };
}

function makeTaiko(scene) {
  const g = new THREE.Group(); g.position.set(-2.3, 0.6, 0.0); scene.add(g);
  const d = new THREE.Group(); d.position.y = 1.05; d.rotation.set(Math.PI / 2, 0, 0); d.rotation.order = 'YXZ'; g.add(d);
  const skin = M(0xf1e6cf, { roughness: 0.8 });
  const drum = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.8, 32), [M(0x8b3a1e, { roughness: 0.5 }), skin, skin]); d.add(drum);
  for (const y of [-0.38, 0.38]) { const r = mesh(new THREE.TorusGeometry(0.6, 0.03, 8, 32), M(0x222222)); r.rotation.x = Math.PI / 2; r.position.y = y; d.add(r); }
  const tomoe = new THREE.Mesh(new THREE.CircleGeometry(0.25, 24), M(0xd8262e)); tomoe.rotation.x = -Math.PI / 2; tomoe.position.y = 0.402; d.add(tomoe);
  for (const x of [-0.5, 0.5]) { const l = box(0.08, 0.9, 0.08, M(0x3a2a1a)); l.position.set(x, 0.45, 0); g.add(l); }
  g.rotation.y = 0.5;
  return { g, d };
}

// ============ 場面 ============
const POSE = {
  intro: [V3(0, 2.6, 28), V3(0, 3.2, 0)],
  main: [V3(-2.0, 3.7, 11.0), V3(0.2, 2.8, -0.5)],
  c100: [V3(-2.0, 3.4, 12.2), V3(0.2, 4.2, -1.2)],
  c1000: [V3(-1.5, 3.2, 14.6), V3(0, 6.0, -2)],
  c1man: [V3(-1.3, 3.4, 15.4), V3(0, 6.3, -2)],
  door: [V3(-1.8, 2.6, 6.4), V3(0.3, 2.1, 0)],
};
const MOVES = [[0.15, 2.0, 'intro', 'main'], [6.9, 7.3, 'main', 'c100'], [9.3, 9.8, 'c100', 'c1000'], [12.3, 12.8, 'c1000', 'c1man'], [T.camBack, T.camBackEnd, 'c1man', 'main'], [17.5, T.step, 'main', 'door']];
function camAt(t, cam) {
  if (t >= T.close) {
    const k = sstep(T.close, TL.DUR, t), look = V3(0.75, 2.05, 1.1), pos = V3(0.75, 2.1, -0.85);
    cam.fov = 55; cam.updateProjectionMatrix();
    cam.position.copy(pos.lerp(look, 0.05 * k)); cam.lookAt(look); return;
  }
  cam.fov = 45; cam.updateProjectionMatrix();
  let i = 0; while (i + 1 < MOVES.length && t >= MOVES[i + 1][0]) i++;
  const [a, b, f, g] = MOVES[i], k = sstep(a, b, t);
  const pos = POSE[f][0].clone().lerp(POSE[g][0], k), look = POSE[f][1].clone().lerp(POSE[g][1], k);
  if (i === 0) pos.x = lerp(0, POSE.main[0].x, sstep(1.2, 2.0, t));
  const next = MOVES[i + 1], hEnd = next ? next[0] : T.close;
  const h = clamp((t - b) / (hEnd - b)) * (next ? 1 - sstep(next[0], next[1], t) : 1);
  cam.position.copy(look.clone().add(pos.sub(look).multiplyScalar(1 - 0.04 * h))); cam.lookAt(look);
}

function buildMain(stage) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [6, 14, 10], range: 12 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const world = makeWorld(scene), shrine = makeShrine(scene), saisen = makeSaisenBox(scene);
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(hero.g);

  // お金
  const coins = [0, 1, 2, 3, 4].map(k => { const c = makeCoin(k); scene.add(c); return c; });
  const bundle = makeBundle(); scene.add(bundle);
  // 1円：葉っぱと風
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, -0.3); leafShape.bezierCurveTo(0.22, -0.1, 0.2, 0.15, 0, 0.3); leafShape.bezierCurveTo(-0.2, 0.15, -0.22, -0.1, 0, -0.3);
  const leaf = mesh(new THREE.ShapeGeometry(leafShape), new THREE.MeshStandardMaterial({ color: 0x8fb83a, side: THREE.DoubleSide, roughness: 0.7 })); scene.add(leaf);
  const streaks = [0, 1, 2, 3, 4, 5].map(i => { const s = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.07), addM(0xffffff, 0.6)); scene.add(s); return s; });
  // 100円：ハト
  const birds = [-1.1, 0.2, 1.3].map(x => { const b = makeBird(); b.home = V3(x, 6.62, -1.85); scene.add(b.g); return b; });
  // 1000円：光の柱、雲、奥の金色
  const pillarG = new THREE.CylinderGeometry(1.0, 1.0, 40, 32, 1, true); pillarG.translate(0, 20, 0);
  const pillar = new THREE.Mesh(pillarG, addM(0xfff1b0, 0.35)); pillar.position.set(0, 6.0, -1.85); scene.add(pillar);
  const coreG = new THREE.CylinderGeometry(0.4, 0.4, 40, 24, 1, true); coreG.translate(0, 20, 0);
  const core = new THREE.Mesh(coreG, addM(0xffffff, 0.6)); core.position.copy(pillar.position); scene.add(core);
  const heaven = new THREE.Mesh(new THREE.CircleGeometry(5, 48), addM(0xffd36b, 0.8)); heaven.position.set(0, 12, -14); scene.add(heaven);
  const cloudM = M(0xf6f7fb, { roughness: 1 }), cr = rng(5);
  const clouds = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * 2.7, 11.5, -10); scene.add(g);
    for (let k = 0; k < 9; k++) { const b = mesh(new THREE.SphereGeometry(1.1 + cr() * 0.9, 16, 12), cloudM, false); b.position.set(s * (k * 0.6 - 0.6) + (cr() - 0.5), (cr() - 0.5) * 1.4, (cr() - 0.5) * 1.5); g.add(b); }
    return g;
  });
  // 巫女10人：最初の2人は 1000円で左右から、残り8人は 1万円で出る
  const MIKO_POS = [[-1.6, 0.6, -0.05], [1.6, 0.6, -0.05], [-2.45, 0.6, 0.0], [2.45, 0.6, 0.0], [-2.2, 0, 1.6], [-3.0, 0, 2.5], [-1.8, 0, 3.4], [2.3, 0, 1.7], [2.0, 0, 3.4], [-3.4, 0, 0.8]];
  const mikos = MIKO_POS.map(p => { const f = makeMiko(); f.home = V3(...p); scene.add(f.g); return f; });
  // 1万円：龍、太鼓、花火
  const dragon = makeDragon(scene), taiko = makeTaiko(scene);
  const FW_N = 70, fw = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), FW_N * TL.FIREWORKS.length);
  fw.frustumCulled = false; scene.add(fw);
  const fwCols = [0xff4a4a, 0xffd34a, 0x5aff7a, 0x5ab4ff, 0xff7ae0], fr = rng(21), fwDir = [], fwCen = [];
  TL.FIREWORKS.forEach((_, j) => {
    fwCen.push(V3([-3.2, 2.8, -1.2, 3.6][j], [10.5, 12.0, 13.0, 10.8][j], -7));
    const c = new THREE.Color(fwCols[j % 5]).multiplyScalar(2.2);
    for (let i = 0; i < FW_N; i++) { const u = fr() * 2 - 1, a = fr() * TAU, s = Math.sqrt(1 - u * u); fwDir.push(V3(s * Math.cos(a), u, s * Math.sin(a)).multiplyScalar(0.85 + fr() * 0.3)); fw.setColorAt(j * FW_N + i, c); }
  });
  // 戸の中の手と領収書
  const sleeve = cyl(0.11, 0.11, 1, M(0xf7f7f7), 16); scene.add(sleeve);
  const handOut = mesh(new THREE.SphereGeometry(0.13, 16, 12), M(0xffd9b3)); scene.add(handOut);
  const receipt = new THREE.Group(); scene.add(receipt);
  const rFront = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshBasicMaterial({ map: receiptTex() })); rFront.rotation.y = Math.PI; receipt.add(rFront);
  const rBack = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), M(0xf4f0e4)); rBack.position.z = 0.003; receipt.add(rBack);

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(), P = V3();
  const pathAt = (th, t) => V3(4.4 * Math.cos(th), 6.6 + 0.8 * Math.sin(2 * th + 1), -2.0 + 3.2 * Math.sin(th));

  function update(t) {
    const dark = sstep(T.dark, T.dark + 0.12, t), on = 1 - dark;
    // 明るさ（100万円で暗くなる）
    const lk = lerp(1, 0.3, dark); scene.environmentIntensity = 0.5 * lk;
    sun.intensity = 1.5 * lk; hemi.intensity = 0.55 * lk; world.skyM.color.setScalar(lerp(1, 0.3, dark));
    // ---- 主人公 ----
    const hp = HERO0.clone().lerp(HERO1, sstep(T.step, T.stepEnd, t));
    hp.y = 0.06 * Math.abs(Math.sin(Math.PI * 3 * clamp((t - T.step) / (T.stepEnd - T.step))));
    hero.g.position.copy(hp); hero.g.rotation.y = Math.PI;
    let aR = 0, aL = 0, zR = 0, zL = 0;
    for (const th of THROWS) { const u = t - th; if (u > -0.4 && u < 0.7) aR = u < 0 ? -2.6 * sstep(-0.4, -0.05, u) : lerp(-2.6, -1.2, sstep(0, 0.15, u)) * (1 - sstep(0.25, 0.7, u)); }
    if (t > T.lift - 0.1 && t < T.thud + 0.6) {
      const k = sstep(T.lift - 0.1, T.liftEnd - 0.1, t), f = sstep(T.drop, T.drop + 0.2, t), back = sstep(T.thud, T.thud + 0.5, t);
      aR = aL = lerp(lerp(0, -2.9, k), -1.5, f) * (1 - back); zR = -0.25 * k * (1 - back); zL = -zR;
    }
    if (t >= T.reach) { const k = sstep(T.reach, T.take, t); aR = aL = -1.35 * k; zR = -0.12 * k; zL = -zR; }
    hero.armR.rotation.set(aR, 0, zR); hero.armL.rotation.set(aL, 0, zL);
    // 見上げる：豪華な場面では頭を少し上げる
    hero.head.rotation.x = -0.35 * win(t, T.pillar, T.dark, 0.3);
    if (t >= T.close) { hero.eyes.forEach(e => e.scale.set(1, 0.25, 1)); } else hero.eyes.forEach(e => e.scale.set(1, 1, 1));
    // ---- お金 ----
    coins.forEach((c, i) => {
      const u = (t - THROWS[i] - 0.05) / FLIGHT;
      if (u < 0 || u > 1) { hide(c); return; }
      c.scale.setScalar(i >= 3 ? 1 : 1.25); c.position.copy(RELEASE.clone().lerp(SLOT, u)); c.position.y += 1.1 * 4 * u * (1 - u);
      c.rotation.set(t * 9, t * 4, i >= 3 ? t * 6 : 0);
    });
    if (t < T.lift - 0.1) hide(bundle);
    else {
      bundle.scale.setScalar(1);
      const hold = HERO0.clone().add(V3(0, lerp(2.0, 3.35, sstep(T.lift - 0.1, T.liftEnd - 0.1, t)), -0.35));
      const u = clamp((t - T.drop - 0.05) / (T.thud - T.drop - 0.05)), rest = V3(0.05, 1.12, 1.0);
      if (u <= 0) { bundle.position.copy(hold); bundle.rotation.set(0, 0, 0); }
      else { bundle.position.copy(hold.lerp(rest, u)); bundle.position.y += 0.6 * 4 * u * (1 - u); bundle.rotation.set(0.15 * u, 0.25 * u, 0); }
    }
    // ---- 1円：風と葉っぱ ----
    const windK = win(t, T.wind, T.windEnd, 0.2);
    streaks.forEach((s, i) => {
      const u = (t - T.wind - i * 0.15) / 0.8;
      if (u < 0 || u > 1) { hide(s); return; }
      s.scale.setScalar(1); s.position.set(lerp(-5, 4, u), 1.3 + i * 0.55, 2.8 - (i % 3) * 0.8); s.material.opacity = 0.55 * Math.sin(Math.PI * u);
    });
    shrine.shide.forEach((s, i) => { s.rotation.x = 0.5 * windK * Math.sin(t * 14 + i); s.rotation.z = 0.3 * windK * Math.sin(t * 11 + i * 2); });
    {
      const u = clamp((t - T.leaf) / (T.leafEnd - T.leaf));
      if (t < T.leaf) hide(leaf);
      else {
        leaf.scale.setScalar(1.1);
        if (u < 1) { leaf.position.set(-1.4 + 1.3 * u + 0.5 * Math.sin(u * 9), lerp(6.0, 0.03, u), 2.2); leaf.rotation.set(0.6 * Math.sin(u * 7), 0, 0.9 * Math.sin(u * 9)); }
        else { leaf.position.set(-0.1 + 0.5 * Math.sin(9), 0.03, 2.2); leaf.rotation.set(-Math.PI / 2, 0, 0.4); }
      }
    }
    // ---- 5円：鈴 ----
    { const u = t - T.bell; const a = u > 0 ? 0.45 * Math.exp(-1.3 * u) * Math.sin(TAU * 2 * u) * sstep(0, 0.1, u) : 0; shrine.bell.rotation.set(a, 0, 0.4 * a); }
    // ---- 100円：奥の光とハト ----
    const glow = sstep(T.glow, T.glow + 0.35, t) * on;
    shrine.innerM.color.setHex(0x2a1a10).lerp(new THREE.Color(0xffc860).multiplyScalar(1.5), glow);
    shrine.glowLight.intensity = 9 * glow;
    birds.forEach((b, i) => {
      const u = t - T.birds - i * 0.12;
      if (u < 0) { b.g.position.copy(b.home); b.g.rotation.set(0, 0.4 - i * 0.5, 0); b.wings.forEach((w, s) => w.rotation.z = (s ? -1 : 1) * 0.1); b.g.scale.setScalar(1.7); return; }
      if (u > 2.4) { hide(b.g); return; }
      const v = V3(-1.6 - i * 0.4, 1.5, 2.2 + i * 0.3);
      b.g.position.copy(b.home).addScaledVector(v, u).add(V3(0, 0.6 * u * u, 0));
      b.g.rotation.set(-0.3, Math.atan2(v.x, v.z), 0); b.g.scale.setScalar(1.7);
      const fl = 0.9 * Math.sin(TAU * 5 * u);
      b.wings[0].rotation.z = -fl; b.wings[1].rotation.z = fl;
    });
    // ---- 1000円：光の柱・雲・巫女 ----
    const pil = sstep(T.pillar, T.pillar + 0.35, t) * on;
    if (pil < 0.001) { hide(pillar); hide(core); } else { pillar.scale.set(1 + 0.05 * Math.sin(t * 9), pil, 1 + 0.05 * Math.sin(t * 9)); core.scale.set(1, pil, 1); pillar.material.opacity = 0.35 * pil; core.material.opacity = 0.6 * pil; }
    const part = sstep(T.clouds, T.cloudsEnd, t);
    clouds.forEach((c, s) => { c.position.x = (s ? 1 : -1) * (2.7 + 5.5 * part); });
    heaven.material.opacity = 0.9 * part * on; heaven.scale.setScalar(0.4 + 0.6 * part);
    mikos.forEach((f, i) => {
      let vis, p = f.home.clone();
      if (i < 2) { vis = t >= T.miko2; p.x = lerp(Math.sign(p.x) * 4.6, p.x, sstep(T.miko2, T.miko2End, t)); }
      else vis = t >= T.miko10 + (i - 2) * 0.06;
      if (!vis || dark >= 1) { hide(f.g); return; }
      const appear = i < 2 ? 1 : sstep(T.miko10 + (i - 2) * 0.06, T.miko10 + (i - 2) * 0.06 + 0.25, t);
      f.g.scale.setScalar(Math.max(0.0001, appear * on));
      const u = t - (i < 2 ? T.miko2End : T.miko10), ph = i * 0.9, dance = sstep(0, 0.3, u);
      p.y += 0.08 * Math.abs(Math.sin(TAU * 1.1 * u + ph)) * dance;
      f.g.position.copy(p);
      f.g.rotation.y = (i % 2 ? -0.2 : 0.2) + 0.9 * Math.sin(TAU * 0.7 * u + ph) * dance;
      f.armR.rotation.set(lerp(0, -1.4 - 1.0 * Math.sin(TAU * 1.2 * u + ph), dance), 0, 0.3 * dance);
      f.armL.rotation.set(lerp(0, -0.8 + 0.7 * Math.sin(TAU * 1.2 * u + ph), dance), 0, -0.3 * dance);
    });
    // ---- 1万円：龍・太鼓・花火 ----
    if (t < T.dragon || dark >= 1) { hide(dragon.g); }
    else {
      dragon.g.scale.setScalar(on);
      const u = t - T.dragon, thH = -1.2 + 2.5 * u;
      const pos = i => { const ui = u - i * 0.02; const p = pathAt(thH - i * 0.08, t); p.y += 12 * (1 - sstep(0, 0.9, ui)); p.x -= 4 * (1 - sstep(0, 0.9, ui)); return p; };
      dragon.segs.forEach((s, i) => s.position.copy(pos(i + 1)).add(V3(0, 0.12 * Math.sin(t * 6 - i * 0.4), 0)));
      const h = pos(0); dragon.head.position.copy(h); const ahead = pathAt(thH + 0.1, t); ahead.y += 12 * (1 - sstep(0, 0.9, u + 0.04)); ahead.x -= 4 * (1 - sstep(0, 0.9, u + 0.04));
      dragon.head.lookAt(ahead); dragon.head.scale.setScalar(1.25);
    }
    if (t < T.dragon || dark >= 1) hide(taiko.g);
    else {
      let hit = 0; for (const x of TL.TAIKO) if (t >= x) hit = Math.exp(-12 * (t - x));
      taiko.g.scale.setScalar(sstep(T.dragon, T.dragon + 0.25, t) * on + 0.0001); taiko.d.scale.setScalar(1 + 0.1 * hit);
    }
    TL.FIREWORKS.forEach((tf, j) => {
      const u = t - tf, live = u >= 0 && u < 1.4 && on > 0.5;
      for (let i = 0; i < FW_N; i++) {
        const id = j * FW_N + i;
        if (!live) { M4.makeScale(0, 0, 0); fw.setMatrixAt(id, M4); continue; }
        P.copy(fwCen[j]).addScaledVector(fwDir[id], 3.0 * (1 - Math.exp(-3.5 * u))); P.y -= 0.6 * u * u;
        const s = 1.3 * (1 - u / 1.4); M4.compose(P, Q, S.set(s, s, s)); fw.setMatrixAt(id, M4);
      }
    });
    fw.instanceMatrix.needsUpdate = true;
    // ---- 戸と手と領収書 ----
    shrine.doors[1].position.x = 0.5 + 0.38 * sstep(T.door, T.doorEnd, t);
    const armStart = V3(0.18, 1.95, -1.1), armEnd = V3(0.62, 1.95, 1.05);
    const ext = sstep(T.arm, T.armEnd, t) * (1 - sstep(T.retract, T.retractEnd, t));
    if (ext < 0.01 || t >= T.close) { hide(sleeve); hide(handOut); }
    else { const tip = armStart.clone().lerp(armEnd, ext); between(sleeve, armStart, tip); handOut.scale.setScalar(1); handOut.position.copy(tip); }
    if (t < T.arm || (t >= T.retractEnd && t < T.take)) hide(receipt);
    else {
      receipt.scale.setScalar(1);
      const tip = armStart.clone().lerp(armEnd, sstep(T.arm, T.armEnd, t)).add(V3(0.08, 0.05, 0.05));
      const held = hero.g.position.clone().add(V3(0, 1.85, -0.95));
      receipt.position.copy(tip.lerp(held, sstep(T.take - 0.1, T.take + 0.15, t)));
      receipt.rotation.set(0, 0, 0.06 * (1 - sstep(T.take, T.take + 0.3, t)));
    }
    camAt(t, cam);
  }
  const samples = t => THROWS.some(x => t > x - 0.4 && t < x + 0.6) || (t > T.lift - 0.2 && t < T.thud + 0.2) ? 16 : t >= T.dragon && t < T.dark ? 12 : 8;
  const bloom = t => t >= T.dark ? 0.15 : t >= T.glow ? 0.55 : 0.22;
  return { scene, cam, update, samples, bloom, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>お賽銭の額</b>で<br>神様の対応が変わる', { to: T.title });
    ui.header(t, 'お賽銭の額で神様の対応が変わる');
    if (t >= T.title && t < T.close) {
      let i = -1; TL.AMOUNT_AT.forEach((x, k) => { if (t >= x) i = k; });
      ui.counter(t, { pill: 'お賽銭', num: i < 0 ? '0' : LABELS[i], unit: '円', popAt: i < 0 ? -9 : TL.AMOUNT_AT[i] });
    }
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, T.close, { pre: 0.05, post: 0.3 });
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
