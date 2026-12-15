// 056 猫は液体である
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '猫は液体である', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, EXP, IN, G } = TL;

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const FUR = 0xe8913a, STRIPE = '#b8611f';
const pop = (t, at) => { const k = sstep(at, at + 0.2, t); return k * (1 + 0.25 * Math.sin(Math.PI * k)); };

// ============ 毛の縞 ============
function stripeTex(vertical, n = 7, rep = [1, 1]) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = STRIPE;
    for (let i = 0; i < n; i++) { const p = (i + 0.3) / n; if (vertical) g.fillRect(p * w, 0, w * 0.4 / n, h); else g.fillRect(0, p * h, w, h * 0.4 / n); }
  }, rep);
}
const furMat = (vertical, n, rep, o = {}) => M(0xffffff, { map: stripeTex(vertical, n, rep), roughness: 0.85, ...o });

// 入れ物の形になった猫の体。水平な面 y = level より上を切り落とす（面は世界座標）
function fillMat(rep = [1, 6]) {
  const plane = new THREE.Plane(V3(0, -1, 0), 0);
  const mat = furMat(false, 1, rep, { side: THREE.DoubleSide, clippingPlanes: [plane], clipShadows: true });
  return { mat, set: level => { plane.constant = level; } };
}
// 透明な入れ物
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xcfe6f2, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.0 });
const rimMat = () => new THREE.MeshPhysicalMaterial({ color: 0xe6f4fb, roughness: 0.05, transparent: true, opacity: 0.75, envMapIntensity: 2.0 });
const smooth = (pts, n = 48) => new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(n);

// ============ ふつうの猫（茶トラ、015 から写した）。中心が原点、頭は +x、足は −y ============
const FEET = 0.68;
function makeCat() {
  const g = new THREE.Group();
  const furM = furMat(false, 7), plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), furM); body.rotation.z = Math.PI / 2; g.add(body);
  const head = new THREE.Group(); head.position.set(0.5, 0.18, 0); g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 28, 20), plainM); skull.position.set(0.18, 0.08, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), whiteM); muzzle.position.set(0.4, -0.02, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.5, 0.04, 0); head.add(nose);
  const eyeM = M(0x1a1a12, { roughness: 0.2 }), shineM = glowM(0xffffff, 1);
  for (const z of [-0.15, 0.15]) {
    const e = mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM, false); e.position.set(0.42, 0.14, z); e.scale.set(0.6, 1.2, 1); head.add(e);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shineM); s.position.set(0.455, 0.17, z * 1.08); head.add(s);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), plainM); ear.position.set(0.14, 0.38, z * 1.05); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.2, 0.36, z * 1.05); inn.rotation.set(z * -2, 0, -0.15); head.add(inn);
    for (const dy of [-0.02, 0.03]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), glowM(0xffffff, 0.9)); w.position.set(0.47, dy, z * 1.6); w.rotation.set(Math.PI / 2, 0, dy * 3); head.add(w); }
  }
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.12, 0), V3(-0.98, 0.35, 0), V3(-0.92, 0.6, 0)]);
  const tail = mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), furMat(true, 7)); g.add(tail);
  const tip = mesh(new THREE.SphereGeometry(0.07, 12, 8), plainM); tip.position.copy(curve.getPoint(1)); g.add(tip);
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), plainM); l.position.set(x, -0.38, z); g.add(l);
    const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), whiteM); p.position.set(x + 0.03, -0.6, z); p.scale.set(1.2, 0.8, 1); g.add(p);
  }
  return { g, head };
}

