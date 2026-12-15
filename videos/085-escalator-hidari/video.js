// 085 もしも全員がエスカレーターの左に並んだら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// エスカレーターは 051、人の群れは 006 から写した。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも全員がエスカレーターの左に並んだら', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, P, V, H_TOP, ARRIVE, CHILD_N0 } = TL;

const TH = Math.PI / 6, TAN = Math.tan(TH), COS = Math.cos(TH);
const RISE = P * TAN, SW = 3.4, LANE = 0.85, YT = TAN * H_TOP, GAP = 1.08;
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const metal = (c = 0xc9ced6) => M(c, { metalness: 0.75, roughness: 0.28 });
const SHIRTS = [0xe5484d, 0x22b573, 0x9b59b6, 0xff8a00, 0x3a3f47, 0xf2f2f2, 0x1aa3a3, 0xc0397a, 0x6b4f3a];
const Q = new THREE.Quaternion(), E = new THREE.Euler(), PV = V3();

function textTex(w, h, lines, bg, fg) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [text, px, y] of lines) { g.font = `bold ${px}px "Noto Sans CJK JP"`; g.fillText(text, w / 2, y); }
  });
}

// ============ エスカレーター（051 から。左右の段を別にして、右だけ光らせる） ============
const treadDraw = (g, w, h) => {
  g.fillStyle = '#7d838b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#5b6068'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h);
  g.fillStyle = '#ffd400'; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h); g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
};
function slopeBox(parent, w, h, mat, x, yOff, sh = false) {
  const geo = new THREE.BoxGeometry(w, h, 1); geo.translate(0, yOff, -0.5);
  const m = mesh(geo, mat, sh); m.rotation.x = TH; m.position.x = x; parent.add(m);
  return (h0, len) => { m.position.y = TAN * h0; m.position.z = -h0; m.scale.z = Math.max(0.001, len); };
}
function makeEscalator(parent, topH, ns = 40) {
  const tex = canvasTex(128, 64, treadDraw);
  const mk = () => M(0xffffff, { map: tex, emissive: 0xfff0c8, emissiveIntensity: 0, metalness: 0.4, roughness: 0.45 });
  const topL = mk(), topR = mk();
  const side = M(0x4a4f57, { metalness: 0.5, roughness: 0.4 }), riser = M(0x3a3e45, { metalness: 0.5, roughness: 0.5 });
  const stepH = RISE + 0.5, geo = new THREE.BoxGeometry(SW / 2, stepH, P);
  const halves = [[-SW / 4, topL], [SW / 4, topR]].map(([x, top]) => {
    const im = new THREE.InstancedMesh(geo, [side, side, top, side, riser, side], ns);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; parent.add(im); return { im, x };
  });
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(slopeBox(parent, 0.14, 2.0, metal(), s * (SW / 2 + 0.07), 0.4, true));
    parts.push(slopeBox(parent, 0.34, 0.24, M(0x121212, { roughness: 0.35 }), s * (SW / 2 + 0.12), 1.47, true));
    parts.push(slopeBox(parent, 0.7, 0.16, metal(0xaab0b8), s * (SW / 2 + 0.5), 0.95));
  }
  parts.push(slopeBox(parent, SW + 1.6, 2.0, metal(0xb7bdc5), 0, -1.45, true));
  const comb = mesh(new THREE.BoxGeometry(SW, 0.04, 1.8), metal(0xb0b6be), false); comb.position.set(0, 0.02, 0.9); parent.add(comb);
  const combT = mesh(new THREE.BoxGeometry(SW, 0.04, 1.6), metal(0xb0b6be), false); combT.position.set(0, TAN * topH + 0.02, -topH - 0.8); parent.add(combT);
  const X = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const f of parts) f(0, topH / COS);
  function update(t) {
    const noseAt = V * t, base = Math.floor((-1 - noseAt) / P);
    for (const { im, x } of halves) {
      for (let i = 0; i < ns; i++) {
        const n = noseAt + (base + i) * P;
        if (n + P > topH || n < -0.7) { im.setMatrixAt(i, Z); continue; }
        X.makeTranslation(x, TAN * Math.max(0, n) - stepH / 2, -(n + P / 2)); im.setMatrixAt(i, X);
      }
      im.instanceMatrix.needsUpdate = true;
    }
  }
  return { update, topL, topR };
}

