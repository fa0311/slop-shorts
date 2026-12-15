// 032 ポケットに入れるたび絡まるイヤホン
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ポケットに入れるたび絡まるイヤホン', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, IN, D, OUT } = TL;
const Y = V3(0, 1, 0);

// ============ 曲線（u は 0〜1） ============
class FnCurve extends THREE.Curve {
  constructor(f) { super(); this.f = f; }
  getPoint(u, target = new THREE.Vector3()) { return target.copy(this.f(u)); }
}
// トーラス結び目 (p,q)。g は両端の切れ目（0 なら閉じた輪）
const torusKnot = (p, q, R = 1.4, a = 0.62, g = 0.012) => u => {
  const f = TAU * lerp(g, 1 - g, u), r = R + a * Math.cos(q * f);
  return V3(r * Math.cos(p * f), r * Math.sin(p * f), a * Math.sin(q * f));
};
// 8の字結び目
const fig8 = (g = 0.012) => u => {
  const f = TAU * lerp(g, 1 - g, u), r = 2 + Math.cos(2 * f), s = 0.66;
  return V3(r * Math.cos(3 * f) * s, r * Math.sin(3 * f) * s, Math.sin(4 * f) * s);
};
// 0回目：U字
const uCurve = (() => {
  const c = new THREE.CatmullRomCurve3([V3(-1.3, 1.6, 0), V3(-1.35, 0.2, 0.1), V3(-1.0, -1.1, 0), V3(0, -1.6, 0), V3(1.0, -1.1, 0), V3(1.35, 0.2, -0.1), V3(1.2, 1.1, 0)]);
  return u => c.getPoint(u);
})();
// 1回目：ひと結び（途中に輪が1つ）
const oneLoop = u => {
  const th = lerp(-1.2 * Math.PI, 1.2 * Math.PI, u);
  return V3((0.42 * th - 1.0 * Math.sin(th)) * 0.9, (0.95 * Math.cos(th) - 0.1) * 0.9, 0.35 * Math.sin(th));
};
// 毛糸玉：トーラス結び目を球面に押し付けて、向きを変えて何本も重ねる
function ballCurves() {
  const r = rng(32), list = [];
  for (let k = 0; k < 9; k++) {
    const [p, q] = k % 2 ? [7, 9] : [5, 8], base = torusKnot(p, q, 2, 0.85, 0);
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * TAU, r() * TAU, r() * TAU));
    const rad = 1.62 + 0.05 * k;
    list.push(u => { const v = base(u); const s = rad * (1 + 0.04 * Math.sin(q * TAU * u)); return v.normalize().multiplyScalar(s).applyQuaternion(quat); });
  }
  return list;
}
// 引き出しの中：輪に巻いたイヤホン（xz 平面に6周）
const coil = u => { const f = TAU * 6 * u, R = 0.85 + 0.04 * Math.sin(f * 0.5); return V3(R * Math.cos(f), 0.035 * 6 * u, R * Math.sin(f)); };

// ============ イヤホン ============
const whiteM = M(0xf6f6f3, { roughness: 0.42 });
const silverM = M(0xd8dce2, { metalness: 0.95, roughness: 0.22 });
const darkM = M(0x2a2d33, { roughness: 0.5 });
const tipM = M(0xc9ccd2, { roughness: 0.7 });
const orient = (o, dir) => o.quaternion.setFromUnitVectors(Y, dir.clone().normalize());

