// 116 もしも腕立て1回ごとに筋肉が2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも腕立て1回ごとに筋肉が2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, REP_T, CUT, END, START, clamp, lerp, sstep, repsAt, pushPhase, growIndex, table } = TL;

const SKIN = 0xffd9b3, RED = new THREE.Color(0xff4a3a), YAX = V3(0, 1, 0);
const BALL = new THREE.SphereGeometry(1, 32, 20), CYL = new THREE.CylinderGeometry(1, 1, 1, 20);

// ============ 腕立てする人（関節を自前で組んだ人形） ============
// 足もとが原点、頭は +z 向き。theta は体が地面となす角（π/2 で直立）。
function makeLifter() {
  const g = new THREE.Group();
  const skinM = M(SKIN, { roughness: 0.6 }), faceM = M(SKIN, { roughness: 0.6 }), shirtM = M(0x2f7df6, { roughness: 0.7 }), pantsM = M(0x2b3140), shoeM = M(0xf4f4f4);
  const trunk = new THREE.Group(); g.add(trunk);
  const torso = mesh(BALL, shirtM); torso.position.z = 1.72; trunk.add(torso);
  const hip = mesh(BALL, pantsM); hip.position.set(0, 0, 1.12); hip.scale.set(0.36, 0.27, 0.3); trunk.add(hip);
  const legs = new THREE.Group(); legs.position.z = 1.12; trunk.add(legs);
  for (const s of [-1, 1]) {
    const l = mesh(new THREE.CapsuleGeometry(0.15, 0.8, 6, 12), pantsM); l.rotation.x = Math.PI / 2; l.position.set(s * 0.17, 0, -0.55); legs.add(l);
    const f = mesh(new THREE.BoxGeometry(0.25, 0.34, 0.24), shoeM); f.position.set(s * 0.17, 0.08, -1.05); legs.add(f);
  }
  const head = new THREE.Group(); g.add(head);
  const skull = mesh(BALL, faceM); skull.scale.setScalar(0.42); head.add(skull);
  const hair = mesh(new THREE.SphereGeometry(0.44, 24, 12, 0, TAU, 0, 1.3), M(0x2a1e18, { roughness: 0.8 })); hair.rotation.x = -0.55; head.add(hair);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyes = [-0.15, 0.15].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), eyeM); e.position.set(x, 0.05, 0.39); head.add(e); return e; });
  const brows = [-1, 1].map(s => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.04, 0.03), eyeM); b.position.set(s * 0.15, 0.17, 0.385); head.add(b); return b; });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7a2b2b })); mouth.position.set(0, -0.17, 0.39); head.add(mouth);
  for (const x of [-0.27, 0.27]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ color: 0xff8a90, transparent: true, opacity: 0.7 })); c.position.set(x, -0.07, 0.36); c.lookAt(x * 3, -0.2, 3); head.add(c); }
  const arms = [-1, 1].map(s => {
    const o = { s, up: mesh(CYL, skinM), fo: mesh(CYL, skinM), bi: mesh(BALL, skinM), de: mesh(BALL, shirtM), el: mesh(BALL, skinM), ha: mesh(BALL, skinM), sl: mesh(CYL, shirtM) };
    for (const k of ['up', 'fo', 'bi', 'de', 'el', 'ha', 'sl']) g.add(o[k]);
    return o;
  });
  const D = V3();
  const seg = (m, a, b, r, half = false) => { D.subVectors(b, a); const len = D.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(YAX, D.divideScalar(len)); m.scale.set(r, half ? len / 2 : len, r); };
  function pose(p) {
    const w = p.w, m = p.m, sw = 0.4 * w;
    trunk.position.set(0, p.base ?? 0.14, 0); trunk.rotation.set(-p.theta, 0, 0); legs.rotation.x = p.legs ?? 0;
    torso.scale.set(0.42 * w, 0.32 * Math.sqrt(w), 0.66);
    trunk.updateMatrix();
    const L = v => v.applyMatrix4(trunk.matrix);
    head.position.copy(L(V3(0, 0.14, 2.7)));
    head.rotation.set(p.pitch ?? 0, p.yaw ?? 0, p.roll ?? 0, 'YXZ');
    faceM.color.setHex(SKIN).lerp(RED, p.red ?? 0);
    eyes.forEach(e => e.scale.set(1, p.eyeY ?? 1, 1));
    mouth.scale.set(p.mouthW ?? 1.1, p.mouthH ?? 0.45, 0.4);
    brows.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * (p.brow ?? 0); });
    const info = { sh: [], el: [], hand: [], back: L(V3(0, 0.32 * Math.sqrt(w), 1.72)) };
    arms.forEach((A, i) => {
      const S = L(V3(A.s * sw, 0.06, 2.2)), Hd = p.hands[i].clone(), bend = p.bend[i].clone(), a = 0.62;
      D.subVectors(Hd, S); let d = D.length(); const u = D.clone().divideScalar(d);
      if (d > 2 * a * 0.995) { d = 2 * a * 0.995; Hd.copy(S).addScaledVector(u, d); }
      bend.addScaledVector(u, -bend.dot(u)).normalize();
      const E = S.clone().addScaledVector(u, d / 2).addScaledVector(bend, Math.sqrt(a * a - d * d / 4));
      const ru = 0.115 * m, rf = 0.1 * m;
      seg(A.up, S, E, ru); seg(A.fo, E, Hd, rf);
      const flex = 1 + 0.22 * (p.flex ?? 0);
      seg(A.bi, S.clone().lerp(E, 0.18).addScaledVector(bend, -ru * 0.3), S.clone().lerp(E, 0.78).addScaledVector(bend, -ru * 0.3), ru * 1.4 * flex, true);
      A.de.position.copy(S); A.de.scale.setScalar(0.16 * m); A.de.material = p.sleeve ? shirtM : skinM;
      A.el.position.copy(E); A.el.scale.setScalar(rf);
      A.ha.position.copy(Hd); A.ha.scale.set(0.15 * m ** 0.7, 0.11 * m ** 0.7, 0.17 * m ** 0.7); A.ha.quaternion.identity();
      if (p.sleeve) seg(A.sl, S, S.clone().lerp(E, 0.5), ru * 1.3 + 0.03); else A.sl.scale.setScalar(0);
      info.sh.push(S); info.el.push(E); info.hand.push(Hd);
    });
    return info;
  }
  return { g, pose, shirtM };
}

