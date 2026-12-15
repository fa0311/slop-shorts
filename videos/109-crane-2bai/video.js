// 109 もしもクレーンゲームのアームが、失敗するたびに2倍強くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもクレーンゲームのアームが、失敗するたびに2倍強くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, STAGES, ST, CUT, clamp, lerp, sstep, stageAt } = TL;

// ---------- 小道具 ----------
// キーフレーム：[[u, 値], ...] をなめらかにつなぐ。値は数か配列
function K(u, keys) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [u0, a] = keys[i], [u1, b] = keys[i + 1];
    if (u < u1) { const k = sstep(u0, u1, u); return Array.isArray(a) ? a.map((x, j) => lerp(x, b[j], k)) : lerp(a, b, k); }
  }
  return keys[keys.length - 1][1];
}

// アームのつめの形（大きさ1のとき）
const PIV = 0.14, PY = -0.11, L1 = 0.36, L2 = 0.36, BEND = 1.0, A_OPEN = 0.85;
const tipX = a => PIV + L1 * Math.sin(a) + L2 * Math.sin(a - BEND);
const tipY = a => PY - L1 * Math.cos(a) - L2 * Math.cos(a - BEND);
function gripA(r) { let lo = 0.05, hi = A_OPEN; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (tipX(m) < r) lo = m; else hi = m; } return (lo + hi) / 2; }

const metal = () => M(0xd9dee8, { metalness: 0.7, roughness: 0.28 });
function makeClaw() {
  const g = new THREE.Group(), mat = metal();
  const hub = mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 24), mat); g.add(hub);
  const ring = mesh(new THREE.TorusGeometry(0.16, 0.025, 8, 24), M(0xffcf33, { metalness: 0.4, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.06; g.add(ring);
  const cg = new THREE.CylinderGeometry(0.025, 0.025, 1, 8); cg.translate(0, 0.5, 0);
  const cable = mesh(cg, M(0x6b7280, { metalness: 0.5 })); cable.position.y = 0.12; g.add(cable);
  const prongs = [0, 1, 2].map(i => {
    const r = new THREE.Group(); r.rotation.y = i * TAU / 3 + 0.3; g.add(r);
    const piv = new THREE.Group(); piv.position.set(PIV, PY, 0); r.add(piv);
    const s1 = mesh(new THREE.CapsuleGeometry(0.045, L1, 4, 10), mat); s1.position.y = -L1 / 2; piv.add(s1);
    const el = new THREE.Group(); el.position.y = -L1; el.rotation.z = -BEND; piv.add(el);
    const s2 = mesh(new THREE.CapsuleGeometry(0.04, L2, 4, 10), mat); s2.position.y = -L2 / 2; el.add(s2);
    const pad = mesh(new THREE.SphereGeometry(0.06, 12, 8), M(0xff5fa2)); pad.position.y = -L2; el.add(pad);
    return piv;
  });
  // x, y(ハブ), z, a(開き), s(大きさ), top(ワイヤーの上端)
  function set(x, y, z, a, s, top) {
    g.position.set(x, y, z); g.scale.setScalar(s);
    prongs.forEach(p => { p.rotation.z = a; });
    cable.scale.y = Math.max(0.01, (top - y) / s - 0.12);
  }
  return { g, set };
}

function makeChick() {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(0.42, 32, 24), M(0xffd400, { roughness: 0.85 })); body.scale.y = 0.93; g.add(body);
  const beak = mesh(new THREE.ConeGeometry(0.08, 0.16, 12), M(0xff8a00)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.0, 0.44); g.add(beak);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const x of [-0.15, 0.15]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), eyeM); e.position.set(x, 0.12, 0.37); g.add(e); }
  for (const x of [-0.26, 0.26]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.06, 12), new THREE.MeshBasicMaterial({ color: 0xff8fa0 })); c.position.set(x, 0.0, 0.335); c.lookAt(x * 4, 0, 3); g.add(c); }
  for (const s of [-1, 1]) { const w = mesh(new THREE.SphereGeometry(0.2, 16, 12), M(0xffc400, { roughness: 0.85 })); w.scale.set(0.45, 0.8, 1); w.position.set(s * 0.4, -0.02, -0.02); w.rotation.z = s * 0.3; g.add(w); }
  const tuft = mesh(new THREE.ConeGeometry(0.06, 0.18, 10), M(0xffd400)); tuft.position.set(0, 0.45, 0); tuft.rotation.z = 0.3; g.add(tuft);
  for (const x of [-0.14, 0.14]) {
    const f = new THREE.Group(); f.position.set(x, -0.39, 0.06); g.add(f);
    for (const r of [-0.45, 0, 0.45]) { const toe = mesh(new THREE.BoxGeometry(0.07, 0.06, 0.26), M(0xff8a00)); toe.position.set(Math.sin(r) * 0.08, 0, Math.cos(r) * 0.08); toe.rotation.y = r; f.add(toe); }
  }
  return g;
}

