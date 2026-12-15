// 070 靴ひもを結んでいたら行列ができた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, CUT, T, nAt, tJoin, fmtN } = TL;
export const meta = { title: '靴ひもを結んでいたら行列ができた', duration: DUR, fps: FPS };

const SKIN = 0xffd9b3, HERO_SHIRT = 0x2f7df6, CAP = 0xffd23f;
const SHIRTS = [0xe5484d, 0x22b573, 0x9b59b6, 0xf5b301, 0x444b57, 0xff8a3d, 0x2bb3c0, 0xf2f2f2];
const PANTS = [0x2b3140, 0x4a4f5c, 0x1d2a44, 0x8a7a5c, 0x222222];
const HAIR = [0x1b1b1b, 0x3a2a1e, 0x5b3b22, 0x2b2b2b];
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const N_CROWD = 2500; // 群れで描く人数（4人目から）

// ============ 人物（2関節の脚つき） ============
// makeFigure の体を「上半身」グループ（腰 y=1.0 が軸）にまとめ、脚を太もも・すね・靴に付け替える
function makePerson(o = {}) {
  const f = makeFigure({ ...o, standing: true });
  for (const l of f.inner.children.filter(c => c.isMesh && c.geometry.type === 'CapsuleGeometry' && Math.abs(c.position.y - 0.54) < 1e-6)) f.inner.remove(l);
  const upper = new THREE.Group(); upper.position.y = 1.0;
  for (const c of [...f.inner.children]) { f.inner.remove(c); c.position.y -= 1.0; upper.add(c); }
  f.inner.add(upper);
  const pantsM = M(o.pants ?? 0x2b3140), shoeM = M(o.shoe ?? 0x333333);
  const legs = [-0.22, 0.22].map(x => {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, 0); f.inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.17, 0.33, 6, 12), pantsM); th.position.y = -0.25; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.16, 0.3, 6, 12), pantsM); sh.position.y = -0.22; knee.add(sh);
    const shoe = mesh(new RoundedBoxGeometry(0.3, 0.16, 0.52, 2, 0.06), shoeM); shoe.position.set(0, -0.44, 0.08); knee.add(shoe);
    return { hip, knee };
  });
  if (!o.cap && !o.bald) { const hair = mesh(new THREE.SphereGeometry(0.575, 24, 12, 0, TAU, 0, 1.25), M(o.hair ?? 0x1b1b1b, { roughness: 0.8 })); hair.rotation.x = 0.4; hair.position.set(0, 0.03, -0.02); f.head.add(hair); }
  const p = Object.assign(f, { upper, legs });
  p.reset = () => {
    f.g.scale.setScalar(1); f.inner.position.set(0, 0, 0); f.inner.rotation.set(0, 0, 0); upper.rotation.set(0, 0, 0);
    for (const l of legs) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
    for (const a of [f.armR, f.armL]) a.rotation.set(0, 0, 0);
    f.head.rotation.set(0, 0, 0); for (const e of f.eyes) e.scale.set(1, 1, 1); f.mouth.scale.set(1, 0.5, 0.4);
  };
  // 歩く：phase は歩みの位相（rad）
  p.walk = (phase, amt = 1) => {
    const s = Math.sin(phase);
    legs[0].hip.rotation.x = 0.5 * s * amt; legs[1].hip.rotation.x = -0.5 * s * amt;
    legs[0].knee.rotation.x = 0.7 * Math.max(0, -Math.cos(phase)) * amt; legs[1].knee.rotation.x = 0.7 * Math.max(0, Math.cos(phase)) * amt;
    f.armR.rotation.x = 0.45 * s * amt; f.armL.rotation.x = -0.45 * s * amt;
    f.inner.position.y = 0.05 * Math.abs(Math.cos(phase)) * amt;
  };
  // しゃがむ：k = 0 立つ〜1 しゃがむ
  p.squat = k => {
    const a = 1.9 * k, b = 2.4 * k;
    for (const l of legs) { l.hip.rotation.x = -a; l.knee.rotation.x = b; }
    f.inner.position.y = 0.5 * Math.cos(a) + 0.52 * Math.cos(b - a) - 1.02;
    upper.rotation.x = 0.55 * k;
  };
  return p;
}
function addPhone(p) {
  const ph = new THREE.Group();
  ph.add(mesh(new THREE.BoxGeometry(0.26, 0.44, 0.05), M(0x222428)));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.38), glowM(0x9fd8ff, 1.1)); scr.position.z = 0.03; ph.add(scr);
  ph.position.set(0, -0.92, 0.12); ph.rotation.x = -1.2; p.armR.add(ph); return ph;
}
// スマホを見る姿勢
function phonePose(p) { p.armR.rotation.x = -1.35; p.armR.rotation.z = 0.35; p.head.rotation.x = 0.35; }

// ============ 人の群れ（InstancedMesh 5本） ============
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const at = (geo, x, y, z) => { geo.translate(x, y, z); return geo; };
  const armGeo = s => { const a = new THREE.CapsuleGeometry(0.13, 0.6, 4, 10); a.rotateZ(s * 0.08); return at(a, s * 0.62, 1.56, 0); };
  const bodyGeo = mergeGeometries([at(new THREE.CapsuleGeometry(0.5, 0.6, 6, 16), 0, 1.55, 0), armGeo(1), armGeo(-1)]);
  const skinGeo = mergeGeometries([at(new THREE.SphereGeometry(0.54, 20, 14), 0, 2.55, 0), at(new THREE.SphereGeometry(0.15, 10, 8), 0.65, 1.1, 0), at(new THREE.SphereGeometry(0.15, 10, 8), -0.65, 1.1, 0)]);
  const hairG = new THREE.SphereGeometry(0.575, 20, 10, 0, TAU, 0, 1.25); hairG.rotateX(0.4);
  const hairGeo = at(hairG, 0, 2.58, -0.02);
  const eyeGeo = mergeGeometries([at(new THREE.SphereGeometry(0.075, 8, 6), 0.2, 2.62, 0.49), at(new THREE.SphereGeometry(0.075, 8, 6), -0.2, 2.62, 0.49)]);
  const legGeo = mergeGeometries([at(new THREE.CapsuleGeometry(0.17, 0.72, 4, 10), 0.22, 0.53, 0), at(new THREE.CapsuleGeometry(0.17, 0.72, 4, 10), -0.22, 0.53, 0)]);
  const parts = [
    new THREE.InstancedMesh(bodyGeo, M(0xffffff), n),
    new THREE.InstancedMesh(skinGeo, M(SKIN, { roughness: 0.7 }), n),
    new THREE.InstancedMesh(hairGeo, M(0xffffff, { roughness: 0.8 }), n),
    new THREE.InstancedMesh(eyeGeo, new THREE.MeshBasicMaterial({ color: 0x1b1b1b }), n),
    new THREE.InstancedMesh(legGeo, M(0xffffff), n),
  ];
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    parts[0].setColorAt(i, c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]));
    parts[2].setColorAt(i, c.setHex(HAIR[Math.floor(r() * HAIR.length)]));
    parts[4].setColorAt(i, c.setHex(PANTS[Math.floor(r() * PANTS.length)]));
  }
  for (const m of parts) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  parts[3].castShadow = false;
  const B = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    g,
    set(i, x, y, z, ry, s) {
      if (s <= 0) { for (const m of parts) m.setMatrixAt(i, Z); return; }
      B.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, ry, 0)), S.set(s, s, s));
      for (const m of parts) m.setMatrixAt(i, B);
    },
    flush() { for (const m of parts) m.instanceMatrix.needsUpdate = true; },
  };
}

