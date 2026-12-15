// 096 ドミノが止まらない
// 台本は script.md。時刻と並べ方はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 倒れ方は物理エンジンを使わず、時刻から角度を決める式（phi）で書く。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H as SH } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ドミノが止まらない', duration: TL.DUR, fps: TL.FPS };
const { FPS, ITEMS, N, GIANT, HIT, PX, PZ, ANG, BASE, GAP, B0, LAST_DOMINO, TABLE_H } = TL;
const BG = 0x15173a;

// ============ 倒れる角度 ============
const theta = [], rest = [];
for (let k = 0; k < N - 1; k++) {
  const it = ITEMS[k], nx = ITEMS[k + 1];
  const dy = BASE[k + 1] + nx.h - BASE[k], g = GAP[k];
  // 次の物の上の後ろの角に、自分の面が当たる角度
  theta[k] = Math.hypot(g, dy) > it.h ? Math.asin(Math.min(1, g / it.h)) : Math.atan2(g, dy);
  rest[k] = it.kind === 'building' || it.kind === 'pole'
    ? Math.min(1.25, theta[k] * 1.45) // ビルは倒れきらずにもたれる
    : Math.min(k === LAST_DOMINO ? 1.95 : 1.5, Math.acos(clamp((BASE[k + 1] + nx.d - BASE[k]) / it.h, -1, 1)));
  rest[k] = Math.max(rest[k], theta[k]);
}
function phi(k, t) {
  if (t < HIT[k]) return 0;
  if (k === GIANT) {
    if (t < TL.T_TILT_END) return 0.13 * sstep(HIT[k], TL.T_TILT_END, t) ** 1.2;
    const u = clamp((t - TL.T_TILT_END) / (TL.T_LAND - TL.T_TILT_END));
    return 0.13 + (Math.PI / 2 - 0.13) * u * u;
  }
  if (t < HIT[k + 1]) { const u = (t - HIT[k]) / (HIT[k + 1] - HIT[k]); return theta[k] * u * u; }
  const e = HIT[k + 2] ?? HIT[k + 1] + 0.2;
  return theta[k] + (rest[k] - theta[k]) * sstep(HIT[k + 1], e + 0.6 * (e - HIT[k + 1]), t);
}

// ============ 色：白 → 倒れると虹の順 ============
const WHITE = new THREE.Color(0xffffff);
const rainbow = k => new THREE.Color().setHSL((k * 0.045) % 1 * 0.86, 0.95, 0.55);

// ============ 物の形（前の下の辺の中央が原点、+x へ倒れる。x は -d〜0） ============
const DARK = M(0x262a40, { roughness: 0.5 });
const GLASS = M(0x223a66, { roughness: 0.15, metalness: 0.3, emissive: 0x16305a, emissiveIntensity: 0.6 });
const GOLD = M(0xffc94a, { roughness: 0.3, metalness: 0.6 });
const box = (w, h, d, mat, x, y, z, sh = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, sh); m.position.set(x, y, z); return m; };
const SPOTS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const PIPS = [[6, 4], [5, 3], [2, 6], [4, 1], [3, 5], [6, 6]];
const pipTex = PIPS.map(([a, b]) => canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#161622'; g.fillRect(14, h / 2 - 4, w - 28, 8);
  [[a, h / 4], [b, 3 * h / 4]].forEach(([c, cy]) => { for (const [dx, dy] of SPOTS[c]) { g.beginPath(); g.arc(w / 2 + dx * 33, cy + dy * 35, 12, 0, TAU); g.fill(); } });
}));
const winTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  const cols = ['#7fd6ff', '#ffe066', '#ff8fb1', '#9dffb0', '#c7a6ff'], r = rng(4);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(22 + x * 58, 18 + y * 41, 38, 26); }
});
const UNIT_BOX = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(-0.5, 0.5, 0); return g; })();