const signTex = () => canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#ffe033'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5246f'; g.font = 'bold 84px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ひよこキャッチ', w / 2, h / 2 + 4); });
const backTex = () => canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff9ccc'); gr.addColorStop(1, '#ffd6ea'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 26; i++) { g.fillStyle = ['#ffffff', '#ffe033', '#7fd6ff'][i % 3]; g.beginPath(); const x = r() * w, y = r() * h, s = 10 + r() * 22; for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rr = k % 2 ? s * 0.45 : s; g.lineTo(x + Math.sin(a) * rr, y - Math.cos(a) * rr); } g.fill(); } });
const plateTex = () => { const t = canvasTex(128, 128, (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#bfe9ff' : '#ffffff'; g.fillRect(x * 64, y * 64, 64, 64); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t; };

const HOLE = [-0.95, 0.7], HW = 0.45, FLOOR_Y = 1.8, CY = 2.23;
// クレーンゲームの台。原点は床の中心、正面が +z
function makeMachine(color, { glass = true, cap = true } = {}) {
  const g = new THREE.Group(), cm = M(color, { roughness: 0.45 });
  const base = mesh(new THREE.BoxGeometry(3.4, 1.7, 2.8), cm); base.position.y = 0.85; g.add(base);
  const inner = mesh(new THREE.PlaneGeometry(3.2, 2.6), M(0x2a2233), false); inner.rotation.x = -Math.PI / 2; inner.position.y = 1.705; g.add(inner);
  const chute = mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ color: 0x050505 }), false); chute.rotation.x = -Math.PI / 2; chute.position.set(HOLE[0], 1.71, HOLE[1]); g.add(chute);
  const stripe = mesh(new THREE.BoxGeometry(3.42, 0.18, 2.82), M(0xffffff)); stripe.position.y = 1.45; g.add(stripe);
  const outlet = mesh(new THREE.BoxGeometry(0.95, 0.65, 0.05), new THREE.MeshBasicMaterial({ color: 0x111111 }), false); outlet.position.set(HOLE[0], 0.6, 1.41); g.add(outlet);
  const flap = mesh(new THREE.BoxGeometry(0.95, 0.12, 0.08), M(0xffe033)); flap.position.set(HOLE[0], 0.95, 1.43); g.add(flap);
  // 床の板（穴あき）
  const plate = new THREE.Group(); plate.position.set(0, 1.75, 0); g.add(plate);
  const sh = new THREE.Shape(); sh.moveTo(-1.6, -1.3); sh.lineTo(1.6, -1.3); sh.lineTo(1.6, 1.3); sh.lineTo(-1.6, 1.3); sh.lineTo(-1.6, -1.3);
  const hp = new THREE.Path(); hp.moveTo(HOLE[0] - HW, -HOLE[1] - HW); hp.lineTo(HOLE[0] - HW, -HOLE[1] + HW); hp.lineTo(HOLE[0] + HW, -HOLE[1] + HW); hp.lineTo(HOLE[0] + HW, -HOLE[1] - HW); sh.holes.push(hp);
  const pg = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false }); pg.rotateX(-Math.PI / 2); pg.translate(0, -0.05, 0);
  plate.add(mesh(pg, M(0xffffff, { map: plateTex(), roughness: 0.6 })));
  const rimM = M(0xffcf33, { roughness: 0.4 });
  for (const [x, z, w, d] of [[0, -HW, 0.9 + 0.14, 0.07], [0, HW, 0.9 + 0.14, 0.07], [-HW, 0, 0.07, 0.9], [HW, 0, 0.07, 0.9]]) { const r = mesh(new THREE.BoxGeometry(w, 0.12, d), rimM); r.position.set(HOLE[0] + x, 0.11, HOLE[1] + z); plate.add(r); }
  // ガラス・柱・背面
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcdefff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false });
  const panes = [];
  if (glass) for (const [x, z, w, ry] of [[0, 1.38, 3.3, 0], [-1.68, 0, 2.7, Math.PI / 2], [1.68, 0, 2.7, Math.PI / 2]]) { const p = mesh(new THREE.BoxGeometry(w, 2.8, 0.03), glassM, false); p.position.set(x, 3.2, z); p.rotation.y = ry; g.add(p); panes.push(p); }
  const back = mesh(new THREE.PlaneGeometry(3.3, 2.8), M(0xffffff, { map: backTex(), roughness: 0.8 }), false); back.position.set(0, 3.2, -1.38); g.add(back);
  const postM = M(new THREE.Color(color).multiplyScalar(0.7), { roughness: 0.4 });
  const posts = new THREE.Group(); g.add(posts);
  if (glass) for (const x of [-1.66, 1.66]) for (const z of [-1.36, 1.36]) { const p = mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), postM); p.position.set(x, 3.2, z); posts.add(p); }
  // 上ふた
  const capG = new THREE.Group(); capG.position.y = 4.95; g.add(capG);
  if (cap) {
    capG.add(mesh(new THREE.BoxGeometry(3.5, 0.7, 2.9), cm));
    const sign = mesh(new THREE.PlaneGeometry(3.0, 0.6), new THREE.MeshBasicMaterial({ map: signTex() }), false); sign.position.set(0, 0, 1.46); capG.add(sign);
    const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff3b0).multiplyScalar(2.2) });
    for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), bm); b.position.set(-1.65 + i * 0.3, 0.38, 1.46); capG.add(b); }
  }
  // 警報ランプ
  const lampM = new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.95 });
  const lamp = mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 20), lampM); lamp.position.set(cap ? 1.4 : 1.2, cap ? 5.45 : 4.75, cap ? 1.1 : -1.3); g.add(lamp);
  return { g, plate, panes, posts, cap: capG, lampM, lamp };
}

function makeBox(color, seed) {
  const t = canvasTex(128, 128, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(0, 50, w, 28); g.fillStyle = '#ffe033'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, rr = k % 2 ? 14 : 32; g.lineTo(64 + Math.sin(a) * rr, 64 - Math.cos(a) * rr); } g.fill(); });
  return mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), M(0xffffff, { map: t, roughness: 0.6 }));
}