// ============ 姿勢の計算 ============
const TH_UP = 0.455, TH_DN = 0.183;
const MUS = [0.7, 1.0, 1.3, 1.6, 1.85, 2.1, 2.25, 2.4], WID = [1, 1.05, 1.15, 1.3, 1.45, 1.6, 1.7, 1.75];
// 部屋・家・道路で共通の大きさ（回数ごと）
const SCALE = [1, 1.08, 1.2, 1.45, 2.2, 3.1, 3.4, 5.6, 8, 8.6, 9.3, 10, 10.8];
const ZH = 2.2 * Math.cos(TH_UP) - 0.06 * Math.sin(TH_UP) + 0.03;
function pushParams(t, yaw = 0.35) {
  const gi = growIndex(t), ph = pushPhase(t), m = table(MUS, gi), w = table(WID, gi), sw = 0.4 * w, hy = 0.1 * m ** 0.7;
  return { theta: lerp(TH_UP, TH_DN, ph), w, m, hands: [V3(-(sw + 0.14), hy, ZH), V3(sw + 0.14, hy, ZH)], bend: [V3(-1, 0.25, -0.5), V3(1, 0.25, -0.5)],
    pitch: 0.12, yaw, red: 0.1 + 0.25 * ph, flex: ph, sleeve: t < REP_T[2], brow: 0.25 * ph, mouthW: 1.3, mouthH: 0.35, eyeY: 1 - 0.5 * ph };
}
// 冒頭：立ってふたをひねる → 床に置いて腕立ての姿勢へ
const HOLD_BOTTLE = V3(0, 1.4, 0.52), FLOOR_SPOT = V3(2.3, 0, 2.2);
function introParams(t) {
  const k = sstep(END.putDown, START, t), pp = pushParams(START);
  const tw = t < END.putDown ? 1 : 0;
  const hold = [V3(-0.04, 1.6, 0.56), V3(0.03 + 0.035 * Math.sin(t * 22) * tw, 1.9, 0.52 + 0.03 * Math.cos(t * 22) * tw)];
  const strain = sstep(0.2, 1.2, t) * (1 - sstep(END.putDown, START + 0.3, t));
  return {
    theta: lerp(Math.PI / 2, TH_UP, k), w: 1, m: MUS[0], sleeve: true,
    hands: hold.map((h, i) => h.clone().lerp(pp.hands[i], k).setY(lerp(h.y, pp.hands[i].y, k) + 0.6 * Math.sin(Math.PI * k) * 0)),
    bend: [V3(-1, -0.6, -0.3).lerp(pp.bend[0], k), V3(1, -0.6, -0.3).lerp(pp.bend[1], k)],
    pitch: lerp(0.35, 0.12, k), yaw: lerp(0.2, 0.35, k), roll: 0.04 * Math.sin(t * 37) * strain,
    red: 0.1 + 0.8 * strain, brow: 0.45 * strain, eyeY: 1 - 0.7 * strain, mouthW: 1.1 + 0.6 * strain, mouthH: 0.45 - 0.2 * strain,
  };
}
function heroParams(t) {
  if (t < START) return introParams(t);
  const p = pushParams(t);
  // 1回目のあと、うなずく
  p.pitch += 0.35 * Math.max(0, Math.sin((t - 4.0) * 12)) * (t > 4.0 && t < 4.52 ? 1 : 0);
  if (t > REP_T[0] && t < 4.6) { p.red = 0.1; p.brow = -0.15; p.mouthW = 1.5; p.mouthH = 0.8; }
  return p;
}

// ============ ペットボトル ============
function makeBottle(scale = 1) {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 24), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 })); body.position.y = 0.15; g.add(body);
  const shoulder = mesh(new THREE.CylinderGeometry(0.035, 0.09, 0.08, 24), body.material); shoulder.position.y = 0.34; g.add(shoulder);
  const label = mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.11, 24), M(0x22b573)); label.position.y = 0.16; g.add(label);
  const cap = new THREE.Group(); cap.position.y = 0.38; g.add(cap);
  const capM = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16), M(0x2f7df6)); capM.position.y = 0.025; cap.add(capM);
  g.scale.setScalar(scale);
  return { g, cap };
}

