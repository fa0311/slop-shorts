// 081 体感時間くらべ（ぜんぶ5分）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 決まり：並ぶのは全部「実際は5分」。棒の長さ＝体感の長さ（5分 = 15、比例）。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

const { FPS, DUR, ROWS, rowY, RET, SHIFT, FLASH1, FLASH2, ARRIVE, LAP2, ROOM_TIP, LAP2_END, OCEAN_X } = TL;
export const meta = { title: '体感時間くらべ', duration: DUR, fps: FPS };

const ORANGE = 0xff8a1f, BG = 0x1b2238;
const VFOV = 30, TANH = Math.tan(VFOV / 2 * Math.PI / 180) * (W / H), TILT = 0.09;
const NAMES = ['朝の「あと5分」', '推しの配信の最後の5分', '昼休みの残り5分', '遅刻しそうな朝の5分', 'ふつうの5分',
  '電子レンジの前で待つ5分', '歯医者のいすの5分', '校長先生の「最後に1つだけ」の5分', '圏外のまま待つ5分', '上司の「ちょっといい？」の5分'];
const NUMS = ['0.5秒', '3秒', '10秒', '40秒', '5分', '20分', '2時間', '3日', '2週間', 'まだ終わっていない'];
const LEN = ROWS.map(r => r.plan[r.plan.length - 1][0]);

// ---------- 棒の先の位置（時刻だけから決まる） ----------
function tipAt(k, t) {
  const r = ROWS[k]; let tau = t - r.s; if (tau < 0) return -1;
  if (k === 9 && t >= FLASH1) return 1e6;
  let x0 = 0;
  for (const [x1, d, m] of r.plan) {
    if (tau < d) {
      const u = tau / d;
      if (m === 'a') return x0 + (x1 - x0) * u * u;
      if (m === 'g') return x0 * (x1 / x0) ** u;
      if (m === 'l') return x0 + (x1 - x0) * u;
      return x0 + (x1 - x0) * (1 - (1 - u) ** 3);
    }
    tau -= d; x0 = x1;
  }
  return x0;
}
// 2周目の棒（会議室の場面）の先
function lapTip(t) {
  if (t < ARRIVE) { const u = clamp((t - FLASH2) / (ARRIVE - FLASH2)); return lerp(-40, ROOM_TIP, 1 - (1 - u) ** 3); }
  return lerp(ROOM_TIP, LAP2_END, sstep(LAP2.from, LAP2.to, t));
}
// 棒の先が x を越える時刻（破片を飛ばす時刻）
function crossTime(k, x) { let a = ROWS[k].s, b = ROWS[k].done; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (tipAt(k, m) < x) a = m; else b = m; } return b; }

// ---------- カメラ ----------
const CW = 24.5;
function chart(k) {
  const lo = Math.max(0, k - 4), yc = (rowY(lo) + rowY(lo + 4)) / 2;
  return { cx: -3.5 + CW / 2, cy: yc - 100 / (W / CW), w: CW };
}
// 6行目から先の、棒の先を追う構図。B=対数で飛ぶ間、C=物の所に着く間
const FOL = {
  5: { C: [9, 9, 2.6, 2.6] },
  6: { B: [14, 1.5], C: [10, 9, 2.6, 2.6] },
  7: { B: [14, 1.5], C: [18, 13, 3.2, 2.6] },
  8: { B: [14, 1.5], C: [26, 11, 7, 2.8] },
  9: { B: [14, 1.5], C: [16, 16, 2.2, 2.2] },
};
function follow(k, t) {
  const r = ROWS[k], f = FOL[k], aEnd = r.s + r.plan[0][1];
  const cStart = f.B ? aEnd + r.plan[1][1] : aEnd;
  let w, off;
  if (f.B && t < cStart) [w, off] = f.B;
  else { const u = sstep(cStart, r.done, t); w = lerp(f.C[0], f.C[1], u); off = lerp(f.C[2], f.C[3], u); }
  if (r.hold) w *= 1 - 0.05 * sstep(r.done, r.hold, t);
  const ch = chart(k), b = sstep(r.s + 0.2, aEnd + 0.1, t);
  w = lerp(ch.w, w, b);
  const cy = lerp(ch.cy, rowY(k) - off, b), tip = tipAt(k, Math.min(t, r.hold ?? t));
  return { cx: Math.max(ch.cx, tip - 0.15 * w), cy, w };
}
function camAt(t) {
  if (t >= FLASH2) {
    const w = 14 * (1 - 0.04 * sstep(ARRIVE, LAP2.from, t));
    return { cx: Math.max(-8, lapTip(t) - 2.4), cy: rowY(9) - 2.3, w };
  }
  if (t < ROWS[5].s) {
    const a = chart(4), b = chart(5), e = sstep(SHIFT.from, SHIFT.to, t);
    return { cx: a.cx, cy: lerp(a.cy, b.cy, e), w: a.w * (1 - 0.03 * sstep(0, SHIFT.from, t)) };
  }
  let k = 5; while (k < 9 && t >= ROWS[k + 1].s) k++;
  const r = ROWS[k];
  if (!r.hold || t < r.hold) return follow(k, t);
  const a = follow(k, r.hold), b = chart(k + 1), e = sstep(r.hold, r.hold + RET, t);
  return { cx: Math.exp(lerp(Math.log(a.cx), Math.log(b.cx), e)), cy: lerp(a.cy, b.cy, e), w: lerp(a.w, b.w, e) };
}
// 今どの行の場面を見せているか
function curRow(t) { let k = -1; for (let i = 0; i < 10; i++) if (t >= ROWS[i].s) k = i; return k; }