// ゲームセンターの建物。中心 (2.3, 0, -1)、幅22、奥行16、高さ14
const BX = 2.3, BZ = 0, BWX = 22, BWZ = 16, BH = 14;
function makeArcade() {
  const g = new THREE.Group(), front = new THREE.Group();
  const wallM = M(0xf2d16b, { roughness: 0.8 });
  const carpet = canvasTex(256, 256, (g2, w, h) => { g2.fillStyle = '#2b1f5c'; g2.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 60; i++) { g2.fillStyle = ['#ff5fa2', '#39c0ff', '#ffe033'][i % 3]; g2.beginPath(); g2.arc(r() * w, r() * h, 3 + r() * 6, 0, TAU); g2.fill(); } }, [8, 6]);
  const floor = mesh(new THREE.PlaneGeometry(BWX, BWZ), M(0xffffff, { map: carpet, roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(BX, 0.01, BZ); g.add(floor);
  const W2 = (w, h, d, x, y, z, m = wallM, par = g) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, false); b.position.set(x, y, z); par.add(b); return b; };
  W2(BWX, BH, 0.4, BX, BH / 2, BZ - BWZ / 2);
  W2(0.4, BH, BWZ, BX - BWX / 2, BH / 2, BZ);
  W2(0.4, BH, BWZ, BX + BWX / 2, BH / 2, BZ);
  // 内側の背面（ネオン）
  const neon = canvasTex(1024, 512, (g2, w, h) => { g2.fillStyle = '#1d1440'; g2.fillRect(0, 0, w, h); g2.lineWidth = 10; ['#ff5fa2', '#39c0ff', '#ffe033'].forEach((c, i) => { g2.strokeStyle = c; g2.beginPath(); g2.moveTo(0, 120 + i * 50); g2.lineTo(w, 120 + i * 50); g2.stroke(); }); g2.fillStyle = '#ff5fa2'; g2.font = 'bold 110px "Noto Sans CJK JP"'; g2.textAlign = 'center'; g2.fillText('GAME', w / 2, 400); });
  const nb = mesh(new THREE.PlaneGeometry(BWX - 0.6, BH - 0.2), new THREE.MeshBasicMaterial({ map: neon }), false); nb.position.set(BX, BH / 2, BZ - BWZ / 2 + 0.25); g.add(nb);
  // 正面の壁（窓あき）と看板
  const fz = BZ + BWZ / 2, wx0 = 0.5, wx1 = 4.5, wy0 = 7, wy1 = 10;
  W2(wx0 - (BX - BWX / 2), BH, 0.4, (BX - BWX / 2 + wx0) / 2, BH / 2, fz, wallM, front);
  W2(BX + BWX / 2 - wx1, BH, 0.4, (wx1 + BX + BWX / 2) / 2, BH / 2, fz, wallM, front);
  W2(wx1 - wx0, wy0, 0.4, (wx0 + wx1) / 2, wy0 / 2, fz, wallM, front);
  W2(wx1 - wx0, BH - wy1, 0.4, (wx0 + wx1) / 2, (wy1 + BH) / 2, fz, wallM, front);
  const st = canvasTex(1024, 256, (g2, w, h) => { g2.fillStyle = '#e5246f'; g2.fillRect(0, 0, w, h); g2.fillStyle = '#fff'; g2.font = 'bold 150px "Noto Sans CJK JP"'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('ゲームセンター', w / 2, h / 2 + 6); });
  const sign = mesh(new THREE.PlaneGeometry(16, 4), new THREE.MeshBasicMaterial({ map: st }), false); sign.position.set(BX, 11.7, fz + 0.25); front.add(sign);
  const door = mesh(new THREE.PlaneGeometry(5, 4.5), M(0x7fb8d8, { roughness: 0.2, metalness: 0.3 }), false); door.position.set(BX - 4, 2.25, fz + 0.22); front.add(door);
  const winM = M(0x9fd0ee, { roughness: 0.2, metalness: 0.2 });
  for (const x of [-6, 8.5, 11]) { const w = mesh(new THREE.PlaneGeometry(1.8, 3), winM, false); w.position.set(x, 8.5, fz + 0.22); front.add(w); }
  const frameM = M(0xffffff);
  W2(wx1 - wx0 + 0.3, 0.3, 0.6, (wx0 + wx1) / 2, wy0, fz, frameM, front);
  g.add(front);
  const roof = new THREE.Group(); roof.position.set(BX, BH + 0.3, BZ); g.add(roof);
  roof.add(mesh(new THREE.BoxGeometry(BWX + 0.8, 0.6, BWZ + 0.8), M(0x5a6270, { roughness: 0.8 }), false));
  for (const [x, z] of [[-6, -3], [5, 2], [0, 4]]) { const v = mesh(new THREE.BoxGeometry(2, 1.2, 2), M(0x9aa3b0), false); v.position.set(x, 0.9, z); roof.add(v); }
  return { g, front, roof };
}

// ---------- アームの動き（段ごと） ----------
const S = STAGES.map(s => s.s); S[4] = 7; S[5] = 34; S[6] = 45;
const sAt = (k, u) => lerp(S[k - 1] ?? S[k], S[k], sstep(0, 0.25, u)) * (1 + 0.12 * bump(u, 0.3, 0.1));
const A1 = gripA(0.40 / S[1]), HG1 = CY - 0.08 - tipY(A1) * S[1];
const L1P = [-0.2, CY, 0.25];
const BOXA0 = [0.95, 2.1, 0.35], BOXB0 = [0.9, 2.1, -0.55];
const C2 = [0.38, -0.05], A2 = gripA(0.62 / S[2]), HG2 = 2.1 - tipY(A2) * S[2];
const L2P = [0.35, CY, -0.15];
const A3 = gripA(1.45 / S[3]), HG3 = 1.75 - tipY(A3) * S[3];
const JAM = { p: [0.25, 2.45, 0.1], r: 0.6 };
const CH3 = [1.15, 2.13, -0.35];
const M2X = 4.6, A4 = gripA(1.8 / S[4]), HG4 = 4.9 - tipY(A4) * S[4];
const A5 = gripA(10.5 / S[5]), HG5 = BH + 0.3 - tipY(A5) * S[5];