// ============ 列の道のり ============
function makePath(pts) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V3(x, 0, z)), false, 'centripetal');
  const N = 8000, sp = curve.getSpacedPoints(N), L = curve.getLength();
  return s => {
    const u = clamp(s / L, 0, 1) * N, i = Math.min(N - 1, Math.floor(u)), k = u - i, a = sp[i], b = sp[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1;
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), tx: dx / d, tz: dz / d };
  };
}
// i 人目（0 が主人公）の道のりの位置と横の列
function sOf(i) { if (i < 30) return { s: 0.35 + 1.05 * i, lane: 0 }; const j = i - 30; return { s: 31.5 + Math.floor(j / 3) * 1.0, lane: (j % 3) - 1 }; }
function slotAt(path, i, jitter = 0) {
  const { s, lane } = sOf(i), q = path(s), off = lane * 1.1 + jitter;
  return { x: q.x - q.tz * off, z: q.z + q.tx * off, ry: Math.atan2(-q.tx, -q.tz), nx: -q.tz, nz: q.tx };
}

// ============ 建物 ============
function facadeTex(seed, open) {
  const r = rng(seed);
  const wall = ['#e9dcc3', '#d8c7a8', '#cfd6dc', '#e7d0c6', '#d3dccb'][Math.floor(r() * 5)];
  const band = ['#c0392b', '#2f6db0', '#2a8c5a', '#d48a1c', '#7b4aa0', '#333a44'][Math.floor(r() * 6)];
  return canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = wall; c.fillRect(0, 0, w, h);
    c.fillStyle = band; c.fillRect(0, 70, w, 34);
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) c.fillRect(40 + k * 70, 80, 36, 14);
    // 2階の窓
    c.fillStyle = '#8fb3c9'; c.fillRect(30, 12, 70, 44); c.fillRect(156, 12, 70, 44);
    if (open) {
      c.fillStyle = '#fff1c9'; c.fillRect(14, 118, w - 28, 138);
      c.fillStyle = '#c98b4e'; for (let k = 0; k < 4; k++) c.fillRect(24 + k * 56, 190, 44, 30);
      // ひさし
      c.fillStyle = band; for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? band : '#ffffff'; c.fillRect(k * 32, 108, 32, 16); }
    } else {
      c.fillStyle = '#a9aeb5'; c.fillRect(14, 112, w - 28, 144);
      c.fillStyle = '#8d9299'; for (let y = 116; y < 256; y += 9) c.fillRect(14, y, w - 28, 3);
    }
  });
}
function addShop(scene, x, zFront, facing, seed, open) {
  const h = 6 + (seed % 3) * 0.8, d = 6, mats = Array(6).fill(M(0xd9d2c4, { roughness: 0.9 }));
  const box = mesh(new THREE.BoxGeometry(5.9, h, d), mats.slice(), true);
  box.material[facing > 0 ? 4 : 5] = M(0xffffff, { map: facadeTex(seed, open), roughness: 0.85 });
  box.position.set(x, h / 2, zFront - facing * d / 2); box.receiveShadow = true; scene.add(box);
}

function makeOurShop(scene) {
  const g = new THREE.Group(); scene.add(g);
  const wallM = M(0xe8dcc0, { roughness: 0.9 }), inM = M(0xf3ead8, { roughness: 0.9 });
  const box = (w, h, d, m, x, y, z, sh = true) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, sh); b.position.set(x, y, z); g.add(b); return b; };
  // 外壁（間口 5.2×3.8 の穴）
  box(0.4, 7, 6, wallM, -2.8, 3.5, -3); box(0.4, 7, 6, wallM, 2.8, 3.5, -3);
  box(6, 3.2, 0.4, wallM, 0, 5.4, -0.2);
  box(6, 0.3, 6, wallM, 0, 7, -3);
  // 看板（赤い帯に白い丸）
  const sign = box(5.6, 1.0, 0.12, M(0xb8322a), 0, 4.9, 0.06, false);
  for (const x of [-1.6, 0, 1.6]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24), M(0xffffff)); c.position.set(x, 4.9, 0.13); g.add(c); }
  // シャッターの箱
  box(5.6, 0.4, 0.5, M(0x9aa0a8, { metalness: 0.4, roughness: 0.5 }), 0, 4.0, 0.05);
  // 店の中（空っぽ）：床・奥の壁・空の棚
  box(5.2, 0.05, 6, M(0xb9a88d, { roughness: 0.9 }), 0, 0.02, -3, false);
  box(5.2, 3.8, 0.2, inM, 0, 1.9, -5.9);
  for (const y of [1.0, 1.9, 2.8]) box(4.6, 0.08, 0.6, M(0xcfbfa2), 0, y, -5.5);
  for (const x of [-2.5, 2.5]) for (const y of [1.2, 2.2]) box(0.08, 0.08, 4.4, M(0xcfbfa2), x * 0.98, y, -3);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), glowM(0xfff2c0, 2)); bulb.position.set(0, 3.5, -3); g.add(bulb);
  const pl = new THREE.PointLight(0xffe2b0, 12, 9, 1.5); pl.position.set(0, 3.3, -2.5); g.add(pl);
  // シャッター（波板）
  const shT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#b7bcc3'; c.fillRect(0, 0, w, h); c.fillStyle = '#8f949b'; for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 5); c.fillStyle = '#d4d8dd'; for (let y = 8; y < h; y += 16) c.fillRect(0, y, w, 2); }, [1, 5]);
  const shutter = mesh(new THREE.PlaneGeometry(5.2, 3.8), M(0xffffff, { map: shT, roughness: 0.5, metalness: 0.3 }), false);
  shutter.position.set(0, 1.9, 0.02); shutter.receiveShadow = true; g.add(shutter);
  // 台と石
  const table = box(2.2, 0.9, 0.9, M(0x8a5a2b, { roughness: 0.7 }), 0, 0.45, -0.75);
  const stoneM = M(0x8d8a86, { roughness: 0.95 });
  const stones = [0, 1, 2].map(j => { const s = mesh(new THREE.DodecahedronGeometry(0.2, 0), stoneM); s.scale.set(1.1, 0.75, 0.95); s.rotation.set(j, j * 2, 0); g.add(s); return s; });
  return {
    g, shutter, stones,
    open(k) { const h = 3.8 * (1 - k); shutter.scale.y = Math.max(0.001, 1 - k); shutter.position.y = 3.8 - h / 2; shutter.visible = k < 0.999; },
  };
}

