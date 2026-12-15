// 024 ドミノは1.5倍の大きさを倒せる
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 倒れ方は物理エンジンを使わず、時刻から角度を決める式（phi）で書く。
import * as THREE from 'three';
import { createStage, W, H as SH } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ドミノは1.5倍の大きさを倒せる', duration: TL.DUR, fps: TL.FPS };
const { FPS, H, NMAX, CUT, hm, hitAt, nLin } = TL;
const DOWN = V3(0, -1, 0);

// ============ 並べ方（単位 m） ============
const DESK = 0.70;
const hh = [], Wd = [], Th = [], back = [], front = [], base = [], gap = [], theta = [], rest = [];
for (let n = 1; n <= NMAX + 1; n++) { hh[n] = hm(n); Wd[n] = 0.5 * hh[n]; Th[n] = 0.16 * hh[n]; base[n] = n <= 13 ? DESK : 0; }
back[1] = 0;
for (let n = 1; n <= NMAX; n++) {
  front[n] = back[n] + Th[n];
  gap[n] = n === 13 ? 0.6 : 0.55 * hh[n];
  back[n + 1] = front[n] + gap[n];
}
for (let n = 1; n < NMAX; n++) {
  theta[n] = Math.asin(Math.min(1, gap[n] / hh[n]));
  rest[n] = Math.min(2.5, Math.acos(clamp((base[n + 1] + Th[n + 1] - base[n]) / hh[n], -1, 1)));
}
// 月（半径を少し大きく描く）。63個目の上が月に触れる角度を二分法で求める
const RM = 3.0e6, MOON_X = front[NMAX] + 0.8 * hh[NMAX];
{
  const a = MOON_X - front[NMAX]; let lo = 0, hi = Math.PI / 2;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (a * Math.cos(m) - RM * Math.sin(m) - RM > 0) lo = m; else hi = m; }
  theta[NMAX] = lo; rest[NMAX] = Math.PI / 2 - 0.02;
}
front[NMAX + 1] = MOON_X - RM;

// n個目の角度（鉛直から +x へ）。当たられた時刻から、次に当たる角度まで k² で倒れ、次が倒れるのに合わせて寝る
function phi(n, t) {
  if (t < H[n]) return 0;
  if (t < H[n + 1]) { const k = (t - H[n]) / (H[n + 1] - H[n]); return theta[n] * k * k; }
  const e = H[n + 2] ?? H[n + 1] + 1, end = e + 0.25 * (e - H[n + 1]);
  return theta[n] + (rest[n] - theta[n]) * sstep(H[n + 1], end, t);
}
// 角度 a に届く時刻
const timeAt = (n, a) => H[n] + (H[n + 1] - H[n]) * Math.sqrt(clamp(a / theta[n]));

// ============ 高さの表示 ============
const num = v => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v)));
function heightLabel(n) {
  const mm = hm(n) * 1000;
  if (mm < 10) return [num(mm), 'mm'];
  if (mm < 1e3) return [num(mm / 10), 'cm'];
  if (mm < 1e6) return [num(mm / 1e3), 'm'];
  const km = mm / 1e6;
  if (km < 1e4) return [num(km), 'km'];
  return [num(km / 1e4), '万km'];
}