function clawState(t) {
  const k = Math.min(stageAt(t), 5), u = t - ST[k];
  if (k === 0) {
    const pat = u > 0.9 && u < 1.3 ? Math.sin(Math.PI * (u - 0.9) / 0.2) ** 2 : 0;
    return { x: 0.3, y: K(u, [[0.2, 4.2], [0.9, 3.13], [1.3, 3.13], [1.9, 4.2]]) - 0.07 * pat, z: -0.1, a: K(u, [[1.3, A_OPEN], [1.7, 0.35]]), s: 1, top: 4.75, pat };
  }
  if (k === 1) {
    const [x, z] = K(u, [[0, [0.3, -0.1]], [1.6, [0.3, -0.1]], [2.1, HOLE]]);
    return { x, z, y: K(u, [[0.2, 4.2], [0.8, HG1], [1.1, HG1], [1.6, HG1 + 1.1]]), a: K(u, [[0.0, 0.35], [0.3, A_OPEN], [0.8, A_OPEN], [1.1, A1], [2.15, A1], [2.3, A_OPEN]]), s: sAt(1, u), top: 4.75 };
  }
  if (k === 2) {
    const [x, z] = K(u, [[0, HOLE], [0.4, C2], [1.4, C2], [1.85, HOLE]]);
    return { x, z, y: K(u, [[0.15, 4.6], [0.6, HG2], [0.95, HG2], [1.4, HG2 + 0.5]]), a: K(u, [[0.6, A_OPEN], [0.85, A2], [1.9, A2], [2.05, A_OPEN]]), s: sAt(2, u), top: 4.75 };
  }
  if (k === 3) {
    const [x, z] = K(u, [[0, HOLE], [0.35, [0, 0]], [1.2, [0, 0]], [1.6, [-0.4, 0.1]]]);
    return { x, z, y: K(u, [[0.1, 5.3], [0.6, HG3], [0.8, HG3], [1.2, HG3 + 0.7]]), a: K(u, [[0.6, A_OPEN], [0.8, A3], [1.6, A3], [1.75, A_OPEN]]), s: sAt(3, u), top: 4.75 };
  }
  if (k === 4) {
    const p = K(u, [[0.2, [-0.4, HG3 + 0.7, 0.1]], [0.8, [2.5, 12.5, 0]], [1.1, [M2X, HG4, 0]], [1.3, [M2X, HG4, 0]], [2.0, [M2X, HG4 + 3, 0]]]);
    return { x: p[0], y: p[1], z: p[2], a: K(u, [[0.1, A_OPEN], [1.1, A_OPEN], [1.3, A4]]), s: sAt(4, u), top: BH };
  }
  const p = K(u, [[0, [BX, 75, 0]], [0.5, [BX, HG5, 0]], [0.7, [BX, HG5, 0]], [2.0, [BX - 1, HG5 + 10, 1]]]);
  return { x: p[0], y: p[1], z: p[2], a: K(u, [[0.5, A_OPEN], [0.7, A5]]), s: sAt(5, u), top: 400 };
}
const clawP = t => { const c = clawState(t); return [c.x, c.y, c.z]; };
const sub = (a, b) => a.map((x, i) => x - b[i]), add = (a, b) => a.map((x, i) => x + b[i]);

// 落下：p0 から p1 へ dur 秒で落ち、少し跳ねる
function fall(p0, p1, tau, dur) {
  const k = clamp(tau / dur), b = tau > dur && tau < dur + 0.28 ? 0.13 * Math.sin(Math.PI * (tau - dur) / 0.28) : 0;
  return [lerp(p0[0], p1[0], k), p0[1] + (p1[1] - p0[1]) * k * k + b, lerp(p0[2], p1[2], k)];
}

function chickState(t) {
  const k = stageAt(t);
  if (k === 0) return { p: [0.3, CY, -0.1], rz: 0 };
  if (k === 1) {
    const u = t - ST[1], off = [0, CY - HG1, 0];
    if (u < 1.1) return { p: [0.3, CY, -0.1], rz: 0 };
    if (u < 1.75) return { p: add(clawP(t), off), rz: 0 };
    return { p: fall(add(clawP(ST[1] + 1.75), off), L1P, u - 1.75, 0.35), rz: 0.6 * sstep(0, 0.5, u - 1.75) - 0.6 * sstep(0.4, 0.6, u - 1.75) };
  }
  if (k === 2) {
    const u = t - ST[2], g0 = [C2[0], HG2, C2[1]], off = sub(L1P, g0);
    if (u < 0.95) return { p: L1P, rz: 0 };
    if (u < 1.2) return { p: add(clawP(t), off), rz: 0 };
    return { p: fall(add(clawP(ST[2] + 1.2), off), L2P, u - 1.2, 0.35), rz: -0.5 * Math.sin(Math.PI * clamp((u - 1.2) / 0.7)) };
  }
  if (k === 3) {
    const u = t - ST[3];
    if (u < 0.8) return { p: L2P, rz: 0 };
    const lift = clawP(t)[1] - HG3;
    if (u < 1.0) return { p: [L2P[0], L2P[1] + lift, L2P[2]], rz: 0 };
    const p0 = [L2P[0], CY + clawP(ST[3] + 1.0)[1] - HG3, L2P[2]];
    return { p: fall(p0, CH3, u - 1.0, 0.45), rz: -1.2 * sstep(0, 0.45, u - 1.0) };
  }
  return { p: CH3, rz: -1.2 };
}

