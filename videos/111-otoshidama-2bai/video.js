// 111 もしもお年玉が毎年2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもお年玉が毎年2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, STAGES, T, clamp, lerp, sstep, stageAt, giveAt } = TL;
const D = new THREE.Object3D(), P = V3();

// ============ 絵柄 ============
const billTex = () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a88a55'; g.lineWidth = 8; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = '#c9b48a'; g.beginPath(); g.arc(w * 0.72, h / 2, 30, 0, TAU); g.fill();
  g.fillStyle = '#f7f3ea'; g.fillRect(w * 0.36, 0, 34, h);
});
const sideTex = () => canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9b78e'; g.lineWidth = 2; for (let y = 3; y < h; y += 5) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#f7f3ea'; g.fillRect(w * 0.36, 0, 34, h); });
const BILL = billTex(), SIDE = sideTex();
const bundleMats = () => { const s = M(0xffffff, { map: SIDE, roughness: 0.8 }), top = M(0xffffff, { map: BILL, roughness: 0.8 }); return [s, s, top, top, s, s]; };

function makeBundle() { const m = mesh(new THREE.BoxGeometry(0.55, 0.16, 0.26), bundleMats()); return m; }

function makeCoin() {
  const tex = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#d9dde3'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#9aa1ab'; g.lineWidth = 10; g.beginPath(); g.arc(w / 2, w / 2, w * 0.44, 0, TAU); g.stroke();
    g.fillStyle = '#7b828c'; g.font = 'bold 170px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1', w / 2, w / 2 + 8);
  });
  const face = M(0xffffff, { map: tex, roughness: 0.35, metalness: 0.5 });
  const c = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 48), [M(0xb8bec7, { metalness: 0.6, roughness: 0.3 }), face, face]);
  c.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(c); return g;
}

function makePochi() {
  const tex = canvasTex(256, 384, (g, w, h) => {
    g.fillStyle = '#e23b3b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5c542'; g.fillRect(0, h * 0.68, w, 34); g.fillRect(0, h * 0.68 + 44, w, 10);
    g.fillStyle = '#fff6dc'; g.font = 'bold 70px "Noto Sans CJK JP"'; g.textAlign = 'center';
    ['お', '年', '玉'].forEach((s, i) => g.fillText(s, w / 2, 90 + i * 74));
  });
  const red = M(0xe23b3b, { roughness: 0.6 }), front = M(0xffffff, { map: tex, roughness: 0.6 });
  const b = mesh(new RoundedBoxGeometry(0.42, 0.62, 0.05, 3, 0.02), [red, red, red, red, front, red]);
  const g = new THREE.Group(); g.add(b); g.body = b; return g;
}

function makeBag(s = 1) {
  const g = new THREE.Group(), kraft = M(0xb9864f, { roughness: 0.9 });
  const body = mesh(new THREE.BoxGeometry(0.8, 0.9, 0.45), kraft); body.position.y = -0.1; g.add(body);
  for (const z of [-0.12, 0.12]) { const h = mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 16, Math.PI), M(0x8a5f33)); h.position.set(0, 0.35, z); g.add(h); }
  const top = new THREE.Group(); top.position.y = 0.36; g.add(top);
  [[-0.17, 0, 0.1], [0.17, 0.02, -0.08], [0, 0.08, 0.04], [-0.1, 0.12, -0.1]].forEach(([x, y, r]) => { const b = makeBundle(); b.position.set(x, y, 0); b.rotation.set(-0.5, r, 0.15); top.add(b); });
  g.scale.setScalar(s); return g;
}

// ============ 人物 ============
function seatLegs(f, col) {
  const legs = new THREE.Group(); f.g.add(legs);
  for (const x of [-0.22, 0.22]) { const l = mesh(new THREE.CapsuleGeometry(0.17, 0.55, 6, 12), M(col)); l.rotation.x = Math.PI / 2; l.position.set(x, 0.18, 0.4); legs.add(l); }
  const stand = f.inner.children.filter(o => o.geometry?.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 0.01);
  f.setSeated = on => { legs.visible = on; stand.forEach(o => { o.visible = !on; }); f.inner.position.y = on ? -0.6 : 0; };
  return f;
}

