// 059 1円玉を作るのに3円かかる
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '1円玉を作るのに3円かかる', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const WALL = 0x7890ad, DESK = 0xd2cdc3;

// ============ 1円玉 ============
// 浮き彫り風に描く：暗い影 → 明るい縁 → 本体
function emboss(g, draw) {
  g.save(); g.translate(3, 3); g.fillStyle = g.strokeStyle = 'rgba(70,74,82,0.85)'; draw(g); g.restore();
  g.save(); g.translate(-2, -2); g.fillStyle = g.strokeStyle = 'rgba(255,255,255,0.95)'; draw(g); g.restore();
  g.fillStyle = g.strokeStyle = '#c9ccd2'; draw(g);
}
function coinBase(g, w) {
  const gr = g.createRadialGradient(w * 0.42, w * 0.38, 10, w / 2, w / 2, w / 2);
  gr.addColorStop(0, '#f1f2f4'); gr.addColorStop(0.7, '#d3d6db'); gr.addColorStop(1, '#aeb2b9');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
  // ふちの内側の段
  g.lineWidth = 8; g.strokeStyle = 'rgba(90,95,104,0.7)'; g.beginPath(); g.arc(w / 2, w / 2, w * 0.43, 0, TAU); g.stroke();
  g.lineWidth = 4; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(w / 2 - 2, w / 2 - 2, w * 0.415, 0, TAU); g.stroke();
}
let texC = null;
function coinTex() {
  if (texC) return texC;
  const front = canvasTex(512, 512, (g, w) => {
    coinBase(g, w);
    // 若木：真ん中の茎と、左右に3対の葉、先に芽
    emboss(g, c => {
      c.lineWidth = 13; c.lineCap = 'round';
      c.beginPath(); c.moveTo(256, 372); c.quadraticCurveTo(250, 270, 256, 150); c.stroke();
      const leaf = (x, y, a, s) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.ellipse(0, -46 * s, 20 * s, 48 * s, 0, 0, TAU); c.fill(); c.restore(); };
      for (const [y, s] of [[330, 1.15], [268, 1.0], [210, 0.85]]) { leaf(254, y, -0.95, s); leaf(256, y, 0.95, s); }
      leaf(256, 160, 0, 0.75);
      c.beginPath(); c.ellipse(256, 382, 60, 10, 0, 0, TAU); c.fill();
    });
    g.textAlign = 'center'; g.textBaseline = 'middle';
    emboss(g, c => { c.font = 'bold 50px "Noto Sans CJK JP"'; c.fillText('日 本 国', 256, 96); c.font = 'bold 46px "Noto Sans CJK JP"'; c.fillText('一　円', 256, 432); });
  });
  const back = canvasTex(512, 512, (g, w) => {
    coinBase(g, w);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    emboss(g, c => { c.font = 'bold 250px "Noto Sans CJK JP"'; c.fillText('1', 256, 250); c.font = 'bold 40px "Noto Sans CJK JP"'; c.fillText('令和 六 年', 256, 420); });
  });
  const edge = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#c4c7cd'; g.fillRect(0, 0, w, h); g.fillStyle = '#8d929a'; g.fillRect(0, h - 10, w, 10); g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, 6); }, [8, 1]);
  return (texC = { front, back, edge });
}
const coinMat = map => new THREE.MeshStandardMaterial({ color: 0xffffff, map, metalness: 0.55, roughness: 0.34 });
// 半径 1、厚さ 0.15。面は +z 向き（立った姿）。平らに置くときは rotation.x = -π/2
function makeCoin() {
  const T = coinTex(), g = new THREE.Group();
  const side = mesh(new THREE.CylinderGeometry(1, 1, 0.15, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8cbd1, metalness: 0.6, roughness: 0.3 }));
  side.rotation.x = Math.PI / 2; g.add(side);
  const f = mesh(new THREE.CircleGeometry(1, 64), coinMat(T.front)); f.position.z = 0.075; g.add(f);
  const b = mesh(new THREE.CircleGeometry(1, 64), coinMat(T.back)); b.position.z = -0.075; b.rotation.y = Math.PI; g.add(b);
  const rimM = new THREE.MeshStandardMaterial({ color: 0xd9dce1, metalness: 0.6, roughness: 0.3 });
  for (const z of [0.075, -0.075]) { const r = mesh(new THREE.TorusGeometry(0.955, 0.045, 8, 64), rimM); r.position.z = z; g.add(r); }
  return g;
}