// 端子（銀のピンと白い持ち手）。+dir の向きに伸びる
function makeJack(r) {
  const g = new THREE.Group(), k = r / 0.055;
  const relief = mesh(new THREE.CylinderGeometry(0.1 * k, 0.07 * k, 0.32 * k, 16), whiteM); relief.position.y = 0.16 * k; g.add(relief);
  const body = mesh(new RoundedBoxGeometry(0.24 * k, 0.4 * k, 0.24 * k, 3, 0.06 * k), whiteM); body.position.y = 0.5 * k; g.add(body);
  const pin = mesh(new THREE.CylinderGeometry(0.05 * k, 0.05 * k, 0.5 * k, 16), silverM); pin.position.y = 0.95 * k; g.add(pin);
  const tip = mesh(new THREE.SphereGeometry(0.05 * k, 12, 8), silverM); tip.position.y = 1.2 * k; g.add(tip);
  for (const y of [0.9, 1.05]) { const ring = mesh(new THREE.CylinderGeometry(0.053 * k, 0.053 * k, 0.025 * k, 16), darkM, false); ring.position.y = y * k; g.add(ring); }
  return g;
}
// 耳に入れる部分（白い丸と灰色の耳栓）。+dir の向きに付く
function makeBud(r) {
  const g = new THREE.Group(), k = r / 0.055;
  const stem = mesh(new THREE.CapsuleGeometry(0.075 * k, 0.28 * k, 6, 12), whiteM); stem.position.y = 0.16 * k; g.add(stem);
  const ball = mesh(new THREE.SphereGeometry(0.2 * k, 24, 16), whiteM); ball.position.y = 0.42 * k; g.add(ball);
  const ear = mesh(new THREE.SphereGeometry(0.12 * k, 16, 12), tipM); ear.scale.set(1, 0.8, 1); ear.position.set(0.17 * k, 0.48 * k, 0); g.add(ear);
  return g;
}
// 曲線 f に沿った線＋端子＋二股＋耳の部分2つ
function makeEarphone(f, { r = 0.055, segs = 500 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TubeGeometry(new FnCurve(f), segs, r, 10, false), whiteM));
  const p0 = f(0), t0 = f(0.004).sub(p0).normalize(), p1 = f(1), t1 = p1.clone().sub(f(0.996)).normalize();
  const jack = makeJack(r); jack.position.copy(p0); orient(jack, t0.clone().negate()); g.add(jack);
  const sp = mesh(new THREE.CylinderGeometry(0.1 * r / 0.055, 0.1 * r / 0.055, 0.28 * r / 0.055, 16), whiteM); sp.position.copy(p1).addScaledVector(t1, 0.1); orient(sp, t1); g.add(sp);
  let side = V3().crossVectors(t1, V3(0, 0, 1)); if (side.length() < 0.2) side = V3().crossVectors(t1, V3(1, 0, 0)); side.normalize();
  const s0 = p1.clone().addScaledVector(t1, 0.22);
  for (const sg of [-1, 1]) {
    const dir = t1.clone().addScaledVector(side, sg * 0.55).normalize();
    const end = s0.clone().addScaledVector(dir, 0.85), mid = s0.clone().addScaledVector(dir, 0.45).addScaledVector(side, sg * 0.08);
    const br = new THREE.QuadraticBezierCurve3(s0, mid, end);
    g.add(mesh(new THREE.TubeGeometry(br, 24, r * 0.8, 8, false), whiteM));
    const bud = makeBud(r); bud.position.copy(end); orient(bud, end.clone().sub(mid)); g.add(bud);
  }
  return g;
}
// 毛糸玉：閉じた輪を何本も＋イヤホン本体
function makeBall(r) {
  const g = new THREE.Group(), cs = ballCurves();
  for (const f of cs) g.add(mesh(new THREE.TubeGeometry(new FnCurve(f), 900, r, 7, true), whiteM));
  const strandBase = torusKnot(5, 8, 2, 0.85, 0.03), quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 1.1, 0.2));
  g.add(makeEarphone(u => strandBase(u).normalize().multiplyScalar(1.98).applyQuaternion(quat), { r, segs: 900 }));
  return { g, curves: cs };
}

// ============ 手（人物の腕） ============
function makeArm(scene, shoulder, scale = 1) {
  const sleeve = mesh(new THREE.CylinderGeometry(0.34 * scale, 0.3 * scale, 1, 20), M(0x2f7df6)); scene.add(sleeve);
  const cuff = mesh(new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.14 * scale, 20), M(0xffffff)); scene.add(cuff);
  const hand = new THREE.Group(); scene.add(hand);
  const skin = M(0xffd9b3, { roughness: 0.7 });
  const palm = mesh(new THREE.SphereGeometry(0.36 * scale, 24, 16), skin); palm.scale.set(1, 0.8, 0.75); hand.add(palm);
  for (let i = 0; i < 4; i++) { const fg = mesh(new THREE.CapsuleGeometry(0.075 * scale, 0.16 * scale, 4, 10), skin); fg.position.set((-0.2 + i * 0.13) * scale, -0.24 * scale, 0.14 * scale); fg.rotation.x = 0.9; hand.add(fg); }
  const thumb = mesh(new THREE.CapsuleGeometry(0.09 * scale, 0.22 * scale, 4, 10), skin); thumb.position.set(-0.3 * scale, -0.12 * scale, 0.12 * scale); thumb.rotation.z = -0.7; hand.add(thumb);
  // 手の位置 h に置き、肩から手首まで袖を伸ばす
  return h => {
    const dir = h.clone().sub(shoulder), len = dir.length(); dir.normalize();
    const wrist = h.clone().addScaledVector(dir, -0.3 * scale);
    hand.position.copy(h); hand.quaternion.setFromUnitVectors(V3(0, -1, 0), dir);
    const L = wrist.distanceTo(shoulder);
    sleeve.position.copy(shoulder).lerp(wrist, 0.5); sleeve.scale.set(1, L, 1); orient(sleeve, dir);
    cuff.position.copy(wrist); orient(cuff, dir);
    return len;
  };
}