// ---------- 小さな絵（棒の左） ----------
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const ICONS = [
  c => { // 目覚まし時計
    c.fillStyle = '#e8473a'; for (const s of [-1, 1]) { c.beginPath(); c.arc(128 + s * 62, 62, 30, 0, TAU); c.fill(); }
    c.fillStyle = '#555'; for (const s of [-1, 1]) c.fillRect(128 + s * 60 - 6, 200, 12, 40);
    c.fillStyle = '#e8473a'; c.beginPath(); c.arc(128, 140, 92, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 140, 72, 0, TAU); c.fill();
    c.strokeStyle = '#222'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 140); c.lineTo(128, 88); c.moveTo(128, 140); c.lineTo(168, 150); c.stroke();
  },
  c => { // スマホとハート
    c.fillStyle = '#222'; rr(c, 68, 18, 120, 220, 22); c.fill(); c.fillStyle = '#ff9ccf'; rr(c, 80, 38, 96, 176, 10); c.fill();
    c.fillStyle = '#e8204f'; c.beginPath(); c.moveTo(128, 170); c.bezierCurveTo(70, 130, 90, 80, 128, 110); c.bezierCurveTo(166, 80, 186, 130, 128, 170); c.fill();
  },
  c => { // 弁当
    c.fillStyle = '#7a2a1d'; rr(c, 20, 50, 216, 160, 18); c.fill(); c.fillStyle = '#fbfbf5'; rr(c, 34, 64, 110, 132, 10); c.fill();
    c.fillStyle = '#d7263d'; c.beginPath(); c.arc(89, 130, 18, 0, TAU); c.fill();
    c.fillStyle = '#ffd23f'; rr(c, 154, 66, 68, 50, 8); c.fill(); c.fillStyle = '#4caf50'; rr(c, 154, 126, 68, 68, 8); c.fill();
  },
  c => { // トースト
    c.fillStyle = '#b8742c'; c.beginPath(); c.moveTo(40, 230); c.lineTo(40, 110); c.arc(90, 100, 56, Math.PI, Math.PI * 1.5); c.lineTo(166, 44); c.arc(166, 100, 56, Math.PI * 1.5, 0); c.lineTo(216, 230); c.closePath(); c.fill();
    c.fillStyle = '#f4d58d'; c.beginPath(); c.moveTo(58, 214); c.lineTo(58, 112); c.arc(92, 104, 40, Math.PI, Math.PI * 1.5); c.lineTo(164, 64); c.arc(164, 104, 40, Math.PI * 1.5, 0); c.lineTo(198, 214); c.closePath(); c.fill();
  },
  c => { // 掛け時計
    c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 108, 0, TAU); c.fill(); c.strokeStyle = '#333'; c.lineWidth = 14; c.stroke();
    c.lineCap = 'round'; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 50); c.moveTo(128, 128); c.lineTo(180, 128); c.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.fillStyle = '#333'; c.beginPath(); c.arc(128 + 86 * Math.sin(a), 128 - 86 * Math.cos(a), 7, 0, TAU); c.fill(); }
  },
  c => { // 電子レンジ
    c.fillStyle = '#e6e6e6'; rr(c, 14, 50, 228, 156, 16); c.fill(); c.fillStyle = '#ffb347'; rr(c, 32, 70, 140, 116, 10); c.fill();
    c.fillStyle = '#444'; rr(c, 186, 70, 40, 116, 6); c.fill(); c.fillStyle = '#9be'; c.fillRect(192, 80, 28, 18);
  },
  c => { // 歯
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(60, 60); c.bezierCurveTo(60, 20, 110, 20, 128, 44); c.bezierCurveTo(146, 20, 196, 20, 196, 60);
    c.bezierCurveTo(200, 130, 180, 150, 176, 220); c.bezierCurveTo(170, 246, 146, 240, 140, 200); c.bezierCurveTo(134, 160, 122, 160, 116, 200);
    c.bezierCurveTo(110, 240, 86, 246, 80, 220); c.bezierCurveTo(76, 150, 56, 130, 60, 60); c.fill(); c.strokeStyle = '#7fb8d8'; c.lineWidth = 8; c.stroke();
  },
  c => { // マイク
    c.fillStyle = '#555'; rr(c, 92, 24, 72, 120, 36); c.fill(); c.fillStyle = '#888'; for (let i = 0; i < 4; i++) c.fillRect(96, 50 + i * 22, 64, 6);
    c.strokeStyle = '#ccc'; c.lineWidth = 12; c.beginPath(); c.arc(128, 110, 60, 0.15, Math.PI - 0.15); c.stroke();
    c.fillStyle = '#ccc'; c.fillRect(122, 168, 12, 50); c.fillRect(80, 214, 96, 14);
  },
  c => { // 圏外のスマホ
    c.fillStyle = '#222'; rr(c, 60, 18, 120, 220, 22); c.fill(); c.fillStyle = '#8fd3ff'; rr(c, 72, 38, 96, 176, 10); c.fill();
    c.fillStyle = '#999'; for (let i = 0; i < 4; i++) c.fillRect(84 + i * 18, 110 - i * 14, 12, 20 + i * 14);
    c.strokeStyle = '#e8204f'; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(176, 150); c.lineTo(230, 204); c.moveTo(230, 150); c.lineTo(176, 204); c.stroke();
  },
  c => { // 吹き出し
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(128, 110, 112, 84, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(70, 170); c.lineTo(46, 236); c.lineTo(120, 186); c.fill();
    c.fillStyle = '#333'; for (const x of [80, 128, 176]) { c.beginPath(); c.arc(x, 110, 15, 0, TAU); c.fill(); }
  },
];