function buildItem(k) {
  const it = ITEMS[k], { h, w, d } = it, g = new THREE.Group();
  let body;
  const unitBox = (mat) => { const m = mesh(UNIT_BOX, mat); m.scale.set(d, h, w); g.add(m); return m; };
  switch (it.kind) {
    case 'domino': case 'giant': {
      body = M(0xffffff, { roughness: 0.3, map: pipTex[k % PIPS.length] });
      const side = M(0xffffff, { roughness: 0.3 });
      const m = mesh(UNIT_BOX, [body, body, side, side, side, side]); m.scale.set(d, h, w); g.add(m);
      return { g, mats: [body, side] };
    }
    case 'book': {
      body = M(0xffffff, { roughness: 0.5 }); unitBox(body);
      g.add(box(d * 0.75, h * 0.94, w * 0.03, M(0xf3ead2), -d / 2, h / 2, w / 2, false));
      g.add(box(d * 1.02, h * 0.06, w * 1.01, DARK, -d / 2, h * 0.8, 0, false));
      return { g, mats: [body] };
    }
    case 'board': {
      body = M(0xffffff, { roughness: 0.6 });
      const m = mesh(new RoundedBoxGeometry(d, h, w, 2, d * 0.45), body); m.position.set(-d / 2, h / 2, 0); g.add(m);
      const hole = mesh(new THREE.CylinderGeometry(w * 0.09, w * 0.09, d * 1.1, 20), DARK, false); hole.rotation.z = Math.PI / 2; hole.position.set(-d / 2, h * 0.86, 0); g.add(hole);
      return { g, mats: [body] };
    }
    case 'chair': {
      body = M(0xffffff, { roughness: 0.5 });
      const lt = 0.045;
      g.add(box(d, 0.05, w, body, -d / 2, 0.45, 0));
      for (const [x, z] of [[-lt / 2, -w / 2 + lt / 2], [-lt / 2, w / 2 - lt / 2], [-d + lt / 2, -w / 2 + lt / 2], [-d + lt / 2, w / 2 - lt / 2]]) g.add(box(lt, 0.45, lt, body, x, 0.225, z));
      for (const z of [-w / 2 + lt / 2, w / 2 - lt / 2]) g.add(box(lt, h - 0.45, lt, body, -d + lt / 2, (h + 0.45) / 2, z));
      g.add(box(lt, 0.2, w, body, -d + lt / 2, h - 0.12, 0));
      return { g, mats: [body] };
    }
    case 'tansu': {
      body = M(0xffffff, { roughness: 0.5 }); unitBox(body);
      for (let i = 0; i < 4; i++) {
        const y = h * (0.12 + i * 0.235);
        g.add(box(0.012, 0.012, w * 0.94, DARK, -d - 0.004, y + h * 0.11, 0, false));
        for (const z of [-w * 0.22, w * 0.22]) g.add(box(0.03, 0.03, 0.09, GOLD, -d - 0.015, y, z, false));
      }
      return { g, mats: [body] };
    }
    case 'door': {
      body = M(0xffffff, { roughness: 0.45 }); unitBox(body);
      for (const s of [-1, 1]) for (const [y, hh] of [[h * 0.27, h * 0.36], [h * 0.72, h * 0.38]]) g.add(box(d * 0.2, hh, w * 0.32, DARK, s < 0 ? -d - d * 0.05 : d * 0.05, y, -w * 0.18 + (s < 0 ? 0 : 0), false));
      for (const s of [-1, 1]) { const kn = mesh(new THREE.SphereGeometry(0.05, 16, 12), GOLD, false); kn.position.set(s < 0 ? -d - 0.04 : 0.04, h * 0.48, w * 0.36); g.add(kn); }
      return { g, mats: [body] };
    }
    case 'vending': {
      body = M(0xffffff, { roughness: 0.4 }); unitBox(body);
      // 見本の窓と缶（後ろの面＝カメラ側）
      g.add(box(0.04, h * 0.42, w * 0.84, GLASS, -d - 0.01, h * 0.68, 0, false));
      const cols = [0xff4d4d, 0x3d8bff, 0xffd23f, 0x2ecc71, 0xff8a3d, 0xb36bff];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { const can = mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12), M(cols[(r + c) % 6], { emissive: cols[(r + c) % 6], emissiveIntensity: 0.4 }), false); can.position.set(-d - 0.05, h * 0.52 + r * h * 0.13, -w * 0.35 + c * w * 0.14); g.add(can); }
      g.add(box(0.05, h * 0.08, w * 0.5, DARK, -d - 0.01, h * 0.18, 0, false));
      return { g, mats: [body] };
    }
    case 'booth': {
      body = M(0xffffff, { roughness: 0.4 });
      const p = 0.1;
      for (const [x, z] of [[-p / 2, -w / 2 + p / 2], [-p / 2, w / 2 - p / 2], [-d + p / 2, -w / 2 + p / 2], [-d + p / 2, w / 2 - p / 2]]) g.add(box(p, h, p, body, x, h / 2, z));
      g.add(box(d, h * 0.08, w, body, -d / 2, h * 0.96, 0)); g.add(box(d, h * 0.08, w, body, -d / 2, h * 0.04, 0));
      g.add(box(d * 0.98, h * 0.84, w * 0.98, GLASS, -d / 2, h / 2, 0, false));
      const ph = box(0.25, 0.4, 0.3, M(0x2ecc71, { emissive: 0x2ecc71, emissiveIntensity: 0.4 }), -d * 0.5, h * 0.5, 0, false); g.add(ph);
      return { g, mats: [body] };
    }
    case 'bus': {
      // 立てたバス：長さが h（屋根が +y）。下の面（-x）にタイヤ、横に窓の列
      body = M(0xffffff, { roughness: 0.4 }); unitBox(body);
      for (const s of [-1, 1]) {
        g.add(box(d * 0.42, h * 0.78, 0.04, GLASS, -d * 0.62, h * 0.52, s * (w / 2 + 0.01), false));
        for (let i = 1; i < 7; i++) g.add(box(d * 0.44, 0.12, 0.06, body, -d * 0.62, h * (0.13 + i * 0.111), s * (w / 2 + 0.02), false));
      }
      g.add(box(0.05, d * 0.5, w * 0.85, GLASS, -0.5 * d + d / 2 - 0.0, h - 0.02, 0, false)).position.set(-d * 0.55, h + 0.01, 0);
      for (const y of [h * 0.2, h * 0.75]) for (const s of [-1, 1]) { const wh = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.35, 20), DARK); wh.rotation.x = Math.PI / 2; wh.position.set(-d - 0.05, y, s * (w / 2 - 0.2)); wh.rotation.set(0, 0, Math.PI / 2); g.add(wh); }
      return { g, mats: [body] };
    }
    case 'pole': {
      body = M(0xffffff, { roughness: 0.6 });
      const r = w / 2;
      const c = mesh(new THREE.CylinderGeometry(r * 0.75, r, h, 16), body); c.position.set(-d / 2, h / 2, 0); g.add(c);
      for (const y of [0.9, 0.8]) { g.add(box(r * 1.2, r * 1.2, h * 0.17, body, -d / 2, h * y, 0)); for (const z of [-0.07, 0, 0.07]) { const ins = mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.45, r * 1.4, 10), M(0x9fe3ff, { emissive: 0x4fb3ff, emissiveIntensity: 0.5 }), false); ins.position.set(-d / 2, h * y + r * 1.2, z * h); g.add(ins); } }
      const tr = box(r * 3, r * 3, r * 3, DARK, -d / 2 - r * 2, h * 0.68, 0, false); g.add(tr);
      return { g, mats: [body] };
    }
    case 'building': {
      body = M(0xffffff, { roughness: 0.55, map: winTex });
      const top = M(0xffffff, { roughness: 0.5 });
      const m = mesh(UNIT_BOX, [body, body, top, top, body, body]); m.scale.set(d, h, w); g.add(m);
      const cap = box(d * 1.08, h * 0.03, w * 1.06, top, -d / 2, h * 1.015, 0); g.add(cap);
      return { g, mats: [body, top] };
    }
  }
}

