// 086 お返しのお返しが止まらない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { FPS, DUR, GIVES, T, YEN_AGG, YEN_ISL } from './timeline.js';

export const meta = { title: 'お返しのお返しが止まらない', duration: DUR, fps: FPS };

const HIP = 1.1, PX = [-1.15, 1.15], FACE_IN = Math.PI / 2 - 0.55;
const ROT0 = [FACE_IN, -FACE_IN];
const LANE = 1.5; // 大きい物が通る道（人の手前）
// 窓口：a〜b の間 1、前後 e 秒でなめらかに出入り
const win = (t, a, b, e = 0.15) => sstep(a - e, a, t) * (1 - sstep(b, b + e, t));
// 出現のポッ（0→1、少し行きすぎて戻る）
const popIn = (t, t0, d = 0.25) => { const k = clamp((t - t0) / d); if (k <= 0) return 0.0001; return k < 1 ? Math.sin(k * Math.PI / 2) * (1 + 0.25 * Math.sin(k * Math.PI)) : 1; };

// ---------- のし ----------
const noshiTex = canvasTex(300, 420, (g, w, h) => {
  g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9c4b8'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  // 右上の「のし」飾り
  g.save(); g.translate(w * 0.78, h * 0.14); g.rotate(0.35);
  g.fillStyle = '#d81e2c'; g.beginPath(); g.moveTo(0, -46); g.lineTo(18, -26); g.lineTo(18, 30); g.lineTo(0, 50); g.lineTo(-18, 30); g.lineTo(-18, -26); g.fill();
  g.fillStyle = '#f2c94c'; g.fillRect(-6, -30, 12, 62); g.restore();
  // 紅白の水引（左が赤、右が銀）と真ん中の結び
  const y0 = h * 0.56;
  for (let i = 0; i < 5; i++) {
    const y = y0 - 28 + i * 14;
    g.lineWidth = 9; g.strokeStyle = '#d81e2c'; g.beginPath(); g.moveTo(0, y); g.lineTo(w / 2, y); g.stroke();
    g.strokeStyle = '#a9a9b4'; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w, y); g.stroke();
  }
  for (const [s, c] of [[-1, '#d81e2c'], [1, '#a9a9b4']]) {
    g.strokeStyle = c; g.lineWidth = 10;
    for (const r of [34, 22]) { g.beginPath(); g.ellipse(w / 2 + s * (r + 6), y0 - 6, r, r * 0.75, 0, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(w / 2, y0 + 10); g.lineTo(w / 2 + s * 60, y0 + 90); g.stroke();
  }
  g.fillStyle = '#d81e2c'; g.fillRect(w / 2 - 14, y0 - 30, 28, 46);
});
const noshiM = new THREE.MeshStandardMaterial({ map: noshiTex, roughness: 0.8 });
function noshi(g, w, pos, { up = false, rx = -0.15 } = {}) {
  const m = mesh(new THREE.PlaneGeometry(w, w * 1.4), noshiM, false); m.position.copy(pos);
  if (up) m.rotation.x = -Math.PI / 2; else m.rotation.x = rx;
  g.add(m); return m;
}

// ---------- 渡す物（足元が原点） ----------
function makeMikan() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(0.32, 28, 20), M(0xff8a12, { roughness: 0.55 })); b.scale.y = 0.82; b.position.y = 0.27; g.add(b);
  const st = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 8), M(0x3d6b22)); st.position.y = 0.55; g.add(st);
  const lf = mesh(new THREE.SphereGeometry(0.12, 12, 8), M(0x2f8a2a)); lf.scale.set(1.3, 0.25, 0.6); lf.position.set(0.1, 0.56, 0); lf.rotation.z = 0.4; g.add(lf);
  noshi(g, 0.3, V3(0.16, 0.24, 0.31)); return { g, h: 0.56 };
}
function makeApples() {
  const g = new THREE.Group();
  for (const x of [-0.3, 0.3]) {
    const a = mesh(new THREE.SphereGeometry(0.29, 28, 20), M(0xd4202b, { roughness: 0.4 })); a.scale.y = 0.92; a.position.set(x, 0.27, 0); g.add(a);
    const st = mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.16, 8), M(0x5a3a1a)); st.position.set(x, 0.58, 0); st.rotation.z = 0.2; g.add(st);
  }
  const lf = mesh(new THREE.SphereGeometry(0.1, 12, 8), M(0x2f8a2a)); lf.scale.set(1.4, 0.25, 0.6); lf.position.set(0.38, 0.6, 0); g.add(lf);
  noshi(g, 0.34, V3(0, 0.25, 0.33)); return { g, h: 0.6 };
}
function makeMelon() {
  const g = new THREE.Group();
  const tex = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#8fbf5a'; c.fillRect(0, 0, w, h); const R = rng(4); c.strokeStyle = '#e8edc8'; c.lineWidth = 3; for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 50, y + (R() - 0.5) * 50); c.stroke(); } });
  const b = mesh(new THREE.SphereGeometry(0.5, 32, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 })); b.position.y = 0.5; g.add(b);
  const st = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.18, 8), M(0x6b8a3a)); st.position.y = 1.05; g.add(st);
  const tb = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 8), M(0x6b8a3a)); tb.rotation.z = Math.PI / 2; tb.position.y = 1.13; g.add(tb);
  noshi(g, 0.46, V3(0, 0.46, 0.5)); return { g, h: 1.15 };
}
function makeTawara() {
  const g = new THREE.Group();
  const tex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#d6b15f'; c.fillRect(0, 0, w, h); const R = rng(9); for (let i = 0; i < 90; i++) { c.strokeStyle = R() < 0.5 ? '#b8913f' : '#ead08a'; c.lineWidth = 2 + R() * 2; const y = R() * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + (R() - 0.5) * 10); c.stroke(); } });
  const b = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.35, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 })); b.rotation.z = Math.PI / 2; b.position.y = 0.5; g.add(b);
  for (const s of [-1, 1]) { const cap = mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.08, 32), M(0xc19a48, { roughness: 0.9 })); cap.rotation.z = Math.PI / 2; cap.position.set(s * 0.7, 0.5, 0); g.add(cap); }
  for (const x of [-0.42, 0, 0.42]) { const r = mesh(new THREE.TorusGeometry(0.51, 0.045, 8, 32), M(0x6b4a22)); r.rotation.y = Math.PI / 2; r.position.set(x, 0.5, 0); g.add(r); }
  noshi(g, 0.5, V3(-0.21, 0.5, 0.53), { rx: -0.1 }); return { g, h: 1.0 };
}
function makeFridge() {
  const g = new THREE.Group();
  const b = mesh(new RoundedBoxGeometry(1.2, 2.1, 0.9, 4, 0.08), M(0xf2f4f7, { roughness: 0.3, metalness: 0.1 })); b.position.y = 1.05; g.add(b);
  const gap = mesh(new THREE.BoxGeometry(1.18, 0.03, 0.02), M(0x8a9099)); gap.position.set(0, 1.45, 0.455); g.add(gap);
  for (const [y, l] of [[1.78, 0.4], [1.0, 0.6]]) { const hd = mesh(new THREE.BoxGeometry(0.06, l, 0.06), M(0x9aa3ad, { metalness: 0.7, roughness: 0.3 })); hd.position.set(0.45, y, 0.48); g.add(hd); }
  noshi(g, 0.66, V3(-0.12, 0.9, 0.47), { rx: 0 }); return { g, h: 2.1 };
}
function makeKei(color = 0xf4d03f, withNoshi = true) {
  const g = new THREE.Group(), m = M(color, { roughness: 0.35, metalness: 0.2 }), glass = M(0x26384a, { roughness: 0.1 });
  const body = mesh(new RoundedBoxGeometry(2.6, 0.85, 1.45, 3, 0.15), m); body.position.y = 0.68; g.add(body);
  const cab = mesh(new RoundedBoxGeometry(2.0, 0.9, 1.38, 3, 0.18), m); cab.position.set(0.15, 1.5, 0); g.add(cab);
  const ws = mesh(new THREE.BoxGeometry(0.05, 0.6, 1.2), glass); ws.position.set(-0.86, 1.55, 0); ws.rotation.z = -0.15; g.add(ws);
  for (const z of [-0.7, 0.7]) { const w = mesh(new THREE.BoxGeometry(1.6, 0.55, 0.03), glass); w.position.set(0.15, 1.6, z); g.add(w); }
  for (const x of [-0.85, 0.85]) for (const z of [-0.66, 0.66]) { const w = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 18), M(0x1a1a1a)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, z); g.add(w); }
  for (const z of [-0.48, 0.48]) { const l = mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); l.position.set(-1.3, 0.85, z); g.add(l); }
  if (withNoshi) noshi(g, 0.62, V3(0.35, 0.95, 0.74), { rx: 0 });
  return { g, h: 1.95 };
}
// 家の正面の絵（窓とドアの位置）。s=+1 は鈴木さん（ドアが左）、-1 は田中さん（ドアが右）
function wallTex(col, s, floor2 = false) {
  return canvasTex(500, 300, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.06)'; for (let y = 0; y < h; y += 24) g.fillRect(0, y, w, 3);
    const win2 = (cx, cy, ww, hh) => { g.fillStyle = '#ffffff'; g.fillRect(cx - ww / 2 - 8, cy - hh / 2 - 8, ww + 16, hh + 16); g.fillStyle = '#7fb6d9'; g.fillRect(cx - ww / 2, cy - hh / 2, ww, hh); g.fillStyle = '#ffffff'; g.fillRect(cx - 4, cy - hh / 2, 8, hh); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(cx - ww / 2 + 10, cy - hh / 2 + 10, ww / 5, hh - 20); };
    if (floor2) { win2(140, 130, 130, 110); win2(360, 130, 130, 110); return; }
    win2(250 + s * 90, 130, 160, 120);
  });
}
function makeHouse(s, wall, roof, name) {
  const g = new THREE.Group();
  const tex = wallTex(wall, s);
  const mats = [M(wall), M(wall), M(wall), M(wall), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), M(wall)];
  const box = mesh(new THREE.BoxGeometry(5, 3, 4), mats); box.position.y = 1.5; g.add(box);
  const shape = new THREE.Shape(); shape.moveTo(-2.9, 0); shape.lineTo(2.9, 0); shape.lineTo(0, 1.7); shape.lineTo(-2.9, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: 4.6, bevelEnabled: false }); rg.translate(0, 0, -2.3);
  const rf = mesh(rg, M(roof, { roughness: 0.7 })); rf.position.y = 3.0; g.add(rf);
  // ドア（蝶番で開く）と奥の暗がり
  const dx = -s * 1.55;
  const dark = mesh(new THREE.PlaneGeometry(0.95, 2.0), new THREE.MeshBasicMaterial({ color: 0x15100c }), false); dark.position.set(dx, 1.0, 2.005); g.add(dark);
  const hinge = new THREE.Group(); hinge.position.set(dx - 0.475, 0, 2.02); g.add(hinge);
  const door = mesh(new THREE.BoxGeometry(0.95, 2.0, 0.06), M(0x7a4a26)); door.position.set(0.475, 1.0, 0); hinge.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0xd8b24a, { metalness: 0.8, roughness: 0.3 })); knob.position.set(0.82, 1.0, 0.06); hinge.add(knob);
  // 表札
  const plate = mesh(new THREE.PlaneGeometry(1.5, 0.7), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTex(300, 140, (c, w, h) => {
    c.fillStyle = '#f4ead2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#6b4a2a'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#1b1b1b'; c.font = 'bold 96px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2 + 4);
  }) }), false);
  plate.position.set(dx + s * 1.25, 2.45, 2.02); g.add(plate);
  return { g, hinge, roof: rf };
}
function makeFloor2(wall, roof) {
  const g = new THREE.Group();
  const mats = [M(wall), M(wall), M(wall), M(wall), new THREE.MeshStandardMaterial({ map: wallTex(wall, 1, true), roughness: 0.8 }), M(wall)];
  const box = mesh(new THREE.BoxGeometry(5.6, 2.6, 4.6), mats); box.position.y = 1.3; g.add(box);
  const shape = new THREE.Shape(); shape.moveTo(-3.2, 0); shape.lineTo(3.2, 0); shape.lineTo(0, 1.8); shape.lineTo(-3.2, 0);
  const rg = new THREE.ExtrudeGeometry(shape, { depth: 5.0, bevelEnabled: false }); rg.translate(0, 0, -2.5);
  const rf = mesh(rg, M(roof, { roughness: 0.7 })); rf.position.y = 2.6; g.add(rf);
  noshi(g, 1.5, V3(0, 1.25, 2.32), { rx: 0 });
  return { g, h: 4.4 };
}
// 贈答の箱（垣根を埋める）
function makeBox(col, s) {
  const g = new THREE.Group();
  const b = mesh(new THREE.BoxGeometry(s, s * 0.8, s), M(col, { roughness: 0.6 })); b.position.y = s * 0.4; g.add(b);
  const r1 = mesh(new THREE.BoxGeometry(s * 1.01, s * 0.81, s * 0.12), M(0xd81e2c)); r1.position.y = s * 0.4; g.add(r1);
  noshi(g, s * 0.5, V3(-s * 0.22, s * 0.4, s * 0.51), { rx: 0 });
  noshi(g, s * 0.5, V3(s * 0.2, s * 0.81, 0), { up: true });
  return g;
}

