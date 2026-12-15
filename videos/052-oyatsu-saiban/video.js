// 052 【裁判】冷蔵庫のアイスを食べたのは誰だ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '【裁判】冷蔵庫のアイスを食べたのは誰だ', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const rbox = (w, h, d, r, mat) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
const sph = (r, mat, sh = true) => mesh(new THREE.SphereGeometry(r, 24, 16), mat, sh);

// 位置
const JUDGE = V3(0, 0.65, -3.2), PROS = V3(-1.75, 0, -0.2), DEF = V3(1.75, -0.62, -0.35);
const KOTATSU = V3(1.75, 0, 0.15), STAND = V3(0, 0, 1.3), STAND_TOP = 1.0;
const TV = V3(2.4, 2.55, -4.12), TV_W = 2.1, TV_H = 1.18;
const PROS_ROT = 0.35, DEF_ROT = -0.35;
const GALLERY_Z = 3.6, PLUSH_X = [-1.95, -0.75, 0.75, 1.95];
const GAVEL_REST = -0.785;

// ============ 絵柄 ============
const wallTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#efe3cc'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { g.fillStyle = '#e4d4b6'; g.fillRect(x, 0, 10, h); }
}, [6, 3]);
const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  const r = rng(52);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) {
    const v = 140 + r() * 30; g.fillStyle = `rgb(${v},${v * 0.68},${v * 0.42})`;
    const off = (i % 2) * 64; g.fillRect(j * 128 + off - 128, i * 64, 128, 64); g.fillRect(j * 128 + off, i * 64, 128, 64);
    g.fillStyle = 'rgba(60,35,15,0.5)'; g.fillRect(0, i * 64, w, 2); g.fillRect(j * 128 + off, i * 64, 2, 64);
  }
}, [4, 4]);
const rugTex = () => canvasTex(512, 400, (g, w, h) => {
  g.fillStyle = '#3d5a80'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f1ead8'; g.lineWidth = 14; g.strokeRect(24, 24, w - 48, h - 48);
  g.lineWidth = 5; g.strokeRect(50, 50, w - 100, h - 100);
});
const plaidTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#d9662b'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(120,30,10,0.45)';
  for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 20, 0, 18, h); g.fillRect(0, i * 64 + 20, w, 18); }
  g.fillStyle = 'rgba(255,230,180,0.5)';
  for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 50, 0, 4, h); g.fillRect(0, i * 64 + 50, w, 4); }
}, [2, 2]);
const placardTex = n => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  g.fillStyle = '#1a1a1a'; g.font = 'bold 150px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(`証拠${n}`, w / 2, h / 2 + 6);
});
const labelTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#2a1a08'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f5d76e'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#f5d76e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 92px serif'; g.fillText('PREMIUM', w / 2, h / 2 - 30);
  g.font = 'bold 48px serif'; g.fillText('ICE CREAM', w / 2, h / 2 + 58);
});