// ============ 人物（051 から） ============
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
function person(parent, { shirt, cap = null, bag = false }) {
  const f = makeFigure({ shirt, cap, standing: true }); parent.add(f.g);
  f.legs = legPivots(f); f.g.rotation.y = Math.PI;
  if (bag) { const b = mesh(new RoundedBoxGeometry(0.7, 0.85, 0.35, 4, 0.1), M(0x23262d, { roughness: 0.8 })); b.position.set(0, 1.62, -0.6); f.inner.add(b); }
  return f;
}
const stand = (f, x, n, lift = 0) => f.g.position.set(x, TAN * Math.max(0, n) + lift, -(n + P / 2));
const walkLegs = (f, t, k = 1, hz = 1.6) => { const a = 0.45 * k * Math.sin(TAU * hz * t); f.legs[0].rotation.x = a; f.legs[1].rotation.x = -a; };
const popScale = (t, a) => (t < a ? 0 : sstep(a, a + 0.15, t) * (1 + 0.3 * bump(t, a + 0.18, 0.08)));

// 左の段に立つ人。2段おきに並び、上に着くと左へ歩いて消える
function makeLeftRiders(parent, k, seed, topH) {
  const r = rng(seed);
  const list = Array.from({ length: k }, (_, i) => person(parent, { shirt: SHIRTS[(i * 4 + seed) % 9], bag: r() < 0.35 }));
  const Lw = 2 * P * k;
  function update(t) {
    list.forEach((f, i) => {
      const n = ((V * t + i * 2 * P) % Lw + Lw) % Lw;
      if (n <= topH) { stand(f, -LANE, n); walkLegs(f, t, 0); f.g.scale.setScalar(sstep(-0.01, 0.35, n)); f.g.rotation.y = Math.PI; }
      else {
        const d = n - topH; f.g.position.set(-LANE - 1.1 * d, TAN * topH, -(topH + P / 2 + 0.6 * d));
        f.g.rotation.y = Math.PI + 0.9; walkLegs(f, t + i, 1); f.g.scale.setScalar(1 - sstep(Lw - topH - 1.4, Lw - topH - 0.2, d));
      }
    });
  }
  return { list, update };
}
// 首を子どものほうへ向ける（体は -z 向き）
function lookAtTarget(f, target, k) {
  f.head.getWorldPosition(PV);
  const a = clamp(Math.atan2(-(target.x - PV.x), -(target.z - PV.z)), -1.7, 1.7) * k;
  f.head.rotation.y = a; f.inner.rotation.y = 0.25 * a;
  f.head.rotation.x = clamp(-0.4 * (target.y - PV.y) / 4, -0.4, 0.4) * k;
}

// ============ 人の群れ（006 から） ============
const SKIN = 0xf1c9a5, HALF = 1.15;
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.8, 4, 12); bodyGeo.translate(0, 0.75 - HALF, 0);
  const headGeo = new THREE.SphereGeometry(0.36, 16, 12); headGeo.translate(0, 1.94 - HALF, 0);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff), n);
  const head = new THREE.InstancedMesh(headGeo, M(SKIN, { roughness: 0.7 }), n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), 2 * n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) body.setColorAt(i, c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]));
  for (const m of [body, head, eyes]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  eyes.castShadow = false;
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const EL = new THREE.Matrix4().makeTranslation(-0.13, 1.94 - HALF + 0.05, 0.32), ER = new THREE.Matrix4().makeTranslation(0.13, 1.94 - HALF + 0.05, 0.32);
  return {
    g, n,
    set(i, pos, quat, s) {
      if (s <= 0) { body.setMatrixAt(i, Z); head.setMatrixAt(i, Z); eyes.setMatrixAt(2 * i, Z); eyes.setMatrixAt(2 * i + 1, Z); return; }
      B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      eyes.setMatrixAt(2 * i, X.multiplyMatrices(B, EL)); eyes.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, ER));
    },
    flush() { for (const m of [body, head, eyes]) m.instanceMatrix.needsUpdate = true; },
  };
}
// 折れ線の道のり。at(s) で位置と、前（s が小さいほう）を向く角度を返す
function makePath(pts) {
  const seg = [], acc = [0];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); seg.push(d); acc.push(acc[i - 1] + d); }
  const L = acc[acc.length - 1];
  function at(s) {
    s = clamp(s, 0, L); let i = 1; while (i < acc.length - 1 && acc[i] < s) i++;
    const a = pts[i - 1], b = pts[i], k = (s - acc[i - 1]) / Math.max(1e-6, seg[i - 1]);
    return { x: lerp(a[0], b[0], k), y: lerp(a[1], b[1], k), z: lerp(a[2], b[2], k), yaw: Math.atan2(a[0] - b[0], a[2] - b[2]) };
  }
  return { L, at };
}