// ---------- 上空から見える物 ----------
function makeShip() {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(-3.5, -1.1); sh.lineTo(2.2, -1.1); sh.lineTo(4.0, 0); sh.lineTo(2.2, 1.1); sh.lineTo(-3.5, 1.1); sh.lineTo(-3.5, -1.1);
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }); hg.rotateX(-Math.PI / 2);
  const hull = mesh(hg, M(0x1f3d7a)); g.add(hull);
  const deck = mesh(new THREE.BoxGeometry(2.4, 1.0, 1.5), M(0xffffff)); deck.position.set(-1.6, 1.9, 0); g.add(deck);
  const br = mesh(new THREE.BoxGeometry(1.4, 0.8, 1.2), M(0xffffff)); br.position.set(-1.8, 2.8, 0); g.add(br);
  const fn = mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.2, 14), M(0xd8282f)); fn.position.set(-0.2, 2.2, 0); g.add(fn);
  const red = mesh(new THREE.BoxGeometry(7.5, 0.2, 2.25), M(0xc0283a)); red.position.set(0.1, 0.35, 0); red.scale.x = 0.96; g.add(red);
  noshi(g, 1.5, V3(1.3, 1.45, 0), { up: true });
  return g;
}
function makeHeli(col) {
  const g = new THREE.Group(), m = M(col, { roughness: 0.35, metalness: 0.2 });
  const body = mesh(new THREE.SphereGeometry(1, 24, 16), m); body.scale.set(1.5, 0.9, 0.9); body.position.y = 1.4; g.add(body);
  const glass = mesh(new THREE.SphereGeometry(0.7, 20, 12), M(0x26384a, { roughness: 0.1 })); glass.position.set(-0.9, 1.55, 0); glass.scale.set(0.9, 0.8, 0.95); g.add(glass);
  const tail = mesh(new THREE.CylinderGeometry(0.12, 0.25, 3.0, 10), m); tail.rotation.z = Math.PI / 2; tail.position.set(2.6, 1.6, 0); g.add(tail);
  const fin = mesh(new THREE.BoxGeometry(0.6, 0.9, 0.1), m); fin.position.set(3.9, 2.0, 0); g.add(fin);
  for (const z of [-0.6, 0.6]) { const sk = mesh(new THREE.BoxGeometry(2.6, 0.1, 0.1), M(0x333333)); sk.position.set(0, 0.2, z); g.add(sk); }
  const rot = new THREE.Group(); rot.position.y = 2.45; g.add(rot);
  for (const a of [0, Math.PI / 2]) { const bl = mesh(new THREE.BoxGeometry(6.0, 0.05, 0.28), M(0x2a2a2a)); bl.rotation.y = a; rot.add(bl); }
  const hub = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.4, 10), M(0x2a2a2a)); hub.position.y = 2.25; g.add(hub);
  noshi(g, 0.9, V3(0.3, 2.33, 0), { up: true });
  g.userData.rot = rot; return g;
}
function makeCastle() {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(3.0, 3.8, 1.6, 4), M(0x8d8a84, { roughness: 0.95 })); base.rotation.y = Math.PI / 4; base.position.y = 0.8; g.add(base);
  let y = 1.6;
  [[4.2, 1.3], [3.2, 1.2], [2.3, 1.1]].forEach(([w, hh]) => {
    const wl = mesh(new THREE.BoxGeometry(w, hh, w * 0.85), M(0xf7f5ee)); wl.position.y = y + hh / 2; g.add(wl);
    const rf = mesh(new THREE.CylinderGeometry(w * 0.45, w * 0.82, 0.7, 4), M(0x355e4f, { roughness: 0.6 })); rf.rotation.y = Math.PI / 4; rf.scale.z = 0.85; rf.position.y = y + hh + 0.35; g.add(rf);
    y += hh + 0.7;
  });
  for (const x of [-0.55, 0.55]) { const sh = mesh(new THREE.ConeGeometry(0.18, 0.5, 8), M(0xe2b23a, { metalness: 0.8, roughness: 0.3 })); sh.position.set(x, y + 0.2, 0); g.add(sh); }
  noshi(g, 1.2, V3(1.6, 3.0, 0.4), { up: true });
  return g;
}
function makeIsland() {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(4.6, 3.6, 1.4, 40), M(0x8a6a44, { roughness: 1 })); base.position.y = 0.7; g.add(base);
  const sand = mesh(new THREE.CylinderGeometry(4.75, 4.6, 0.3, 40), M(0xf0d9a0, { roughness: 1 })); sand.position.y = 1.5; g.add(sand);
  const hill = mesh(new THREE.SphereGeometry(3.4, 32, 16, 0, TAU, 0, Math.PI / 2), M(0x3f9a3a)); hill.scale.y = 0.45; hill.position.y = 1.6; g.add(hill);
  for (const [x, z, a] of [[-2.6, 1.6, 0.3], [2.4, 2.0, -0.4], [0.5, -2.8, 0.2]]) {
    const tr = new THREE.Group(); tr.position.set(x, 1.6, z); tr.rotation.z = a; g.add(tr);
    const tk = mesh(new THREE.CylinderGeometry(0.12, 0.18, 2.6, 8), M(0x8a6a3a)); tk.position.y = 1.3; tr.add(tk);
    for (let i = 0; i < 6; i++) { const lf = mesh(new THREE.BoxGeometry(1.5, 0.06, 0.4), M(0x2f8a2a)); const b = i / 6 * TAU; lf.position.set(Math.cos(b) * 0.7, 2.55, Math.sin(b) * 0.7); lf.rotation.y = -b; lf.rotation.z = 0.35; tr.add(lf); }
  }
  noshi(g, 2.6, V3(0, 3.4, 0.3), { up: true });
  return g;
}
function makeTree(s) {
  const g = new THREE.Group();
  const tk = mesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 10), M(0x7a5232)); tk.position.y = 0.8; g.add(tk);
  for (const [x, y, r] of [[0, 2.3, 1.2], [0.6, 1.9, 0.8], [-0.6, 2.0, 0.85]]) { const l = mesh(new THREE.SphereGeometry(r, 16, 12), M(0x3d8c3a)); l.position.set(x, y, 0); g.add(l); }
  g.scale.setScalar(s); return g;
}
// 月（灰色の地にクレーター）
function makeMoon(r) {
  const g = new THREE.Group();
  const tex = canvasTex(1024, 512, (c, w, h) => {
    c.fillStyle = '#c9c7c0'; c.fillRect(0, 0, w, h); const R = rng(21);
    for (let i = 0; i < 26; i++) { c.fillStyle = 'rgba(120,118,110,0.35)'; c.beginPath(); c.ellipse(R() * w, h * 0.2 + R() * h * 0.6, 40 + R() * 120, 30 + R() * 80, 0, 0, TAU); c.fill(); }
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, rr = 6 + R() * 26; c.fillStyle = '#9d9a92'; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.fill(); c.fillStyle = '#dedbd2'; c.beginPath(); c.arc(x - rr * 0.2, y - rr * 0.2, rr * 0.7, 0, TAU); c.fill(); }
  });
  const ball = mesh(new THREE.SphereGeometry(r, 64, 32), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0x2a2a28 }), false); g.add(ball);
  const n = noshi(g, r * 0.78, V3(0, 0, r * 1.02), { rx: 0 });
  // 帯（のしを結ぶ紅白の紐が月をまわる）
  for (const [y, c] of [[0.06, 0xd81e2c], [-0.06, 0xd8d8de]]) { const b = mesh(new THREE.TorusGeometry(r * 1.005, r * 0.025, 8, 96), M(c), false); b.position.y = y * r; b.rotation.x = Math.PI / 2; g.add(b); }
  return { g, n };
}

