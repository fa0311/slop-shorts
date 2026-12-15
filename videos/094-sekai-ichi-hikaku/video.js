// 094 速さくらべ（075 高さくらべの作りを写して中身を入れ替えた）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '速さくらべ', duration: TL.DUR, fps: TL.FPS };
const { FPS, ITEM_T, SLOT, READY, POP, LIGHT_GO, DUR } = TL;
const N = ITEM_T.length, LIGHT = N - 1;   // 11 番目は光（物なし）

// 名前・時速（数字は brief のまま）・時速の数値・下の道で画面を横切る秒数
const ITEMS = [
  ['かたつむり', '0.05km', 0.05, 60],
  ['歩く人', '4km', 4, 4.5],
  ['自転車', '15km', 15, 2.6],
  ['100m走の世界記録', '37km<span style="font-size:46px;color:#fff">（最高時は約44km）</span>', 37, 1.7],
  ['チーター', '100km', 100, 1.1],
  ['新幹線', '300km', 300, 0.7],
  ['旅客機', '900km', 900, 0.45],
  ['音', '1200km', 1200, 0.36],
  ['ライフルの弾', '3000km', 3000, 0.18],
  ['国際宇宙ステーション', '2万8000km', 28000, 0.08],
  ['地球が太陽を回る速さ', '10万7000km', 107000, 0.05],
  ['光', '10億8000万km', 1.08e9, 1 / FPS],
];
// 道：地面の高さ（上からの px）、物の幅と高さの上限（px）
const LANE_MAIN = { ground: 1250, w: 640, h: 520 }, LANE_UP = { ground: 690, w: 300, h: 210 };
const MARGIN = 30, TRAIL_V = 1200;        // 毎秒 1200px より速い物は残像の線を引く
const LABEL_TOP = 1320, COUNT_TOP = 330;
const VFOV = 30, DIST = (H / 200) / Math.tan(VFOV / 2 * Math.PI / 180);  // 1px = 0.01 単位
const PX = 0.01, wx = px => (px - W / 2) * PX, wy = py => (H / 2 - py) * PX;
const pxSpeed = k => W / ITEMS[k][3];     // 下の道での速さ（px/秒）

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const backOut = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
const rod = (a, b, r, mat) => { const d = V3(...b).sub(V3(...a)), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), mat); m.position.copy(V3(...a).add(d.clone().multiplyScalar(0.5))); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m; };