// ============ 人物 ============
// カツラ：白い半球＋両横に3段×2列の巻き毛（防犯カメラの人影と同じ形）
export const CURL_ROWS = [0.0, -0.22, -0.44], CURL_X = 0.58, CURL_R = 0.15;
function addWig(head) {
  const white = M(0xf3f0e8, { roughness: 0.85 });
  const dome = mesh(new THREE.SphereGeometry(0.6, 32, 16, 0, TAU, 0, Math.PI * 0.5), white); dome.position.y = 0.16; head.add(dome);
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.2; const c = sph(0.13, white); c.position.set(Math.sin(a) * 0.5, 0.5, Math.cos(a) * 0.12 - 0.05); head.add(c); }
  for (const s of [-1, 1]) for (const y of CURL_ROWS) for (const z of [0.12, -0.18]) {
    const c = mesh(new THREE.CylinderGeometry(CURL_R, CURL_R, 0.3, 20), white); c.rotation.x = Math.PI / 2;
    c.position.set(s * CURL_X, y, z); c.scale.set(1, 1, 1); head.add(c);
  }
}
function makeJudge() {
  const f = makeFigure({ shirt: 0x1c1c22, standing: true });
  addWig(f.head);
  const jabot = box(0.32, 0.28, 0.08, M(0xffffff, { roughness: 0.7 }), false); jabot.position.set(0, 1.98, 0.46); f.inner.add(jabot);
  // 口の横のアイス
  const cream = M(0xfff6e2, { roughness: 0.35 });
  const ice = sph(0.07, cream, false); ice.position.set(0.2, -0.18, 0.48); f.head.add(ice);
  const drip = sph(0.04, cream, false); drip.scale.set(1, 1.6, 1); drip.position.set(0.21, -0.27, 0.46); f.head.add(drip);
  // 木づち
  const wood = M(0x7a4a24, { roughness: 0.5 });
  const handle = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 10), wood); handle.position.y = -0.95; handle.rotation.x = 0; f.armR.add(handle);
  const gh = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.3, 20), wood); gh.position.set(0, -1.05, 0); gh.rotation.x = -GAVEL_REST; f.armR.add(gh);
  for (const y of [-0.1, 0.1]) { const b = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 20), M(0xd4a52a, { metalness: 0.7, roughness: 0.3 })); b.position.y = y; gh.add(b); }
  f.g.position.copy(JUDGE);
  return f;
}
function makeSister() {
  const f = makeFigure({ shirt: 0x23315e, standing: true });
  const hairM = M(0x2a1a12, { roughness: 0.8 });
  const cap = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, TAU, 0, Math.PI * 0.55), hairM, false); cap.rotation.x = -0.35; f.head.add(cap);
  const back = rbox(1.0, 1.1, 0.25, 0.1, hairM); back.position.set(0, -0.35, -0.38); f.head.add(back);
  const collar = box(0.5, 0.12, 0.1, M(0xffffff), false); collar.position.set(0, 2.03, 0.45); f.inner.add(collar);
  f.g.scale.setScalar(0.95); f.g.position.copy(PROS); f.g.rotation.y = PROS_ROT;
  return f;
}
function makeBrother() {
  const f = makeFigure({ shirt: 0x49a84a });
  f.stool.visible = false;
  const cap = mesh(new THREE.SphereGeometry(0.57, 32, 16, 0, TAU, 0, Math.PI * 0.45), M(0x5a3a22, { roughness: 0.8 }), false); cap.rotation.x = -0.3; f.head.add(cap);
  f.g.scale.setScalar(0.88); f.g.position.copy(DEF); f.g.rotation.y = DEF_ROT;
  return f;
}
// ぬいぐるみ：くまとうさぎ。法廷（−z）を向く
function makePlush(kind) {
  const g = new THREE.Group(), head = new THREE.Group(); head.position.y = 0.92; g.add(head);
  const fur = M(kind === 'bear' ? 0xa0703c : 0xf2ece4, { roughness: 1 }), light = M(kind === 'bear' ? 0xe2c39a : 0xffd6dc, { roughness: 1 });
  const eye = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const body = sph(0.36, fur); body.scale.set(1, 1.05, 0.9); body.position.y = 0.38; g.add(body);
  const belly = sph(0.22, light, false); belly.scale.set(1, 1.1, 0.5); belly.position.set(0, 0.36, 0.26); g.add(belly);
  for (const s of [-1, 1]) { const a = sph(0.12, fur); a.scale.set(1, 1.6, 1); a.position.set(s * 0.36, 0.45, 0.1); g.add(a); const l = sph(0.13, fur); l.position.set(s * 0.18, 0.08, 0.28); g.add(l); }
  head.add(sph(0.3, fur));
  if (kind === 'bear') for (const s of [-1, 1]) { const e = sph(0.11, fur); e.position.set(s * 0.22, 0.23, 0); head.add(e); const ei = sph(0.06, light, false); ei.position.set(s * 0.22, 0.23, 0.07); head.add(ei); }
  else for (const s of [-1, 1]) { const e = mesh(new THREE.CapsuleGeometry(0.07, 0.36, 6, 12), fur); e.position.set(s * 0.12, 0.45, -0.02); e.rotation.z = -s * 0.15; head.add(e); const ei = mesh(new THREE.CapsuleGeometry(0.035, 0.3, 6, 10), light, false); ei.position.set(s * 0.12, 0.45, 0.04); ei.rotation.z = -s * 0.15; head.add(ei); }
  const snout = sph(0.12, light, false); snout.scale.set(1, 0.8, 0.7); snout.position.set(0, -0.08, 0.25); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), eye); nose.position.set(0, -0.03, 0.34); head.add(nose);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), eye); e.position.set(s * 0.11, 0.06, 0.27); head.add(e); }
  return { g, head };
}