// ============ 家の模型 ============
function makeHouse({ wall = 0xf3e6c8, roofC = 0xc4473a, front = true } = {}) {
  const g = new THREE.Group(), wM = M(wall, { roughness: 0.85 });
  const X0 = -6, X1 = 6, Z0 = -8.5, Z1 = 6, HH = 3.9, th = 0.3;
  const box = (w, h, d, x, y, z, m = wM) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  box(X1 - X0, HH, th, 0, HH / 2, Z0); box(X1 - X0, HH, th, 0, HH / 2, Z1); box(th, HH, Z1 - Z0, X0, HH / 2, (Z0 + Z1) / 2); box(th, HH, Z1 - Z0, X1, HH / 2, (Z0 + Z1) / 2);
  const winM = M(0x3d6a9c, { roughness: 0.2, metalness: 0.3 });
  if (front) { box(1.4, 2.5, 0.1, -2.6, 1.25, Z1 + 0.18, M(0x7a4a2a)); for (const x of [1.0, 3.6]) box(1.6, 1.3, 0.1, x, 2.2, Z1 + 0.18, winM); }
  for (const z of [-5, -1, 3]) box(0.1, 1.3, 1.8, X1 + 0.18, 2.2, z, winM);
  const roof = new THREE.Group(); g.add(roof);
  const rM = M(roofC, { roughness: 0.7 }), a = 0.55, half = 6.7, Ls = half / Math.cos(a), rise = Ls * Math.sin(a);
  for (const s of [-1, 1]) { const sl = mesh(new THREE.BoxGeometry(Ls + 0.3, 0.3, Z1 - Z0 + 1.2), rM); sl.position.set(s * half / 2, HH + rise / 2, (Z0 + Z1) / 2); sl.rotation.z = -s * a; roof.add(sl); }
  const tri = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(0, rise * 6 / half)]);
  for (const z of [Z0, Z1]) { const t = mesh(new THREE.ShapeGeometry(tri), M(wall, { roughness: 0.85, side: THREE.DoubleSide })); t.position.set(0, HH, z); roof.add(t); }
  return { g, roof, HH };
}
function makeTree(r) {
  const g = new THREE.Group();
  const tr = mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 8), M(0x7a5230)); tr.position.y = 0.8; g.add(tr);
  const top = mesh(new THREE.SphereGeometry(1.4, 16, 12), M(0x3f9b4a, { roughness: 0.9 })); top.position.y = 2.4; top.scale.y = 1.1; g.add(top);
  g.scale.setScalar(0.8 + r * 0.5); return g;
}
function makeCar(color) {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(1.9, 0.8, 4.2), M(color, { roughness: 0.35, metalness: 0.3 })); body.position.y = 0.75; g.add(body);
  const cab = mesh(new THREE.BoxGeometry(1.7, 0.7, 2.1), M(0xdfe9f2, { roughness: 0.2, metalness: 0.4 })); cab.position.set(0, 1.5, -0.2); g.add(cab);
  for (const x of [-0.95, 0.95]) for (const z of [-1.3, 1.3]) { const w = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14), M(0x1d1d1d)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.4, z); g.add(w); }
  return g;
}
const woodTex = (rep) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b07b45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#a06c3a' : '#bb8550'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, rep);