function deskAndWall(scene, deskY = 0) {
  const desk = mesh(new THREE.PlaneGeometry(80, 80), M(DESK, { roughness: 0.55 }), false); desk.rotation.x = -Math.PI / 2; desk.position.y = deskY; scene.add(desk);
  const wall = mesh(new THREE.PlaneGeometry(120, 60), M(WALL, { roughness: 0.9 }), false); wall.position.set(0, 20, -14); scene.add(wall);
}
function baseScene(stage, { amb = 0.3, sun = 1.15, pos = [5, 12, 9], range = 8, env = 0.45 } = {}) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(WALL);
  lights(scene, stage, { amb, sun, pos, range, env });
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 300);
  return { scene, cam };
}

// ============ ① 費用 ============
function buildCost(stage) {
  const { scene, cam } = baseScene(stage, { range: 7 });
  deskAndWall(scene);
  const pillar = mesh(new RoundedBoxGeometry(2.4, 2.9, 1.4, 4, 0.12), M(0xf4f4f2)); pillar.position.set(0, 1.45, -1.6); scene.add(pillar);
  const hero = makeCoin(); hero.scale.setScalar(1.4); hero.position.set(0, 2.9 + 1.4, -1.6); scene.add(hero);
  const plateT = canvasTex(1024, 160, (g, w, h) => { g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b1b1b'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('費用', w / 2, h / 2 + 4); });
  const tray = mesh(new THREE.BoxGeometry(5.6, 0.8, 1.6), [M(0xf6f6f4), M(0xf6f6f4), M(0xf6f6f4), M(0xf6f6f4), new THREE.MeshStandardMaterial({ map: plateT, roughness: 0.6 }), M(0xf6f6f4)]);
  tray.position.set(0, 0.4, 1.2); scene.add(tray);
  const costs = [-1.62, 0, 1.62].map(x => { const c = makeCoin(); c.position.set(x, 0.8 + 0.82, 1.2); scene.add(c); return c; });
  function update(t) {
    hero.rotation.y = 0.3 * Math.sin(t * 1.7);
    costs.forEach((c, i) => {
      const k = clamp((t - TL.COST[i]) / 0.25), s = k <= 0 ? 0.0001 : 0.74 * (k < 1 ? 1.25 * Math.sin(k * Math.PI * 0.62) / Math.sin(Math.PI * 0.62) : 1) * (1 + 0.12 * Math.exp(-(t - TL.COST[i] - 0.25) * 8) * (k >= 1 ? 1 : 0));
      c.scale.setScalar(Math.max(0.0001, s)); c.position.y = 0.8 + Math.max(0, s);
      c.rotation.y = 0.25 * Math.sin(t * 1.5 + i * 1.3);
    });
    const z = lerp(12.2, 11.6, sstep(0, CUT.s2, t));
    cam.position.set(0, 4.6, z); cam.lookAt(0, 3.1, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.08 };
}

// ============ ② はかり ============
function buildScale(stage) {
  const { scene, cam } = baseScene(stage, { pos: [4, 12, 6], range: 6 });
  deskAndWall(scene);
  const body = mesh(new RoundedBoxGeometry(5.2, 1.3, 5.2, 4, 0.25), M(0x2b2f36, { roughness: 0.45 })); body.position.y = 0.65; scene.add(body);
  const plate = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.14, 64), M(0xc9ccd2, { metalness: 0.6, roughness: 0.3 })); plate.position.y = 1.37; scene.add(plate);
  // 表示窓（数字は毎コマ描き直す）
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const dtex = new THREE.CanvasTexture(cv); dtex.colorSpace = THREE.SRGBColorSpace;
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: dtex, toneMapped: false }));
  disp.position.set(0, 0.65, 2.61); scene.add(disp);
  let last = '';
  const draw = s => {
    if (s === last) return; last = s;
    const g = cv.getContext('2d'); g.fillStyle = '#0d1a10'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#7dff8a'; g.font = 'bold 104px "Noto Sans CJK JP"'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(s, 470, 68);
    dtex.needsUpdate = true;
  };
  const coin = makeCoin(); coin.rotation.x = -Math.PI / 2; scene.add(coin);
  const P = TL.SCALE, top = 1.44 + 0.075;
  function update(t) {
    const tau = clamp(t - P.drop, 0, P.land - P.drop), fall = 6 - (6 - top) * (tau / (P.land - P.drop)) ** 2;
    coin.position.set(0, t < P.land ? fall : top, 0);
    coin.rotation.z = t < P.land ? 0.8 * (1 - tau / (P.land - P.drop)) : 0;
    coin.rotation.x = -Math.PI / 2 + (t < P.land ? 0.3 * (1 - tau / (P.land - P.drop)) : 0);
    let v = 0;
    if (t >= P.land) { const k = (t - P.land) / (P.settle - P.land); v = k >= 1 ? 1 : k < 0.33 ? 1.04 : k < 0.66 ? 0.97 : 1.01; }
    draw(v.toFixed(2) + ' g');
    const k = sstep(CUT.s2, CUT.s3, t);
    cam.position.set(0, lerp(7.4, 7.1, k), lerp(9.6, 9.2, k)); cam.lookAt(0, 0.75, 0.6);
  }
  return { scene, cam, update, samples: t => (t > P.drop && t < P.land + 0.1 ? 16 : 6), bloom: () => 0.08 };
}