// ============ 場面1：ポケットとイヤホン ============
const DISPLAY = V3(0, 0.55, 0), ABOVE = V3(0.6, -1.6, 0.25), INSIDE = V3(0.6, -4.4, 0.25);
function buildPocket(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe5ee);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.3, pos: [4, 9, 10], range: 7 });
  const back = mesh(new THREE.PlaneGeometry(40, 40), M(0xe6ebf2, { roughness: 1 }), false); back.position.z = -4; scene.add(back);

  // ズボンのポケット：デニムの紺の布。斜めの口とステッチを絵柄で描く
  const denim = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#1f2f5a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 2;
    for (let x = -h; x < w; x += 7) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); }
    g.fillStyle = '#18264a'; g.fillRect(0, 0, w, 44);
    g.strokeStyle = '#d99a3c'; g.lineWidth = 4; g.setLineDash([12, 8]);
    g.beginPath(); g.moveTo(0, 40); g.lineTo(w, 40); g.stroke();
    // 斜めの口：濃い影と縁のステッチ
    g.setLineDash([]); g.fillStyle = '#0b1328'; g.beginPath(); g.moveTo(150, 44); g.quadraticCurveTo(210, 150, 340, 205); g.lineTo(340, 190); g.quadraticCurveTo(225, 140, 175, 44); g.closePath(); g.fill();
    g.setLineDash([12, 8]); g.strokeStyle = '#d99a3c'; g.beginPath(); g.moveTo(138, 44); g.quadraticCurveTo(200, 162, 340, 220); g.stroke();
    g.beginPath(); g.moveTo(340, 44); g.lineTo(340, h); g.stroke();
  });
  const pantsM = M(0x1f2f5a, { roughness: 0.9 }), frontM = M(0xffffff, { map: denim, roughness: 0.9 });
  const pocket = mesh(new THREE.BoxGeometry(5.6, 2.6, 1.8), [pantsM, pantsM, pantsM, pantsM, frontM, pantsM]); pocket.position.set(0, -4.3, 0.3); scene.add(pocket);
  // ポケットの口（上面の濃い切れ目）
  const slit = mesh(new THREE.BoxGeometry(1.9, 0.02, 0.5), M(0x070c1a, { roughness: 1 }), false); slit.position.set(0.6, -2.995, 0.35); slit.rotation.y = -0.25; scene.add(slit);
  // ベルト通し
  const loop = mesh(new THREE.BoxGeometry(0.3, 0.6, 0.08), M(0x18264a)); loop.position.set(-1.8, -3.15, 1.24); scene.add(loop);

  // イヤホン：回ごとの形
  const shapes = [];
  const holder = new THREE.Group(); scene.add(holder);
  const add = g => { holder.add(g); shapes.push([g]); };
  add(makeEarphone(uCurve));
  add(makeEarphone(oneLoop));
  add(makeEarphone(torusKnot(2, 3, 1.25, 0.6)));
  add(makeEarphone(fig8()));
  add(makeEarphone(torusKnot(2, 5, 1.35, 0.6)));
  add(makeEarphone(torusKnot(3, 4, 1.35, 0.62)));
  add(makeEarphone(torusKnot(3, 7, 1.4, 0.58), { segs: 700 }));
  // 7回目：同じ曲線を3本、太さ違いで
  const three = [[0.04, 1.0, 0], [0.07, 0.86, 0.4], [0.1, 0.74, -0.35]].map(([r, s, rz]) => {
    const e = makeEarphone(torusKnot(3, 7, 1.4, 0.58), { r, segs: 700 }); e.scale.setScalar(s); e.rotation.z = rz; holder.add(e); return e;
  });
  shapes.push(three);
  const ball = makeBall(0.05); holder.add(ball.g); shapes.push([ball.g]);

  const arm = makeArm(scene, V3(6.5, 6.5, 5));
  const OFF = V3(4.8, 5.2, 4);

  // 回 i の運び：0（表示位置）→1（ポケットの中）→0
  function carry(t) {
    for (let i = 0; i < IN.length; i++) {
      if (t >= IN[i] && t < OUT[i]) return (t - IN[i]) / D[i];
      if (t >= OUT[i] && t < OUT[i] + D[i]) return 1 - (t - OUT[i]) / D[i];
    }
    return 0;
  }
  function engage(t) {
    let e = 0;
    for (let i = 0; i < IN.length; i++) e = Math.max(e, sstep(IN[i] - 0.25, IN[i], t) * (1 - sstep(OUT[i] + D[i], OUT[i] + D[i] + 0.25, t)));
    return e;
  }
  function update(t) {
    const n = TL.countAt(t);
    shapes.forEach((gs, i) => gs.forEach(g => { g.visible = i === n; }));
    const k = carry(t);
    const pos = k < 0.5 ? DISPLAY.clone().lerp(ABOVE, sstep(0, 0.5, k)) : ABOVE.clone().lerp(INSIDE, sstep(0.5, 1, k));
    const sc = lerp(1, 0.42, sstep(0, 0.5, k));
    holder.position.copy(pos); holder.scale.setScalar(sc);
    holder.rotation.set(0.28 + 0.1 * Math.sin(t * 0.7), 0.9 * t, 0);
    // 出てきた瞬間に少し跳ねる
    const lastOut = n > 0 ? OUT[n - 1] + D[n - 1] : -9, pop = 1 + 0.12 * Math.exp(-(t - lastOut) * 7) * (t > lastOut ? 1 : 0);
    holder.scale.multiplyScalar(pop);
    const grip = pos.clone().add(V3(0.15, 2.05 * sc, 0.5));
    arm(OFF.clone().lerp(grip, engage(t)));
    const z = 14 - 0.9 * sstep(0, T.junction, t);
    cam.position.set(0, 0, z); cam.lookAt(0, -0.05, 0);
  }
  const samples = t => (carry(t) > 0 ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.15 };
}