// ============ 証拠 ============
function makeGoldBox() {
  const g = new THREE.Group(), gold = M(0xd4a52a, { metalness: 0.85, roughness: 0.28 }), inside = M(0x3a2410, { roughness: 0.9 });
  const Wd = 0.9, Hh = 0.42, D = 0.6, th = 0.03;
  const bottom = box(Wd, th, D, inside); bottom.position.y = th / 2; g.add(bottom);
  for (const [w, d, x, z] of [[Wd, th, 0, D / 2], [Wd, th, 0, -D / 2], [th, D, Wd / 2, 0], [th, D, -Wd / 2, 0]]) { const s = box(w, Hh, d, gold); s.position.set(x, Hh / 2, z); g.add(s); }
  const inner = box(Wd - 0.08, 0.01, D - 0.08, inside, false); inner.position.y = th + 0.005; g.add(inner);
  const label = mesh(new THREE.PlaneGeometry(0.7, 0.32), M(0xffffff, { map: labelTex(), roughness: 0.5 }), false); label.position.set(0, Hh / 2, D / 2 + th / 2 + 0.003); g.add(label);
  // ふた：後ろの辺を軸に開いて倒れている
  const hinge = new THREE.Group(); hinge.position.set(0, Hh, -D / 2); g.add(hinge);
  const lid = box(Wd + 0.04, 0.05, D + 0.04, gold); lid.position.set(0, 0.025, D / 2); hinge.add(lid);
  hinge.rotation.x = -1.95;
  // 空の紙カップの跡（底の白い輪）
  const ring = mesh(new THREE.TorusGeometry(0.16, 0.015, 8, 32), M(0xf2ead8), false); ring.rotation.x = Math.PI / 2; ring.position.set(0.15, th + 0.02, 0.05); g.add(ring);
  return g;
}
function makeSpoon() {
  const g = new THREE.Group(), steel = M(0xdfe3e8, { metalness: 0.9, roughness: 0.2 });
  const handle = rbox(0.62, 0.04, 0.09, 0.02, steel); handle.position.set(0.36, 0.05, 0); handle.rotation.z = 0.08; g.add(handle);
  const bowl = sph(0.15, steel); bowl.scale.set(1.35, 0.3, 1); bowl.position.set(-0.08, 0.05, 0); g.add(bowl);
  const cream = M(0xfff6e2, { roughness: 0.4 });
  const blob = mesh(new THREE.SphereGeometry(0.12, 24, 12, 0, TAU, 0, Math.PI / 2), cream); blob.scale.set(1.1, 0.8, 0.9); blob.position.set(-0.08, 0.08, 0); g.add(blob);
  const drop = sph(0.04, cream, false); drop.position.set(0.12, 0.08, 0.03); g.add(drop);
  return g;
}