// ---------- 場面の小物 ----------
const basic = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function box(w, h, d, mat, x, y, z, parent) { const m = mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; }
function skyTex(top, bottom) { return canvasTex(64, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); c.fillStyle = g; c.fillRect(0, 0, w, h); }); }
function sky(g, x, y, top, bottom) { const p = new THREE.Mesh(new THREE.PlaneGeometry(400, 160), new THREE.MeshBasicMaterial({ map: skyTex(top, bottom) })); p.position.set(x, y, -40); g.add(p); }
const tileTex = (base, line, n = 4, rep = [1, 1]) => canvasTex(256, 256, (c, w) => { c.fillStyle = base; c.fillRect(0, 0, w, w); c.strokeStyle = line; c.lineWidth = 5; for (let i = 0; i <= n; i++) { const p = i * w / n; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, w); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); } }, rep);
function figure(opts, x, y, z, ry, parent, s = 1) { const f = makeFigure(opts); f.g.position.set(x, y, z); f.g.rotation.y = ry; f.g.scale.setScalar(s); parent.add(f.g); return f; }

// 6行目：電子レンジの前で待つ人
function buildKitchen(X, y) {
  const g = new THREE.Group(), F = y - 4.6;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(36, 10), M(0xffffff, { map: tileTex('#f3eee2', '#d9d1bd', 4, [9, 2.5]) })); wall.position.set(X - 8, F + 5, -1.4); wall.receiveShadow = true; g.add(wall);
  box(36, 8, 5, M(0xb07a48, { map: tileTex('#b07a48', '#8e5e35', 2, [18, 4]) }), X - 8, F - 4, 1, g);
  box(4.2, 1.8, 1.8, M(0xf2f2ee), X - 0.4, F + 0.9, -0.4, g);
  box(4.4, 0.14, 2.0, M(0x4e4438), X - 0.4, F + 1.87, -0.4, g);
  for (const dx of [-1.05, 1.05]) box(1.9, 1.5, 0.05, M(0xe4e4de), X - 0.4 + dx, F + 0.9, 0.52, g);
  const mw = new THREE.Group(); mw.position.set(X - 0.6, F + 1.94, -0.4); g.add(mw);
  box(2.4, 1.4, 1.4, M(0xdedede, { roughness: 0.4 }), 0, 0.7, 0, mw);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.95), basic(0xffa040, 1.6)); glow.position.set(-0.3, 0.7, 0.71); mw.add(glow);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 20), basic(0x8a5520)); plate.position.set(-0.3, 0.45, 0.72); plate.scale.z = 0.05; mw.add(plate);
  box(0.55, 1.2, 0.05, M(0x3a3a3a), 0.82, 0.7, 0.71, mw);
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.18), basic(0x7cff9a, 1.3)); disp.position.set(0.82, 1.08, 0.74); mw.add(disp);
  for (const yy of [0.75, 0.5, 0.3]) box(0.3, 0.12, 0.05, M(0x9a9a9a), 0.82, yy, 0.75, mw);
  const p = figure({ shirt: 0x4caf7a, standing: true }, X - 3.6, F, 0.6, 1.0, g);
  p.eyes.forEach(e => e.scale.set(1, 0.35, 1));
  p.armR.rotation.x = -0.25; p.armL.rotation.x = -0.25;
  return { g, update(t) { p.inner.rotation.z = 0.035 * Math.sin(t * 2.2); p.head.rotation.y = 0.1 * Math.sin(t * 1.3); plate.rotation.y = t * 2; glow.material.color.setScalar(1).multiply(new THREE.Color(0xffa040)).multiplyScalar(1.45 + 0.15 * Math.sin(t * 9)); } };
}