// ============ 場面2：ジャンクション ============
const JC = V3(0, 12, 0), JS = 5.5;
function buildJunction(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xbcd8f0); scene.fog = new THREE.Fog(0xbcd8f0, 70, 190);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [30, 60, 40], range: 45 });
  const ground = mesh(new THREE.PlaneGeometry(600, 600), M(0x9aa39b, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 道路になった毛糸玉（灰色のコンクリート）
  const roadM = M(0xd9dde3, { roughness: 0.6 });
  const ball = new THREE.Group(); ball.position.copy(JC); ball.scale.setScalar(JS); scene.add(ball);
  const curves = ballCurves(), RR = 0.075;
  for (const f of curves) ball.add(mesh(new THREE.TubeGeometry(new FnCurve(f), 1400, RR, 8, true), roadM));
  const strandBase = torusKnot(5, 8, 2, 0.85, 0.03), quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 1.1, 0.2));
  ball.add(makeEarphone(u => strandBase(u).normalize().multiplyScalar(1.98).applyQuaternion(quat), { r: 0.05, segs: 900 }));
  // 柱
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, x = 5 * Math.cos(a), z = 5 * Math.sin(a), top = JC.y - Math.sqrt((1.65 * JS) ** 2 - 25);
    const c = mesh(new THREE.CylinderGeometry(0.7, 0.9, top + 0.5, 16), M(0xbfc4cb)); c.position.set(x, (top + 0.5) / 2, z); scene.add(c);
  }
  // ビル
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 20); });
  const r = rng(77), bs = [], SP = 6;
  for (let ix = -14; ix <= 14; ix++) for (let iz = -14; iz <= 6; iz++) {
    const x = ix * SP + (r() - 0.5) * 1.5, z = iz * SP + (r() - 0.5) * 1.5, d = Math.hypot(x, z);
    if (d < 16 || r() < 0.12) continue;
    bs.push({ x, z, w: 3 + r() * 1.6, h: 3 + r() ** 2 * 18 + (r() < 0.05 ? 12 : 0), col: [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0][Math.floor(r() * 6)] });
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { map: winT, roughness: 0.8 }), bs.length);
  bm.castShadow = bm.receiveShadow = true; bm.frustumCulled = false; scene.add(bm);
  const O = new THREE.Object3D(), col = new THREE.Color();
  bs.forEach((b, i) => { O.position.set(b.x, b.h / 2, b.z); O.scale.set(b.w, b.h, b.w); O.updateMatrix(); bm.setMatrixAt(i, O.matrix); bm.setColorAt(i, col.setHex(b.col)); });
  // 車：線の上を走る色つきの箱
  const NC = 110, cars = [], cr = rng(5);
  const carM = new THREE.InstancedMesh(new RoundedBoxGeometry(0.6, 0.4, 1.2, 2, 0.08), M(0xffffff, { roughness: 0.35 }), NC);
  const roofM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.22, 0.6), M(0x24303f, { roughness: 0.3 }), NC);
  for (const m of [carM, roofM]) { m.castShadow = true; m.frustumCulled = false; scene.add(m); }
  const pal = [0xe5484d, 0xffd23f, 0x2f7df6, 0x22b573, 0xff8a00, 0xffffff, 0x9b59b6, 0x222222];
  for (let i = 0; i < NC; i++) { cars.push({ k: i % curves.length, u0: cr(), v: (0.004 + cr() * 0.004) * (cr() < 0.5 ? -1 : 1) }); carM.setColorAt(i, col.setHex(pal[Math.floor(cr() * pal.length)])); }
  const Mx = new THREE.Matrix4(), Mr = new THREE.Matrix4().makeTranslation(0, 0.28, -0.08), Mo = new THREE.Matrix4();
  function placeCars(t) {
    cars.forEach((c, i) => {
      const f = curves[c.k], u = ((c.u0 + c.v * t) % 1 + 1) % 1;
      const p = f(u).multiplyScalar(JS).add(JC), q = f((u + 0.0005) % 1).multiplyScalar(JS).add(JC);
      const n = p.clone().sub(JC).normalize(), fw = q.sub(p).normalize().multiplyScalar(Math.sign(c.v));
      const sd = V3().crossVectors(n, fw).normalize(); fw.crossVectors(sd, n);
      p.addScaledVector(n, RR * JS + 0.18);
      Mx.makeBasis(sd, n, fw).setPosition(p); carM.setMatrixAt(i, Mx); roofM.setMatrixAt(i, Mo.multiplyMatrices(Mx, Mr));
    });
    carM.instanceMatrix.needsUpdate = roofM.instanceMatrix.needsUpdate = true;
  }
  // カメラ：玉の表面の車に寄ったところから引く
  const nn = V3(0.3, 0.75, 0.6).normalize(), near = nn.clone().multiplyScalar(10).add(JC);
  const startPos = nn.clone().multiplyScalar(20).add(JC), farPos = V3(0, 30, 64), farLook = V3(0, 9, 0);
  function update(t) {
    const tau = t - T.junction;
    placeCars(t);
    const k = sstep(0, 3.0, tau) ** 0.7;
    const a = 0.03 * Math.max(0, tau - 3.0);
    const fp = V3(farPos.x * Math.cos(a) + farPos.z * Math.sin(a), farPos.y, -farPos.x * Math.sin(a) + farPos.z * Math.cos(a));
    cam.position.copy(startPos).lerp(fp, k); cam.lookAt(near.clone().lerp(farLook, sstep(0, 2.2, tau)));
  }
  return { scene, cam, update, samples: t => (t - T.junction < 3 ? 12 : 6), bloom: () => 0.15 };
}

