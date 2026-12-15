// 113 もしも満員電車の客が1駅ごとに2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 車両と群れは 006-mou-ippo から写して、脚と腕を足した。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも満員電車の客が1駅ごとに2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, ST, CUT, nAt } = TL;
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), P2 = V3();
const frac = x => x - Math.floor(x);

const SKIN = 0xf1c9a5, PANTS = 0x23262d;
const SHIRTS = [0x2b3340, 0x3d4452, 0x5a6270, 0xd8dde3, 0x1f2a44, 0x7a6a58, 0xe9ecef, 0x4b5a6e];
const HERO = 0xff7a1a, STAFF = 0x1d2a4d, BODY_C = 0xd8dde3, GREEN = 0x2bb673;
const HALF = 1.19; // 乗客の身長 2.38 の半分。乗客の形は体の中心が原点

// ============ 乗客の群れ（胴・頭・目・脚2本・右腕と手） ============
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const bodyGeo = new THREE.CapsuleGeometry(0.34, 0.6, 4, 12); bodyGeo.translate(0, 1.15 - HALF, 0);
  const headGeo = new THREE.SphereGeometry(0.33, 16, 12); headGeo.translate(0, 2.05 - HALF, 0);
  const legGeo = new THREE.CapsuleGeometry(0.13, 0.5, 4, 8); legGeo.translate(0, -0.38, 0);
  const armGeo = new THREE.CapsuleGeometry(0.1, 0.5, 4, 8); armGeo.translate(0, -0.35, 0);
  const handGeo = new THREE.SphereGeometry(0.12, 10, 8); handGeo.translate(0, -0.74, 0);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff, { roughness: 0.75 }), n);
  const head = new THREE.InstancedMesh(headGeo, M(SKIN, { roughness: 0.7 }), n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), 2 * n);
  const legs = new THREE.InstancedMesh(legGeo, M(PANTS, { roughness: 0.8 }), 2 * n);
  const arm = new THREE.InstancedMesh(armGeo, M(0xffffff, { roughness: 0.75 }), n);
  const hand = new THREE.InstancedMesh(handGeo, M(SKIN, { roughness: 0.7 }), n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]); body.setColorAt(i, c); arm.setColorAt(i, c); }
  const all = [body, head, eyes, legs, arm, hand];
  for (const m of all) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  eyes.castShadow = false;
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), R = new THREE.Matrix4(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const EL = new THREE.Matrix4().makeTranslation(-0.12, 2.1 - HALF, 0.3), ER = new THREE.Matrix4().makeTranslation(0.12, 2.1 - HALF, 0.3);
  const HL = new THREE.Matrix4().makeTranslation(-0.15, 0.78 - HALF, 0), HR = new THREE.Matrix4().makeTranslation(0.15, 0.78 - HALF, 0);
  const SH = new THREE.Matrix4().makeTranslation(0.43, 1.66 - HALF, 0);
  return {
    g, n,
    // pos は体の中心。arm は右腕の角度（0 で下、π で真上、π/2 で前）。legA・legB は脚の角度（π/2 で前）
    set(i, pos, quat, s, armA = 0, legA = 0, legB = legA) {
      if (s <= 0) { for (const m of [body, head, arm, hand]) m.setMatrixAt(i, Z); for (const m of [eyes, legs]) { m.setMatrixAt(2 * i, Z); m.setMatrixAt(2 * i + 1, Z); } return; }
      B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      eyes.setMatrixAt(2 * i, X.multiplyMatrices(B, EL)); eyes.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, ER));
      legs.setMatrixAt(2 * i, X.multiplyMatrices(B, HL).multiply(R.makeRotationX(-legA)));
      legs.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, HR).multiply(R.makeRotationX(-legB)));
      X.multiplyMatrices(B, SH).multiply(R.makeRotationX(-armA)); arm.setMatrixAt(i, X); hand.setMatrixAt(i, X);
    },
    flush() { for (const m of all) m.instanceMatrix.needsUpdate = true; },
  };
}

// 人物（主人公・駅員）。0.77倍で乗客と同じ背丈
function person(shirt, opts = {}) {
  const f = makeFigure({ shirt, standing: true, ...opts }); f.g.scale.setScalar(0.77); return f;
}