// ---------- 人物 ----------
const PEOPLE = [
  { shirt: 0x3f7fd9, pants: 0x2b3140, hair: 0x1b1b1b },  // 田中さん
  { shirt: 0xe57a2e, pants: 0x4a3a2a, hair: 0x6b3f22 },  // 鈴木さん
];
function makePerson(p) {
  const c = PEOPLE[p];
  const f = makeFigure({ shirt: c.shirt });
  f.stool.visible = false;
  const torso = new THREE.Group(); torso.position.y = HIP; f.inner.add(torso);
  for (const o of [f.body, f.head, f.armR, f.armL]) { f.inner.remove(o); o.position.y -= HIP; torso.add(o); }
  const legs = [-0.22, 0.22].map(x => {
    const piv = new THREE.Group(); piv.position.set(x, 1.05, 0); f.inner.add(piv);
    const l = mesh(new THREE.CapsuleGeometry(0.17, 0.7, 6, 12), M(c.pants)); l.position.y = -0.52; piv.add(l);
    const sh = mesh(new THREE.BoxGeometry(0.3, 0.15, 0.48), M(0x2a2420)); sh.position.set(0, -0.97, 0.08); piv.add(sh);
    return piv;
  });
  const hair = mesh(new THREE.SphereGeometry(0.575, 28, 16, 0, TAU, 0, Math.PI * 0.5), M(c.hair, { roughness: 0.6 }));
  hair.rotation.x = -0.4; hair.position.set(0, 0.04, -0.04); f.head.add(hair);
  const hold = new THREE.Object3D(); hold.position.set(0, 0.8, 0.95); torso.add(hold);
  // 顔の部品
  const dark = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const arcEyes = [-0.2, 0.2].map(x => { const e = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.026, 6, 16, Math.PI), dark); e.position.set(x, 0.04, 0.5); f.head.add(e); return e; });
  const flatEyes = [-0.2, 0.2].map(x => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.03), dark); e.position.set(x, 0.07, 0.5); f.head.add(e); return e; });
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 6, 18, Math.PI), new THREE.MeshBasicMaterial({ color: 0x7a2b2b })); smile.rotation.z = Math.PI; smile.position.set(0, -0.1, 0.5); f.head.add(smile);
  const grit = new THREE.Group(); grit.position.set(0, -0.19, 0.49); f.head.add(grit);
  { const w = mesh(new THREE.BoxGeometry(0.36, 0.13, 0.04), new THREE.MeshBasicMaterial({ color: 0xffffff }), false); grit.add(w);
    const ol = mesh(new THREE.BoxGeometry(0.4, 0.17, 0.035), dark, false); ol.position.z = -0.006; grit.add(ol);
    const mid = mesh(new THREE.BoxGeometry(0.36, 0.015, 0.045), dark, false); grit.add(mid);
    for (const x of [-0.09, 0, 0.09]) { const tl = mesh(new THREE.BoxGeometry(0.015, 0.13, 0.045), dark, false); tl.position.x = x; grit.add(tl); } }
  const flatMouth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.03), dark); flatMouth.position.set(0, -0.18, 0.5); f.head.add(flatMouth);
  const sweat = new THREE.Group(); sweat.position.set(0.44, 0.22, 0.25); f.head.add(sweat);
  { const sm = new THREE.MeshStandardMaterial({ color: 0x8fd0ff, roughness: 0.1, emissive: 0x1a4a6a }); const d = mesh(new THREE.SphereGeometry(0.08, 14, 10), sm, false); sweat.add(d); const cn = mesh(new THREE.ConeGeometry(0.075, 0.14, 14), sm, false); cn.position.y = 0.09; sweat.add(cn); }
  return { ...f, torso, legs, hold, face: { arcEyes, flatEyes, smile, grit, flatMouth, sweat } };
}
function setFace(P, state, sweatK = 0) {
  const F = P.face, dot = state === 'strain' || state === 'shock';
  P.eyes.forEach(e => { e.visible = dot; e.scale.setScalar(state === 'shock' ? 1.7 : 1); });
  F.arcEyes.forEach(e => (e.visible = state === 'smile'));
  F.flatEyes.forEach(e => (e.visible = state === 'flat'));
  F.smile.visible = state === 'smile';
  F.grit.visible = state === 'strain';
  P.mouth.visible = state === 'shock'; P.mouth.scale.set(1.3, 1.8, 0.4);
  F.flatMouth.visible = state === 'flat';
  F.sweat.visible = sweatK > 0.01; F.sweat.scale.setScalar(Math.max(0.001, sweatK));
}
function setRope(m, a, b) {
  const d = b.clone().sub(a), len = d.length();
  m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
}