// ============ 場面1: 部屋（0〜5回） ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d2230);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [6, 14, 10], range: 13, env: 0.35 });
  const lamp = new THREE.PointLight(0xffe2b0, 10, 30); lamp.position.set(0, 3.5, 0); scene.add(lamp);
  const floor = mesh(new THREE.PlaneGeometry(12, 14.5), M(0xffffff, { map: woodTex([3, 3]), roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = -1.25; floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xe9e2d0, { roughness: 0.9 });
  const back = mesh(new THREE.BoxGeometry(12, 3.9, 0.3), wallM, false); back.position.set(0, 1.95, -8.5); back.receiveShadow = true; scene.add(back);
  const left = mesh(new THREE.BoxGeometry(0.3, 3.9, 14.5), wallM, false); left.position.set(-6, 1.95, -1.25); left.receiveShadow = true; scene.add(left);
  const ceil = mesh(new THREE.BoxGeometry(12.3, 0.25, 14.5), M(0xf6f2ea, { roughness: 0.9 }), false); ceil.position.set(0, 3.9 + 0.125, -1.25); scene.add(ceil);
  const ceilLamp = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 24), new THREE.MeshBasicMaterial({ color: 0xfff3d0 })); ceilLamp.position.set(0, 3.84, -1); scene.add(ceilLamp);
  // ドア（奥の壁）
  const door = mesh(new THREE.BoxGeometry(1.3, 2.6, 0.12), M(0x8a5a33, { roughness: 0.7 }), false); door.position.set(-2.4, 1.3, -8.32); scene.add(door);
  const frame = mesh(new THREE.BoxGeometry(1.55, 2.75, 0.08), M(0xffffff), false); frame.position.set(-2.4, 1.375, -8.36); scene.add(frame);
  const knob = mesh(new THREE.SphereGeometry(0.07, 12, 8), M(0xe8c45a, { metalness: 0.8, roughness: 0.3 }), false); knob.position.set(-1.9, 1.25, -8.22); scene.add(knob);
  // 窓（左の壁）とラグ
  const win = mesh(new THREE.BoxGeometry(0.08, 1.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x9fd4ff }), false); win.position.set(-5.82, 2.2, -3); scene.add(win);
  const rug = mesh(new THREE.CircleGeometry(2.4, 40), M(0xd45d5d, { roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(0.5, 0.01, -2); rug.receiveShadow = true; scene.add(rug);
  const shelf = mesh(new THREE.BoxGeometry(2.2, 1.6, 0.6), M(0x6b4a2b), false); shelf.position.set(3.4, 0.8, -8.0); scene.add(shelf);

  const hero = makeLifter(); hero.g.position.set(0, 0, -5); scene.add(hero.g);
  const bottle = makeBottle(1); scene.add(bottle.g);
  // 破れたそで
  const rips = Array.from({ length: 4 }, (_, i) => { const r = mesh(new THREE.BoxGeometry(0.35, 0.05, 0.25), hero.shirtM); scene.add(r); return r; });
  let ripFrom = null;
  const camP = V3(), tgt = V3(), tmp = V3();
  const poseAt = t => { const S = table(SCALE, growIndex(t)); hero.g.scale.setScalar(S); const info = hero.pose(heroParams(t)); hero.g.updateMatrixWorld(true); return { S, info }; };
  let lastInfo = null;
  function update(t) {
    if (!ripFrom) { const { info } = poseAt(REP_T[2]); ripFrom = info.sh.flatMap((s, i) => [hero.g.localToWorld(s.clone().lerp(info.el[i], 0.25)), hero.g.localToWorld(s.clone().lerp(info.el[i], 0.4))]); }
    const { S, info } = poseAt(t); lastInfo = info;
    // ボトル
    if (t < END.putDown + 0.45) {
      const k = sstep(END.putDown, END.putDown + 0.45, t);
      tmp.copy(HOLD_BOTTLE).lerp(FLOOR_SPOT, k); tmp.y = lerp(HOLD_BOTTLE.y, 0, k) + 0.5 * Math.sin(Math.PI * k);
      bottle.g.position.copy(hero.g.position).add(tmp); bottle.g.rotation.set(0, t < END.putDown ? Math.sin(t * 22) * 0.15 : 0, 0.08 * Math.sin(t * 37) * (t < END.putDown ? 1 : 0));
    } else { bottle.g.position.copy(hero.g.position).add(FLOOR_SPOT); bottle.g.rotation.set(0, 0, 0); }
    // そで
    rips.forEach((r, i) => {
      const tau = t - REP_T[2];
      if (tau < 0) { r.scale.setScalar(0); return; }
      const side = i < 2 ? -1 : 1, rr = rng(40 + i);
      r.scale.setScalar(1.6);
      r.position.copy(ripFrom[i]).add(tmp.set(side * (2.2 + rr()) * tau, (2.5 + rr() * 1.5) * tau - 4.9 * tau * tau, (rr() - 0.3) * 1.5 * tau));
      r.position.y = Math.max(0.03, r.position.y);
      r.rotation.set(tau * (6 + i), tau * 4, tau * 5 * side);
    });
    // 背中が天井を押す
    const backY = hero.g.position.y + S * info.back.y + S * 0.03;
    ceil.position.y = Math.max(3.9, backY) + 0.125; ceilLamp.position.y = ceil.position.y - 0.185;
    // カメラ
    const intro = 1 - sstep(END.putDown, 3.3, t);
    const pull = sstep(START, 9, t);
    tgt.set(0, 0.95 * S, -5 + 1.25 * S).lerp(V3(0, 2.15, -5), intro);
    const dist = lerp(3.2 + 2.9 * S, 5.4, intro);
    tmp.set(lerp(0.62, 0.36, intro), lerp(0.16, 0.0, intro), 1).normalize();
    camP.copy(tgt).addScaledVector(tmp, dist); camP.y = Math.min(camP.y, 3.3);
    const shake = 0.06 * bump(t, REP_T[4], 0.12) * S;
    cam.position.set(camP.x + shake * Math.sin(t * 71), camP.y + shake * Math.sin(t * 53), camP.z);
    cam.lookAt(tgt); void pull;
  }
  const anchors = { hero: () => { hero.g.updateMatrixWorld(true); return hero.g.localToWorld(V3(0, 3.4, 0.2)); } };
  return { scene, cam, update, samples: t => (t < START ? 6 : 10), bloom: () => 0.15, anchors, get info() { return lastInfo; } };
}

// ============ 場面2: 家の外（6〜7回） ============
function buildHouse(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 600);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [30, 50, 25], range: 40, env: 0.3 });
  const grass = mesh(new THREE.PlaneGeometry(400, 400), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const road = mesh(new THREE.PlaneGeometry(400, 7), M(0x5b606b, { roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 13); road.receiveShadow = true; scene.add(road);
  const house = makeHouse(); scene.add(house.g);
  const nb = [[-20, 0xf7d9c4, 0x3a6ea5], [20, 0xd9ecf2, 0x4a8a4a], [-40, 0xf0e2a8, 0x8b4a8b], [40, 0xf4f1ea, 0xc4473a]].map(([x, w, r]) => { const h = makeHouse({ wall: w, roofC: r }); h.g.position.x = x; h.g.scale.setScalar(0.85); scene.add(h.g); return h; });
  void nb;
  const tr = rng(5); for (let i = 0; i < 10; i++) { const t = makeTree(tr()); t.position.set((i - 4.5) * 11 + tr() * 3, 0, -16 - tr() * 6); scene.add(t); }
  const hero = makeLifter(); hero.g.position.set(0, 0, -8.0); scene.add(hero.g);
  function update(t) {
    const S = table(SCALE, growIndex(t)); hero.g.scale.setScalar(S);
    const info = hero.pose(heroParams(t));
    const backY = S * info.back.y + 0.1;
    const lift = Math.max(0, backY - house.HH - 0.1);
    house.roof.position.set(0, lift, 0); house.roof.rotation.set(0.04 * sstep(0, 2, lift), 0, 0.03 * Math.sin(t * 9) * sstep(0, 1, lift));
    const pull = sstep(REP_T[6] - 0.3, REP_T[6] + 0.4, t);
    cam.position.set(lerp(15, 21, pull), lerp(8.5, 12.5, pull), lerp(20, 27, pull)); cam.lookAt(0, lerp(4.2, 6.2, pull), -1.5);
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.15 };
}

// ============ 場面3: 町の道路（8〜12回） ============
function buildRoad(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0x9fd4ff, 160, 420);
  const cam = new THREE.PerspectiveCamera(50, W / H, 1, 1000);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [60, 110, 50], range: 75, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(1200, 1200), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const roadT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4d525c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2f2'; g.fillRect(w / 2 - 3, 0, 6, h * 0.55); g.fillStyle = '#e8c33a'; g.fillRect(2, 0, 5, h); g.fillRect(w - 7, 0, 5, h); }, [1, 30]);
  const road = mesh(new THREE.PlaneGeometry(38, 600), M(0xffffff, { map: roadT, roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  for (const s of [-1, 1]) { const sw = mesh(new THREE.BoxGeometry(4, 0.3, 600), M(0xc9c4bb)); sw.position.set(s * 21, 0.15, 0); sw.receiveShadow = true; scene.add(sw); }
  const pal = [[0xf3e6c8, 0xc4473a], [0xf7d9c4, 0x3a6ea5], [0xd9ecf2, 0x4a8a4a], [0xf0e2a8, 0x8b4a8b], [0xf4f1ea, 0x5a6270]];
  const hr = rng(9);
  for (const s of [-1, 1]) for (let i = -10; i <= 6; i++) { const [w, r] = pal[Math.floor(hr() * pal.length)]; const h = makeHouse({ wall: w, roofC: r, front: false }); h.g.rotation.y = s * Math.PI / 2; h.g.scale.setScalar(0.75); h.g.position.set(s * 32, 0, i * 15); scene.add(h.g); }
  const trr = rng(12); for (let i = 0; i < 30; i++) { const t = makeTree(trr()); const s = i % 2 ? 1 : -1; t.position.set(s * (24.5 + trr()), 0, -150 + i * 8); t.scale.multiplyScalar(1.3); scene.add(t); }
  const hero = makeLifter(); hero.g.position.set(0, 0, -22); scene.add(hero.g);
  // へこみ
  const dentT = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(20,18,16,.95)'); gr.addColorStop(0.55, 'rgba(45,42,40,.85)'); gr.addColorStop(0.8, 'rgba(70,66,62,.5)'); gr.addColorStop(1, 'rgba(70,66,62,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(15,15,15,.9)'; g.lineWidth = 4; const r = rng(3);
    for (let i = 0; i < 14; i++) { let a = r() * TAU, x = w / 2, y = h / 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { a += (r() - 0.5) * 0.8; x += Math.cos(a) * 20; y += Math.sin(a) * 20; g.lineTo(x, y); } g.stroke(); }
  });
  const dents = [0, 1].map(() => { const d = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ map: dentT, transparent: true, depthWrite: false, roughness: 1 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.05; scene.add(d); return d; });
  // 車
  const cr = rng(17), cols = [0xe5484d, 0xffd23f, 0x2f7df6, 0xffffff, 0x22b573, 0xff8a3d, 0x8b5cf6, 0x333a44];
  const cars = Array.from({ length: 14 }, (_, i) => {
    const dir = i % 2 ? 1 : -1, lane = dir * (i % 4 < 2 ? 12.5 : 16.0);
    const c = makeCar(cols[i % cols.length]); c.scale.setScalar(1.5); scene.add(c);
    return { c, dir, lane, z0: -dir * 70 + (Math.floor(i / 2) * 22 + cr() * 8) * dir * -1 + dir * 60 * 0 , v: 16 + cr() * 5 };
  });
  cars.forEach((o, i) => { o.z0 = (o.dir > 0 ? -80 : 60) + o.dir * (Math.floor(i / 2) * 20 + cr() * 6); });
  const tmp = V3();
  function update(t) {
    const S = table(SCALE, growIndex(t)); hero.g.scale.setScalar(S);
    const p = heroParams(t);
    const dk = sstep(TL.BOTTOM_T[9], REP_T[9], t), deep = dk * (1 + 0.35 * Math.max(0, repsAt(t) - 10));
    p.hands.forEach(h => { h.y -= 0.12 * deep; });
    const info = hero.pose(p); hero.g.updateMatrixWorld(true);
    const hw = info.hand.map(h => hero.g.localToWorld(h.clone()));
    dents.forEach((d, i) => { d.position.set(hw[i].x, 0.05, hw[i].z); d.scale.setScalar(Math.max(0.001, S * 0.45 * deep)); });
    const handZ = hw[0].z, handX = Math.abs(hw[0].x);
    cars.forEach(o => {
      const z = o.z0 + o.dir * o.v * (t - CUT.road);
      const near = Math.exp(-(((z - handZ) / 9) ** 2));
      const need = Math.max(0, handX + S * 0.45 + 2.5 - Math.abs(o.lane));
      const x = o.lane + Math.sign(o.lane) * need * Math.min(1, near * 1.6);
      const z2 = z + o.dir * 0.5, near2 = Math.exp(-(((z2 - handZ) / 9) ** 2)), x2 = o.lane + Math.sign(o.lane) * need * Math.min(1, near2 * 1.6);
      o.c.position.set(x, 0, z); o.c.rotation.set(0, Math.atan2(x2 - x, o.dir * 0.5) + (o.dir < 0 ? Math.PI : 0) * 0, 0);
      o.c.rotation.y = Math.atan2(x2 - x, z2 - z);
    });
    const pull = sstep(CUT.road, CUT.sky, t);
    const sh = 0.35 * (bump(t, REP_T[9], 0.1) + bump(t, REP_T[10], 0.1) + bump(t, REP_T[11], 0.1));
    tmp.set(lerp(46, 60, pull), lerp(30, 40, pull), lerp(46, 58, pull));
    cam.position.set(tmp.x + sh * Math.sin(t * 67), tmp.y + sh * Math.sin(t * 59), tmp.z); cam.lookAt(0, lerp(7, 9, pull), lerp(-6, -5, pull));
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.15 };
}

// ============ 場面4: 上空（13〜15回） ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7fb8ea);
  scene.fog = new THREE.Fog(0x9cc8ee, 30, 70);
  const cam = new THREE.PerspectiveCamera(48, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.7, sun: 1.5, pos: [6, 12, 5], range: 10, env: 0.3, size: 4096 });
  const cityT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6f9e5c'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f949c'; for (let i = 0; i < 16; i++) { g.fillRect(i * 32, 0, 5, h); g.fillRect(0, i * 32, w, 5); } }, [10, 10]);
  const ground = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: cityT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const NB = 900, br = rng(21), bpal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xdcd3f0];
  const blds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.8 }), NB); blds.castShadow = blds.receiveShadow = true; scene.add(blds);
  const bd = Array.from({ length: NB }, () => ({ x: (br() - 0.5) * 20, z: (br() - 0.5) * 20 + 1, s: 0.05 + br() * 0.07, h: 0.03 + br() ** 2 * 0.22 }));
  const c = new THREE.Color(); bd.forEach((b, i) => blds.setColorAt(i, c.setHex(bpal[i % bpal.length])));
  const Dm = new THREE.Object3D();
  const hero = makeLifter(); hero.g.position.set(0, 0, -1.8); scene.add(hero.g);
  // 雲
  const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 });
  const cr = rng(31), puffs = [];
  const addPuff = (x, y, z, r) => { const p = mesh(BALL, cloudM, false); p.position.set(x, y, z); p.scale.set(r * 1.3, r * 0.6, r); scene.add(p); puffs.push(p); };
  for (let i = 0; i < 16; i++) addPuff((cr() - 0.5) * 1.6, 2.0 + (cr() - 0.5) * 0.18, 1.7 + (cr() - 0.5) * 1.6, 0.32 + cr() * 0.25);
  for (let k = 0; k < 9; k++) { const cx = (cr() - 0.5) * 16, cz = (cr() - 0.5) * 16 - 2; if (Math.abs(cx) < 2.5 && Math.abs(cz - 1.5) < 4) continue; if (cx > 2 && cz > 2) continue; for (let i = 0; i < 6; i++) addPuff(cx + (cr() - 0.5) * 1.4, 2.0 + (cr() - 0.5) * 0.2, cz + (cr() - 0.5) * 1.2, 0.3 + cr() * 0.3); }
  // 土けむりの輪
  const ringM = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: 0xc9b38a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  const rings = ringM.map(m => { const r = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 48), m); r.rotation.x = -Math.PI / 2; r.position.y = 0.02; scene.add(r); return r; });
  const SKY_S = gi => 0.85 * 1.25 ** Math.max(0, gi - 12);
  const shakeAt = t => { let s = 0; for (let i = 12; i < 16; i++) s += bump(t, TL.BOTTOM_T[i], 0.09); return s; };
  function update(t) {
    const gi = growIndex(t), S = SKY_S(gi); hero.g.scale.setScalar(S);
    const info = hero.pose(heroParams(t)); hero.g.updateMatrixWorld(true);
    const hw = info.hand.map(h => hero.g.localToWorld(h.clone()));
    const sh = shakeAt(t);
    bd.forEach((b, i) => {
      const d2 = Math.min((b.x - hw[0].x) ** 2 + (b.z - hw[0].z) ** 2, (b.x - hw[1].x) ** 2 + (b.z - hw[1].z) ** 2);
      const hop = 0.12 * sh * Math.exp(-d2 / 6) * (0.5 + 0.5 * Math.sin(i * 7.1 + t * 40));
      Dm.position.set(b.x, b.h / 2 + Math.max(0, hop), b.z); Dm.rotation.set(0.3 * hop, 0, 0.3 * hop); Dm.scale.set(b.s, b.h, b.s); Dm.updateMatrix(); blds.setMatrixAt(i, Dm.matrix);
    });
    blds.instanceMatrix.needsUpdate = true;
    // 直前の「下」からの経過で輪を広げる
    let last = -9; for (let i = 12; i < 16; i++) if (t >= TL.BOTTOM_T[i]) last = TL.BOTTOM_T[i];
    const tau = t - last;
    rings.forEach((r, i) => { r.position.set(hw[i].x, 0.02, hw[i].z); r.scale.setScalar(0.3 + 4 * tau); ringM[i].opacity = 0.8 * (1 - sstep(0, 0.45, tau)); });
    const pull = sstep(CUT.sky, CUT.space, t);
    const a = 0.006 * sh * 10;
    cam.position.set(lerp(6.2, 7.0, pull) + a * Math.sin(t * 71), lerp(3.2, 3.6, pull) + a * Math.sin(t * 57), lerp(6.2, 7.0, pull)); cam.lookAt(0, 1.2, 0.4);
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.2 };
}

