// 084 ぴったりはまる4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 場面は4つ（硬貨の筒・引き出し・パズル・100個の玉）。それぞれ同じ動きを3回、だんだん速くくり返す。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ぴったりはまる4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const SANS = '"Noto Sans CJK JP"';

const box = (w, h, d, mat, x, y, z, parent, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, shadow); m.position.set(x, y, z); parent.add(m); return m; };
// 今の回の番号（まだ始まっていなければ -1）
const repOf = (reps, t) => { let r = -1; reps.forEach((x, i) => { if (t >= x[0]) r = i; }); return r; };
const bgTex = (top, bottom) => canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
function baseScene(stage, top, bottom, opt) {
  const scene = new THREE.Scene(); scene.background = bgTex(top, bottom);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 200);
  lights(scene, stage, opt);
  return { scene, cam };
}

// ============ ①硬貨の筒 ============
const COIN_R = 0.5, COIN_T = 0.16, TUBE_H = COIN_T * TL.COIN_N, DROP_Y = 3.4;
const coinFace = () => canvasTex(512, 512, (g, w, h) => {
  const c = w / 2; g.fillStyle = '#f2c14e'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#b8862a'; g.lineWidth = 22; g.beginPath(); g.arc(c, c, 225, 0, TAU); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.arc(c, c, 190, 0, TAU); g.stroke();
  g.fillStyle = '#c99532'; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 60 : 140; g.lineTo(c + r * Math.cos(a), c + r * Math.sin(a)); }
  g.fill();
});
const coinEdge = () => canvasTex(512, 32, (g, w, h) => { g.fillStyle = '#e0ad40'; g.fillRect(0, 0, w, h); g.fillStyle = '#9c6f1f'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h); });
function buildCoins(stage) {
  const { scene, cam } = baseScene(stage, '#3a1d6e', '#120826', { amb: 0.3, sun: 1.3, pos: [3, 8, 5], range: 4, env: 0.45 });
  const table = mesh(new THREE.CircleGeometry(6, 64), M(0x2a1748, { roughness: 0.35, metalness: 0.1 }), false); table.rotation.x = -Math.PI / 2; table.position.y = -0.12; scene.add(table);
  const back = new THREE.PointLight(0xff7ad9, 6, 10); back.position.set(-2, 2.5, -2); scene.add(back);
  const back2 = new THREE.PointLight(0x6ad8ff, 6, 10); back2.position.set(2.2, 1.5, -1.5); scene.add(back2);
  // 筒：外側と内側の透明な壁、上の縁、底
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xd8eeff, transparent: true, opacity: 0.09, roughness: 0.04, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, TUBE_H, 72, 1, true), glass); outer.position.y = TUBE_H / 2; scene.add(outer);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.515, 0.515, TUBE_H, 72, 1, true), glass); inner.position.y = TUBE_H / 2; scene.add(inner);
  const rimM = new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1 });
  const rim = new THREE.Mesh(new THREE.RingGeometry(0.515, 0.58, 72), rimM); rim.rotation.x = -Math.PI / 2; rim.position.y = TUBE_H; scene.add(rim);
  const base = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 72), new THREE.MeshPhysicalMaterial({ color: 0x6a8cff, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1 })); base.position.y = -0.06; scene.add(base);
  // 硬貨10枚
  const face = coinFace(), edge = coinEdge(); edge.wrapS = THREE.RepeatWrapping; edge.repeat.set(6, 1);
  const gold = o => { const m = M(0xffd770, { metalness: 1, roughness: 0.2, ...o }); m.envMapIntensity = 4; return m; };
  const mats = [gold({ map: edge, color: 0xffe2a0 }), gold({ map: face }), gold({ map: face })];
  const geo = new THREE.CylinderGeometry(COIN_R, COIN_R, COIN_T * 0.96, 72);
  const coins = Array.from({ length: TL.COIN_N }, (_, k) => { const m = mesh(geo, mats); m.rotation.y = k * 1.3; scene.add(m); return m; });

  function update(t) {
    const ri = repOf(TL.COIN_REPS, t);
    coins.forEach((c, k) => {
      c.visible = false; c.rotation.x = 0;
      if (ri < 0) { if (k === 0) { c.visible = true; c.position.set(0, 2.75, 0); c.rotation.x = 0.35 * Math.sin(t * 3); } return; }
      const ft = TL.COIN_REPS[ri][2], tl = TL.COIN_LANDS[ri][k], rest = COIN_T / 2 + k * COIN_T;
      const s = 1 - (tl - t) / ft;
      if (s < 0) { // 次に落ちる1枚だけ上で待つ
        return;
      }
      c.visible = true;
      c.position.set(0, s >= 1 ? rest : lerp(DROP_Y, rest, s * s), 0);
    });
    // カメラ：題名の間は回り込み、その後は筒の口よりやや上から。回ごとに少し寄る
    let a = 0.35, d = 4.3;
    if (t < CUT.s1) { const k = sstep(0, CUT.s1, t); a = lerp(-0.6, 0.35, k); d = lerp(5.0, 4.3, k); }
    else d = 4.3 - 0.25 * sstep(CUT.s1, CUT.s2, t);
    cam.position.set(Math.sin(a) * d, 2.35, Math.cos(a) * d); cam.lookAt(0, 1.32, 0);
  }
  return { scene, cam, update, samples: () => 16, bloom: () => 0.2 };
}