function makeGrandpa() {
  const f = seatLegs(makeFigure({ shirt: 0x8a6d4b, standing: true }), 0x4a4038);
  const white = M(0xf2f2f2, { roughness: 0.8 });
  const hair = mesh(new THREE.TorusGeometry(0.5, 0.13, 10, 24, Math.PI), white); hair.rotation.set(-Math.PI / 2 + 0.25, 0, 0); hair.position.y = 0.06; f.head.add(hair);
  const glM = new THREE.MeshBasicMaterial({ color: 0x222222 });
  for (const x of [-0.2, 0.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), glM); r.position.set(x, 0.07, 0.53); f.head.add(r); }
  const br = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), glM); br.position.set(0, 0.09, 0.56); f.head.add(br);
  const mus = mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), white); mus.rotation.z = Math.PI / 2; mus.position.set(0, -0.08, 0.53); f.head.add(mus);
  const beard = mesh(new THREE.ConeGeometry(0.3, 0.7, 16), white); beard.rotation.x = Math.PI; beard.position.set(0, -0.55, 0.36); f.head.add(beard);
  f.beard = beard; f.mouth.position.y = -0.2;
  // 背広（40さいから）
  const vM = M(0xffffff), tieM = M(0xd62828);
  const vee = new THREE.Mesh(new THREE.CircleGeometry(0.28, 3), vM); vee.rotation.z = -Math.PI / 2; vee.position.set(0, 1.95, 0.47); vee.scale.set(1, 0.7, 1); f.inner.add(vee);
  const tie = mesh(new THREE.BoxGeometry(0.12, 0.55, 0.04), tieM); tie.position.set(0, 1.78, 0.5); f.inner.add(tie);
  f.suit = [vee, tie];
  f.clothes = [f.body.material, f.armR.children[0].material, f.armL.children[0].material];
  const cane = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 8), M(0x6b4423)); cane.position.set(-0.85, 0.85, 0.45); cane.rotation.z = -0.12; f.g.add(cane); f.cane = cane;
  return f;
}

function makeGrandson() {
  const f = seatLegs(makeFigure({ shirt: 0x2f7df6, standing: true }), 0x2b3140);
  const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI * 0.42), M(0x4a2f1d, { roughness: 0.8 })); hair.rotation.x = -0.35; f.head.add(hair);
  const bM = M(0x3a2618, { roughness: 0.9 });
  const beard = new THREE.Group(); f.head.add(beard);
  const chin = mesh(new THREE.SphereGeometry(0.36, 20, 14), bM); chin.scale.set(1.1, 0.6, 0.55); chin.position.set(0, -0.44, 0.22); beard.add(chin);
  const mus = mesh(new THREE.CapsuleGeometry(0.05, 0.24, 4, 8), bM); mus.rotation.z = Math.PI / 2; mus.position.set(0, -0.08, 0.53); beard.add(mus);
  f.beard = beard; f.beardM = bM; f.mouth.position.y = -0.2;
  return f;
}

const handOf = arm => arm.children[1].getWorldPosition(V3());