// ============ 車内の並べ方（場面A） ============
// 車両の座標（床の上面が y=0、車内は x −4〜4、z −1.3〜1.3）。主人公の場所 (−3.5, −0.55) はあける
const HERO_X = -3.5, HERO_Z = 0.6;
const STRAP_X = Array.from({ length: 6 }, (_, k) => -3.5 + k), STRAP_Z = [-0.6, 0.6];
// 画面に入るのは車両の x −4〜2.4（右は画面の外へ続く）。人はこの範囲に置く
const X0 = -3.9, X1 = 2.6, DOOR_X = 1.2;
const qOf = (x, y, z, order = 'XYZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
const arrCache = new Map();
function arrangement(n) {
  if (arrCache.has(n)) return arrCache.get(n);
  const out = [], r = rng(300 + n);
  const nearHero = (x, z) => Math.abs(x - HERO_X) < 0.55 && Math.abs(z - HERO_Z) < 0.6;
  const yawR = () => (r() < 0.35 ? Math.PI : 0) + (r() - 0.5) * 1.4;
  const lean = n >= 1 ? 0.3 : 0;
  const stand = (x, z, arm, extra = {}) => out.push({ p: V3(x, HALF + (extra.lift || 0), z), q: qOf(0, yawR(), lean + (extra.tilt || 0), 'ZYX'), s: 1, arm, ...extra });
  if (n <= 1) {
    for (const z of STRAP_Z) for (const x of STRAP_X) if (!nearHero(x, z)) stand(x, z, Math.PI);
    if (n === 1) for (let k = 0; k < 6; k++) { const x = -3.0 + k, z = [0, 1.05, -1.05][k % 3]; if (!nearHero(x, z)) stand(x, z, 0.2 + r() * 0.4); }
    while (n === 1 && out.length < 23) stand(-2.5 + r() * 4.8, (r() - 0.5) * 2, 0.3);
  } else if (n === 2) {
    // 床に3列ぎっしり（36人）＋足が浮いた人11人
    for (const z of [-0.95, 0, 0.95]) for (let k = 0; k < 13; k++) {
      const x = X0 + 0.2 + k * 0.52 + (z === 0 ? 0.25 : 0);
      if (nearHero(x, z) || out.length >= 36) continue; stand(x, z, r() < 0.5 ? Math.PI : 0.3);
    }
    while (out.length < 36) stand(-1 + r() * 3.5, (r() - 0.5) * 2.2, 0.2);
    for (let k = 0; k < 11; k++) stand(-2.9 + k * 0.5, k % 2 ? 0.95 : 0.45, 2.6, { lift: 0.75, dangle: 1, tilt: (r() - 0.5) * 0.5 });
  } else if (n === 3) {
    // 網だなに6人、天井に8人、残りは2段に詰める
    for (let k = 0; k < 4; k++) out.push({ p: V3(-3.4 + k * 1.6, 2.64, -1.05), q: qOf(r() * 6, 0, Math.PI / 2, 'ZYX').multiply(qOf(0, r() * 6, 0)), s: 1, arm: 1.5, legA: 0.3, legB: -0.3, rack: 1 });
    for (let k = 0; k < 6; k++) out.push({ p: V3(-3.3 + k * 1.0, 2.62, 0.35 + (k % 2) * 0.45), q: qOf(0, 0, Math.PI / 2, 'ZYX').multiply(qOf(0, r() * 6, 0)), s: 1, arm: 1.6, legA: 0.6, legB: -0.6, ceil: 1 });
    for (const z of [-0.95, 0, 0.95]) for (let k = 0; k < 13; k++) stand(X0 + 0.2 + k * 0.52 + (z === 0 ? 0.25 : 0), z, r() < 0.5 ? Math.PI : 0.3);
    while (out.length < 95) stand(X0 + r() * (X1 - X0), (r() - 0.5) * 2.2, 2.4, { lift: 0.3 + r() * 0.4, dangle: 1, tilt: (r() - 0.5) * 1.6 });
  } else {
    // 車内の箱を格子で埋める（向きは3軸とも自由）
    const V = 191, LX = X1 - X0 + 0.2, LY = 3.0, LZ = 2.5, d = Math.cbrt(LX * LY * LZ / V);
    let nx = Math.max(1, Math.round(LX / d)), ny = Math.max(1, Math.round(LY / d)), nz = Math.max(1, Math.round(LZ / d));
    while (nx * ny * nz < V) { const gx = LX / nx, gy = LY / ny, gz = LZ / nz; if (gx >= gy && gx >= gz) nx++; else if (gy >= gz) ny++; else nz++; }
    const cells = [];
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) cells.push({ x: X0 - 0.2 + (ix + 0.5) * LX / nx, y: 0.35 + (iy + 0.5) * (LY - 0.5) / ny, z: -1.25 + (iz + 0.5) * LZ / nz, k: r() });
    cells.sort((a, b) => a.k - b.k);
    for (let i = 0; i < V; i++) { const c = cells[i % cells.length]; out.push({ p: V3(c.x, c.y + 0.2, c.z), q: qOf(r() * TAU, r() * TAU, r() * TAU), s: 0.92, arm: r() * 3, legA: r() * 2 - 1, legB: r() * 2 - 1 }); }
  }
  out.forEach(o => { o.legA ??= 0; o.legB ??= o.legA; o.ph = r() * TAU; });
  arrCache.set(n, out); return out;
}
const DOOR_IN = V3(DOOR_X, HALF, 1.7);

// ============ 車両（断面）。場面A と F ============
function makeCar({ exterior = false } = {}) {
  const car = new THREE.Group(); // 原点は床の上面
  const wallM = M(BODY_C, { roughness: 0.5 }), greenM = M(GREEN, { roughness: 0.5 });
  const box = (w, h, d, m, x, y, z, sh = true, parent = car) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, sh); b.position.set(x, y, z); parent.add(b); return b; };
  box(8, 0.3, 3, M(0x8c8f96, { roughness: 0.8 }), 0, -0.15, 0);
  const floorTop = mesh(new THREE.PlaneGeometry(8, 2.6), M(0x6f6a62, { roughness: 0.9 }), false); floorTop.rotation.x = -Math.PI / 2; floorTop.position.y = 0.005; car.add(floorTop);
  const roofM = new THREE.MeshStandardMaterial({ color: BODY_C, roughness: 0.5, transparent: true, opacity: 0.35, depthWrite: false });
  box(8.3, 0.3, 3.0, roofM, 0, 3.15, 0, false);
  const ceil = mesh(new THREE.PlaneGeometry(8, 2.6), new THREE.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0xffffff, emissiveIntensity: 0.25 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.995; car.add(ceil);
  // 奥の壁（緑の帯、光る窓3枚）と左右の端の壁
  box(8, 3.0, 0.1, wallM, 0, 1.5, -1.35, false);
  box(8, 0.2, 0.02, greenM, 0, 1.15, -1.29, false);
  const winM = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, emissive: 0xbfe3f5, emissiveIntensity: 0.9 });
  for (const x of [-2.6, 0, 2.6]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), winM); w.position.set(x, 1.85, -1.29); car.add(w); }
  for (const x of [-4.05, 4.05]) box(0.12, 3.0, 2.8, wallM, x, 1.5, 0, false);
  // 座席
  const seatM = M(0x2b6cb0, { roughness: 0.8 });
  box(7.6, 0.45, 0.6, seatM, 0, 0.225, -1.0); box(7.6, 0.5, 0.14, seatM, 0, 0.7, -1.23);
  // 網だな
  const silverM = M(0xc9ced6, { metalness: 0.8, roughness: 0.25 });
  box(8, 0.04, 0.5, M(0x9aa3ad, { metalness: 0.5, roughness: 0.4 }), 0, 2.3, -1.08, false);
  const rail = mesh(new THREE.CylinderGeometry(0.03, 0.03, 8, 8), silverM, false); rail.rotation.z = Math.PI / 2; rail.position.set(0, 2.32, -0.84); car.add(rail);
  // つり革 2列×8個
  for (const z of STRAP_Z) { const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 8, 8), silverM, false); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.85, z); car.add(bar); }
  const straps = [], strapM = M(0xeeeeee), ringM = M(0xffffff, { roughness: 0.4 });
  for (const z of STRAP_Z) for (const x of STRAP_X) {
    const p = new THREE.Group(); p.position.set(x, 2.85, z); car.add(p);
    const s = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.02), strapM, false); s.position.y = -0.17; p.add(s);
    const ring = mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20), ringM, false); ring.position.y = -0.42; p.add(ring);
    straps.push(p);
  }
  // 手前：断面（窓枠とドアの柱）
  const front = new THREE.Group(); car.add(front);
  box(8, 0.3, 0.12, wallM, 0, 0.15, 1.3, true, front);
  box(8, 0.55, 0.12, wallM, 0, 2.75, 1.3, false, front);
  const frameM = M(0xaab2bc, { roughness: 0.5 });
  const WINS = [[-3.9, -1.6], [-1.3, 0.3]];
  for (const [x0, x1] of WINS) {
    box(x1 - x0, 0.08, 0.1, frameM, (x0 + x1) / 2, 1.0, 1.3, false, front); box(x1 - x0, 0.08, 0.1, frameM, (x0 + x1) / 2, 2.45, 1.3, false, front);
    for (const x of [x0, x1]) box(0.08, 1.45, 0.1, frameM, x, 1.72, 1.3, false, front);
  }
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, transparent: true, opacity: 0.1, roughness: 0.1, depthWrite: false });
  for (const [x0, x1] of WINS) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 1.45), glassM); gl.position.set((x0 + x1) / 2, 1.72, 1.31); front.add(gl); }
  for (const x of [0.42, 1.98]) box(0.16, 3.0, 0.14, wallM, x, 1.5, 1.3, true, front);
  box(2.0, 1.45, 0.1, wallM, 3.0, 1.72, 1.3, false, front);
  // ドア2枚（F で閉まる）
  const doorM = M(0xc4cbd3, { roughness: 0.5 });
  const doors = [0, 1].map(k => { const d = mesh(new THREE.BoxGeometry(1, 2.35, 0.06), doorM); d.position.set(0, 1.2, 1.24); front.add(d); return d; });
  // 窓に押しつけられた顔（16個）
  const NF = 16, faces = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 16, 12), M(SKIN, { roughness: 0.7 }), NF);
  const fEyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), NF * 2);
  const fMouth = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0x7a2b2b }), NF);
  const fr = rng(77), D = new THREE.Object3D();
  let fi = 0;
  for (const [x0, x1] of WINS) for (let k = 0; k < 8; k++) {
    const x = x0 + 0.35 + (k % 4) * (x1 - x0 - 0.7) / 3 + (fr() - 0.5) * 0.1, y = 1.4 + Math.floor(k / 4) * 0.62 + (fr() - 0.5) * 0.08;
    D.position.set(x, y, 1.2); D.rotation.set(0, 0, (fr() - 0.5) * 0.4); D.scale.set(1.05, 1, 0.35); D.updateMatrix(); faces.setMatrixAt(fi, D.matrix);
    for (const ex of [-0.11, 0.11]) { D.position.set(x + ex, y + 0.06, 1.27); D.rotation.set(0, 0, 0); D.scale.set(1.2, 0.8, 0.5); D.updateMatrix(); fEyes.setMatrixAt(fi * 2 + (ex > 0 ? 1 : 0), D.matrix); }
    D.position.set(x, y - 0.13, 1.27); D.scale.set(1.6, 0.9, 0.5); D.updateMatrix(); fMouth.setMatrixAt(fi, D.matrix);
    fi++;
  }
  const faceG = new THREE.Group(); faceG.add(faces, fEyes, fMouth); front.add(faceG);
  return { car, front, doors, faceG, straps };
}