// ============ ②引き出し ============
const woodTex = (base, line, seed) => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(seed);
  g.strokeStyle = line; for (let i = 0; i < 14; i++) { g.lineWidth = 1 + 3 * r(); g.globalAlpha = 0.25 + 0.3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + 6 * Math.sin(x / 70 + i)); g.stroke(); }
  g.globalAlpha = 1;
});
const OPEN = 1.4;
function buildDrawer(stage) {
  const { scene, cam } = baseScene(stage, '#0f3b4a', '#06141c', { amb: 0.5, sun: 1.7, pos: [5, 7, 6], range: 5, env: 0.6 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x1a2a33, { roughness: 0.5 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 12), M(0x174556, { roughness: 0.9 }), false); wall.position.set(0, 6, -1.0); scene.add(wall);
  const rimL = new THREE.PointLight(0xffb35c, 10, 10); rimL.position.set(-2.5, 3.5, 2.5); scene.add(rimL);
  const wood = M(0xffffff, { map: woodTex('#b97a45', '#6e3f1c', 3), roughness: 0.55 });
  const wood2 = M(0xffffff, { map: woodTex('#c98a52', '#7a4720', 5), roughness: 0.45 });
  const inside = M(0xe8cfa8, { roughness: 0.8 });
  const WD = 1.9, HT = 2.4, DP = 1.6, FZ = DP / 2;
  const g = new THREE.Group(); g.position.y = 0.15; scene.add(g);
  // 脚
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.14, 0.15, 0.14, M(0x3a2412), sx * 0.8, -0.075, sz * 0.65, g);
  box(0.1, HT, DP, wood, -WD / 2 + 0.05, HT / 2, 0, g); box(0.1, HT, DP, wood, WD / 2 - 0.05, HT / 2, 0, g);
  box(WD + 0.08, 0.1, DP + 0.06, wood, 0, HT - 0.05 + 0.02, 0.02, g); box(WD, 0.1, DP, wood, 0, 0.05, 0, g);
  box(WD, HT, 0.05, inside, 0, HT / 2, -DP / 2 + 0.025, g);
  const inH = (HT - 0.2 - 2 * 0.04) / 3;
  for (let i = 1; i < 3; i++) box(WD - 0.2, 0.04, DP, wood, 0, 0.1 + i * inH + (i - 0.5) * 0.04, 0, g);
  // 引き出し3段（下から 0,1,2）。動くのは 1
  const knobM = M(0xe2b65a, { metalness: 1, roughness: 0.25 });
  const drawers = [0, 1, 2].map(i => {
    const d = new THREE.Group(); d.position.set(0, 0.1 + i * (inH + 0.04) + inH / 2, 0); g.add(d);
    const fw = WD - 0.2 - 0.012, fh = inH - 0.012;
    box(fw, fh, 0.06, wood2, 0, 0, FZ - 0.03, d);
    const knob = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 24), knobM); knob.rotation.x = Math.PI / 2; knob.position.set(0, 0.02, FZ + 0.05); d.add(knob);
    const kb = mesh(new THREE.SphereGeometry(0.1, 24, 16), knobM); kb.scale.z = 0.6; kb.position.set(0, 0.02, FZ + 0.11); d.add(kb);
    // 箱
    const bh = fh - 0.08, bd = DP - 0.12, bz = FZ - 0.06 - bd / 2;
    box(0.04, bh, bd, inside, -fw / 2 + 0.06, -0.02, bz, d); box(0.04, bh, bd, inside, fw / 2 - 0.06, -0.02, bz, d);
    box(fw - 0.12, 0.03, bd, inside, 0, -bh / 2, bz, d); box(fw - 0.12, bh, 0.04, inside, 0, -0.02, bz - bd / 2, d);
    return d;
  });
  // 動く引き出しの中に、たたんだタオル
  const cols = [0xff5c8a, 0xffc93c, 0x3ccf91, 0x4aa8ff, 0xb06bff], r = rng(8);
  cols.forEach((c, i) => { const tw = box(0.28, 0.22, 0.9, M(c, { roughness: 0.95 }), -0.64 + i * 0.32, -inH / 2 + 0.15, 0.05, drawers[1]); tw.rotation.y = (r() - 0.5) * 0.06; });

  function update(t) {
    const ri = repOf(TL.DRAWER_REPS, t);
    let open = OPEN;
    if (ri >= 0) { const [s, d] = TL.DRAWER_REPS[ri], k = clamp((t - s - TL.DRAWER_DELAY) / d); open = OPEN * (1 - k) ** 2.2; }
    drawers[1].position.z = open;
    const k = sstep(CUT.s2, CUT.s3, t);
    cam.position.set(lerp(3.5, 3.25, k), lerp(2.9, 2.75, k), lerp(5.3, 4.9, k)); cam.lookAt(0.1, 1.65, 0.9);
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.25 };
}