// ============ 防犯カメラの映像 ============
const CW = 640, CH = 360;
export const SIL = { x0: 40, x1: 300, headY: 112, R: 34 };   // 人影（canvas 座標）
function drawCCTV(g, t) {
  const tau = t - T.walkFrom;
  const open = sstep(T.door, T.door + 0.35, t);
  const r = rng(1000 + Math.floor(t * 15));
  // 台所の背景（夜の灰色）。テレビの真ん中（x 150〜490）に要る物を寄せる
  g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, CW, CH);
  g.fillStyle = '#3a3a3a'; g.fillRect(0, 260, CW, 100);              // 床
  g.fillStyle = '#5a5a5a'; g.fillRect(0, 180, 250, 80);              // 流し台
  g.fillStyle = '#666'; g.fillRect(0, 175, 250, 10);
  g.fillStyle = '#525252'; g.fillRect(20, 30, 220, 80);              // つり戸棚
  g.strokeStyle = '#3e3e3e'; g.lineWidth = 3; for (const x of [20, 130, 240]) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 110); g.stroke(); }
  const FX = 370, FW = 115, FT = 30, FM = 135;
  // 冷凍室からの光
  if (open > 0) {
    const gr = g.createRadialGradient(FX + FW / 2, 85, 10, FX + FW / 2, 85, 300);
    gr.addColorStop(0, `rgba(255,255,255,${0.75 * open})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  }
  // 冷蔵庫（上が冷凍室）
  g.fillStyle = '#8a8a8a'; g.fillRect(FX, FT, FW, 310);
  g.fillStyle = '#6e6e6e'; g.fillRect(FX, FM, FW, 4);
  g.fillStyle = '#555'; g.fillRect(FX + 10, FM + 20, 8, 60);
  if (open > 0) {
    const v = 200 + 55 * open; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(FX + 5, FT + 5, FW - 10, FM - FT - 8);
    // 開いた扉（右の蝶番から手前へ、細くなる）
    const R0 = FX + FW, wdt = FW * (1 - 0.75 * open);
    g.fillStyle = '#a4a4a4'; g.beginPath(); g.moveTo(R0, FT); g.lineTo(R0 + 25 * open, FT - 12 * open); g.lineTo(R0 + 25 * open, FM + 12 * open); g.lineTo(R0, FM); g.closePath(); g.fill();
    if (open < 1) { g.fillStyle = '#8a8a8a'; g.fillRect(R0 - wdt, FT, wdt, FM - FT); }
  } else { g.fillStyle = '#555'; g.fillRect(FX + 10, 60, 8, 50); }
  // 人影：丸い頭＋両横に3段の巻き毛（カツラと同じ形）
  if (tau >= 0) {
    const k = sstep(0, T.walkTo - T.walkFrom, tau), x = lerp(SIL.x0, SIL.x1, k);
    const bob = 4 * Math.abs(Math.sin(TAU * 2 * tau)) * (1 - k), R = SIL.R, hy = SIL.headY - bob;
    g.fillStyle = '#0c0c0c';
    g.beginPath(); g.moveTo(x - 58, 345); g.lineTo(x - 50, hy + 62); g.quadraticCurveTo(x, hy + 30, x + 50, hy + 62); g.lineTo(x + 58, 345); g.closePath(); g.fill();
    g.beginPath(); g.arc(x, hy, R, 0, TAU); g.fill();
    g.beginPath(); g.arc(x, hy - 0.05 * R, R * 1.11, Math.PI, TAU); g.fill();
    for (const s of [-1, 1]) for (const y of CURL_ROWS) { g.beginPath(); g.arc(x + s * CURL_X / 0.54 * R, hy - y / 0.54 * R, CURL_R / 0.54 * R, 0, TAU); g.fill(); }
    // 伸ばした腕（冷凍室へ）
    if (open > 0) { g.lineWidth = 18; g.lineCap = 'round'; g.strokeStyle = '#0c0c0c'; g.beginPath(); g.moveTo(x + 42, hy + 75); g.lineTo(x + 42 + 45 * open, hy + 20); g.stroke(); }
  }
  // 走査線・ちらつき・粒
  g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < CH; y += 4) g.fillRect(0, y, CW, 2);
  for (let i = 0; i < 300; i++) { const v = Math.floor(r() * 255); g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(r() * CW, r() * CH, 2, 2); }
  g.fillStyle = `rgba(255,255,255,${0.04 * r()})`; g.fillRect(0, 0, CW, CH);
  g.font = 'bold 30px "Noto Sans CJK JP"'; g.textBaseline = 'top';
  g.fillStyle = Math.floor(t * 2) % 2 ? '#ff3030' : '#aa2020'; g.fillText('● REC', 18, 14);
  g.fillStyle = '#ffffff'; g.textAlign = 'right'; g.fillText('CAM1 台所', CW - 18, 14); g.textAlign = 'left';
}
// canvas の点を、テレビの画面の上の位置へ
const tvPoint = (px, py) => V3(TV.x - TV_W / 2 + px / CW * TV_W, TV.y + TV_H / 2 - py / CH * TV_H, TV.z);

// ============ 部屋 ============
const shotAt = t => TL.SHOTS.find(s => t >= s[0] && t < s[1]) || TL.SHOTS[TL.SHOTS.length - 1];
const inList = (list, t) => list.some(([a, b]) => t >= a && t < b);

function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9dcc3);
  const cam = new THREE.PerspectiveCamera(44, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [3, 10, 8], range: 7, env: 0.45 });
  const warm = new THREE.PointLight(0xffe2b8, 6, 14, 1.4); warm.position.set(0, 4.8, 0.5); scene.add(warm);

  // 床・壁・天井
  const floor = mesh(new THREE.PlaneGeometry(9.2, 11), M(0xffffff, { map: floorTex(), roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 1.15; scene.add(floor);
  const wallM = M(0xffffff, { map: wallTex(), roughness: 0.9 });
  const back = mesh(new THREE.PlaneGeometry(9.2, 5.2), wallM, false); back.position.set(0, 2.6, -4.2); scene.add(back);
  const front = mesh(new THREE.PlaneGeometry(9.2, 5.2), wallM, false); front.position.set(0, 2.6, 6.5); front.rotation.y = Math.PI; scene.add(front);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(11, 5.2), wallM, false); w.position.set(s * 4.6, 2.6, 1.15); w.rotation.y = -s * Math.PI / 2; scene.add(w); }
  const ceil = mesh(new THREE.PlaneGeometry(9.2, 11), M(0xf7f3ea), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 5.2, 1.15); scene.add(ceil);
  const base = M(0x6b4a2e);
  for (const z of [-4.17]) { const b = box(9.2, 0.15, 0.04, base, false); b.position.set(0, 0.075, z); scene.add(b); }
  const rug = mesh(new THREE.PlaneGeometry(4.6, 3.6), M(0xffffff, { map: rugTex(), roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, 0.8); scene.add(rug);
  // 窓とカーテン（奥の壁の左）
  const win = new THREE.Group(); win.position.set(-2.5, 2.8, -4.17); scene.add(win);
  const frameM = M(0xffffff, { roughness: 0.5 });
  win.add(box(1.7, 1.5, 0.04, frameM, false));
  const glass = mesh(new THREE.PlaneGeometry(1.55, 1.35), new THREE.MeshBasicMaterial({ color: 0x1d2a4a }), false); glass.position.z = 0.03; win.add(glass);
  const bar = box(0.05, 1.35, 0.04, frameM, false); bar.position.z = 0.04; win.add(bar);
  for (const s of [-1, 1]) { const c = rbox(0.5, 1.9, 0.1, 0.04, M(0xc9a66b, { roughness: 1 })); c.position.set(s * 0.95, -0.15, 0.1); win.add(c); }
  // 時計
  const clock = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 32), M(0xffffff), false); clock.rotation.x = Math.PI / 2; clock.position.set(-0.2, 4.35, -4.15); scene.add(clock);
  for (const [l, a] of [[0.18, 0.4], [0.24, 2.0]]) { const h = box(0.03, l, 0.02, M(0x111111), false); h.geometry.translate(0, l / 2, 0); h.position.set(-0.2, 4.35, -4.1); h.rotation.z = -a; scene.add(h); }
  // 観葉植物（右手前の隅）
  const pot = mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 20), M(0xb5643a)); pot.position.set(-3.8, 0.25, -3.5); scene.add(pot);
  const r = rng(7);
  for (let i = 0; i < 9; i++) { const l = sph(0.28, M(0x3f7d3a, { roughness: 0.8 })); l.scale.set(0.6, 1.4, 0.35); const a = i / 9 * TAU; l.position.set(-3.8 + Math.cos(a) * 0.25, 0.9 + r() * 0.5, -3.5 + Math.sin(a) * 0.25); l.rotation.set(Math.sin(a) * 0.5, a, -Math.cos(a) * 0.5); scene.add(l); }

  // ソファ（裁判官席）
  const sofaM = M(0x7a3b2e, { roughness: 0.85 });
  const sofa = new THREE.Group(); sofa.position.set(0, 0, -2.1); scene.add(sofa);
  const seat = rbox(3.2, 0.45, 1.0, 0.08, sofaM); seat.position.y = 0.3; sofa.add(seat);
  for (const x of [-0.78, 0.78]) { const c = rbox(1.5, 0.22, 0.85, 0.1, sofaM); c.position.set(x, 0.62, 0.05); sofa.add(c); }
  const sback = rbox(3.2, 1.3, 0.3, 0.1, sofaM); sback.position.set(0, 1.1, -0.45); sofa.add(sback);
  for (const s of [-1, 1]) { const a = rbox(0.32, 0.9, 1.0, 0.1, sofaM); a.position.set(s * 1.75, 0.5, 0); sofa.add(a); }
  for (const s of [-1, 1]) for (const z of [-0.4, 0.4]) { const l = box(0.08, 0.1, 0.08, M(0x2a1a10)); l.position.set(s * 1.7, 0.05, z); sofa.add(l); }
  const block = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 24), M(0x5a3418, { roughness: 0.5 })); block.position.set(0.6, 1.78, -2.53); scene.add(block);

  // テレビ
  const tvFrame = box(TV_W + 0.1, TV_H + 0.1, 0.07, M(0x111111, { roughness: 0.4 }), false); tvFrame.position.set(TV.x, TV.y, TV.z - 0.04); scene.add(tvFrame);
  const cctvCanvas = document.createElement('canvas'); cctvCanvas.width = CW; cctvCanvas.height = CH;
  const cctvG = cctvCanvas.getContext('2d'), cctvTex = new THREE.CanvasTexture(cctvCanvas); cctvTex.colorSpace = THREE.SRGBColorSpace;
  const screenM = new THREE.MeshBasicMaterial({ color: 0xffffff, map: cctvTex, toneMapped: false });
  const offM = new THREE.MeshStandardMaterial({ color: 0x0c0f14, roughness: 0.15, metalness: 0.3 });
  const screen = mesh(new THREE.PlaneGeometry(TV_W, TV_H), offM, false); screen.position.copy(TV); scene.add(screen);
  const tvBoard = rbox(2.4, 0.45, 0.45, 0.04, M(0x8b6a4a)); tvBoard.position.set(TV.x, 0.225, -3.95); scene.add(tvBoard);

  // こたつ
  const kot = new THREE.Group(); kot.position.copy(KOTATSU); scene.add(kot);
  const futon = rbox(1.75, 0.66, 1.75, 0.12, M(0xffffff, { map: plaidTex(), roughness: 1 })); futon.position.y = 0.33; kot.add(futon);
  const top = box(1.5, 0.06, 1.5, M(0xb07a45, { roughness: 0.4 })); top.position.y = 0.69; kot.add(top);
  const bowl = mesh(new THREE.CylinderGeometry(0.25, 0.15, 0.12, 24), M(0x6a4a8a)); bowl.position.set(0.35, 0.78, 0.35); kot.add(bowl);
  for (const [x, z] of [[0.28, 0.3], [0.42, 0.38], [0.34, 0.45]]) { const o = sph(0.1, M(0xf28c18, { roughness: 0.6 })); o.scale.y = 0.85; o.position.set(x, 0.88, z); kot.add(o); }

  // 証拠の台
  const stand = new THREE.Group(); stand.position.copy(STAND); scene.add(stand);
  const ped = mesh(new THREE.CylinderGeometry(0.4, 0.46, STAND_TOP - 0.06, 28), M(0xb98a5a, { roughness: 0.5 })); ped.position.y = (STAND_TOP - 0.06) / 2; stand.add(ped);
  const cloth = mesh(new THREE.CylinderGeometry(0.52, 0.5, 0.06, 32), M(0xf4f1ea, { roughness: 0.9 })); cloth.position.y = STAND_TOP - 0.03; stand.add(cloth);
  const plTex = [1, 2, 3].map(placardTex);
  const placard = mesh(new THREE.PlaneGeometry(0.56, 0.28), M(0xffffff, { map: plTex[0], roughness: 0.7 }), false); placard.position.set(0, 0.68, 0.46); placard.rotation.x = -0.1; stand.add(placard);
  const ev1 = makeGoldBox(); ev1.position.set(0, STAND_TOP, 0); stand.add(ev1);
  const ev2 = makeSpoon(); ev2.position.set(0, STAND_TOP, 0.05); stand.add(ev2);

  // 人物
  const judge = makeJudge(); scene.add(judge.g);
  const sis = makeSister(); scene.add(sis.g);
  const bro = makeBrother(); scene.add(bro.g);
  // 傍聴席
  const bench = rbox(5.6, 0.45, 0.65, 0.06, M(0x8a5a36)); bench.position.set(0, 0.225, GALLERY_Z); scene.add(bench);
  const plush = PLUSH_X.map((x, i) => { const p = makePlush(i % 2 ? 'rabbit' : 'bear'); p.g.position.set(x, 0.45, GALLERY_Z); p.g.rotation.y = Math.PI; p.g.scale.setScalar(1.25); scene.add(p.g); return p; });

  const appear = (t, t0) => (t < t0 ? 0 : t < t0 + 0.18 ? 1.12 * sstep(t0, t0 + 0.18, t) : lerp(1.12, 1, sstep(t0 + 0.18, t0 + 0.32, t)));

  function people(t) {
    const turn = sstep(T.turn, T.turnTo, t);
    // 裁判長：木づち
    let up = 0;
    for (const g of T.gavel) up = Math.max(up, sstep(g - 0.38, g - 0.16, t) * (1 - sstep(g - 0.1, g, t)));
    judge.armR.rotation.set(GAVEL_REST - 1.1 * up, 0, 0);
    judge.armL.rotation.set(0, 0, -0.08);
    judge.head.rotation.set(0, 0, 0);
    judge.eyes.forEach((e, i) => { e.position.x = (i ? 0.2 : -0.2); e.scale.setScalar(1); });
    judge.mouth.scale.set(1, 0.5, 0.4);
    if (t >= T.judge) {
      // 目が横へそれる
      const k = sstep(T.judge + 0.5, T.judge + 0.8, t);
      judge.eyes.forEach((e, i) => { e.position.x = (i ? 0.2 : -0.2) - 0.1 * k; e.scale.set(1, 1 - 0.3 * k, 1); });
      judge.mouth.scale.set(0.6, 0.3, 0.4);
      judge.head.rotation.y = -0.12 * k;
    }
    // 検事：指さし、最後は裁判長の方を向く
    const pk = TL.POINT.reduce((m, [a, b]) => Math.max(m, sstep(a, a + 0.2, t) * (1 - sstep(b - 0.15, b, t))), 0);
    const tvPt = t >= 15.0 && t < 16.4;
    sis.armR.rotation.set(-(tvPt ? 1.9 : 1.35) * pk, 0, (tvPt ? 0.3 : 0.15) * pk);
    sis.armL.rotation.set(0, 0, -0.05);
    sis.g.rotation.y = lerp(PROS_ROT, 2.2, turn);
    sis.head.rotation.set(0, 0.25 * turn, 0);
    // 被告
    bro.head.rotation.set(0, 0, 0);
    const shake = t >= 6.4 && t < 7.4 ? 0.35 * Math.sin(TAU * 3 * (t - 6.4)) * (1 - sstep(7.1, 7.4, t)) : 0;
    bro.head.rotation.y = shake;
    const flat = t >= T.eyes && t < T.turn;
    bro.eyes.forEach(e => e.scale.set(flat ? 1.8 : 1, flat ? 0.12 : 1, 1));
    bro.mouth.scale.set(flat ? 0.8 : 1, flat ? 0.25 : 0.5, 0.4);
    bro.g.rotation.y = lerp(DEF_ROT, -2.3, turn * (1 - sstep(T.pull, T.pull + 0.4, t)));
    const pt = sstep(T.point, T.point + 0.25, t);
    bro.armL.rotation.set(-1.5 * pt, 0, -0.5 * pt); bro.armR.rotation.set(0, 0, 0.05);
    bro.g.position.y = DEF.y + 0.25 * pt;
    if (t >= T.point) { bro.eyes.forEach(e => e.scale.set(1.3, 1.3, 1)); bro.mouth.scale.set(1.3, 1.6, 0.5); }
    // ぬいぐるみ：ざわざわ、最後は裁判長の方へ首を向ける
    plush.forEach((p, i) => {
      const buzz = sstep(T.buzz, T.buzz + 0.2, t) * (1 - sstep(T.buzzEnd - 0.2, T.buzzEnd, t));
      p.g.rotation.z = 0.2 * buzz * Math.sin(TAU * 2.5 * (t - T.buzz) + i * 1.7);
      const dirX = 0 - PLUSH_X[i];
      p.head.rotation.set(-0.25 * turn, -Math.atan2(dirX, 6.8) * turn, 0);
    });
  }

  function camera(t) {
    const [a, b, kind] = shotAt(t), k = sstep(a, b, t);
    let fov = 44;
    const set = (p, look, push) => { const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    if (kind === 'wide') set(V3(0, 4.1, 9.4), V3(0, 1.75, -0.9), 0.8);
    else if (kind === 'pros') set(V3(-0.5, 2.9, 3.4), V3(-1.75, 2.2, -0.2), 0.4);
    else if (kind === 'ev') set(V3(0, 2.25, 3.95), V3(0, 1.15, STAND.z), 0.4);
    else if (kind === 'def') set(V3(0.7, 2.4, 2.9), V3(1.75, 1.8, -0.35), 0.3);
    else if (kind === 'defEyes') set(V3(1.05, 2.25, 2.1), V3(1.75, 1.85, -0.35), 0.3);
    else if (kind === 'gallery') { fov = 62; set(V3(0, 2.0, 0.9), V3(0, 1.15, GALLERY_Z), 0.3); }
    else if (kind === 'tvWide') set(V3(0.6, 3.1, 5.6), V3(1.6, 2.3, -2.5), 0.5);
    else if (kind === 'tv') {
      const z = sstep(T.zoom, T.zoomTo, t), head = tvPoint(SIL.x1, SIL.headY);
      const look = TV.clone().lerp(head, z);
      cam.position.copy(V3(TV.x, TV.y, TV.z + 2.35)).lerp(head.clone().add(V3(0, 0, 1.1)), z); cam.lookAt(look);
    } else if (kind === 'turn') { fov = 58; cam.position.copy(V3(0, 3.0, 5.8)).lerp(V3(0, 3.0, 4.2), k); cam.lookAt(0, 2.3, JUDGE.z); }
    else if (kind === 'judge') set(V3(0.35, 3.15, -1.3), V3(0.1, 3.1, JUDGE.z), 0.2);
    else {
      const kk = sstep(T.pull, T.pullTo, t);
      cam.position.copy(V3(0.35, 3.15, -1.5)).lerp(V3(0, 4.4, 10.0), kk);
      cam.lookAt(V3(0.1, 3.1, JUDGE.z).lerp(V3(0, 1.8, -0.8), kk));
    }
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  function update(t) {
    people(t);
    // 証拠
    ev1.scale.setScalar(t < T.ev1Out ? appear(t, T.ev1) : 0); ev1.rotation.y = -0.25 + 0.4 * sstep(T.ev1, T.ev1Out, t);
    ev2.scale.setScalar(appear(t, T.ev2) * 1.0); ev2.rotation.y = 0.5 - 0.35 * sstep(T.ev2, T.buzz, t);
    placard.material.map = plTex[t < T.ev2 ? 0 : t < 15.0 ? 1 : 2];
    // テレビ
    if (t >= T.tvOn) { drawCCTV(cctvG, t); cctvTex.needsUpdate = true; screen.material = screenM; screenM.color.setScalar(sstep(T.tvOn, T.tvOn + 0.15, t)); }
    else screen.material = offM;
    camera(t);
  }
  const samples = t => { const k = shotAt(t)[2]; return k === 'pull' || k === 'gallery' ? 12 : 6; };
  const bloom = t => (shotAt(t)[2] === 'tv' ? 0.35 : 0.2);
  return { scene, cam, update, samples, bloom };
}

// ============ 自前の文字：せりふの帯 ============
const SPEAKER = { judge: ['裁判長', '#7c3aed'], pros: ['検事', '#d62839'], def: ['被告', '#2f9e44'] };
function createLines() {
  const root = document.getElementById('ui');
  const band = document.createElement('div'); band.className = 't';
  band.style.cssText = 'left:60px;top:1350px;width:960px;box-sizing:border-box;white-space:normal;text-align:left;font-size:64px;line-height:1.3;background:rgba(16,22,48,0.9);border:6px solid #fff;border-radius:26px;padding:44px 40px 30px;-webkit-text-stroke:0;opacity:0;will-change:transform;transform-origin:50% 0;';
  const name = document.createElement('div');
  name.style.cssText = 'position:absolute;left:30px;top:-40px;font-size:50px;padding:2px 30px 8px;border-radius:999px;border:5px solid #fff;';
  const txt = document.createElement('span');
  band.appendChild(name); band.appendChild(txt); root.appendChild(band);
  return t => {
    const l = TL.LINES.find(x => t >= x[0] && t < x[1]);
    band.style.opacity = l ? 1 : 0;
    if (!l) return;
    const [nm, col] = SPEAKER[l[2]];
    name.textContent = nm; name.style.background = col; txt.textContent = l[3];
    band.style.transform = `scale(${1 + 0.06 * Math.exp(-(t - l[0]) * 14)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), lines = createLines();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '【裁判】<br><b style="font-size:92px">アイスを食べたのは誰だ</b>', { to: T.title });
    ui.header(t, '【裁判】アイスを食べたのは誰だ', { from: T.header, to: T.headerEnd });
    lines(t);
    ui.stamp(t, TL.STAMPS);
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