// ---------- 物（どれも +x 向きに作る） ----------
function makeSnail() {
  const g = new THREE.Group(), skin = M(0xc9a77a, { roughness: 0.7 }), dark = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const body = mesh(new THREE.CapsuleGeometry(0.12, 0.8, 8, 16), skin); body.rotation.z = Math.PI / 2; body.scale.set(0.75, 1, 1); body.position.set(0.05, 0.09, 0); g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.13, 20, 14), skin); head.position.set(0.5, 0.18, 0); g.add(head);
  for (const z of [-0.06, 0.06]) {
    g.add(rod([0.52, 0.25, z], [0.66, 0.5, z * 1.6], 0.022, skin));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), dark); e.position.set(0.66, 0.52, z * 1.6); g.add(e);
  }
  // 殻：らせんに並べた玉
  const cx = -0.08, cy = 0.45, TH = 3.2 * Math.PI, cols = [M(0x8a5426, { roughness: 0.5 }), M(0xb5793a, { roughness: 0.5 })];
  const back = mesh(new THREE.SphereGeometry(0.36, 24, 16), M(0x6b3d1a, { roughness: 0.6 })); back.scale.z = 0.55; back.position.set(cx, cy, -0.02); g.add(back);
  for (let i = 0; i <= 80; i++) {
    const u = i / 80, th = u * TH, r = 0.02 + 0.27 * u ** 1.15, rs = 0.03 + 0.1 * u;
    const b = mesh(new THREE.SphereGeometry(rs, 12, 10), cols[Math.floor(i / 6) % 2]); b.position.set(cx - r * Math.cos(th), cy + r * Math.sin(th), 0.12 + 0.05 * (1 - u)); g.add(b);
  }
  return { g, anim: () => {} };
}
// 立ち姿の人物の脚を、腰を軸に振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
function makeRunner(shirt, hz, amp, lean) {
  const f = makeFigure({ shirt, standing: true }), legs = legPivots(f), g = new THREE.Group();
  f.g.rotation.y = Math.PI / 2; f.inner.rotation.x = lean; g.add(f.g);
  return { g, anim: t => { const sw = amp * Math.sin(TAU * hz * t); legs[0].rotation.x = -sw; legs[1].rotation.x = sw; f.armR.rotation.x = sw; f.armL.rotation.x = -sw; f.inner.position.y = 0.08 * Math.abs(Math.sin(TAU * hz * t)); } };
}
function makeBicycle() {
  const g = new THREE.Group(), frame = M(0x1fa36a, { roughness: 0.4, metalness: 0.3 }), tire = M(0x222222, { roughness: 0.8 }), steel = M(0xc8cdd4, { metalness: 0.7, roughness: 0.3 });
  const wheels = [-1.05, 1.05].map(x => {
    const w = new THREE.Group(); w.position.set(x, 0.7, 0); g.add(w);
    w.add(mesh(new THREE.TorusGeometry(0.66, 0.06, 10, 48), tire));
    for (let i = 0; i < 8; i++) { const s = mesh(new THREE.BoxGeometry(1.3, 0.015, 0.015), steel); s.rotation.z = i * Math.PI / 8; w.add(s); }
    w.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 12), steel).rotateX(Math.PI / 2));
    return w;
  });
  const P = { rear: [-1.05, 0.7, 0], bb: [-0.05, 0.6, 0], seat: [-0.4, 1.5, 0], head: [0.75, 1.5, 0], front: [1.05, 0.7, 0] };
  for (const [a, b] of [['rear', 'bb'], ['rear', 'seat'], ['bb', 'seat'], ['bb', 'head'], ['seat', 'head'], ['head', 'front']]) g.add(rod(P[a], P[b], 0.045, frame));
  const saddle = mesh(new RoundedBoxGeometry(0.4, 0.08, 0.18, 2, 0.03), M(0x222222)); saddle.position.set(-0.45, 1.6, 0); g.add(saddle);
  g.add(rod([0.75, 1.5, 0], [0.68, 1.85, 0], 0.035, steel));
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 10), steel); bar.rotation.x = Math.PI / 2; bar.position.set(0.68, 1.85, 0); g.add(bar);
  // 乗っている人（座った姿。椅子を消してサドルに乗せる）
  const f = makeFigure({ shirt: 0xf2a33a }); f.stool.visible = false; f.g.rotation.y = Math.PI / 2; f.g.position.set(-0.45, 0.62, 0); f.inner.rotation.x = 0.35;
  f.armR.rotation.x = -1.1; f.armL.rotation.x = -1.1; g.add(f.g);
  return { g, anim: t => wheels.forEach(w => { w.rotation.z = -TAU * 2.2 * t; }) };
}
const spotTex = () => canvasTex(512, 256, (c, w, h) => {
  c.fillStyle = '#e8b45a'; c.fillRect(0, 0, w, h); const r = rng(94); c.fillStyle = '#2a1a0c';
  for (let i = 0; i < 160; i++) { c.beginPath(); c.arc(r() * w, r() * h, 5 + 6 * r(), 0, TAU); c.fill(); }
});
function makeCheetah() {
  const g = new THREE.Group(), skin = M(0xffffff, { map: spotTex(), roughness: 0.8 }), dark = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const body = mesh(new THREE.SphereGeometry(1, 32, 20), skin); body.scale.set(0.75, 0.2, 0.18); body.position.set(0, 0.78, 0); g.add(body);
  const legs = [];
  for (const x of [-0.5, 0.5]) for (const z of [-0.1, 0.1]) {
    const p = new THREE.Group(); p.position.set(x, 0.78, z); g.add(p);
    const l = mesh(new THREE.CylinderGeometry(0.05, 0.035, 0.75, 10), skin); l.position.y = -0.38; p.add(l);
    legs.push([p, x > 0 ? 1 : -1, z > 0 ? 0.3 : 0]);
  }
  const neck = mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.3, 12), skin); neck.position.set(0.75, 0.9, 0); neck.rotation.z = -1.0; g.add(neck);
  const head = new THREE.Group(); head.position.set(0.92, 0.98, 0); g.add(head);
  const hd = mesh(new THREE.SphereGeometry(0.15, 20, 14), skin); hd.scale.set(1.15, 0.9, 0.95); head.add(hd);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), dark); nose.position.set(0.17, 0, 0); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.04, 0.08, 8), skin); ear.position.set(-0.05, 0.14, s * 0.08); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), dark); eye.position.set(0.1, 0.05, s * 0.09); head.add(eye);
    const tear = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.1, 0.012), dark); tear.position.set(0.12, -0.02, s * 0.1); tear.rotation.z = 0.3; head.add(tear);
  }
  const tail = rod([-0.7, 0.85, 0], [-1.25, 0.55, 0], 0.03, skin); g.add(tail);
  return { g, anim: t => legs.forEach(([p, s, ph]) => { p.rotation.z = 0.7 * s * Math.sin(TAU * 4 * t + ph); }) };
}
function makeShinkansen() {
  const g = new THREE.Group(), white = M(0xf4f6f9, { roughness: 0.3, metalness: 0.2 }), blue = M(0x1f4fbf, { roughness: 0.4 }), win = new THREE.MeshBasicMaterial({ color: 0x223048 });
  const body = mesh(new RoundedBoxGeometry(3.0, 0.55, 0.5, 4, 0.12), white); body.position.set(-0.6, 0.42, 0); g.add(body);
  const nose = mesh(new THREE.SphereGeometry(1, 32, 16), white); nose.scale.set(1.2, 0.26, 0.25); nose.position.set(0.9, 0.38, 0); g.add(nose);
  const stripe = mesh(new THREE.BoxGeometry(3.0, 0.06, 0.505), blue); stripe.position.set(-0.6, 0.3, 0); g.add(stripe);
  const stripe2 = mesh(new THREE.SphereGeometry(1, 32, 8), blue); stripe2.scale.set(1.15, 0.03, 0.252); stripe2.position.set(0.9, 0.3, 0); g.add(stripe2);
  for (let i = 0; i < 12; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.01), win); w.position.set(-1.95 + i * 0.22, 0.52, 0.251); g.add(w); }
  const cab = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), win); cab.scale.set(0.3, 0.07, 0.15); cab.position.set(0.85, 0.58, 0); g.add(cab);
  const bog = mesh(new THREE.BoxGeometry(2.8, 0.12, 0.4), M(0x333a44)); bog.position.set(-0.55, 0.08, 0); g.add(bog);
  return { g, anim: () => {} };
}
function makePlane() {
  // 075 の旅客機（地面までの点線は外した）
  const g = new THREE.Group(), white = M(0xf4f6f9, { roughness: 0.35 }), blue = M(0x1f4fbf, { roughness: 0.4 });
  const p = new THREE.Group(); p.position.y = 0.1; g.add(p);
  const body = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 20), white); body.rotation.z = Math.PI / 2; p.add(body);
  const nose = mesh(new THREE.SphereGeometry(0.045, 20, 12), white); nose.scale.x = 1.8; nose.position.x = 0.3; p.add(nose);
  const tailc = mesh(new THREE.ConeGeometry(0.045, 0.16, 20), white); tailc.rotation.z = Math.PI / 2; tailc.position.x = -0.38; p.add(tailc);
  const stripe = mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.6, 20, 1, true, 0, 0.6), blue); stripe.rotation.z = Math.PI / 2; p.add(stripe);
  const wing = mesh(new THREE.BoxGeometry(0.14, 0.012, 0.8), white); wing.position.set(0.02, -0.02, 0); wing.rotation.y = 0.25; p.add(wing);
  const stab = mesh(new THREE.BoxGeometry(0.07, 0.01, 0.26), white); stab.position.set(-0.38, 0, 0); p.add(stab);
  const fin = mesh(new THREE.BoxGeometry(0.1, 0.14, 0.01), blue); fin.position.set(-0.39, 0.08, 0); fin.rotation.z = 0.4; p.add(fin);
  for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0x223 })); w.position.set(0.2 - i * 0.05, 0.015, 0.045); p.add(w); }
  return { g, anim: () => {} };
}
function makeSound() {
  // 右へ広がる波の輪
  const g = new THREE.Group(), rings = [];
  [0.35, 0.6, 0.85, 1.1].forEach((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 8, 48, 1.7), glowM(0x7fe0ff, 1.6 - 0.25 * i)); m.rotation.z = -0.85; m.position.y = 1.1; g.add(m); rings.push(m);
  });
  const src = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), glowM(0xffffff, 1.5)); src.position.y = 1.1; g.add(src);
  return { g, anim: t => rings.forEach((m, i) => m.scale.setScalar(1 + 0.08 * Math.sin(TAU * 3 * t - i))) };
}
function makeBullet() {
  const g = new THREE.Group(), brass = M(0xd9a441, { metalness: 0.85, roughness: 0.25 }), copper = M(0xc8683a, { metalness: 0.85, roughness: 0.25 });
  const c = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 32), brass); c.rotation.z = Math.PI / 2; c.position.set(-0.25, 0.13, 0); g.add(c);
  const rim = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 32), brass); rim.rotation.z = Math.PI / 2; rim.position.set(-0.62, 0.13, 0); g.add(rim);
  const neck = mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.12, 32), brass); neck.rotation.z = -Math.PI / 2; neck.position.set(0.16, 0.13, 0); g.add(neck);
  const head = mesh(new THREE.CylinderGeometry(0.074, 0.074, 0.16, 32), copper); head.rotation.z = Math.PI / 2; head.position.set(0.3, 0.13, 0); g.add(head);
  const tip = mesh(new THREE.ConeGeometry(0.074, 0.28, 32), copper); tip.rotation.z = -Math.PI / 2; tip.position.set(0.52, 0.13, 0); g.add(tip);
  return { g, anim: () => {} };
}
const panelTex = () => canvasTex(128, 256, (c, w, h) => {
  c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); c.fillStyle = '#23407a';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 2; x++) c.fillRect(8 + x * 60, 4 + y * 16, 52, 12);
});
function makeISS() {
  // 075 の宇宙ステーション（地面までの点線は外した）
  const g = new THREE.Group(), metal = M(0xd8dde4, { roughness: 0.4, metalness: 0.5 }), panel = M(0xffffff, { map: panelTex(), roughness: 0.4, metalness: 0.3 }), Y = 1.05;
  const truss = mesh(new THREE.BoxGeometry(1.0, 0.035, 0.035), metal); truss.position.y = Y; g.add(truss);
  for (const x of [-0.44, -0.32, 0.32, 0.44]) for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.1, 0.3, 0.006), panel); p.position.set(x, Y + s * 0.17, 0); g.add(p); }
  for (const [x, y, r, l] of [[0, Y - 0.09, 0.035, 0.18], [0, Y + 0.08, 0.03, 0.14]]) { const m = mesh(new THREE.CylinderGeometry(r, r, l, 16), metal); m.position.set(x, y, 0.03); g.add(m); }
  const mod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 16), metal); mod.rotation.z = Math.PI / 2; mod.position.set(0, Y - 0.16, 0.03); g.add(mod);
  for (const x of [-0.14, 0.14]) { const rd = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.004), M(0xf4f4f4)); rd.position.set(x, Y - 0.08, -0.02); g.add(rd); }
  return { g, anim: () => {} };
}
function makeEarthObj() {
  const e = makeEarth(V3(1, 0.6, 1.2).normalize()), g = new THREE.Group(); e.g.position.y = 10.9; g.add(e.g);
  return { g, anim: t => { e.g.rotation.y = 0.6 * t; e.u.ct.value = 0.02 * t; } };
}