function makeStall(seed) {
  const g = new THREE.Group();
  const roofT = canvasTex(128, 64, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#d7263d'; c.fillRect(k * 16, 0, 16, h); } });
  const counter = mesh(new THREE.BoxGeometry(4, 1.2, 1.4), M(0xa0703f)); counter.position.y = 0.6; g.add(counter);
  for (const x of [-1.9, 1.9]) for (const z of [-0.6, 0.6]) { const p = mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), M(0x6b4a2b)); p.position.set(x, 1.7, z); g.add(p); }
  const roof = mesh(new THREE.BoxGeometry(4.4, 0.25, 2.0), M(0xffffff, { map: roofT })); roof.position.y = 3.45; roof.rotation.x = -0.15; g.add(roof);
  const lantM = glowM(0xff5a3c, 1.6);
  for (const x of [-1.4, 0, 1.4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), lantM); l.scale.y = 1.25; l.position.set(x, 2.95, 0.8); g.add(l); }
  return g;
}

function makeHeli() {
  const g = new THREE.Group(), white = M(0xf4f6f8, { roughness: 0.35 }), blue = M(0x1f5fbf, { roughness: 0.4 }), dark = M(0x23262b);
  const body = mesh(new THREE.SphereGeometry(1, 32, 20), white); body.scale.set(3.4, 1.9, 1.8); g.add(body);
  const stripe = mesh(new THREE.SphereGeometry(1.01, 32, 20, 0, TAU, 1.45, 0.35), blue); stripe.scale.set(3.4, 1.9, 1.8); g.add(stripe);
  const glass = mesh(new THREE.SphereGeometry(1, 24, 16, -0.9, 1.8, 0.4, 1.2), M(0x1a2d4a, { roughness: 0.1, metalness: 0.5 })); glass.scale.set(3.45, 1.95, 1.85); glass.rotation.y = Math.PI / 2; g.add(glass);
  const boom = mesh(new THREE.CylinderGeometry(0.35, 0.6, 7, 16), white); boom.rotation.z = Math.PI / 2; boom.position.set(-5.8, 0.4, 0); g.add(boom);
  const fin = mesh(new THREE.BoxGeometry(1.4, 2.2, 0.2), blue); fin.position.set(-9.1, 1.2, 0); fin.rotation.z = -0.3; g.add(fin);
  for (const z of [-1.4, 1.4]) { const sk = mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 8), dark); sk.rotation.z = Math.PI / 2; sk.position.set(0.2, -2.4, z); g.add(sk); for (const x of [-1, 1.3]) { const st = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6), dark); st.position.set(x, -1.95, z * 0.9); g.add(st); } }
  // 横の「TV」
  const tvT = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#d7263d'; c.font = 'bold 110px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('TV', w / 2, h / 2 + 6); });
  for (const s of [1, -1]) { const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), M(0xffffff, { map: tvT, roughness: 0.5 })); tv.position.set(-1.0, 0.25, s * 1.72); if (s < 0) tv.rotation.y = Math.PI; g.add(tv); }
  const mast = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.8, 8), dark); mast.position.y = 2.1; g.add(mast);
  const rotor = new THREE.Group(); rotor.position.y = 2.5; g.add(rotor);
  for (let k = 0; k < 4; k++) { const b = mesh(new THREE.BoxGeometry(8.5, 0.08, 0.5), dark); b.position.x = 4.25; const p = new THREE.Group(); p.rotation.y = k * Math.PI / 2; p.add(b); rotor.add(p); }
  const tail = new THREE.Group(); tail.position.set(-9.3, 1.4, 0.25); g.add(tail);
  for (let k = 0; k < 2; k++) { const b = mesh(new THREE.BoxGeometry(2.2, 0.25, 0.06), dark); b.rotation.z = k * Math.PI / 2; tail.add(b); }
  return { g, rotor, tail };
}

function signTex() {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#ffe033'; c.fillRect(0, 0, w, h); c.strokeStyle = '#111'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#111'; c.font = 'bold 150px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('最後尾', w / 2, h / 2 + 8);
  });
}
// 「最後尾」の札を持つ人。札は頭の上で、両面に文字
function makeSignHolder(shirt) {
  const p = makePerson({ shirt, pants: 0x2b3140 });
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), M(0x6b4a2b)); pole.position.set(0, -0.2, 0.15); p.armR.add(pole);
  const tex = signTex();
  const board = new THREE.Group(); board.position.set(0, 1.25, 0.15); p.armR.add(board);
  const back = mesh(new THREE.BoxGeometry(2.2, 1.1, 0.06), M(0x111111)); board.add(back);
  for (const s of [1, -1]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.0), M(0xffffff, { map: tex, roughness: 0.6 })); f.position.z = s * 0.035; if (s < 0) f.rotation.y = Math.PI; board.add(f); }
  p.board = board; return p;
}