// ============ ③ 水に浮く ============
function buildWater(stage) {
  const { scene, cam } = baseScene(stage, { pos: [4, 14, 7], range: 7 });
  deskAndWall(scene);
  const R = 2.2, HG = 5.0, HW = 4.2;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.92, HG, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xe8f4ff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = HG / 2; scene.add(glass);
  const lip = mesh(new THREE.TorusGeometry(R, 0.05, 8, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, roughness: 0.05 }), false); lip.rotation.x = Math.PI / 2; lip.position.y = HG; scene.add(lip);
  const bottom = mesh(new THREE.CylinderGeometry(R * 0.92, R * 0.92, 0.25, 64), new THREE.MeshStandardMaterial({ color: 0xdfeefa, transparent: true, opacity: 0.5, roughness: 0.1 }), false); bottom.position.y = 0.125; scene.add(bottom);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.98 - 0.02, R * 0.92 - 0.02, HW - 0.25, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x5aa8e6, transparent: true, opacity: 0.38, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }));
  water.position.y = 0.25 + (HW - 0.25) / 2; scene.add(water);
  const surf = new THREE.Mesh(new THREE.CircleGeometry(R * 0.98 - 0.02, 64), new THREE.MeshStandardMaterial({ color: 0x8cc6f2, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.2, depthWrite: false }));
  surf.rotation.x = -Math.PI / 2; surf.position.y = HW; scene.add(surf);
  // 1円玉のまわりの水面のくぼみ（光る輪）
  const dimple = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.05, 8, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, roughness: 0.05 }));
  dimple.rotation.x = -Math.PI / 2; scene.add(dimple);
  const coin = makeCoin(); scene.add(coin);
  // 指（人さし指と親指）
  const skin = M(0xf2c7a0, { roughness: 0.6 });
  const hand = new THREE.Group(); scene.add(hand);
  const palm = mesh(new RoundedBoxGeometry(1.6, 1.0, 2.0, 3, 0.4), skin); palm.position.set(2.1, 2.6, -0.4); hand.add(palm);
  const index = mesh(new THREE.CapsuleGeometry(0.28, 2.2, 6, 16), skin); index.position.set(1.0, 1.4, -0.2); index.rotation.z = 0.75; hand.add(index);
  const thumb = mesh(new THREE.CapsuleGeometry(0.3, 1.5, 6, 16), skin); thumb.position.set(1.15, 1.75, 0.75); thumb.rotation.set(-0.5, 0, 0.85); hand.add(thumb);
  const nail = mesh(new THREE.SphereGeometry(0.2, 12, 8), M(0xf7dccb, { roughness: 0.3 }), false); nail.scale.set(1, 0.4, 1); nail.position.set(0.4, 0.55, -0.2); hand.add(nail);
  const P = TL.WATER;
  function update(t) {
    // 1円玉
    const k = sstep(P.down0, P.down1, t);
    let y = lerp(HW + 2.2, HW + 0.02, k), tilt = 0.25 * (1 - k), cx = 0.15;
    let dim = 0;
    if (t >= P.down1 && t < P.poke1) { y = HW + 0.02 + 0.03 * Math.sin(TAU * 1.2 * (t - P.down1)); dim = 0.55; tilt = 0.03 * Math.sin(TAU * 0.9 * (t - P.down1)); }
    if (t >= P.poke1) { const s = clamp((t - P.poke1) / (P.sink1 - P.poke1)); y = lerp(HW, 0.25 + 0.15, s * s); tilt = 1.1 * Math.sin(Math.PI * s) + 0.05; cx = 0.15 + 0.35 * s; dim = 0.55 * (1 - clamp(s * 4)); }
    coin.position.set(cx, y, 0); coin.rotation.set(-Math.PI / 2 + tilt, 0, 0.4);
    dimple.position.set(cx, HW + 0.005, 0); dimple.material.opacity = dim; dimple.scale.setScalar(1 + 0.04 * Math.sin(TAU * 1.2 * t));
    // 手：つまんで下ろす → 上へ → 下りてつつく → 上へ
    let hy, hx = 0;
    if (t < P.down1) hy = y - HW - 0.02 + 0.6;
    else if (t < P.poke0) hy = 0.6 + 3.4 * sstep(P.up - 0.1, P.up + 0.5, t);
    else if (t < P.poke1) hy = lerp(4.0, 0.35, sstep(P.poke0, P.poke1, t));
    else hy = lerp(0.35, 4.5, sstep(P.poke1 + 0.1, P.sink1 + 0.1, t));
    if (t >= P.down1 && t < P.poke0) hx = 0.6 * sstep(P.up - 0.1, P.up + 0.5, t);
    hand.position.set(cx - 0.15 + hx + 0.35, HW + hy - 1.0, 0);
    // 離すと親指が開く
    const open = t < P.down1 ? 0 : t < P.poke0 ? sstep(P.down1, P.down1 + 0.2, t) : 1;
    thumb.rotation.x = -0.5 - 0.5 * open; thumb.visible = true;
    const zc = sstep(CUT.s3, CUT.s4, t);
    cam.position.set(0, lerp(10.2, 9.8, zc), lerp(10.6, 10.2, zc)); cam.lookAt(0, 2.6, 0);
  }
  return { scene, cam, update, samples: t => (t > P.poke1 - 0.1 && t < P.sink1 ? 12 : 6), bloom: () => 0.08 };
}