// 底の中心を原点にして、少し斜めから見せる。{ g（位置と拡大率）, w, h（拡大率 1 のときの寸法） }
function norm(o) {
  const tilt = new THREE.Group(); tilt.rotation.y = -0.35; tilt.add(o.g);
  const box = new THREE.Box3().setFromObject(tilt), size = box.getSize(V3()), c = box.getCenter(V3());
  const g = new THREE.Group(); tilt.position.sub(V3(c.x, box.min.y, c.z)); g.add(tilt);
  return { g, anim: o.anim, w: size.x, h: size.y };
}
// 道ごとの拡大率（px あたりではなく three の単位で）
const laneScale = (o, L) => Math.min(L.w / o.w, L.h / o.h) * PX;

// 残像の線（頭ほど明るい）
const trailTex = () => canvasTex(256, 32, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = v; c.fillRect(0, 0, w, h);
});
const TRAIL_COL = [0, 0, 0, 0, 0, 0x9fd8ff, 0xffffff, 0x7fe0ff, 0xffc060, 0xbfe0ff, 0x6fb0ff];

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1020);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 1, 400); cam.position.set(0, 0, DIST); cam.lookAt(0, 0, 0);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [4, 8, 12] }).castShadow = false;
  const stars = makeStars(1200, 9, 150); stars.material.color.setScalar(0.4); scene.add(stars);

  // 道：暗い灰色の帯と白い破線
  for (const L of [LANE_MAIN, LANE_UP]) {
    const th = L === LANE_MAIN ? 70 : 34;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(W * PX * 1.2, th * PX), new THREE.MeshBasicMaterial({ color: 0x2a3040 })); road.position.set(0, wy(L.ground + th / 2), -2); scene.add(road);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(W * PX * 1.2, 4 * PX), new THREE.MeshBasicMaterial({ color: 0x8fa6c8 })); edge.position.set(0, wy(L.ground + 2), -1.9); scene.add(edge);
    for (let x = 0; x < W; x += 120) { const d = new THREE.Mesh(new THREE.PlaneGeometry(60 * PX, 5 * PX), new THREE.MeshBasicMaterial({ color: 0xd8dde6 })); d.position.set(wx(x + 30), wy(L.ground + th / 2), -1.9); scene.add(d); }
  }

  const objs = [makeSnail(), makeRunner(0x2f7df6, 1.6, 0.45, 0), makeBicycle(), makeRunner(0xe0342b, 4, 1.0, 0.25), makeCheetah(), makeShinkansen(),
    makePlane(), makeSound(), makeBullet(), makeISS(), makeEarthObj()].map(norm);
  objs.forEach(o => { o.g.scale.setScalar(0); scene.add(o.g); });
  const tTex = trailTex();
  const trails = objs.map((_, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tTex, color: new THREE.Color(TRAIL_COL[k] || 0xffffff).multiplyScalar(1.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false; m.position.z = 0.5; scene.add(m); return m;
  });
  // 光の線（下の道いっぱい）
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(W * PX * 1.2, 1), new THREE.MeshBasicMaterial({ map: tTex, color: new THREE.Color(0xfff6d0).multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.position.set(0, wy(LANE_MAIN.ground - 180), 0.5); beam.scale.y = 70 * PX; scene.add(beam);
  const core = new THREE.Mesh(new THREE.PlaneGeometry(W * PX * 1.2, 12 * PX), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(2), transparent: true, depthWrite: false }));
  core.position.copy(beam.position); core.position.z = 0.6; scene.add(core);

  // 物 k の、時刻 t での道・速さ・番の頭。出ていなければ null
  const role = (k, t) => {
    if (t >= ITEM_T[k] && (k + 1 >= N || t < ITEM_T[k + 1])) return { L: LANE_MAIN, v: pxSpeed(k), t0: ITEM_T[k] };
    if (k + 1 < N && t >= ITEM_T[k + 1] && (k + 2 >= N || t < ITEM_T[k + 2])) return { L: LANE_UP, v: pxSpeed(k + 1) * ITEMS[k][2] / ITEMS[k + 1][2], t0: ITEM_T[k + 1] };
    return null;
  };

  function update(t) {
    objs.forEach((o, k) => {
      const r = role(k, t), tr = trails[k];
      tr.visible = false;
      if (!r) { o.g.scale.setScalar(0); return; }
      const s = laneScale(o, r.L), wpx = o.w * s / PX, hpx = o.h * s / PX;
      const run = Math.max(0, t - r.t0 - READY), x0 = MARGIN + wpx / 2, x = x0 + r.v * run;
      o.g.scale.setScalar(s * backOut((t - r.t0) / POP));
      o.g.position.set(wx(x), wy(r.L.ground), 0);
      o.anim(t);
      if (r.v > TRAIL_V && run > 0) {
        // 出発点から今の位置まで。抜けたあとも番の終わりまで残す（最後の TRAIL_FADE 秒で消える）
        const head = Math.min(x, W + 40), tail = MARGIN, end = SLOT - READY;
        const a = 1 - sstep(end - TL.TRAIL_FADE, end, run);
        if (a > 0 && head > tail) {
          tr.visible = true; tr.material.opacity = 0.9 * a;
          tr.scale.set((head - tail) * PX, Math.min(0.5 * hpx, r.L === LANE_MAIN ? 90 : 40) * PX, 1);
          tr.position.set(wx((head + tail) / 2), wy(r.L.ground - hpx / 2), 0.5);
        }
      }
    });
    // 光：走った瞬間から線が残り、だんだん薄くなる
    const la = t >= LIGHT_GO ? 1 - 0.6 * sstep(0, TL.LIGHT_FADE, t - LIGHT_GO) : 0;
    beam.visible = core.visible = la > 0; beam.material.opacity = la; core.material.opacity = la;
  }
  return { scene, cam, update, samples: t => (t > ITEM_T[5] ? 24 : 8), bloom: t => (t >= LIGHT_GO ? 0.6 : 0.25) };
}