// ============ ③最後の1ピース ============
const PC = 4, PR = 5, PS = 0.6, HOLE = [1, 2];
const puzzleTex = () => canvasTex(1024, 1280, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#1f6fe0'); sky.addColorStop(1, '#9fd4ff'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const r = rng(21); g.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) { const x = r() * w, y = 80 + r() * 380; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + k * 40, y + (k % 2) * 14, 36 + 16 * r(), 0, TAU); g.fill(); } }
  // 山（奥は青灰、手前は濃い）
  const mount = (pts, col, snow) => {
    g.fillStyle = col; g.beginPath(); g.moveTo(0, h); pts.forEach(([x, y]) => g.lineTo(x * w, y * h)); g.lineTo(w, h); g.fill();
    if (snow) { g.fillStyle = '#ffffff'; pts.forEach(([x, y], i) => { if (i === 0 || i === pts.length - 1) return; const [px, py] = pts[i - 1], [nx, ny] = pts[i + 1]; if (y < py && y < ny) { g.beginPath(); g.moveTo(x * w, y * h); g.lineTo(lerp(x, px, 0.22) * w, lerp(y, py, 0.22) * h); g.lineTo(lerp(x, (x + px) / 2, 0.3) * w, (y + 0.05) * h); g.lineTo(lerp(x, nx, 0.12) * w, (y + 0.06) * h); g.lineTo(lerp(x, nx, 0.22) * w, lerp(y, ny, 0.22) * h); g.fill(); } }); }
  };
  mount([[0, 0.55], [0.18, 0.38], [0.32, 0.5], [0.55, 0.3], [0.78, 0.47], [0.92, 0.36], [1, 0.45]], '#6f86b8', true);
  mount([[0, 0.66], [0.2, 0.52], [0.42, 0.64], [0.66, 0.5], [0.88, 0.62], [1, 0.58]], '#3e5f8f', true);
  const fld = g.createLinearGradient(0, h * 0.68, 0, h); fld.addColorStop(0, '#4caf50'); fld.addColorStop(1, '#2e7d32');
  g.fillStyle = fld; g.beginPath(); g.moveTo(0, h * 0.72); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * (0.72 + 0.02 * Math.sin(x / 90))); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#5fb6ff'; g.beginPath(); g.ellipse(w * 0.55, h * 0.84, w * 0.3, h * 0.05, 0, 0, TAU); g.fill();
  for (let i = 0; i < 18; i++) { const x = r() * w, y = h * (0.76 + 0.22 * r()); g.fillStyle = '#1e5e24'; g.beginPath(); g.moveTo(x, y - 60); g.lineTo(x - 22, y); g.lineTo(x + 22, y); g.fill(); }
});
// 凸凹の向き：横の辺 hz[j][i]（行 j と j+1 の間）、縦の辺 vt[j][i]（列 i と i+1 の間）
const pr = rng(84);
const HZ = Array.from({ length: PR - 1 }, () => Array.from({ length: PC }, () => (pr() < 0.5 ? 1 : -1)));
const VT = Array.from({ length: PR }, () => Array.from({ length: PC - 1 }, () => (pr() < 0.5 ? 1 : -1)));
// A→B の辺を、外向きに s（+1 で出っぱり、-1 でへこみ、0 で直線）で描く
function edge(path, ax, ay, bx, by, s) {
  const dx = bx - ax, dy = by - ay, nx = dy, ny = -dx; // 反時計回りなので外向きは (dy,-dx)
  const P = (u, n) => path.lineTo(ax + dx * u + nx * n * s, ay + dy * u + ny * n * s);
  if (s) {
    P(0.38, 0); P(0.42, 0.075);
    const cu = 0.5, cn = 0.18, rr = 0.125, a0 = -Math.PI / 2 - 0.72, a1 = -5 * Math.PI / 2 + 0.72;
    for (let i = 0; i <= 20; i++) { const a = lerp(a0, a1, i / 20); P(cu + rr * Math.cos(a), cn + rr * Math.sin(a)); }
    P(0.58, 0.075); P(0.62, 0);
  }
  P(1, 0);
}
function pieceGeo(i, j) {
  const sh = new THREE.Shape(); sh.moveTo(i, j);
  edge(sh, i, j, i + 1, j, j > 0 ? -HZ[j - 1][i] : 0);
  edge(sh, i + 1, j, i + 1, j + 1, i < PC - 1 ? VT[j][i] : 0);
  edge(sh, i + 1, j + 1, i, j + 1, j < PR - 1 ? HZ[j][i] : 0);
  edge(sh, i, j + 1, i, j, i > 0 ? -VT[j][i - 1] : 0);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false });
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / PC, p.getY(k) / PR);
  geo.translate(-(i + 0.5), -(j + 0.5), 0); geo.computeVertexNormals();
  return geo;
}
function buildPuzzle(stage) {
  const { scene, cam } = baseScene(stage, '#26154d', '#0a0718', { amb: 0.35, sun: 1.4, pos: [2, 8, 4], range: 4, env: 0.25 });
  const table = mesh(new THREE.PlaneGeometry(30, 30), M(0x1d4a3a, { roughness: 0.9 }), false); table.rotation.x = -Math.PI / 2; scene.add(table);
  const tray = box(PC * PS + 0.3, 0.06, PR * PS + 0.3, M(0x2b2b33, { roughness: 0.6 }), 0, 0.03, 0, scene);
  void tray;
  const mat = M(0xffffff, { map: puzzleTex(), roughness: 0.45 });
  const board = new THREE.Group(); board.rotation.x = -Math.PI / 2; board.position.y = 0.06; scene.add(board);
  const toWorld = (i, j) => [(i + 0.5) * PS - PC * PS / 2, (j + 0.5) * PS - PR * PS / 2];
  let last = null;
  for (let j = 0; j < PR; j++) for (let i = 0; i < PC; i++) {
    const m = mesh(pieceGeo(i, j), mat); m.scale.set(PS * 0.985, PS * 0.985, PS); const [x, y] = toWorld(i, j); m.position.set(x, y, 0);
    if (i === HOLE[0] && j === HOLE[1]) { const piv = new THREE.Group(); piv.position.set(x, y, 0); m.position.set(0, 0, 0); piv.add(m); board.add(piv); last = piv; }
    else board.add(m);
  }
  const [hx, hy] = toWorld(...HOLE), hole = V3(hx, 0.1, -hy);
  function update(t) {
    const ri = repOf(TL.PIECE_REPS, t);
    let k = 0;
    if (ri >= 0) { const [s, d] = TL.PIECE_REPS[ri]; k = clamp((t - s - TL.PIECE_DELAY) / d); }
    // 降りる(0〜0.45) → 回る(0.4〜0.8) → まっすぐ落ちてはまる(0.8〜1)
    const down = 1 - sstep(0, 0.45, k), drop = clamp((k - 0.8) / 0.2);
    const z = k < 0.8 ? lerp(0.3, 1.6, down) : 0.3 * (1 - drop * drop);
    last.position.z = z; last.rotation.z = (Math.PI / 2) * (1 - sstep(0.4, 0.8, k));
    const cz = sstep(CUT.s3, CUT.s4, t);
    cam.position.set(hole.x + 0.25, lerp(3.0, 2.8, cz), hole.z + lerp(2.2, 2.0, cz)); cam.lookAt(hole.x, 0.3, hole.z - 0.15);
  }
  return { scene, cam, update, samples: () => 12, bloom: () => 0.2 };
}