// ============ ④ レジ ============
function buildRegi(stage) {
  const { scene, cam } = baseScene(stage, { pos: [3, 12, 8], range: 6, env: 0.7 });
  scene.background = new THREE.Color(0xa7c3d9);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xcfc6b8), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(60, 30), M(0xa7c3d9), false); wall.position.set(0, 10, -5); scene.add(wall);
  // 棚
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
    const sh = mesh(new THREE.BoxGeometry(1.6, 0.1, 0.6), M(0xffffff)); sh.position.set(-3.2 + i * 3.2, 2.6 + j * 1.2, -4.6); scene.add(sh);
    const r = rng(i * 7 + j * 3 + 1);
    for (let q = 0; q < 4; q++) { const b = mesh(new THREE.BoxGeometry(0.3, 0.45 + r() * 0.3, 0.3), M([0xe5484d, 0xffc53d, 0x3b82f6, 0x22b573][(i + j + q) % 4])); b.position.set(-3.75 + i * 3.2 + q * 0.37, 2.65 + j * 1.2 + 0.3, -4.6); scene.add(b); }
  }
  const CT = 1.35;
  const counter = mesh(new RoundedBoxGeometry(1.9, CT, 1.5, 3, 0.06), M(0xc8a27a, { roughness: 0.7 })); counter.position.set(0, CT / 2, 0); scene.add(counter);
  const regi = new THREE.Group(); regi.position.set(0.55, CT, -0.35); scene.add(regi);
  const rb = mesh(new RoundedBoxGeometry(0.75, 0.32, 0.6, 2, 0.05), M(0x3a3f47)); rb.position.y = 0.16; regi.add(rb);
  const scr = mesh(new RoundedBoxGeometry(0.6, 0.42, 0.06, 2, 0.02), M(0x3a3f47)); scr.position.set(0, 0.6, -0.15); scr.rotation.x = -0.25; regi.add(scr);
  const scrT = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), new THREE.MeshBasicMaterial({ color: 0x67e3ff, toneMapped: false })); scrT.position.set(0, 0.6, -0.115); scrT.rotation.x = -0.25; regi.add(scrT);
  const tray = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 32), M(0x2f6b45, { roughness: 0.9 })); tray.position.set(-0.3, CT + 0.015, 0.25); scene.add(tray);

  const cust = makeFigure({ shirt: 0x2f7df6, standing: true }); cust.g.position.set(-1.6, 0, 0.35); cust.g.rotation.y = Math.PI / 2 - 0.55; scene.add(cust.g);
  const clerk = makeFigure({ shirt: 0x22b573, cap: 0x22b573, standing: true }); clerk.g.position.set(1.6, 0, -0.1); clerk.g.rotation.y = -Math.PI / 2 + 0.55; scene.add(clerk.g);
  // 店員の手のひら（止める）
  const skin = M(0xffd9b3);
  const palm = mesh(new RoundedBoxGeometry(0.4, 0.09, 0.4, 2, 0.04), skin); palm.position.set(0, -0.92, 0.12); clerk.armR.add(palm);
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.045, 0.2, 4, 8), skin); f.rotation.x = Math.PI / 2; f.position.set(-0.15 + i * 0.1, -0.92, 0.42); clerk.armR.add(f); }
  // 客の手から1円玉の山
  const n = TL.REGI.n, R0 = 0.19;
  const T = coinTex();
  const geo = new THREE.CylinderGeometry(R0, R0, 0.05, 24);
  const inst = new THREE.InstancedMesh(geo, [new THREE.MeshStandardMaterial({ color: 0xc8cbd1, metalness: 0.6, roughness: 0.3 }), coinMat(T.front), coinMat(T.back)], n);
  inst.castShadow = true; inst.receiveShadow = true; scene.add(inst);
  cust.armL.rotation.x = -1.25; cust.g.updateMatrixWorld(true);
  const handP = cust.armL.localToWorld(V3(0, -0.9, 0));
  const pile = V3(-0.35, CT, 0.2);
  const r = rng(59), P = TL.REGI, G = 14;
  const coins = [];
  for (let i = 0; i < n; i++) {
    const rad = 0.5 * Math.sqrt(r()), a = r() * TAU, fr = i / n;
    const ty = CT + 0.02 + 0.5 * Math.max(0, 1 - rad / 0.55) * Math.min(1, 0.3 + fr) + 0.02 * r();
    const start = V3(handP.x + (r() - 0.5) * 0.12, handP.y - 0.1, handP.z + (r() - 0.5) * 0.12);
    const ft = Math.sqrt(2 * (start.y - ty) / G);
    const t0 = P.pour0 + (P.pour1 - P.pour0 - ft) * fr;
    coins.push({ start, end: V3(pile.x + rad * Math.cos(a), ty, pile.z + rad * Math.sin(a)), t0, ft, rx: (r() - 0.5) * 0.8, rz: (r() - 0.5) * 0.8, spin: (r() - 0.5) * 30 });
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = V3(), sv = V3();
  function update(t) {
    const shake = t > P.pour0 && t < P.pour1 ? 0.12 * Math.sin(TAU * 5 * t) : 0;
    cust.armL.rotation.x = -1.25 + shake;
    const stop = sstep(P.stop0, P.stop1, t);
    clerk.armR.rotation.x = -1.4 * stop; clerk.armR.rotation.z = 0.15 * stop;
    clerk.inner.rotation.z = 0;
    for (const x of clerk.eyes) x.scale.setScalar(1);
    const surprise = sstep(P.stop1, P.stop1 + 0.15, t);
    for (const x of cust.eyes) x.scale.setScalar(1 + 0.6 * surprise);
    cust.mouth.scale.set(1, 0.5 + 1.0 * surprise, 0.4);
    clerk.mouth.scale.set(1.3, 0.4, 0.4);
    coins.forEach((c, i) => {
      const tau = t - c.t0;
      if (tau < 0) { sv.setScalar(0.0001); pv.copy(c.start); e.set(0, 0, 0); }
      else if (tau < c.ft) { const k = tau / c.ft; pv.set(lerp(c.start.x, c.end.x, k), c.start.y - 0.5 * G * tau * tau, lerp(c.start.z, c.end.z, k)); sv.setScalar(1); e.set(c.rx + c.spin * tau, 0, c.rz + 0.7 * c.spin * tau); }
      else { pv.copy(c.end); sv.setScalar(1); e.set(c.rx, 0, c.rz); }
      q.setFromEuler(e); m4.compose(pv, q, sv); inst.setMatrixAt(i, m4);
    });
    inst.instanceMatrix.needsUpdate = true;
    const k = sstep(CUT.s4, CUT.s5, t);
    cam.position.set(0, lerp(2.9, 2.8, k), lerp(8.2, 7.8, k)); cam.lookAt(0, 1.75, 0);
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.08 };
}

