// 049 傘の盗難は連鎖する
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import { DUR, FPS, T, E, NCROWD, count } from './timeline.js';

export const meta = { title: '傘の盗難は連鎖する', duration: DUR, fps: FPS };

const PI = Math.PI;
// ============ 街の割り付け ============
// 店は幅6・奥行き6・高さ6.5。正面が +z、正面の壁が z = 行の z。
// 正面から 0〜3 が歩道、3〜9 が車道、9 から先は次の行の店の裏。
const SW = 6, RS = 15, COLS = [-14, 14], ROWS = [-10, 8];
const XMIN = COLS[0] * SW - SW / 2, XMAX = COLS[1] * SW + SW / 2, CITY_W = XMAX - XMIN;
const SHOPS = [];
for (let r = ROWS[0]; r <= ROWS[1]; r++) for (let c = COLS[0]; c <= COLS[1]; c++)
  SHOPS.push({ c, r, x: c * SW, z: r * RS, kind: (((c + 2 * r) % 4) + 4) % 4 });
const SHOP0 = SHOPS.findIndex(s => s.c === 0 && s.r === 0);
// 傘立て：店の正面から右寄り。6本（3列×2段）
const STAND = { x: 1.4, z: 1.0 };
const SLOT = [[-0.42, 0.14], [0, 0.14], [0.42, 0.14], [-0.42, -0.14], [0, -0.14], [0.42, -0.14]];
const slotPos = (s, k) => ({ x: SHOPS[s].x + STAND.x + SLOT[k][0], z: SHOPS[s].z + STAND.z + SLOT[k][1] });
const KINDS = [
  { name: 'コンビニ', wall: 0xf2f2ee, accent: 0x1f9d55, bg: '#ffffff', fg: '#1f9d55' },
  { name: '本屋', wall: 0xc9b08a, accent: 0x6b3f22, bg: '#6b3f22', fg: '#ffffff' },
  { name: 'パン屋', wall: 0xf3dcb8, accent: 0xe07b2a, bg: '#e07b2a', fg: '#ffffff' },
  { name: '銭湯', wall: 0x8a9bb0, accent: 0x22335a, bg: '#22335a', fg: '#ffffff' },
];
// 傘立ての前では向き 0.9（右斜め前）。右手が傘に届く体の位置 = 傘の位置 − HAND
const GRAB_YAW = 0.9, HAND = { x: 0.6 * Math.cos(GRAB_YAW) + 0.8 * Math.sin(GRAB_YAW), z: -0.6 * Math.sin(GRAB_YAW) + 0.8 * Math.cos(GRAB_YAW) };
const grabSpot = p => ({ x: p.x - HAND.x, z: p.z - HAND.z });
const SHIRTS = [0xe5484d, 0x2f7df6, 0x22b573, 0x8b5cf6, 0xff7a45, 0xf5b301, 0x4a5568, 0x14b8a6];

// 3本目以降の店の順：本屋・パン屋・銭湯（同じ行の右隣3軒）のあと、最初のコンビニから近い順
const ORDER = (() => {
  const r = rng(49), first = [1, 2, 3].map(c => SHOPS.findIndex(s => s.c === c && s.r === 0));
  const rest = SHOPS.map((s, i) => ({ i, d: Math.hypot(s.x, s.z * 0.8) + 6 * r() })).filter(o => o.i !== SHOP0 && !first.includes(o.i)).sort((a, b) => a.d - b.d).map(o => o.i);
  return [...first, ...rest];
})();

// ============ 歩く道筋 ============
// path = [[時刻, x, z, 向き], ...]。向き 0 が +z。時刻 t の位置・向き・歩いた距離を返す
function makePath(pts) {
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
  return t => {
    if (t <= pts[0][0]) return { x: pts[0][1], z: pts[0][2], yaw: pts[0][3], dist: 0, moving: false };
    for (let i = 1; i < pts.length; i++) {
      if (t < pts[i][0]) {
        const a = pts[i - 1], b = pts[i], k = (t - a[0]) / (b[0] - a[0]);
        let dy = b[3] - a[3]; dy = ((dy + PI) % TAU + TAU) % TAU - PI;
        return { x: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k), yaw: a[3] + dy * sstep(0, 1, Math.min(1, k * 2)), dist: lerp(d[i - 1], d[i], k), moving: d[i] > d[i - 1] };
      }
    }
    const p = pts[pts.length - 1]; return { x: p[1], z: p[2], yaw: p[3], dist: d[d.length - 1], moving: false };
  };
}
const wrapX = x => ((x - XMIN) % CITY_W + CITY_W) % CITY_W + XMIN;