// ============ 液体の猫の顔（正面 +z を向く）。中心が原点、半径 0.3 ============
function makeHead() {
  const g = new THREE.Group();
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const skull = mesh(new THREE.SphereGeometry(0.3, 32, 24), furMat(true, 12)); skull.scale.set(1.1, 0.9, 0.95); skull.rotation.y = -Math.PI / 2; g.add(skull);
  for (const s of [-1, 1]) {
    const mz = mesh(new THREE.SphereGeometry(0.1, 16, 12), whiteM); mz.position.set(s * 0.075, -0.1, 0.24); mz.scale.set(1, 0.8, 0.8); g.add(mz);
    const e = mesh(new THREE.SphereGeometry(0.06, 16, 12), M(0x1a1a12, { roughness: 0.2 }), false); e.position.set(s * 0.13, 0.04, 0.245); e.scale.set(0.8, 1.15, 0.6); g.add(e);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glowM(0xffffff)); sh.position.set(s * 0.13 + 0.02, 0.075, 0.28); g.add(sh);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.27, 4), plainM); ear.position.set(s * 0.18, 0.27, -0.02); ear.rotation.set(0, Math.PI / 4, -s * 0.35); g.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.065, 0.17, 4), M(0xf2a1a8), false); inn.position.set(s * 0.18, 0.26, 0.04); inn.rotation.set(0.15, Math.PI / 4, -s * 0.35); g.add(inn);
    for (const a of [-0.12, 0.08]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 4), glowM(0xffffff, 0.95)); w.position.set(s * 0.3, -0.08, 0.2); w.rotation.z = Math.PI / 2 + s * a; g.add(w); }
  }
  const nose = mesh(new THREE.SphereGeometry(0.035, 12, 8), M(0xe86a7a)); nose.position.set(0, -0.045, 0.29); nose.scale.set(1.3, 0.8, 0.8); g.add(nose);
  const mouth = mesh(new THREE.SphereGeometry(0.06, 16, 10), M(0x4a1a1a, { roughness: 0.5 }), false); mouth.position.set(0, -0.17, 0.25); mouth.scale.set(0.8, 0.12, 0.4); g.add(mouth);
  return { g, mouth };
}
// 立ったしっぽ（根元が原点）
function makeTail(pts, r = 0.07) {
  const g = new THREE.Group(), curve = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)));
  g.add(mesh(new THREE.TubeGeometry(curve, 24, r, 10), furMat(true, 7)));
  const tip = mesh(new THREE.SphereGeometry(r, 12, 8), M(FUR, { roughness: 0.85 })); tip.position.copy(curve.getPoint(1)); g.add(tip);
  return g;
}
function tileTex(base, line, n) {
  return canvasTex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); g.strokeStyle = line; g.lineWidth = 6; g.strokeRect(0, 0, w, h); }, [n, n]);
}