// 指（手首から上）。人さし指が +y を指す。指の長さ約8cm
function buildHand() {
  const skin = M(0xffc9a3, { roughness: 0.6 }), g = new THREE.Group();
  const palm = mesh(new RoundedBoxGeometry(0.085, 0.09, 0.035, 3, 0.014), skin); palm.position.y = 0.045; g.add(palm);
  const idx = mesh(new THREE.CapsuleGeometry(0.0095, 0.065, 6, 12), skin); idx.position.set(0.028, 0.13, 0); g.add(idx);
  const nail = mesh(new THREE.SphereGeometry(0.008, 10, 8), M(0xffe4d6, { roughness: 0.2 }), false); nail.scale.set(0.9, 1.4, 0.35); nail.position.set(0.028, 0.158, 0.008); g.add(nail);
  for (let i = 0; i < 3; i++) { const f = mesh(new THREE.SphereGeometry(0.014, 12, 10), skin); f.scale.set(1, 0.9, 1.3); f.position.set(0.006 - i * 0.024, 0.095, 0.016); g.add(f); }
  const th = mesh(new THREE.CapsuleGeometry(0.011, 0.035, 6, 10), skin); th.position.set(-0.03, 0.07, 0.02); th.rotation.set(0.6, 0, 0.7); g.add(th);
  const arm = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.6, 18), M(0x3d6cf0, { roughness: 0.7 })); arm.position.y = -0.3; g.add(arm);
  return g;
}