// 7行目：歯医者のいす
function buildDentist(X, y) {
  const g = new THREE.Group(), F = y - 4.6;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(36, 10), M(0xd6eee8)); wall.position.set(X - 8, F + 5, -1.4); wall.receiveShadow = true; g.add(wall);
  box(36, 8, 5, M(0xdfe5ea, { map: tileTex('#dfe5ea', '#c3ccd4', 2, [18, 4]) }), X - 8, F - 4, 1, g);
  // いす
  const teal = M(0x2fa7bd, { roughness: 0.5 });
  const base = mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.9, 20), M(0xeeeeee)); base.position.set(X - 2.4, F + 0.45, 0); g.add(base);
  box(3.0, 0.35, 1.3, teal, X - 1.9, F + 1.05, 0, g);
  const back = box(0.4, 2.4, 1.3, teal, X - 3.75, F + 1.85, 0, g); back.rotation.z = 1.05;
  const pt = figure({ shirt: 0xf08a5d }, X - 3.0, F + 0.32, 0, Math.PI / 2 - 0.35, g);
  pt.stool.visible = false; pt.inner.rotation.x = -1.0;
  pt.mouth.scale.set(1.6, 2.8, 0.6);
  for (const dz of [-0.22, 0.22]) { const l = mesh(new THREE.CapsuleGeometry(0.17, 1.6, 6, 12), M(0x2b3140)); l.rotation.z = Math.PI / 2 - 0.12; l.position.set(X - 1.4, F + 1.45, dz); g.add(l); }
  // ライト
  box(0.15, 4.0, 0.15, M(0xcccccc, { metalness: 0.5 }), X + 0.6, F + 2.0, -1.0, g);
  const arm = box(3.4, 0.12, 0.12, M(0xcccccc, { metalness: 0.5 }), X - 1.1, F + 3.9, -0.5, g); arm.rotation.y = 0.3;
  box(1.1, 0.35, 0.7, M(0xf0f0f0), X - 2.8, F + 3.7, 0.1, g);
  const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), basic(0xfff6d8, 1.8)); lamp.rotation.x = Math.PI / 2; lamp.position.set(X - 2.8, F + 3.51, 0.1); g.add(lamp);
  // 歯科医
  const dr = figure({ shirt: 0xffffff, cap: 0x7fd0c8, standing: true }, X - 4.9, F, -0.9, 0.9, g);
  const mask = mesh(new THREE.SphereGeometry(0.34, 16, 10, 0, TAU, Math.PI / 2, Math.PI / 2), M(0x9fdde0)); mask.rotation.x = Math.PI / 2; mask.position.set(0, -0.15, 0.32); mask.scale.set(1, 0.5, 0.8); dr.head.add(mask);
  const mirror = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), M(0xbbbbbb, { metalness: 0.8 })); mirror.position.y = -1.2; dr.armR.add(mirror);
  // 道具の台
  box(1.2, 0.08, 0.8, M(0xcccccc, { metalness: 0.5 }), X - 6.6, F + 2.2, 0.3, g); box(0.1, 2.2, 0.1, M(0x999999), X - 6.6, F + 1.1, 0.3, g);
  return { g, update(t) { dr.armR.rotation.x = -1.3 + 0.18 * Math.sin(t * 6); pt.eyes.forEach(e => e.scale.setScalar(1.5 + 0.2 * Math.sin(t * 4))); pt.inner.rotation.z = 0.03 * Math.sin(t * 13); } };
}

