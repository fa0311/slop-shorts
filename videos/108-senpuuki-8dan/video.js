// 108 扇風機の「強」の先に、あと8段階あった
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '扇風機の「強」の先に、あと8段階あった', duration: TL.DUR, fps: TL.FPS };
const { FPS, P, LAG, te, since, levelAt } = TL;
const Q = new THREE.Quaternion(), E = new THREE.Euler(), PV = V3(), SV = V3(1, 1, 1);
const D = new THREE.Object3D();

// ボタンの位置
const FX = 2.0, BTN_X = FX - 0.55, LBL_X = FX - 0.9, BTN_TOP = 0.39;
const bz = i => -2.42 + 0.44 * i;

// ---------- 共通の部品 ----------
function labelTex(text, i) {
  return canvasTex(512, 256, (g, w, h) => {
    const warn = i === 10;
    g.fillStyle = '#222'; g.fillRect(0, 0, w, h);
    g.fillStyle = warn ? '#ffe033' : '#ffffff'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = warn ? '#e01010' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 190; g.font = `bold ${fs}px "Noto Sans CJK JP"`;
    while (g.measureText(text).width > 470) { fs -= 4; g.font = `bold ${fs}px "Noto Sans CJK JP"`; }
    g.fillText(text, w / 2, h / 2 + 8);
  });
}

function makeHero() {
  const f = makeFigure({ shirt: 0x2f7df6, standing: true });
  const hairM = M(0x1d1d22, { roughness: 0.6 });
  const scalp = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, TAU, 0, 1.3), hairM); scalp.rotation.x = -0.45; f.head.add(scalp);
  const strands = [];
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Group(), x = (i - 3) * 0.13; p.position.set(x, 0.5 - Math.abs(x) * 0.3, 0.24);
    const s = mesh(new THREE.BoxGeometry(0.11, 0.05, 0.7), hairM); s.position.z = -0.35; p.add(s); f.head.add(p); strands.push(p);
  }
  const towel = mesh(new THREE.TorusGeometry(0.44, 0.12, 10, 28), M(0xf4f4f0, { roughness: 1 })); towel.rotation.x = Math.PI / 2; towel.position.y = 2.1; f.inner.add(towel);
  const cheeks = [-1, 1].map(s => { const c = mesh(new THREE.SphereGeometry(0.17, 16, 12), M(0xffd0a8, { roughness: 0.7 })); c.position.set(s * 0.3, -0.14, 0.33); f.head.add(c); return c; });
  const hand = new THREE.Group(); hand.position.y = -0.86; f.armL.add(hand);
  const stick = mesh(new THREE.BoxGeometry(0.07, 0.34, 0.03), M(0xd9b77a)); stick.position.y = -0.2; hand.add(stick);
  const bar = mesh(new THREE.BoxGeometry(0.28, 0.44, 0.11), M(0x7fd3ff, { roughness: 0.35 })); bar.position.y = -0.56; hand.add(bar);
  return { ...f, strands, towel, cheeks, hand, bar };
}

// 障子の壁。x=0 の面に、z −3.2〜3.0、y 0〜4.2
const SZ0 = -3.2, SZ1 = 3.0, SY0 = 0.25, SY1 = 3.95;
function makeShoji(withPaper) {
  const g = new THREE.Group(), wood = M(0xc79a5b, { roughness: 0.7 }), dark = M(0x8a5a2b, { roughness: 0.7 });
  const cw = (SZ1 - SZ0) / 12, ch = (SY1 - SY0) / 5;
  for (let k = 0; k <= 12; k++) { const th = k % 3 === 0 ? 0.11 : 0.05; const b = mesh(new THREE.BoxGeometry(0.1, SY1 - SY0, th), wood); b.position.set(0, (SY0 + SY1) / 2, SZ0 + k * cw); g.add(b); }
  for (let r = 0; r <= 5; r++) { const th = r % 5 === 0 ? 0.1 : 0.05; const b = mesh(new THREE.BoxGeometry(0.1, th, SZ1 - SZ0), wood); b.position.set(0, SY0 + r * ch, (SZ0 + SZ1) / 2); g.add(b); }
  const kick = mesh(new THREE.BoxGeometry(0.12, SY0, SZ1 - SZ0), dark); kick.position.set(0, SY0 / 2, (SZ0 + SZ1) / 2); g.add(kick);
  const top = mesh(new THREE.BoxGeometry(0.16, 0.3, SZ1 - SZ0 + 0.1), dark); top.position.set(0, SY1 + 0.15, (SZ0 + SZ1) / 2); g.add(top);
  const cells = [];
  for (let c = 0; c < 12; c++) for (let r = 0; r < 5; r++) cells.push({ y: SY0 + (r + 0.5) * ch, z: SZ0 + (c + 0.5) * cw, cw, ch });
  let papers = null;
  if (withPaper) {
    papers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.015, ch - 0.05, cw - 0.04), M(0xfbf7ea, { roughness: 1, emissive: 0x3a3428 }), cells.length);
    papers.frustumCulled = false; papers.castShadow = false; g.add(papers);
  }
  return { g, cells, papers };
}

