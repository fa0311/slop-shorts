// 006 もしも満員電車が本当に「もう一歩奥へ」詰め続けたら（3D 版）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも満員電車が本当に「もう一歩奥へ」詰め続けたら', duration: TL.DUR, fps: TL.FPS };
const { FPS, N_T, CUT, nAt } = TL;
const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), P2 = V3();
const frac = x => x - Math.floor(x);

const SKIN = 0xf1c9a5, SHIRTS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0x444b57];
const BODY_C = 0xd8dde3, GREEN = 0x2bb673, ORANGE = 0xff7a1a;
const GLOW_BASE = new THREE.Color(ORANGE);
const HALF = 1.15; // 乗客の身長 2.3 の半分。乗客の形は体の中心が原点

// ============ 乗客の群れ（胴・頭・目の InstancedMesh） ============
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
    // pos は体の中心
    set(i, pos, quat, s) {
      if (s <= 0) { body.setMatrixAt(i, Z); head.setMatrixAt(i, Z); eyes.setMatrixAt(2 * i, Z); eyes.setMatrixAt(2 * i + 1, Z); return; }
      B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      eyes.setMatrixAt(2 * i, X.multiplyMatrices(B, EL)); eyes.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, ER));
    },
    flush() { for (const m of [body, head, eyes]) m.instanceMatrix.needsUpdate = true; },
  };
}

// ============ 車内の並べ方（場面A） ============
// 車両の座標（床の上面が y=0、車内は x −7〜7、z −1.3〜1.3）で、体の中心の位置・向き・大きさを返す
const arrCache = new Map();
function arrangement(n) {
  if (arrCache.has(n)) return arrCache.get(n);
  const V = 12 * 2 ** n, out = [];
  if (V <= 24) {
    const per = V / 3, r = rng(500 + n);
    for (let row = 0; row < 3; row++) for (let k = 0; k < per; k++) {
      // 3列が前後で重なって見えないよう、列ごとに x を間隔の 1/3 ずらす（NOTES.md）
      const sp = 6.4 / (per - 1), x = -3.2 + sp * k + (row - 1) * sp / 3;
      out.push({ p: V3(clamp(x, -3.3, 3.3), HALF, [0.8, 0, -0.8][row]), q: new THREE.Quaternion().setFromEuler(E.set(0, (r() - 0.5) * 2.4, 0)), s: 1 });
    }
    // 手前の人が前に来るよう、i の順は列をまたいで混ぜる
  } else {
    const LX = 6.8, LY = 3.0, LZ = 2.4, d = Math.cbrt(LX * LY * LZ / V);
    let nx = Math.max(1, Math.round(LX / d)), ny = Math.max(1, Math.round(LY / d)), nz = Math.max(1, Math.round(LZ / d));
    while (nx * ny * nz < V) { const gx = LX / nx, gy = LY / ny, gz = LZ / nz; if (gx >= gy && gx >= gz) nx++; else if (gy >= gz) ny++; else nz++; }
    const r = rng(900 + n), cells = [];
    for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) for (let iz = 0; iz < nz; iz++) cells.push({ x: -3.4 + (ix + 0.5) * LX / nx, y: (iy + 0.5) * LY / ny, z: -1.2 + (iz + 0.5) * LZ / nz, k: iy + r() * 0.9 });
    cells.sort((a, b) => a.k - b.k); // 下の段から埋める
    const s = Math.min(1, Math.cbrt(24 / V) * 1.25);
    for (let i = 0; i < V; i++) { const c = cells[i]; out.push({ p: V3(c.x, c.y, c.z), q: new THREE.Quaternion().setFromEuler(E.set(r() * TAU, r() * TAU, r() * TAU)), s }); }
  }
  arrCache.set(n, out); return out;
}
const DOOR_IN = V3(0.6, 1.5 - 0.6, 1.4); // ドア (0.6, 1.5, 1.4) を車両の座標で