// ---------- 人の動き（時刻だけから） ----------
const giverArms = (g, t) => win(t, g.pop - 0.05, g.got + 0.05);
const takerArms = (g, t) => win(t, g.go - 0.05, g.got + 0.05);
function bowOf(t) {
  let a = 0;
  for (const g of GIVES) a = Math.max(a, g.bow * sstep(g.got + 0.05, g.got + 0.35, t) * (1 - sstep(g.got + 0.6, g.got + 0.9, t)));
  return a * Math.PI / 180;
}
// 人 p の姿勢 { x, z, rot, bow, arms(前へ 0〜1), armUp, pocket, ropeArm, walk(脚の振り), headUp, face, sweat, hidden, shake }
function poseOf(p, t) {
  const q = { x: PX[p], z: 0, rot: ROT0[p], bow: bowOf(t), arms: 0, armUp: 0, pocket: 0, ropeArm: 0, walk: 0, headUp: 0, face: 'smile', sweat: 0, shake: 0 };
  for (const g of GIVES) {
    if (g.key === 'floor2') { if (g.who === p) q.armUp = Math.max(q.armUp, win(t, g.pop, g.got)); else q.headUp = Math.max(q.headUp, 0.45 * win(t, g.pop, g.got)); continue; }
    if (g.key === 'car') continue;
    q.arms = Math.max(q.arms, g.who === p || g.key === 'fridge' ? giverArms(g, t) : takerArms(g, t));
  }
  // ひきつり：冷蔵庫から。汗も段々大きく
  const ks = sstep(T.strain, T.strain + 0.3, t);
  if (ks > 0.5) q.face = 'strain';
  q.sweat = ks * lerp(0.7, 1.4, sstep(T.strain, GIVES[6].got, t));
  // 軽自動車：鈴木さんが回りこんで押す
  const car = GIVES[5];
  if (p === 1 && t > car.pop - 0.45 && t < car.got + 0.5) {
    const k1 = sstep(car.pop - 0.45, car.pop - 0.05, t), k3 = sstep(car.got + 0.05, car.got + 0.45, t);
    const cx = carX(t);
    let x = lerp(PX[1], 4.35, k1), z = lerp(0, LANE, k1);
    if (t > car.go) x = Math.max(1.65, cx + 1.3 + 0.55);
    x = lerp(x, PX[1], k3); z = lerp(z, 0, k3);
    q.x = x; q.z = z; q.rot = lerp(lerp(ROT0[1], -Math.PI / 2, k1), ROT0[1], k3);
    q.walk = win(t, car.pop - 0.45, car.got + 0.45, 0.05) * (t > car.got - 0.1 && t < car.got + 0.05 ? 0 : 1);
    q.arms = win(t, car.go - 0.2, car.got);
    q.bow = Math.max(q.bow, 0.35 * win(t, car.go - 0.1, car.got));
  }
  // 月：鈴木さんが引っぱって歩いてくる、田中さんは見上げて固まる
  if (t >= T.moon) {
    q.bow = 0; q.arms = 0; q.armUp = 0; q.headUp = 0;
    if (p === 1) {
      const k = sstep(T.moon, T.moonIn, t);
      q.x = lerp(6.8, 1.35, k); q.z = 0.2; q.rot = lerp(-Math.PI / 2, ROT0[1], sstep(T.moonIn + 0.1, T.moonIn + 0.5, t));
      q.walk = t < T.moonIn ? 1 : 0; q.bow = 0.45 * (1 - sstep(T.moonIn, T.moonIn + 0.4, t));
      q.ropeArm = 1 - sstep(T.moonIn + 0.4, T.moonIn + 0.7, t);
      q.face = t < T.mikanGot ? 'strain' : 'smile';
      q.sweat = t < T.mikanGot ? 1.2 : 0;
    } else {
      q.headUp = 0.55 * sstep(T.freeze - 0.4, T.freeze, t) * (1 - sstep(T.pocket - 0.2, T.pocket + 0.1, t));
      q.face = t < T.freeze ? 'strain' : t < T.mikanGot ? 'shock' : t < T.apples ? 'smile' : 'flat';
      q.sweat = t < T.mikanGot ? 1.3 : t < T.apples ? 0 : 1.0;
      q.pocket = win(t, T.pocket, T.mikanPop + 0.05, 0.2);
      q.arms = win(t, T.mikanPop + 0.12, T.mikanGot + 0.05);
    }
    if (p === 1) q.arms = Math.max(q.arms, win(t, T.mikanGo - 0.05, T.mikanGot + 0.05));
    // 顔を見合わせて笑う
    const kl = win(t, T.laugh0, T.laugh1, 0.2);
    q.rot = lerp(q.rot, ROT0[p] + (p ? -0.3 : 0.3), kl);
    q.shake = kl;
    // 鈴木さんが家へ戻り、りんごを持ってくる
    if (p === 1 && t > T.walk0) {
      const DX = 2.32, DZ = -2.1;
      const a = sstep(T.walk0, T.door, t), b = sstep(T.door, T.inside0, t), c = sstep(T.inside1, T.out, t), d = sstep(T.out, T.back, t);
      q.x = lerp(lerp(PX[1], DX, a), PX[1], d); q.z = lerp(lerp(0, DZ, a) - 1.4 * b + 1.4 * c, 0, d);
      q.rot = t < T.inside0 + 0.15 ? lerp(ROT0[1], Math.PI, sstep(T.walk0, T.walk0 + 0.25, t)) : lerp(0, ROT0[1], sstep(T.back - 0.3, T.back, t));
      q.walk = (t < T.inside0 || (t > T.inside1 && t < T.back)) ? 1 : 0;
      q.hidden = t > T.inside0 - 0.02 && t < T.inside1 + 0.02;
      q.arms = sstep(T.inside1, T.out, t) * (t < T.back ? 0.7 : 1);
      q.face = 'smile'; q.sweat = 0;
    }
    if (p === 0 && t >= T.apples) q.headUp = 0;
  }
  return q;
}
function applyPose(P, q, t) {
  P.g.position.set(q.x, 0, q.z); P.g.rotation.y = q.rot; P.g.visible = !q.hidden;
  P.torso.rotation.x = q.bow + q.shake * 0.07 * Math.sin(t * TAU * 3);
  P.torso.position.y = HIP + q.shake * 0.06 * Math.abs(Math.sin(t * TAU * 3));
  const sw = q.walk * 0.55 * Math.sin(t * TAU * 3.2);
  P.legs[0].rotation.x = sw; P.legs[1].rotation.x = -sw;
  const fwd = -1.35 * q.arms;
  P.armR.rotation.set(fwd + sw * 0.4 * (1 - q.arms), 0, -0.18 * q.arms);
  P.armL.rotation.set(fwd - sw * 0.4 * (1 - q.arms), 0, 0.18 * q.arms);
  if (q.armUp > 0) P.armL.rotation.x = lerp(P.armL.rotation.x, -2.7, q.armUp);
  if (q.pocket > 0) { P.armL.rotation.x = lerp(P.armL.rotation.x, 0.35, q.pocket); P.armL.rotation.z = lerp(P.armL.rotation.z, -0.25, q.pocket); }
  if (q.ropeArm > 0) P.armR.rotation.x = lerp(P.armR.rotation.x, 2.5, q.ropeArm);
  P.head.rotation.x = -q.headUp - q.bow * 0.35;
  setFace(P, q.face, q.sweat);
}