// ============ ドミノ ============
const PIPS = [[6, 4], [5, 3], [2, 6], [4, 1], [3, 5]];
const SPOTS = {
  1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
let DOM_MATS = null;
function dominoMats() {
  if (DOM_MATS) return DOM_MATS;
  const side = M(0xe9e5d8, { roughness: 0.3 });
  const faces = PIPS.map(([a, b]) => M(0xffffff, {
    roughness: 0.3, map: canvasTex(256, 512, (g, w, h) => {
      g.fillStyle = '#f7f5ee'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9c4b4'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
      g.fillStyle = '#141414'; g.fillRect(28, h / 2 - 7, w - 56, 14);
      g.fillStyle = '#b08a3a'; g.beginPath(); g.arc(w / 2, h / 2, 13, 0, TAU); g.fill();
      [[a, h / 4], [b, 3 * h / 4]].forEach(([c, cy]) => {
        g.fillStyle = '#141414';
        for (const [dx, dy] of SPOTS[c]) { g.beginPath(); g.arc(w / 2 + dx * 66, cy + dy * 70, 25, 0, TAU); g.fill(); }
      });
    }),
  }));
  DOM_MATS = { side, faces };
  return DOM_MATS;
}
// 前の下の辺が原点。x は -1〜0、y は 0〜1
const DOM_GEO = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(-0.5, 0.5, 0); return g; })();
// n0〜n1 個目を unit（m/単位）で並べる。update(t) を返す
function addDominoes(scene, n0, n1, unit, { shadow = true, minH = 0 } = {}) {
  const { side, faces } = dominoMats(), list = [];
  for (let n = n0; n <= n1; n++) {
    const f = faces[(n * 3) % faces.length];
    const m = mesh(DOM_GEO, [f, f, side, side, side, side], shadow);
    m.scale.set(Th[n] / unit, hh[n] / unit, Wd[n] / unit);
    m.position.set(front[n] / unit, base[n] / unit, 0);
    m.visible = hh[n] / unit >= minH;
    scene.add(m); list.push([n, m]);
  }
  return t => { for (const [n, m] of list) m.rotation.z = -phi(n, t); };
}

// ============ カメラ：倒れる先頭の次の1個を見る ============
function focus(t, unit, dir, k, out) {
  const ns = Math.min(nLin(t), NMAX), n = Math.floor(ns), f = ns - n;
  const m = Math.min(n + 1, NMAX + 1);
  const x = lerp(front[m], front[Math.min(m + 1, NMAX + 1)], f);
  const hS = hm(ns + 1), b = lerp(base[m] ?? 0, base[Math.min(m + 1, NMAX)] ?? 0, f);
  out.look.set((x - 0.35 * hS) / unit, (b + 0.42 * hS) / unit, 0);
  out.dist = k * hS / unit;
  out.cam.copy(out.look).addScaledVector(dir, out.dist);
  return out;
}
// 光の影の範囲をカメラの距離に合わせる
function fitSun(sun, look, dist, sdir) {
  sun.position.copy(look).addScaledVector(sdir, dist * 3); sun.target.position.copy(look);
  const r = dist * 0.9, c = sun.shadow.camera;
  c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = dist * 0.3; c.far = dist * 6; c.updateProjectionMatrix();
}

// 腕を目標の位置へ向ける（腕は肩から -y 向き）
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const d = fig.inner.worldToLocal(target.clone()).sub(arm.position);
  arm.quaternion.setFromUnitVectors(DOWN, d.normalize());
}