// ============ 車両 ============
function makeTrain() {
  const car = new THREE.Group(); // 原点は床の上面
  const wallM = M(BODY_C, { roughness: 0.5, emissive: ORANGE, emissiveIntensity: 0 });
  const roofM = M(BODY_C, { roughness: 0.5, emissive: ORANGE, emissiveIntensity: 0 });
  const greenM = M(GREEN, { roughness: 0.5 });
  const box = (w, h, d, m, x, y, z, sh = true) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, sh); b.position.set(x, y, z); car.add(b); return b; };
  // 床・屋根
  box(14, 0.3, 3, M(0x8c8f96, { roughness: 0.8 }), 0, -0.15, 0);
  const floorTop = mesh(new THREE.PlaneGeometry(14, 2.6), M(0x6f6a62, { roughness: 0.9 }), false); floorTop.rotation.x = -Math.PI / 2; floorTop.position.y = 0.005; car.add(floorTop);
  box(14, 0.3, 3.2, roofM, 0, 3.15, 0, false);
  const ceil = mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0xffffff, emissiveIntensity: 0.25 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = 2.995; car.add(ceil);
  // 奥の壁（緑の帯、光る窓3枚）
  box(14, 3.0, 0.1, wallM, 0, 1.5, -1.35, false);
  box(14, 0.2, 0.02, greenM, 0, 1.2, -1.29, false);
  const winM = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, emissive: 0xbfe3f5, emissiveIntensity: 0.9 });
  for (const x of [-3.5, 0, 3.5]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), winM); w.position.set(x, 1.95, -1.29); car.add(w); }
  // 座席（座面＋背もたれで高さ 0.9）
  const seatM = M(0x2b6cb0, { roughness: 0.8 });
  for (const x of [-4.5, 0, 4.5]) { box(3.6, 0.45, 0.6, seatM, x, 0.225, -1.0); box(3.6, 0.45, 0.14, seatM, x, 0.675, -1.23); }
  // つり革12個（2列×6）と、それをつるす横の棒
  const silverM = M(0xc9ced6, { metalness: 0.8, roughness: 0.25 });
  for (const z of [-0.6, 0.6]) { const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 14, 8), silverM, false); bar.rotation.z = Math.PI / 2; bar.position.set(0, 2.85, z); car.add(bar); }
  const straps = [];
  const strapM = M(0xeeeeee), ringM = M(0xffffff, { roughness: 0.4 });
  for (const z of [-0.6, 0.6]) for (let k = 0; k < 6; k++) {
    const p = new THREE.Group(); p.position.set(-3.75 + k * 1.5, 2.85, z); car.add(p);
    const s = mesh(new THREE.BoxGeometry(0.05, 0.36, 0.02), strapM, false); s.position.y = -0.2; p.add(s);
    const ring = mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20), ringM, false); ring.position.y = -0.48; p.add(ring);
    straps.push(p);
  }
  // 手すりの棒2本
  for (const x of [-1.5, 1.5]) { const c = mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.0, 12), silverM); c.position.set(x, 1.5, 0.95); car.add(c); }
  // 行き先表示「各停　奥」
  const destT = canvasTex(880, 200, (g, w, h) => { g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff9a1f'; g.font = 'bold 150px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('各停　奥', w / 2, h / 2 + 6); });
  const dest = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ map: destT })); dest.position.set(0, 3.15, 1.62); car.add(dest);

  // 場面A：断面（敷居とドアの柱だけ）
  const cut = new THREE.Group(); car.add(cut);
  const sill = mesh(new THREE.BoxGeometry(14, 0.3, 0.12), wallM); sill.position.set(0, 0.15, 1.3); cut.add(sill);
  for (const x of [-1, 1]) { const pl = mesh(new THREE.BoxGeometry(0.16, 3.0, 0.14), wallM); pl.position.set(x, 1.5, 1.3); cut.add(pl); }

  // 場面B・E：手前の壁（窓2枚、中央に幅2の両開きドア）。窓は台本の x=±3.5 から ±2.7 に寄せた（NOTES.md）
  const WX = 2.7, WW = 1.6;
  const front = new THREE.Group(); car.add(front);
  const fb = (x0, x1, y0, y1, m = wallM, z = 1.3, d = 0.1) => { const b = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, d), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); front.add(b); return b; };
  fb(-7, -1, 0, 1.0); fb(1, 7, 0, 1.0); fb(-7, 7, 2.4, 3.0); fb(-7, -1, 2.2, 2.4); fb(1, 7, 2.2, 2.4);
  fb(-7, -WX - WW / 2, 1.0, 2.2); fb(-WX + WW / 2, -1, 1.0, 2.2); fb(1, WX - WW / 2, 1.0, 2.2); fb(WX + WW / 2, 7, 1.0, 2.2);
  fb(-7, -1, 0.7, 0.9, greenM, 1.36, 0.02); fb(1, 7, 0.7, 0.9, greenM, 1.36, 0.02);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false });
  for (const x of [-WX, WX]) { const gl = new THREE.Mesh(new THREE.PlaneGeometry(WW, 1.2), glassM); gl.position.set(x, 1.6, 1.33); front.add(gl); }
  // ドア（開くと壁の裏へ引き込まれる）
  const doorM = M(0xc4cbd3, { roughness: 0.5, emissive: ORANGE, emissiveIntensity: 0 });
  const doors = [-1, 1].map(sd => {
    const d = new THREE.Group(); front.add(d);
    for (const [x0, x1, y0, y1] of [[-0.5, 0.5, 0, 1.1], [-0.5, 0.5, 1.9, 2.4], [-0.5, -0.32, 1.1, 1.9], [0.32, 0.5, 1.1, 1.9]]) { const b = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.06), doorM); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 1.2); d.add(b); }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.8), glassM); gl.position.set(0, 1.5, 1.23); d.add(gl);
    return { d, sd };
  });
  // 窓に押しつけられた顔（1枚に12個）
  const NF = 24, faces = new THREE.InstancedMesh(new THREE.SphereGeometry(0.27, 16, 12), M(SKIN, { roughness: 0.7 }), NF);
  const fEyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), NF * 2);
  const fr = rng(77), D = new THREE.Object3D();
  let fi = 0;
  for (const wx of [-WX, WX]) for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) {
    const x = wx - 0.57 + col * 0.38 + (fr() - 0.5) * 0.06, y = 1.2 + row * 0.4 + (fr() - 0.5) * 0.05;
    D.position.set(x, y, 1.22); D.rotation.set(0, 0, (fr() - 0.5) * 0.4); D.scale.set(1, 1, 0.4); D.updateMatrix(); faces.setMatrixAt(fi, D.matrix);
    for (const ex of [-0.1, 0.1]) { D.position.set(x + ex, y + 0.05, 1.33); D.rotation.set(0, 0, 0); D.scale.set(1.2, 1.2, 0.5); D.updateMatrix(); fEyes.setMatrixAt(fi * 2 + (ex > 0 ? 1 : 0), D.matrix); }
    fi++;
  }
  front.add(faces, fEyes);
  // 窓のひび（白い細い箱を各5本）
  const cracks = new THREE.Group(); front.add(cracks);
  const cr = rng(31), crackM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const wx of [-WX, WX]) for (let k = 0; k < 5; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5 + cr() * 0.5, 0.025, 0.01), crackM); c.position.set(wx + (cr() - 0.5) * 0.5, 1.6 + (cr() - 0.5) * 0.4, 1.345); c.rotation.z = (k / 5) * Math.PI + cr() * 0.3; cracks.add(c); }

  // 中の乗客（最大 n=5 の 384人）
  const crowd = makeCrowd(384, 12); car.add(crowd.g);
  return { car, cut, front, doors, faces, cracks, crowd, straps, mats: [wallM, roofM, doorM] };
}