// ============ 傘 ============
// 原点は握る所。上向きに開く。開いた半径 1.15、柄から頂点まで 1.45
const U_LEN = 1.45, U_R = 1.5;
function domeGeo() {
  const th = 1.0, R = U_R / Math.sin(th);
  const g = new THREE.SphereGeometry(R, 8, 4, PI / 8, TAU, 0, th); g.scale(1, 0.55, 1); g.translate(0, -R * 0.55, 0);
  return g;
}
function stickGeo() {
  const shaft = new THREE.CylinderGeometry(0.022, 0.022, U_LEN + 0.12, 8); shaft.translate(0, (U_LEN + 0.12) / 2 - 0.02, 0);
  const grip = new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10); grip.translate(0, -0.17, 0);
  const hook = new THREE.TorusGeometry(0.1, 0.045, 8, 16, PI); hook.rotateZ(PI); hook.translate(0.1, -0.34, 0);
  const tip = new THREE.CylinderGeometry(0.02, 0.012, 0.16, 6); tip.translate(0, U_LEN + 0.14, 0);
  return mergeGeometries([shaft.toNonIndexed(), grip.toNonIndexed(), hook.toNonIndexed(), tip.toNonIndexed()]);
}
const DOME = domeGeo(), STICK = stickGeo();
const canopyM = () => new THREE.MeshStandardMaterial({ color: 0xeaf4ff, roughness: 0.15, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, flatShading: true });
const stickM = M(0xe9e4d6, { roughness: 0.4 });
// 閉じた傘の形：頂点から柄のほうへ細長く垂れる。open 0→1 で開く
function canopyScale(open, out) { return out.set(lerp(0.1, 1, open), lerp(2.6, 1, open), lerp(0.1, 1, open)); }

// 1本ずつ動かす傘（赤テープの傘、B の傘）
function makeUmbrella(tape) {
  const g = new THREE.Group();
  g.add(mesh(STICK, stickM));
  const can = new THREE.Group(); can.position.y = U_LEN; g.add(can);
  const dome = new THREE.Mesh(DOME, canopyM()); can.add(dome);
  const ribs = new THREE.LineSegments(new THREE.EdgesGeometry(DOME, 20), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); can.add(ribs);
  if (tape) {
    const tm = M(0xe0141e, { roughness: 0.5 });
    const band = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.2, 16), tm); band.position.y = 0.3; g.add(band);
    const band2 = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.2, 16), tm); band2.position.y = -0.16; g.add(band2);
  }
  return { g, can };
}
// 傘立ての中：逆さ（頂点が下）、頂点が床から 0.05
const STAND_Y = U_LEN + 0.05;

// ============ 人物（1人ずつ） ============
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
const markGeo = (() => {
  const bar = new THREE.BoxGeometry(0.18, 0.6, 0.18); bar.translate(0, 0.45, 0);
  const dot = new THREE.SphereGeometry(0.12, 12, 8);
  return mergeGeometries([bar.toNonIndexed(), dot.toNonIndexed()]);
})();
const markM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd23f).multiplyScalar(1.3) });
function makePerson(scene, shirt) {
  const f = makeFigure({ shirt, standing: true }); scene.add(f.g);
  const legs = legPivots(f);
  const hand = new THREE.Object3D(); hand.position.set(0, -0.86, 0); f.armR.add(hand);
  const mark = new THREE.Mesh(markGeo, markM); mark.position.y = 4.4; f.g.add(mark);
  return { f, legs, hand, mark };
}
function posePerson(p, st, { armR = 0, headYaw = 0, headPitch = 0, mark = 0, visible = true }) {
  const { f } = p;
  f.g.visible = visible;
  f.g.position.set(st.x, 0, st.z); f.g.rotation.y = st.yaw;
  const sw = st.moving ? 0.6 * Math.sin(st.dist * 2.6) : 0;
  p.legs[0].rotation.x = -sw; p.legs[1].rotation.x = sw;
  f.armL.rotation.x = sw * 0.8;
  f.armR.rotation.x = armR + (armR === 0 ? -sw * 0.8 : 0);
  f.head.rotation.set(headPitch, headYaw, 0);
  p.mark.scale.setScalar(mark);
}
// 傘の腕：掴む 0 → -1.2（e-0.25〜e）→ 掲げる -1.9（e〜e+0.35）
const armHold = (t, e) => t < e - 0.25 ? 0 : t < e ? lerp(0, -1.2, sstep(e - 0.25, e, t)) : lerp(-1.2, -1.9, sstep(e, e + 0.35, t));
// 「！」：e から 0.7秒、ポンと出る
const markAt = (t, e) => { const k = t - e; return k < 0 || k > 0.75 ? 0 : Math.min(1, k / 0.1) * (1 + 0.3 * Math.max(0, 1 - k / 0.25)) * (1 - sstep(0.6, 0.75, k)); };