// ============ 場面3：机の引き出し ============
function buildDrawer(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9e1d4);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [5, 12, 9], range: 8 });
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b7864f'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,55,25,0.25)'; g.lineWidth = 2; for (let y = 4; y < h; y += 11) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + 3 * Math.sin(x * 0.05 + y)); g.stroke(); } });
  const woodM = M(0xffffff, { map: wood, roughness: 0.7 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x8f8a84, { roughness: 1 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(40, 20), M(0xece6dc, { roughness: 1 }), false); wall.position.set(0, 10, -3); scene.add(wall);
  const body = mesh(new THREE.BoxGeometry(7, 2.8, 4.3), woodM); body.position.set(0, 1.45, 0); scene.add(body);
  const top = mesh(new THREE.BoxGeometry(7.6, 0.3, 4.8), woodM); top.position.set(0, 3.0, 0.1); scene.add(top);
  // 引き出し（手前の板＋箱）。position.z が引き出した量
  const drawer = new THREE.Group(); scene.add(drawer);
  const lightW = M(0xd9b98a, { roughness: 0.75 });
  const front = mesh(new THREE.BoxGeometry(4.2, 1.35, 0.16), woodM); front.position.set(0, 2.05, 2.23); drawer.add(front);
  const knob = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 16), silverM); knob.rotation.x = Math.PI / 2; knob.position.set(0, 2.1, 2.38); drawer.add(knob);
  const fl = mesh(new THREE.BoxGeometry(3.9, 0.08, 3.0), lightW); fl.position.set(0, 1.45, 0.65); drawer.add(fl);
  for (const x of [-1.95, 1.95]) { const s = mesh(new THREE.BoxGeometry(0.08, 0.95, 3.0), lightW); s.position.set(x, 1.9, 0.65); drawer.add(s); }
  const bk = mesh(new THREE.BoxGeometry(3.9, 0.95, 0.08), lightW); bk.position.set(0, 1.9, -0.85); drawer.add(bk);
  const OPEN = 2.9;
  // 絡まったイヤホンと、ほどけた輪
  const tangled = makeBall(0.05); tangled.g.scale.setScalar(0.3); scene.add(tangled.g);
  const ring = makeEarphone(coil, { r: 0.05, segs: 800 }); ring.position.set(0, 1.52, 0.75); ring.rotation.y = 0.4; drawer.add(ring);
  const arm = makeArm(scene, V3(7, 9, 8));
  const LAND = V3(0.2, 1.95, 0.6);   // 引き出しの中（引き出しの座標）
  const HOLD = V3(1.6, 5.4, 5.2), OFF = V3(5.5, 8, 7);

  function slide(t) {
    if (t < T.closeA) return OPEN;
    if (t < T.openA) return OPEN * (1 - sstep(T.closeA, T.closeB, t));
    return OPEN * sstep(T.openA, T.openB, t);
  }
  function update(t) {
    const s = slide(t); drawer.position.z = s;
    const landW = LAND.clone().add(V3(0, 0, s));
    // 投げる：振りかぶって放す
    const wind = HOLD.clone().add(V3(0.5, 0.4, 0.6).multiplyScalar(Math.sin(Math.PI * sstep(T.drawer, T.release, t))));
    if (t < T.release) tangled.g.position.copy(wind).add(V3(0, -0.75, 0));
    else if (t < T.land) {
      const k = (t - T.release) / (T.land - T.release), st = HOLD.clone().add(V3(0, -0.75, 0));
      tangled.g.position.copy(st.lerp(landW, k)).add(V3(0, 1.6 * 4 * k * (1 - k), 0));
    } else tangled.g.position.copy(landW);
    tangled.g.rotation.set(t * 2.5, t * 1.7, 0);
    if (t >= T.land) tangled.g.rotation.set(T.land * 2.5, T.land * 1.7, 0);
    tangled.g.visible = t < T.closeB;
    ring.visible = t >= T.closeB;
    // 手：投げたあと右上へ戻る
    const handP = t < T.release ? wind.clone() : wind.clone().lerp(V3(-0.5, 3.8, 3.8), sstep(T.release, T.release + 0.2, t)).lerp(OFF, sstep(T.release + 0.25, T.release + 0.7, t));
    arm(handP);
    const k = sstep(T.openB, TL.DUR, t);
    cam.position.set(0, lerp(10, 11.5, k), lerp(16, 9.6, k)); cam.lookAt(0, lerp(2.2, 1.5, k), lerp(2.6, 3.7, k));
  }
  return { scene, cam, update, samples: t => (t > T.drawer && t < T.land + 0.1 ? 16 : 8), bloom: () => 0.15 };
}

export default function ({ ui }) {
  const stage = createStage(), pocket = buildPocket(stage), junction = buildJunction(stage), drawer = buildDrawer(stage);
  ui.el.note.style.whiteSpace = 'pre'; ui.el.note.style.fontSize = '54px';
  function frame(t) {
    const sc = t < T.junction ? pocket : t < T.drawer ? junction : drawer;
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>ポケットに入れるたび</b><br>絡まるイヤホン');
    ui.header(t, 'ポケットに入れるたび絡まるイヤホン');
    const n = TL.countAt(t);
    if (n > 0 && t < T.drawer) ui.counter(t, { pill: `${n}回目`, popAt: OUT[n - 1] });
    ui.el.stamp.style.fontSize = t > T.openA ? '80px' : '';
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.flash(t, T.junction, { pre: 0.08, post: 0.35 });
    ui.fade(t, T.drawer, 0.18);
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