// ============ 場面: 町（通り・角・空撮・店の前） ============
const PATH_PTS = [[0, 2.0], [10, 2.0], [20, 2.0], [23.6, 3.2], [25, 6.5], [25, 20], [25, 40], [25.3, 52], [27.5, 56.2], [33, 57.2],
  [42, 55.6], [51, 57.6], [60, 55.6], [69, 57.6], [78, 55.6], [87, 57.4], [96, 58.2], [99, 62], [99, 72], [99, 82], [98, 92],
  [91, 112], [104, 140], [92, 175], [106, 215], [95, 265], [107, 320], [96, 380], [104, 450], [98, 540], [104, 640], [100, 760], [104, 900], [100, 1100]];

function buildTown(stage) {
  const scene = new THREE.Scene(); const SKY = 0xa8d8ff; scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 160, 520);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 1200);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [6, 14, 8], range: 24, size: 4096 }); scene.add(sun.target);
  const path = makePath(PATH_PTS);

  // 地面・道・川
  const flat = (w, d, color, x, z, y = 0, rough = 0.95) => { const m = mesh(new THREE.PlaneGeometry(w, d), M(color, { roughness: rough }), false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
  flat(800, 260, 0x95b07a, 100, -68);          // 川の手前（z -198〜62）
  flat(800, 1200, 0x95b07a, 100, 680);         // 川の向こう（z 80〜1280）
  const paveT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#c9c2b6'; c.fillRect(0, 0, w, h); c.fillStyle = '#b3ab9d'; c.fillRect(0, 0, w, 3); c.fillRect(0, 0, 3, h); c.fillStyle = '#d8d1c6'; c.fillRect(64, 64, 61, 61); }, [60, 8]);
  const street = mesh(new THREE.PlaneGeometry(110, 14), M(0xffffff, { map: paveT, roughness: 0.9 }), false); street.rotation.x = -Math.PI / 2; street.position.set(10, 0.01, 6); street.receiveShadow = true; scene.add(street);
  flat(9, 48, 0x8f8f93, 25, 34, 0.012);         // 横道
  flat(260, 8, 0xb9ad94, 120, 57, 0.012);       // 川ぞいの道
  flat(10, 400, 0xb9ad94, 100, 280, 0.012);     // 向こう岸の道
  flat(800, 18, 0x3d7fc7, 100, 71, -1.1, 0.25); // 水面
  for (const z of [62, 80]) { const w = mesh(new THREE.PlaneGeometry(800, 1.1), M(0x9a9a94), false); w.position.set(100, -0.55, z); w.rotation.y = z < 70 ? Math.PI : 0; scene.add(w); }
  // 橋
  const bridge = new THREE.Group(); scene.add(bridge);
  const deck = mesh(new THREE.BoxGeometry(9, 0.4, 22), M(0xb8b2a6)); deck.position.set(99, -0.18, 71); bridge.add(deck);
  for (const x of [94.6, 103.4]) { const r = mesh(new THREE.BoxGeometry(0.3, 1.1, 22), M(0xc0392b)); r.position.set(x, 0.55, 71); bridge.add(r); }
  // 商店街：北側（正面 z=0）と南側（正面 z=12）。横道 x 21〜29 は空ける
  let seed = 1;
  for (const x of [-30, -24, -18, -12, -6, 6, 12, 18, 32, 38, 44, 50, 56]) addShop(scene, x, 0, 1, seed++, x !== 6 && x !== -6 && seed % 3 !== 0);
  for (const x of [-30, -24, -18, -12, -6, 0, 6, 12, 18, 32, 38, 44, 50, 56]) addShop(scene, x, 12, -1, seed++, seed % 2 === 0);
  // 横道と川の向こうの家（屋根つきの箱）
  const r = rng(7), houseM = [0xe9e2d3, 0xd5c8b0, 0xcfd6dc, 0xe7d0c6].map(c => M(c, { roughness: 0.9 })), roofM = [0x8a3b2e, 0x3b4a6b, 0x55595f].map(c => M(c, { roughness: 0.8 }));
  const house = (x, z, s) => {
    const h = 3.5 + r() * 2.5, b = mesh(new THREE.BoxGeometry(5 * s, h, 5 * s), houseM[Math.floor(r() * 4)]); b.position.set(x, h / 2, z); scene.add(b);
    const rf = mesh(new THREE.ConeGeometry(4 * s, 2, 4), roofM[Math.floor(r() * 3)]); rf.rotation.y = Math.PI / 4; rf.position.set(x, h + 1, z); scene.add(rf);
  };
  for (let z = 22; z < 50; z += 7) { house(15, z, 1); house(35, z, 1); }
  for (let x = 40; x < 92; x += 8) house(x, 44, 1);
  for (let k = 0; k < 70; k++) { const x = 20 + r() * 200, z = 92 + r() * 300; if (Math.abs(x - 100) < 14) continue; house(x, z, 1.2); }
  // 木
  const treeM = M(0x4e8a3e, { roughness: 0.9 }), trunkM = M(0x6b4a2b);
  for (let k = 0; k < 40; k++) { const x = 30 + k * 6 + r() * 2, z = 84 + r() * 3; if (Math.abs(x - 99) < 8) continue; const tr = mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 6), trunkM); tr.position.set(x, 0.75, z); scene.add(tr); const c = mesh(new THREE.SphereGeometry(1.6, 12, 10), treeM); c.position.set(x, 2.6, z); scene.add(c); }
  // 通りの旗飾り（色とりどりの三角）
  const flagM = SHIRTS.slice(0, 6).map(c => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide }));
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.3, 0, 0, 0.3, 0, 0, 0, -0.6, 0], 3)); tri.computeVertexNormals();
  for (const x of [20, 36, 48]) for (let k = 0; k < 14; k++) { const f = new THREE.Mesh(tri, flagM[k % 6]); f.position.set(x, 7.2 - 0.5 * Math.sin(Math.PI * k / 13), 0.5 + k * 0.85); f.rotation.y = Math.PI / 2; scene.add(f); }

  const shop = makeOurShop(scene);
  // 人物
  const hero = makePerson({ shirt: HERO_SHIRT, cap: CAP, pants: 0x3a4a6b, shoe: 0xd7263d }); scene.add(hero.g);
  const pp = [0xe5484d, 0x22b573, 0x9b59b6].map((c, k) => { const p = makePerson({ shirt: c, pants: PANTS[k] }); scene.add(p.g); return p; });
  const phones = [addPhone(pp[0]), addPhone(pp[1])];
  const holder = makeSignHolder(0xff8a3d); scene.add(holder.g);
  const ticket = makePerson({ shirt: 0x2bb673, pants: 0x2b3140 }); scene.add(ticket.g);
  const vest = mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.7, 20, 1, true), M(0xd4ff3a, { side: THREE.DoubleSide })); vest.position.y = 0.6; ticket.upper.add(vest);
  const paper = mesh(new THREE.BoxGeometry(0.35, 0.02, 0.5), M(0xffffff)); paper.position.set(0, -0.98, 0.1); ticket.armR.add(paper);
  const keeper = makePerson({ shirt: 0xf2f2f2, pants: 0x2b3140 }); scene.add(keeper.g);
  const apron = mesh(new THREE.BoxGeometry(0.9, 1.15, 0.08), M(0x1f3a68)); apron.position.set(0, 0.35, 0.47); keeper.upper.add(apron);
  const band = mesh(new THREE.TorusGeometry(0.53, 0.07, 8, 24), M(0xffffff)); band.rotation.x = Math.PI / 2; band.position.y = 0.2; keeper.head.add(band);
  const crowd = makeCrowd(N_CROWD, 70); scene.add(crowd.g);
  const stalls = [40, 55, 70, 85].map((x, k) => { const s = makeStall(k); s.position.set(x, 0, 51.2); scene.add(s); return s; });
  const heli = makeHeli(); scene.add(heli.g);
  const jit = rng(71), jitter = Array.from({ length: N_CROWD + 4 }, () => [(jit() - 0.5) * 0.25, (jit() - 0.5) * 0.5, jit() * TAU]);

  // 歩いて位置へ入る人物（walk 中は進む向き、着いたら ry を向く）
  function walkIn(p, from, to, t0, t1, t, ry) {
    const k = clamp((t - t0) / (t1 - t0));
    p.g.position.set(lerp(from[0], to[0], k), 0, lerp(from[1], to[1], k));
    const dir = Math.atan2(to[0] - from[0], to[1] - from[1]);
    if (k < 1) { p.g.rotation.y = dir; p.walk((t - t0) * 9); } else p.g.rotation.y = ry;
    return k;
  }

  // カメラ：時刻ごとの位置と注視点
  const lerpV = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  function camAt(t) {
    if (t < CUT.street) { const k = sstep(0, CUT.close, t); return [lerpV([-2.6, 2.6, 7.4], [-2.4, 2.5, 7.0], k), [0.3, 1.0, 1.6]]; }
    if (t >= CUT.tail && t < CUT.aerial) {
      // 列の後ろを追う：最後尾の 9 後ろ、横 5、高さ 5 から
      const q = path(sOf(Math.max(nAt(t), 30)).s + 1.3);
      return [[q.x + q.tx * 9 - q.tz * 5, 5.5, q.z + q.tz * 9 + q.tx * 5], [q.x - q.tx * 2, 1.6, q.z - q.tz * 2]];
    }
    if (t < CUT.aerial) {
      const k = sstep(CUT.street, T.corner[0], t), k2 = sstep(T.corner[0], T.corner[1] + 0.3, t);
      const p = lerpV(lerpV([-4.5, 3.6, 10.8], [-6, 10, 11.2], k), [30, 34, 36], k2), l = lerpV(lerpV([2.5, 1.5, 1.5], [7, 0.5, 2.5], k), [18, 0, 9], k2);
      const d = (t - T.corner[1]) * 0.25 * (t > T.corner[1]); return [[p[0] - d, p[1], p[2]], l];
    }
    if (t < CUT.front) { const k = (t - CUT.aerial) / (CUT.front - CUT.aerial); return [[lerp(-12, -6, k), lerp(62, 56, k), lerp(12, 18, k)], [lerp(62, 66, k), 0, lerp(70, 72, k)]]; }
    const k = sstep(T.shutter[0], CUT.eve, t);
    return [lerpV([-2.6, 3.3, 11.0], [-2.4, 3.2, 10.5], k), [0.9, 1.7, 0]];
  }

  function update(t) {
    const [cp, cl] = camAt(t); cam.position.set(...cp); cam.lookAt(...cl);
    const fov = t >= CUT.front ? 54 : 45; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    // 影の範囲を見ている場所に合わせる
    const fx = cl[0], fz = cl[2]; sun.position.set(fx + 6, 14, fz + 8); sun.target.position.set(fx, 0, fz);
    const n = nAt(t);

    // 主人公：しゃがんで結ぶ → 立ち上がる → 左へ去る
    hero.reset(); hero.g.position.set(0, 0, 2.0); hero.g.rotation.y = 0.35;
    if (t < T.leave[1]) {
      const up = sstep(T.standUp[0], T.standUp[1], t);
      hero.squat(1 - up);
      const w = Math.sin(TAU * 3 * t) * (1 - up);
      hero.armR.rotation.x = lerp(-0.35 + 0.15 * w, 0, up); hero.armL.rotation.x = lerp(-0.35 - 0.15 * w, 0, up);
      hero.armR.rotation.z = 0.25 * (1 - up); hero.armL.rotation.z = -0.25 * (1 - up);
      hero.head.rotation.x = 0.5 * (1 - up);
      if (t > T.leave[0]) { const k = (t - T.leave[0]) / (T.leave[1] - T.leave[0]); hero.g.position.set(-6 * k, 0, 2.0 + 0.8 * k); hero.g.rotation.y = -Math.PI / 2; hero.walk((t - T.leave[0]) * 9); }
    } else hero.g.scale.setScalar(0);

    // 並ぶ人1〜3
    pp.forEach(p => p.reset());
    const s1 = slotAt(path, 1), s2 = slotAt(path, 2), s3 = slotAt(path, 3);
    // 1人目：着いたらスマホ。19.4秒から台へ進んで石を買う
    if (t < T.p1[0]) pp[0].g.scale.setScalar(0);
    else if (t < T.buyWalk[0]) { if (walkIn(pp[0], [13, 9], [s1.x, s1.z], T.p1[0], T.p1[1], t, s1.ry) >= 1) phonePose(pp[0]); }
    else {
      const k = walkIn(pp[0], [s1.x, s1.z], [0.55, 0.75], T.buyWalk[0], T.buyWalk[1], t, Math.PI);
      if (k >= 1) {
        const turn = sstep(T.buy + 0.05, T.buy + 0.25, t); pp[0].g.rotation.y = lerp(Math.PI, 0.5 + TAU / 2 * 0 , turn);
        if (t > T.buy) {
          const tau = t - T.buy - 0.2; pp[0].g.position.y = tau > 0 ? Math.max(0, 5 * (tau % 0.45) - 11 * (tau % 0.45) ** 2) : 0;
          pp[0].armR.rotation.x = -2.6 * turn; pp[0].armL.rotation.x = -2.6 * turn; pp[0].armL.rotation.z = -0.3 * turn; pp[0].armR.rotation.z = 0.3 * turn;
          for (const e of pp[0].eyes) e.scale.set(1.2, lerp(1, 0.25, turn), 1); pp[0].mouth.scale.set(1.8, 1.6, 0.5);
        }
      }
    }
    phones[0].visible = t < T.buyWalk[0];
    // 2人目：スマホ、聞かれて肩をすくめる
    if (t < T.p2[0]) pp[1].g.scale.setScalar(0);
    else if (walkIn(pp[1], [14, 10], [s2.x, s2.z], T.p2[0], T.p2[1], t, s2.ry) >= 1) {
      phonePose(pp[1]);
      const sh = sstep(T.answer[0], T.answer[0] + 0.15, t) * (1 - sstep(T.answer[1] - 0.15, T.answer[1], t));
      if (sh > 0) { pp[1].armR.rotation.x = lerp(-1.35, -0.6, sh); pp[1].armR.rotation.z = lerp(0.35, 0.9, sh); pp[1].armL.rotation.z = -0.9 * sh; pp[1].armL.rotation.x = -0.6 * sh; pp[1].head.rotation.x = 0.35 * (1 - sh); pp[1].head.rotation.z = 0.3 * sh; pp[1].g.rotation.y = s2.ry - 0.9 * sh; }
    }
    // 3人目：2人目の後ろ斜めに来て聞き、前を向いて並ぶ
    if (t < T.p3[0]) pp[2].g.scale.setScalar(0);
    else {
      const side = [s3.x + 0.2, s3.z + 0.9], k = walkIn(pp[2], [15, 11], side, T.p3[0], T.p3[1], t, s3.ry - 0.7);
      if (k >= 1) {
        const j = sstep(T.answer[1] - 0.1, T.joinLine ?? (T.answer[1] + 0.25), t);
        pp[2].g.position.set(lerp(side[0], s3.x, j), 0, lerp(side[1], s3.z, j)); pp[2].g.rotation.y = lerp(s3.ry - 0.7, s3.ry, j);
        pp[2].head.rotation.z = 0.2 * (1 - j);
        if (t >= T.ask[0] && t < T.ask[1]) pp[2].armR.rotation.x = -0.8;
      }
    }

    // 群れ（4人目から）
    for (let i = 4; i < N_CROWD + 4; i++) {
      const tj = tJoin(i), id = i - 4;
      if (t < tj) { crowd.set(id, 0, 0, 0, 0, 0); continue; }
      const [jo, jy, ph] = jitter[i], sl = slotAt(path, i, jo), k = sstep(0, 0.35, t - tj);
      crowd.set(id, sl.x + sl.nx * 3 * (1 - k), 0.03 * Math.sin(1.7 * t + ph), sl.z + sl.nz * 3 * (1 - k), sl.ry + jy, 1);
    }
    crowd.flush();

    // 最後尾の札の人：列の後ろ 1.3
    holder.reset();
    if (t < T.sign - 0.3 || t >= CUT.front) holder.g.scale.setScalar(0);
    else {
      const sl = slotAt(path, Math.max(n + 1, 4), 0), q = path(sOf(Math.max(n, 4)).s + 1.3), k = sstep(T.sign - 0.3, T.sign, t);
      holder.g.position.set(q.x + sl.nx * 3 * (1 - k), 0, q.z + sl.nz * 3 * (1 - k)); holder.g.rotation.y = Math.atan2(-q.tx, -q.tz);
      holder.armR.rotation.x = -2.9; holder.armR.rotation.z = 0.15;
      holder.board.rotation.x = 2.9 - Math.PI; holder.board.rotation.y = Math.PI;
    }
    // 整理券の人：角のあたりで列に沿って歩き、腕を伸ばして渡す
    ticket.reset();
    if (t < T.ticket - 0.3 || t >= CUT.aerial) ticket.g.scale.setScalar(0);
    else {
      const sp = sOf(Math.max(n, 30)).s - 7, q = path(sp), side = 2.4, k = sstep(T.ticket - 0.3, T.ticket, t);
      ticket.g.position.set(q.x - q.tz * (side + 3 * (1 - k)), 0, q.z + q.tx * (side + 3 * (1 - k)));
      ticket.g.rotation.y = Math.atan2(q.tz, -q.tx);
      ticket.armR.rotation.x = -1.2 - 0.3 * Math.sin(TAU * 2 * t);
    }

    // 店：シャッター、店主、台の石
    shop.open(sstep(T.shutter[0], T.shutter[1], t));
    keeper.reset(); keeper.g.position.set(0, 0, -2.1); keeper.g.rotation.y = 0;
    if (t > T.freeze[0]) { for (const e of keeper.eyes) e.scale.setScalar(1.6); keeper.mouth.scale.set(1, 1.0, 0.4); keeper.head.rotation.x = -0.1; }
    const floorPos = j => V3(0.45 + 0.45 * j, 0.14, -1.45), tablePos = j => V3(-0.55 + 0.55 * j, 1.05, -0.75);
    T.pick.forEach(tp => { const b = bump(t, tp + 0.12, 0.12); keeper.upper.rotation.x += 0.9 * b; keeper.armR.rotation.x += -0.6 * b; keeper.armL.rotation.x += -0.4 * b; });
    const hand = () => keeper.armR.localToWorld(V3(0, -0.9, 0));
    shop.stones.forEach((s, j) => {
      const tp = T.pick[j];
      if (tp === undefined || t < tp + 0.12) s.position.copy(floorPos(j));
      else if (t < tp + 0.3) { keeper.g.updateMatrixWorld(true); s.position.lerpVectors(hand(), tablePos(j), sstep(tp + 0.12, tp + 0.3, t)); }
      else s.position.copy(tablePos(j));
    });
    if (t > T.buy - 0.1) { pp[0].g.updateMatrixWorld(true); const h = pp[0].armR.localToWorld(V3(0, -1.0, 0)); shop.stones[0].position.lerpVectors(tablePos(0), h, sstep(T.buy - 0.1, T.buy + 0.05, t)); }

    // 屋台とヘリ
    stalls.forEach((s, k) => s.scale.setScalar(sstep(T.stalls + 0.2 * k, T.stalls + 0.2 * k + 0.25, t) + 1e-4));
    if (t >= CUT.aerial && t < CUT.front) {
      const k = (t - CUT.aerial) / (CUT.front - CUT.aerial);
      heli.g.position.copy(cam.localToWorld(V3(lerp(10, -9, k), lerp(-2, 3, k), -36)));
      heli.g.quaternion.copy(cam.quaternion); heli.g.rotateY(Math.PI); heli.g.rotateZ(-0.12); heli.g.rotateX(0.15);
      heli.rotor.rotation.y = t * TAU * 3.3; heli.tail.rotation.z = t * TAU * 4;
      heli.g.visible = true;
    } else heli.g.visible = false;
  }
  const anchors = {
    p2: () => pp[1].head.getWorldPosition(V3()).add(V3(0, 1.0, 0)),
    p3: () => pp[2].head.getWorldPosition(V3()).add(V3(0.6, 1.0, 0)),
  };
  const samples = t => (t >= CUT.aerial && t < CUT.front ? 12 : 8);
  return { scene, cam, update, samples, bloom: t => (t >= CUT.aerial && t < CUT.front ? 0.3 : 0.2), anchors };
}