// 8行目：校舎、朝礼の列、校長
function buildSchool(X, y, k) {
  const g = new THREE.Group(), F = y - 4.6;
  sky(g, X - 10, F + 10, '#5aa9f0', '#d8eeff');
  box(90, 6, 30, M(0xc9a36b, { roughness: 0.95 }), X - 10, F - 3, -6, g);
  // 遠くの木
  const tr = rng(8);
  for (let i = 0; i < 16; i++) { const tx = X - 30 + i * 3.2 + tr() * 1.5; const b = mesh(new THREE.SphereGeometry(1.4 + tr() * 0.6, 12, 10), M(0x3f8a43)); b.position.set(tx, F + 2.2, -14); g.add(b); box(0.3, 1.5, 0.3, M(0x6b4a2b), tx, F + 0.75, -14, g); }
  // 校舎（x = X-19〜X-11）
  const facade = canvasTex(512, 436, (c, w, h) => {
    c.fillStyle = '#efe4cc'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { c.fillStyle = '#5d8fc4'; c.fillRect(22 + i * 82, 40 + r * 132, 60, 72); c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(22 + i * 82, 40 + r * 132, 60, 72); }
    c.fillStyle = '#d8ccb2'; for (let r = 1; r < 3; r++) c.fillRect(0, r * 132 + 14, w, 10);
  });
  const cream = M(0xefe4cc);
  const bld = mesh(new THREE.BoxGeometry(8, 6.8, 3.2), [cream, cream, cream, cream, M(0xffffff, { map: facade }), cream]); bld.position.set(X - 15, F + 3.4, -0.4); g.add(bld);
  box(8.4, 0.3, 3.6, M(0x8b8f96), X - 15, F + 6.95, -0.4, g);
  box(2.2, 1.5, 2.4, cream, X - 15, F + 7.8, -0.6, g);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), basic(0xffffff)); face.position.set(X - 15, F + 7.8, 0.61); g.add(face);
  for (const [l, a] of [[0.4, 0], [0.3, 1.6]]) { const hnd = new THREE.Mesh(new THREE.PlaneGeometry(0.07, l), basic(0x222222)); hnd.geometry.translate(0, l / 2, 0); hnd.rotation.z = -a; hnd.position.set(X - 15, F + 7.8, 0.62); g.add(hnd); }
  // 突き抜けた穴（前面）
  const holeTex = canvasTex(128, 128, c => { c.fillStyle = '#3a3026'; c.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = i % 2 ? 40 : 60; c.lineTo(64 + r * Math.cos(a), 64 + r * Math.sin(a)); } c.fill(); });
  const holes = [X - 19, X - 11].map(hx => { const h = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), new THREE.MeshBasicMaterial({ map: holeTex, transparent: true })); h.position.set(hx + (hx < X - 15 ? 0.6 : -0.6), y, 1.21); g.add(h); return h; });
  const tIn = crossTime(k, X - 19), tOut = crossTime(k, X - 11);
  const dr = rng(5), chunks = Array.from({ length: 14 }, () => {
    const m = box(0.35 + dr() * 0.3, 0.3 + dr() * 0.2, 0.3, cream, 0, 0, 0, g);
    return { m, vx: 3 + dr() * 7, vy: dr() * 6 - 1, vz: dr() * 4 - 1, spin: dr() * 10 };
  });
  // 生徒 3列×6人。3人は倒れている
  const kids = [], kr = rng(21), fallen = new Set([4, 9, 15]);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) {
    const n = row * 6 + i, x = X - 9.6 + i * 1.45 + (kr() - 0.5) * 0.2, z = -1.6 + row * 1.5;
    const f = figure({ shirt: 0xf6f6f6, standing: true }, x, F, z, Math.PI / 2 - 0.55, g, 0.8);
    if (fallen.has(n)) { f.g.rotation.set(0, 0, Math.PI / 2 * (n % 2 ? 1 : -1)); f.g.position.y = F + 0.42; f.eyes.forEach(e => e.scale.set(1, 0.15, 1)); }
    kids.push({ f, ph: kr() * TAU, down: fallen.has(n) });
  }
  // 朝礼台と校長
  box(2.0, 0.6, 1.6, M(0x9aa3ad), X + 1.7, F + 0.3, -0.2, g);
  const pr = figure({ shirt: 0x5c6270, standing: true }, X + 1.7, F + 0.6, -0.2, -Math.PI / 2 + 0.55, g);
  const mic = mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.4, 10), M(0x222222)); mic.position.set(0, -1.0, 0.15); pr.armR.add(mic);
  pr.armR.rotation.x = -1.9;
  return {
    g, update(t) {
      holes[0].visible = t >= tIn; holes[1].visible = t >= tOut;
      chunks.forEach((c, i) => {
        const tau = t - tOut; if (tau < 0) { c.m.scale.setScalar(0); return; }
        c.m.scale.setScalar(1);
        c.m.position.set(X - 11 + c.vx * tau, Math.max(F + 0.2, y + c.vy * tau - 9 * tau * tau), c.vz * tau);
        c.m.rotation.set(c.spin * tau, c.spin * tau * 0.7, 0);
      });
      kids.forEach(({ f, ph, down }) => { if (!down) f.inner.rotation.z = 0.05 * Math.sin(t * 2.5 + ph); });
      pr.mouth.scale.set(1, 0.5 + 1.6 * Math.abs(Math.sin(t * 8)), 0.4);
      pr.armL.rotation.x = -0.6 + 0.4 * Math.sin(t * 3);
    },
  };
}

// 9行目：街を越えて山、山頂でスマホを掲げる人
function buildMountain(X, y) {
  const g = new THREE.Group(), ax = X - 1.5, ay = y - 4.4, H0 = 15, R0 = 14, base = ay - H0;
  sky(g, X - 20, ay, '#4f9de8', '#cfe9ff');
  box(160, 6, 40, M(0x7f9a6a, { roughness: 0.95 }), X - 40, base - 3, -8, g);
  const mt = mesh(new THREE.ConeGeometry(R0, H0, 9, 1), M(0x6f7f5e, { flatShading: true, roughness: 0.9 })); mt.position.set(ax, base + H0 / 2, -2); g.add(mt);
  const hs = 4.3, snow = mesh(new THREE.ConeGeometry(R0 * hs / H0 + 0.05, hs, 9, 1), M(0xffffff, { flatShading: true })); snow.position.set(ax, ay - hs / 2 + 0.02, -2); g.add(snow);
  // 遠くの山
  for (const [dx, s] of [[-18, 0.8], [12, 0.9]]) { const m2 = mesh(new THREE.ConeGeometry(R0 * s, H0 * s, 8, 1), M(0x8597a8, { flatShading: true })); m2.position.set(ax + dx, base + H0 * s / 2, -18); g.add(m2); }
  // 街
  const win = canvasTex(128, 256, c => { c.fillStyle = '#7b8796'; c.fillRect(0, 0, 128, 256); c.fillStyle = '#ffe9a8'; for (let r = 0; r < 8; r++) for (let i = 0; i < 3; i++) if ((r * 3 + i) % 4) c.fillRect(14 + i * 40, 12 + r * 31, 22, 18); }, [1, 2]);
  const br = rng(3); let bx = X - 64;
  while (bx < X - 17) {
    const w = 2.2 + br() * 2.2, h = 4 + br() * 9, z = -3 + br() * 3.5, col = [0xb9c4d2, 0xd6c7b0, 0x9fb0c4, 0xe0e0e0][Math.floor(br() * 4)];
    box(w, h, 2.4, M(col, { map: win }), bx + w / 2, base + h / 2, z, g); bx += w + 0.3 + br() * 0.8;
  }
  const p = figure({ shirt: 0xe0503c, standing: true }, ax, ay - 0.2, -0.1, 0.25, g);
  p.armR.rotation.x = -2.9; p.head.rotation.x = -0.35;
  const scr = canvasTex(128, 224, c => { c.fillStyle = '#1d2a3a'; c.fillRect(0, 0, 128, 224); c.fillStyle = '#777'; for (let i = 0; i < 4; i++) c.fillRect(16 + i * 18, 70 - i * 12, 12, 16 + i * 12); c.strokeStyle = '#ff3b5c'; c.lineWidth = 12; c.beginPath(); c.moveTo(90, 40); c.lineTo(118, 70); c.moveTo(118, 40); c.lineTo(90, 70); c.stroke(); });
  const phone = mesh(new THREE.BoxGeometry(0.36, 0.64, 0.06), [M(0x222222), M(0x222222), M(0x222222), M(0x222222), new THREE.MeshBasicMaterial({ map: scr }), M(0x222222)]);
  phone.position.set(0, -1.15, 0.1); phone.rotation.x = Math.PI / 2 - 0.3; phone.rotation.z = 0; p.armR.add(phone);
  return { g, update(t) { p.armR.rotation.z = 0.18 * Math.sin(t * 4.5); p.inner.rotation.z = 0.04 * Math.sin(t * 2.3); } };
}