// ============ 場面1・2：机・部屋・街（1単位 = 1m） ============
const FIG_S = 0.53;
const WALL_X = () => front[16] + 0.55;
function buildTown(stage) {
  const scene = new THREE.Scene(); const sky = new THREE.Color(0xa9d6f5); scene.background = sky.clone();
  scene.fog = new THREE.Fog(sky, 100, 1000);
  const cam = new THREE.PerspectiveCamera(42, W / SH, 0.001, 100);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [3, 9, 6], range: 3, env: 0.4 }); scene.add(sun.target);
  const sdir = V3(0.35, 1, 0.5).normalize();
  const wx = WALL_X();

  // 地面：芝生と、街の道
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7fae5f'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#76a457' : '#8bb96a'; g.fillRect(r() * w, r() * h, 3, 3); } }, [400, 400]);
  const grass = mesh(new THREE.PlaneGeometry(20000, 20000), M(0xffffff, { map: grassT, roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.01; scene.add(grass);
  const roadT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a3a7ad'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b5059'; g.fillRect(0, 0, w, 44); g.fillRect(0, 0, 44, h); g.fillStyle = '#e8e8e8'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32 + 50, 20, 16, 4); } }, [90, 90]);
  const city = mesh(new THREE.PlaneGeometry(8000, 8000), M(0xffffff, { map: roadT, roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.set(3500, -0.005, 0); scene.add(city);

  // 部屋：床・奥の壁・横の壁（16個目が壊す）
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [4, 3]);
  const RX0 = -1.6, RZ0 = -2.2, RZ1 = 3.0, RH = 2.6;
  const floor = mesh(new THREE.PlaneGeometry(wx - RX0, RZ1 - RZ0), M(0xffffff, { map: floorT, roughness: 0.75 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set((wx + RX0) / 2, 0.002, (RZ0 + RZ1) / 2); scene.add(floor);
  const wallM = M(0xe9e1d3, { roughness: 0.95 });
  const bw = mesh(new THREE.BoxGeometry(wx - RX0, RH, 0.12), wallM); bw.position.set((wx + RX0) / 2, RH / 2, RZ0); scene.add(bw);
  const lw = mesh(new THREE.BoxGeometry(0.12, RH, RZ1 - RZ0), wallM); lw.position.set(RX0, RH / 2, (RZ0 + RZ1) / 2); scene.add(lw);
  // 窓（奥の壁）
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe6ff) })); win.position.set(1.2, 1.6, RZ0 + 0.07); scene.add(win);
  // 横の壁：両側は固定、中央は 6×5 の塊
  const HOLE = 0.95;
  for (const [z0, z1] of [[RZ0, -HOLE], [HOLE, RZ1]]) { const s = mesh(new THREE.BoxGeometry(0.12, RH, z1 - z0), wallM); s.position.set(wx + 0.06, RH / 2, (z0 + z1) / 2); scene.add(s); }
  const BZ = 6, BY = 5, bricks = [], br = rng(16);
  const tBreak = timeAt(16, Math.asin(0.55 / hh[16]));
  for (let i = 0; i < BZ; i++) for (let j = 0; j < BY; j++) {
    const bz = 2 * HOLE / BZ, by = RH / BY;
    const b = mesh(new THREE.BoxGeometry(0.12, by * 0.98, bz * 0.98), wallM);
    const p0 = V3(wx + 0.06, (j + 0.5) * by, -HOLE + (i + 0.5) * bz);
    const inLane = Math.abs(p0.z) < Wd[16] / 2 + 0.25;
    const v = V3(3 + 3 * br(), 0.8 + 2 * br(), (p0.z) * 3 + (br() - 0.5) * 2);
    bricks.push({ b, p0, v, spin: V3(br() * 8, br() * 8, br() * 8), t0: inLane ? tBreak + (RH - p0.y) * 0.04 : tBreak + 0.05 + (RH - p0.y) * 0.04 });
    scene.add(b);
  }
  // 本棚
  const shelf = mesh(new THREE.BoxGeometry(1.2, 2.0, 0.4), M(0x7a4f2c)); shelf.position.set(-0.9, 1.0, RZ0 + 0.3); scene.add(shelf);
  const bkr = rng(5), bookCols = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xf4f1ea];
  for (let row = 0; row < 4; row++) { let x = -1.45; while (x < -0.4) { const w = 0.05 + bkr() * 0.05, h = 0.25 + bkr() * 0.15; const b = mesh(new THREE.BoxGeometry(w, h, 0.3), M(bookCols[Math.floor(bkr() * bookCols.length)])); b.position.set(x + w / 2, 0.15 + row * 0.48 + h / 2, RZ0 + 0.35); scene.add(b); x += w + 0.01; } }

  // 机
  const deskM = M(0xb07a48, { roughness: 0.55 }), DX0 = -0.35, DX1 = front[13];
  const top = mesh(new THREE.BoxGeometry(DX1 - DX0, 0.04, 0.7), deskM); top.position.set((DX0 + DX1) / 2, DESK - 0.02, 0); scene.add(top);
  for (const [x, z] of [[DX0 + 0.04, -0.31], [DX1 - 0.04, -0.31], [DX0 + 0.04, 0.31], [DX1 - 0.04, 0.31]]) { const l = mesh(new THREE.BoxGeometry(0.05, DESK - 0.04, 0.05), deskM); l.position.set(x, (DESK - 0.04) / 2, z); scene.add(l); }
  // スマホ（8個目の横）
  const phoneT = canvasTex(128, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3a6ff0'); gr.addColorStop(1, '#a24bd6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const cols = ['#ffd23f', '#22b573', '#ff7a45', '#ffffff'];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cols[(x + y) % 4]; g.fillRect(12 + x * 29, 40 + y * 36, 20, 20); }
  });
  const phone = new THREE.Group();
  phone.add(mesh(new THREE.BoxGeometry(0.072, 0.008, 0.15), M(0x1a1a1e, { roughness: 0.3, metalness: 0.4 })));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), new THREE.MeshBasicMaterial({ map: phoneT })); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.0041; phone.add(scr);
  phone.position.set(front[8] - 0.03, DESK + 0.004, -0.115); phone.rotation.y = 0.25; scene.add(phone);

  // 座る人物（ピンセット）
  const fig = makeFigure({ shirt: 0x2f7df6 }); fig.g.scale.setScalar(FIG_S); fig.g.position.set(-0.22, 0, -0.66); scene.add(fig.g);
  fig.head.rotation.x = 0.35;
  const target0 = V3(back[1] - 0.0004, DESK + 0.0035, 0);
  fig.g.updateMatrixWorld(true);
  const shoulder = fig.armR.getWorldPosition(V3());
  const tipLen = shoulder.distanceTo(target0) / FIG_S - 1.0;
  const twM = M(0xc8ccd2, { metalness: 0.8, roughness: 0.25 });
  for (const s of [-1, 1]) {
    const tw = mesh(new THREE.BoxGeometry(0.035, tipLen, 0.012), twM);
    tw.position.set(s * 0.03, -1.0 - tipLen / 2 + 0.02, 0); tw.rotation.z = s * 0.025; fig.armR.add(tw);
  }
  // 立つ人物（16個目の奥）
  const man = makeFigure({ shirt: 0xe5484d, standing: true }); man.g.scale.setScalar(FIG_S);
  man.g.position.set(front[16] - Th[16] - 0.25, 0, Wd[16] / 2 + 0.4); man.g.rotation.y = -0.5; scene.add(man.g);
  man.head.rotation.x = -0.55; man.eyes.forEach(e => e.scale.set(1.6, 1.6, 1)); man.mouth.scale.set(1.2, 1.1, 0.4);
  man.armR.rotation.set(-0.4, 0, 0.5); man.armL.rotation.set(-0.4, 0, -0.5);

  // 街：ビル（ドミノの通り道にあるものは、なぎ倒される）
  const winT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) g.fillRect(10 + x * 30, 6 + y * 16, 20, 10); });
  const FIVE = V3(front[21] - Th[21] - 8, 0, Wd[21] / 2 + 13), TOWER = V3(front[29] + 40, 0, Wd[29] / 2 + 120);
  const r = rng(24), bs = [];
  const blocked = (x, z, w) => { for (let n = 14; n <= 36; n++) if (x + w / 2 > back[n] - 2 && x - w / 2 < front[n] + 2 && Math.abs(z) < Wd[n] / 2 + w / 2 + 2) return true; return false; };
  for (let ix = 0; ix < 120; ix++) for (let iz = -40; iz <= 40; iz++) {
    const x = wx + 22 + ix * 32 + (r() - 0.5) * 4, z = iz * 32 + (r() - 0.5) * 4;
    if (r() < 0.12) continue;
    const near = sstep(20, 400, Math.hypot(x, z));
    const w = lerp(8, 18, near) + r() * 6, hb = lerp(5, 10, near) + r() ** 2 * lerp(6, 40, near);
    if (Math.hypot(x - FIVE.x, z - FIVE.z) < 24 || Math.hypot(x - TOWER.x, z - TOWER.z) < 70) continue;
    if (blocked(x, z, w)) continue;
    // 倒される時刻：通り道の n 個目が、この建物の手前の角に届く時刻
    let tk = Infinity;
    for (let n = 17; n <= 35; n++) {
      if (x - w / 2 > front[n] && x - w / 2 < back[n + 1] && Math.abs(z) < Wd[n] / 2 + w / 2) {
        if (hb > 0.7 * hh[n]) { tk = -1; break; }
        tk = timeAt(n, Math.min(theta[n], Math.atan2(x - w / 2 - front[n], hb))); break;
      }
    }
    if (tk < 0) continue;
    bs.push({ x, z, w, hb, tk, c: [0x9aa6b8, 0xb59f86, 0x8f9fb3, 0xa597b8, 0x8fa88f, 0xc7b8a0][Math.floor(r() * 6)] });
  }
  const bgeo = new THREE.BoxGeometry(1, 1, 1); bgeo.translate(0.5, 0.5, 0); // 前の下の辺は x=0 の手前（-x 側）
  const bm = new THREE.InstancedMesh(bgeo, M(0xffffff, { map: winT, roughness: 0.8 }), bs.length); bm.castShadow = bm.receiveShadow = true;
  const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), col = new THREE.Color();
  const setB = (i, a) => {
    const b = bs[i];
    // +x 側の下の辺を軸に a 倒す
    mA.makeTranslation(b.x + b.w / 2, -b.hb * 0.15 * clamp(a / 1.4), b.z).multiply(mB.makeRotationZ(-a)).multiply(new THREE.Matrix4().makeTranslation(-b.w, 0, 0)).multiply(new THREE.Matrix4().makeScale(b.w, b.hb, b.w));
    bm.setMatrixAt(i, mA);
  };
  bs.forEach((b, i) => { setB(i, 0); bm.setColorAt(i, col.setHex(b.c)); });
  const falling = bs.map((b, i) => i).filter(i => bs[i].tk < Infinity);
  scene.add(bm);
  // 5階建てビル（21個目の奥）
  const fiveT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#c9d3df'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5878'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) g.fillRect(6 + x * 20, 6 + y * 25, 14, 14); });
  const five = mesh(new THREE.BoxGeometry(20, 17, 16), [M(0xffffff, { map: fiveT }), M(0xffffff, { map: fiveT }), M(0x9aa3ad), M(0x9aa3ad), M(0xffffff, { map: fiveT }), M(0xffffff, { map: fiveT })]);
  five.position.set(FIVE.x, 8.5, FIVE.z); scene.add(five);
  // 東京タワーに似た塔（333m）：赤白の4本脚の角錐と展望台
  const tower = new THREE.Group(); tower.position.copy(TOWER); scene.add(tower);
  const tT = canvasTex(64, 512, (g, w, h) => {
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e8452c'; g.fillRect(0, i * h / 16, w, h / 16); }
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; for (let i = 0; i < 32; i++) { g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16 + 16); g.moveTo(w, i * 16); g.lineTo(0, i * 16 + 16); g.stroke(); }
  });
  const tM = M(0xffffff, { map: tT, roughness: 0.6 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const leg = mesh(new THREE.CylinderGeometry(4, 9, 160, 6), tM);
    const a = 0.26; leg.position.set(sx * 34, 76, sz * 34); leg.rotation.set(-sz * a, 0, sx * a); tower.add(leg);
  }
  const shaftT = mesh(new THREE.CylinderGeometry(5, 24, 200, 4, 1), tM); shaftT.position.y = 240; shaftT.rotation.y = Math.PI / 4; tower.add(shaftT);
  const deck1 = mesh(new THREE.BoxGeometry(48, 16, 48), M(0xdfe6ee)); deck1.position.y = 150; tower.add(deck1);
  const deck2 = mesh(new THREE.BoxGeometry(20, 10, 20), M(0xdfe6ee)); deck2.position.y = 250; tower.add(deck2);
  const ant = mesh(new THREE.CylinderGeometry(1, 2, 40, 6), tM); ant.position.y = 340 - 27; tower.add(ant);

  const upd = addDominoes(scene, 1, 36, 1);
  const out = { look: V3(), cam: V3(), dist: 1 }, dir = V3(-0.72, 0.5, 0.75).normalize(), tgt = V3();
  const wideLook = V3(0.08, DESK + 0.08, -0.1), wideCam = V3().copy(wideLook).addScaledVector(dir, 0.95);
  function update(t) {
    upd(t);
    // ピンセット：近づく → 押す → 離れる
    const ap = sstep(0.2, 1.3, t), push = sstep(TL.PUSH, H[1] + 0.05, t), away = sstep(H[1] + 0.25, H[1] + 0.9, t);
    tgt.copy(target0).add(V3(-0.04 * (1 - ap) + 0.0015 * push - 0.02 * away, 0.05 * (1 - ap) + 0.06 * away, 0));
    aim(fig, fig.armR, tgt); aim(fig, fig.armL, V3(-0.3, DESK + 0.02, -0.15));
    fig.head.rotation.y = -0.5 * sstep(2, 6, t);
    // 壁の塊
    for (const k of bricks) {
      const tau = Math.max(0, t - k.t0);
      k.b.position.set(k.p0.x + k.v.x * tau, Math.max(0.1, k.p0.y + k.v.y * tau - 4.9 * tau * tau), k.p0.z + k.v.z * tau);
      k.b.rotation.set(k.spin.x * tau, k.spin.y * tau, k.spin.z * tau);
    }
    // 倒されるビル
    for (const i of falling) setB(i, 1.45 * sstep(bs[i].tk, bs[i].tk + 0.6, t));
    bm.instanceMatrix.needsUpdate = true;
    // カメラ
    const wide = Math.max(bump(t, H[13] + 0.35, 0.45), bump(t, H[16] + 0.4, 0.5), bump(t, H[21] + 0.4, 0.5), 0.8 * bump(t, H[29] + 0.3, 0.45));
    focus(t, 1, dir, 3.0 + 2.2 * wide, out);
    const intro = sstep(0.9, H[1], t);
    out.look.lerpVectors(wideLook, out.look, intro); out.cam.lerpVectors(wideCam, out.cam, intro);
    const dist = out.cam.distanceTo(out.look);
    cam.position.copy(out.cam); cam.lookAt(out.look);
    cam.near = dist * 0.02; cam.far = dist * 400; cam.updateProjectionMatrix();
    scene.fog.near = dist * 3; scene.fog.far = dist * 14;
    fitSun(sun, out.look, Math.max(dist, 0.05), sdir);
  }
  return { scene, cam, update, samples: t => (t < 1.5 ? 4 : 8), bloom: () => 0.12 };
}