// ============ 店（InstancedMesh でまとめて置く） ============
function signTex(k) {
  return canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = k.bg; g.fillRect(0, 0, w, h);
    if (k.name === 'コンビニ') { g.fillStyle = '#1f9d55'; g.fillRect(0, h - 26, w, 13); g.fillStyle = '#2f7df6'; g.fillRect(0, h - 13, w, 13); }
    g.fillStyle = k.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 84px "Noto Sans CJK JP"'; g.fillText(k.name, w / 2, k.name === 'コンビニ' ? h / 2 - 10 : h / 2 + 4);
  });
}
const ROOF = [0x7a8a6e, 0x9b6b55, 0x6f7f95, 0xa89a7c, 0x8a8f96, 0x6e8c8a, 0xb07f5a];
// 窓の中：棚3段に色とりどりの商品
function shelfTex() {
  const r = rng(12), cols = ['#e5484d', '#2f7df6', '#22b573', '#f5b301', '#ff7a45', '#8b5cf6', '#ffffff'];
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff4dc'; g.fillRect(0, 0, w, h);
    for (let s = 0; s < 3; s++) {
      const y = 70 + s * 80; g.fillStyle = '#b9b2a2'; g.fillRect(0, y, w, 8);
      for (let x = 6; x < w - 20;) { const bw = 14 + 12 * r(), bh = 26 + 30 * r(); g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y - bh, bw, bh); x += bw + 4; }
    }
  });
}
function standGeo() {
  const parts = [], box = (w, h, d, x, y, z) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(x, y, z); parts.push(b.toNonIndexed()); };
  for (const x of [-0.63, 0.63]) for (const z of [-0.28, 0.28]) box(0.06, 0.9, 0.06, x, 0.45, z);
  for (const z of [-0.28, 0, 0.28]) box(1.32, 0.05, 0.05, 0, 0.88, z);
  for (const x of [-0.63, -0.21, 0.21, 0.63]) box(0.05, 0.05, 0.6, x, 0.88, 0);
  for (const z of [-0.28, 0.28]) box(1.32, 0.05, 0.05, 0, 0.45, z);
  box(1.32, 0.06, 0.6, 0, 0.03, 0);
  return mergeGeometries(parts);
}
function buildShops(scene) {
  const n = SHOPS.length, col = new THREE.Color(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V3(1, 1, 1);
  const inst = (geo, mat, cnt, sh = true) => { const m = new THREE.InstancedMesh(geo, mat, cnt); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const bodyI = inst(new THREE.BoxGeometry(5.8, 6.5, 6), M(0xffffff, { roughness: 0.85 }), n);
  const roofI = inst(new THREE.BoxGeometry(5.8, 0.35, 6), M(0xffffff, { roughness: 0.9 }), n);
  const doorFI = inst(new THREE.BoxGeometry(1.9, 3.4, 0.1), M(0x3a3f47, { roughness: 0.4 }), n, false);
  const doorGI = inst(new THREE.PlaneGeometry(1.7, 3.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe8d6a8).multiplyScalar(0.85) }), n, false);
  const doorLI = inst(new THREE.BoxGeometry(0.06, 3.2, 0.04), M(0x3a3f47), n, false);
  const winFI = inst(new THREE.BoxGeometry(2.6, 2.4, 0.1), M(0x3a3f47, { roughness: 0.4 }), n, false);
  const winGI = inst(new THREE.PlaneGeometry(2.4, 2.2), new THREE.MeshBasicMaterial({ map: shelfTex() }), n, false);
  const acI = inst(new THREE.BoxGeometry(1.2, 0.7, 0.9), M(0xd9dde2, { roughness: 0.5 }), n);
  const awnI = inst(new THREE.BoxGeometry(5.8, 0.14, 1.5), M(0xffffff, { roughness: 0.6 }), n);
  const standI = inst(standGeo(), M(0xb8bec8, { metalness: 0.6, roughness: 0.35 }), n);
  const signs = KINDS.map((k, i) => inst(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({ map: signTex(k) }), SHOPS.filter(s => s.kind === i).length, false));
  const signN = [0, 0, 0, 0];
  const put = (m, i, x, y, z, rx = 0) => { q.setFromEuler(new THREE.Euler(rx, 0, 0)); m.setMatrixAt(i, mtx.compose(V3(x, y, z), q, one)); };
  SHOPS.forEach((s, i) => {
    const k = KINDS[s.kind];
    put(bodyI, i, s.x, 3.25, s.z - 3); bodyI.setColorAt(i, col.setHex(k.wall));
    put(roofI, i, s.x, 6.65, s.z - 3); roofI.setColorAt(i, col.setHex(ROOF[(i * 3 + s.r * 2) % ROOF.length]));
    put(acI, i, s.x + (i % 3 - 1) * 1.6, 7.15, s.z - 2 - (i % 2) * 2);
    put(doorFI, i, s.x - 1.0, 1.7, s.z + 0.02); put(doorGI, i, s.x - 1.0, 1.7, s.z + 0.08); put(doorLI, i, s.x - 1.0, 1.7, s.z + 0.09);
    put(winFI, i, s.x + 1.4, 2.35, s.z + 0.02); put(winGI, i, s.x + 1.4, 2.35, s.z + 0.08);
    put(awnI, i, s.x, 4.05, s.z + 0.65, 0.28); awnI.setColorAt(i, col.setHex(k.accent));
    put(standI, i, s.x + STAND.x, 0, s.z + STAND.z);
    put(signs[s.kind], signN[s.kind]++, s.x, 5.3, s.z + 0.04);
  });
  // 地面・歩道・車道の白線
  const ground = mesh(new THREE.PlaneGeometry(900, 900), M(0x454b53, { roughness: 0.35 }), false); ground.rotation.x = -PI / 2; scene.add(ground);
  const walkT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#868c94'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h); }, [CITY_W / 1.5, 2]);
  const lineT = canvasTex(64, 8, (g, w, h) => { g.fillStyle = '#454b53'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w / 2, h); }, [CITY_W / 4, 1]);
  for (let r = ROWS[0]; r <= ROWS[1]; r++) {
    const w = mesh(new THREE.PlaneGeometry(CITY_W, 3), M(0xffffff, { map: walkT, roughness: 0.4 }), false); w.rotation.x = -PI / 2; w.position.set((XMIN + XMAX) / 2, 0.02, r * RS + 1.5); scene.add(w);
    const curb = mesh(new THREE.BoxGeometry(CITY_W, 0.12, 0.18), M(0xb7bcc3), false); curb.position.set((XMIN + XMAX) / 2, 0.06, r * RS + 3); scene.add(curb);
    const l = mesh(new THREE.PlaneGeometry(CITY_W, 0.16), M(0xffffff, { map: lineT }), false); l.rotation.x = -PI / 2; l.position.set((XMIN + XMAX) / 2, 0.02, r * RS + 6); scene.add(l);
  }
}