// 扇風機の頭（ローカル +z 向きに風を出す）
function makeFanHead(withGuard) {
  const g = new THREE.Group(), metal = M(0xdfe6ee, { roughness: 0.35, metalness: 0.3 });
  const blades = new THREE.Group(); g.add(blades);
  const bladeM = new THREE.MeshStandardMaterial({ color: 0x8fd0ff, roughness: 0.3, transparent: true, opacity: 0.9 });
  for (let k = 0; k < 3; k++) {
    const p = new THREE.Group(); p.rotation.z = k * TAU / 3; blades.add(p);
    const b = mesh(new THREE.SphereGeometry(1, 24, 12), bladeM); b.scale.set(0.24, 0.36, 0.03); b.position.y = 0.4; b.rotation.y = 0.35; p.add(b);
  }
  const hub = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 24), M(0x5aa9e6)); hub.rotation.x = Math.PI / 2; hub.position.z = 0.03; blades.add(hub);
  if (withGuard) {
    for (const z of [0.16, -0.16]) { const r = mesh(new THREE.TorusGeometry(0.82, 0.025, 8, 64), metal); r.position.z = z; g.add(r); }
    const r2 = mesh(new THREE.TorusGeometry(0.45, 0.015, 8, 48), metal); r2.position.z = 0.18; g.add(r2);
    for (let k = 0; k < 16; k++) { const s = mesh(new THREE.BoxGeometry(0.015, 0.8, 0.015), metal); const a = k * TAU / 16; s.position.set(Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0.19); s.rotation.z = -a; g.add(s); }
    const badge = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 24), M(0xf5f5f5)); badge.rotation.x = Math.PI / 2; badge.position.z = 0.2; g.add(badge);
    const motor = mesh(new THREE.CapsuleGeometry(0.27, 0.35, 8, 20), M(0xf2f4f7, { roughness: 0.4 })); motor.rotation.x = Math.PI / 2; motor.position.z = -0.45; g.add(motor);
  }
  return { g, blades };
}

function makeIce(frozen) {
  const g = new THREE.Group();
  const bar = mesh(new THREE.BoxGeometry(0.28, 0.44, 0.11), frozen ? M(0xa8e0ff, { roughness: 0.2, emissive: 0x10303a }) : M(0x7fd3ff, { roughness: 0.35 })); g.add(bar);
  if (frozen) { const r = rng(5); for (let i = 0; i < 14; i++) { const s = mesh(new THREE.OctahedronGeometry(0.015 + r() * 0.02), M(0xffffff, { emissive: 0x405060 })); s.position.set((r() - 0.5) * 0.3, (r() - 0.5) * 0.46, (r() < 0.5 ? -1 : 1) * 0.06); g.add(s); } }
  return g;
}