function boxState(t, i) {
  const b0 = i ? BOXB0 : BOXA0, k = stageAt(t);
  if (k < 2) return { p: b0, s: 1 };
  if (k > 2) return { p: b0, s: 0 };
  const u = t - ST[2], off = sub(b0, [C2[0], HG2, C2[1]]);
  if (u < 0.95) return { p: b0, s: 1 };
  if (u < 1.9) return { p: add(clawP(t), off), s: 1 };
  const p0 = add(clawP(ST[2] + 1.9), off), tau = u - 1.9, kk = clamp(tau / 0.35);
  const p = [lerp(p0[0], HOLE[0], kk), p0[1] - 7 * tau * tau, lerp(p0[2], HOLE[1], kk)];
  return { p, s: p[1] < 1.5 ? 0 : 1 };
}

function plateState(t) {
  const k = stageAt(t);
  if (k < 3) return { p: [0, 1.75, 0], r: 0 };
  const u = t - ST[3];
  if (k > 3 || u > 1.9) return { p: JAM.p, r: JAM.r };
  if (u < 0.8) return { p: [0, 1.75, 0], r: 0 };
  const c = clawState(t);
  if (u < 1.6) return { p: [c.x, 1.75 + c.y - HG3, c.z], r: K(u, [[0.85, 0], [1.2, -0.3], [1.6, -0.1]]) };
  const c0 = clawState(ST[3] + 1.6), p0 = [c0.x, 1.75 + c0.y - HG3, c0.z], kk = sstep(1.6, 1.9, u);
  return { p: p0.map((v, i) => lerp(v, JAM.p[i], kk)), r: lerp(-0.1, JAM.r, kk) };
}