// ============ 場面A・F：車内の断面 ============
function buildInside(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe3f2);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.5, sun: 1.3, pos: [4, 14, 16], range: 14, env: 0.3 });
  const ground = mesh(new THREE.BoxGeometry(200, 0.1, 30), M(0x5b6068, { roughness: 1 }), false); ground.position.set(0, -0.05, -10); scene.add(ground);
  for (const z of [-0.7, 0.7]) { const r = mesh(new THREE.BoxGeometry(200, 0.12, 0.08), M(0xb8bec6, { metalness: 0.8, roughness: 0.3 })); r.position.set(0, 0.06, z); scene.add(r); }
  // 背景のビル（F では走るのに合わせて流れる）
  const city = new THREE.Group(); scene.add(city);
  const br = rng(3), bM = [0xaab4c0, 0x9aa6b4, 0xb8c0ca].map(c => M(c, { roughness: 1 }));
  for (let i = 0; i < 30; i++) { const h = 7 + br() * 10, w = 4 + br() * 4; const b = mesh(new THREE.BoxGeometry(w, h, 4), bM[i % 3], false); b.position.set(-60 + i * 4.3, h / 2, -14 - br() * 6); city.add(b); }
  // ホーム（F では左へ流れ去り、次の駅のホームが右から入る）
  const platG = new THREE.Group(); scene.add(platG);
  const platM = M(0x8a8f98, { roughness: 0.9 });
  const plat = mesh(new THREE.BoxGeometry(36, 0.6, 12), platM); plat.position.set(0, 0.3, 7.7); platG.add(plat);
  const yl = mesh(new THREE.BoxGeometry(36, 0.02, 0.22), M(0xf5c400), false); yl.position.set(0, 0.61, 2.2); platG.add(yl);
  const T = makeCar(); T.car.position.y = 0.6; scene.add(T.car);
  // 乗客
  const crowd = makeCrowd(191, 12); T.car.add(crowd.g);
  // ホームで待つ人（A）と次の駅のホームの人（F）
  const NW = 200, wait = makeCrowd(NW, 21); platG.add(wait.g);
  const wr = rng(22), wa = Array.from({ length: NW }, (_, i) => {
    const row = Math.floor(Math.sqrt(i * 1.3)), u = wr();
    const z = 5.6 + row * 0.62 + (wr() - 0.5) * 0.2, x = DOOR_X + (u - 0.5) * (5 + row * 1.6);
    return { x, z, yaw: Math.atan2(DOOR_X - x, 1.4 - z) + (wr() - 0.5) * 0.6, ph: wr() * TAU };
  });
  const NN = 520, next = makeCrowd(NN, 23); platG.add(next.g);
  const nr = rng(24), na = Array.from({ length: NN }, (_, i) => ({ x: -15 + (i % 46) * 0.66 + (nr() - 0.5) * 0.2, z: 2.75 + Math.floor(i / 46) * 0.62 + (nr() - 0.5) * 0.15, yaw: (nr() - 0.5) * 0.7, ph: nr() * TAU }));
  // 主人公（立ち）と、座った主人公
  const hero = person(HERO); T.car.add(hero.g);
  const sitter = makeFigure({ shirt: HERO }); sitter.stool.visible = false; sitter.g.scale.setScalar(0.77); T.car.add(sitter.g);
  const legM = M(0x2b3140);
  for (const x of [-0.22, 0.22]) {
    const th = mesh(new THREE.CapsuleGeometry(0.16, 0.5, 6, 12), legM); th.rotation.x = Math.PI / 2; th.position.set(x, 1.0, 0.35); sitter.inner.add(th);
    const sh = mesh(new THREE.CapsuleGeometry(0.16, 0.6, 6, 12), legM); sh.position.set(x, 0.55, 0.7); sitter.inner.add(sh);
  }
  // 人の間から突き出る手（3駅目から）
  const hand = new THREE.Group(); T.car.add(hand);
  const ha = mesh(new THREE.CapsuleGeometry(0.13, 0.7, 6, 12), M(HERO)); ha.position.y = 0.45; hand.add(ha);
  const hh = mesh(new THREE.SphereGeometry(0.19, 16, 12), M(0xffd9b3)); hh.position.y = 0.95; hand.add(hh);
  for (let k = 0; k < 4; k++) { const fg = mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 8), M(0xffd9b3)); fg.position.set(-0.12 + k * 0.08, 1.15, 0); hand.add(fg); }

  const look = V3();
  const pushK = t => { let n = 0; for (const tn of ST) if (t >= tn) n++; return n; };
  function update(t) {
    const F = t >= CUT.F, n = F ? 0 : nAt(t);
    // ふくらみ・ゆれ（4駅目から）
    const bulge = !F && n >= 4 ? 1.06 + 0.015 * Math.sin(TAU * 3 * t) : 1, shake = !F && n >= 3 ? 0.03 * Math.sin(TAU * 11 * t) : 0;
    T.car.scale.set(1, bulge, bulge); T.car.position.x = shake;
    T.faceG.visible = !F && n >= 2;
    T.straps.forEach((s, i) => { s.rotation.z = (6 * Math.PI / 180) * Math.sin(Math.PI * t + (i % 8) * 0.15); });
    // 乗客（A）
    if (!F) {
      const k = n === 0 ? 1 : sstep(ST[n], ST[n] + 0.3, t);
      const now = arrangement(n), prev = n > 0 ? arrangement(n - 1) : now;
      for (let i = 0; i < crowd.n; i++) {
        if (i >= now.length) { crowd.set(i, P, Q, 0); continue; }
        const b = now[i], a = i < prev.length ? prev[i] : { p: DOOR_IN, q: b.q, s: b.s, arm: 0, legA: 0, legB: 0 };
        P.lerpVectors(a.p, b.p, k); Q.slerpQuaternions(a.q, b.q, k);
        const sw = b.dangle ? 0.55 * Math.sin(TAU * 1.6 * t + b.ph) : 0;
        crowd.set(i, P, Q, lerp(a.s, b.s, k), lerp(a.arm, b.arm, k), lerp(a.legA, b.legA, k) + sw, lerp(a.legB, b.legB, k) - sw);
      }
    } else for (let i = 0; i < crowd.n; i++) crowd.set(i, P, Q, 0);
    crowd.flush();
    // ホームで待つ人：駅ごとに 10×2^n 人（上限200）。ドアのほうへにじり寄る
    const nw = F ? 0 : Math.min(NW, 50 * 2 ** n);
    for (let i = 0; i < NW; i++) {
      const a = wa[i]; if (i >= nw) { wait.set(i, P, Q, 0); continue; }
      const born = n > 0 && i >= 50 * 2 ** (n - 1) ? sstep(ST[n], ST[n] + 0.3, t) : 1;
      P.set(a.x, 0.6 + HALF + 0.05 * Math.abs(Math.sin(TAU * 1.5 * t + a.ph)), a.z);
      Q.setFromEuler(E.set(0, a.yaw, 0)); wait.set(i, P, Q, born, 0.3 + 0.25 * Math.sin(TAU * t + a.ph));
    }
    wait.flush();
    // 次の駅の人（F の 21.2 から）
    for (let i = 0; i < NN; i++) {
      const a = na[i]; if (!F || t < CUT.arrive - 0.5) { next.set(i, P, Q, 0); continue; }
      P.set(a.x, 0.6 + HALF + 0.03 * Math.sin(TAU * 0.8 * t + a.ph), a.z); Q.setFromEuler(E.set(0, a.yaw, 0)); next.set(i, P, Q, 1, 0.2);
    }
    next.flush();
    // ホームの動き（F）
    let px = 0;
    if (F) {
      if (t < CUT.arrive) px = -42 * sstep(CUT.depart, CUT.gone + 0.3, t) ** 1.6;
      else px = 42 * (1 - sstep(CUT.arrive, CUT.stop, t));
    }
    platG.position.x = px;
    city.position.x = F ? -30 * clamp((t - CUT.depart) / 2) - 25 * sstep(CUT.depart + 2, CUT.stop, t) : 0;
    // ドア：A は開いたまま、F は乗ったあと閉まり、次の駅で開く
    const closed = F ? sstep(CUT.close, CUT.close + 0.3, t) * (1 - sstep(CUT.open, CUT.open + 0.3, t)) : 0;
    T.doors.forEach((d, k) => { const w = 0.02 + 0.7 * closed; d.scale.x = w; d.position.x = k ? 1.92 - w / 2 : 0.48 + w / 2; });

    // 主人公
    hero.g.visible = !F ? n < 3 : t < CUT.sit;
    sitter.g.visible = F && t >= CUT.sit;
    hand.visible = !F && n >= 3;
    if (!F) {
      hero.g.position.set(HERO_X, 0, HERO_Z); hero.g.rotation.set(0, 0.25, 0);
      const lean = n >= 1 ? 0.3 : 0, tryGo = n >= 1 ? sstep(ST[1], ST[1] + 0.3, t) : 0;
      hero.inner.rotation.set(0, 0, lean - 0.12 * tryGo * (0.5 + 0.5 * Math.sin(TAU * 2.5 * t)));
      hero.armL.rotation.set(-Math.PI + 0.1, 0, 0);
      hero.armR.rotation.set(-0.3, 0, 1.6 * tryGo);
      const ey = 1 + 0.5 * tryGo + 0.3 * (n >= 2 ? 1 : 0);
      hero.eyes.forEach(e => e.scale.set(ey, ey, 1)); hero.mouth.scale.set(1 + 0.5 * tryGo, 0.5 + 1.4 * tryGo, 0.4);
      hero.g.scale.set(0.77 * (n >= 2 ? 0.85 : 1), 0.77, 0.77);
      hand.position.set(HERO_X + 0.3, 2.2 + 0.1 * Math.sin(TAU * 1.5 * t), 0.4); hand.scale.setScalar(1.3); hand.rotation.set(0, 0, 0.35 * Math.sin(TAU * 1.8 * t));
    } else {
      // ホームからドアへ、ドアから座席へ
      const w1 = sstep(CUT.F, 18.7, t), w2 = sstep(18.7, CUT.sit - 0.1, t);
      const x = lerp(DOOR_X, -1.5, w2), z = lerp(lerp(3.2, 1.2, w1), -0.3, w2);
      hero.g.position.set(x, 0, z); hero.g.scale.setScalar(0.77);
      hero.g.rotation.set(0, w2 > 0 && w2 < 1 ? -Math.PI / 2 - 0.3 : Math.PI, 0);
      const step = Math.sin(TAU * 2.2 * t);
      hero.inner.rotation.set(0, 0, 0); hero.armL.rotation.set(0.4 * step, 0, -0.1); hero.armR.rotation.set(-0.4 * step, 0, 0.1);
      hero.eyes.forEach(e => e.scale.set(1, 0.35, 1)); hero.mouth.scale.set(1.2, 0.3, 0.4);
      // 座る・ほっとする・次の駅で目が大きくなる
      sitter.g.position.set(-1.5, -0.34, -0.85);
      const relax = sstep(CUT.relax, CUT.relax + 0.6, t) * (1 - sstep(CUT.open - 0.1, CUT.open + 0.15, t)), shock = sstep(CUT.open, CUT.open + 0.2, t);
      sitter.inner.rotation.set(-0.12 * relax + 0.1 * shock, 0, 0);
      sitter.head.rotation.set(0.15 * relax - 0.1 * shock, 0.35 * shock, 0);
      sitter.armL.rotation.set(-0.3 + 0.2 * relax, 0, -0.1); sitter.armR.rotation.set(-0.3 + 0.2 * relax, 0, 0.1);
      sitter.eyes.forEach(e => e.scale.set(1 + 0.6 * shock, (1 - 0.85 * relax) * (1 + 0.8 * shock), 1));
      sitter.mouth.scale.set(1 + 1.0 * relax + 0.2 * shock, 0.5 + 0.3 * relax + 1.6 * shock, 0.4);
    }
    // カメラ：A は駅が進むたびに引く。F は 21.2 から引いて上からホームを見る
    let k = 1;
    if (!F) k = lerp(1, 0.96, sstep(0, ST[2], t)) + 0.14 * sstep(ST[2], ST[2] + 0.5, t) + 0.2 * sstep(ST[4], ST[4] + 0.5, t);
    look.set(-0.75, 2.6, 1.0); P.set(-0.75, 9.5, 19.5);
    if (F) { const z = sstep(CUT.arrive, CUT.stop, t); look.set(lerp(-1.1, -0.75, z), lerp(1.9, 1.2, z), lerp(0, 2.0, z)); P.set(lerp(-1.1, -0.75, z), lerp(2.9, 16, z), lerp(10.5, 21, z)); k = 1 - 0.05 * sstep(CUT.stop, TL.DUR, t); }
    cam.position.copy(look).addScaledVector(P2.subVectors(P, look), k); cam.lookAt(look);
  }
  const anchors = {
    hero: () => hero.head.getWorldPosition(V3()).add(V3(1.9, 0.75, 0)),
    hand: () => hh.getWorldPosition(V3()).add(V3(1.0, 0.6, 0)),
  };
  return { scene, cam, update, samples: t => (t >= CUT.depart && t < CUT.stop ? 12 : 6), bloom: () => 0.2, anchors };
}