// 軽自動車の x（押されて垣根をこえる）
const carX = t => { const g = GIVES[5], k = sstep(g.go, g.got, t); return lerp(2.7, -2.9, k); };

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd3f5);
  scene.fog = new THREE.Fog(0x9fd3f5, 90, 200);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [6, 14, 9], range: 12, size: 4096 });
  const grassTex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#7dbb5a'; c.fillRect(0, 0, w, h); const R = rng(2); for (let i = 0; i < 900; i++) { c.fillStyle = R() < 0.5 ? '#6faa4c' : '#8cc866'; c.fillRect(R() * w, R() * h, 4, 9); } }, [60, 60]);
  const ground = mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 2軒の家
  const houseT = makeHouse(-1, '#f1e4c8', 0x9a3b2e, '田中'); houseT.g.position.set(-3.9, 0, -4.6); scene.add(houseT.g);
  const houseS = makeHouse(1, '#dfe8ef', 0x2f4f7a, '鈴木'); houseS.g.position.set(3.9, 0, -4.6); scene.add(houseS.g);
  // 飛び石
  for (const [x, z] of [[-2.3, -1.6], [-2.1, -0.4], [2.3, -1.6], [2.1, -0.4]]) { const s = mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.06, 16), M(0xb8b3a8)); s.position.set(x, 0.03, z); s.scale.z = 0.7; scene.add(s); }
  // 低い垣根
  const hedge = new THREE.Group(); scene.add(hedge);
  { const R = rng(5), hm = M(0x3a8a36, { roughness: 0.9 });
    const b = mesh(new THREE.BoxGeometry(0.6, 0.85, 9.6), hm); b.position.set(0, 0.425, -1.9); hedge.add(b);
    for (let i = 0; i < 46; i++) for (const [x, y] of [[0, 0.8], [-0.28, 0.45], [0.28, 0.45]]) { const s = mesh(new THREE.SphereGeometry(0.26 + R() * 0.12, 12, 8), M(R() < 0.5 ? 0x3a8a36 : 0x4a9c40, { roughness: 0.9 })); s.position.set(x + (R() - 0.5) * 0.2, y + R() * 0.15, -6.6 + i * 0.205); hedge.add(s); }
    for (const y of [0.3, 0.75]) { const s = mesh(new THREE.SphereGeometry(0.36, 12, 8), M(0x3a8a36, { roughness: 0.9 })); s.position.set(0, y, 2.75); hedge.add(s); } }
  // 木
  const R0 = rng(31);
  for (const [x, z, s] of [[-8.5, -7, 1.2], [8.6, -7.5, 1.3], [-1.2, -9.5, 1.0], [1.6, -10, 1.1], [-12, -3, 1.4], [12, -2, 1.3], [-6, -11, 1.2], [6.5, -12, 1.1]]) { const tr = makeTree(s); tr.position.set(x, 0, z); tr.rotation.y = R0() * TAU; scene.add(tr); }

  // 渡す物
  const items = {
    mikan: makeMikan(), apples: makeApples(), melon: makeMelon(), tawara: makeTawara(), fridge: makeFridge(), car: makeKei(), floor2: makeFloor2('#dfe8ef', 0x2f4f7a),
  };
  for (const k in items) scene.add(items[k].g);
  const REST = { mikan: V3(1.85, 0, -1.55), apples: V3(-1.95, 0, -1.4), melon: V3(2.15, 0, -0.75), tawara: V3(-2.4, 0, -0.6), fridge: V3(3.55, 0, -1.55), car: V3(-2.9, 0, LANE) };
  const lastMikan = makeMikan(); scene.add(lastMikan.g);
  const lastApples = makeApples(); scene.add(lastApples.g);
  // クレーン（伸びる腕）とワイヤ
  const boomPiv = new THREE.Group(); boomPiv.position.set(14, 0.5, -4.6); scene.add(boomPiv);
  const boomLen = Math.hypot(14 - 3.9, 15.5);
  const boom = mesh(new THREE.BoxGeometry(0.7, boomLen, 0.7), M(0xf2b705, { roughness: 0.5 })); boom.position.y = boomLen / 2; boomPiv.add(boom);
  for (let i = 1; i < 12; i++) { const st = mesh(new THREE.BoxGeometry(0.75, 0.08, 0.75), M(0x2a2a2a)); st.position.y = i * boomLen / 12; boomPiv.add(st); }
  boomPiv.rotation.z = Math.atan2(14 - 3.9, 15.5);
  const tipW = V3(3.9, 0.5 + 15.5, -4.6);
  const cable = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), M(0x222222), false); scene.add(cable);
  // 垣根を埋める箱
  const boxes = [];
  { const R = rng(13), cols = [0xffffff, 0xf7c6d9, 0x9fd0f2, 0xfff1b0, 0xc9e7b5];
    for (let i = 0; i < 40; i++) {
      const s = 0.85 + R() * 0.3, layer = i % 2;
      const b = makeBox(cols[i % cols.length], s); b.position.set((R() - 0.5) * 0.7, layer ? 0.75 + R() * 0.1 : 0, -6.4 + (i >> 1) * 0.47 + (R() - 0.5) * 0.2); b.rotation.y = (R() - 0.5) * 0.7;
      scene.add(b); boxes.push({ b, at: lerp(T.pile0, T.pile1, R()) });
    } }
  // 上空から見える物
  const agg = [];
  const addAgg = (o, x, z, ry, s = 1) => { o.position.set(x, 0, z); o.rotation.y = ry; scene.add(o); agg.push({ o, s, at: lerp(T.agg0, T.agg1 - 0.25, agg.length / 15) }); return o; };
  const helis = [];
  addAgg(makeCastle(), -6.8, -15, 0.2, 1.1); addAgg(makeCastle(), 6.8, -14.5, -0.3, 1.1);
  addAgg(makeShip(), -6.6, 3, Math.PI / 2 + 0.2, 1.0); addAgg(makeShip(), 6.6, 1, -Math.PI / 2 + 0.3, 1.0); addAgg(makeShip(), 0.5, -15, 0.1, 1.0);
  helis.push(addAgg(makeHeli(0xd8282f), -7.6, -7.5, 0.6, 0.9), addAgg(makeHeli(0x2a6fd8), 7.6, -8, 2.4, 0.9), addAgg(makeHeli(0xf2f2f2), -3.6, 9, -0.4, 0.9));
  [[4.8, 6.8, 0.3, 0xd23a3a], [-6.8, 9.5, 1.2, 0x2a6fd8], [6.8, 10, -0.6, 0x3a9a4a], [-8.6, -11.5, 0.2, 0xf2f2f2], [8.6, -11, 2.0, 0xf47c2f], [4.2, -11, 1.4, 0x8a4ad8], [-4.6, -11.5, -0.5, 0xf4d03f]]
    .forEach(([x, z, r, c]) => { const k = makeKei(c, false); noshi(k.g, 0.9, V3(0.2, 1.97, 0), { up: true }); addAgg(k.g, x, z, r, 1.0); });
  // 島とヘリ
  const island = makeIsland(); scene.add(island);
  const bigHeli = makeHeli(0x2b2b33); bigHeli.scale.setScalar(1.3); scene.add(bigHeli);
  const slings = [0, 1, 2, 3].map(() => { const m = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), M(0x222222), false); scene.add(m); return m; });
  // 月とロープ
  const moon = makeMoon(12); scene.add(moon.g);
  const rope = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 8), M(0xb8863a), false); scene.add(rope);
  const people = [makePerson(0), makePerson(1)]; for (const P of people) scene.add(P.g);

  const ISL = V3(0, 0, 13.5);
  const lookV = V3();
  // 地上のカメラ：[切り替え始め, 終わり, 見る点 x,y,z, 距離, 高さ]
  const CAMS = [
    [0, 0, 0, 1.4, 0, 8.0, 1.5],
    [5.2, 5.75, 0, 1.75, 0.3, 12.2, 2.6],
    [7.0, 7.45, 0.6, 1.9, 0.5, 15.5, 3.2],
    [8.9, 9.35, 1.7, 4.8, -2.0, 19.0, 1.2],
  ];
  function groundCam(t) {
    let c = CAMS[0].slice(2);
    for (const k of CAMS.slice(1)) { const e = sstep(k[0], k[1], t); c = c.map((v, i) => lerp(v, k[2 + i], e)); }
    const [x, y, z, d, h] = c, zoom = 1 - 0.03 * ((t % 100) / 100);
    lookV.set(x, y, z); cam.position.set(x * 0.9, y + h, z + d * zoom); cam.lookAt(lookV);
  }
  const tmp = V3(), tmp2 = V3();
  // 物を「人の手の前」から「相手の手の前」へ運ぶ
  const holdPos = (P, out) => P.hold.getWorldPosition(out);

  function update(t) {
    const qs = [poseOf(0, t), poseOf(1, t)];
    people.forEach((P, p) => applyPose(P, qs[p], t));
    scene.updateMatrixWorld(true);
    // 小さい物：giver の手 → taker の手 → 足元へ
    for (const g of GIVES) {
      const it = items[g.key], o = it.g, giver = people[g.who], taker = people[1 - g.who];
      o.rotation.set(0, 0, 0);
      if (g.key === 'fridge') {
        const k = sstep(g.go, g.got - 0.15, t), kr = sstep(g.got + 0.15, g.got + 0.5, t);
        o.position.set(lerp(-2.5, 2.5, k), 1.4 * Math.sin(Math.PI * k), LANE);
        if (kr > 0) { o.position.lerp(REST.fridge, kr); o.position.y += 0.8 * Math.sin(Math.PI * kr); }
        o.scale.setScalar(popIn(t, g.pop)); continue;
      }
      if (g.key === 'car') {
        const k = sstep(g.go, g.got, t), x = carX(t);
        o.position.set(x, 1.35 * Math.sin(Math.PI * k) ** 0.8, LANE); o.rotation.z = -0.35 * Math.cos(Math.PI * k) * Math.sin(Math.PI * k) * 2;
        o.scale.setScalar(popIn(t, g.pop)); continue;
      }
      if (g.key === 'floor2') {
        const k = sstep(g.pop, g.got, t);
        o.position.set(3.9, lerp(14.5, 3.0, k), -4.6); o.scale.setScalar(t < g.pop - 0.3 ? 0.0001 : 1);
        houseS.roof.visible = t < g.got - 0.2;
        // クレーンの腕が伸びる
        const kb = sstep(g.pop - 0.35, g.pop, t) * (1 - sstep(g.got + 0.3, g.got + 0.8, t));
        boomPiv.scale.set(1, Math.max(0.0001, kb), 1);
        const hook = V3(3.9, o.position.y + 4.4, -4.6);
        cable.visible = kb > 0.99 && t < g.got + 0.3; setRope(cable, hook, tipW);
        continue;
      }
      const sc = popIn(t, g.pop, 0.22);
      holdPos(giver, tmp); holdPos(taker, tmp2);
      const k = sstep(g.go, g.got, t), kr = sstep(g.got + 0.05, g.got + 0.4, t);
      o.position.lerpVectors(tmp, tmp2, k); o.position.y += 0.7 * Math.sin(Math.PI * k) - it.h / 2;
      if (kr > 0) { const from = o.position.clone(); o.position.lerpVectors(from, REST[g.key], kr); o.position.y += 0.9 * Math.sin(Math.PI * kr); }
      o.rotation.y = (g.who ? 1 : -1) * 0.3 * (1 - kr);
      o.scale.setScalar(sc);
    }
    // 垣根を埋める箱
    for (const { b, at } of boxes) b.scale.setScalar(t >= T.moon && b.position.z > -0.3 ? 0.0001 : popIn(t, at, 0.2));
    // 上空の物
    for (const { o, s, at } of agg) o.scale.setScalar(popIn(t, at, 0.22) * s);
    for (const h of helis) h.userData.rot.rotation.y = t * 9;
    // 島：ヘリが左から運んできて降ろす
    { const kx = sstep(T.isl0, T.islDown0, t), kd = sstep(T.islDown0, T.islDown1, t);
      const hx = lerp(-34, ISL.x, kx), hy = 11.0;
      bigHeli.position.set(hx, hy, ISL.z); bigHeli.rotation.set(0, 0, 0.12 * (1 - kx) * (t > T.isl0 ? 1 : 0));
      bigHeli.userData.rot.rotation.y = t * 9;
      const iy = lerp(3.5, 0, kd);
      island.position.set(hx, iy, ISL.z);
      const show = t > T.isl0 - 0.1 && t < T.moon;
      bigHeli.visible = island.visible = show;
      island.scale.setScalar(1);
      const hb = V3(hx, hy + 0.3, ISL.z);
      slings.forEach((m, i) => { const a = i / 4 * TAU + Math.PI / 4; m.visible = show; setRope(m, hb, V3(hx + Math.cos(a) * 3.6, iy + 1.7, ISL.z + Math.sin(a) * 3.6)); });
    }
    // 月：右上から引っぱられてくる
    const km = sstep(T.moon - 0.2, T.moonIn, t);
    moon.g.visible = t > T.moon - 0.05;
    moon.g.position.set(lerp(34, -1.0, km), lerp(46, 21.0, km) + 0.4 * Math.sin(t * 2), lerp(-60, -44, km));
    rope.visible = moon.g.visible;
    // 最後のみかんとりんご
    { const P0 = people[0], P1 = people[1];
      const hand = P0.armL.children[1].getWorldPosition(V3());
      holdPos(P0, tmp); holdPos(P1, tmp2);
      const kh = sstep(T.mikanPop + 0.1, T.mikanGo, t), k = sstep(T.mikanGo, T.mikanGot, t), kr = sstep(T.laugh1 - 0.1, T.walk0, t);
      const o = lastMikan.g; o.position.lerpVectors(hand, tmp, kh).lerp(tmp2, k); o.position.y += 0.5 * Math.sin(Math.PI * k) - lastMikan.h / 2;
      if (kr > 0) { const from = o.position.clone(); o.position.lerpVectors(from, V3(1.75, 0, 0.9), kr); o.position.y += 0.6 * Math.sin(Math.PI * kr); }
      o.scale.setScalar(popIn(t, T.mikanPop, 0.2));
      const a = lastApples.g; holdPos(P1, tmp2); a.position.copy(tmp2); a.position.y -= lastApples.h / 2;
      a.position.x -= 0.35 * sstep(T.apples - 0.3, T.apples, t);
      a.scale.setScalar(t > T.inside1 ? 1 : 0.0001); a.visible = !qs[1].hidden;
      // ロープ：鈴木さんの手 → 月の下。止まったら手放して足元へ
      const rh = P1.armR.children[1].getWorldPosition(V3()), drop = sstep(T.moonIn + 0.4, T.moonIn + 0.7, t);
      rh.lerp(V3(2.2, 0.05, 0.6), drop);
      setRope(rope, rh, moon.g.position.clone().add(V3(-4, -10.5, 4)));
    }
    // ドア：鈴木さんが出入りするときに開く
    houseS.hinge.rotation.y = -1.6 * win(t, T.door - 0.1, T.out + 0.1, 0.2);
    // カメラ
    if (t < T.aerial) { groundCam(t); sunRange(13 + 10 * sstep(8.9, 9.35, t)); }
    else if (t < T.moon) {
      const k = sstep(T.aerial, T.moon, t);
      cam.position.set(0, 31 - 2 * k, 30 - 2 * k); cam.lookAt(0, 0, -1.0); sunRange(30);
    } else {
      const k = sstep(T.pocket - 0.3, T.pocket + 0.3, t);
      const lx = lerp(0.6, 0.7, k), ly = lerp(7.0, 2.1, k), lz = lerp(-10, -1.2, k);
      cam.position.set(lerp(0.4, 0.7, k), lerp(2.2, 3.0, k), lerp(12.5, 9.6, k) - 0.25 * sstep(T.pocket, DUR, t)); cam.lookAt(lx, ly, lz); sunRange(13);
    }
    moon.g.lookAt(cam.position);
  }
  function sunRange(r) {
    const c = sun.shadow.camera; if (c.right === r) return;
    Object.assign(c, { left: -r, right: r, top: r, bottom: -r, far: r * 6 }); c.updateProjectionMatrix();
    sun.position.set(6 * r / 12, 14 * r / 12, 9 * r / 12);
  }
  const anchors = { tanaka: () => { const h = people[0].head.getWorldPosition(V3()); return V3(0, h.y + 0.15, 0.6); } };
  const fast = t => (t > GIVES[4].pop && t < GIVES[5].got + 0.5) || (t > T.agg0 && t < T.islDown1) || (t > T.moon && t < T.moonIn);
  return { scene, cam, update, samples: t => (fast(t) ? 8 : 4), bloom: () => 0.18, anchors };
}