// ============ 場面（1つの世界。1単位 = 1m） ============
function buildWorld(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 100, 1000);
  const cam = new THREE.PerspectiveCamera(46, W / SH, 0.01, 100);
  const sun = lights(scene, stage, { amb: 0.75, sun: 1.7, env: 0.55 }); scene.add(sun.target);
  const sdir = V3(-0.3, 1, 0.45).normalize();

  // 地面（外）：暗い紺。うっすら碁盤の目
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#23264a'; g.fillRect(0, 0, w, h); g.fillStyle = '#2d3160'; g.fillRect(0, 0, w, 10); g.fillRect(0, 0, 10, h); }, [600, 600]);
  const ground = mesh(new THREE.PlaneGeometry(24000, 24000), M(0xffffff, { map: groundT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.set(PX[GIANT], -0.02, PZ[GIANT]); scene.add(ground);
  // 部屋の床（木）：机からドアまで
  const doorX = PX[TL.DOOR];
  const floorT = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#5b3a2a' : '#684331'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(20,10,5,.5)'; g.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [3, 3]);
  const fx0 = -1.5, fx1 = doorX + 0.2, fz = 3.2;
  const floor = mesh(new THREE.PlaneGeometry(fx1 - fx0, fz * 2), M(0xffffff, { map: floorT, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set((fx0 + fx1) / 2, 0.003, 0); scene.add(floor);
  // ドアの枠（家の境目）
  const frameM = M(0x8a6a50, { roughness: 0.6 });
  const dz = PZ[TL.DOOR], dw = ITEMS[TL.DOOR].w;
  for (const s of [-1, 1]) scene.add(box(0.12, 2.25, 0.1, frameM, doorX + 0.06, 1.125, dz + s * (dw / 2 + 0.08)));
  scene.add(box(0.12, 0.12, dw + 0.28, frameM, doorX + 0.06, 2.25, dz));
  // 低い机（ドミノが乗る）
  let zmin = 1e9, zmax = -1e9; for (let k = 0; k <= LAST_DOMINO; k++) { zmin = Math.min(zmin, PZ[k]); zmax = Math.max(zmax, PZ[k]); }
  const tx0 = -0.15, tx1 = PX[LAST_DOMINO], tz0 = zmin - 0.18, tz1 = zmax + 0.18;
  const tableM = M(0x8c5a3c, { roughness: 0.45 });
  scene.add(box(tx1 - tx0, 0.03, tz1 - tz0, tableM, (tx0 + tx1) / 2, TABLE_H - 0.015, (tz0 + tz1) / 2));
  for (const [x, z] of [[tx0 + 0.04, tz0 + 0.04], [tx1 - 0.04, tz0 + 0.04], [tx0 + 0.04, tz1 - 0.04], [tx1 - 0.04, tz1 - 0.04]]) scene.add(box(0.04, TABLE_H - 0.03, 0.04, tableM, x, (TABLE_H - 0.03) / 2, z));

  // 並ぶ物
  const items = [];
  for (let k = 0; k < N; k++) {
    const { g, mats } = buildItem(k);
    const outer = new THREE.Group(); outer.position.set(PX[k], BASE[k], PZ[k]); outer.rotation.y = -ANG[k];
    outer.add(g); scene.add(outer);
    items.push({ g, mats, col: rainbow(k) });
  }

  // 街の建物（夜の街。暗い色で、窓が光る）。通り道は避ける
  const cityT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#3a3f6e'; g.fillRect(0, 0, w, h); const r = rng(9); for (let y = 0; y < 14; y++) for (let x = 0; x < 4; x++) { g.fillStyle = r() < 0.45 ? '#ffd86b' : r() < 0.5 ? '#6fd3ff' : '#2a2e55'; g.fillRect(10 + x * 29, 8 + y * 17.5, 18, 10); } });
  const cr = rng(31), cs = [];
  const CX = TL.CENTER.x, CZ = TL.CENTER.z;
  const clear = (x, z, rad) => { for (let k = 55; k < N; k++) { const it = ITEMS[k]; const dx = x - PX[k], dz2 = z - PZ[k]; if (Math.hypot(dx, dz2) < rad + it.h * 1.05 + 6) return false; } return true; };
  for (let i = 0; i < 2600 && cs.length < 900; i++) {
    const a = cr() * TAU, rr = Math.sqrt(cr()) * 3400, x = CX + Math.cos(a) * rr, z = CZ + Math.sin(a) * rr;
    const s = 14 + cr() * 50, hb = s * (0.8 + cr() * 2.2);
    if (!clear(x, z, s * 0.75)) continue;
    cs.push([x, z, s, hb, cr()]);
  }
  // 家の外の近くの家並み（小さめ）
  for (let i = 0; i < 400 && cs.length < 1050; i++) {
    const x = doorX + 4 + cr() * 220, z = (cr() - 0.5) * 260, s = 5 + cr() * 8, hb = s * (0.7 + cr());
    if (Math.abs(z) < 10 + x * 0.02 || !clear(x, z, s)) continue;
    cs.push([x, z, s, hb, cr()]);
  }
  const cgeo = new THREE.BoxGeometry(1, 1, 1); cgeo.translate(0, 0.5, 0);
  const cm = new THREE.InstancedMesh(cgeo, M(0xffffff, { map: cityT, roughness: 0.8, emissive: 0xffffff, emissiveMap: cityT, emissiveIntensity: 0.35 }), cs.length);
  cm.castShadow = cm.receiveShadow = true;
  const D = new THREE.Object3D(), cc = new THREE.Color();
  cs.forEach(([x, z, s, hb, r], i) => { D.position.set(x, 0, z); D.scale.set(s, hb, s * (0.7 + r * 0.6)); D.rotation.y = r * TAU; D.updateMatrix(); cm.setMatrixAt(i, D.matrix); cm.setColorAt(i, cc.setHSL(0.62 + r * 0.15, 0.35, 0.55)); });
  scene.add(cm);

  // 指：最初はドミノ1枚目の後ろ、最後は最後の1枚の先
  const hand0 = buildHand(); scene.add(hand0);
  const gA = ANG[GIANT], gH = ITEMS[GIANT].h;
  const gdir = V3(Math.cos(gA), 0, Math.sin(gA));
  const tipP = V3(PX[GIANT], 0, PZ[GIANT]).addScaledVector(gdir, gH + 0.019);
  const h1o = new THREE.Group(), h1t = new THREE.Group(), hand1 = buildHand();
  h1o.position.copy(tipP); h1o.rotation.y = -gA; hand1.rotation.y = Math.PI / 2;
  h1t.add(hand1); h1o.add(h1t); scene.add(h1o);
  hand0.rotation.order = 'YZX';
  const H0R = -Math.PI / 2 - 0.3, H0TIP = V3(0.028, 0.168, 0);

  // ============ カメラ ============
  const nAt = t => { // 連続の番号：k番目が当たった時刻で k
    if (t < HIT[0]) return -1 + t / HIT[0];
    const k = TL.hitIndex(t); if (k >= N - 1) return N - 1;
    return k + (t - HIT[k]) / (HIT[k + 1] - HIT[k]);
  };
  const ci = k => clamp(k, 0, N - 1);
  const look = V3(), cpos = V3(), tmp = V3();
  function follow(f, out) {
    // 次に倒れる物（f+1）を見る。前後をならして急に動かない
    let x = 0, z = 0, a = 0, lh = 0, wsum = 0;
    for (let s = -2; s <= 2; s++) {
      const ff = clamp(f + 1 + s * 0.5, 0, N - 1), k0 = Math.floor(ff), k1 = ci(k0 + 1), u = ff - k0, wt = 3 - Math.abs(s);
      x += wt * lerp(PX[k0], PX[k1], u); z += wt * lerp(PZ[k0], PZ[k1], u); a += wt * lerp(ANG[k0], ANG[k1], u);
      lh += wt * lerp(Math.log(ITEMS[k0].h), Math.log(ITEMS[k1].h), u); wsum += wt;
    }
    x /= wsum; z /= wsum; a /= wsum; const hS = Math.exp(lh / wsum);
    const kb = ci(Math.round(f + 1)), base = BASE[kb];
    const c = Math.cos(a), s = Math.sin(a);
    out.look.set(x - c * 0.9 * hS, base, z - s * 0.9 * hS);
    // 後ろ・上・横から（横は進む向きの右）
    const off = V3(-0.8, 0.75, 0.38).normalize();
    const dist = 5.2 * hS;
    out.cam.set(out.look.x + (off.x * c - off.z * s) * dist, out.look.y + off.y * dist, out.look.z + (off.x * s + off.z * c) * dist);
    out.dist = dist;
    return out;
  }
  const F = { look: V3(), cam: V3(), dist: 1 };
  // 上空から（うず巻き全体）
  const skyLook = V3(CX, 0, CZ), skyCam = V3(CX - 300, 7800, CZ + 900);
  // 最後の1枚の横から
  const gp = V3(PX[GIANT], 0, PZ[GIANT]);
  const sideDir = V3(-Math.cos(gA) * 0.35 - Math.sin(gA) * 0.9, 0.42, -Math.sin(gA) * 0.35 + Math.cos(gA) * 0.9).normalize();
  const gLook = V3().copy(gp).addScaledVector(gdir, gH * 0.45); gLook.y = gH * 0.35;
  const gCam = V3().copy(gLook).addScaledVector(sideDir, gH * 2.9);
  // 指のそば
  const fLook = V3().copy(tipP).addScaledVector(gdir, 0.02); fLook.y = 0.1;
  const fDir = V3(-Math.sin(gA) * 0.95 + Math.cos(gA) * 0.3, 0.3, Math.cos(gA) * 0.95 + Math.sin(gA) * 0.3).normalize();

  let shake = 0;
  function update(t) {
    // 物
    for (let k = 0; k < N; k++) {
      const it = items[k];
      it.g.rotation.z = -phi(k, t);
      const c = sstep(HIT[k], HIT[k] + 0.12, t);
      it.mats[0].color.copy(WHITE).lerp(it.col, c);
      if (it.mats[1]) it.mats[1].color.copy(WHITE).lerp(it.col, c * 0.85);
    }
    // 最後の1枚：倒れたあと、少しだけ前へずれて指に触れる
    const slide = 0.03 * sstep(TL.T_POKE - 0.12, TL.T_POKE + 0.05, t);
    items[GIANT].g.position.x = slide;
    // 指（最初）：1枚目の後ろから押す
    const a0 = ANG[0], c0 = Math.cos(a0), s0 = Math.sin(a0), d0 = ITEMS[0].d, h0 = ITEMS[0].h;
    // 指先の目標：1枚目の後ろの面。近づく → 押す（傾き分だけ前へ）→ 少し引く
    const back = -0.03 * (1 - sstep(TL.PUSH, HIT[0], t)) + 0.4 * h0 * Math.sin(phi(0, Math.min(t, HIT[0] + 0.05))) - 0.012 * sstep(HIT[0] + 0.1, HIT[0] + 0.7, t);
    const fx = -d0 - 0.0095 + back, fy = TABLE_H + h0 * 0.6 + 0.01 * sstep(HIT[0] + 0.1, HIT[0] + 0.7, t);
    hand0.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(c0 * 0.5 - s0 * 0.8, -0.3, s0 * 0.5 + c0 * 0.8).normalize());
    const tipOff = H0TIP.clone().applyQuaternion(hand0.quaternion);
    hand0.position.set(PX[0] + c0 * fx - tipOff.x, fy - tipOff.y, PZ[0] + s0 * fx - tipOff.z);
    // 指（最後）：ちょんと押される
    const poke = sstep(TL.T_POKE - 0.1, TL.T_POKE + 0.05, t) * (0.35 - 0.15 * sstep(TL.T_POKE + 0.1, TL.T_POKE + 0.7, t));
    h1t.rotation.z = -poke;

    // カメラ
    follow(nAt(t), F);
    { const wide = 1 + 0.9 * (1 - sstep(HIT[0], HIT[0] + 1.4, t)); F.cam.sub(F.look).multiplyScalar(wide).add(F.look); }
    look.copy(F.look); cpos.copy(F.cam);
    const kSky = sstep(TL.T_SKY[0], TL.T_SKY[1], t) * (1 - sstep(TL.T_DOWN[0], TL.T_DOWN[1], t));
    if (kSky > 0) {
      // 上空：先頭と中心の間を見下ろす
      tmp.copy(skyLook).lerp(F.look, 0.25); tmp.y = 0;
      const sc = V3().copy(tmp).add(V3(-150, 5000, 500));
      look.lerp(tmp, kSky); cpos.lerp(sc, kSky);
    }
    const kG = sstep(TL.T_DOWN[0], TL.T_DOWN[1], t);
    if (kG > 0) {
      // 最後の1枚の真ん中を見る（倒れるのに合わせて動く）
      const pg = phi(GIANT, t), gl = V3().copy(gp).addScaledVector(gdir, gH * 0.5 * Math.sin(pg) - 0.1 * gH); gl.y = gH * 0.5 * Math.cos(pg) + 0.12 * gH;
      const gc = V3().copy(gl).addScaledVector(sideDir, gH * (2.0 + 0.3 * sstep(HIT[GIANT], TL.T_LAND, t)));
      look.lerp(gl, kG); cpos.lerp(gc, kG);
    }
    // ズシンのあと：指へ一気に寄る（距離を対数でつなぐ）
    const kF = sstep(TL.T_LAND + 0.25, TL.T_POKE - 0.35, t);
    if (kF > 0) {
      const d0 = cpos.distanceTo(look), d1 = 0.42 + 0.06 * sstep(TL.T_POKE, TL.DUR, t);
      const dd = Math.exp(lerp(Math.log(d0), Math.log(d1), kF));
      const dir = V3().subVectors(cpos, look).normalize().lerp(fDir, kF).normalize();
      look.lerp(fLook, sstep(0, 0.35, kF));
      cpos.copy(look).addScaledVector(dir, dd);
    }
    // ゆれ（ズシン）
    shake = Math.exp(-Math.max(0, t - TL.T_LAND) * 5) * (t >= TL.T_LAND ? 1 : 0);
    const dist = cpos.distanceTo(look);
    cam.position.copy(cpos).add(V3(Math.sin(t * 71) * 0.02 * shake * dist, Math.sin(t * 53) * 0.025 * shake * dist, 0));
    cam.lookAt(look);
    cam.near = dist * 0.02; cam.far = Math.max(dist * 60, 9000); cam.updateProjectionMatrix();
    scene.fog.near = dist * 3.5 + 50; scene.fog.far = dist * 14 + 4000;
    // 影の範囲をカメラの距離に合わせる
    sun.position.copy(look).addScaledVector(sdir, dist * 3); sun.target.position.copy(look);
    const r = dist * 1.1, sc2 = sun.shadow.camera;
    sc2.left = -r; sc2.right = r; sc2.top = r; sc2.bottom = -r; sc2.near = dist * 0.3; sc2.far = dist * 7; sc2.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t < 0.4 ? 4 : t > TL.T_TILT_END - 0.1 && t < TL.T_LAND + 1 ? 24 : 10), bloom: () => 0.25 };
}

export default function ({ ui }) {
  const stage = createStage(), world = buildWorld(stage);
  function frame(t) {
    stage.draw(world, t, FPS);
    ui.title(t, 'ドミノが<br><b>止まらない</b>', { from: 0, to: 1.8 });
    ui.flash(t, TL.T_LAND, { pre: 0.03, post: 0.25 });
    ui.fade(t, TL.DUR, 0.35);
  }
  return { frame };
}