// ============ 傘立ての傘（店ごとに6本） ============
// 盗まれた時刻 takenAt を過ぎたら消える。最初のコンビニの 0番（赤テープ）と 1番（B）は別に動かす
function buildStandUmbrellas(scene) {
  const n = SHOPS.length * 6;
  const can = new THREE.InstancedMesh(DOME, canopyM(), n), stick = new THREE.InstancedMesh(STICK, stickM, n);
  for (const m of [can, stick]) { m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  const r = rng(7), mc = [], ms = [], takenAt = new Float32Array(n).fill(1e9);
  const q = new THREE.Quaternion(), s = V3(), m4 = new THREE.Matrix4(), off = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const p = slotPos(Math.floor(i / 6), i % 6);
    q.setFromEuler(new THREE.Euler(PI + (r() - 0.5) * 0.14, r() * TAU, (r() - 0.5) * 0.14));
    const base = new THREE.Matrix4().compose(V3(p.x, STAND_Y, p.z), q, V3(1, 1, 1));
    ms.push(base.clone());
    off.compose(V3(0, U_LEN, 0), new THREE.Quaternion(), canopyScale(0, s));
    mc.push(m4.multiplyMatrices(base, off).clone());
  }
  // 3本目以降：k 本目（0始まりで j = k-3）は ORDER[j % 店数] の店の、(j / 店数) 番目の棚
  E.slice(2, NCROWD).forEach((e, j) => { const shop = ORDER[j % ORDER.length], slot = Math.floor(j / ORDER.length); if (slot < 6) takenAt[shop * 6 + slot] = e; });
  takenAt[SHOP0 * 6] = -1; takenAt[SHOP0 * 6 + 1] = -1;
  const Z = new THREE.Matrix4().makeScale(0, 0, 0);
  return t => {
    for (let i = 0; i < n; i++) {
      // 戻ってきたとき、最初のコンビニの傘立ては赤テープの1本だけ
      const gone = t >= takenAt[i] || (t >= T.back && Math.floor(i / 6) === SHOP0);
      can.setMatrixAt(i, gone ? Z : mc[i]); stick.setMatrixAt(i, gone ? Z : ms[i]);
    }
    can.instanceMatrix.needsUpdate = stick.instanceMatrix.needsUpdate = true;
  };
}