// ============ 場面 A・E：エスカレーター ============
function posterTex() {
  return canvasTex(1200, 800, (g, w, h) => {
    g.fillStyle = '#fffdf5'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d7263d'; g.lineWidth = 36; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#123a7a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 230px "Noto Sans CJK JP"'; g.fillText('歩かずに', w / 2, 270);
    g.font = 'bold 112px "Noto Sans CJK JP"'; g.fillText('2列でお乗りください', w / 2, 580);
  });
}
function buildEsc(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b2824);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.75, sun: 1.2, pos: [6, 22, 10], range: 22 });
  const tile = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9bfa8'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); } }, [2, 2]);
  const wallM = M(0xffffff, { map: tile, roughness: 0.8 });
  // ホームの床・天井・柱
  const floor = mesh(new THREE.PlaneGeometry(18, 64), M(0x8d8a84, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 31); scene.add(floor);
  const tact = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 64), M(0xffd400, { roughness: 0.7 })); tact.rotation.x = -Math.PI / 2; tact.position.set(6.5, 0.01, 31); scene.add(tact);
  const ceil = mesh(new THREE.BoxGeometry(18, 0.3, 64), M(0xd9d4c8), false); ceil.position.set(0, 9.2, 32); scene.add(ceil);
  for (const z of [5, 12, 19, 26, 33]) { const l = new THREE.Mesh(new THREE.BoxGeometry(5, 0.1, 0.5), glowM(0xffffff, 1.5)); l.position.set(0, 9.0, z); scene.add(l); }
  for (const z of [7, 17, 27]) for (const x of [-4.6, 4.6]) { const c = mesh(new THREE.BoxGeometry(0.8, 9.2, 0.8), wallM); c.position.set(x, 4.6, z); scene.add(c); }
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.3, 9.2, 64), wallM, false); w.position.set(s * 9, 4.6, 32); scene.add(w); }
  // 坂のトンネル（壁と天井）
  const adCols = ['#e5484d', '#2f7df6', '#22b573', '#ff8a00', '#9b59b6'];
  const tunWall = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#ece6d8'; g.fillRect(0, 0, w, h); adCols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 100 + 20, 30, 70, 60); g.fillStyle = '#fff'; g.fillRect(i * 100 + 30, 45, 50, 8); }); });
  tunWall.wrapS = THREE.RepeatWrapping; tunWall.repeat.set(4, 1);
  const tw = [];
  for (const s of [-1, 1]) tw.push(slopeBox(scene, 0.3, 10, M(0xffffff, { map: tunWall, roughness: 0.8 }), s * 3.9, 4.0));
  tw.push(slopeBox(scene, 8.1, 0.3, M(0xd9d4c8), 0, 9.3));
  for (const f of tw) f(0, H_TOP / COS);
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(5.2, 9.2, 0.3), wallM, false); w.position.set(s * 6.4, 4.6, 0); scene.add(w); }
  // 降り口：床・奥の壁・貼り紙
  const land = mesh(new THREE.BoxGeometry(12, 0.4, 8), M(0x8d8a84, { roughness: 0.8 })); land.position.set(0, YT - 0.2, -H_TOP - 4); scene.add(land);
  const back = mesh(new THREE.BoxGeometry(14, 12, 0.4), wallM, false); back.position.set(0, YT + 6, -H_TOP - 6.5); scene.add(back);
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.3, 12, 8), wallM, false); w.position.set(s * 4.2, YT + 6, -H_TOP - 2.6); scene.add(w); }
  const lc = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.3, 8), M(0xd9d4c8)); lc.position.set(0, YT + 9.4, -H_TOP - 2.6); scene.add(lc);
  const posterFrame = mesh(new THREE.BoxGeometry(5.6, 3.8, 0.1), M(0x9aa0a8, { metalness: 0.5, roughness: 0.4 }), false); posterFrame.position.set(0, YT + 3.4, -H_TOP - 6.25); scene.add(posterFrame);
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 3.6), new THREE.MeshBasicMaterial({ map: posterTex(), color: new THREE.Color(0.92, 0.92, 0.92) })); poster.position.set(0, YT + 3.4, -H_TOP - 6.19); scene.add(poster);
  const pl = new THREE.PointLight(0xfff2d0, 8, 14, 1.5); pl.position.set(0, YT + 5.5, -H_TOP - 2); scene.add(pl);

  const esc = makeEscalator(scene, H_TOP);
  const riders = makeLeftRiders(scene, 10, 3, H_TOP);
  // ホームの列（乗り口の後ろ）
  const r = rng(8);
  const queue = Array.from({ length: 34 }, (_, j) => person(scene, { shirt: SHIRTS[(j * 5 + 2) % 9], bag: r() < 0.35 }));
  // 子ども
  const child = makeFigure({ standing: true, cap: 0xffd23f, shirt: 0xff7a45 }); child.legs = legPivots(child); child.g.scale.setScalar(0.62); scene.add(child.g);
  const randoseru = mesh(new RoundedBoxGeometry(0.8, 0.9, 0.45, 4, 0.12), M(0xc0392b, { roughness: 0.5 })); randoseru.position.set(0, 1.65, -0.62); child.inner.add(randoseru);
  // 右の光：スポットライトと光の帯
  const spot = new THREE.SpotLight(0xfff0c0, 0, 0, 0.32, 0.6, 0); spot.position.set(LANE + 3, YT + 14, -H_TOP / 2 + 4); spot.target.position.set(LANE, YT / 2, -H_TOP / 2); scene.add(spot, spot.target);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beams = [];
  for (let i = 0; i < 3; i++) {
    const h0 = 1.5 + i * 3.6, b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12, 0.6), beamM);
    b.position.set(LANE + 1.4, TAN * h0 + 6, -h0); b.rotation.z = -0.22; scene.add(b); beams.push(b);
  }

  const childPos = V3(), look = V3(), camP = V3(), tmp = V3(), tmp2 = V3();
  function childState(t) {
    // 走る → ひょいと乗る → 上がる → 降りて貼り紙の前へ
    if (t < T.dash) return { x: 2.1, y: 0, z: 26, run: 0, vis: 0 };
    if (t < T.hop) { const k = (t - T.dash) / (T.hop - T.dash); return { x: lerp(2.1, LANE, sstep(0.75, 1, k)), y: 0, z: lerp(16, 0.6, k), run: 1, vis: 1 }; }
    const hopY = 0.5 * bump(t, T.hop + 0.12, 0.12);
    if (t < ARRIVE) { const n = CHILD_N0 + V * (t - T.hop); return { x: LANE, y: TAN * Math.max(0, n) + hopY, z: -(n + P / 2), run: 0, vis: 1 }; }
    const w = sstep(ARRIVE, ARRIVE + 0.9, t);
    return { x: lerp(LANE, 0.6, w), y: YT, z: -(H_TOP + P / 2) - 2.6 * w, run: t < ARRIVE + 0.9 ? 1 : 0, vis: 1 };
  }
  function update(t) {
    const isE = t >= T.back;
    esc.update(t);
    riders.update(t);
    // 右だけ光る
    const glow = isE ? sstep(T.back, T.back + 0.6, t) : 0;
    esc.topR.emissiveIntensity = 0.55 * glow; spot.intensity = 14 * glow; beamM.opacity = 0.1 * glow;
    // ホームの列
    queue.forEach((f, j) => {
      const a = isE ? -9 : (j < 5 ? TL.POP_A[j] : 99);
      f.g.position.set(-LANE, 0, 1.3 + j * GAP); f.g.scale.setScalar(popScale(t, a));
      f.inner.rotation.z = 0.03 * Math.sin(TAU * 0.4 * t + j); f.head.rotation.set(0, 0, 0); f.inner.rotation.y = 0;
    });
    // 子ども
    const c = childState(t);
    child.g.position.set(c.x, c.y, c.z); child.g.rotation.y = Math.PI; child.g.scale.setScalar(0.62 * c.vis);
    walkLegs(child, t, c.run, 3.0); child.inner.rotation.x = c.run && t < T.hop ? 0.15 : 0;
    child.armR.rotation.x = child.armL.rotation.x = 0;
    if (c.run && t < T.hop) { child.armR.rotation.x = 0.6 * Math.sin(TAU * 3 * t); child.armL.rotation.x = -child.armR.rotation.x; }
    child.head.rotation.x = t > ARRIVE + 0.9 ? -0.35 * sstep(ARRIVE + 0.9, ARRIVE + 1.3, t) : 0;
    // 左の全員が首だけ動かして、子どもを目で追う
    childPos.set(c.x, c.y + 1.4, c.z);
    const lk = isE ? sstep(T.dash + 0.2, T.dash + 0.6, t) : 0;
    for (const f of [...riders.list, ...queue]) { if (lk > 0) lookAtTarget(f, childPos, lk); else { f.head.rotation.set(0, 0, 0); f.inner.rotation.y = 0; } }
    // カメラ
    if (!isE) {
      const k = t / T.platform;
      cam.position.set(3.4 - 0.5 * k, 6.2, 14 - 1.6 * k); cam.lookAt(-0.2, 3.8, -6);
    } else {
      // E1：下の右から坂を見上げる
      const k1 = sstep(T.back, T.hop, t);
      camP.set(4.6 - 0.6 * k1, 4.0, 13 - 2.0 * k1); look.set(0.6, 4.2, -6);
      // E2：子どもの右後ろについて上がる
      if (t > T.hop - 0.2) {
        tmp.set(c.x + 3.0, c.y + 3.6, c.z + 6.5); tmp2.set(c.x - 0.9, c.y + 2.4, c.z - 5);
        const k2 = sstep(T.hop - 0.2, T.hop + 0.7, t); camP.lerp(tmp, k2); look.lerp(tmp2, k2);
      }
      // E3：貼り紙の正面へ
      if (t > ARRIVE - 0.3) {
        const k3 = sstep(ARRIVE - 0.3, T.poster + 0.2, t), push = sstep(T.poster, TL.DUR, t);
        tmp.set(0.5, YT + 2.9, -H_TOP + 3.2 - 1.2 * push); tmp2.set(0, YT + 3.0, -H_TOP - 6.3);
        camP.lerp(tmp, k3); look.lerp(tmp2, k3);
      }
      cam.position.copy(camP); cam.lookAt(look);
    }
  }
  return { scene, cam, update, samples: t => (t >= T.dash && t < ARRIVE + 1 ? 10 : 6), bloom: () => 0.3 };
}