// ============ 場面1: 家の前 ============
function buildYard(stage) {
  const scene = new THREE.Scene(); const sky = 0xcfe6ff; scene.background = new THREE.Color(sky); scene.fog = new THREE.Fog(sky, 160, 620);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 1500);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [10, 20, 14], range: 26, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(2000, 2000), M(0x93b964, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const roadT = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#5d6470'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(w / 2 - 3, 0, 6, h * 0.55); }, [1, 80]);
  const road = mesh(new THREE.PlaneGeometry(7.2, 420), M(0xffffff, { map: roadT, roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(-5.1, 0.01, -190); scene.add(road);
  const walk = mesh(new THREE.PlaneGeometry(4.2, 6), M(0xc9c2b4, { roughness: 1 }), false); walk.rotation.x = -Math.PI / 2; walk.position.set(0.2, 0.015, 0); scene.add(walk);

  // 家
  const house = new THREE.Group(); house.position.set(4.6, 0, -6.5); scene.add(house);
  const winT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#6d8db0'; g.fillRect(30, 30, 70, 60); g.fillRect(156, 30, 70, 60); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.strokeRect(30, 30, 70, 60); g.strokeRect(156, 30, 70, 60); });
  const wall = mesh(new THREE.BoxGeometry(6, 3.2, 5), M(0xffffff, { map: winT, roughness: 0.9 })); wall.position.y = 1.6; house.add(wall);
  const roofM = M(0x3d4a5c, { roughness: 0.7 });
  for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(6.8, 0.22, 3.3), roofM); r.position.set(0, 4.15, s * 1.3); r.rotation.x = s * 0.55; house.add(r); }
  const gab = mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.9, 3), M(0xefe6d2)); gab.rotation.z = Math.PI / 2; gab.rotation.x = Math.PI / 2; gab.position.y = 3.6; gab.scale.set(1, 1, 0.5); house.add(gab);
  const door = mesh(new THREE.BoxGeometry(1.1, 2.1, 0.1), M(0x7a4a26)); door.position.set(-1.5, 1.05, 2.52); house.add(door);
  // 売家の札
  const sign = new THREE.Group(); sign.position.set(1.2, 0, -3.0); sign.rotation.y = -0.25; scene.add(sign);
  const signT = canvasTex(512, 300, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d62828'; g.lineWidth = 18; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#d62828'; g.font = 'bold 210px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('売家', w / 2, h / 2 + 10); });
  const board = mesh(new THREE.BoxGeometry(2.6, 1.5, 0.08), [M(0xdddddd), M(0xdddddd), M(0xdddddd), M(0xdddddd), M(0xffffff, { map: signT, roughness: 0.7 }), M(0xdddddd)]); board.position.y = 2.2; sign.add(board);
  const post = mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), M(0x8a5f33)); post.position.set(0, 1.1, -0.1); sign.add(post);
  // テント
  const tri = new THREE.Shape(); tri.moveTo(-1.4, 0); tri.lineTo(1.4, 0); tri.lineTo(0, 2.0); tri.closePath();
  const tent = new THREE.Group(); tent.position.set(-3.0, 0, -3.4); scene.add(tent);
  const tb = mesh(new THREE.ExtrudeGeometry(tri, { depth: 3, bevelEnabled: false }), M(0x2f6fd6, { roughness: 0.8 })); tb.position.z = -1.5; tent.add(tb);
  const flap = new THREE.Shape(); flap.moveTo(-0.6, 0); flap.lineTo(0.6, 0); flap.lineTo(0, 1.4); flap.closePath();
  const fm = new THREE.Mesh(new THREE.ShapeGeometry(flap), new THREE.MeshBasicMaterial({ color: 0x14254a })); fm.position.z = 1.52; tent.add(fm);

  // トラック
  const truck = new THREE.Group(); scene.add(truck);
  const cab = mesh(new RoundedBoxGeometry(2.5, 2.4, 1.9, 3, 0.15), M(0x2e9e5b)); cab.position.set(0, 1.6, 2.2); truck.add(cab);
  const glass = mesh(new THREE.BoxGeometry(2.2, 0.9, 0.05), M(0x2a3a4a, { roughness: 0.1, metalness: 0.5 })); glass.position.set(0, 2.15, 3.16); truck.add(glass);
  const bed = mesh(new THREE.BoxGeometry(2.5, 0.25, 4.3), M(0xdcdcdc)); bed.position.set(0, 0.95, -0.9); truck.add(bed);
  for (const x of [-1.2, 1.2]) { const s = mesh(new THREE.BoxGeometry(0.1, 0.5, 4.3), M(0xdcdcdc)); s.position.set(x, 1.3, -0.9); truck.add(s); }
  for (const [x, z] of [[-1.2, 2.2], [1.2, 2.2], [-1.2, -1.8], [1.2, -1.8]]) { const w = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 20), M(0x1c1c1c)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.5, z); truck.add(w); }
  const pileGeo = new THREE.BoxGeometry(0.55, 0.16, 0.26), pile = [];
  for (let l = 0; l < 6; l++) for (let ix = 0; ix < 4 - (l > 3 ? 1 : 0); ix++) for (let iz = 0; iz < 15 - l; iz++) pile.push([(ix - (3 - (l > 3 ? 1 : 0)) / 2) * 0.57, 1.16 + l * 0.17, -0.9 + (iz - (14 - l) / 2) * 0.28]);
  const pileM = new THREE.InstancedMesh(pileGeo, bundleMats(), pile.length); pileM.castShadow = true;
  pile.forEach(([x, y, z], i) => { D.position.set(x, y, z); D.rotation.set(0, 0, 0); D.scale.setScalar(1); D.updateMatrix(); pileM.setMatrixAt(i, D.matrix); }); truck.add(pileM);

  // 国会の建物
  const diet = new THREE.Group(); diet.position.set(-6, 0, -100); diet.scale.setScalar(0.6); scene.add(diet);
  const stoneT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#ddd6c6'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f8a80'; for (let y = 0; y < 3; y++) for (let x = 0; x < 16; x++) g.fillRect(8 + x * 32, 14 + y * 40, 16, 24); });
  const stone = M(0xffffff, { map: stoneT, roughness: 0.9 }), plain = M(0xd9d2c3, { roughness: 0.9 });
  const add = (w, h, d, x, y, z, m = plain, geo) => { const b = mesh(geo || new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); diet.add(b); return b; };
  add(70, 14, 18, 0, 7, 0, stone); add(14, 18, 22, -30, 9, 0, stone); add(14, 18, 22, 30, 9, 0, stone);
  add(18, 12, 18, 0, 20, 0, stone); add(13, 12, 13, 0, 32, 0, stone);
  const pyr = add(0, 0, 0, 0, 44, 0, plain, new THREE.ConeGeometry(9.5, 12, 4)); pyr.rotation.y = Math.PI / 4;
  for (let i = -4; i <= 4; i++) add(1.2, 10, 1.2, i * 2.2, 5, 10, plain);

  // 銀行の列：手前6人は人物、奥40人はまとめ描き
  const NB = 6, NC = 40, suit = 0x1f2a44;
  const bankers = Array.from({ length: NB }, () => { const f = makeFigure({ shirt: suit, standing: true }); f.armR.rotation.x = -0.1; const cs = mesh(new THREE.BoxGeometry(0.55, 0.4, 0.14), M(0xc0c6cf, { metalness: 0.6, roughness: 0.3 })); cs.position.set(0, -1.0, 0); f.armR.add(cs); scene.add(f.g); return f; });
  const crowdBody = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 1.4, 6, 12), M(suit), NC + 70);
  const crowdHead = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 16, 12), M(0xffd9b3, { roughness: 0.7 }), NC + 70);
  const crowdCase = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.4, 0.14), M(0xc0c6cf, { metalness: 0.6, roughness: 0.3 }), NC);
  for (const m of [crowdBody, crowdHead, crowdCase]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }

  // 台車の列
  const NK = 70;
  const cartBase = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.14, 1.6), M(0x2f6fd6), NK);
  const cartWheel = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 0.22, 1.4), M(0x222222), NK);
  const cartHandle = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 1.0, 0.08), M(0x2f6fd6), NK);
  const pileTex = BILL.clone(); pileTex.wrapS = pileTex.wrapT = THREE.RepeatWrapping; pileTex.repeat.set(2, 5); pileTex.needsUpdate = true;
  const cartPile = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 1.0, 1.4), M(0xffffff, { map: pileTex, roughness: 0.8 }), NK);
  for (const m of [cartBase, cartWheel, cartHandle, cartPile]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }

  // 2人
  const gp = makeGrandpa(); gp.setSeated(false); scene.add(gp.g);
  const gs = makeGrandson(); scene.add(gs.g);
  // 品物
  const coin0 = makeCoin(); coin0.scale.setScalar(1.2);
  const items = [coin0, makePochi(), makePochi(), makePochi(), makeBag(1), makeBag(1.45), makeBundle(), makeBundle(), makeBundle()];
  items[2].body.scale.z = 3; items[3].body.scale.z = 5; items[3].body.scale.x = 1.08;
  items.forEach(it => scene.add(it));
  const BUN_S = [1, 1, 1, 1, 1, 1, 2.0, 2.0, 2.0];

  // 段ごとの見た目
  const GS_SCALE = [0.55, 0.68, 0.85, 0.93, 1, 1, 1, 1, 1];
  const GP_BEND = [0, 0, 0, 0.03, 0.08, 0.12, 0.16, 0.2, 0.42];
  const GP_EYE = [0.3, 0.3, 0.35, 1.0, 1.3, 0.8, 1.3, 1.2, 0.3];
  const GP_MOUTH = [[2.0, 1.2], [2.0, 1.1], [1.8, 0.9], [2.2, 0.25], [1.0, 0.6], [0.8, 0.5], [1.0, 1.4], [1.0, 1.0], [0.9, 0.5]];
  const CAMS = [
    [[0.0, 2.3, 6.4], [0, 1.75, 0]], [[0, 2.5, 6.6], [0, 1.95, 0]], [[0, 2.65, 7.0], [0, 2.05, 0]], [[0.2, 2.85, 7.5], [0, 2.1, 0]],
    [[0.6, 3.4, 9.0], [0, 2.2, -0.5]], [[0.6, 4.4, 13], [0.3, 2.0, -3]], [[0.6, 5.5, 15.5], [-2.4, 1.6, -4.5]], [[1.2, 8.5, 19], [-1.6, 2.4, -11]],
    [[-1.5, 6, 24], [-2.5, 4.2, -30]],
  ];
  const gpBase = V3(-0.95, 0, 0), gsBase = V3(0.95, 0, 0);
  const cp = V3(), cl = V3(), cp0 = V3(), cl0 = V3();

  function update(t) {
    const tt = Math.min(t, T.quiet);           // 静けさの間は動きを止める
    const n = stageAt(tt), S = STAGES[n].t;
    // 孫
    gs.g.scale.setScalar(GS_SCALE[n]); gs.setSeated(n === 0 || n === 6);
    gs.g.position.copy(gsBase); gs.g.rotation.y = -Math.PI / 2 + 0.45;
    gs.beard.visible = n >= 6; gs.beardM.color.setHex(n >= 8 ? 0x8d8d8d : 0x3a2618);
    const ask = 0.08 * Math.sin(tt * 7);
    for (const [a, s] of [[gs.armR, 1], [gs.armL, -1]]) { a.rotation.x = -1.35 + ask; a.rotation.z = -s * 0.2; }
    gs.head.rotation.x = n === 0 ? -0.15 : 0.1;
    gs.eyes.forEach(e => e.scale.set(1.1, 1.1, 1)); gs.mouth.scale.set(1.3, 1.5, 0.4);
    gs.inner.rotation.x = n === 6 ? 0.15 : 0.05;

    // おじいちゃん
    const gv = giveAt(n), reach = sstep(gv - 0.25, gv + 0.1, tt) * (1 - sstep(gv + 0.9, gv + 1.3, tt));
    let pos = gpBase.clone();
    if (n === 5 && tt < S + 0.45) pos.lerpVectors(V3(-3.0, 0, -1.6), gpBase, sstep(T.sign, S + 0.4, tt));
    if (n === 7 && tt < T.lineStop) pos.lerpVectors(V3(-2.6, 0, -5.5), gpBase, sstep(T.lineFrom, T.lineStop, tt));
    const walking = (n === 5 && tt < S + 0.45) || (n === 7 && tt < T.lineStop);
    gp.g.position.copy(pos); gp.g.position.y = walking ? 0.08 * Math.abs(Math.sin(tt * 14)) : 0;
    gp.g.rotation.y = Math.PI / 2 - 0.45;
    const trem = n === 4 || n === 8 ? Math.sin(TAU * 11 * tt) : 0;
    gp.inner.rotation.x = (n === 0 ? 0.55 * sstep(0, 0.3, tt) : GP_BEND[n]) + 0.015 * trem;
    gp.inner.rotation.z = 0.02 * trem;
    gp.armL.rotation.x = -0.15 - (n === 0 ? 1.1 : 1.3) * reach + 0.06 * trem; gp.armL.rotation.z = 0.1 + 0.05 * trem;
    gp.armR.rotation.x = n === 8 ? -0.5 : -0.1; gp.armR.rotation.z = -0.1;
    gp.cane.visible = n === 8;
    gp.beard.visible = n === 8;
    gp.suit.forEach(o => { o.visible = n >= 7; });
    const cloth = n >= 7 ? 0x1f2a44 : 0x8a6d4b; gp.clothes.forEach(m => m.color.setHex(cloth));
    gp.eyes.forEach(e => e.scale.set(1, GP_EYE[n], 1));
    const [mx, my] = GP_MOUTH[n]; gp.mouth.scale.set(mx, my + (n === 3 ? 0.12 * Math.max(0, Math.sin(tt * 9)) : 0), 0.4);
    gp.head.rotation.x = n === 0 ? 0.2 : n === 8 ? 0.15 : 0;

    // 品物
    scene.updateMatrixWorld(true);
    items.forEach((it, i) => { it.visible = i === n; });
    const it = items[n], k = sstep(gv, gv + TL.GIVE_LEN, tt);
    const from = handOf(gp.armL), to = handOf(gs.armR).add(handOf(gs.armL)).multiplyScalar(0.5);
    it.position.lerpVectors(from, to, k); it.position.y += 0.12 + 0.25 * Math.sin(Math.PI * k);
    if (n >= 4 && n <= 5) it.position.y -= 0.25;
    it.rotation.set(n === 0 ? -0.25 : 0, n >= 1 && n <= 3 ? 0.65 : 0.1, 0); it.scale.setScalar(BUN_S[n] * (n === 0 ? 1.25 : n <= 3 ? lerp(0.9, 1.25, GS_SCALE[n]) : 1));
    if (n >= 6) it.rotation.set(0.6, 0.3, 0);

    // 国会の建物は48さいで地面からせり上がる
    const S8 = STAGES[8].t; diet.visible = tt > S8 - 0.2; diet.position.y = -40 * (1 - sstep(S8 - 0.2, S8 + 0.5, tt));
    // 家・札・テント
    const sk = sstep(T.sign, T.sign + 0.3, tt);
    sign.scale.set(1, Math.max(0.001, sk), 1); sign.visible = sk > 0;
    tent.scale.setScalar(Math.max(0.001, sk)); tent.visible = sk > 0;
    // トラック
    const tk = clamp((tt - T.truckFrom) / (T.truckStop - T.truckFrom));
    truck.position.set(-6.4, 0, -95 + 89 * (1 - (1 - tk) ** 3)); truck.visible = tt > T.truckFrom;
    truck.position.y = tt < T.truckStop ? 0.03 * Math.sin(tt * 40) : 0;
    // 銀行の列
    const lineOn = tt >= T.lineFrom, walk = sstep(T.lineFrom, T.lineStop, tt), bob = tt < T.lineStop ? 1 : 0;
    const lz = j => -4.4 - 2.1 * j - 4.5 * (1 - walk);
    bankers.forEach((f, j) => {
      f.g.visible = lineOn; f.g.position.set(-2.6 + (j % 2 ? 0.15 : -0.15), bob * 0.08 * Math.abs(Math.sin(tt * 14 + j)), lz(j)); f.g.rotation.y = 0.15;
      f.armL.rotation.x = -0.6; f.armL.rotation.z = 0;
    });
    for (let j = 0; j < NC; j++) {
      const z = lz(j + NB), s = lineOn ? 1 : 0, y = bob * 0.08 * Math.abs(Math.sin(tt * 14 + j));
      D.rotation.set(0, 0, 0); D.scale.setScalar(s);
      D.position.set(-2.6, 1.55 + y, z); D.updateMatrix(); crowdBody.setMatrixAt(j, D.matrix);
      D.position.set(-2.6, 2.85 + y, z); D.scale.setScalar(s * 1.05); D.updateMatrix(); crowdHead.setMatrixAt(j, D.matrix);
      D.position.set(-2.0, 0.9 + y, z + 0.1); D.scale.setScalar(s); D.updateMatrix(); crowdCase.setMatrixAt(j, D.matrix);
    }
    // 台車の列（国会の建物から出てくる）
    const ck = clamp((tt - T.cartsFrom) / (T.cartsStop - T.cartsFrom)), adv = 58 * (1 - (1 - ck) ** 2);
    for (let j = 0; j < NK; j++) {
      const z = -44 - 2.7 * j + adv, on = tt >= T.cartsFrom && z < 26 && z > -96 ? 1 : 0, x = -5.4;
      const set = (m, y, dz, s = 1, idx = j) => { D.position.set(x, y * 1.3, z + dz * 1.3); D.rotation.set(0, 0, 0); D.scale.setScalar(1.3 * s * on); D.updateMatrix(); m.setMatrixAt(idx, D.matrix); };
      set(cartWheel, 0.12, 0); set(cartBase, 0.3, 0); set(cartHandle, 0.85, -0.8); set(cartPile, 0.87, 0);
      set(crowdBody, 1.55, -1.5, 1, NC + j); set(crowdHead, 2.85, -1.5, 1.05, NC + j);
    }
    for (const m of [crowdBody, crowdHead, crowdCase, cartBase, cartWheel, cartHandle, cartPile]) m.instanceMatrix.needsUpdate = true;

    // カメラ：段が変わるたびに引く。段の中では少しずつ引き続ける
    const ck2 = sstep(S - 0.1, S + 0.55, tt), prev = Math.max(0, n - 1);
    cp0.fromArray(CAMS[prev][0]); cl0.fromArray(CAMS[prev][1]);
    cp.fromArray(CAMS[n][0]); cl.fromArray(CAMS[n][1]);
    cp.lerpVectors(cp0, cp, n === 0 ? 1 : ck2); cl.lerpVectors(cl0, cl, n === 0 ? 1 : ck2);
    const drift = 1 + 0.05 * (t - S);
    cam.position.copy(cl).addScaledVector(cp.clone().sub(cl), drift);
    cam.lookAt(cl);
  }
  const anchors = {};
  return { scene, cam, update, samples: t => (t > T.truckFrom && t < T.truckStop + 0.1 ? 10 : 4), bloom: () => 0.15, anchors };
}