// ============ 入れ物5つ ============
// 戻り値：{ g, fills: [{ set }], rimY, bottom, full, head, tail, cam: { y, d } }
function makeBox() {
  const g = new THREE.Group(), gm = glassMat(), W0 = 1.5, H0 = 0.95, D0 = 1.0, th = 0.03;
  for (const [w, h, d, x, y, z] of [[W0, th, D0, 0, th / 2, 0], [W0, H0, th, 0, H0 / 2, -D0 / 2], [W0, H0, th, 0, H0 / 2, D0 / 2], [th, H0, D0, -W0 / 2, H0 / 2, 0], [th, H0, D0, W0 / 2, H0 / 2, 0]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), gm); p.position.set(x, y, z); g.add(p);
  }
  // 縁（ふち）の棒
  const rm = rimMat();
  for (const [w, h, d, x, y, z] of [[W0, 0.03, 0.03, 0, H0, D0 / 2], [W0, 0.03, 0.03, 0, H0, -D0 / 2], [0.03, 0.03, D0, W0 / 2, H0, 0], [0.03, 0.03, D0, -W0 / 2, H0, 0],
    [0.03, H0, 0.03, W0 / 2, H0 / 2, D0 / 2], [0.03, H0, 0.03, -W0 / 2, H0 / 2, D0 / 2], [W0, 0.03, 0.03, 0, 0.02, D0 / 2]]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rm); p.position.set(x, y, z); g.add(p);
  }
  const f = fillMat([1, 4]);
  const body = mesh(new RoundedBoxGeometry(W0 - 0.05, H0 - 0.02, D0 - 0.05, 2, 0.02), f.mat); body.position.y = H0 / 2 + 0.01; g.add(body);
  const head = makeHead(); head.g.position.set(0, H0 + 0.1, 0.15); g.add(head.g);
  const tail = makeTail([[0.55, 0.9, 0], [0.72, 1.06, 0.05], [0.84, 0.95, 0.15], [0.84, 0.6, 0.25], [0.8, 0.35, 0.3]]); g.add(tail);
  return { g, fills: [f], rimY: H0, bottom: 0.02, full: H0, head, tail, cam: { y: 0.7, d: 4.3 } };
}
function makeBowlFish() {
  const g = new THREE.Group(), R = 0.8, C = 0.8, top = Math.asin((1.45 - C) / R);
  const prof = []; prof.push(new THREE.Vector2(0, C - R * Math.sin(1.2)));
  for (let i = 0; i <= 40; i++) { const a = -1.2 + (top + 1.2) * i / 40; prof.push(new THREE.Vector2(R * Math.cos(a), C + R * Math.sin(a))); }
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glassMat()));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R * Math.cos(top), 0.025, 10, 64), rimMat()); lip.rotation.x = Math.PI / 2; lip.position.y = 1.45; g.add(lip);
  const fp = []; const r2 = R - 0.03;
  for (let i = 0; i <= 40; i++) { const a = -1.2 + (top + 1.25) * i / 40; fp.push(new THREE.Vector2(r2 * Math.cos(a), C + r2 * Math.sin(a))); }
  fp.unshift(new THREE.Vector2(0, fp[0].y));
  const f = fillMat([1, 6]); g.add(mesh(new THREE.LatheGeometry(fp, 64), f.mat));
  const head = makeHead(); head.g.position.set(0, 1.62, 0.04); g.add(head.g);
  const tail = makeTail([[-0.2, 1.4, -0.15], [-0.35, 1.62, -0.2], [-0.5, 1.8, -0.2], [-0.48, 1.97, -0.15]]); g.add(tail);
  return { g, fills: [f], rimY: 1.45, bottom: 0.06, full: 1.43, head, tail, cam: { y: 1.05, d: 4.6 } };
}
function makeVase() {
  const g = new THREE.Group();
  const P = [[0.3, 0], [0.37, 0.25], [0.39, 0.55], [0.32, 0.92], [0.2, 1.28], [0.14, 1.58], [0.15, 1.78], [0.22, 1.92]];
  const outer = [new THREE.Vector2(0, 0), ...smooth(P)];
  g.add(new THREE.Mesh(new THREE.LatheGeometry(outer, 64), glassMat()));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 10, 48), rimMat()); lip.rotation.x = Math.PI / 2; lip.position.y = 1.92; g.add(lip);
  const inner = [new THREE.Vector2(0, 0.03), ...smooth(P.map(([r, y]) => [r - 0.025, Math.max(0.03, y)]))];
  const f = fillMat([1, 9]); g.add(mesh(new THREE.LatheGeometry(inner, 64), f.mat));
  const head = makeHead(); head.g.position.set(0, 1.86, 0.02); g.add(head.g);
  return { g, fills: [f], rimY: 1.92, bottom: 0.03, full: 1.9, head, headScale: 0.5, tail: null, cam: { y: 1.1, d: 5.0 } };
}
function makeWineGlass() {
  // root は傾ける軸（器の中ほど、y=1.4）。inner に器を −1.4 ずらして置く
  const root = new THREE.Group(), inner = new THREE.Group(); inner.position.y = -1.4; root.add(inner);
  const P = [[0.25, 0.98], [0.45, 1.1], [0.55, 1.35], [0.55, 1.62], [0.5, 1.95]];
  const gm = glassMat();
  inner.add(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.95), ...smooth(P)], 64), gm));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.018, 10, 64), rimMat()); lip.rotation.x = Math.PI / 2; lip.position.y = 1.95; inner.add(lip);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.92, 16), rimMat()); stem.position.y = 0.5; inner.add(stem);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.04, 48), rimMat()); foot.position.y = 0.02; inner.add(foot);
  const f = fillMat([1, 6]);
  inner.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.99), ...smooth(P.map(([r, y]) => [r - 0.03, y]))], 64), f.mat));
  // 持ち上げる手（白衣の袖）
  const hand = new THREE.Group(); inner.add(hand);
  const skin = M(0xffd9b3);
  const fist = mesh(new THREE.SphereGeometry(0.14, 16, 12), skin); fist.position.set(0.1, 0.55, 0.05); fist.scale.set(1.1, 1.2, 1); hand.add(fist);
  const arm = mesh(new THREE.CylinderGeometry(0.16, 0.18, 3, 16), M(0xf4f6f8, { roughness: 0.7 })); arm.rotation.z = Math.PI / 2 - 0.35; arm.position.set(1.6, 0.0, 0.05); hand.add(arm);
  const cuff = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 16), M(0x2f6fe0)); cuff.rotation.z = Math.PI / 2 - 0.35; cuff.position.set(0.28, 0.6, 0.05); hand.add(cuff);
  const head = makeHead(), tail = makeTail([[-0.15, 0, -0.1], [-0.25, 0.3, -0.15], [-0.4, 0.55, -0.15], [-0.32, 0.75, -0.1]]);
  return { g: root, inner, hand, fills: [f], rimY: 1.95, bottom: 1.0, full: 1.72, head, tail, cam: { y: 1.45, d: 5.4 }, world: true };
}
function colanderTex() {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d0d4da'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
    for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { g.beginPath(); g.arc(x * w, y * h, w * 0.15, 0, TAU); g.fill(); }
  }, [40, 10]);
  return t;
}
function makeColander() {
  const g = new THREE.Group(), R = 0.74, C = 1.98;
  // 下のボウル
  const BP = [[0.4, 0], [0.62, 0.2], [0.75, 0.52], [0.8, 0.78]];
  g.add(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), ...smooth(BP)], 64), glassMat()));
  const blip = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.02, 10, 64), rimMat()); blip.rotation.x = Math.PI / 2; blip.position.y = 0.78; g.add(blip);
  const fb = fillMat([1, 4]);
  g.add(mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0.02), ...smooth(BP.map(([r, y]) => [r - 0.03, Math.max(0.02, y)]))], 64), fb.mat));
  // ざる（網目は透ける）
  const prof = []; for (let i = 0; i <= 30; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / 30; prof.push(new THREE.Vector2(R * Math.cos(a) + 0.001, C + R * Math.sin(a))); }
  const metal = M(0xffffff, { map: colanderTex(), alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.3 });
  g.add(mesh(new THREE.LatheGeometry(prof, 64), metal));
  const steel = M(0xc4c9d0, { metalness: 0.8, roughness: 0.25 });
  const rim = mesh(new THREE.TorusGeometry(R, 0.035, 10, 64), steel); rim.rotation.x = Math.PI / 2; rim.position.y = C; g.add(rim);
  for (const s of [-1, 1]) { const hd = mesh(new THREE.BoxGeometry(0.3, 0.04, 0.14), steel); hd.position.set(s * (R + 0.13), C, 0); g.add(hd); }
  for (let i = 0; i < 3; i++) { const a = TAU * i / 3 + 0.5, leg = mesh(new THREE.CylinderGeometry(0.02, 0.02, C, 8), steel); leg.position.set((R + 0.02) * Math.cos(a), C / 2, (R + 0.02) * Math.sin(a)); g.add(leg); }
  const fc = fillMat([1, 4]), r2 = R - 0.04, fp = [];
  for (let i = 0; i <= 30; i++) { const a = -Math.PI / 2 + (Math.PI / 2) * i / 30; fp.push(new THREE.Vector2(r2 * Math.cos(a), C + r2 * Math.sin(a))); }
  g.add(mesh(new THREE.LatheGeometry(fp, 64), fc.mat));
  const head = makeHead(), head2 = makeHead(); g.add(head.g); g.add(head2.g);
  const tail = makeTail([[-0.2, 0, -0.1], [-0.3, 0.3, -0.15], [-0.45, 0.5, -0.15], [-0.38, 0.7, -0.1]]); g.add(tail);
  // たれる猫：穴の位置と、しずく
  const drops = [], dm = furMat(false, 1);
  const holes = [[0, 0], [0.22, 0.05], [-0.2, 0.1], [0.08, -0.22], [-0.1, -0.18], [0.3, -0.15], [-0.3, -0.08], [0.12, 0.25]];
  holes.forEach(([x, z], i) => {
    const y = C - Math.sqrt(r2 * r2 - x * x - z * z);
    const hang = mesh(new THREE.SphereGeometry(0.06, 12, 10), dm, false); g.add(hang);
    const ds = [0, 1].map(() => { const d = mesh(new THREE.SphereGeometry(0.05, 12, 10), dm, false); g.add(d); return d; });
    drops.push({ x, z, y, hang, ds, ph: (i * 0.37) % 1 });
  });
  return { g, fills: [fc], bowlFill: fb, rimY: C, bottom: C - R, full: C - 0.08, head, head2, tail, drops, cam: { y: 1.2, d: 5.6 } };
}