// ============ 駅（場面A・B・E） ============
function buildStation(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe3f2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.45, sun: 1.2, pos: [5, 12, 14], range: 12, env: 0.25 });
  // 線路の地面とレール
  const ground = mesh(new THREE.BoxGeometry(80, 0.1, 22), M(0x5b6068, { roughness: 1 }), false); ground.position.set(0, -0.05, -9); scene.add(ground);
  const rails = new THREE.Group(); scene.add(rails);
  for (const z of [-0.7, 0.7]) { const r = mesh(new THREE.BoxGeometry(80, 0.12, 0.08), M(0xb8bec6, { metalness: 0.8, roughness: 0.3 })); r.position.set(0, 0.06, z); rails.add(r); }
  // 背景のビル
  const br = rng(3);
  for (let i = 0; i < 5; i++) { const h = 6 + br() * 6; const b = mesh(new THREE.PlaneGeometry(7, h), M(0xaab4c0, { roughness: 1 }), false); b.position.set(-16 + i * 8, h / 2, -12); scene.add(b); }
  // ホーム
  const plat = mesh(new THREE.BoxGeometry(30, 0.6, 6), M(0x8a8f98, { roughness: 0.9 })); plat.position.set(0, 0.3, 4.7); scene.add(plat);
  const yl = mesh(new THREE.BoxGeometry(30, 0.02, 0.2), M(0xf5c400), false); yl.position.set(0, 0.61, 2.1); scene.add(yl);
  // ホームの縁の黒いひび（n=10 から）
  const pcr = new THREE.Group(); scene.add(pcr);
  const pr = rng(41), pcM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.6 + pr() * 0.8, 0.015, 0.05), pcM); c.position.set((pr() - 0.5) * 9, 0.615, 1.85 + pr() * 0.7); c.rotation.y = (pr() - 0.5) * 2.2; pcr.add(c); }
  // 電光掲示板
  const boardTex = text => canvasTex(1000, 180, (g, w, h) => { g.fillStyle = '#050505'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff9a1f'; g.font = 'bold 96px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 4); });
  const boardA = boardTex('各停　奥　まもなく発車'), boardB = boardTex('次の電車：空いてます');
  const board = mesh(new THREE.BoxGeometry(5, 0.9, 0.2), M(0x111111)); board.position.set(0, 5.0, 2.2); scene.add(board);
  const boardFaceM = new THREE.MeshBasicMaterial({ map: boardA });
  const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.8), boardFaceM); boardFace.position.set(0, 5.0, 2.31); scene.add(boardFace);
  for (const x of [-2, 2]) { const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 3, 8), M(0x666b73, { metalness: 0.6 })); rod.position.set(x, 6.95, 2.2); scene.add(rod); }

  const T = makeTrain(); scene.add(T.car);
  // 駅員
  const staff = makeFigure({ shirt: 0x1d2a4d, cap: 0x1d2a4d, standing: true });
  staff.g.scale.setScalar(0.75); staff.g.position.set(-1.8, 0.6, 2.6);
  staff.g.rotation.y = Math.atan2(0 - -1.8, 1.4 - 2.6); scene.add(staff.g);
  for (const a of [staff.armR, staff.armL]) { const h = mesh(new THREE.SphereGeometry(0.16, 16, 12), M(0xffffff)); h.position.y = -0.86; a.add(h); }
  // 並ぶ客（場面A 10人、場面B 60人）
  const queue = makeCrowd(60, 55); scene.add(queue.g);
  const QA = V3(24, 0.6, 2.8), QB = V3(0.6, 0.6, 1.5), qYaw = Math.atan2(QB.x - QA.x, QB.z - QA.z);
  // 歩く速さ 0.25+0.05n を時刻で積分した位相（NOTES.md）
  const QK = 11.4 / 23.4; // 道のりを2倍にした分、位相の進みを半分にして歩く速さを台本どおりにする
  const qPhase0 = t => { let p = 0, prev = 0, n = 0; for (const tn of N_T) { if (tn > t) break; p += (0.25 + 0.05 * n) * (tn - prev); prev = tn; n++; } return p + (0.25 + 0.05 * n) * (t - prev); };
  const qPhase = t => QK * qPhase0(t);
  const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, qYaw, 0));

  const pushAt = t => { let v = 0; for (const tp of TL.PUSH_T) { const d = t - tp; if (d > -0.1 && d < 0.25) v = Math.max(v, d < 0 ? sstep(-0.1, 0, d) : 1 - sstep(0, 0.25, d)); } return v; };
  const camLook = V3();

  function update(t) {
    const mode = t < CUT.B ? 'A' : t < CUT.E ? 'B' : 'E', n = nAt(t);
    // 車両：ふくらみ・沈み・発光・揺れ・発車
    let inflate = 1, sink = 0, glow = 0, shake = 0, gx = 0;
    if (mode === 'B') {
      inflate = Math.min(1.3, 1 + 0.03 * Math.max(0, n - 5));
      sink = n >= 10 ? 0.1 * (n - 9) : 0;
      glow = n >= 9 ? 1.5 * Math.min(1, (n - 8) / 6) : 0;
      shake = 0.04 * Math.sin(TAU * 12 * t);
    } else if (mode === 'E') {
      inflate = 1.3; sink = 0.5; glow = 1.5;
      if (t > CUT.go) gx = -8 * (t - CUT.go) ** 2;
    }
    T.car.position.set(gx + shake, 0.6 - sink, 0); T.car.scale.set(1, inflate, inflate);
    T.car.visible = !(mode === 'E' && t > CUT.gone);
    rails.position.y = -sink;
    for (const m of T.mats) { m.emissiveIntensity = glow * 0.35; m.color.setHex(BODY_C).lerp(GLOW_BASE, 0.45 * glow / 1.5); }
    pcr.visible = mode !== 'A' && (mode === 'E' || n >= 10);
    T.cut.visible = mode === 'A'; T.front.visible = mode !== 'A';
    T.cracks.visible = mode === 'E' || (mode === 'B' && n >= 7);
    const close = mode === 'E' ? sstep(CUT.close, CUT.close + 0.3, t) : 0;
    for (const d of T.doors) d.d.position.x = d.sd * lerp(1.45, 0.5, close);
    T.straps.forEach((s, i) => { s.rotation.z = (5 * Math.PI / 180) * Math.sin(Math.PI * t + (i % 6) * 0.15); });

    // 中の乗客
    if (mode === 'A') {
      const k = n === 0 ? 1 : sstep(N_T[n - 1], N_T[n - 1] + 0.25, t);
      const now = arrangement(n), prev = n > 0 ? arrangement(n - 1) : now;
      for (let i = 0; i < T.crowd.n; i++) {
        if (i >= now.length) { T.crowd.set(i, P, Q, 0); continue; }
        const b = now[i];
        if (k >= 1) { T.crowd.set(i, b.p, b.q, b.s); continue; }
        const a = i < prev.length ? prev[i] : { p: DOOR_IN, q: b.q, s: b.s };
        P.lerpVectors(a.p, b.p, k); Q.slerpQuaternions(a.q, b.q, k);
        T.crowd.set(i, P, Q, lerp(a.s, b.s, k));
      }
    } else {
      // 手前の壁を突き抜けないよう、ドアから見える範囲の人だけを壁の内側に寄せて出す（NOTES.md）
      const now = arrangement(5);
      for (let i = 0; i < T.crowd.n; i++) {
        const b = now[i];
        if (Math.abs(b.p.x) > 1.25) { T.crowd.set(i, b.p, b.q, 0); continue; }
        P.copy(b.p); P.z = Math.min(P.z, 0.85); T.crowd.set(i, P, b.q, b.s);
      }
    }
    T.crowd.flush();

    // 並ぶ客
    const cnt = mode === 'A' ? 10 : mode === 'B' ? 60 : 0, ph = qPhase(t);
    for (let i = 0; i < 60; i++) {
      if (i >= cnt) { queue.set(i, P, Q, 0); continue; }
      // 3列に分けて、列ごとに間隔をあける（NOTES.md）
      const lane = i % 3, f = frac(ph + Math.floor(i / 3) / (cnt / 3));
      P.lerpVectors(QA, QB, f); P.z += (lane - 1) * 0.9 * (1 - f); P.y += HALF + 0.06 * Math.abs(Math.sin(TAU * (t * 1.6 + i * 0.37)));
      queue.set(i, P, qq, f > 0.97 ? 0 : 1);
    }
    queue.flush();

    // 駅員
    const push = pushAt(t), salute = mode === 'E' ? sstep(CUT.close, CUT.close + 0.3, t) * (1 - sstep(CUT.gone, CUT.gone + 0.3, t)) : 0;
    staff.inner.rotation.x = 0.2 * push;
    staff.armL.rotation.set(-0.25 - 1.3 * push, 0, -0.1);
    staff.armR.rotation.set(-0.25 - 1.3 * push - 2.4 * salute, 0, 0.1 + 0.9 * salute);
    const look = mode === 'E' ? sstep(CUT.gone, CUT.gone + 0.4, t) : 0;
    staff.head.rotation.set(0, 0.8 * look, 0);

    boardFaceM.map = t >= CUT.gone ? boardB : boardA;

    // カメラ
    if (mode === 'A') {
      const k = sstep(0, CUT.B, t);
      cam.fov = 44; cam.position.set(0, 3.4, 16); camLook.set(0, 2.6, 0);
      P2.subVectors(camLook, cam.position).normalize(); cam.position.addScaledVector(P2, 1.0 * k);
    } else if (mode === 'B') {
      cam.fov = 50; cam.position.set(5, 4.5, 15); camLook.set(0, 2.4, 0);
    } else {
      cam.fov = 60; cam.position.set(3, 4.2, 15); camLook.set(0, 2.6, 0);
      const z = sstep(CUT.gone, TL.DUR, t); cam.position.lerp(camLook, 0.04 * z);
    }
    cam.updateProjectionMatrix(); cam.lookAt(camLook);
  }
  const anchors = {
    staff: () => staff.head.getWorldPosition(V3()).add(V3(0.6, 0.75, 0)),
    roof: () => T.car.localToWorld(V3(0, 3.5, 1.3)),
    fixed: () => V3(0, 4.1, 1.3),
  };
  const samples = t => (t > CUT.go && t < CUT.gone ? 24 : 8);
  const bloom = t => (t < CUT.B ? 0.2 : t < CUT.E ? 0.2 + 0.3 * sstep(N_T[8], N_T[13], t) : 0.3);
  return { scene, cam, update, samples, bloom, anchors };
}