// ============ 場面3：高空（1単位 = 1km） ============
const R_E = 6371;
function buildSky(stage) {
  const scene = new THREE.Scene(); const skyC = new THREE.Color(0x8fc8f5), spaceC = new THREE.Color(0x03040c);
  scene.background = skyC.clone(); scene.fog = new THREE.Fog(skyC.clone(), 100, 1000);
  const cam = new THREE.PerspectiveCamera(45, W / SH, 0.01, 30000);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.7, pos: [3, 9, 6], range: 3, env: 0.3 }); scene.add(sun.target);
  const sdir = V3(0.4, 1, 0.45).normalize();
  const stars = makeStars(2000, 7, 20000); stars.material.transparent = true; scene.add(stars);
  // 地面：平らな板を球に沿って曲げる。遠くは球
  const landT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#6f9a52'; g.fillRect(0, 0, w, h); const r = rng(9);
    for (let i = 0; i < 160; i++) { g.fillStyle = ['#5d8a45', '#86ad62', '#9a8f5c', '#4f7a3e'][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 40, 8 + r() * 25, r() * 3, 0, TAU); g.fill(); }
    g.strokeStyle = '#4a86c8'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, h * 0.3); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * 0.3 + Math.sin(x * 0.03) * 30); g.stroke();
  }, [60, 60]);
  const pg = new THREE.PlaneGeometry(3000, 3000, 240, 240); pg.rotateX(-Math.PI / 2);
  { const p = pg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 300, z = p.getZ(i); p.setY(i, -(x * x + z * z) / (2 * R_E)); } pg.computeVertexNormals(); }
  const land = mesh(pg, M(0xffffff, { map: landT, roughness: 1 }), false); land.position.x = 300; scene.add(land);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R_E, 256, 128), M(0x3f6fae, { roughness: 0.8 })); globe.position.set(0, -R_E - 2, 0); scene.add(globe);
  // 雪山（エベレストに似せる）とまわりの山
  const mr = rng(37), snow = M(0xffffff, { roughness: 0.7 }), rock = M(0x7d6f62, { roughness: 1 });
  const mountain = (x, z, ht, rad) => {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const c = mesh(new THREE.ConeGeometry(rad, ht, 7), rock); c.position.y = ht / 2; g.add(c);
    const s = mesh(new THREE.ConeGeometry(rad * 0.33, ht * 0.33, 7), snow); s.position.y = ht - ht * 0.33 / 2 + 0.02; g.add(s);
    g.rotation.y = mr() * TAU; scene.add(g);
  };
  const ex = front[37] / 1000 + 8, ez = -(Wd[37] / 2000 + 10);
  mountain(ex, ez, 8.8, 9);
  for (let i = 0; i < 6; i++) { const a = mr() * TAU, d = 10 + mr() * 16; mountain(ex + Math.cos(a) * d, ez - Math.abs(Math.sin(a)) * d * 0.5 - 3, 3 + mr() * 3.5, 5 + mr() * 3); }
  // 雲（高さ 2〜6km）
  const cr = rng(12), CN = 1400;
  const cm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 8), M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.15 }), CN);
  const D = new THREE.Object3D();
  for (let i = 0; i < CN; i++) {
    const x = -20 + cr() ** 1.4 * 520, z = (cr() - 0.5) * 2 * (40 + x * 0.6), s = 0.6 + cr() * 2.2;
    D.position.set(x, 0.7 + cr() * 0.8 - (x * x + z * z) / (2 * R_E), z); D.scale.set(s * 1.8, s * 0.45, s * 1.3); D.rotation.y = cr() * TAU; D.updateMatrix(); cm.setMatrixAt(i, D.matrix);
  }
  scene.add(cm);
  const upd = addDominoes(scene, 24, 47, 1000);
  const out = { look: V3(), cam: V3(), dist: 1 }, dir = V3(-0.72, 0.42, 0.8).normalize();
  function update(t) {
    upd(t);
    focus(t, 1000, dir, 3.0, out);
    cam.position.copy(out.cam); cam.lookAt(out.look);
    const dist = out.dist;
    cam.near = dist * 0.01; cam.far = Math.max(dist * 300, 20000); cam.updateProjectionMatrix();
    const k = sstep(30, 260, cam.position.y);
    scene.background.copy(skyC).lerp(spaceC, k); scene.fog.color.copy(scene.background);
    scene.fog.near = dist * 2.5 * (1 + 30 * k); scene.fog.far = dist * 25 * (1 + 30 * k);
    stars.material.opacity = k;
    fitSun(sun, out.look, dist, sdir);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15 };
}