function counterOf(t) {
  if (t >= T.apples) return { pill: 'お返し', num: '200', unit: '円', popAt: T.apples };
  if (t >= T.mikanGot) return { pill: 'お返し', num: '100', unit: '円', popAt: T.mikanGot };
  if (t >= T.moon) return null;
  if (t >= T.islDown1) return { pill: 'お返し', num: YEN_ISL, unit: '円', popAt: T.islDown1 };
  if (t >= T.aggYen) return { pill: 'お返し', num: YEN_AGG, unit: '円', popAt: T.aggYen };
  let c = null;
  for (const g of GIVES) if (t >= g.got) c = { pill: 'お返し', num: g.yen, unit: '円', popAt: Math.max(g.got, T.title) };
  return c;
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  for (const b of ui.el.bubbles) b.style.fontSize = '60px';
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>お返しのお返し</b>が<br>止まらない', { to: T.title });
    ui.header(t, 'お返しのお返しが止まらない', { from: T.title - 0.25 });
    const c = t >= T.title ? counterOf(t) : null; if (c) ui.counter(t, c);
    ui.bubble(t, [[T.bubble0, T.bubble1, 'おすそわけ']], main.anchors.tanaka(), main.cam, 0);
    ui.flash(t, T.aerial, { pre: 0.12, post: 0.3 });
    ui.flash(t, T.moon, { pre: 0.12, post: 0.3 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