// ============ 場面C：街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fa6c4);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 2000);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [60, 150, 80], range: 125, env: 0.3, size: 4096 });
  // 地面と道路（建物の間の 3 幅の帯）
  const roadT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9aa1ab'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a3f47'; g.fillRect(0, 0, w, 19); g.fillRect(0, h - 19, w, 19); g.fillRect(0, 0, 19, h); g.fillRect(w - 19, 0, 19, h); }, [21, 21]);
  const ground = mesh(new THREE.PlaneGeometry(210, 210), M(0xffffff, { map: roadT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const outer = mesh(new THREE.PlaneGeometry(3000, 3000), M(0x6f7a68, { roughness: 1 }), false); outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; scene.add(outer);
  // ビル（8方向の行列が通る筋は空ける）
  const facade = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5d6673'; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) g.fillRect(6 + x * 14, 6 + y * 15, 9, 9); }, [1, 2]);
  const winMask = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#000000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) g.fillRect(6 + x * 14, 6 + y * 15, 9, 9); }, [1, 2]);
  const r = rng(17), bs = [];
  for (let ix = -10; ix <= 10; ix++) for (let iz = -10; iz <= 10; iz++) {
    if (ix === 0 || iz === 0 || Math.abs(ix) === Math.abs(iz)) continue;
    bs.push({ x: ix * 10, z: iz * 10, h: 4 + r() * 16, d: Math.hypot(ix, iz) * 10 });
  }
  const geo = new THREE.BoxGeometry(6, 1, 6); geo.translate(0, 0.5, 0);
  const lit = new THREE.InstancedMesh(geo, M(0x8d99a8, { map: facade, emissive: 0xffd98a, emissiveMap: winMask, emissiveIntensity: 1.2, roughness: 0.8 }), bs.length);
  const dark = new THREE.InstancedMesh(geo, M(0x3a4250, { roughness: 0.9 }), bs.length);
  for (const m of [lit, dark]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const D = new THREE.Object3D();
  // 中心の駅：ホームと発光する橙の車両
  const plat = mesh(new THREE.BoxGeometry(8, 0.6, 2.4), M(0x8a8f98)); plat.position.set(0, 0.3, 1.6); scene.add(plat);
  const carM = new THREE.MeshStandardMaterial({ color: ORANGE, emissive: ORANGE, emissiveIntensity: 2.0 });
  const car = mesh(new THREE.BoxGeometry(6, 1.5, 1.5), carM); car.position.set(0, 0.75, -0.9); scene.add(car);
  // 街の行列 3000人（2.5倍）
  const NP = 3000, crowd = makeCrowd(NP, 99); scene.add(crowd.g);
  const pr = rng(123), pa = Array.from({ length: NP }, (_, i) => ({ dir: i % 8, lat: (pr() - 0.5) * 3, ph: pr() }));
  const dirs = Array.from({ length: 8 }, (_, k) => { const a = k * Math.PI / 4; return { x: Math.cos(a), z: Math.sin(a), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0)) }; });
  const base = V3(0, 120, 90);
  function update(t) {
    const n = nAt(t), R = n >= 15 ? 12 * (n - 14) : 0;
    bs.forEach((b, i) => {
      D.position.set(b.x, 0, b.z); D.scale.set(1, b.h, 1); D.updateMatrix();
      const off = b.d < R;
      lit.setMatrixAt(i, off ? D.matrix.clone().scale(V3(0, 0, 0)) : D.matrix);
      D.scale.set(off ? 1 : 0, off ? b.h : 0, off ? 1 : 0); D.updateMatrix(); dark.setMatrixAt(i, D.matrix);
    });
    lit.instanceMatrix.needsUpdate = dark.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NP; i++) {
      const a = pa[i], d = dirs[a.dir], f = frac(t * 0.5 + a.ph), rr = lerp(110, 6, f);
      P.set(d.x * rr - d.z * a.lat, 2.5 * HALF + 0.15 * Math.abs(Math.sin(TAU * (t * 1.6 + i * 0.37))), d.z * rr + d.x * a.lat);
      crowd.set(i, P, d.q, 2.5);
    }
    crowd.flush();
    cam.position.copy(base).multiplyScalar(1 + 0.1 * sstep(CUT.C, CUT.D, t)); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.8 };
}