// ============ 場面 B：ホーム ============
function buildPlatform(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b2824);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 400);
  lights(scene, stage, { amb: 0.8, sun: 1.3, pos: [8, 30, 30], range: 40, size: 4096 });
  const floor = mesh(new THREE.BoxGeometry(10.6, 1.2, 80), M(0x8d8a84, { roughness: 0.8 })); floor.position.set(-0.7, -0.6, 37); scene.add(floor);
  const tact = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 80), M(0xffd400, { roughness: 0.7 })); tact.rotation.x = -Math.PI / 2; tact.position.set(3.7, 0.01, 37); scene.add(tact);
  const bed = mesh(new THREE.PlaneGeometry(14, 90), M(0x4b4640, { roughness: 1 }), false); bed.rotation.x = -Math.PI / 2; bed.position.set(11.5, -1.3, 37); scene.add(bed);
  // 左の壁と広告
  const adT = canvasTex(1024, 128, (g, w, h) => { g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, w, h); ['#e5484d', '#2f7df6', '#22b573', '#ff8a00', '#9b59b6', '#1aa3a3'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 170 + 15, 22, 140, 84); }); });
  adT.wrapS = THREE.RepeatWrapping; adT.repeat.set(5, 1);
  const wall = mesh(new THREE.BoxGeometry(0.4, 6, 80), M(0xffffff, { map: adT, roughness: 0.8 }), false); wall.position.set(-6.2, 3, 37); scene.add(wall);
  // 電車：3両。銀の車体、緑の帯、窓、開いたドア
  const doors = [];
  const bodyM = M(0xd5d9de, { metalness: 0.45, roughness: 0.35 }), stripeM = M(0x22b573, { roughness: 0.5 }), winM = M(0x1d2733, { roughness: 0.2, metalness: 0.3 }), doorM = M(0x101418, { roughness: 0.9 });
  for (const cz of [12, 32.5, 53]) {
    const car = mesh(new RoundedBoxGeometry(3.0, 3.8, 19.6, 4, 0.3), bodyM); car.position.set(7.4, 1.7, cz); scene.add(car);
    const st = mesh(new THREE.BoxGeometry(0.05, 0.3, 19.4), stripeM, false); st.position.set(5.88, 1.2, cz); scene.add(st);
    for (const dz of [-7.2, -2.4, 2.4, 7.2]) {
      const d = mesh(new THREE.BoxGeometry(0.06, 2.6, 1.4), doorM, false); d.position.set(5.88, 1.1, cz + dz); scene.add(d); doors.push(cz + dz);
    }
    for (const dz of [-4.8, 0, 4.8]) { const w = mesh(new THREE.BoxGeometry(0.06, 1.1, 2.8), winM, false); w.position.set(5.88, 2.4, cz + dz); scene.add(w); }
  }
  // エスカレーター（奥へ上る）と、上の壁
  const esc = makeEscalator(scene, H_TOP);
  const riders = makeLeftRiders(scene, 10, 5, H_TOP);
  const over = mesh(new THREE.BoxGeometry(24, 18, 0.6), M(0xd9d4c8), false); over.position.set(2, 13.5, -4.5); scene.add(over);
  // 列
  const r = rng(12), NQ = 5 + TL.JOIN_B.length;
  const queue = Array.from({ length: NQ }, (_, j) => person(scene, { shirt: SHIRTS[(j * 5 + 2) % 9], bag: r() < 0.35 }));
  const doorFor = z => doors.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a));
  function update(t) {
    esc.update(t); riders.update(t);
    queue.forEach((f, j) => {
      const z = 1.3 + j * GAP;
      f.head.rotation.set(0, 0, 0); f.inner.rotation.y = 0;
      if (j < 5) { f.g.position.set(-LANE, 0, z); f.g.rotation.y = Math.PI; f.g.scale.setScalar(1); walkLegs(f, t, 0); return; }
      const a = TL.JOIN_B[j - 5], s = a - 0.7, dz = doorFor(z);
      if (t < s) { f.g.scale.setScalar(0); return; }
      const k = sstep(s, a, t);
      const x = lerp(5.4, -LANE, k), zz = lerp(dz, z, k);
      f.g.position.set(x, 0, zz); f.g.scale.setScalar(sstep(s, s + 0.12, t));
      f.g.rotation.y = k < 1 ? Math.atan2(-LANE - 5.4, z - dz) * (1 - sstep(a - 0.15, a, t)) + Math.PI * sstep(a - 0.15, a, t) : Math.PI;
      walkLegs(f, t + j, k < 1 ? 1 : 0, 2.2);
    });
    const k = sstep(T.platform, T.stairs, t);
    cam.position.set(6.5, lerp(13, 18, k), lerp(32, 52, k)); cam.lookAt(0.5, 1.0, lerp(8, 17, k));
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.25 };
}