// ============ ④100個いっせい ============
const PITCH = 0.5, BR = 0.2, BOARD_T = 0.3;
const ballXZ = (r, c) => [-2.25 + c * PITCH, 2.25 - r * PITCH];
function buildBalls(stage) {
  const { scene, cam } = baseScene(stage, '#1c0f3a', '#05030c', { amb: 0.3, sun: 1.5, pos: [3, 10, 6], range: 5, env: 0.35 });
  const table = mesh(new THREE.PlaneGeometry(40, 40), M(0x150c2a, { roughness: 0.6 }), false); table.rotation.x = -Math.PI / 2; table.position.y = -0.06; scene.add(table);
  const plate = box(5.6, 0.06, 5.6, M(0x07070c, { roughness: 0.9 }), 0, -0.03, 0, scene);
  void plate;
  const sh = new THREE.Shape(); sh.moveTo(-2.7, -2.7); sh.lineTo(2.7, -2.7); sh.lineTo(2.7, 2.7); sh.lineTo(-2.7, 2.7); sh.lineTo(-2.7, -2.7);
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) { const [x, z] = ballXZ(r, c), hp = new THREE.Path(); hp.absarc(x, -z, 0.215, 0, TAU, true); sh.holes.push(hp); }
  const bg = new THREE.ExtrudeGeometry(sh, { depth: BOARD_T, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 20 });
  const bmesh = mesh(bg, M(0x1a2036, { roughness: 0.4, metalness: 0.2 })); bmesh.rotation.x = -Math.PI / 2; scene.add(bmesh);
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(BR, 32, 20), new THREE.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 }), 100);
  balls.castShadow = true; balls.receiveShadow = true; scene.add(balls);
  const col = new THREE.Color();
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) balls.setColorAt(r * 10 + c, col.setHSL(r / 10 * 0.83, 0.95, 0.47));
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(1, 1, 1), zero = V3(0, 0, 0), pos = V3();
  const REST = BR, TOP_Y = 3.0;
  function update(t) {
    const ri = repOf(TL.BALL_REPS, t);
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
      const i = r * 10 + c, [x, z] = ballXZ(r, c);
      let y = -1, vis = false;
      if (ri >= 0) {
        const ft = TL.BALL_REPS[ri][2], tl = TL.BALL_LANDS[ri][i], s = 1 - (tl - t) / ft;
        if (s >= 0) { vis = true; y = s >= 1 ? REST : lerp(TOP_Y, REST, s * s); }
      }
      pos.set(x, y, z); mtx.compose(pos, q, vis ? sc : zero); balls.setMatrixAt(i, mtx);
    }
    balls.instanceMatrix.needsUpdate = true;
    // カメラ：手前斜め上 → 最後は真上
    const k = sstep(TL.TOP_MOVE[0], TL.TOP_MOVE[1], t), zoom = sstep(CUT.s4, TL.TOP_MOVE[0], t), endZ = sstep(TL.TOP_MOVE[1], TL.DUR, t);
    const side = V3(0, 9.2 - 0.4 * zoom, 6.6 - 0.3 * zoom), top = V3(0, 14.6 - 0.6 * endZ, 0.001);
    cam.position.copy(side.lerp(top, k)); cam.lookAt(0, 0.2, lerp(0.55, 0, k));
  }
  return { scene, cam, update, samples: t => (t < TL.TOP_MOVE[0] ? 16 : 8), bloom: () => 0.15 };
}