// ============ 場面D：地球 ============
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.5, 6000);
  const ll = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return V3(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b)); };
  const jp = ll(36, 138);
  const side = V3().crossVectors(V3(0, 1, 0), jp).normalize();
  const sunDir = jp.clone().multiplyScalar(0.55).addScaledVector(side, -0.8).add(V3(0, 0.25, 0)).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(ORANGE).multiplyScalar(1.6) })); dot.position.copy(jp).multiplyScalar(10.05); scene.add(dot);
  const r = rng(61), srcs = [];
  while (srcs.length < 16) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), v = V3(s * Math.cos(a), u, s * Math.sin(a)); if (v.dot(jp) < 0.85) srcs.push(v); }
  const NP = 800, parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe9a8).multiplyScalar(2.5) }), NP);
  parts.frustumCulled = false; scene.add(parts);
  const pp = Array.from({ length: NP }, (_, i) => ({ arc: i % 16, ph: Math.floor(i / 16) / 50 + r() * 0.01 }));
  const M4 = new THREE.Matrix4(), S = V3();
  function update(t) {
    earth.u.ct.value = t * 0.02;
    const fade = 1 - sstep(CUT.Dquiet, CUT.flowOff, t);
    pp.forEach((p, i) => {
      const a = srcs[p.arc], w = Math.acos(clamp(a.dot(jp), -1, 1)), f = frac(t * 0.35 + p.ph);
      P.copy(a).multiplyScalar(Math.sin((1 - f) * w)).addScaledVector(jp, Math.sin(f * w)).divideScalar(Math.sin(w)).multiplyScalar(10.15);
      M4.compose(P, Q.identity(), S.setScalar(fade)); parts.setMatrixAt(i, M4);
    });
    parts.instanceMatrix.needsUpdate = true;
    const dist = 36 * (1 - 0.04 * sstep(CUT.Dquiet, CUT.E, t));
    cam.position.copy(jp).multiplyScalar(dist); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5 };
}