// ============ 場面1: 店（台 → となりの台 → 屋根） ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 2000);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [8, 30, 16], range: 16, env: 0.35 });
  const inLight = new THREE.PointLight(0xfff0e0, 5, 10); inLight.position.set(0.3, 3.6, 3.5); scene.add(inLight);
  const shopL = new THREE.PointLight(0xc9b8ff, 40, 40); shopL.position.set(2, 12, 4); scene.add(shopL);
  const ground = mesh(new THREE.PlaneGeometry(800, 800), M(0x7d8590, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
  const r0 = rng(5);
  for (let i = 0; i < 40; i++) { const a = Math.PI * (1.05 + 0.9 * r0()), d = 70 + r0() * 120, h = 6 + r0() * 26; const b = mesh(new THREE.BoxGeometry(10 + r0() * 8, h, 10 + r0() * 8), M([0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2][i % 4]), false); b.position.set(BX + Math.cos(a) * d, h / 2, Math.sin(a) * d - 10); scene.add(b); }

  const arc = makeArcade(); scene.add(arc.g);
  const m1 = makeMachine(0xff5fa2); scene.add(m1.g);
  const m2 = makeMachine(0x39c0ff); scene.add(m2.g);
  for (const [x, z, c] of [[-4.8, -1, 0xff9b3d], [-6.5, -5.5, 0x22b573], [9.0, -1, 0x9b6bff], [10.5, -5.5, 0xffd23f], [2.0, -5.8, 0x22b573]]) { const m = makeMachine(c); m.g.position.set(x, 0, z); scene.add(m.g); }
  const claw = makeClaw(); scene.add(claw.g);
  const chick = makeChick(); scene.add(chick);
  const boxes = [makeBox('#e5484d'), makeBox('#3b82f6')]; boxes.forEach(b => scene.add(b));
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(2.65, 0, 1.3); hero.g.rotation.y = -Math.PI / 2 + 0.45; scene.add(hero.g);

  // ガラスの破片
  const NS = 80, sr = rng(17), shardG = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.26, 0.02), new THREE.MeshStandardMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2 }), NS);
  shardG.frustumCulled = false; scene.add(shardG);
  const shards = Array.from({ length: NS }, () => { const side = sr() < 0.5 ? 0 : sr() < 0.5 ? 1 : -1; const p0 = side === 0 ? [(sr() - 0.5) * 3.2, 1.9 + sr() * 2.7, 1.4] : [side * 1.7, 1.9 + sr() * 2.7, (sr() - 0.5) * 2.6]; const v = side === 0 ? [(sr() - 0.5) * 6, 2 + sr() * 5, 3 + sr() * 6] : [side * (3 + sr() * 6), 2 + sr() * 5, (sr() - 0.2) * 5]; return { p0, v, sp: [sr() * 12, sr() * 12, sr() * 12] }; });
  const D = new THREE.Object3D();
  const camP = V3(), camL = V3();

  function update(t) {
    const k = stageAt(t);
    // アーム
    const c = clawState(t); claw.set(c.x, c.y, c.z, c.a, c.s, c.top);
    // ひよこ
    const ch = chickState(t); chick.position.set(...ch.p); chick.rotation.set(0, 0.25, ch.rz);
    const sq = k === 0 ? 1 - 0.12 * clawState(t).pat : 1; chick.scale.set(1 + 0.5 * (1 - sq), sq, 1 + 0.5 * (1 - sq));
    boxes.forEach((b, i) => { const s = boxState(t, i); b.position.set(...s.p); b.scale.setScalar(Math.max(1e-3, s.s)); b.rotation.y = i ? 0.3 : -0.2; });
    const pl = plateState(t); m1.plate.position.set(...pl.p); m1.plate.rotation.set(0, 0, pl.r);
    // ガラスが割れる・ふたが飛ぶ
    const br = t - (ST[4] + 0.15);
    m1.panes.forEach(p => { p.visible = br < 0; }); m1.posts.visible = br < 0;
    if (br < 0) { m1.cap.position.set(0, 4.95, 0); m1.cap.rotation.set(0, 0, 0); }
    else { m1.cap.position.set(0.5 * br, 4.95 + 9 * br - 6 * br * br, -5 * br); m1.cap.rotation.set(-3 * br, 0, 1.5 * br); }
    shards.forEach((s, i) => {
      if (br < 0) { D.position.set(0, -50, 0); D.scale.setScalar(0); }
      else { const tl = (s.v[1] + Math.sqrt(s.v[1] ** 2 + 2 * 9.8 * s.p0[1])) / 9.8, tt = Math.min(br, tl); D.position.set(s.p0[0] + s.v[0] * tt, Math.max(0.03, s.p0[1] + s.v[1] * tt - 4.9 * tt * tt), s.p0[2] + s.v[2] * tt); D.rotation.set(s.sp[0] * tt, s.sp[1] * tt, s.sp[2] * tt); D.scale.setScalar(1); }
      D.updateMatrix(); shardG.setMatrixAt(i, D.matrix);
    });
    shardG.instanceMatrix.needsUpdate = true;
    // となりの台
    if (k < 4 || t < ST[4] + 1.3) { m2.g.position.set(M2X, 0, 0); m2.g.rotation.set(0, 0, 0); }
    else if (k === 4) { const cy = clawState(t).y; m2.g.position.set(M2X, cy - HG4, 0); m2.g.rotation.set(0, 0, 0.06 * Math.sin((t - ST[4]) * 7)); }
    else { m2.g.position.set(7.2, 1.7, 1.5); m2.g.rotation.set(0, 0.3, -Math.PI / 2); }
    // 建物：正面の壁と屋根は、外から見る場面だけ
    arc.front.visible = k >= 5;
    if (k < 5) { arc.roof.position.set(BX, BH + 0.3, BZ); arc.roof.rotation.set(0, 0, 0); }
    else { const cc = clawState(t); const lift = t - ST[5] < 0.7 ? 0 : cc.y - HG5; arc.roof.position.set(cc.x, BH + 0.3 + lift, cc.z); arc.roof.rotation.set(0.45 * sstep(0.7, 2.0, t - ST[5]), 0, -0.12 * sstep(0.7, 2.0, t - ST[5])); }
    // 主人公
    const shock = sstep(ST[4] + 0.1, ST[4] + 0.4, t);
    hero.inner.rotation.x = -0.25 * shock + 0.05 * bump(t, ST[1] + 1.9, 0.2);
    hero.head.rotation.x = 0.35 * bump(t, ST[1] + 2.0, 0.25) + 0.35 * bump(t, ST[2] + 1.45, 0.25) - 0.4 * shock;
    hero.armR.rotation.x = -0.25 - 2.4 * shock; hero.armL.rotation.x = -0.25 - 2.4 * shock;
    hero.armR.rotation.z = 0.2 + 0.3 * shock; hero.armL.rotation.z = -0.2 - 0.3 * shock;
    const ey = 1 + 0.12 * k + 0.4 * shock; hero.eyes.forEach(e => e.scale.setScalar(ey)); hero.mouth.scale.set(1 + 0.3 * shock, 0.5 + 1.8 * shock, 0.4);
    // カメラ
    if (k < 5) {
      const pos = K(t, [[0, [0.55, 3.7, 8.6]], [2.8, [0.5, 3.6, 8.2]], [7.5, [0.4, 3.6, 8.2]], [8.0, [0.5, 3.4, 9.6]], [9.75, [0.6, 3.5, 9.8]], [10.4, [2.6, 6.8, 21]], [11.8, [2.7, 7.2, 22.5]]]);
      const look = K(t, [[7.5, [0.35, 2.75, 0]], [8.0, [0.25, 2.6, 0]], [9.75, [0.3, 2.6, 0]], [10.4, [2.5, 6.3, 0]]]);
      camP.set(...pos); camL.set(...look);
    } else {
      const u = t - ST[5]; camP.set(...K(u, [[0, [15, 21, 44]], [2.0, [17, 25, 52]]])); camL.set(BX, 11 + 8 * sstep(0.6, 2, u), -1);
    }
    const sh = 0.06 * bump(t, ST[4] + 0.2, 0.2) + 0.4 * bump(t, ST[5] + 0.7, 0.15);
    cam.position.set(camP.x + sh * Math.sin(t * 61), camP.y + sh * Math.sin(t * 47), camP.z); cam.lookAt(camL);
  }
  const samples = t => { const k = stageAt(t); return k >= 4 ? 12 : 8; };
  return { scene, cam, update, samples, bloom: () => 0.22 };
}