// ============ 場面1：実験室（0〜17.8秒） ============
function buildLab(stage) {
  stage.renderer.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9d8e2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [3, 9, 7], range: 4 });
  // 机（上面 y=0）と奥の壁
  const top = mesh(new THREE.BoxGeometry(14, 0.2, 6), M(0xffffff, { map: tileTex('#7f93a6', '#6d8094', 10), roughness: 0.45 }), false); top.position.set(0, -0.1, 0.5); scene.add(top);
  const wall = mesh(new THREE.PlaneGeometry(20, 12), M(0xffffff, { map: tileTex('#b8cddb', '#9fb5c4', 22), roughness: 0.7 }), false); wall.position.set(0, 4, -2.5); scene.add(wall);
  // 壁の札「EXPERIMENT」
  const signT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2f4a7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'bold 64px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXPERIMENT', w / 2, h * 0.55); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), M(0xffffff, { map: signT })); sign.position.set(-1.2, 3.4, -2.48); scene.add(sign);

  const cat = makeCat(); scene.add(cat.g);
  const cons = [makeBox(), makeBowlFish(), makeVase(), makeWineGlass(), makeColander()];
  for (const c of cons) scene.add(c.g);
  const wine = cons[3]; scene.add(wine.head.g); scene.add(wine.tail);

  function update(t) {
    const i = t < EXP[0] ? -1 : Math.min(4, Math.floor((t - EXP[0]) / 3));
    const u = i < 0 ? 0 : t - EXP[i];
    cons.forEach((c, k) => { c.g.visible = k === i; });
    wine.head.g.visible = wine.tail.visible = i === 3;

    // ふつうの猫
    cat.g.scale.setScalar(1); cat.g.rotation.set(0, -0.6, 0); cat.head.rotation.set(0, 0, 0);
    if (i < 0) {
      cat.g.position.set(-0.1, FEET, 0);
      cat.head.rotation.z = 0.12 * Math.sin(t * 2.5); cat.head.rotation.y = 0.15 * Math.sin(t * 1.3);
    } else {
      const c = cons[i], tau = Math.max(0, u - IN.drop), te = IN.enter - IN.drop, y0 = c.rimY + 0.45 + G * te * te;
      const k = sstep(IN.enter - 0.05, IN.enter + 0.3, u);
      cat.g.position.set(0, lerp(Math.max(c.rimY + 0.45, y0 - G * tau * tau), c.rimY - 0.1, k), 0);
      const s = pop(u, 0.05);
      cat.g.scale.set(s * (1 - 0.6 * k), s * (1 - 0.95 * k), s * (1 - 0.6 * k));
      cat.g.rotation.z = -0.3 * sstep(IN.drop, IN.enter, u) * (1 - k);
      if (u > IN.enter + 0.3) cat.g.scale.setScalar(0);
    }

    // 入れ物
    if (i >= 0) {
      const c = cons[i];
      const fillK = sstep(IN.enter - 0.02, IN.filled, u);
      const wob = 0.03 * Math.sin(18 * (u - IN.filled)) * Math.exp(-5 * Math.max(0, u - IN.filled)) * (u > IN.filled ? 1 : 0);
      let level = lerp(c.bottom, c.full, fillK) + wob;
      const hs = pop(u, IN.filled - 0.15) * (c.headScale || 1);
      c.head.g.scale.setScalar(hs); c.head.g.rotation.set(0, 0, 0.08 * Math.sin(2.2 * u));
      if (c.tail) { c.tail.scale.setScalar(pop(u, IN.filled)); c.tail.rotation.set(0, 0, 0); }
      if (i === 3) {
        // 持ち上げて傾ける。水面（猫の背中）は水平のまま
        const lift = 0.45 * sstep(T.lift0, T.lift1, t);
        const tilt = 0.38 * Math.sin(TAU * clamp((t - T.tilt0) / (T.tilt1 - T.tilt0)));
        c.g.position.set(0, 1.4 + lift, 0); c.g.rotation.z = tilt;
        c.hand.position.set(lerp(3, 0, sstep(T.lift0 - 0.7, T.lift0 - 0.1, t)), 0, 0);
        const base = c.g.position.y;
        level = lerp(base - 0.4, base + (c.full - 1.4), fillK) + wob;
        c.head.g.position.set(-0.6 * Math.sin(tilt) * 0.3, level + 0.1, 0.04);
        c.head.g.rotation.z = 0.06 * Math.sin(2.2 * u);
        c.tail.position.set(-0.3 * Math.sin(tilt), level - 0.02, 0);
      } else if (i === 4) {
        // ざる：たれて下のボウルにたまる
        const dk = sstep(T.drip0, T.drip1, t);
        if (t >= T.drip0) level = lerp(c.full, c.bottom + 0.02, dk);
        const bowl = lerp(0, 0.55, sstep(T.drip0 + 0.2, T.drip1, t));
        c.bowlFill.set(bowl);
        c.head.g.position.set(0, level + 0.12, 0.04);
        c.head.g.scale.setScalar(hs * (1 - sstep(T.bowlFace - 0.4, T.bowlFace, t)));
        c.tail.position.set(0, level - 0.02, 0); c.tail.scale.multiplyScalar(1 - sstep(T.bowlFace - 0.4, T.bowlFace, t));
        c.head2.g.position.set(0, bowl + 0.14, 0.1); c.head2.g.scale.setScalar(0.9 * pop(t, T.bowlFace));
        c.head2.g.rotation.z = 0.08 * Math.sin(2.2 * u);
        for (const d of c.drops) {
          const on = t >= T.drip0 && t < T.drip1 + 0.3, per = 0.42;
          const p = ((t - T.drip0) / per + d.ph) % 1;
          // 穴から垂れて伸びる → ちぎれて落ちる
          d.hang.position.set(d.x, d.y - 0.04 - 0.08 * p, d.z); d.hang.scale.set(0.7, 0.8 + 2.2 * p, 0.7).multiplyScalar(on ? 1 : 0);
          d.ds.forEach((m, j) => {
            const tau = ((p + j * 0.5) % 1) * per * 1.3;
            const y = d.y - 0.2 - 4 * tau * tau;
            m.position.set(d.x, y, d.z);
            m.scale.set(0.8, 1.6, 0.8).multiplyScalar(on && y > bowl + 0.02 && t - T.drip0 > tau ? 1 : 0);
          });
        }
      } else {
        c.head.g.position.y = c.head.g.position.y;
      }
      c.fills[0].set(level);
      if (i !== 4) cons[4].bowlFill.set(0);
    }

    // カメラ：入れ物ごとに寄せ方を変え、3秒の間に6%寄る
    const cs = i < 0 ? { y: 0.8, d: 4.8 } : cons[i].cam, uu = i < 0 ? t / EXP[0] : u / 3;
    const d = cs.d * (1 - 0.06 * uu);
    const ly = cs.y + (i === 3 ? 0.45 * sstep(T.lift0, T.lift1, t) : 0);
    cam.position.set(0, ly + 0.28 * d, d); cam.lookAt(0, ly, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15, anchors: {} };
}