// ---------- 自前の文字（画面の下 1/3 に今の物の名前と時速、上に「n／12」） ----------
function createLabels() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const box = mk(`left:540px;top:${LABEL_TOP}px;transform-origin:50% 30%;line-height:1.12;white-space:nowrap`);
  const count = mk(`left:540px;top:${COUNT_TOP}px;font-size:80px;color:#fff;-webkit-text-stroke:14px #000;transform-origin:50% 50%`);
  const html = k => `<div style="font-size:68px;color:#fff;-webkit-text-stroke:12px #000">${ITEMS[k][0]}</div><div style="font-size:${k >= 9 ? 90 : 104}px;color:#ffe033;-webkit-text-stroke:18px #000"><span style="font-size:60px;color:#fff">時速</span>${ITEMS[k][1]}</div>`;
  const pop = tau => 1 + 0.45 * Math.exp(-tau * 14);
  return function draw(t) {
    let cur = -1; for (let k = 0; k < N; k++) if (t >= ITEM_T[k]) cur = k;
    if (cur < 0) { box.style.opacity = 0; count.style.opacity = 0; return; }
    box.innerHTML = html(cur); box.style.opacity = 1; box.style.transform = `translateX(-50%) scale(${pop(t - ITEM_T[cur])})`;
    count.innerHTML = `<span style="color:#ffe033">${cur + 1}</span>／${N}`; count.style.opacity = 1;
    count.style.transform = `translateX(-50%) scale(${pop(t - ITEM_T[cur])})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), labels = createLabels();
  function frame(t) {
    stage.draw(main, t, FPS);
    labels(t);
    ui.title(t, '<b>速さ</b>くらべ<br><span style="font-size:58px">最後は目に見えない</span>', TL.TITLE);
    ui.header(t, '速さくらべ', TL.HEADER);
    // 光：1コマだけ白く光る
    ui.flash(t, LIGHT_GO, { pre: 0.01, post: 0.03 });
  }
  return { frame };
}