// ============ 群衆（3本目以降を盗んだ人。InstancedMesh） ============
function buildCrowd(scene) {
  const n = NCROWD - 2, SKIN = 0xffd9b3;
  const inst = (geo, mat, cnt, sh = true) => { const m = new THREE.InstancedMesh(geo, mat, cnt); m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const body = inst(new THREE.CapsuleGeometry(0.5, 0.6, 6, 16), M(0xffffff), n);
  const head = inst(new THREE.SphereGeometry(0.54, 20, 14), M(SKIN, { roughness: 0.7 }), n);
  const eyes = inst(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1b1b1b }), 2 * n, false);
  const legs = inst(new THREE.CapsuleGeometry(0.16, 0.75, 4, 8), M(0x2b3140), 2 * n);
  const arms = inst(new THREE.CapsuleGeometry(0.13, 0.6, 4, 8), M(0xffffff), 2 * n);
  const hands = inst(new THREE.SphereGeometry(0.16, 10, 8), M(SKIN), 2 * n, false);
  const can = inst(DOME, canopyM(), n), stick = inst(STICK, stickM, n);
  const mark = inst(markGeo, markM, n, false);
  const r = rng(91), col = new THREE.Color(), people = [];
  for (let j = 0; j < n; j++) {
    const k = j + 3, e = E[k - 1], shop = ORDER[j % ORDER.length], slot = Math.min(5, Math.floor(j / ORDER.length)), S = SHOPS[shop];
    const spot = grabSpot(slotPos(shop, slot));
    const dir = r() < 0.5 ? -1 : 1, lane = S.z + (r() < 0.35 ? 2.0 + 0.8 * r() : 4.0 + 4.4 * r()), v = 1.8 + 0.6 * r();
    const yawW = dir > 0 ? PI / 2 : -PI / 2, x2 = spot.x + dir * 1.0, far = 60;
    const path = makePath([
      [e - 0.75, S.x - 1.0, S.z - 0.9, 0], [e - 0.45, S.x - 1.0, S.z + 1.2, 0], [e - 0.22, spot.x, spot.z, GRAB_YAW],
      [e + 0.4, spot.x, spot.z, GRAB_YAW], [e + 0.8, x2, lane, yawW], [e + 0.8 + far / v, x2 + dir * far, lane, yawW],
    ]);
    // 60 進んだあとも同じ速さで歩き続ける
    people.push({ e, row: S.r, path, dir, v, x2, lane, yawW, tEnd: e + 0.8 + far / v });
    body.setColorAt(j, col.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]));
    arms.setColorAt(2 * j, col); arms.setColorAt(2 * j + 1, col);
  }
  const Z = new THREE.Matrix4().makeScale(0, 0, 0), M0 = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), C = new THREE.Matrix4();
  const q = new THREE.Quaternion(), yAxis = V3(0, 1, 0), P = V3(), S1 = V3(1, 1, 1), sc = V3(), hand = V3();
  const loc = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const L = { body: loc(0, 1.55, 0), head: loc(0, 2.55, 0), eyeL: loc(-0.2, 2.62, 0.49), eyeR: loc(0.2, 2.62, 0.49), legOff: loc(0, -0.46, 0), armOff: loc(0, -0.42, 0), handOff: loc(0, -0.86, 0) };
  const pivot = (x, y, a) => B.makeRotationX(a).premultiply(C.makeTranslation(x, y, 0));
  const hideAll = j => { for (const m of [body, head, can, stick, mark]) m.setMatrixAt(j, Z); for (const m of [eyes, legs, arms, hands]) { m.setMatrixAt(2 * j, Z); m.setMatrixAt(2 * j + 1, Z); } };
  return (t, { hideRow0 = false, closeK = 0 } = {}) => {
    people.forEach((p, j) => {
      if (t < p.e - 0.75) { hideAll(j); return; }
      let st;
      if (t < p.tEnd) st = p.path(t);
      else { const d = p.v * (t - p.tEnd); st = { x: p.x2 + p.dir * (60 + d), z: p.lane, yaw: p.yawW, dist: 60 + d, moving: true }; }
      st.x = wrapX(st.x);
      if (hideRow0 && p.row === 0 && Math.abs(st.x) < 14 && !(t >= T.sun && p.lane > 5.6)) { hideAll(j); return; }
      M0.compose(P.set(st.x, 0, st.z), q.setFromAxisAngle(yAxis, st.yaw), S1);
      const sw = st.moving ? 0.6 * Math.sin(st.dist * 2.6) : 0;
      body.setMatrixAt(j, A.multiplyMatrices(M0, L.body));
      head.setMatrixAt(j, A.multiplyMatrices(M0, L.head));
      eyes.setMatrixAt(2 * j, A.multiplyMatrices(M0, L.eyeL)); eyes.setMatrixAt(2 * j + 1, A.multiplyMatrices(M0, L.eyeR));
      [-0.22, 0.22].forEach((x, s) => { A.multiplyMatrices(M0, pivot(x, 1.0, s ? sw : -sw)).multiply(L.legOff); legs.setMatrixAt(2 * j + s, A); });
      let aR = armHold(t, p.e); if (closeK > 0) aR = lerp(aR, -0.9, closeK);
      const aL = sw * 0.8;
      [[-0.6, aL], [0.6, aR]].forEach(([x, a], s) => {
        const piv = A.multiplyMatrices(M0, pivot(x, 1.98, a)).clone();
        arms.setMatrixAt(2 * j + s, C.multiplyMatrices(piv, L.armOff));
        hands.setMatrixAt(2 * j + s, C.multiplyMatrices(piv, L.handOff));
        if (s === 1) hand.setFromMatrixPosition(C);
      });
      if (t >= p.e) {
        const open = sstep(p.e + 0.15, p.e + 0.45, t) * (1 - closeK);
        stick.setMatrixAt(j, A.makeTranslation(hand.x, hand.y, hand.z));
        can.setMatrixAt(j, A.compose(P.set(hand.x, hand.y + U_LEN, hand.z), q.identity(), canopyScale(open, sc)));
      } else { stick.setMatrixAt(j, Z); can.setMatrixAt(j, Z); }
      const mk = markAt(t, p.e);
      mark.setMatrixAt(j, mk > 0 ? A.compose(P.set(st.x, 4.4, st.z), q.identity(), sc.set(mk, mk, mk)) : Z);
    });
    for (const m of [body, head, eyes, legs, arms, hands, can, stick, mark]) m.instanceMatrix.needsUpdate = true;
  };
}