// ============ ⑤ 塔 ============
const towerH = t => Math.min(TL.TOWER.H0 * Math.exp(TL.TOWER.K * (Math.min(t, TL.TOWER.end) - CUT.s5)), TL.TOWER.H0 * Math.exp(TL.TOWER.K * (TL.TOWER.end - CUT.s5)));
export const H_END = TL.TOWER.H0 * Math.exp(TL.TOWER.K * (TL.TOWER.end - CUT.s5));
function buildTower(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x6fb2ff);
  const sun = lights(scene, stage, { amb: 0.35, sun: 1.15, pos: [6, 14, 8], range: 12, env: 0.45 });
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 2e5);
  const FLOOR = -80, CEIL = TL.TOWER.ceil, ER = 25000;
  // 部屋
  const floor = mesh(new THREE.PlaneGeometry(400, 400), M(0xb89a78), false); floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR; scene.add(floor);
  for (const [x, z, ry] of [[0, -200, 0], [-200, 0, Math.PI / 2], [200, 0, -Math.PI / 2], [0, 200, Math.PI]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(400, CEIL - FLOOR), M(WALL, { roughness: 0.9 })); w.position.set(x, (CEIL + FLOOR) / 2, z); w.rotation.y = ry; scene.add(w);
  }
  const desk = mesh(new THREE.BoxGeometry(120, 4, 70), M(DESK, { roughness: 0.55 })); desk.position.y = -2; scene.add(desk);
  for (const [x, z] of [[-55, -30], [55, -30], [-55, 30], [55, 30]]) { const l = mesh(new THREE.BoxGeometry(4, 76, 4), M(0x9aa0a8)); l.position.set(x, -42, z); scene.add(l); }
  // 天井（穴あき）と屋根
  const HOLE = 4, roofM = M(0xf2f2ef);
  const slab = (w, d, x, z) => { const s = mesh(new THREE.BoxGeometry(w, 12, d), roofM, false); s.position.set(x, CEIL + 6, z); scene.add(s); };
  slab(400, 200 - HOLE, 0, -(200 + HOLE) / 2); slab(400, 200 - HOLE, 0, (200 + HOLE) / 2); slab(200 - HOLE, 2 * HOLE, -(200 + HOLE) / 2, 0); slab(200 - HOLE, 2 * HOLE, (200 + HOLE) / 2, 0);
  const roof = mesh(new THREE.ConeGeometry(300, 90, 4), M(0xb5483f), false); roof.rotation.y = Math.PI / 4; roof.position.y = CEIL + 12 + 45; roof.visible = false; scene.add(roof);
  // 天井の破片
  const r = rng(5), chunks = [];
  for (let i = 0; i < 14; i++) { const c = mesh(new THREE.BoxGeometry(1 + r() * 1.5, 0.8, 1 + r() * 1.5), roofM); const a = r() * TAU; chunks.push({ c, a, v: 6 + r() * 10, up: 14 + r() * 14, s: r() * 6 - 3 }); scene.add(c); }
  const tCeil = CUT.s5 + Math.log(CEIL / TL.TOWER.H0) / TL.TOWER.K;
  // 地球と雲
  const sunDir = V3(0.4, 0.75, 0.55).normalize();
  const earth = makeEarth(sunDir); earth.g.scale.setScalar(ER / 10); earth.g.position.set(0, FLOOR - ER - 1, 0); earth.g.rotation.set(0.3, 0, Math.PI / 2 + 0.25); scene.add(earth.g);
  earth.halves[1].children[1].visible = false; earth.halves[0].children[1].visible = false;
  const cloudT = canvasTex(1024, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); const rr = rng(11);
    for (let i = 0; i < 160; i++) { const x = rr() * w, y = rr() * h, s = 20 + rr() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, s); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); }
  }, [40, 20]);
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(ER + TL.TOWER.cloud, 128, 64), new THREE.MeshLambertMaterial({ map: cloudT, transparent: true, depthWrite: false, side: THREE.DoubleSide, emissive: 0x9aa7b5 }));
  clouds.position.copy(earth.g.position); clouds.rotation.z = Math.PI / 2; scene.add(clouds);
  const stars = makeStars(1500, 3, 9e4); stars.material.transparent = true; scene.add(stars);
  // 塔
  const T = coinTex();
  const edgeT = T.edge.clone(); edgeT.wrapS = edgeT.wrapT = THREE.RepeatWrapping; edgeT.needsUpdate = true;
  const tower = new THREE.Group(); scene.add(tower);
  const col = mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0xffffff, map: edgeT, metalness: 0.55, roughness: 0.3 }));
  col.geometry.translate(0, 0.5, 0); tower.add(col);
  const cap = mesh(new THREE.CircleGeometry(1, 64), coinMat(T.front)); cap.rotation.x = -Math.PI / 2; tower.add(cap);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); tower.add(glow);
  const sky = new THREE.Color(0x6fb2ff), space = new THREE.Color(0x02030a);
  const P = TL.TOWER;
  function update(t) {
    const h = towerH(t);
    const d0 = 6 * Math.max(1, h / 40) ** 0.75;
    const pull = sstep(P.pull, P.end + 0.3, t), d = d0 * lerp(1, 40, pull ** 1.6);
    const rad = Math.max(1, d0 / 7);
    col.scale.set(rad, h, rad); edgeT.repeat.set(10, h / 0.15);
    cap.position.y = h + 0.001; cap.scale.setScalar(rad);
    glow.position.y = h; glow.scale.setScalar(rad * 2.2); glow.material.opacity = 0.6 * pull;
    // 天井の破片
    chunks.forEach(({ c, a, v, up, s }) => {
      const tau = t - tCeil;
      if (tau < 0) { c.scale.setScalar(0.0001); c.position.set(0, CEIL, 0); return; }
      c.scale.setScalar(1);
      c.position.set(Math.cos(a) * (2 + v * tau), CEIL + 6 + up * tau - 20 * tau * tau, Math.sin(a) * (2 + v * tau));
      c.rotation.set(s * tau, s * tau * 0.7, 0);
    });
    // 空の色：雲より上で暗くなる
    const dark = sstep(P.cloud * 0.8, P.cloud * 4, h);
    scene.background.copy(sky).lerp(space, dark);
    stars.material.opacity = dark; stars.position.copy(cam.position);
    clouds.material.opacity = 0.9 * (1 - 0.5 * dark);
    // カメラ：先の横から
    const dir = V3(0.78, lerp(0.12, 0.05, pull), 0.62).normalize();
    const look = V3(0, lerp(h - d0 * 0.25, h * 0.5, pull), 0);
    cam.position.copy(V3(0, h, 0)).addScaledVector(dir, d);
    cam.position.y = Math.max(cam.position.y, FLOOR + 10);
    cam.near = Math.max(0.5, d * 0.03); cam.updateProjectionMatrix();
    cam.lookAt(look);
    sun.shadow.camera.position; // 影は机のまわりだけ
  }
  return { scene, cam, update, samples: t => (t < P.end ? 16 : 8), bloom: t => 0.08 + 0.3 * sstep(P.pull, P.end, t) };
}