// ============ 場面B：外から（手足と屋根の人） ============
function buildOutside(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe3f2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.5, sun: 1.3, pos: [6, 18, 14], range: 22, env: 0.3 });
  const ground = mesh(new THREE.BoxGeometry(200, 0.1, 40), M(0x5b6068, { roughness: 1 }), false); ground.position.set(0, -0.05, -10); scene.add(ground);
  const plat = mesh(new THREE.BoxGeometry(60, 0.6, 14), M(0x8a8f98, { roughness: 0.9 })); plat.position.set(0, 0.3, 8.7); scene.add(plat);
  const yl = mesh(new THREE.BoxGeometry(60, 0.02, 0.22), M(0xf5c400), false); yl.position.set(0, 0.61, 2.2); scene.add(yl);
  const br = rng(5);
  for (let i = 0; i < 16; i++) { const h = 8 + br() * 12; const b = mesh(new THREE.BoxGeometry(6, h, 5), M(0xaab4c0, { roughness: 1 }), false); b.position.set(-40 + i * 6, h / 2, -16 - br() * 5); scene.add(b); }
  // 3両。窓は暗いガラスに顔
  const train = new THREE.Group(); train.position.y = 0.6; scene.add(train);
  const wallM = M(BODY_C, { roughness: 0.5 }), greenM = M(GREEN), glassM = M(0x2a3a4a, { roughness: 0.15, metalness: 0.3 });
  const faceM = M(SKIN, { roughness: 0.7 });
  const CX = [-8.4, 0, 8.4], WINS = [[-3.6, -1.2], [-0.8, 1.6]];
  const NFc = CX.length * 2 * 6, faces = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 14, 10), faceM, NFc), D = new THREE.Object3D();
  let fi = 0; const fr = rng(8);
  for (const cx of CX) {
    const b = mesh(new THREE.BoxGeometry(8, 3.0, 2.8), wallM); b.position.set(cx, 1.6, 0); train.add(b);
    const roof = mesh(new THREE.BoxGeometry(8.1, 0.25, 2.9), M(0xb7bec6)); roof.position.set(cx, 3.2, 0); train.add(roof);
    const band = mesh(new THREE.BoxGeometry(8, 0.22, 0.02), greenM, false); band.position.set(cx, 0.85, 1.41); train.add(band);
    for (const [x0, x1] of WINS) {
      const g = mesh(new THREE.PlaneGeometry(x1 - x0, 1.2), glassM, false); g.position.set(cx + (x0 + x1) / 2, 1.9, 1.405); train.add(g);
      for (let k = 0; k < 6; k++) { D.position.set(cx + x0 + 0.35 + (k % 3) * (x1 - x0 - 0.7) / 2, 1.65 + Math.floor(k / 3) * 0.55, 1.33); D.rotation.set(0, 0, (fr() - 0.5) * 0.5); D.scale.set(1.05, 1, 0.4); D.updateMatrix(); faces.setMatrixAt(fi++, D.matrix); }
    }
    const door = mesh(new THREE.PlaneGeometry(1.8, 2.5), M(0xc4cbd3), false); door.position.set(cx + 3.0, 1.35, 1.402); train.add(door);
    const slit = mesh(new THREE.PlaneGeometry(0.06, 2.5), M(0x111111), false); slit.position.set(cx + 3.0, 1.35, 1.41); train.add(slit);
  }
  train.add(faces);
  // はみ出す手足（80本）
  const NL = 80, lr = rng(9);
  const limbArm = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.12, 0.7, 4, 8).translate(0, 0.45, 0), M(0xffffff), NL);
  const limbEnd = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 8).translate(0, 0.95, 0), M(0xffffff), NL);
  const la = Array.from({ length: NL }, (_, i) => {
    const cx = CX[i % 3], spot = lr();
    let x, y;
    if (spot < 0.75) { const [x0, x1] = WINS[lr() < 0.5 ? 0 : 1]; x = cx + lerp(x0 + 0.1, x1 - 0.1, lr()); y = lr() < 0.5 ? 2.45 : 1.32; } // 窓の上下のすき間
    else { x = cx + 3.0; y = 0.3 + lr() * 2.2; } // ドアのすき間
    const leg = lr() < 0.4, c = new THREE.Color(leg ? PANTS : SHIRTS[Math.floor(lr() * SHIRTS.length)]);
    limbArm.setColorAt(i, c); limbEnd.setColorAt(i, new THREE.Color(leg ? 0x111111 : SKIN));
    return { x, y, ax: 1.0 + lr() * 0.9, az: (lr() - 0.5) * 1.2, ph: lr() * TAU, sp: 2 + lr() * 2, leg };
  });
  for (const m of [limbArm, limbEnd]) { m.frustumCulled = false; m.castShadow = true; train.add(m); }
  // 屋根の人（80人）
  const NR = 80, roofP = makeCrowd(NR, 31); train.add(roofP.g);
  const rr = rng(32), ra = Array.from({ length: NR }, (_, i) => {
    const layer = i < 40 ? 0 : 1, j = i % 40;
    return { x: -12.2 + (j % 20) * 1.28 + (rr() - 0.5) * 0.3 + layer * 0.6, z: (Math.floor(j / 20) ? -0.55 : 0.75) + (rr() - 0.5) * 0.2, layer, yaw: (rr() - 0.5) * 1.0, ph: rr() * TAU };
  });
  const look = V3(), M4 = new THREE.Matrix4(), SC = V3();
  function update(t) {
    const n = nAt(t), six = n >= 6, grow = six ? sstep(ST[6], ST[6] + 0.3, t) : 0;
    const bulge = 1.03 + 0.06 * grow + 0.015 * Math.sin(TAU * 3 * t);
    train.scale.set(1, bulge, bulge); train.position.x = 0.04 * Math.sin(TAU * 11 * t);
    const nl = 40 + 40 * grow;
    la.forEach((l, i) => {
      const on = clamp(nl - i);
      const sw = 0.45 * Math.sin(l.sp * TAU * t + l.ph);
      E.set(l.ax + (l.y > 2 ? -0.5 : l.y < 1.4 ? 0.3 : 0) + sw * 0.5, 0, l.az + sw);
      M4.compose(P.set(l.x, l.y, 1.4), Q.setFromEuler(E), SC.setScalar(on * (l.leg ? 1.15 : 1)));
      limbArm.setMatrixAt(i, M4); limbEnd.setMatrixAt(i, M4);
    });
    limbArm.instanceMatrix.needsUpdate = limbEnd.instanceMatrix.needsUpdate = true;
    ra.forEach((a, i) => {
      const s = a.layer ? grow : sstep(CUT.B, CUT.B + 0.3, t);
      const y = 3.33 - 0.77 + HALF + 0.12 + a.layer * 1.25 + 0.04 * Math.sin(TAU * 2 * t + a.ph);
      P.set(a.x, y, a.z); Q.setFromEuler(E.set(-0.1, a.yaw, 0));
      roofP.set(i, P, Q, s, 2.2 + 0.6 * Math.sin(TAU * 1.3 * t + a.ph), Math.PI / 2 + 0.15 * Math.sin(TAU * 2 * t + a.ph), Math.PI / 2 - 0.15 * Math.sin(TAU * 2 * t + a.ph));
    });
    roofP.flush();
    const k = 1 + 0.3 * grow - 0.05 * sstep(CUT.B, CUT.C, t);
    look.set(-5, 4.6, 0); P.set(8, 2.4, 13);
    cam.position.copy(look).addScaledVector(P2.subVectors(P, look), k); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.2 };
}