// ============ 場面5: 宇宙（16〜18回、そして座る） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 6000);
  const sunDir = V3(0.6, 0.5, 0.6).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0xffffff, 0.45)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const moon = mesh(new THREE.SphereGeometry(2.4, 32, 16), M(0xb9b9b9, { roughness: 1 }), false); moon.position.set(-30, 26, -70); scene.add(moon);
  const hero = makeLifter(); scene.add(hero.g);
  const SP_S = gi => lerp(3.0, 3.6, clamp((gi - 15) / 3));
  const dips = [15, 16, 17].map(i => REP_T[i]);
  const earthY = t => -0.9 * dips.reduce((s, r) => s + sstep(r - 0.05, r + 0.25, t), 0);
  function update(t) {
    const ey = earthY(t); earth.g.position.y = ey; earth.g.rotation.y = 0.4 + t * 0.03; earth.u.ct.value = t * 0.02;
    if (t < CUT.sit) {
      const S = SP_S(growIndex(t)); hero.g.scale.setScalar(S);
      const half = ZH * S / 2, drop = 10 - Math.sqrt(100 - half * half);
      hero.g.position.set(0, ey + 10 - drop, -half); hero.g.rotation.set(0, 0, 0);
      const p = heroParams(t); p.yaw = 0.6;
      if (t > CUT.quiet) { p.red = 0.1; p.brow = 0; p.mouthW = 1.1; p.mouthH = 0.5; p.eyeY = 1; }
      hero.pose(p);
      cam.position.set(30, ey + 17, 26); cam.lookAt(0, ey + 9.8, 0);
    } else {
      // 地球に座って満足、それから足もとへ手を伸ばす
      const S = 3.6; hero.g.scale.setScalar(S);
      hero.g.position.set(0, ey + 10 - 0.05, -0.8); hero.g.rotation.set(0, 0, 0);
      const r = sstep(END.reach, END.reach + 0.7, t);
      const sm = 1 - r;
      hero.pose({
        theta: Math.PI / 2 - 0.55 * r, base: -0.85, legs: -Math.PI / 2 + 0.3, w: WID[7], m: MUS[7], sleeve: false,
        hands: [V3(-0.6, 0.75, 0.9).lerp(V3(-0.5, 0.55, 0.9), r), V3(0.75, 0.75, 0.9).lerp(V3(0.35, -0.05, 2.0), r)],
        bend: [V3(-1, -0.2, -0.4), V3(1, 0.2, -0.4)],
        pitch: lerp(-0.1, 0.65, r), yaw: 0, red: 0.05, eyeY: lerp(0.18, 1, r), mouthW: lerp(2.0, 1.0, r), mouthH: lerp(1.0, 0.45, r), brow: -0.15 * sm,
      });
      const z = sstep(CUT.sit, END.reach + 0.8, t);
      cam.position.set(lerp(18, 14, z), ey + lerp(15, 14, z), lerp(30, 25, z)); cam.lookAt(0, ey + lerp(14, 13, z), 0);
    }
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35 };
}