// ============ ⑥ 落ちて回る ============
function buildSpin(stage) {
  const { scene, cam } = baseScene(stage, { pos: [4, 12, 7], range: 5 });
  deskAndWall(scene);
  const coin = makeCoin(); scene.add(coin);
  const P = TL.SPIN;
  function update(t) {
    const R = 1, th = 0.075;
    if (t < P.land) {
      const tau = clamp(t - P.fall0, 0, P.land - P.fall0), k = tau / (P.land - P.fall0);
      const a = TL.spinTilt(P.land);
      coin.rotation.set(0, 0, 0); coin.rotation.order = 'YXZ';
      coin.rotation.y = 6 * (1 - k); coin.rotation.x = -Math.PI / 2 + a + 2.5 * (1 - k);
      coin.position.set(0, lerp(14, R * Math.sin(a) + th, k * k), 0);
    } else {
      const a = TL.spinTilt(t), psi = TL.spinPsi(t);
      coin.rotation.order = 'YXZ'; coin.rotation.set(-Math.PI / 2 + a, psi, 0);
      coin.position.set(0, R * Math.sin(a) + th * Math.cos(a), 0);
    }
    const k = sstep(CUT.s6, TL.DUR, t);
    cam.position.set(0, lerp(4.6, 4.2, k), lerp(5.0, 4.6, k)); cam.lookAt(0, 0.55, 0);
  }
  return { scene, cam, update, samples: t => (t < P.stop + 0.1 ? 24 : 4), bloom: () => 0.08 };
}