// ============ 場面C：人のかたまりと駅員20人 ============
function buildBlob(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc6dcef);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.5, 800);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [20, 40, 30], range: 45, env: 0.3, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x6f7a68, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const bed = mesh(new THREE.BoxGeometry(400, 0.2, 5), M(0x5b6068, { roughness: 1 }), false); bed.position.y = 0.1; scene.add(bed);
  for (const z of [-0.7, 0.7]) { const r = mesh(new THREE.BoxGeometry(400, 0.12, 0.1), M(0xb8bec6, { metalness: 0.8 })); r.position.set(0, 0.25, z); scene.add(r); }
  const plat = mesh(new THREE.BoxGeometry(60, 0.6, 9), M(0x8a8f98, { roughness: 0.9 })); plat.position.set(0, 0.3, 7.5); scene.add(plat);
  const yl = mesh(new THREE.BoxGeometry(60, 0.02, 0.25), M(0xf5c400), false); yl.position.set(0, 0.61, 3.3); scene.add(yl);
  const br = rng(41);
  for (let i = 0; i < 26; i++) { const h = 8 + br() * 18; const b = mesh(new THREE.BoxGeometry(8, h, 8), M([0xaab4c0, 0x9aa6b4, 0xb8c0ca][i % 3], { roughness: 1 })); b.position.set(-100 + i * 9, h / 2, -26 - br() * 14); scene.add(b); }
  // かたまり：細長い玉（長さ32）の表面と中に 2400人
  const NB = 2400, blob = makeCrowd(NB, 42); scene.add(blob.g);
  const r = rng(43), ba = Array.from({ length: NB }, () => {
    const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), rad = r() < 0.75 ? 1 : 0.55 + r() * 0.4;
    return { d: V3(s * Math.cos(a), u, s * Math.sin(a)), rad, q: qOf(r() * TAU, r() * TAU, r() * TAU), arm: r() * 3, la: r() * 2 - 0.5, lb: r() * 2 - 0.5, ph: r() * TAU };
  });
  // 駅員20人（2列）
  const staff = Array.from({ length: 20 }, (_, i) => { const f = person(STAFF, { cap: STAFF }); scene.add(f.g); for (const a of [f.armR, f.armL]) { const h = mesh(new THREE.SphereGeometry(0.17, 12, 8), M(0xffffff)); h.position.y = -0.86; a.add(h); } return { f, row: Math.floor(i / 10), j: i % 10 }; });
  const look = V3();
  const Rof = t => { const n = nAt(t); const r0 = 4.2 * 2 ** ((n - 7) / 3), r1 = 4.2 * 2 ** ((n - 6) / 3); return n <= 7 ? 4.2 : lerp(r1, r0, sstep(ST[n], ST[n] + 0.35, t)); };
  function update(t) {
    const R = Rof(t), L = 16 + R * 0.6, go = t > ST[9] ? -24 * sstep(ST[9] + 0.1, CUT.D + 0.3, t) ** 1.5 : 0;
    const cx = go, cy = R * 0.9 + 0.2;
    for (let i = 0; i < NB; i++) {
      const b = ba[i], br2 = b.rad * (1 + 0.03 * Math.sin(TAU * 1.5 * t + b.ph));
      P.set(cx + b.d.x * L * br2, Math.max(HALF * 0.6, cy + b.d.y * R * br2), b.d.z * R * br2);
      blob.set(i, P, b.q, 1, b.arm + 0.4 * Math.sin(TAU * 2 * t + b.ph), b.la, b.lb);
    }
    blob.flush();
    // 駅員：かたまりの縁で、前かがみに両腕で押す
    staff.forEach(({ f, row, j }) => {
      const x = -9 + j * 2.0, zEdge = R * Math.sqrt(Math.max(0, 1 - ((1.8 - cy) / R) ** 2)) * Math.sqrt(Math.max(0, 1 - ((x - cx) / L) ** 2));
      const z = Math.max(3.4, zEdge + 0.55) + row * 1.0, push = 0.5 + 0.5 * Math.sin(TAU * 2 * t + j * 0.7 + row);
      f.g.position.set(x, 0.6, z); f.g.rotation.set(0, Math.PI, 0);
      f.inner.rotation.set(0.35 + 0.1 * push, 0, 0);
      f.armR.rotation.set(-1.45 - 0.15 * push, 0, 0); f.armL.rotation.set(-1.45 - 0.15 * push, 0, 0);
    });
    const k = 1 + 0.15 * sstep(ST[8], ST[8] + 0.5, t) + 0.2 * sstep(ST[9], ST[9] + 0.6, t);
    look.set(-2 + go * 0.3, 6.5, 1.5); P.set(15, 6.5, 31);
    cam.position.copy(look).addScaledVector(P2.subVectors(P, look), k); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.2 };
}