// ============ 場面2: 上空（建物ごと） ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff); scene.fog = new THREE.Fog(0x8fd0ff, 250, 700);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 3000);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [60, 160, 90], range: 80, env: 0.3, size: 4096 });
  const SP = 30, NG = 6;
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5b606b'; g.fillRect(0, 0, w, h); g.fillStyle = '#9aa0a8'; g.fillRect(40, 40, 176, 176); g.strokeStyle = '#f2f2f2'; g.lineWidth = 3; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(0, 3); g.lineTo(w, 3); g.moveTo(3, 0); g.lineTo(3, h); g.stroke(); }, [2 * NG + 1, 2 * NG + 1]);
  const city = mesh(new THREE.PlaneGeometry((2 * NG + 1) * SP, (2 * NG + 1) * SP), M(0xffffff, { map: groundT, roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.set(BX - SP / 2 + SP / 2, 0.01, 0); scene.add(city);
  const grass = mesh(new THREE.PlaneGeometry(4000, 4000), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 20); });
  const r = rng(12), pal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) {
    if (ix === 0 && iz === 0) continue;
    const h = 6 + r() ** 2 * 30, b = mesh(new THREE.BoxGeometry(18, h, 18), M(pal[Math.floor(r() * pal.length)], { map: winT, roughness: 0.8 }));
    b.position.set(BX + ix * SP, h / 2, iz * SP); scene.add(b);
  }
  // 建物（屋根なし）と中身
  const bg = new THREE.Group(); scene.add(bg);
  const arc = makeArcade(); arc.roof.visible = false; bg.add(arc.g);
  const m1 = makeMachine(0xff5fa2, { glass: false, cap: false }); bg.add(m1.g);
  const m2 = makeMachine(0x39c0ff); m2.g.position.set(7.2, 1.7, 1.5); m2.g.rotation.set(0, 0.3, -Math.PI / 2); bg.add(m2.g);
  for (const [x, z, c] of [[-4.8, -1, 0xff9b3d], [-6.5, -5.5, 0x22b573], [9.0, -4, 0x9b6bff], [2.0, -5.8, 0x22b573]]) { const m = makeMachine(c); m.g.position.set(x, 0, z); bg.add(m.g); }
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(2.65, 0, 2.5); bg.add(hero.g);
  hero.armR.rotation.x = hero.armL.rotation.x = -2.6;
  // 外の地面に残る穴（建物の跡）
  const pit = mesh(new THREE.PlaneGeometry(BWX, BWZ), M(0x3b3326, { roughness: 1 }), false); pit.rotation.x = -Math.PI / 2; pit.position.set(BX, 0.02, BZ); scene.add(pit);
  const claw = makeClaw(); scene.add(claw.g);
  const chick = makeChick(); chick.scale.setScalar(3.5); scene.add(chick);
  const A6 = gripA(11.6 / 45), HG6 = 8 - tipY(A6) * 45;
  const LIFT = 40, fz = BZ + BWZ / 2;
  const by = t => { const u = t - ST[6]; return u < 0.7 ? 0 : LIFT * sstep(0.7, 2.2, u); };
  function update(t) {
    const u = t - ST[6];
    const hy = K(u, [[0, HG6 + 60], [0.5, HG6], [0.7, HG6]]) + by(t);
    claw.set(BX, hy, 0, K(u, [[0.5, A_OPEN], [0.7, A6]]), 45 * (1 + 0.04 * bump(u, 0.1, 0.1)), 3000);
    const lift = by(t), sway = sstep(0.7, 2.2, u);
    bg.position.set(0, lift, 0); bg.rotation.set(0.04 * sway * Math.sin(u * 3), 0, 0.05 * sway * Math.sin(u * 2.3));
    const tf = t - TL.CHICK_FALL_SKY;
    if (tf < 0) { chick.position.set(2.5, 7.5 + 1.3 + lift, fz - 1.5); chick.rotation.set(0, 0, 0); }
    else {
      const y0 = 8.8 + by(TL.CHICK_FALL_SKY), y = Math.max(3.5 * 0.45, y0 + 3 * tf - 14 * tf * tf);
      chick.position.set(2.5 + 2 * tf, y, fz - 1.5 + Math.min(5, 9 * tf)); chick.rotation.set(tf * 4, 0, tf * 3);
    }
    const ty = 7 + 0.55 * lift - 6 * sstep(1.0, 2.2, u);
    cam.position.set(BX + 26, ty + 30, 62 - 6 * sstep(0, 2.2, u)); cam.lookAt(BX, ty, 3);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面3: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd0ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 20, 12], range: 10, env: 0.35 });
  const carpet = canvasTex(256, 256, (g2, w, h) => { g2.fillStyle = '#2b1f5c'; g2.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 60; i++) { g2.fillStyle = ['#ff5fa2', '#39c0ff', '#ffe033'][i % 3]; g2.beginPath(); g2.arc(r() * w, r() * h, 3 + r() * 6, 0, TAU); g2.fill(); } }, [16, 16]);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: carpet, roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const m = makeMachine(0xff5fa2, { glass: false, cap: false }); scene.add(m.g);
  const alarmL = new THREE.PointLight(0xff2020, 0, 12); alarmL.position.set(1.0, 4.4, 0.5); scene.add(alarmL);
  const chick = makeChick(); scene.add(chick);
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(2.35, 0, 1.25); hero.g.rotation.y = -Math.PI / 2 + 0.55; scene.add(hero.g);
  // 巨大なつめ先2本（上へ行くほど太い）
  const mat = metal();
  const tips = [-1, 1].map(sd => {
    const g = new THREE.Group(); scene.add(g);
    const low = new THREE.Group(); low.rotation.z = -sd * 0.25; g.add(low);
    const lm = mesh(new THREE.CylinderGeometry(0.3, 0.42, 1.8, 24), mat); lm.position.y = 0.9; low.add(lm);
    const end = mesh(new THREE.SphereGeometry(0.3, 20, 14), M(0xff5fa2)); g.add(end);
    const up = mesh(new THREE.CylinderGeometry(1.3, 0.5, 30, 28), mat); up.position.set(sd * 0.5 * 30 * Math.sin(0.75), 1.8 + 0.5 * 30 * Math.cos(0.75), 0); up.rotation.z = -sd * 0.75; low.add(up);
    const knuckle = mesh(new THREE.SphereGeometry(0.6, 24, 16), mat); knuckle.position.y = 1.8; low.add(knuckle);
    return { g, sd };
  });
  const REST = [0.3, CY, -0.1], OVER = [HOLE[0], 3.05, HOLE[1]], STUCK = [-0.88, 1.8, HOLE[1]];
  function chickP(t) {
    const u = t - CUT.end;
    if (u < 1.3) return { p: REST, rz: 0 };
    if (t < CUT.open) return { p: K(u, [[1.3, REST], [1.7, [REST[0], 3.05, REST[2]]], [2.2, OVER]]), rz: 0 };
    const tau = t - CUT.open, d = CUT.stuck - CUT.open, k = clamp(tau / d);
    const p = [lerp(OVER[0], STUCK[0], k), OVER[1] + (STUCK[1] - OVER[1]) * k * k, OVER[2]];
    const wob = tau > d ? 0.12 * Math.exp(-(tau - d) * 5) * Math.sin((tau - d) * 22) : 0;
    const poke = 0.05 * Math.exp(-Math.max(0, t - CUT.poke - 0.15) * 6) * Math.sin(Math.max(0, t - CUT.poke - 0.15) * 30) * (t > CUT.poke + 0.15 ? 1 : 0);
    return { p, rz: 1.95 * k + wob + poke };
  }
  function update(t) {
    const u = t - CUT.end, ch = chickP(t);
    chick.position.set(...ch.p); chick.rotation.set(0, 0.2, ch.rz);
    // つめ先：下りる → そっと閉じる → 運ぶ → 止まる → 開く
    const gap = K(u, [[0, 1.6], [0.8, 1.6], [1.3, 0.78]]) + (t > CUT.open ? 0.9 * sstep(CUT.open, CUT.open + 0.3, t) : 0);
    const cy = K(u, [[0, CY + 6], [0.8, CY - 0.05], [1.3, CY - 0.05], [1.7, 3.0], [2.2, 3.0]]) + (t > CUT.open ? 1.2 * sstep(CUT.open + 0.2, CUT.open + 1.6, t) : 0);
    const [cx, cz] = K(u, [[1.7, [REST[0], REST[2]]], [2.2, [OVER[0], OVER[2]]]]);
    tips.forEach(tp => { tp.g.position.set(cx + tp.sd * gap / 2 * 1.0, cy, cz); });
    // 主人公がつつく
    const pk = sstep(CUT.poke - 0.15, CUT.poke + 0.1, t) - sstep(CUT.poke + 0.2, CUT.poke + 0.45, t);
    hero.armR.rotation.x = -0.25 - 1.25 * pk; hero.armR.rotation.z = 0.2 - 0.25 * pk;
    hero.armL.rotation.x = -0.2; hero.armL.rotation.z = -0.2;
    hero.inner.rotation.x = 0.08 * pk;
    const al = t > CUT.alarm ? 1 : 0, sur = sstep(CUT.alarm, CUT.alarm + 0.2, t);
    hero.head.rotation.x = 0.3 * sstep(CUT.open, CUT.stuck, t) * (1 - sur) - 0.15 * sur;
    hero.eyes.forEach(e => e.scale.set(1 + 0.6 * sur, (1 + 0.6 * sur) * (1 - 0.6 * sstep(CUT.stuck, CUT.stuck + 0.3, t) * (1 - sur)), 1));
    hero.mouth.scale.set(1 + 0.4 * sur, 0.5 + 2 * sur, 0.4);
    const shake = 0.025 * Math.exp(-Math.max(0, t - CUT.poke - 0.15) * 6) * Math.sin(Math.max(0, t - CUT.poke - 0.15) * 40) * (t > CUT.poke + 0.15 ? 1 : 0);
    m.g.position.x = shake;
    const blink = al * (0.5 + 0.5 * Math.sin((t - CUT.alarm) * TAU * 2.5)) ** 2;
    m.lampM.emissiveIntensity = 0.3 * al + 4 * blink; alarmL.intensity = 8 * blink;
    // カメラ：静けさの間はゆっくり寄る
    const z = sstep(CUT.quiet, TL.DUR, t);
    cam.position.set(lerp(0.4, 0.0, z), lerp(3.9, 3.9, z), lerp(8.2, 6.6, z)); cam.lookAt(lerp(0.5, 0.05, z), lerp(2.75, 2.0, z), lerp(0.4, 0.6, z));
  }
  return { scene, cam, update, samples: () => 8, bloom: t => 0.22 };
}