// ============ 場面2：流し（17.8秒〜） ============
function makeScientist() {
  const f = makeFigure({ shirt: 0xf4f6f8, standing: true });
  const coat = mesh(new THREE.CylinderGeometry(0.53, 0.66, 0.95, 28), M(0xf4f6f8, { roughness: 0.7 })); coat.position.y = 0.9; f.inner.add(coat);
  const tie = mesh(new THREE.BoxGeometry(0.1, 0.45, 0.04), M(0x2f6fe0)); tie.position.set(0, 1.78, 0.5); tie.rotation.x = -0.15; f.inner.add(tie);
  const black = M(0x111111, { roughness: 0.3 });
  for (const x of [-0.2, 0.2]) { const r = mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), black, false); r.position.set(x, 0.07, 0.52); f.head.add(r); }
  const br = mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), black, false); br.position.set(0, 0.1, 0.55); f.head.add(br);
  const hair = mesh(new THREE.SphereGeometry(0.56, 24, 12, 0, TAU, 0, Math.PI / 2.4), M(0x3a2a1e)); hair.position.y = 0.04; hair.rotation.x = -0.25; f.head.add(hair);
  return f;
}
function buildSink(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9d8e2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [3, 9, 7], range: 5 });
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M(0xffffff, { map: tileTex('#a9b2bc', '#98a1ab', 16) }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(20, 12), M(0xffffff, { map: tileTex('#e6eef3', '#b9c7d1', 40), roughness: 0.5 }), false); wall.position.set(0, 4, -1.0); scene.add(wall);
  const TOPY = 1.5, BX = 0.6, BZ = 0.42, BOT = 1.05;
  const counterM = M(0xdfe4ea, { roughness: 0.4 }), steel = M(0xbfc5cc, { metalness: 0.7, roughness: 0.3 });
  for (const [x0, x1, z0, z1] of [[-4, -BX, -1, 0.75], [BX, 1.2, -1, 0.75], [-BX, BX, -1, -BZ], [-BX, BX, BZ, 0.75]]) {
    const s = mesh(new THREE.BoxGeometry(x1 - x0, 0.08, z1 - z0), counterM); s.position.set((x0 + x1) / 2, TOPY - 0.04, (z0 + z1) / 2); scene.add(s);
  }
  const cab = mesh(new THREE.BoxGeometry(5.2, BOT - 0.05, 1.7), M(0x6f8fae, { roughness: 0.6 })); cab.position.set(-1.4, (BOT - 0.05) / 2, -0.15); scene.add(cab);
  const fascia = mesh(new THREE.BoxGeometry(5.2, TOPY - BOT + 0.05, 0.05), M(0x6f8fae, { roughness: 0.6 })); fascia.position.set(-1.4, (TOPY + BOT) / 2 - 0.05, 0.73); scene.add(fascia);
  for (const x of [-2.3, -0.8, 0.8]) { const k = mesh(new THREE.BoxGeometry(0.06, 0.4, 0.04), steel); k.position.set(x * 0.5 + (x > 0 ? 0.3 : -0.3), 0.7, 0.78); scene.add(k); }
  // 流しの中（ステンレスの箱）
  for (const [w, h, d, x, y, z] of [[2 * BX, 0.02, 2 * BZ, 0, BOT, 0], [2 * BX, TOPY - BOT, 0.02, 0, (TOPY + BOT) / 2, -BZ], [2 * BX, TOPY - BOT, 0.02, 0, (TOPY + BOT) / 2, BZ], [0.02, TOPY - BOT, 2 * BZ, -BX, (TOPY + BOT) / 2, 0], [0.02, TOPY - BOT, 2 * BZ, BX, (TOPY + BOT) / 2, 0]]) {
    const p = mesh(new THREE.BoxGeometry(w, h, d), steel, false); p.position.set(x, y, z); scene.add(p);
  }
  // 蛇口
  const chrome = M(0xe8ecf0, { metalness: 1, roughness: 0.12 });
  const fx = 0, fz = -0.68, NZ = V3(0, 2.4, -0.02);
  const fbase = mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 24), chrome); fbase.position.set(fx, TOPY + 0.06, fz); scene.add(fbase);
  const pipe = new THREE.CatmullRomCurve3([V3(fx, TOPY, fz), V3(fx, 2.5, fz), V3(fx, 2.78, -0.45), V3(fx, 2.68, -0.1), V3(fx, 2.47, -0.02)]);
  scene.add(mesh(new THREE.TubeGeometry(pipe, 40, 0.065, 16), chrome));
  const nozzle = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 20), chrome); nozzle.position.copy(NZ).add(V3(0, 0.05, 0)); scene.add(nozzle);
  // ハンドル（右）
  const post = mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.2, 16), chrome); post.position.set(0.85, TOPY + 0.1, -0.62); scene.add(post);
  const handle = new THREE.Group(); handle.position.set(0.85, TOPY + 0.22, -0.62); scene.add(handle);
  const lever = mesh(new RoundedBoxGeometry(0.42, 0.07, 0.09, 2, 0.03), chrome); lever.position.x = 0.18; handle.add(lever);
  const knob = mesh(new THREE.SphereGeometry(0.09, 16, 12), M(0xe5484d)); knob.position.set(0.02, 0.05, 0); handle.add(knob);

  // 研究者（右に立ち、左手でハンドルをひねる）
  const sci = makeScientist(); sci.g.position.set(1.75, 0, -0.2); sci.g.rotation.y = -1.15; scene.add(sci.g);

  // 蛇口から出てくる猫
  const stream = mesh(new THREE.CylinderGeometry(0.14, 0.16, 1, 24, 1, true), furMat(false, 1, [1, 3], { side: THREE.DoubleSide })); scene.add(stream);
  const head = makeHead(); scene.add(head.g);
  const paws = [-1, 1].map(s => { const p = mesh(new THREE.SphereGeometry(0.08, 12, 10), M(0xfff6ea, { roughness: 0.85 })); scene.add(p); return { p, s }; });
  const pool = mesh(new THREE.CylinderGeometry(1, 1, 0.06, 32), furMat(false, 1, [1, 1])); pool.position.set(0, BOT + 0.03, 0); scene.add(pool);

  function update(t) {
    // 研究者：ハンドルへ手を伸ばしてひねる
    const reach = sstep(T.turn0 - 0.5, T.turn0, t);
    sci.armL.rotation.x = lerp(-0.1, -1.25, reach); sci.armL.rotation.z = lerp(0, -0.35, reach);
    sci.armR.rotation.x = -0.1; sci.head.rotation.y = lerp(0, -0.35, reach); sci.head.rotation.x = 0.25 * reach;
    handle.rotation.y = 1.1 * sstep(T.turn0, T.turn1, t);
    // 驚き
    const wow = sstep(T.out0 + 0.3, T.out0 + 0.5, t);
    sci.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * wow)); sci.mouth.scale.set(1, 1 + wow, 1);
    // 猫：頭から にゅーっと
    const e = sstep(T.out0, T.out1, t), L = 0.55 * e;
    stream.scale.set(1, Math.max(0.001, L), 1); stream.position.set(NZ.x, NZ.y - L / 2, NZ.z); stream.visible = L > 0.01;
    const hs = t < T.out0 ? 0 : lerp(0.35, 0.95, sstep(T.out0, T.out0 + 0.5, t));
    head.g.scale.setScalar(hs); head.g.position.set(NZ.x, NZ.y - L - 0.2 * hs, NZ.z + 0.04);
    head.g.rotation.z = 0.1 * Math.sin(3 * (t - T.out0)) * e;
    const meow = bump(t, T.meow + 0.25, 0.25);
    head.mouth.scale.set(0.8 + 0.3 * meow, 0.12 + 1.3 * meow, 0.4);
    for (const { p, s } of paws) { p.position.set(NZ.x + s * 0.24 * hs, NZ.y - L - 0.42 * hs, NZ.z + 0.2); p.scale.set(1, 0.7, 1).multiplyScalar(hs > 0.5 ? sstep(T.out1 - 0.3, T.out1, t) : 0); }
    pool.scale.set(lerp(0.001, 0.52, sstep(T.out0 + 0.6, T.out1 + 0.4, t)), 1, lerp(0.001, 0.38, sstep(T.out0 + 0.6, T.out1 + 0.4, t)));
    // カメラ：全体 → 蛇口へ寄る
    const k = sstep(T.push0, T.push1, t), z = sstep(T.sink, T.push0, t);
    cam.position.set(lerp(0.75, 0.05, k), lerp(3.2, 2.75, k), lerp(7.2 - 0.4 * z, 3.6, k));
    cam.lookAt(lerp(0.75, 0.05, k), lerp(1.95, 1.8, k), lerp(0, -0.1, k));
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), lab = buildLab(stage), sink = buildSink(stage);
  function frame(t) {
    stage.draw(t < T.sink ? lab : sink, t, FPS);
    ui.title(t, '猫は<b>液体</b>である', { to: T.title });
    ui.header(t, '猫は液体である', { from: T.header });
    const i = t < EXP[0] || t >= T.sink ? -1 : Math.min(4, Math.floor((t - EXP[0]) / 3));
    if (i >= 0) ui.counter(t, { pill: '実験', num: String(i + 1), unit: '／5', popAt: EXP[i] });
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE, T.note0, T.note1);
    for (const s of EXP) ui.flash(t, s);
    ui.flash(t, T.sink);
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