// 10行目：海
function buildOcean(X, y) {
  const g = new THREE.Group(), F = y - 4.2;
  sky(g, X + 30, F + 10, '#3f8fe0', '#e3f3ff');
  const wav = canvasTex(256, 256, c => { c.fillStyle = '#1f6fb5'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#5fa6e0'; c.lineWidth = 6; for (let r = 0; r < 4; r++) { c.beginPath(); for (let x = 0; x <= 256; x += 8) c.lineTo(x, 32 + r * 64 + 10 * Math.sin(x / 256 * TAU * 2 + r)); c.stroke(); } }, [40, 6]);
  box(300, 6, 60, M(0x1f6fb5, { map: wav, roughness: 0.3 }), X + 40, F - 3, -20, g);
  // 船と島
  const ship = new THREE.Group(); ship.position.set(X + 46, F, -3); g.add(ship);
  box(5, 1.2, 1.6, M(0xc23b3b), 0, 0.3, 0, ship); box(3, 1.0, 1.3, M(0xffffff), -0.4, 1.4, 0, ship); box(0.6, 1.2, 0.6, M(0x333333), 0.6, 2.4, 0, ship);
  const isl = mesh(new THREE.SphereGeometry(4, 16, 10, 0, TAU, 0, Math.PI / 2), M(0x4f9a4a)); isl.scale.y = 0.5; isl.position.set(X + 20, F, -16); g.add(isl);
  return { g, update() { } };
}

// 10行目の最後：会議室
function buildRoom(y) {
  const g = new THREE.Group(), F = y - 4.6;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(24, 9.4), M(0xe9e2d0)); wall.position.set(-13, F + 4.7, -1.4); wall.receiveShadow = true; g.add(wall);
  box(24, 0.9, 0.1, M(0xb59a74), -13, F + 0.45, -1.35, g);
  box(26, 8, 6, M(0x7d8794, { roughness: 0.95 }), -13, F - 4, 1, g);
  const winM = basic(0x1c2c5a); const wn = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), winM); wn.position.set(-4.6, F + 2.5, -1.35); g.add(wn);
  box(2.8, 0.15, 0.2, M(0xffffff), -4.6, F + 1.35, -1.3, g); box(0.12, 2.4, 0.15, M(0xffffff), -4.6, F + 2.5, -1.3, g);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), basic(0xfff2b0, 1.3)); moon.position.set(-4.0, F + 3.1, -1.33); g.add(moon);
  // 机
  const wood = M(0x8a6a4a);
  box(3.6, 0.16, 1.8, wood, -10.4, F + 1.35, 0.2, g);
  for (const [dx, dz] of [[-1.6, -0.7], [1.6, -0.7], [-1.6, 1.1], [1.6, 1.1]]) box(0.12, 1.3, 0.12, wood, -10.4 + dx, F + 0.65, 0.2 + dz, g);
  box(0.8, 0.05, 1.0, M(0xffffff), -10.0, F + 1.46, 0.3, g); box(0.25, 0.3, 0.25, M(0xffffff), -11.2, F + 1.58, 0.5, g);
  // 上司（紺・ネクタイ）と部下（水色）
  const boss = figure({ shirt: 0x2d3446 }, -12.9, F, 0.2, 1.05, g);
  const tie = mesh(new THREE.BoxGeometry(0.16, 0.55, 0.05), M(0xc8202f)); tie.position.set(0, 1.7, 0.49); boss.inner.add(tie);
  const sub = figure({ shirt: 0x7cc4ec }, -7.9, F, 0.2, -1.05, g);
  sub.eyes.forEach(e => e.scale.set(1, 0.3, 1)); sub.inner.rotation.x = 0.18;
  const sweat = mesh(new THREE.SphereGeometry(0.12, 12, 10), M(0x9fdcff, { roughness: 0.1 })); sweat.scale.y = 1.5; sweat.position.set(0.45, 0.25, 0.3); sub.head.add(sweat);
  // 鉢植え
  const pot = mesh(new THREE.CylinderGeometry(0.4, 0.3, 0.8, 16), M(0xb5653a)); pot.position.set(-2.9, F + 0.4, 0.3); g.add(pot);
  const leaf = mesh(new THREE.SphereGeometry(0.75, 12, 10), M(0x3f8a43)); leaf.position.set(-2.9, F + 1.5, 0.3); g.add(leaf);
  return {
    g, update(t) {
      boss.mouth.scale.set(1, 0.5 + 1.5 * Math.abs(Math.sin(t * 7)), 0.4);
      boss.armR.rotation.x = -0.9 + 0.35 * Math.sin(t * 3.5); boss.head.rotation.z = 0.08 * Math.sin(t * 3.5);
      sweat.position.y = 0.25 - 0.3 * ((t * 0.8) % 1);
      sub.head.rotation.x = 0.1 + 0.05 * Math.sin(t * 2);
    },
  };
}