// ============ 場面4：宇宙（1単位 = 1000km） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / SH, 0.01, 1e5);
  scene.add(makeStars(3000, 4, 50000));
  const sunDir = V3(0.5, 0.6, 0.62).normalize();
  scene.add(new THREE.AmbientLight(0xffffff, 0.55)); const sl = new THREE.DirectionalLight(0xffffff, 2.2); sl.position.copy(sunDir).multiplyScalar(100); scene.add(sl);
  const earth = makeEarth(sunDir); earth.g.scale.setScalar(R_E / 1e4); earth.g.position.set(0, -R_E / 1000, 0); earth.g.rotation.set(1.1, 0.6, 0.3); scene.add(earth.g);
  const moonT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 4 + r() ** 2 * 26; g.fillStyle = `rgba(90,90,95,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); } });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(RM / 1e6, 48, 24), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1 })); scene.add(moon);
  const glowT = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,250,210,.5)'); gr.addColorStop(1, 'rgba(255,250,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(glow);
  const upd = addDominoes(scene, 36, NMAX, 1e6, { shadow: false, minH: 1e-5 });
  const out = { look: V3(), cam: V3(), dist: 1 };
  const dir1 = V3(-0.75, 0.42, 0.6).normalize(), dir2 = V3(-0.3, 0.25, 1).normalize(), dir3 = V3(-0.3, -0.06, 1).normalize();
  const L2 = V3(), L3 = V3(), C2 = V3(), C3 = V3();
  function update(t) {
    upd(t);
    earth.u.ct.value = t * 0.02;
    // 月：当たったら +x へ転がる
    const tau = Math.max(0, t - CUT.moon), dx = 25 * tau + 18 * tau * tau, mr = RM / 1e6;
    moon.position.set(MOON_X / 1e6 + dx, mr, 0); moon.rotation.set(0, 0.4, -dx / mr);
    // 1) 地球と、倒れる先頭が入る引き
    focus(t, 1e6, dir1, 2.2, out);
    const fx = out.look.x, hS = out.dist / 2.2;
    out.look.set(fx * 0.5, 0.3 * hS, 0);
    out.cam.copy(out.look).addScaledVector(dir1, 0.95 * fx + 1.6 * hS + 22);
    // 2) 63個目と月の全体
    const h63 = hh[NMAX] / 1e6;
    L2.set((front[NMAX] / 1e6 - 0.2 * h63 + MOON_X / 1e6) / 2, 0.32 * h63, 0); C2.copy(L2).addScaledVector(dir2, 2.1 * h63);
    // 3) 月に寄って、転がる月を追う
    L3.copy(moon.position); C3.copy(L3).addScaledVector(dir3, 40 + 18 * sstep(CUT.moon, CUT.end, t));
    const a = sstep(H[NMAX] - 0.15, H[NMAX] + 0.35, t), b = sstep(CUT.moon - 0.5, CUT.moon - 0.1, t);
    glow.position.copy(moon.position); glow.scale.setScalar(45); glow.material.opacity = 0.9 * a * (1 - b);
    out.look.lerp(L2, a).lerp(L3, b); out.cam.lerp(C2, a).lerp(C3, b);
    cam.position.copy(out.cam); cam.lookAt(out.look);
    const dist = out.cam.distanceTo(out.look);
    cam.near = dist * 0.005; cam.far = dist * 2000; cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t > H[45] && t < H[NMAX] ? 16 : 8), bloom: () => 0.3 };
}

const HEADER = '5mmから1個ごとに1.5倍';
const STAMPS = [...TL.STAMPS.map(([n, text]) => [H[n], text]), TL.FALLEN];

export default function ({ ui }) {
  const stage = createStage();
  const town = buildTown(stage), sky = buildSky(stage), space = buildSpace(stage);
  const pick = t => (t < CUT.sky ? town : t < CUT.space ? sky : space);

  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, 'ドミノは<br><b>1.5倍の大きさ</b>を<br>倒せる');
    ui.header(t, HEADER, { to: CUT.end });
    if (t >= H[1] && t < CUT.end) {
      const n = hitAt(t), [v, u] = heightLabel(n);
      ui.counter(t, { pill: n + '個目', label: '高さ', num: v, unit: u, color: n >= 44 ? '#fff' : n >= 17 ? '#ff5a3c' : '#ffe033', popAt: n > 44 && n < 63 ? -9 : H[n] });
    }
    ui.stamp(t, STAMPS);
    ui.el.note.style.fontSize = '36px'; ui.el.note.style.webkitTextStroke = '8px #000';
    ui.note(t, '※1983年に物理学者が実際に13個で実験しています', ...TL.NOTE);
    ui.flash(t, CUT.city); ui.flash(t, CUT.sky); ui.flash(t, CUT.space);
    ui.fade(t, TL.DUR, 0.4);
  }
  return { frame };
}