// ============ 場面: 手元の大写し ============
function buildClose(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbdb6aa);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [3, 10, 6], range: 5 });
  const tileT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#c9c2b6'; c.fillRect(0, 0, w, h); c.fillStyle = '#a99f90'; c.fillRect(0, 0, w, 4); c.fillRect(0, 0, 4, h); }, [6, 6]);
  const ground = mesh(new THREE.PlaneGeometry(12, 12), M(0xffffff, { map: tileT, roughness: 0.9 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const red = M(0xd7263d, { roughness: 0.55 }), white = M(0xfafafa, { roughness: 0.6 });
  const shoe = new THREE.Group(); scene.add(shoe);
  const sole = mesh(new RoundedBoxGeometry(1.35, 0.32, 3.0, 3, 0.12), white); sole.position.y = 0.16; shoe.add(sole);
  const upper = mesh(new RoundedBoxGeometry(1.2, 0.9, 2.0, 4, 0.35), red); upper.position.set(0, 0.7, -0.45); shoe.add(upper);
  const toe = mesh(new RoundedBoxGeometry(1.18, 0.55, 1.3, 4, 0.27), red); toe.position.set(0, 0.5, 0.75); toe.rotation.x = 0.12; shoe.add(toe);
  const cap = mesh(new RoundedBoxGeometry(1.22, 0.3, 0.5, 3, 0.12), white); cap.position.set(0, 0.42, 1.28); shoe.add(cap);
  const tongue = mesh(new RoundedBoxGeometry(0.6, 0.2, 1.3, 2, 0.08), M(0xf0f0f0)); tongue.position.set(0, 1.18, -0.15); tongue.rotation.x = 0.15; shoe.add(tongue);
  // ズボンのすそと脚
  const leg = mesh(new THREE.CylinderGeometry(0.62, 0.66, 4, 24), M(0x3a4a6b, { roughness: 0.9 })); leg.position.set(0, 3.0, -0.9); shoe.add(leg);
  // 交差するひも
  const laceM = M(0xffffff, { roughness: 0.5 });
  for (let k = 0; k < 4; k++) for (const s of [1, -1]) { const l = mesh(new THREE.CapsuleGeometry(0.045, 0.72, 4, 8), laceM); l.rotation.z = Math.PI / 2; l.rotation.y = s * 0.35; l.position.set(0, 1.28 - k * 0.05, 0.4 - k * 0.32); shoe.add(l); }
  // 固結びの結び目と、垂れたひもの先
  const knot = mesh(new THREE.TorusKnotGeometry(0.21, 0.075, 90, 10, 2, 3), laceM); knot.position.set(0, 1.5, -0.35); shoe.add(knot);
  const ends = [1, -1].map(s => { const c = new THREE.CatmullRomCurve3([V3(0, 1.5, -0.35), V3(s * 0.4, 1.4, -0.35), V3(s * 0.75, 1.0, -0.3), V3(s * 0.85, 0.5, -0.1)]); const m = mesh(new THREE.TubeGeometry(c, 24, 0.045, 8), laceM); shoe.add(m); return m; });
  // 手（手のひら・指4本・親指）と袖
  const skinM = M(SKIN, { roughness: 0.7 }), sleeveM = M(HERO_SHIRT);
  const makeHand = s => {
    const g = new THREE.Group();
    const palm = mesh(new THREE.SphereGeometry(1, 20, 14), skinM); palm.scale.set(0.3, 0.14, 0.36); g.add(palm);
    const fingers = [];
    for (let k = 0; k < 4; k++) { const p = new THREE.Group(); p.position.set(-s * (0.18 - k * 0.12), 0, 0.3); const f = mesh(new THREE.CapsuleGeometry(0.055, 0.28, 4, 8), skinM); f.rotation.x = Math.PI / 2; f.position.z = 0.17; p.add(f); g.add(p); fingers.push(p); }
    const th = new THREE.Group(); th.position.set(s * 0.26, -0.02, 0.1); const tm = mesh(new THREE.CapsuleGeometry(0.065, 0.22, 4, 8), skinM); tm.rotation.x = Math.PI / 2; tm.position.z = 0.14; th.add(tm); th.rotation.y = s * 0.6; g.add(th);
    const sleeve = mesh(new THREE.CylinderGeometry(0.26, 0.3, 2.4, 16), sleeveM); sleeve.rotation.x = Math.PI / 2; sleeve.position.z = -1.45; g.add(sleeve);
    const cuff = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16), skinM); cuff.rotation.x = Math.PI / 2; cuff.position.z = -0.3; g.add(cuff);
    scene.add(g); return { g, fingers, th };
  };
  const hands = [makeHand(1), makeHand(-1)];
  function update(t) {
    const tau = t - CUT.close;
    // 3回/秒でつまんで引っぱる。結び目は少し揺れるだけでほどけない
    const w = Math.sin(TAU * 3 * tau), w2 = Math.sin(TAU * 3 * tau + 1.3);
    hands.forEach((h, k) => {
      const s = k ? -1 : 1;
      h.g.position.set(s * (0.78 + 0.1 * w), 1.6 + 0.06 * w2, -0.6 - 0.1 * w);
      h.g.rotation.set(0.5, -s * 0.9, s * 0.5);
      h.fingers.forEach(f => (f.rotation.x = 0.6 + 0.35 * w2));
      h.th.rotation.x = -0.3 - 0.3 * w2;
    });
    knot.rotation.set(0.25 * w, 0.4 * w2, 0.15 * w);
    ends.forEach((e, k) => { e.rotation.y = 0.12 * w * (k ? -1 : 1); });
    const k = sstep(CUT.close, CUT.street, t);
    cam.position.set(lerp(3.0, 2.85, k), lerp(5.4, 5.2, k), lerp(5.0, 4.8, k)); cam.lookAt(0, 0.9, -0.2);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15 };
}