// ============ 雨 ============
function buildRain(scene) {
  const N = 3000, r = rng(3), base = [];
  for (let i = 0; i < N; i++) base.push([r(), r(), r(), 0.8 + 0.4 * r()]);
  const pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: 0xdbe8f5, transparent: true, opacity: 0.6, depthWrite: false });
  const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; scene.add(lines);
  return (t, c, S, k) => {
    mat.opacity = 0.6 * k; lines.visible = k > 0.01;
    const len = S * 0.06, vs = S * 1.3;
    base.forEach(([u, v, w, sp], i) => {
      const x = c.x + (u - 0.5) * S * 1.4, z = c.z + (w - 0.5) * S * 1.4;
      const y = c.y - S * 0.6 + (((v * S * 1.2 - vs * sp * t) % (S * 1.2)) + S * 1.2) % (S * 1.2);
      pos.set([x, y, z, x + len * 0.12, y + len * sp, z], i * 6);
    });
    geo.attributes.position.needsUpdate = true;
  };
}

// ============ カメラ ============
// [時刻, 位置, 注視点, 画角]。キーの間は sstep でつなぐ
const CAM = [
  [0.0, [1.35, 1.25, 3.9], [1.05, 1.5, 1.1], 40],
  [0.9, [1.3, 1.25, 3.8], [1.05, 1.5, 1.1], 40],
  [1.9, [0.2, 3.5, 8.4], [0.2, 2.3, 0.6], 56],
  [6.4, [0.4, 3.5, 8.4], [0.4, 2.3, 0.6], 56],
  [8.1, [-4, 7.5, 8.6], [9, 1.2, 0.5], 54],
  [10.3, [-4, 24, 26], [8, 0, -6], 52],
  [12.4, [0, 62, 40], [0, 0, -10], 50],
  [13.4, [0, 140, 2], [0, 0, -4], 40],
  [15.3, [0, 128, 2], [0, 0, -4], 40],
];
const CAM2 = [
  [15.3, [1.35, 1.25, 3.9], [1.05, 1.5, 1.1], 40],
  [16.85, [1.2, 1.25, 3.8], [1.0, 1.5, 1.1], 40],
  [17.45, [-0.3, 3.5, 8.4], [-0.3, 2.3, 0.6], 56],
  [18.15, [-0.3, 3.5, 8.4], [-0.3, 2.3, 0.6], 56],
  [19.6, [0.0, 2.9, 5.4], [0.0, 2.35, 1.1], 46],
  [19.9, [0.0, 2.9, 5.3], [0.0, 2.35, 1.1], 46],
  [21.8, [0, 36, 14], [0, 0, -5], 50],
  [DUR, [0, 35, 13.6], [0, 0, -5], 50],
];
function camAt(keys, t) {
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], k = sstep(a[0], b[0], t);
  const L = (u, v) => V3(...u).lerp(V3(...v), k);
  return { pos: L(a[1], b[1]), tgt: L(a[2], b[2]), fov: lerp(a[3], b[3], k) };
}