export default function ({ ui }) {
  const stage = createStage();
  const station = buildStation(stage), city = buildCity(stage), globe = buildEarth(stage);
  const pick = t => (t < CUT.C || t >= CUT.E ? station : t < CUT.D ? city : globe);
  const numEl = ui.el.counter.querySelector('.num');
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも満員電車が<br><b>本当にもう一歩奥へ</b><br>詰め続けたら', TL.TITLE);
    ui.header(t, TL.HEADER.text, TL.HEADER);
    if (t >= TL.COUNTER.from && t < TL.COUNTER.to) {
      const n = nAt(t), all = n >= TL.N_MAX;
      const num = all ? '81億' : fmtJP(TL.people(n));
      ui.counter(t, { pill: n + '歩目', label: '乗客', num, unit: all ? '人（全員）' : '人', color: n >= 9 ? '#ff5a3c' : '#ffe033', popAt: N_T[n - 1] });
      if (num.length >= 7) numEl.style.fontSize = (num.length >= 8 ? 104 : 112) + 'px';
    }
    if (sc === station) {
      ui.bubble(t, TL.BUB_STAFF, station.anchors.staff(), station.cam, 0);
      ui.bubble(t, TL.BUB_TRAIN, station.anchors.roof(), station.cam, 1);
      ui.bubble(t, TL.BUB_FIXED, station.anchors.fixed(), station.cam, 1);
    }
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.big(t, TL.BIG);
    ui.flash(t, CUT.B); ui.flash(t, CUT.C); ui.flash(t, CUT.D);
    ui.fade(t, CUT.E); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