// ============ 場面6: 地面（落ち） ============
function buildGround(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8ec9f5);
  scene.fog = new THREE.Fog(0x8ec9f5, 20, 70);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 300);
  lights(scene, stage, { amb: 0.7, sun: 1.5, pos: [5, 12, 9], range: 8, env: 0.35 });
  const asT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#9a8f80'; g.fillRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 2500; i++) { const v = 110 + r() * 70; g.fillStyle = `rgb(${v},${v - 8},${v - 20})`; g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); } }, [16, 16]);
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0xffffff, { map: asT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const bottle = makeBottle(1); scene.add(bottle.g);
  // 巨大な指（人さし指と親指）
  const R = 0.8, LEN = 60, fM = M(0xf2c29a, { roughness: 0.65 }), nailM = M(0xf9d2c6, { roughness: 0.3 }), lineM = M(0xd49a74, { roughness: 0.8 });
  const mkFinger = () => {
    const g = new THREE.Group(); scene.add(g);
    const c = mesh(new THREE.CapsuleGeometry(R, LEN, 12, 32), fM); c.position.y = LEN / 2; g.add(c); // 先端の球の中心が g の原点
    for (const y of [2.6, 2.85, 5.8, 6.05]) { const l = mesh(new THREE.TorusGeometry(R * 1.0, 0.03, 8, 40), lineM); l.rotation.x = Math.PI / 2; l.position.y = y; l.scale.set(1, 1, 1); g.add(l); }
    const nail = mesh(BALL, nailM); nail.scale.set(0.42, 0.62, 0.12); nail.position.set(0, 0.55, R * 0.9); g.add(nail);
    return g;
  };
  const index = mkFinger(), thumb = mkFinger();
  const kid = makeFigure({ shirt: 0xffc83d, cap: 0xe5484d, standing: true }); kid.g.scale.setScalar(0.7); scene.add(kid.g);
  const handR = new THREE.Object3D(); handR.position.set(0, -0.92, 0.05); kid.armR.add(handR);
  const handL = new THREE.Object3D(); handL.position.set(0, -0.92, 0.05); kid.armL.add(handL);
  // 吹き出す泡
  const sprayM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const spr = rng(61), spray = Array.from({ length: 14 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), sprayM); scene.add(s); return { s, v: V3((spr() - 0.5) * 1.2, 1.2 + spr() * 1.5, (spr() - 0.5) * 1.2) }; });
  const Q = new THREE.Quaternion(), dI = V3(), dT = V3(), P = V3(), tmp = V3();
  // 指先の位置：開き具合 sep と高さ h
  function pinchState(t) {
    const E = END; let sep = 1.15, h = 1.6;
    if (t < E.pinch1) { const k = sstep(CUT.ground, E.pinch1 - 0.3, t); h = lerp(1.6, 0, k); sep = lerp(1.15, 0.8, sstep(E.pinch1 - 0.3, E.pinch1, t)); }
    else if (t < E.lift1) { sep = 0.8; h = 0; }
    else {
      // 開く→閉じるを2回
      const cyc = (a, b) => { const k = clamp((t - a) / (b - a)); return Math.sin(Math.PI * k); };
      const o = t < E.pinch2 ? cyc(E.lift1, E.pinch2) : t < E.pinch3 ? cyc(E.pinch2, E.pinch3) : 0;
      sep = 0.8 + 0.7 * o; h = 0.35 * o;
    }
    return { sep, h };
  }
  function update(t) {
    const E = END, st = pinchState(t);
    // 人さし指（右から）、親指（左から）
    const rest = sstep(E.pinch3 + 0.05, E.rest, t), away = sstep(E.pinch3 + 0.05, E.rest + 0.2, t);
    dI.set(0.55, 1, -0.45).normalize().lerp(V3(1, 0.1, -0.2).normalize(), rest).normalize();
    P.set(st.sep, R + st.h, 0).lerp(V3(1.05, R, -0.75), rest);
    index.position.copy(P); index.quaternion.setFromUnitVectors(YAX, dI);
    // 爪を外側（右・手前）へ向ける
    index.rotateY(-0.9 + 0.9 * rest);
    dT.set(-0.55, 1, -0.45).normalize();
    thumb.position.set(-st.sep, R + st.h + 9 * away * away, 0); thumb.quaternion.setFromUnitVectors(YAX, dT); thumb.rotateY(0.9);
    // 子ども
    const walk = sstep(E.kidIn, E.pick - 0.15, t), step2 = sstep(E.place - 0.05, E.place + 0.3, t);
    const kx = lerp(-2.4, -0.42, walk) + 0.37 * step2;
    const moving = (t > E.kidIn && t < E.pick - 0.15) || (t > E.place && t < E.place + 0.3);
    kid.g.position.set(kx, moving ? 0.05 * Math.abs(Math.sin((t - E.kidIn) * 12)) : 0, 0.15 - 0.2 * step2);
    const faceCam = sstep(E.pick + 0.05, E.twist, t) * (1 - sstep(E.place - 0.1, E.place + 0.15, t));
    kid.g.rotation.set(0, Math.PI / 2 - 1.1 * faceCam, 0);
    const crouch = bump(t, E.pick, 0.12);
    kid.inner.rotation.x = 0.55 * crouch + 0.12 * step2 * (1 - sstep(E.placed + 0.1, E.placed + 0.4, t));
    const up = sstep(E.place, E.placed, t) * (1 - sstep(E.placed + 0.15, E.placed + 0.45, t));
    const hold = sstep(E.pick, E.pick + 0.2, t);
    kid.armR.rotation.set(lerp(-0.2 - 0.9 * crouch, -1.25, hold) - 1.2 * up, 0, 0.1);
    kid.armL.rotation.set(-0.3 - 1.0 * sstep(E.pick + 0.1, E.twist, t) * (1 - sstep(E.place - 0.1, E.place + 0.1, t)) - 0.6 * sstep(E.open, E.open + 0.12, t) * (1 - sstep(E.place - 0.1, E.place + 0.1, t)), 0, -0.1);
    kid.armL.rotation.z = -0.1 - 0.5 * sstep(E.open, E.open + 0.12, t) * (1 - sstep(E.place - 0.1, E.place + 0.1, t));
    const happy = sstep(E.open, E.open + 0.15, t);
    kid.mouth.scale.set(1 + 0.6 * happy, 0.5 + 1.2 * happy, 0.4); kid.eyes.forEach(e => e.scale.set(1, 1 - 0.75 * happy, 1));
    kid.head.rotation.x = -0.25 * (1 - faceCam) * hold;
    kid.g.updateMatrixWorld(true);
    // ボトル
    const opened = t >= E.open;
    if (t < E.pick) { bottle.g.position.set(0, 0, 0); bottle.g.rotation.set(0, 0, 0); }
    else if (t < E.placed) {
      handR.getWorldPosition(P); bottle.g.position.copy(P).add(tmp.set(0, -0.17, 0));
      const pk = sstep(E.place, E.placed, t);
      bottle.g.position.lerp(V3(0.75, 1.52, -0.6), pk * pk); bottle.g.rotation.set(0, 0, 0);
    } else { bottle.g.position.set(0.75, 1.52, -0.6); bottle.g.rotation.set(0, 0, -0.1); }
    if (opened) { handL.getWorldPosition(P); bottle.cap.position.copy(bottle.g.worldToLocal(P.clone())).add(tmp.set(0, 0.04, 0)); bottle.cap.rotation.set(0, 0, 0); }
    else { bottle.cap.position.set(0, 0.38, 0); bottle.cap.rotation.set(0, t > E.twist ? (t - E.twist) * 14 : 0, 0); }
    // ぷしゅっ
    const st2 = t - E.open;
    spray.forEach(s => {
      if (st2 < 0 || st2 > 0.3) { s.s.visible = false; return; }
      s.s.visible = true; bottle.g.updateMatrixWorld(true); bottle.g.localToWorld(P.set(0, 0.4, 0));
      s.s.position.copy(P).addScaledVector(s.v, st2).add(tmp.set(0, -3 * st2 * st2, 0));
    });
    // カメラ：つまむ所は寄って固定、子どもの所は少し引いて固定
    const k = sstep(E.pinch3 + 0.1, E.rest + 0.15, t);
    cam.position.set(lerp(0, 0.35, k), lerp(0.75, 1.05, k), lerp(4.3, 5.8, k)); cam.lookAt(lerp(0, 0.35, k), lerp(0.95, 1.25, k), 0);
    void Q;
  }
  const still = t => (t >= END.hold1 && t < END.lift1) || (t >= END.open + 0.32 && t < END.place) || t >= END.placed + 0.5;
  return { scene, cam, update, samples: t => (still(t) ? 1 : 8), bloom: () => 0.12 };
}