// ============ 場面D：上空から、人の玉が転がる ============
function buildBall(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9d6ef);
  scene.fog = new THREE.Fog(0xb9d6ef, 300, 900);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 2000);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [60, 120, 40], range: 60, env: 0.3, size: 4096 });
  const fieldT = canvasTex(512, 512, (g, w, h) => { const r = rng(5); const cs = ['#7fae5a', '#8fbf62', '#a9c46c', '#6e9a4d', '#c9b27a', '#93b85f']; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = cs[Math.floor(r() * cs.length)]; g.fillRect(x * 64, y * 64, 64, 64); g.strokeStyle = 'rgba(70,60,40,.35)'; g.lineWidth = 3; g.strokeRect(x * 64, y * 64, 64, 64); } }, [12, 12]);
  const ground = mesh(new THREE.PlaneGeometry(2400, 2400), M(0xffffff, { map: fieldT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const bed = mesh(new THREE.BoxGeometry(7, 0.3, 2400), M(0x6b6660, { roughness: 1 }), false); bed.position.y = 0.15; scene.add(bed);
  for (const x of [-0.8, 0.8]) { const r = mesh(new THREE.BoxGeometry(0.25, 0.2, 2400), M(0xc9ced6, { metalness: 0.8 }), false); r.position.set(x, 0.4, 0); scene.add(r); }
  // 家（線路の両側）
  const hr = rng(51), hs = [];
  for (let i = 0; i < 420; i++) { const side = hr() < 0.5 ? -1 : 1, x = side * (24 + hr() ** 1.5 * 160), z = 200 - hr() * 900; hs.push({ x, z, w: 6 + hr() * 5, h: 4 + hr() * 4, d: 6 + hr() * 5, c: [0xf2ece0, 0xe3d6c2, 0xd9dfe6, 0xf0d9c8][Math.floor(hr() * 4)], rc: [0x8a3b2a, 0x3a4a6a, 0x5b5b5b][Math.floor(hr() * 3)] }); }
  const hg = new THREE.BoxGeometry(1, 1, 1), rg = new THREE.ConeGeometry(0.75, 0.5, 4); rg.rotateY(Math.PI / 4);
  const houses = new THREE.InstancedMesh(hg, M(0xffffff, { roughness: 0.9 }), hs.length), roofs = new THREE.InstancedMesh(rg, M(0xffffff, { roughness: 0.8 }), hs.length);
  const D = new THREE.Object3D(), c = new THREE.Color();
  hs.forEach((h, i) => { D.position.set(h.x, h.h / 2, h.z); D.scale.set(h.w, h.h, h.d); D.updateMatrix(); houses.setMatrixAt(i, D.matrix); houses.setColorAt(i, c.setHex(h.c)); D.position.y = h.h + h.h * 0.25; D.scale.set(h.w * 1.3, h.h, h.d * 1.3); D.updateMatrix(); roofs.setMatrixAt(i, D.matrix); roofs.setColorAt(i, c.setHex(h.rc)); });
  for (const m of [houses, roofs]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
  // 人の玉（半径16、3000人）
  const RB = 16, NP = 3000, ball = new THREE.Group(), spin = new THREE.Group(); ball.add(spin); scene.add(ball);
  const pc = makeCrowd(NP, 52); spin.add(pc.g);
  const r = rng(53);
  for (let i = 0; i < NP; i++) {
    const u = 1 - 2 * (i + 0.5) / NP, a = i * 2.39996, s = Math.sqrt(1 - u * u), rad = i % 5 === 0 ? RB * 0.8 : RB * (0.97 + r() * 0.05);
    const nrm = V3(s * Math.cos(a), u, s * Math.sin(a));
    P.copy(nrm).multiplyScalar(rad);
    Q.setFromUnitVectors(V3(0, 1, 0), nrm).multiply(Q2.setFromEuler(E.set((r() - 0.5) * 2.4, r() * TAU, (r() - 0.5) * 2.4)));
    pc.set(i, P, Q, 1.5, r() * 3, r() * 2 - 0.5, r() * 2 - 0.5);
  }
  pc.flush();
  const zOf = t => 40 - 34 * (t - CUT.D);
  function update(t) {
    const z = zOf(t);
    ball.position.set(0, RB, z); spin.rotation.x = (z - 40) / RB;
    sun.position.set(60, 120, z + 40); sun.target.position.set(0, 0, z); sun.target.updateMatrixWorld();
    cam.position.set(12, 72, z + 64); cam.lookAt(0, 4, z - 16);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面E：終点。玉がほどけて改札の外へ ============
function buildTerminal(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe3f2);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.3, 600);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [20, 40, 25], range: 40, env: 0.3, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x5b6068, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  for (const x of [-0.7, 0.7]) { const r = mesh(new THREE.BoxGeometry(0.1, 0.12, 200), M(0xb8bec6, { metalness: 0.8 })); r.position.set(x, 0.06, -90); scene.add(r); }
  const stop = mesh(new THREE.BoxGeometry(3, 1.4, 0.6), M(0xe5484d)); stop.position.set(0, 0.7, 2.5); scene.add(stop);
  // ホーム（x 2〜16）、改札（z=7）、その外の広場
  const platM = M(0x8a8f98, { roughness: 0.9 });
  const plat = mesh(new THREE.BoxGeometry(14, 0.6, 80), platM); plat.position.set(9, 0.3, -33); scene.add(plat);
  const yl = mesh(new THREE.BoxGeometry(0.25, 0.02, 80), M(0xf5c400), false); yl.position.set(2.6, 0.61, -33); scene.add(yl);
  const hall = mesh(new THREE.BoxGeometry(40, 0.6, 60), M(0xcdbfa8, { roughness: 0.9 })); hall.position.set(9, 0.3, 37); scene.add(hall);
  const gateM = M(0x9aa3ad, { roughness: 0.5 }), gateTop = M(0x2f7df6);
  for (let i = 0; i < 8; i++) { const gx = 2.6 + i * 1.8; const g = mesh(new THREE.BoxGeometry(0.4, 1.1, 1.8), gateM); g.position.set(gx, 1.15, 7); scene.add(g); const tp = mesh(new THREE.BoxGeometry(0.42, 0.06, 0.6), gateTop, false); tp.position.set(gx, 1.73, 7.4); scene.add(tp); }
  // 人の玉（半径6）→ 川
  const RB = 6, NP = 2400, pc = makeCrowd(NP, 61); scene.add(pc.g);
  const r = rng(62), pa = Array.from({ length: NP }, (_, i) => {
    const u = 1 - 2 * (i + 0.5) / NP, a = i * 2.39996, s = Math.sqrt(1 - u * u), rad = i % 4 === 0 ? RB * 0.65 : RB;
    const nrm = V3(s * Math.cos(a), u, s * Math.sin(a));
    return { p0: nrm.clone().multiplyScalar(rad), q0: new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), nrm).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * TAU, 0))),
      te: CUT.hit + 0.8 * clamp(0.5 * r() + (rad < RB ? 0.5 : 0)), w: r(), v: 14 + r() * 3, ph: r() * TAU, yaw: (r() - 0.5) * 0.8, arm: r() * 2.5 };
  });
  const hero = person(HERO); scene.add(hero.g);
  const ballZ = t => (t < CUT.hit ? -3.5 - 45 * (1 - sstep(CUT.E - 0.2, CUT.hit, t)) : -3.5);
  const ballRot = t => (ballZ(t) + 3.5) / RB;
  const BQ = new THREE.Quaternion(), look = V3(), hp = V3();
  const riverX = (w, z) => 3.0 + 12.4 * w + 0.4 * Math.sin(z * 0.4 + w * 9);
  function update(t) {
    const bz = ballZ(t); BQ.setFromEuler(E.set(ballRot(t), 0, 0));
    for (let i = 0; i < NP; i++) {
      const a = pa[i], tau = t - a.te;
      if (tau <= 0) { P.copy(a.p0).applyQuaternion(BQ).add(V3(0, RB, bz)); Q.copy(BQ).multiply(a.q0); pc.set(i, P, Q, 1, a.arm, 0.4, -0.4); continue; }
      // 改札（z=7）を抜けたら右へそれて画面の外へ
      const d = -4 + a.v * Math.max(0, tau - 0.35), over = Math.max(0, d - 8.5);
      if (over > 40) { pc.set(i, P, Q, 0); continue; }
      P2.set(riverX(a.w, Math.min(d, 8.5)) + over * 0.95, 0.6 + HALF + 0.08 * Math.abs(Math.sin(TAU * 2.2 * t + a.ph)), Math.min(d, 8.5) + over * 0.3);
      if (tau < 0.35) { P.copy(a.p0).applyQuaternion(BQ).add(V3(0, RB, bz)); P.lerp(P2, sstep(0, 0.35, tau)); } else P.copy(P2);
      Q.setFromEuler(E.set(0.15, a.yaw + (over > 0 ? 1.1 : 0), 0.1 * Math.sin(TAU * t + a.ph)));
      pc.set(i, P, Q, 1, 1.2 + 0.8 * Math.sin(TAU * 1.7 * t + a.ph), 0.5 * Math.sin(TAU * 2.2 * t + a.ph), -0.5 * Math.sin(TAU * 2.2 * t + a.ph));
    }
    pc.flush();
    // 主人公：15.0 に玉から出て、流され、改札の外で止まる。17.3 に振り返り、奥へ歩く
    const ht = CUT.hit + 0.6;
    hero.g.visible = t >= ht;
    const zStop = 11.5;
    let z = Math.min(-4 + 12 * Math.max(0, t - ht - 0.2), zStop);
    const back = sstep(CUT.turn + 0.3, CUT.F, t);
    z -= 3.0 * back * back;
    hp.set(6.0, 0, z); hero.g.position.copy(hp);
    const flowing = t < CUT.flowEnd + 0.2 ? 1 : 0, turn = sstep(CUT.turn, CUT.turn + 0.35, t);
    hero.g.rotation.set(0, flowing * 1.2 * Math.sin(TAU * 0.9 * t) + Math.PI * turn, 0);
    hero.inner.rotation.set(flowing * 0.25 * Math.sin(TAU * 1.3 * t), 0, flowing * 0.3 * Math.sin(TAU * 1.1 * t));
    hero.armR.rotation.set(-2.6 * flowing - 0.2, 0, 0.3); hero.armL.rotation.set(-2.4 * flowing - 0.2, 0, -0.3);
    const daze = 1 - flowing;
    hero.eyes.forEach(e => e.scale.set(1 + 0.5 * flowing, 1 + 0.5 * flowing - 0.5 * daze, 1)); hero.mouth.scale.set(1, 0.5 + 1.5 * flowing, 0.4);
    // カメラ：改札の後ろの上。16.4 から主人公へ寄る
    const k = sstep(CUT.flowEnd, CUT.nine + 0.4, t);
    look.set(lerp(6, 6.1, k), lerp(0, 1.4, k), lerp(-5, 10.5, k)); P.set(lerp(13, 8, k), lerp(24, 3.6, k), lerp(25, 18, k));
    cam.position.copy(P); cam.lookAt(look);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)) };
  return { scene, cam, update, samples: t => (t < CUT.hit ? 12 : 6), bloom: () => 0.2, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const inside = buildInside(stage), outside = buildOutside(stage), blob = buildBlob(stage), ball = buildBall(stage), term = buildTerminal(stage);
  const pick = t => (t < CUT.B ? inside : t < CUT.C ? outside : t < CUT.D ? blob : t < CUT.E ? ball : t < CUT.F ? term : inside);
  const numEl = ui.el.counter.querySelector('.num');
  ui.el.title.style.top = '1320px'; // 数字の札と重ならないよう、題名は下寄りに出す
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも満員電車の客が<br><b>1駅ごとに2倍</b><br>になったら', TL.TITLE);
    ui.header(t, TL.HEADER.text, TL.HEADER);
    if (t < CUT.nine) {
      const n = nAt(t), v = TL.pct(n), num = v < 1e4 ? String(v) : fmtJP(v);
      ui.counter(t, { pill: n + '駅目', label: '混みぐあい', num, unit: '%', color: n >= 4 ? '#ff5a3c' : '#ffe033', popAt: n > 0 ? ST[n] : -9 });
      numEl.style.fontSize = (num.length >= 7 ? 118 : num.length >= 6 ? 135 : num.length >= 5 ? 160 : 190) + 'px';
    } else {
      ui.counter(t, { pill: '降りたい駅', label: '', num: '9', unit: '駅前', color: '#ffe033', popAt: CUT.nine });
      numEl.style.fontSize = '190px';
    }
    ui.stamp(t, TL.STAMPS);
    if (sc === inside && t < CUT.B) {
      ui.bubble(t, TL.BUB_HERO, inside.anchors.hero(), inside.cam, 0);
      ui.bubble(t, TL.BUB_HAND, inside.anchors.hand(), inside.cam, 1);
    }
    for (const at of TL.FLASHES) ui.flash(t, at);
    for (const [at, half] of TL.FADES) ui.fade(t, at, half);
  }
  return { frame };
}