const HEADER = 'アームが失敗するたび2倍強くなったら';

export default function ({ ui }) {
  const stage = createStage();
  const shop = buildShop(stage), sky = buildSky(stage), end = buildEnd(stage);
  const pick = t => (t < CUT.sky ? shop : t < CUT.end ? sky : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'クレーンゲームの<br>アームが失敗するたび<br><b>2倍強く</b>なったら', { to: 1.7 });
    ui.header(t, HEADER, { from: 1.6 });
    if (t >= 1.6) {
      const k = stageAt(t), s = STAGES[k];
      ui.counter(t, { pill: `失敗 ${s.n}回`, label: '力', num: s.pow, unit: '倍', color: s.n >= 11 ? '#ff5a3c' : '#ffe033', popAt: k ? s.t : 1.6 });
    }
    ui.stamp(t, TL.STAMPS);
    ui.big(t, [[CUT.alarm, 99, '台をゆらさないで\nください', 'plain']]);
    if (t >= CUT.alarm) { const b = ui.el.big.style; b.color = '#ff2a2a'; b.fontSize = '108px'; b.whiteSpace = 'pre'; b.top = '1330px'; }
    ui.flash(t, CUT.roof, { pre: 0.08, post: 0.4 }); ui.flash(t, CUT.sky, { pre: 0.08, post: 0.4 }); ui.flash(t, CUT.end, { pre: 0.08, post: 0.4 });
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