// ============ 自分で出す文字（番号の札と名前） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const base = 'opacity:0;left:540px;will-change:transform;';
  const num = mk(base + `top:205px;font-size:68px;font-family:${SANS};background:#e5484d;padding:2px 38px 8px;border-radius:999px;border:8px solid #000;-webkit-text-stroke:0;`);
  const name = mk(base + 'top:345px;font-size:100px;-webkit-text-stroke:14px #000;');
  return function draw(t) {
    const n = pick(TL.NUMS, t);
    num.style.opacity = n ? 1 : 0; if (n) { num.textContent = n[2]; num.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - n[0]) / 0.15))})`; }
    const nm = pick(TL.NAMES, t);
    name.style.opacity = nm ? 1 : 0; if (nm) { name.textContent = nm[2]; name.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - nm[0]) / 0.15))})`; }
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const scenes = [buildCoins(stage), buildDrawer(stage), buildPuzzle(stage), buildBalls(stage)];
  const text = createText();
  ui.el.title.style.willChange = 'transform';
  function frame(t) {
    const i = t < CUT.s2 ? 0 : t < CUT.s3 ? 1 : t < CUT.s4 ? 2 : 3;
    stage.draw(scenes[i], t, FPS);
    ui.title(t, '<b>ぴったりはまる</b><br>4選', { from: TL.TITLE[0], to: TL.TITLE[1] });
    text(t);
    for (const c of [CUT.s2, CUT.s3, CUT.s4]) ui.flash(t, c, { pre: 0.04, post: 0.2 });
  }
  return { frame };
}