// ============ 場面 C：階段と改札 ============
const HC = 19 * P, YC = TAN * HC;
function buildStairs(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b2824);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 400);
  lights(scene, stage, { amb: 0.8, sun: 1.3, pos: [12, 34, 40], range: 45, size: 4096 });
  const floorM = M(0xb9b4aa, { roughness: 0.8 }), wallM = M(0xe9e1cf, { roughness: 0.8 });
  const up = mesh(new THREE.BoxGeometry(30, 0.6, 30), floorM); up.position.set(0, YC - 0.3, -15); scene.add(up);
  const low = mesh(new THREE.BoxGeometry(30, 0.6, 80), floorM); low.position.set(0, -0.3, 54); scene.add(low);
  const front = mesh(new THREE.BoxGeometry(30, YC, 0.4), wallM, false); front.position.set(0, YC / 2, 0.0); scene.add(front);
  front.scale.x = 1; // 上の階の縁の壁（階段とエスカレーターの所は穴）
  for (const [x, w] of [[-10.25, 9.5], [10.25, 9.5]]) { const sw = mesh(new THREE.BoxGeometry(w, YC, 14.4), wallM); sw.position.set(x, YC / 2, 7.2); scene.add(sw); }
  scene.remove(front);
  // 階段 20段
  const stepM = M(0xc9c3b6, { roughness: 0.8 }), noseM = M(0xffd400, { roughness: 0.6 });
  for (let k = 0; k < 20; k++) {
    const top = YC * (1 - (k + 1) / 20), b = mesh(new THREE.BoxGeometry(4.5, Math.max(0.05, top), 0.7), stepM); b.position.set(-2.75, top / 2, k * 0.7 + 0.35); scene.add(b);
    const n = mesh(new THREE.BoxGeometry(4.5, 0.03, 0.08), noseM, false); n.position.set(-2.75, top + 0.01, k * 0.7 + 0.04); scene.add(n);
  }
  for (const x of [-5.1, -0.4]) { const rail = mesh(new THREE.CylinderGeometry(0.06, 0.06, 16.2, 8), metal()); rail.rotation.x = Math.atan2(14, YC) ; rail.position.set(x, YC / 2 + 1.0, 7); scene.add(rail); }
  // 隣のエスカレーター（下の階から上へ）
  const rig = new THREE.Group(); rig.position.set(2.6, 0, 14); scene.add(rig);
  const esc = makeEscalator(rig, HC, 50);
  const riders = makeLeftRiders(rig, 12, 7, HC);
  // 改札機 8台
  const gateM = M(0xd9dde3, { roughness: 0.35, metalness: 0.2 });
  const GX = [-9.5, -7.8, -6.1, -4.4, -2.7, -1.0, 0.7, 2.4, 4.1, 5.8];
  for (const x of GX) {
    const g = new THREE.Group(); g.position.set(x, 0, 24); scene.add(g);
    const body = mesh(new RoundedBoxGeometry(0.7, 1.9, 3.2, 4, 0.12), gateM); body.position.y = 0.95; g.add(body);
    const tp = mesh(new THREE.BoxGeometry(0.74, 0.06, 3.24), M(0x2b2f36), false); tp.position.y = 1.9; g.add(tp);
    const rd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), glowM(0x46a8ff, 1.3)); rd.position.set(0, 1.95, 1.1); g.add(rd);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.4), new THREE.MeshBasicMaterial({ map: textTex(1000, 140, [['改札', 100, 75]], '#1d5fbf', '#fff') })); sign.position.set(-2, 5.2, 20); scene.add(sign);
  // 列の道のり：上の階 → 階段 → 改札 → 外
  const pts = [[-2.75, YC, -24], [-2.75, YC, 0]];
  for (let k = 0; k < 20; k++) pts.push([-2.75, YC * (1 - (k + 1) / 20), k * 0.7 + 0.35]);
  pts.push([-2.75, 0, 16], [-3.55, 0, 20], [-3.55, 0, 28], [-3.55, 0, 95]);
  const path = makePath(pts), NP = Math.ceil(path.L / GAP), crowd = makeCrowd(NP, 31); scene.add(crowd.g);
  const sc = 1.35;
  function update(t) {
    esc.update(t); riders.update(t);
    const tail = lerp(24, path.L, sstep(T.stairs + 0.15, 10.4, t) ** 0.9);
    for (let i = 0; i < NP; i++) {
      const s = i * GAP, p = path.at(s);
      const vis = s < tail ? sc * Math.min(1, (tail - s) / 1.5) : 0;
      PV.set(p.x + 0.12 * Math.sin(i * 2.1), p.y + HALF * sc, p.z); Q.setFromEuler(E.set(0, p.yaw, 0));
      crowd.set(i, PV, Q, vis);
    }
    crowd.flush();
    const k = sstep(T.stairs, T.town, t);
    cam.position.set(14, lerp(17, 21, k), lerp(46, 58, k)); cam.lookAt(-2.5, 2.5, lerp(10, 16, k));
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.25 };
}