const HEADER = '腕立て1回ごとに筋肉が2倍になったら';
const STAMPS = TL.STAMPS;

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), house = buildHouse(stage), road = buildRoad(stage), sky = buildSky(stage), space = buildSpace(stage), ground = buildGround(stage);
  const pick = t => (t < CUT.house ? room : t < CUT.road ? house : t < CUT.sky ? road : t < CUT.space ? sky : t < CUT.ground ? space : ground);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも<br><b>腕立て1回ごとに</b><br>筋肉が2倍になったら', { to: 1.5 });
    ui.header(t, HEADER, { from: 1.45, to: TL.DUR });
    if (t >= 1.45) {
      const n = repsAt(t);
      ui.counter(t, { pill: n + '回', label: '筋肉', num: TL.MUSCLE_TEXT(n) ?? fmtJP(2 ** n), unit: '倍', color: n >= 14 ? '#ff5a3c' : '#ffe033', popAt: n ? REP_T[n - 1] : 1.45 });
    }
    ui.stamp(t, STAMPS);
    for (const c of [CUT.house, CUT.road, CUT.sky]) ui.flash(t, c);
    ui.flash(t, CUT.space, { pre: 0.2, post: 0.35 });
    ui.fade(t, CUT.sit, 0.3); ui.fade(t, CUT.ground, 0.25); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