// ============ 本編：家・外・空 ============
function buildMain(stage) {
  const scene = new THREE.Scene(); const SKY = new THREE.Color(0x8fd0ff), NIGHT = new THREE.Color(0x0a1030);
  scene.background = SKY.clone();
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 3000);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [8, 16, 12], range: 13, env: 0.35 }); scene.add(sun.target);
  const hemi = scene.children.find(o => o.isHemisphereLight);

  // ----- 外の景色 -----
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7dbb68'; g.fillRect(0, 0, w, h); g.fillStyle = '#6aa857'; g.fillRect(0, 0, w / 2, h); g.fillStyle = 'rgba(40,80,30,.35)'; for (let i = 0; i < 30; i++) g.fillRect((i * 83) % w, (i * 47) % h, 6, 3); }, [120, 120]);
  const ground = mesh(new THREE.PlaneGeometry(1200, 1200), M(0xffffff, { map: grassT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.5; ground.receiveShadow = true; scene.add(ground);
  const roadT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#55595f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(0, 29, w / 2, 6); }, [200, 1]);
  const road = mesh(new THREE.PlaneGeometry(1200, 3.2), M(0xffffff, { map: roadT, roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, -0.48, 7.5); scene.add(road);
  const props = [], pr = rng(17);
  const mkTree = () => { const g = new THREE.Group(); const tr = mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 10), M(0x7a4b2a)); tr.position.y = 1.1; const c = mesh(new THREE.SphereGeometry(1.6, 16, 12), M(0x3f8f3a, { roughness: 0.9 })); c.position.y = 3.2; g.add(tr, c); return g; };
  const mkPole = () => { const g = new THREE.Group(); const p = mesh(new THREE.CylinderGeometry(0.14, 0.18, 8, 10), M(0x9a9a9a)); p.position.y = 4; const a = mesh(new THREE.BoxGeometry(0.15, 0.15, 2.2), M(0x777777)); a.position.y = 7.3; g.add(p, a); return g; };
  const mkHouse = () => { const g = new THREE.Group(); const cols = [0xf1e6d0, 0xe9d9c4, 0xd8e2ea, 0xf3d9c9]; const b = mesh(new THREE.BoxGeometry(5, 3.6, 4.5), M(cols[Math.floor(pr() * 4)])); b.position.y = 1.8; const r = mesh(new THREE.ConeGeometry(4.1, 2, 4), M(pr() < 0.5 ? 0x4a5568 : 0x9b3b2e)); r.position.y = 4.6; r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 0.8); g.add(b, r); return g; };
  const mkHedge = () => { const g = new THREE.Group(); const h = mesh(new THREE.BoxGeometry(4, 1.1, 0.9), M(0x2f7a35, { roughness: 1 })); h.position.y = 0.55; g.add(h); return g; };
  for (let i = 0; i < 80; i++) {
    const front = i % 4 === 3, kind = front ? (pr() < 0.6 ? 'hedge' : 'pole') : ['tree', 'tree', 'pole', 'house', 'house'][Math.floor(pr() * 5)];
    const o = { tree: mkTree, pole: mkPole, house: mkHouse, hedge: mkHedge }[kind]();
    const x0 = -150 + (i + pr() * 0.6) * (300 / 80);
    let z = front ? 10.5 + pr() * 3 : -8 - pr() * 26;
    if (!front && Math.abs(x0) < 7) z = -12 - pr() * 20;
    o.position.set(x0, -0.5, z); o.rotation.y = pr() * TAU; scene.add(o); props.push({ o, x0, front });
  }
  const clouds = [], cr = rng(29), cloudM = M(0xffffff, { roughness: 1, emissive: 0x555555 });
  for (let i = 0; i < 18; i++) {
    const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const s = mesh(new THREE.SphereGeometry(2 + cr() * 2.5, 14, 10), cloudM, false); s.position.set((k - 2) * 2.6 + cr(), cr() * 1.2, cr() * 2); g.add(s); }
    const x0 = -150 + cr() * 300; g.position.set(x0, 14 + cr() * 50, -10 - cr() * 50); scene.add(g); clouds.push({ g, x0, k: 0.8 + cr() * 0.4 });
  }
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23f).multiplyScalar(2.2) })); scene.add(sunBall);
  const moonT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(90,90,95,${0.3 + r() * 0.3})`; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 12, 0, TAU); g.fill(); } });
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(1.8, 32, 16), new THREE.MeshBasicMaterial({ map: moonT, color: 0xdddddd })); scene.add(moonBall);

  // ----- 家 -----
  const house = new THREE.Group(); scene.add(house);
  const plaster = M(0xefe3c8, { roughness: 0.95 }), wood = M(0x6b4423, { roughness: 0.7 });
  const box = (sx, sy, sz, x, y, z, mat, cast = false) => { const m = mesh(new THREE.BoxGeometry(sx, sy, sz), mat, cast); m.position.set(x, y, z); m.receiveShadow = true; house.add(m); return m; };
  box(7.2, 0.5, 6.9, 0, -0.25, -0.2, M(0x8a8f98));
  const tatamiT = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c9c27a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,110,50,.35)'; g.lineWidth = 2; for (let y = 0; y < h; y += 9) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#3d4a2e'; g.lineWidth = 16; for (const [x, y, ww, hh] of [[0, 0, 512, 341], [512, 0, 512, 341], [0, 341, 341, 683], [341, 341, 683, 341], [341, 682, 341, 342], [682, 682, 342, 342]]) g.strokeRect(x + 8, y + 8, ww - 16, hh - 16);
  });
  const floor = mesh(new THREE.PlaneGeometry(6.6, 6.5), M(0xffffff, { map: tatamiT, roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.005, -0.15); floor.receiveShadow = true; house.add(floor);
  // 奥の壁（窓の穴あき）
  box(1.4, 4.2, 0.2, -2.7, 2.1, -3.3, plaster); box(3.9, 4.2, 0.2, 1.45, 2.1, -3.3, plaster);
  box(1.5, 1.5, 0.2, -1.25, 0.75, -3.3, plaster); box(1.5, 0.9, 0.2, -1.25, 3.75, -3.3, plaster);
  for (const [sx, sy, x, y] of [[1.7, 0.12, -1.25, 1.5], [1.7, 0.12, -1.25, 3.3], [0.12, 1.9, -2.0, 2.4], [0.12, 1.9, -0.5, 2.4], [0.06, 1.8, -1.25, 2.4]]) box(sx, sy, 0.26, x, y, -3.3, wood);
  const rightWall = box(0.2, 4.2, 6.6, 3.3, 2.1, -0.2, plaster);
  for (const [x, z] of [[-3.35, 3.0], [3.35, 3.0], [-3.35, -3.38], [3.35, -3.38]]) box(0.26, 4.4, 0.26, x, 2.2, z, wood);
  box(7.2, 0.2, 6.9, 0, 4.3, -0.2, M(0x8a6a48));
  box(7.2, 0.25, 0.2, 0, 4.1, 3.0, wood);
  const shoji = makeShoji(true); shoji.g.position.x = -3.25; house.add(shoji.g);
  const lamp = new THREE.PointLight(0xfff1d6, 5, 14, 1.2); lamp.position.set(0, 3.7, 0); house.add(lamp);
  // 屋根
  const RA = Math.atan2(1.6, 3.9), RL = Math.hypot(1.6, 3.9) + 0.2;
  const tiles = [], tileM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.1, 0.66), M(0x4a5568, { roughness: 0.5, metalness: 0.2 }), 144); tileM.frustumCulled = false; tileM.castShadow = true; house.add(tileM);
  const tr = rng(41);
  for (const side of [1, -1]) {
    const board = mesh(new THREE.BoxGeometry(7.8, 0.14, RL), M(0x5a3d25), false); board.position.set(0, 5.2, -0.2 + side * 1.95); board.rotation.x = side * RA; house.add(board); board.updateMatrix();
    for (let c = 0; c < 12; c++) for (let r = 0; r < 6; r++) {
      D.position.set(-3.6 + c * 0.655, 0.12, -RL / 2 + 0.38 + r * 0.69); D.rotation.set(0, 0, 0); D.scale.set(1, 1, 1); D.updateMatrix();
      const m = new THREE.Matrix4().multiplyMatrices(board.matrix, D.matrix), p = V3(), q = new THREE.Quaternion(); m.decompose(p, q, V3());
      tiles.push({ p, q, dep: c / 12 * 0.9 + (side > 0 ? 0 : 0.05) + r * 0.015 + tr() * 0.06, v: [10 + tr() * 8, 3 + tr() * 6, side * (1 + tr() * 3)], sp: [tr() * 9, tr() * 9, tr() * 9] });
    }
  }
  // 日めくり
  const calC = document.createElement('canvas'); calC.width = 512; calC.height = 700; const calG = calC.getContext('2d');
  const calT = new THREE.CanvasTexture(calC); calT.colorSpace = THREE.SRGBColorSpace;
  let calDay = -1;
  const drawCal = d => {
    if (d === calDay) return; calDay = d; const day = 1 + (d % 31), mon = 8 + Math.floor(d / 31);
    calG.fillStyle = '#fffdf6'; calG.fillRect(0, 0, 512, 700); calG.fillStyle = '#d92b2b'; calG.fillRect(0, 0, 512, 150);
    calG.fillStyle = '#fff'; calG.textAlign = 'center'; calG.textBaseline = 'middle'; calG.font = 'bold 110px "Noto Sans CJK JP"'; calG.fillText(mon + '月', 256, 80);
    calG.fillStyle = day % 7 === 0 ? '#d92b2b' : '#1a1a1a'; calG.font = 'bold 400px "Noto Sans CJK JP"'; calG.fillText(String(day), 256, 440);
    calT.needsUpdate = true;
  };
  drawCal(0);
  const cal = new THREE.Group(); cal.position.set(0.5, 2.35, -3.17); house.add(cal);
  const calBoard = mesh(new THREE.BoxGeometry(1.55, 2.05, 0.04), M(0x7a4b2a), false); cal.add(calBoard);
  const calPage = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), new THREE.MeshStandardMaterial({ map: calT, roughness: 0.9 })); calPage.position.z = 0.03; cal.add(calPage);
  const sheetM = new THREE.MeshStandardMaterial({ color: 0xfffdf6, roughness: 0.9, side: THREE.DoubleSide });
  const sheets = Array.from({ length: 12 }, () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.9), sheetM); s.scale.setScalar(0); house.add(s); return s; });

  // 扇風機
  const base = mesh(new THREE.BoxGeometry(1.4, 0.3, 5.4), M(0xaeb6c0, { roughness: 0.5 })); base.position.set(FX - 0.3, 0.15, 0); house.add(base);
  const BTN_COL = [0xd0d4da, 0xd0d4da, 0xd0d4da, 0xd0d4da, 0xffd43b, 0xffa94d, 0xff922b, 0xf76707, 0xe8590c, 0xc92a2a, 0x222222, 0xff1a1a];
  const buttons = BTN_COL.map((c, i) => {
    const r = i === 11 ? 0.19 : 0.14, mat = M(c, { roughness: 0.3, emissive: 0x000000 });
    const b = mesh(new THREE.CylinderGeometry(r, r, 0.12, 28), mat); b.position.set(BTN_X, 0.33, bz(i)); house.add(b);
    if (i === 11) { const dome = mesh(new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2), mat); dome.position.y = 0.06; dome.scale.y = 0.5; b.add(dome); }
    if (TL.LABELS[i]) { const gl = new THREE.Group(); gl.position.set(LBL_X, 0.302, bz(i)); gl.rotation.y = -Math.PI / 2; const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.21), new THREE.MeshBasicMaterial({ map: labelTex(TL.LABELS[i], i), color: 0xd8d8d8 })); pl.rotation.x = -Math.PI / 2; gl.add(pl); house.add(gl); }
    return { b, mat, col: new THREE.Color(c) };
  });
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.0, 16), M(0xdfe6ee, { metalness: 0.4, roughness: 0.3 })); pole.position.set(FX + 0.2, 1.3, 0); house.add(pole);
  const head = makeFanHead(true); head.g.position.set(FX + 0.15, 2.45, 0); head.g.rotation.y = -Math.PI / 2; house.add(head.g);

  // 主人公
  const hero = makeHero(); house.add(hero.g);
  // 押す手（3〜9段の寄り）
  const pressHand = new THREE.Group(); house.add(pressHand);
  { const u = new THREE.Group(); u.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(-0.35, 0.8, -0.5).normalize()); pressHand.add(u);
    const fing = mesh(new THREE.CapsuleGeometry(0.045, 0.22, 6, 10), M(0xffd9b3)); fing.position.y = 0.15; u.add(fing);
    const palm = mesh(new THREE.SphereGeometry(0.15, 16, 12), M(0xffd9b3)); palm.position.y = 0.4; palm.scale.set(1, 1.2, 0.7); u.add(palm);
    const sleeve = mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.0, 14), M(0x2f7df6)); sleeve.position.y = 1.0; u.add(sleeve); }
  // のびる指（10・11段）
  const fingerM = M(0xffd9b3, { roughness: 0.6 });
  const finger = mesh(new THREE.CylinderGeometry(0.045, 0.06, 1, 12), fingerM); finger.geometry.translate(0, 0.5, 0); house.add(finger);
  const fingerTip = mesh(new THREE.SphereGeometry(0.05, 12, 8), fingerM); house.add(fingerTip);

  // 飛ぶアイス：手を離れる瞬間の位置を先に求める
  const iceFly = makeIce(false); house.add(iceFly);
  const ice0 = { p: V3(), q: new THREE.Quaternion() };

  // 部屋の物（たつまきで回る）
  const objs = [];
  const addObj = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.y = ry; house.add(g); objs.push({ g, base: V3(x, y, z), ry }); };
  { const g = new THREE.Group(); const top = mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.07, 32), M(0xa0522d)); top.position.y = 0.4; g.add(top); for (let k = 0; k < 4; k++) { const l = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8), M(0x6b3519)); l.position.set(Math.cos(k * TAU / 4 + 0.8) * 0.45, 0.19, Math.sin(k * TAU / 4 + 0.8) * 0.45); g.add(l); } addObj(g, 0.45, 0, 1.75); }
  { const g = mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), M(0x8e3b8e, { roughness: 1 })); addObj(g, -0.9, 0.06, 2.0, 0.2); }
  { const g = mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), M(0xd9822b, { roughness: 1 })); addObj(g, -1.7, 0.06, -1.6, -0.3); }
  for (const [x, z] of [[0.25, 1.6], [0.7, 1.95]]) { const g = mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.22, 16), M(0x4f8a5b)); addObj(g, x, 0.55, z); }
  { const g = new THREE.Group(); const b = mesh(new THREE.SphereGeometry(0.19, 16, 12), M(0x3b3b3b)); b.scale.y = 0.85; const sp = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.22, 8), M(0x3b3b3b)); sp.position.set(0.22, 0.03, 0); sp.rotation.z = -1.0; g.add(b, sp); addObj(g, 0.55, 0.6, 1.45); }
  { const g = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(1.1, 0.75, 0.3), M(0x2b2b2e)); const s = mesh(new THREE.PlaneGeometry(0.95, 0.6), M(0x3a5a7a, { roughness: 0.2 })); s.position.z = 0.16; g.add(b, s); addObj(g, -1.1, 0.4, -2.9); }
  { const g = new THREE.Group(); const d = mesh(new THREE.CircleGeometry(0.3, 24), new THREE.MeshStandardMaterial({ color: 0xff7fa8, side: THREE.DoubleSide })); const h = mesh(new THREE.BoxGeometry(0.05, 0.35, 0.02), M(0xd9b77a)); h.position.y = -0.42; g.add(d, h); g.rotation.x = -Math.PI / 2; const w = new THREE.Group(); w.add(g); addObj(w, 0.3, 0.03, -1.5); }
  const orb = objs.map((o, i) => ({ a: i * TAU / objs.length + 0.4, r: 1.2 + (i % 3) * 0.2, h: 0.9 + ((i * 5) % 8) * 0.32, d: i * 0.06, sp: [1 + (i % 3), 2 - (i % 2), 1.5] }));

  // 主人公の姿勢（時刻 t から）
  function poseHero(t) {
    const T = te(t), x4 = since(4, t), x5 = since(5, t), x6 = since(6, t), lvl = levelAt(t);
    const k5 = sstep(0, 0.8, x5), k6 = sstep(0, 0.3, x6);
    let hx = lerp(-0.4, -2.0, k5), hy = 0;
    hx = lerp(hx, -2.62, k6); hy = 0.55 * k6;
    hero.g.position.set(hx, hy, 0); hero.g.rotation.y = Math.PI / 2;
    const wind = lvl <= 2 ? 0.05 : lvl === 3 ? 0.35 : 1;
    hero.inner.rotation.x = lerp(0.22 * k5 + 0.04 * Math.sin(T * 50) * (x4 > 0 ? 1 : 0), -0.04, k6);
    // 腕：アイスを口の前に → 後ろにばたつく → 壁で大の字
    const lick = 0.08 * Math.sin(T * 5) * (1 - sstep(0, 0.3, x4));
    hero.armL.rotation.set(lerp(-2.0 + lick, 0.9 + 0.3 * Math.sin(T * 31), k5), 0, 0.35 * (1 - k5));
    hero.armR.rotation.set(lerp(-0.1, 1.0 + 0.3 * Math.sin(T * 27 + 1), k5), 0, 0.15);
    if (k6 > 0) { hero.armL.rotation.set(lerp(hero.armL.rotation.x, 0, k6), 0, lerp(0, -2.1, k6)); hero.armR.rotation.set(lerp(hero.armR.rotation.x, 0, k6), 0, lerp(0.15, 2.1, k6)); }
    hero.head.rotation.set(-0.08 + 0.1 * Math.sin(T * 5) * (1 - sstep(0, 0.3, x4)) * (lvl <= 2 ? 1 : 0.3), 0, 0);
    // 顔
    const ey = lvl <= 2 ? 1 : lvl === 3 ? 0.45 : lvl <= 5 ? 0.25 : 0.15;
    hero.eyes.forEach(e => e.scale.set(1.15, ey, 1));
    const flap = x4 > 0 ? 0.5 + 0.5 * Math.sin(T * 70) : 0;
    hero.mouth.scale.set(1.3 + 0.6 * flap, lvl <= 3 ? 0.35 : 1 + 1.2 * flap, 0.4);
    hero.cheeks.forEach((c, i) => { const a = x4 > 0 ? 0.35 : 0; c.scale.set(1 + a * Math.sin(T * 62 + i * 2.2), 1 + a * 0.6 * Math.sin(T * 62 + i * 2.2 + 1.3), 1 + a * Math.sin(T * 62 + i * 2.2 + 0.6)); c.position.z = 0.33 - a * 0.05 * (1 + Math.sin(T * 62 + i * 2.2)); });
    hero.head.scale.set(1 + (x4 > 0 ? 0.05 * Math.sin(T * 55) : 0), 1, 1);
    // 髪
    const lift = lvl <= 2 ? -0.25 : lvl === 3 ? 0.15 : 0.4, fl = lvl <= 2 ? 0.06 : lvl === 3 ? 0.3 : 0.14;
    hero.strands.forEach((s, i) => { s.rotation.x = lift + fl * Math.sin(T * TAU * (lvl <= 2 ? 2 : 13) + i * 1.7); s.rotation.y = 0.08 * (i - 3) * (1 - 0.5 * clamp(lvl - 2, 0, 1)); });
    hero.bar.scale.setScalar(te(t) < te(TL.ICE_OFF) ? 1 : 0);
  }
  // 手を離れる瞬間のアイスの位置（家はまだ原点）
  poseHero(TL.ICE_OFF - 0.001); house.updateMatrixWorld(true); hero.bar.getWorldPosition(ice0.p); hero.bar.getWorldQuaternion(ice0.q);
  const iceX = tau => ice0.p.x - 2.5 * tau - 7 * tau * tau;
  let tCross = 0; while (iceX(tCross) > -3.25 && tCross < 3) tCross += 0.005;
  const iceY = tau => ice0.p.y + 1.0 * tau - 0.6 * tau * tau, iceZ = tau => ice0.p.z + 0.4 * tau;
  const holeCell = shoji.cells.reduce((bi, c, i) => (Math.hypot(c.y - iceY(tCross), c.z - iceZ(tCross)) < Math.hypot(shoji.cells[bi].y - iceY(tCross), shoji.cells[bi].z - iceZ(tCross)) ? i : bi), 0);
  const pr2 = rng(77), paperDep = shoji.cells.map(() => 0.05 + pr2() * 0.85), paperV = shoji.cells.map(() => [6 + pr2() * 6, (pr2() - 0.3) * 4, (pr2() - 0.5) * 4, pr2() * 10, pr2() * 10]);

  const camP = V3(), camL = V3(), hp = V3(), tmp = V3(), tmp2 = V3();
  const WP = {
    2: [[5.4, 3.9, 2.3], [-0.5, 2.3, -0.3]], 3: [[5.8, 3.95, 2.5], [-0.6, 2.3, -0.3]], 4: [[6.4, 4.0, 2.8], [-0.8, 2.2, -0.3]],
    5: [[7.2, 4.05, 3.2], [-1.3, 2.1, -0.4]], 6: [[5.0, 5.0, 12.5], [-0.6, 1.9, -0.8]], 7: [[5.0, 7.5, 26], [-1.5, 2.2, 0]],
    8: [[6.0, 6.5, 38], [0, -1.0, 0]], 9: [[3.0, 4.2, 19], [-0.3, 2.2, -2]], S: [[3.2, 3.6, 10.5], [-0.4, 1.6, -0.3]],
  };
  const SHAKE = [0, 0, 0.004, 0.01, 0.02, 0.035, 0.05, 0.12, 0.25, 0.12, 0, 0];

  function update(t) {
    const T = te(t), lvl = levelAt(t), frozen = t >= TL.FREEZE[0] && t < TL.FREEZE[1];
    poseHero(t);
    rightWall.visible = lvl >= 7;
    // 家の動き
    const run = TL.houseRun(t), up = TL.houseUp(t), x7 = since(7, t), x8 = since(8, t);
    const bounce = x7 > 0 && x8 <= 0 ? 0.25 * Math.abs(Math.sin(x7 * 11)) * sstep(0, 0.3, x7) : 0;
    house.position.set(0, up + bounce, 0);
    house.rotation.z = x7 > 0 ? 0.03 * Math.sin(x7 * 9) + 0.08 * sstep(0, 1, x8) : 0;
    house.updateMatrixWorld(true);
    sun.position.set(8, 16 + house.position.y, 12); sun.target.position.copy(house.position);
    grassT.offset.x = -run / 10; roadT.offset.x = -run / 6;
    for (const p of props) { p.o.visible = !(p.front && run < 1 && Math.abs(p.x0) < 20); p.o.position.x = ((p.x0 + run + 150) % 300 + 300) % 300 - 150; }
    for (const c of clouds) c.g.position.x = ((c.x0 + run * c.k + 150) % 300 + 300) % 300 - 150;
    // 自転：太陽と月、空の色、日めくり
    const x9 = since(9, t);
    if (x9 > -0.05) {
      const a = TL.sunAngle(t), cx = 0, cy = house.position.y + 1.5, cz = -30, R = 14;
      sunBall.position.set(cx + Math.cos(a) * R, cy + Math.sin(a) * R, cz); moonBall.position.set(cx - Math.cos(a) * R, cy - Math.sin(a) * R, cz);
      sunBall.scale.setScalar(1); moonBall.scale.setScalar(1);
      const day = clamp(0.5 + 0.7 * Math.sin(a));
      scene.background.copy(NIGHT).lerp(SKY, day); hemi.intensity = 0.3 + 0.3 * day; sun.intensity = 0.5 + 1.0 * day;
    } else { sunBall.scale.setScalar(0); moonBall.scale.setScalar(0); scene.background.copy(SKY); hemi.intensity = 0.6; sun.intensity = 1.5; }
    const dp = TL.daysPassed(t); drawCal(dp);
    sheets.forEach((s, k) => {
      const t0 = (k + 1 - 0.1) / TL.SPIN, tau = x9 - t0;
      if (x9 <= 0 || tau < 0 || tau > 1.4 || k >= dp) { s.scale.setScalar(0); return; }
      s.scale.setScalar(1); s.position.set(0.5 + 3 * tau + Math.sin(tau * 7 + k) * 0.4, 2.35 + 2 * tau - 2.5 * tau * tau, -3.12 + 5 * tau); s.rotation.set(tau * 6 + k, tau * 4, tau * 5);
    });
    // 扇風機
    head.blades.rotation.z = -TAU * TL.fanRev(t);
    buttons.forEach((b, i) => { const on = i === lvl; b.b.position.y = 0.33 - (on ? 0.04 : 0); b.mat.emissive.copy(b.col).multiplyScalar(on ? 0.45 : 0); });
    // 押す手
    let hand = null; for (let n = 3; n <= 9; n++) if (t > P[n] - 0.45 && t < P[n] + 0.6) hand = n;
    if (hand) {
      const p = P[hand], d = sstep(p - 0.25, p - 0.02, t) * (1 - sstep(p + 0.12, p + 0.35, t)), away = 2 * (1 - sstep(p - 0.45, p - 0.25, t)) + 2 * sstep(p + 0.35, p + 0.6, t);
      pressHand.scale.setScalar(1); pressHand.position.set(BTN_X, BTN_TOP + 0.3 * (1 - d), bz(hand)).addScaledVector(V3(-0.35, 0.8, -0.5).normalize(), away);
      buttons[hand].b.position.y = 0.33 - 0.05 * d;
    } else pressHand.scale.setScalar(0);
    // のびる指
    if (t >= TL.STRETCH[0]) {
      hero.hand.getWorldPosition(hp); house.worldToLocal(hp);
      const s = sstep(TL.STRETCH[0], TL.STRETCH[1], t), d10 = sstep(P[10] - 0.2, P[10], t), sl = sstep(TL.SLIDE[0], TL.SLIDE[1], t), d11 = sstep(P[11] - 0.12, P[11], t);
      const zt = lerp(bz(10), bz(11), sl), lift = 0.25 * (1 - d10) + 0.25 * bump(t, (TL.SLIDE[0] + TL.SLIDE[1]) / 2, 0.12) - 0.04 * d11 + (sl > 0 ? 0.03 * (1 - d11) * sstep(TL.SLIDE[1], P[11], t) : 0);
      tmp.set(BTN_X, BTN_TOP + 0.04 + lift, zt);
      tmp.lerpVectors(hp, tmp, s);
      fingerTip.position.copy(tmp); fingerTip.scale.setScalar(1);
      tmp2.subVectors(tmp, hp); const L = Math.max(0.01, tmp2.length());
      finger.position.copy(hp); finger.quaternion.setFromUnitVectors(V3(0, 1, 0), tmp2.normalize()); finger.scale.set(1, L, 1);
      buttons[10].b.position.y = 0.33 - 0.05 * d10 * (1 - sl); buttons[11].b.position.y = 0.33 - 0.06 * d11;
    } else { finger.scale.setScalar(0); fingerTip.scale.setScalar(0); }
    // アイス
    const ti = T - te(TL.ICE_OFF);
    if (ti < 0 || ti > 3) iceFly.scale.setScalar(0);
    else { iceFly.scale.setScalar(1); iceFly.position.set(iceX(ti), iceY(ti), iceZ(ti)); iceFly.quaternion.copy(ice0.q); iceFly.rotateX(ti * 9); iceFly.rotateZ(ti * 6); }
    // 障子の紙
    if (shoji.papers) {
      const x5 = since(5, t);
      shoji.cells.forEach((c, i) => {
        const tau = x5 - paperDep[i], v = paperV[i];
        let s = 1; if (i === holeCell && ti > tCross) s = 0;
        if (tau <= 0) { D.position.set(0, c.y, c.z); D.rotation.set(0, 0, 0); }
        else { D.position.set(-v[0] * tau - 8 * tau * tau, c.y + v[1] * tau, c.z + v[2] * tau); D.rotation.set(v[3] * tau, v[4] * tau, v[3] * tau * 0.5); if (tau > 2.5) s = 0; }
        D.scale.setScalar(s); D.updateMatrix(); shoji.papers.setMatrixAt(i, D.matrix);
      });
      shoji.papers.instanceMatrix.needsUpdate = true;
    }
    // 屋根の瓦
    tiles.forEach((tl, i) => {
      const tau = x8 - 0.1 - tl.dep;
      if (tau <= 0) { D.position.copy(tl.p); D.quaternion.copy(tl.q); D.scale.setScalar(1); }
      else { D.position.set(tl.p.x + tl.v[0] * tau + 12 * tau * tau, tl.p.y + tl.v[1] * tau, tl.p.z + tl.v[2] * tau); D.quaternion.copy(tl.q); D.rotateX(tl.sp[0] * tau); D.rotateY(tl.sp[1] * tau); D.rotateZ(tl.sp[2] * tau); D.scale.setScalar(tau > 3 ? 0 : 1); }
      D.updateMatrix(); tileM.setMatrixAt(i, D.matrix);
    });
    tileM.instanceMatrix.needsUpdate = true;
    // たつまき
    const x6 = since(6, t);
    objs.forEach((o, i) => {
      const ob = orb[i], k = sstep(ob.d, ob.d + 0.45, x6), a = ob.a + 6 * Math.max(0, x6);
      tmp.set(-0.4 + Math.cos(a) * ob.r, ob.h + 0.15 * Math.sin(x6 * 3 + i), 0.3 + Math.sin(a) * ob.r);
      o.g.position.lerpVectors(o.base, tmp, k);
      o.g.rotation.set(ob.sp[0] * Math.max(0, x6) * k, o.ry + ob.sp[1] * Math.max(0, x6) * k, ob.sp[2] * Math.max(0, x6) * k);
    });
    // カメラ
    let w = WP[Math.min(lvl, 9)];
    let wp = tmp.set(...w[0]), wl = tmp2.set(...w[1]);
    if (lvl === 2) wp.lerp(V3(...WP[3][0]), -0.15 * sstep(0, 1.6, t));
    if (lvl >= 9) { const s = sstep(16.0, 16.5, t); wp.lerp(V3(...WP.S[0]), s); wl.lerp(V3(...WP.S[1]), s); }
    const sway = 0.25 * Math.sin(t * 0.8), k = TL.zoomK(t), zt = bz(TL.zoomTarget(t));
    const cp = V3(0.05, 1.6, zt), cl = V3(1.24, 0.3, zt);
    cp.lerp(cl, 0.06 * sstep(TL.FREEZE[0] - 0.3, TL.FREEZE[1], t));
    camP.lerpVectors(wp.clone().add(V3(sway, 0, 0)), cp, k); camL.lerpVectors(wl, cl, k);
    const sh = SHAKE[lvl] * (1 - k) * (frozen ? 0 : 1) * (lvl >= 7 ? wp.length() * 0.05 : 1);
    camP.add(house.position).add(V3(sh * Math.sin(T * 53), sh * Math.sin(T * 67 + 1), sh * 0.5 * Math.sin(T * 59 + 2)));
    camL.add(house.position);
    cam.position.copy(camP); cam.lookAt(camL);
  }
  const samples = t => { if (t >= TL.FREEZE[0] && t < TL.FREEZE[1]) return 2; const k = TL.zoomK(t); if (k > 0.02 && k < 0.98) return 24; return levelAt(t) >= 5 ? 16 : 10; };
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples, bloom: t => (since(9, t) > 0 ? 0.45 : 0.2), anchors };
}

// ============ 落ち：宇宙 ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 4000);
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.6)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.8); sun.position.set(4, 6, 8); scene.add(sun);
  const earth = makeEarth(V3(0.5, 0.5, 0.7).normalize()); earth.g.position.set(-22, -26, -100); scene.add(earth.g);
  const wall = new THREE.Group(); scene.add(wall);
  const shoji = makeShoji(false); shoji.g.rotation.y = -Math.PI / 2; shoji.g.position.set(-0.1, -2.1, 0); wall.add(shoji.g);
  const hero = makeHero(); hero.bar.scale.setScalar(0); hero.g.position.set(0, -1.55, 0.55); wall.add(hero.g);
  hero.g.traverse(o => { o.castShadow = false; });
  const blades = makeFanHead(false); blades.g.scale.setScalar(1.1); scene.add(blades.g);
  const ice = makeIce(true); ice.scale.setScalar(1.2); scene.add(ice);
  function update(t) {
    const tau = t - TL.SCENE;
    wall.position.set(0, 0.06 * Math.sin(tau * 0.9), 0); wall.rotation.set(0.04 * Math.sin(tau * 0.6), -0.12 + 0.03 * Math.sin(tau * 0.5), 0.05 * Math.sin(tau * 0.7));
    hero.armL.rotation.set(0, 0, -2.1); hero.armR.rotation.set(0, 0, 2.1); hero.inner.rotation.x = -0.04;
    hero.eyes.forEach(e => e.scale.set(1.15, 0.2, 1)); hero.mouth.scale.set(1.6, 0.45, 0.4);
    hero.strands.forEach((s, i) => { s.rotation.x = -0.1 + 0.05 * Math.sin(tau * 1.2 + i); });
    blades.g.position.set(1.45, -1.55 + 0.05 * Math.sin(tau), 1.6); blades.g.rotation.set(-0.25, -0.35, 0); blades.blades.rotation.z = -TAU * 0.3 * tau;
    const ti = t - TL.ICE_PASS; ice.position.set(lerp(2.4, -2.4, clamp(ti / (TL.DUR - TL.ICE_PASS))), 0.85 + 0.05 * Math.sin(ti * 1.5), 3.2); ice.rotation.set(0.4 * ti, 0.6 * ti + 0.4, 0.3 * ti);
    cam.position.set(0.35, 1.3, lerp(8.4, 7.6, sstep(TL.SCENE, TL.DUR, t))); cam.lookAt(0.15, 0.05, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples: () => 4, bloom: () => 0.25, anchors };
}

const HEADER = '扇風機の「強」の先に、あと8段階あった';
const STAMPS = [3, 4, 5, 6, 7, 8, 9, 10].map(n => [P[n], TL.NAMES[n]]);

export default function ({ ui }) {
  const stage = createStage();
  const main = buildMain(stage), end = buildEnd(stage);
  function frame(t) {
    const sc = t < TL.SCENE ? main : end;
    stage.draw(sc, t, FPS);
    ui.title(t, '扇風機の「強」の先に<br><b>あと8段階</b><br>あった');
    ui.header(t, HEADER, { to: TL.SCENE });
    if (t >= P[3] && t < TL.SCENE) {
      const n = levelAt(t);
      ui.counter(t, { pill: 'ボタン' + n, label: '風', num: '×' + 2 ** (n - 3), unit: '', color: n >= 10 ? '#fff' : n >= 7 ? '#ff5a3c' : '#ffe033', popAt: P[n] });
    }
    ui.stamp(t, STAMPS);
    if (t < TL.SCENE) ui.bubble(t, TL.BUBBLES, main.anchors.hero(), main.cam, 0);
    else ui.bubble(t, [TL.BUBBLE_END], end.anchors.hero(), end.cam, 0);
    const wv = t < TL.WHITE ? sstep(TL.WHITE - 0.06, TL.WHITE, t) : 1 - sstep(TL.SCENE, TL.SCENE + 0.6, t);
    ui.el.flash.style.opacity = Math.max(+ui.el.flash.style.opacity || 0, wv);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