// ============ 自前の小さな文字 ============
function createText() {
  const root = document.getElementById('ui');
  const e = document.createElement('div'); e.className = 't';
  e.style.cssText = 'left:540px;top:398px;font-size:48px;-webkit-text-stroke:9px #000;transform:translate(-50%,-50%);opacity:0';
  e.textContent = 'と言われる'; root.appendChild(e);
  return t => { const [a, b] = TL.SUBNOTE; e.style.opacity = t >= a && t < b ? sstep(a, a + 0.2, t) * (1 - sstep(b - 0.25, b, t)) : 0; };
}

export default function ({ ui }) {
  const stage = createStage();
  const s1 = buildCost(stage), s2 = buildScale(stage), s3 = buildWater(stage), s4 = buildRegi(stage), s5 = buildTower(stage), s6 = buildSpin(stage);
  const pickScene = t => (t < CUT.s2 ? s1 : t < CUT.s3 ? s2 : t < CUT.s4 ? s3 : t < CUT.s5 ? s4 : t < CUT.s6 ? s5 : s6);
  const sub = createText();
  function frame(t) {
    stage.draw(pickScene(t), t, FPS);
    ui.title(t, '1円玉を作るのに<br><b>3円かかる</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    sub(t);
    ui.header(t, '1円玉を作るのに3円かかる', { from: TL.HEADER[0], to: TL.HEADER[1] });
    if (t >= TL.SCALE.show && t < CUT.s3) ui.counter(t, { label: '重さ', num: '1', unit: 'g', popAt: TL.SCALE.settle });
    else if (t >= TL.WATER.show && t < CUT.s4) ui.counter(t, { label: 'そっと置くと', num: '浮く', popAt: TL.WATER.show });
    else if (t >= TL.REGI.show && t < CUT.s5) ui.counter(t, { label: '一度に', num: '20', unit: '枚まで', popAt: TL.REGI.show });
    else if (t >= TL.TOWER.show && t < CUT.s6) {
      const km = 150 * towerH(t) / H_END;
      ui.counter(t, { label: '1億円ぶん', num: km < 10 ? km.toFixed(1) : String(Math.round(km)), unit: 'km', popAt: t >= TL.TOWER.end ? TL.TOWER.end : TL.TOWER.show });
    } else if (t >= TL.SPIN.show) ui.counter(t, { label: '費用', num: '約3億', unit: '円', popAt: TL.SPIN.show });
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.18 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