// ============ 場面 ============
function buildCity(stage) {
  const scene = new THREE.Scene();
  const RAIN_SKY = new THREE.Color(0x8b97a6), SUN_SKY = new THREE.Color(0x8fd0ff);
  scene.background = RAIN_SKY.clone(); scene.fog = new THREE.Fog(0x8b97a6, 50, 300);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 1500);
  const sun = lights(scene, stage, { amb: 0.85, sun: 1.0, pos: [8, 16, 12], range: 14, env: 0.55 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  buildShops(scene);
  const updStand = buildStandUmbrellas(scene), updCrowd = buildCrowd(scene), updRain = buildRain(scene);

  const A = makePerson(scene, 0x2f7df6), B = makePerson(scene, 0xf5a623), Cp = makePerson(scene, 0x8b5cf6);
  const red = makeUmbrella(true), bu = makeUmbrella(false); scene.add(red.g, bu.g);
  const s0 = slotPos(SHOP0, 0), s1 = slotPos(SHOP0, 1);
  const spotA = grabSpot(s0), spotB = grabSpot(s1);
  // A：ぬれて左から来て店に入る → 出てきて赤テープの傘を取り、左へ去る
  const pathA = makePath([
    [T.aWalk, -6.5, 2.3, PI / 2], [T.aDoor, -1.0, 2.3, PI / 2], [T.aDoor + 0.2, -1.0, 2.1, PI], [T.aIn, -1.0, -0.9, PI],
    [T.aOut, -1.0, -0.9, 0], [T.aOut + 0.35, -1.0, 1.3, 0], [T.aSpot, spotA.x, spotA.z, GRAB_YAW],
    [T.e1 + 0.4, spotA.x, spotA.z, GRAB_YAW], [T.e1 + 0.8, spotA.x - 0.9, 2.5, -PI / 2], [T.e1 + 0.8 + 30, spotA.x - 60, 2.5, -PI / 2],
  ]);
  // B：出てきて傘立てを見る → きょろきょろ → 隣の傘を取って右へ去る
  const pathB = makePath([
    [T.bOut, -1.0, -0.9, 0], [T.bOut + 0.35, -1.0, 1.3, 0], [T.bSpot, spotB.x, spotB.z, GRAB_YAW],
    [T.e2 + 0.3, spotB.x, spotB.z, GRAB_YAW], [T.e2 + 0.7, spotB.x + 0.7, 2.7, PI / 2], [T.e2 + 0.7 + 30, spotB.x + 60, 2.7, PI / 2],
  ]);
  // A（2回目）：店から出てきて傘立ての前へ。最後はこちらを向く
  const pathA2 = makePath([
    [T.aOut2, -1.0, -0.9, 0], [T.aOut2 + 0.25, -1.0, 0.1, 0.3], [T.aSpot2, spotA.x, spotA.z, GRAB_YAW],
    [T.aLookC, spotA.x, spotA.z, GRAB_YAW], [T.aLookC + 0.25, spotA.x, spotA.z, -1.2],
    [T.aFlat - 0.1, spotA.x, spotA.z, -1.2], [T.aFlat + 0.2, spotA.x, spotA.z, 0.1],
  ]);
  // C：左から来て赤テープの傘を取り、ゆっくり左へ去る（A に背を向けて）
  const pathC = makePath([
    [T.cWalk, -3.4, 2.0, PI / 2], [T.e2001 - 0.25, spotA.x, spotA.z, GRAB_YAW], [T.e2001 + 0.3, spotA.x, spotA.z, GRAB_YAW],
    [T.e2001 + 0.6, -0.6, 2.8, -PI / 2], [T.e2001 + 0.6 + 15, -27.6, 2.8, -PI / 2],
  ]);
  // 頭の水滴
  const dropM = new THREE.MeshStandardMaterial({ color: 0x9fd4ff, roughness: 0.1, transparent: true, opacity: 0.85 });
  const drops = Array.from({ length: 8 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), dropM); d.scale.set(1, 1.5, 1); scene.add(d); return d; });

  const tmp = V3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), flipQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(PI, 0.3, 0)), upQ = new THREE.Quaternion();
  // 傘：スロットにある → 手へ（0.3秒で上下を返す）→ 開く
  function placeUmb(u, slot, handObj, t, e, closeK = 0) {
    if (t < e) { u.g.position.set(slot.x, STAND_Y, slot.z); u.g.quaternion.copy(flipQ); canopyScale(0, u.can.scale); return; }
    handObj.getWorldPosition(tmp);
    const k = sstep(e, e + 0.3, t);
    u.g.position.set(lerp(slot.x, tmp.x, k), lerp(STAND_Y, tmp.y, k), lerp(slot.z, tmp.z, k));
    u.g.quaternion.copy(q1.copy(flipQ).slerp(upQ, k));
    canopyScale(sstep(e + 0.15, e + 0.45, t) * (1 - closeK), u.can.scale);
  }
  function update(t) {
    const fin = t >= T.back;
    const c = camAt(fin ? CAM2 : CAM, t);
    cam.position.copy(c.pos); cam.fov = c.fov; cam.updateProjectionMatrix(); cam.lookAt(c.tgt);
    const dist = c.pos.distanceTo(c.tgt);
    scene.fog.near = dist * 1.3; scene.fog.far = dist * 4 + 60;
    // 晴れる
    const sunK = sstep(T.sun, T.sun + 0.6, t), rainK = 1 - sstep(T.sun, T.sun + 0.4, t), closeK = sstep(T.close, T.close + 0.4, t);
    scene.background.copy(RAIN_SKY).lerp(SUN_SKY, sunK); scene.fog.color.copy(scene.background);
    sun.intensity = lerp(1.0, 2.2, sunK); hemi.intensity = lerp(0.85, 1.0, sunK);
    updRain(t, c.tgt, clamp(dist * 0.9, 6, 260), rainK);
    updStand(t);
    updCrowd(t, { hideRow0: fin, closeK });

    if (!fin) {
      // A
      const a = pathA(t), inside = t > T.aIn - 0.05 && t < T.aOut + 0.05;
      posePerson(A, a, { armR: armHold(t, T.e1), mark: markAt(t, T.e1), visible: !inside });
      // B
      const b = pathB(t), look = t > T.bLook && t < T.bLookEnd ? 0.8 * Math.sin(TAU * 1.5 * (t - T.bLook)) : 0;
      const down = sstep(T.bLookDown, T.bLookDown + 0.15, t) * (1 - sstep(T.bLook, T.bLook + 0.15, t));
      posePerson(B, b, { armR: armHold(t, T.e2), headYaw: look, headPitch: 0.45 * down, mark: markAt(t, T.e2), visible: t >= T.bOut + 0.05 });
      posePerson(Cp, { x: 0, z: -3, yaw: 0, dist: 0, moving: false }, { visible: false });
      scene.updateMatrixWorld(true);
      placeUmb(red, s0, A.hand, t, T.e1);
      placeUmb(bu, s1, B.hand, t, T.e2); bu.g.visible = true;
    } else {
      posePerson(B, { x: 0, z: -3, yaw: 0, dist: 0, moving: false }, { visible: false });
      // A（2回目）：傘立てを見下ろす → C のほうを見る → こちらを向いて目が横線
      const a = pathA2(t);
      const down = sstep(T.aLookDown, T.aLookDown + 0.15, t) * (1 - sstep(T.aLookC, T.aLookC + 0.15, t));
      posePerson(A, a, { headPitch: 0.45 * down, visible: t >= T.aOut2 + 0.05 });
      const flat = sstep(T.aFlat, T.aFlat + 0.1, t);
      for (const e of A.f.eyes) e.scale.set(lerp(1, 2.2, flat), lerp(1, 0.18, flat), 1);
      A.f.mouth.scale.set(lerp(1, 1.8, flat), lerp(0.5, 0.25, flat), 0.4);
      const cc = pathC(t);
      posePerson(Cp, cc, { armR: closeK > 0 ? lerp(armHold(t, T.e2001), -0.9, closeK) : armHold(t, T.e2001), mark: markAt(t, T.e2001) });
      scene.updateMatrixWorld(true);
      placeUmb(red, s0, Cp.hand, t, T.e2001, closeK);
      bu.g.visible = false;
    }
    // ぬれた頭から水滴（A が雨の中に傘なしでいる間）
    const wet = (!fin && t < T.aIn) || (fin && t > T.aSpot2 - 0.2);
    A.f.head.getWorldPosition(tmp);
    drops.forEach((d, i) => {
      const k = ((t * 1.4 + i / drops.length) % 1 + 1) % 1, ang = i * 2.4;
      d.visible = wet;
      d.position.set(tmp.x + 0.5 * Math.cos(ang), tmp.y - 0.1 - 2.2 * k * k, tmp.z + 0.5 * Math.sin(ang));
      d.scale.set(1, 1.5, 1).multiplyScalar(1 - 0.5 * k);
    });
    if (!fin) for (const e of A.f.eyes) e.scale.set(1, 1, 1);
  }
  return {
    scene, cam, update,
    samples: t => (t > T.n400 - 0.5 && t < T.back ? 4 : 8),
    bloom: () => 0.2,
  };
}

export default function ({ ui }) {
  const stage = createStage(), city = buildCity(stage);
  function frame(t) {
    stage.draw(city, t, FPS);
    ui.title(t, '傘の盗難は<br><b>連鎖する</b>', { from: 0, to: T.titleEnd });
    ui.header(t, '傘の盗難は連鎖する', { from: T.titleEnd, to: DUR });
    if (t >= T.titleEnd) {
      const n = count(t);
      ui.counter(t, { pill: '盗まれた傘', num: fmtJP(n), unit: '本', popAt: n > 0 ? E[n - 1] : T.titleEnd });
    }
    ui.stamp(t, [[T.hare, '晴れた', 1.8]]);
    ui.flash(t, T.back);
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