// ============ 場面 D：町（上空） ============
function buildTown(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd0f5);
  scene.fog = new THREE.Fog(0x9fd0f5, 500, 1100);
  const cam = new THREE.PerspectiveCamera(50, W / H, 1, 3000);
  lights(scene, stage, { amb: 0.75, sun: 1.5, pos: [120, 260, 160], range: 220, size: 4096 });
  const plane = (w, d, x, z, c, y = 0.03) => { const p = mesh(new THREE.PlaneGeometry(w, d), M(c, { roughness: 1 }), false); p.rotation.x = -Math.PI / 2; p.position.set(x, y, z); scene.add(p); return p; };
  plane(2400, 2400, 40, 80, 0x8b9287, 0);
  plane(50, 14, 0, -50, 0xd8cdb8);           // 駅前
  plane(14, 136, 0, 15, 0xe2d6bf);           // 商店街
  plane(260, 14, 45, 81, 0x4a4f57, 0.04);    // 交差する通り
  plane(14, 160, 70, 160, 0x4a4f57, 0.04);   // となりの駅への通り
  // 店：日よけつき
  const r = rng(5), awn = [0xd7263d, 0x22b573, 0x2f7df6, 0xff8a00, 0xffd23f, 0x9b59b6];
  const walls = [0xf2ece0, 0xe8d8c4, 0xdfe6ee, 0xf5e1d0];
  const shop = (x, z, w, d, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const h = 5 + r() * 6;
    const b = mesh(new THREE.BoxGeometry(w, h, d), M(walls[Math.floor(r() * 4)], { roughness: 0.85 })); b.position.set(0, h / 2, -d / 2); g.add(b);
    const a = mesh(new THREE.BoxGeometry(w * 0.92, 0.3, 2.2), M(awn[Math.floor(r() * awn.length)], { roughness: 0.6 })); a.position.set(0, 3.4, 0.9); a.rotation.x = 0.35; g.add(a);
    const sgn = mesh(new THREE.BoxGeometry(w * 0.7, 1.1, 0.2), M(awn[Math.floor(r() * awn.length)], { roughness: 0.6 })); sgn.position.set(0, h - 0.8, 0.1); g.add(sgn);
  };
  for (let z = -38; z < 70; z += 9) { shop(-7.5, z, 8.4, 10, Math.PI / 2); shop(7.5, z, 8.4, 10, -Math.PI / 2); }
  for (let x = -60; x < 170; x += 9) { if (Math.abs(x) < 11 || Math.abs(x - 70) < 11) continue; shop(x, 73.5, 8.4, 10, 0); shop(x, 88.5, 8.4, 10, Math.PI); }
  for (let z = 98; z < 228; z += 9) { shop(62.5, z, 8.4, 10, Math.PI / 2); shop(77.5, z, 8.4, 10, -Math.PI / 2); }
  // 周りのビル
  const bl = [];
  const near = (x, z) => (Math.abs(x) < 24 && z > -80 && z < 95) || (z > 62 && z < 100 && x > -80 && x < 180) || (Math.abs(x - 70) < 24 && z > 62 && z < 260) || (Math.abs(x) < 40 && z < -40 && z > -90) || (Math.abs(x - 70) < 40 && z > 225 && z < 265);
  for (let x = -240; x <= 320; x += 14) for (let z = -260; z <= 420; z += 14) { if (near(x, z)) continue; bl.push([x + (r() - 0.5) * 3, z + (r() - 0.5) * 3, 6 + r() * 18, Math.floor(r() * 4)]); }
  const bgeo = new THREE.BoxGeometry(10, 1, 10); bgeo.translate(0, 0.5, 0);
  const bim = new THREE.InstancedMesh(bgeo, M(0xffffff, { roughness: 0.85 }), bl.length); bim.frustumCulled = false; bim.castShadow = bim.receiveShadow = true; scene.add(bim);
  const D = new THREE.Object3D(), C = new THREE.Color(), bcol = [0xc9ccd2, 0xd8cfc0, 0xaeb7c2, 0xe6e1d6];
  bl.forEach(([x, z, h, c], i) => { D.position.set(x, 0, z); D.scale.set(1, h, 1); D.updateMatrix(); bim.setMatrixAt(i, D.matrix); bim.setColorAt(i, C.setHex(bcol[c])); });
  // 駅（看板つき）
  const station = (x, z, label, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const b = mesh(new THREE.BoxGeometry(46, 14, 18), M(0xf4f4f2, { roughness: 0.7 })); b.position.y = 7; g.add(b);
    const band = mesh(new THREE.BoxGeometry(46.4, 2, 18.4), M(0x1d5fbf, { roughness: 0.5 })); band.position.y = 11; g.add(band);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(label.length * 9 + 8, 11), new THREE.MeshBasicMaterial({ map: textTex(label.length * 180 + 160, 220, [[label, 170, 115]], '#1d5fbf', '#ffffff'), side: THREE.DoubleSide }));
    s.position.set(0, 21, 0); s.rotation.x = -0.5; g.add(s);
    return g;
  };
  station(0, -64, '駅', 0);
  station(70, 248, 'となりの駅', 0);
  // 列の道のり
  const p1 = []; for (let z = -54; z <= 81; z += 1) { const k = (z + 54) / 135; p1.push([3.6 * Math.sin((z + 54) * 0.09) * Math.sin(Math.PI * k), 0, z]); }
  const p2 = []; for (let z = 238; z >= 81; z -= 1) { const k = (238 - z) / 157; p2.push([70 + 3.6 * Math.sin((238 - z) * 0.085) * Math.sin(Math.PI * k), 0, z]); }
  for (let x = 69; x >= 2; x -= 1) p2.push([x, 0, 81 + 3.2 * Math.sin((70 - x) * 0.09) * Math.sin(Math.PI * (70 - x) / 68)]);
  const path1 = makePath(p1), path2 = makePath(p2), sc = 2.6, gap = 2.0;
  const n1 = Math.ceil(path1.L / gap), n2 = Math.ceil(path2.L / gap), crowd = makeCrowd(n1 + n2, 55); scene.add(crowd.g);
  const keys = [
    [T.town, V3(18, 34, -14), V3(0, 0, -44)],
    [12.3, V3(60, 120, 70), V3(8, 0, 10)],
    [T.merge, V3(150, 300, 250), V3(40, 0, 80)],
    [T.back, V3(160, 320, 270), V3(40, 0, 82)],
  ];
  function update(t) {
    const tail1 = path1.L * sstep(T.town + 0.1, T.merge, t), tail2 = path2.L * clamp((t - T.other) / (T.merge - T.other), 0, 1);
    const jolt = bump(t, T.merge + 0.15, 0.2);
    const put = (path, n, off, tail) => {
      for (let i = 0; i < n; i++) {
        const s = i * gap, p = path.at(s), vis = s < tail ? sc * Math.min(1, (tail - s) / 3) : 0;
        const near = Math.max(0, 1 - (path.L - s) / 20);
        PV.set(p.x, HALF * sc + 2.5 * jolt * near * Math.abs(Math.sin(i * 1.7)), p.z); Q.setFromEuler(E.set(0, p.yaw, 0));
        crowd.set(off + i, PV, Q, vis);
      }
    };
    put(path1, n1, 0, tail1); put(path2, n2, n1, tail2);
    crowd.flush();
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const [ta, pa, la] = keys[i], [tb, pb, lb] = keys[i + 1], k = sstep(ta, tb, t);
    cam.position.lerpVectors(pa, pb, k); PV.lerpVectors(la, lb, k); cam.lookAt(PV);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.2 };
}

export default function ({ ui }) {
  const stage = createStage();
  const esc = buildEsc(stage), plat = buildPlatform(stage), stairs = buildStairs(stage), town = buildTown(stage);
  const pick = t => (t < T.platform || t >= T.back ? esc : t < T.stairs ? plat : t < T.town ? stairs : town);
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, 'もしも全員が<br><b>エスカレーターの左</b>に並んだら', { to: T.title });
    ui.header(t, 'もしも全員が左に並んだら', { from: T.title - 0.2 });
    if (t >= TL.POP_A[0]) { const L = TL.lenText(t); ui.counter(t, { pill: '左の列', label: '長さ', num: L.num, unit: L.unit, popAt: TL.lastPop(t) }); }
    for (const at of [T.platform, T.stairs, T.town, T.back]) ui.flash(t, at);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