// ============ 場面2: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe6ff);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 14, 10], range: 10, env: 0.3 });
  const grass = mesh(new THREE.PlaneGeometry(200, 200), M(0x93b964, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const mat = mesh(new THREE.BoxGeometry(4.5, 0.06, 2.6), M(0xd9534f, { roughness: 0.9 })); mat.position.set(0.2, 0.03, 0.2); scene.add(mat);
  const tri = new THREE.Shape(); tri.moveTo(-2.4, 0); tri.lineTo(2.4, 0); tri.lineTo(0, 3.4); tri.closePath();
  const tent = mesh(new THREE.ExtrudeGeometry(tri, { depth: 4, bevelEnabled: false }), M(0x2f6fd6, { roughness: 0.8 })); tent.position.set(-1.2, 0, -8); scene.add(tent);
  const flap = new THREE.Shape(); flap.moveTo(-1, 0); flap.lineTo(1, 0); flap.lineTo(0, 2.4); flap.closePath();
  const fm = new THREE.Mesh(new THREE.ShapeGeometry(flap), new THREE.MeshBasicMaterial({ color: 0x14254a })); fm.position.set(-1.2, 0, -3.98); scene.add(fm);

  const gs = makeGrandson(); gs.setSeated(true); gs.g.position.set(-0.75, 0, 0.2); gs.g.rotation.y = Math.PI / 2 - 0.6; gs.beardM.color.setHex(0x8d8d8d); scene.add(gs.g);
  const baby = seatLegs(makeFigure({ shirt: 0xff8fb1, standing: true }), 0xff8fb1); baby.setSeated(true); baby.g.scale.setScalar(0.5); baby.g.position.set(0.95, 0, 0.45); baby.g.rotation.y = -Math.PI / 2 + 0.55; scene.add(baby.g);
  const gp = makeGrandpa(); gp.g.position.set(-2.6, 0, -1.3); gp.g.rotation.y = 0.45; gp.inner.rotation.x = 0.35; gp.suit.forEach(o => { o.visible = false; }); scene.add(gp.g);
  const coin = makeCoin(); scene.add(coin);
  const cp = V3(), cl = V3();
  function update(t) {
    // 赤ちゃん
    const lift = sstep(T.lift, T.lift + 0.35, t);
    for (const [a, s] of [[baby.armR, 1], [baby.armL, -1]]) { a.rotation.x = -0.3 - 1.05 * lift + 0.06 * Math.sin(t * 6); a.rotation.z = -s * 0.2; }
    baby.head.rotation.x = -0.1; baby.mouth.scale.set(1.2, 1.2 * lift + 0.4, 0.4);
    // 孫：にこにこ → 止まる
    const fr = t >= T.freeze ? 1 : 0, give = sstep(T.coinFrom - 0.2, T.coinFrom + 0.2, t) * (1 - sstep(T.coin + 0.3, T.coin + 0.8, t));
    gs.armL.rotation.x = -0.25 - 1.15 * give; gs.armL.rotation.z = 0.1; gs.armR.rotation.x = -0.2; gs.armR.rotation.z = -0.1;
    gs.inner.rotation.x = 0.12 + 0.1 * give;
    gs.eyes.forEach(e => e.scale.set(fr ? 1.3 : 1.15, fr ? 1.3 : 0.3, 1));
    gs.mouth.scale.set(fr ? 1.8 : 2.1, fr ? 0.16 : 1.25, 0.4);
    gs.head.rotation.set(fr ? 0 : 0.08 * Math.sin(t * 5), 0, 0);
    // おじいちゃん：にやり
    const sm = sstep(T.smirk, T.smirk + 0.3, t);
    gp.cane.visible = true; gp.beard.visible = true;
    gp.armL.rotation.x = -0.2; gp.armR.rotation.x = -0.5;
    gp.eyes.forEach(e => e.scale.set(1, lerp(1, 0.3, sm), 1));
    gp.mouth.scale.set(lerp(0.9, 2.0, sm), lerp(0.5, 0.45, sm), 0.4); gp.mouth.position.x = 0.13 * sm; gp.mouth.rotation.z = 0.4 * sm;
    gp.head.rotation.set(0.1 + 0.15 * sm, -0.1 * sm, 0.12 * sm);
    gp.g.position.y = 0.02 * Math.sin(t * 3);
    // 1円玉
    scene.updateMatrixWorld(true);
    const from = handOf(gs.armL), to = handOf(baby.armR).add(handOf(baby.armL)).multiplyScalar(0.5);
    const k = sstep(T.coinFrom, T.coin, t);
    coin.position.lerpVectors(from, to, k); coin.position.y += 0.1 + 0.2 * Math.sin(Math.PI * k);
    coin.rotation.set(-0.2, -0.3, 0); coin.scale.setScalar(0.75);
    // カメラ
    const a = sstep(T.smirk, T.smirk + 0.6, t), b = sstep(T.freeze, T.freeze + 0.25, t);
    cp.set(lerp(0.0, -0.4, a), lerp(2.4, 2.5, a), lerp(8.4, 7.2, a)); cl.set(lerp(-0.6, -1.1, a), lerp(1.35, 1.6, a), lerp(-0.6, -0.9, a));
    cp.lerp(V3(1.4, 2.3, 5.0), b); cl.lerp(V3(-1.5, 1.95, -0.5), b);
    const push = 1 - 0.03 * Math.max(0, t - T.freeze);
    cam.position.copy(cl).addScaledVector(cp.clone().sub(cl), push * (1 - 0.012 * (t - T.end))); cam.lookAt(cl);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.15, anchors: {} };
}

const HEADER = 'もしもお年玉が毎年2倍になったら';
const LONG = 8;
const STAMPS = STAGES.map((s, i) => (s.stamp ? [TL.STAMP_AT(i), s.stamp, i === LONG ? 2.05 : 1.15] : null)).filter(Boolean);

export default function ({ ui }) {
  const stage = createStage();
  const yard = buildYard(stage), end = buildEnd(stage);
  function frame(t) {
    const sc = t < T.end ? yard : end;
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもお年玉が<br><b>毎年2倍</b><br>になったら', { to: T.titleTo });
    ui.header(t, HEADER, { from: T.headerFrom });
    if (t >= T.counterFrom) {
      if (t < T.coin) {
        const n = stageAt(t);
        ui.counter(t, { pill: STAGES[n].age + 'さい', num: STAGES[n].amt, unit: '円', color: n >= 8 ? '#fff' : n >= 5 ? '#ff5a3c' : '#ffe033', popAt: n === 0 ? T.counterFrom : STAGES[n].t });
      } else ui.counter(t, { pill: '1さい', num: '1', unit: '円', color: '#ffe033', popAt: T.coin });
    }
    const longOn = t >= TL.STAMP_AT(LONG) && t < TL.STAMP_AT(LONG) + 2.05;
    ui.el.stamp.style.fontSize = longOn ? '70px' : '';
    ui.stamp(t, STAMPS);
    ui.fade(t, T.end, 0.4); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