// ============ 場面: 夕方の列の最後 ============
function buildEve(stage) {
  const scene = new THREE.Scene(); const SKY = 0xf0a46a; scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 40, 200);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  const sun = lights(scene, stage, { amb: 0.5, sun: 1.6, pos: [10, 7, 10], range: 14 });
  sun.color.setHex(0xffb070);
  const flat = (w, d, color, x, z, y = 0) => { const m = mesh(new THREE.PlaneGeometry(w, d), M(color, { roughness: 0.95 }), false); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
  flat(60, 400, 0x7f9460, 20, -150);
  flat(12, 400, 0xb59e80, 0, -150, 0.01);
  flat(60, 400, 0x5b6f9a, -34, -150, -0.8);
  // 川ぞいの柵と街灯
  const railM = M(0x5a4636);
  const rail = mesh(new THREE.BoxGeometry(0.12, 0.12, 400), railM); rail.position.set(-6.5, 1.1, -150); scene.add(rail);
  for (let z = 10; z > -300; z -= 3) { const p = mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), railM); p.position.set(-6.5, 0.55, z); scene.add(p); }
  const lampM = glowM(0xffe0a0, 2.2);
  for (let z = 6; z > -300; z -= 16) { const p = mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 8), M(0x333333)); p.position.set(6, 2.5, z); scene.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), lampM); b.position.set(6, 5.1, z); scene.add(b); }
  // 遠くの町の影
  const r = rng(90);
  for (let k = 0; k < 30; k++) { const h = 6 + r() * 20, b = mesh(new THREE.BoxGeometry(8, h, 8), M(0x8a5a60, { roughness: 1 })); b.position.set(-70 + r() * 140, h / 2, -150 - r() * 120); scene.add(b); }
  // 列：最後尾の人が s=0、前は遠く（-z）へ続く
  const path = makePath([[0, 0], [0, -8], [-2.5, -24], [2.5, -46], [-3, -76], [2, -110], [-1, -160], [0, -260]]);
  const n = 900, crowd = makeCrowd(n, 77); scene.add(crowd.g);
  const jr = rng(78);
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 3), lane = (i % 3) - 1, q = path(1.2 + row * 1.0), off = lane * 1.1 + (jr() - 0.5) * 0.25;
    crowd.set(i, q.x - q.tz * off, 0, q.z + q.tx * off, Math.atan2(q.tx, q.tz) + (jr() - 0.5) * 0.5, 1);
  }
  crowd.flush();
  const holder = makeSignHolder(0xff8a3d); scene.add(holder.g);
  const hero = makePerson({ shirt: HERO_SHIRT, cap: CAP, pants: 0x3a4a6b, shoe: 0xd7263d }); scene.add(hero.g);
  function update(t) {
    holder.reset(); holder.g.position.set(0, 0, 0); holder.g.rotation.y = Math.PI;
    holder.armR.rotation.x = -2.9; holder.armR.rotation.z = 0.15; holder.board.rotation.x = 2.9 - Math.PI; holder.board.rotation.y = Math.PI;
    hero.reset();
    const stop = [2.6, 2.6], end = [0, 1.35];
    if (t < T.eveWalk[1]) {
      const k = clamp((t - T.eveWalk[0]) / (T.eveWalk[1] - T.eveWalk[0]));
      hero.g.position.set(lerp(9, stop[0], k), 0, stop[1]); hero.g.rotation.y = -Math.PI / 2; if (k > 0 && k < 1) hero.walk((t - T.eveWalk[0]) * 9);
    } else if (t < T.step[0]) {
      hero.g.position.set(stop[0], 0, stop[1]); hero.g.rotation.y = lerp(-Math.PI / 2, -Math.PI + 0.3, sstep(T.eveWalk[1], T.eveWalk[1] + 0.2, t));
      hero.head.rotation.z = 0.25 * sstep(T.what[0], T.what[0] + 0.15, t);
    } else {
      const k = sstep(T.step[0], T.step[1], t);
      hero.g.position.set(lerp(stop[0], end[0], k), 0, lerp(stop[1], end[1], k)); hero.g.rotation.y = lerp(-Math.PI + 0.3, -Math.PI, k);
      if (k < 1) hero.walk((t - T.step[0]) * 9, 0.7);
      hero.head.rotation.z = 0.25 * (1 - k);
    }
    const k = sstep(CUT.eve, DUR, t);
    cam.position.set(lerp(6.5, 6.0, k), lerp(4.6, 4.4, k), lerp(11.5, 10.8, k)); cam.lookAt(-0.3, 1.6, -3);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0.2, 1.0, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), town = buildTown(stage), close = buildClose(stage), eve = buildEve(stage);
  function frame(t) {
    const sc = t < CUT.close ? town : t < CUT.street ? close : t < CUT.eve ? town : eve;
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>靴ひも</b>を結んでいたら<br>行列ができた', TL.TITLE);
    ui.header(t, TL.HEADER.text, { from: TL.HEADER.from });
    if (t >= TL.COUNTER_FROM) { const n = nAt(t); ui.counter(t, { pill: '行列', num: fmtN(n), unit: '人', popAt: n > 0 ? tJoin(n) : -9 }); }
    if (sc === town) {
      ui.bubble(t, TL.BUB_ASK, town.anchors.p3(), town.cam, 0);
      ui.bubble(t, TL.BUB_ANS, town.anchors.p2(), town.cam, 1);
    }
    if (sc === eve) ui.bubble(t, TL.BUB_WHAT, eve.anchors.hero(), eve.cam, 0);
    for (const c of [CUT.close, CUT.street, CUT.tail, CUT.aerial, CUT.front]) ui.flash(t, c, { pre: 0.05, post: 0.25 });
    ui.fade(t, CUT.eve, 0.2);
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