// ---------- グラフの場面 ----------
function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(BG);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 0.5, 4000);
  const sun = lights(scene, stage, { amb: 0.65, sun: 1.5, range: 16 }); scene.add(sun.target);
  // 方眼（カメラに付いて、目の位置でそろえて動く）
  const CELL = 1.95, NC = 72;
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(CELL * NC, CELL * NC), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, c => { c.fillStyle = '#1b2238'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#2b3658'; c.fillRect(0, 0, 128, 4); c.fillRect(0, 0, 4, 128); }, [NC, NC]) }));
  grid.position.z = -1.5; scene.add(grid);
  // 縦軸（棒の始まり）
  const axis = box(0.12, 60, 0.12, basic(0x8a96b8), -0.12, -18, 0, scene);

  const barGeo = new THREE.BoxGeometry(1, 1, 0.6); barGeo.translate(0.5, 0, 0);
  const barM = M(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.35, roughness: 0.45 }), whiteM = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.45 });
  const bars = ROWS.map((r, k) => { const b = mesh(barGeo, k === 4 ? whiteM : barM); b.position.set(0, rowY(k), 0); scene.add(b); return b; });
  const dot = mesh(new THREE.SphereGeometry(0.16, 20, 14), barM); dot.position.set(0.16, rowY(0), 0); scene.add(dot);
  const icons = ICONS.map((fn, k) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, c => fn(c)), transparent: true })); p.position.set(-2.0, rowY(k), 0.05); scene.add(p); return p; });
  // 2周目の棒（会議室の場面だけ）
  const lap = mesh(barGeo, barM), lapEdge = mesh(barGeo, M(0x7a3300)); lap.position.set(-300, rowY(9), 0.25); lapEdge.position.set(-300, rowY(9), 0.15); lapEdge.scale.y = 1.16; scene.add(lap, lapEdge);

  const scenes = { 5: buildKitchen(LEN[5], rowY(5)), 6: buildDentist(LEN[6], rowY(6)), 7: buildSchool(LEN[7], rowY(7), 7), 8: buildMountain(LEN[8], rowY(8)), 9: buildOcean(OCEAN_X, rowY(9)) };
  Object.values(scenes).forEach(s => scene.add(s.g));
  const room = buildRoom(rowY(9)); scene.add(room.g);

  let view = null;
  function update(t) {
    const k = curRow(t), final = t >= FLASH2;
    ROWS.forEach((r, i) => {
      const L = tipAt(i, t), on = L >= 0;
      bars[i].visible = on && i > 0; bars[i].scale.x = Math.max(L, 0.04);
      icons[i].scale.setScalar(on ? Math.min(1, (t - r.s) / 0.12) : 0);
    });
    dot.scale.setScalar(t >= ROWS[0].s ? sstep(ROWS[0].s, ROWS[0].s + 0.08, t) : 0);
    lap.visible = lapEdge.visible = final;
    const lt = lapTip(t); lap.scale.x = lapEdge.scale.x = lt + 300;
    for (const [i, s] of Object.entries(scenes)) {
      const r = ROWS[i], end = r.hold ? r.hold + RET : FLASH1;
      s.g.visible = k === +i && t < end && t >= r.s + 0.3; if (s.g.visible) s.update(t);
    }
    room.g.visible = final; if (final) room.update(t);
    // 方眼は、物のある場所に着いている間は消す
    let hide = false;
    if (k >= 5 && !final) { const r = ROWS[k], cS = r.done - r.plan[r.plan.length - 1][1]; hide = t >= cS && t < (r.hold ?? FLASH1); }
    grid.visible = !hide;
    // カメラ
    view = camAt(t);
    const dist = view.w / (2 * TANH);
    cam.position.set(view.cx, view.cy + dist * Math.sin(TILT), dist * Math.cos(TILT)); cam.lookAt(view.cx, view.cy, 0);
    cam.near = dist * 0.05; cam.far = dist * 6 + 200; cam.updateProjectionMatrix();
    grid.position.x = Math.round(view.cx / CELL) * CELL; grid.position.y = Math.round(view.cy / CELL) * CELL;
    sun.position.set(view.cx + 8, view.cy + 16, 14); sun.target.position.set(view.cx, view.cy, 0);
    const rg = view.w * 0.9; Object.assign(sun.shadow.camera, { left: -rg, right: rg, top: rg, bottom: -rg, far: 80 }); sun.shadow.camera.updateProjectionMatrix();
  }
  const fast = t => {
    for (let k = 6; k <= 9; k++) { const r = ROWS[k], a = r.s + r.plan[0][1]; if (t > a - 0.1 && t < a + r.plan[1][1] + 0.15) return 32; }
    for (let k = 5; k <= 8; k++) { const h = ROWS[k].hold; if (t > h && t < h + RET) return 24; }
    return 8;
  };
  return { scene, cam, update, samples: fast, bloom: () => 0.22, view: () => view };
}

// ---------- 地球を1周 ----------
const RING_R = 11.6, TUB = 256, RAD = 12;
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 1, 2000);
  lights(scene, stage, { amb: 0.5, sun: 1.6, pos: [30, 20, 40], range: 20 });
  scene.add(makeStars(1500, 9, 600));
  const earth = makeEarth(V3(0.6, 0.4, 1).normalize()); scene.add(earth.g);
  const ring = new THREE.Group(); ring.rotation.set(0.42, 0, -0.08); scene.add(ring);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU; return V3(RING_R * Math.sin(a), RING_R * Math.cos(a), 0); }), true);
  const geo = new THREE.TubeGeometry(curve, TUB, 0.6, RAD, true);
  const tube = mesh(geo, M(ORANGE, { emissive: ORANGE, emissiveIntensity: 0.5, roughness: 0.4 }), false); ring.add(tube);
  const cap = mesh(new THREE.SphereGeometry(0.6, 20, 14), tube.material, false); ring.add(cap);
  function update(t) {
    const u = sstep(FLASH1 + 0.05, FLASH2 - 0.1, t), a = u * TAU;
    geo.setDrawRange(0, Math.max(1, Math.floor(u * TUB)) * RAD * 6);
    cap.position.set(RING_R * Math.sin(a), RING_R * Math.cos(a), 0);
    earth.g.rotation.y = t * 0.4; earth.u.ct.value = t * 0.05;
    const d = 98 - 6 * sstep(FLASH1, FLASH2, t);
    cam.position.set(0, 4, d); cam.lookAt(0, 0.5, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35 };
}

// ---------- 自前の文字：名前（棒の上）と体感の数字（右端） ----------
function createLabels() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const names = NAMES.map(n => { const e = mk('font-size:56px;-webkit-text-stroke:12px #000;transform-origin:0 100%;text-align:left'); e.textContent = n; return e; });
  const nums = NUMS.map(n => { const e = mk('font-size:84px;color:#ffe033;-webkit-text-stroke:16px #000;transform-origin:0 50%;text-align:left'); e.textContent = n; return e; });
  const proj = (x, y, cam) => { const p = V3(x, y, 0.3).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  return function draw(t, main) {
    const cam = main.cam, earth = t >= FLASH1 && t < FLASH2, final = t >= FLASH2;
    ROWS.forEach((r, k) => {
      const ne = names[k], nu = nums[k];
      ne.style.opacity = 0; nu.style.opacity = 0;
      if (earth || t < r.s || (final && k !== 9)) return;
      const tip = k === 9 && final ? lapTip(t) : k === 0 ? 0.32 : Math.max(tipAt(k, t), 0.04);
      const [tx, ty] = proj(tip, rowY(k), cam), [, top] = proj(0, rowY(k) + 0.5, cam), [sx] = proj(-3.0, rowY(k), cam);
      if (tx < 0 || ty < -100 || ty > H + 100) return;
      ne.style.left = Math.max(sx, 24) + 'px'; ne.style.top = (top - 12 - 66) + 'px'; ne.style.opacity = 1;
      ne.style.transform = `scale(${pop(t - r.s)})`;
      const shown = k === 9 ? (final && t >= ARRIVE) : t >= r.done;
      if (shown) {
        const at = k === 9 ? ARRIVE : r.done, wpx = nu.offsetWidth;
        nu.style.left = Math.min(tx + 22, W - 24 - wpx) + 'px'; nu.style.top = (ty - 49) + 'px'; nu.style.opacity = 1;
        nu.style.transform = `scale(${pop(t - at)})`;
      }
    });
  };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), earth = buildEarth(stage), labels = createLabels();
  function frame(t) {
    if (t >= FLASH1 && t < FLASH2) stage.draw(earth, t, FPS); else stage.draw(main, t, FPS);
    labels(t, main);
    ui.title(t, '<b>体感時間</b>くらべ<br>ぜんぶ5分', TL.TITLE);
    ui.header(t, '体感時間くらべ／ぜんぶ5分', TL.HEADER);
    ui.flash(t, FLASH1, { pre: 0.08, post: 0.3 }); ui.flash(t, FLASH2, { pre: 0.08, post: 0.3 });
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
