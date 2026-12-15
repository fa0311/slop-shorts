// 015 バター猫を落としてみた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'バター猫を落としてみた', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, G, FLOAT } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const FUR = 0xe8913a, STRIPE = '#b8611f';
const FEET = 0.68; // 猫の中心から足の裏まで
const HOVER_Y = FLOAT + FEET; // 浮いて回る猫の中心の高さ
const pop = (t, at) => { const k = sstep(at, at + 0.18, t); return k * (1 + 0.25 * Math.sin(Math.PI * k)); };

// ============ 猫（茶トラ） ============
// 中心が原点。頭は +x、足は −y。head は首を軸にうなずける
function stripeTex(vertical) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = STRIPE;
    for (let i = 0; i < 7; i++) { const p = (i + 0.3) / 7; if (vertical) g.fillRect(p * w, 0, w * 0.055, h); else g.fillRect(0, p * h, w, h * 0.055); }
  });
}
function makeCat() {
  const g = new THREE.Group();
  const furM = M(0xffffff, { map: stripeTex(false), roughness: 0.85 });
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), furM); body.rotation.z = Math.PI / 2; body.scale.set(0.95, 1, 1); g.add(body);
  // 頭（首を軸に回る）
  const head = new THREE.Group(); head.position.set(0.5, 0.18, 0); g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 28, 20), plainM); skull.position.set(0.18, 0.08, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), whiteM); muzzle.position.set(0.4, -0.02, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.5, 0.04, 0); head.add(nose);
  const eyeM = M(0x1a1a12, { roughness: 0.2 }), shineM = glowM(0xffffff, 1);
  for (const z of [-0.15, 0.15]) {
    const e = mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM, false); e.position.set(0.42, 0.14, z); e.scale.set(0.6, 1.2, 1); head.add(e);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shineM); s.position.set(0.455, 0.17, z * 1.08); head.add(s);
    // 三角の耳（外は毛の色、内側は桃色）
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), plainM); ear.position.set(0.14, 0.38, z * 1.05); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.2, 0.36, z * 1.05); inn.rotation.set(z * -2, 0, -0.15); head.add(inn);
    // ひげ
    for (const dy of [-0.02, 0.03]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), glowM(0xffffff, 0.9)); w.position.set(0.47, dy, z * 1.6); w.rotation.set(Math.PI / 2, 0, dy * 3); head.add(w); }
  }
  // しっぽ（後ろから上へ曲がる）
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.12, 0), V3(-0.98, 0.35, 0), V3(-0.92, 0.6, 0)]);
  const tail = mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), M(0xffffff, { map: stripeTex(true), roughness: 0.85 })); g.add(tail);
  const tip = mesh(new THREE.SphereGeometry(0.07, 12, 8), plainM); tip.position.copy(curve.getPoint(1)); g.add(tip);
  // 脚4本と白い足先
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), plainM); l.position.set(x, -0.38, z); g.add(l);
    const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), whiteM); p.position.set(x + 0.03, -0.6, z); p.scale.set(1.2, 0.8, 1); g.add(p);
  }
  return { g, head };
}

// ============ トースト ============
// 寝かせた形で中心が原点。バターは +y の面だけ。山形の耳は −z 側
function makeToast() {
  const g = new THREE.Group();
  const crust = M(0x9a5a22, { roughness: 0.8 }), face = M(0xe0a85a, { roughness: 0.9 });
  g.add(mesh(new RoundedBoxGeometry(0.84, 0.11, 0.76, 3, 0.03), crust));
  const f = mesh(new THREE.BoxGeometry(0.74, 0.118, 0.66), face); g.add(f);
  const dome = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 32, 1, false, Math.PI / 2, Math.PI), crust); dome.scale.set(1, 1, 0.32); dome.position.z = -0.38; g.add(dome);
  const domeIn = mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.118, 32, 1, false, Math.PI / 2, Math.PI), face); domeIn.scale.set(1, 1, 0.3); domeIn.position.z = -0.33; g.add(domeIn);
  const butter = mesh(new RoundedBoxGeometry(0.62, 0.045, 0.58, 3, 0.02), M(0xffd84a, { roughness: 0.25, emissive: 0x332200 })); butter.position.y = 0.075; g.add(butter);
  return g;
}

// ============ 発電の装置一式 ============
// 原点は猫の中心（床は y = −HOVER_Y）。rot は猫と一緒に回る部分
function makeRig() {
  const root = new THREE.Group(), rot = new THREE.Group(); root.add(rot);
  const cat = makeCat(); rot.add(cat.g);
  const toast = makeToast(); toast.position.y = 0.38; rot.add(toast);
  const metal = M(0x8a9099, { metalness: 0.7, roughness: 0.35 });
  const gen = []; // 11秒に出る部品
  const add = (parent, m, list = gen) => { parent.add(m); list.push(m); return m; };
  const axle = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.85, 12), metal); axle.rotation.z = Math.PI / 2; axle.position.x = -1.1; add(rot, axle);
  const gear = new THREE.Group(); gear.position.x = -1.25; add(rot, gear);
  const disc = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 36), metal); disc.rotation.z = Math.PI / 2; gear.add(disc);
  for (let i = 0; i < 12; i++) { const a = TAU * i / 12, tooth = mesh(new THREE.BoxGeometry(0.08, 0.12, 0.1), metal); tooth.position.set(0, 0.44 * Math.cos(a), 0.44 * Math.sin(a)); tooth.rotation.x = -a; gear.add(tooth); }
  for (let i = 0; i < 4; i++) { const hole = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 12), M(0x4a4f57)); hole.rotation.z = Math.PI / 2; const a = TAU * i / 4; hole.position.set(0, 0.22 * Math.cos(a), 0.22 * Math.sin(a)); gear.add(hole); }
  // 銅のコイル・発電機の箱・台
  const stat = new THREE.Group(); root.add(stat);
  const copper = M(0xc87533, { metalness: 0.8, roughness: 0.3 });
  const coil = new THREE.Group(); coil.position.x = -1.52; add(stat, coil);
  const core = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.32, 20), copper); core.rotation.z = Math.PI / 2; coil.add(core);
  for (let i = 0; i < 5; i++) { const r = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), copper); r.rotation.y = Math.PI / 2; r.position.x = -0.13 + i * 0.065; coil.add(r); }
  const box = mesh(new RoundedBoxGeometry(0.55, 0.55, 0.55, 3, 0.05), M(0x2f4a7a, { roughness: 0.5 })); box.position.x = -1.96; add(stat, box);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.12), glowM(0xffd23f, 1)); label.position.set(-1.96, 0.1, 0.28); add(stat, label);
  const standH = HOVER_Y - 0.275, stand = mesh(new THREE.BoxGeometry(0.3, standH, 0.3), M(0x5a606a)); stand.position.set(-1.96, -HOVER_Y + standH / 2, 0); add(stat, stand);
  // 電球（奥の柱の上）と線
  const poleH = HOVER_Y + 1.0, pole = mesh(new THREE.CylinderGeometry(0.035, 0.05, poleH, 10), M(0x3a3d42)); pole.position.set(1.3, -HOVER_Y + poleH / 2, -1.2); add(stat, pole);
  const sock = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 16), metal); sock.position.set(1.3, 1.08, -1.2); add(stat, sock);
  const bulbM = new THREE.MeshBasicMaterial({ color: 0xdddddd });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), bulbM); bulb.position.set(1.3, 1.3, -1.2); add(stat, bulb);
  const wire = new THREE.CatmullRomCurve3([V3(-1.96, -HOVER_Y + 0.02, 0.18), V3(-1.4, -HOVER_Y + 0.02, -0.9), V3(0.2, -HOVER_Y + 0.02, -1.4), V3(1.3, -HOVER_Y + 0.02, -1.2)]);
  add(stat, mesh(new THREE.TubeGeometry(wire, 40, 0.025, 6), M(0x111111), false));
  return { root, rot, cat, toast, gen, bulb, bulbM };
}
// ぶれの輪（半透明の円柱）。回転が速いほど濃い
function makeRingMat() { return new THREE.MeshBasicMaterial({ color: 0xf0a050, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }); }
const ringGeo = () => { const g = new THREE.CylinderGeometry(0.72, 0.72, 1.9, 40, 1, false); g.rotateZ(Math.PI / 2); g.translate(0.05, 0, 0); return g; };
const ringOpacity = t => 0.45 * sstep(4, 15, TL.rate(t));

// ============ 白衣の人物 ============
function makeScientist() {
  const f = makeFigure({ shirt: 0xf4f6f8, standing: true });
  const coat = mesh(new THREE.CylinderGeometry(0.53, 0.66, 0.95, 28), M(0xf4f6f8, { roughness: 0.7 })); coat.position.y = 0.9; f.inner.add(coat);
  const tie = mesh(new THREE.BoxGeometry(0.1, 0.45, 0.04), M(0x2f6fe0)); tie.position.set(0, 1.78, 0.5); tie.rotation.x = -0.15; f.inner.add(tie);
  const pocket = mesh(new THREE.BoxGeometry(0.2, 0.18, 0.03), M(0xdde2e8)); pocket.position.set(-0.24, 1.75, 0.45); f.inner.add(pocket);
  const pen = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8), M(0xe5484d)); pen.position.set(-0.2, 1.85, 0.47); f.inner.add(pen);
  const black = M(0x111111, { roughness: 0.3 });
  for (const x of [-0.2, 0.2]) { const r = mesh(new THREE.TorusGeometry(0.13, 0.025, 8, 24), black, false); r.position.set(x, 0.07, 0.52); f.head.add(r); }
  const br = mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), black, false); br.position.set(0, 0.1, 0.55); f.head.add(br);
  const hair = mesh(new THREE.SphereGeometry(0.56, 24, 12, 0, TAU, 0, Math.PI / 2.4), M(0x3a2a1e)); hair.position.y = 0.04; hair.rotation.x = -0.25; f.head.add(hair);
  return f;
}

function tileTex(a, b, n) {
  return canvasTex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); }, [n, n]);
}

// ============ 場面1: 実験室（0〜14秒） ============
function buildLab(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9eef3);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [4, 10, 8], range: 6 });
  const floor = mesh(new THREE.PlaneGeometry(16, 16), M(0xffffff, { map: tileTex('#c9ccd2', '#b8bcc4', 10), roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 奥の壁：高さの目盛りと札
  const wallT = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#e9eef3'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.62, h * 0.12, w * 0.3, h * 0.22);
    g.fillStyle = '#2f4a7a'; g.font = 'bold 44px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXPERIMENT', w * 0.77, h * 0.23);
    g.strokeStyle = '#33373d'; g.lineWidth = 3; g.fillStyle = '#33373d'; g.font = 'bold 22px "Noto Sans CJK JP"'; g.textAlign = 'left';
    for (let i = 0; i <= 12; i++) { const y = h - i * h / 12.8; g.beginPath(); g.moveTo(w * 0.08, y); g.lineTo(w * (i % 2 ? 0.12 : 0.16), y); g.stroke(); if (!(i % 2)) g.fillText(`${i * 25}cm`, w * 0.17, y); }
  });
  const wall = mesh(new THREE.PlaneGeometry(16, 8), M(0xffffff, { map: wallT, roughness: 0.9 }), false); wall.position.set(0, 4, -3); scene.add(wall);
  const base = mesh(new THREE.BoxGeometry(16, 0.25, 0.05), M(0x8a9099)); base.position.set(0, 0.125, -2.97); scene.add(base);

  const sci = makeScientist(); scene.add(sci.g);
  const rig = makeRig(); scene.add(rig.root);
  const ring = new THREE.Mesh(ringGeo(), makeRingMat()); rig.root.add(ring);
  // 実験2のトーストと床のしみ
  const toast = makeToast(); scene.add(toast);
  const splat = new THREE.Group(); scene.add(splat);
  const yM = M(0xffd84a, { roughness: 0.2, emissive: 0x332200 }), r = rng(7);
  for (let i = 0; i < 9; i++) {
    const rad = i ? 0.08 + 0.12 * r() : 0.5, a = r() * TAU, d = i ? 0.45 + 0.3 * r() : 0;
    const s = mesh(new THREE.CircleGeometry(rad, 24), yM, false); s.rotation.x = -Math.PI / 2; s.position.set(d * Math.cos(a), 0.012 + i * 0.0005, d * Math.sin(a)); s.scale.set(1, 1 + 0.3 * r(), 1); splat.add(s);
  }
  const armsHold = (tau, held) => (held ? -1.5 : lerp(-1.5, -0.15, sstep(0.1, 0.6, tau)));

  function update(t) {
    // 人物：実験ごとに持ち直す
    const drop = t < T.exp2 ? T.drop1 : t < T.exp3 ? T.drop2 : T.drop3, tauD = t - drop;
    sci.g.position.set(0, 0, -1.3); sci.g.rotation.y = 0;
    let arm = armsHold(tauD, tauD < 0);
    if (t >= T.gen) {
      // 発電機をつなぎに行く
      const w = sstep(T.walk0, T.walk1, t);
      sci.g.position.set(lerp(0, -2.4, w), 0, lerp(-1.3, -1.0, w)); sci.g.rotation.y = lerp(0, 1.0, w);
      arm = lerp(-0.15, -1.3, sstep(T.walk1 - 0.2, T.attach, t)) + 1.15 * sstep(T.attach + 0.3, T.attach + 0.8, t);
    }
    sci.armR.rotation.x = sci.armL.rotation.x = arm;
    sci.head.rotation.x = 0.2 * sstep(drop, drop + 0.4, t) * (t < T.gen ? 1 : 0);

    // 猫と装置
    const R = rig.root, cat = rig.rot;
    R.scale.setScalar(1); R.position.set(0, HOVER_Y, 0); cat.rotation.x = 0; cat.scale.setScalar(1);
    rig.toast.visible = t >= T.exp3;
    if (t < T.exp2) {
      // 実験1：逆さに持って落とす → 半回転して足から
      const tau = Math.max(0, t - T.drop1);
      R.position.y = Math.max(FEET, 2.0 - G * tau * tau);
      cat.rotation.x = Math.PI * (1 - sstep(0.05, 0.45, tau));
      cat.scale.y = 1 - 0.15 * bump(t, T.land1 + 0.04, 0.07);
    } else if (t < T.exp3) {
      R.scale.setScalar(0);
    } else {
      // 実験3：背中にトースト。床の 30cm 上で止まり、回り始める
      const tau = Math.max(0, t - T.drop3), th = Math.max(0, t - T.hover);
      R.position.y = t < T.hover ? Math.max(HOVER_Y, 2.05 - G * tau * tau) : HOVER_Y + 0.12 * Math.exp(-5 * th) * Math.abs(Math.sin(9 * th));
      cat.rotation.x = TAU * TL.rev(t);
    }
    for (const m of rig.gen) m.scale.setScalar(pop(t, T.attach));
    const lit = sstep(T.bulb, T.bulb + 0.15, t);
    rig.bulbM.color.setHex(0xdddddd).lerp(new THREE.Color(0xfff2a0).multiplyScalar(2.2), lit);
    ring.material.opacity = ringOpacity(t);

    // 実験2：トースト（バターが上）→ 半回転してバター面から
    const tt = Math.max(0, t - T.drop2);
    const inExp2 = t >= T.exp2 && t < T.exp3;
    toast.scale.setScalar(inExp2 ? 1 : 0);
    toast.position.set(0, Math.max(0.06, 1.95 - G * tt * tt), 0);
    toast.rotation.x = Math.PI * sstep(0, 0.62, tt);
    toast.scale.y *= 1 - 0.4 * bump(t, T.land2 + 0.03, 0.06);
    splat.scale.setScalar(inExp2 ? sstep(T.land2 - 0.02, T.land2 + 0.15, t) : 0);

    // カメラ：発電機が出る前に少し引いて装置を画面に入れる
    const k = sstep(T.gen, T.attach, t), z = sstep(T.attach, T.plant, t);
    cam.position.set(lerp(0, -0.5, k), lerp(2.2, 2.1, k), lerp(7.8, 11.0, k) - 0.8 * z);
    cam.lookAt(lerp(0, -0.5, k), lerp(1.4, 1.3, k), 0);
  }
  return {
    scene, cam, update,
    samples: t => (t >= T.spin0 ? (TL.rate(t) > 8 ? 48 : TL.rate(t) > 2 ? 24 : 12) : 8),
    bloom: t => (t >= T.bulb ? 0.5 : 0.2), anchors: {},
  };
}

// ============ 場面2: 発電所（14〜20秒） ============
// 雛形の Group を、mesh ごとの InstancedMesh にまとめる
function instancer(template, n) {
  template.updateMatrixWorld(true);
  const inv = template.matrixWorld.clone().invert(), parts = [];
  template.traverse(o => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, n); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true;
    parts.push({ im, local: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) });
  });
  const X = new THREE.Matrix4();
  return {
    meshes: parts.map(p => p.im),
    set(i, m) { for (const p of parts) p.im.setMatrixAt(i, X.multiplyMatrices(m, p.local)); },
    flush() { for (const p of parts) p.im.instanceMatrix.needsUpdate = true; },
  };
}
const COLS = 12, ROWS = 32, DX = 4.2, DZ = 3.0, HERO_C = 5, HERO_R = ROWS - 1;
const unitPos = (c, r) => V3((c - (COLS - 1) / 2) * DX, HOVER_Y, (r - (ROWS - 1) / 2) * DZ);
// 止まる時刻：主役の行は主役から左右へ、ほかの行は手前から奥へ
const stopAt = (c, r) => (r === HERO_R ? T.stop + 0.1 * Math.abs(c - HERO_C) : lerp(T.rowsStop0, T.rowsStop1, (HERO_R - 1 - r) / (ROWS - 2)));

function windowTex() {
  const r = rng(71), lit = [];
  for (let i = 0; i < 16; i++) lit.push(r() < 0.6);
  const draw = glow => (g, w, h) => {
    g.fillStyle = glow ? '#000000' : '#4a5263'; g.fillRect(0, 0, w, h);
    const c = w / 4;
    for (let i = 0; i < 16; i++) {
      const x = (i % 4) * c, y = Math.floor(i / 4) * c;
      if (glow && !lit[i]) continue;
      g.fillStyle = glow ? '#ffe9a8' : '#2c3240'; g.fillRect(x + c * 0.18, y + c * 0.2, c * 0.64, c * 0.6);
    }
  };
  const map = canvasTex(256, 256, draw(false)), em = canvasTex(256, 256, draw(true));
  for (const tx of [map, em]) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return { map, em };
}
function buildingGeo(w, h, ou, ov) {
  const geo = new THREE.BoxGeometry(w, h, w); geo.translate(0, h / 2, 0);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const face = Math.floor(i / 4), vh = face === 2 || face === 3 ? w : h; uv.setXY(i, ou + uv.getX(i) * w / 6, ov + uv.getY(i) * vh / 6); }
  return geo;
}

function buildPlant(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1326);
  scene.fog = new THREE.Fog(0x0b1326, 450, 900);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 2000);
  lights(scene, stage, { amb: 0.75, sun: 1.3, pos: [30, 80, 50], range: 14, env: 0.4 });
  const ground = mesh(new THREE.PlaneGeometry(2000, 2000), M(0x1d2433, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
  // 倉庫：床・壁（屋根なし、梁だけ）
  const WX = COLS * DX + 4, WZ = ROWS * DZ + 4;
  const floor = mesh(new THREE.PlaneGeometry(WX, WZ), M(0xffffff, { map: tileTex('#8d939b', '#848a92', 30), roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0xc5ccd4, { roughness: 0.8 });
  for (const [w, d, x, z] of [[WX, 0.4, 0, -WZ / 2], [0.4, WZ, -WX / 2, 0], [0.4, WZ, WX / 2, 0]]) { const m = mesh(new THREE.BoxGeometry(w, 3, d), wallM, false); m.position.set(x, 1.5, z); scene.add(m); }
  const beamM = M(0x6d7480, { metalness: 0.5 });
  for (let i = 0; i <= 8; i++) { const b = mesh(new THREE.BoxGeometry(WX, 0.3, 0.3), beamM, false); b.position.set(0, 6, -WZ / 2 + i * WZ / 8); scene.add(b); }
  for (let i = 0; i <= 8; i++) for (const x of [-WX / 2, WX / 2]) { const p = mesh(new THREE.BoxGeometry(0.3, 6, 0.3), beamM, false); p.position.set(x, 3, -WZ / 2 + i * WZ / 8); scene.add(p); }
  // 看板
  const signT = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = '#2f4a7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd23f'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('猫力発電所', w / 2, h * 0.55); });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.9), new THREE.MeshBasicMaterial({ map: signT })); sign.scale.setScalar(2); sign.position.set(0, 8, -WZ / 2 - 0.5); sign.rotation.x = -0.3; scene.add(sign);

  // 384組の装置（主役は本物の物体で別に描く）
  const N = COLS * ROWS, tpl = makeRig();
  for (const m of tpl.gen) m.scale.setScalar(1);
  tpl.root.remove(tpl.rot);
  const rotI = instancer(tpl.rot, N), statI = instancer(tpl.root, N);
  // 電球は個別に色を変える
  const bulbIdx = statI.meshes.findIndex(m => m.material === tpl.bulbM);
  const bulbIM = new THREE.InstancedMesh(statI.meshes[bulbIdx].geometry, new THREE.MeshBasicMaterial({ color: 0xffffff }), N); bulbIM.frustumCulled = false;
  statI.meshes[bulbIdx].visible = false;
  const ringMat = makeRingMat(), ringIM = new THREE.InstancedMesh(ringGeo(), ringMat, N); ringIM.frustumCulled = false;
  for (const m of [...rotI.meshes, ...statI.meshes, bulbIM, ringIM]) scene.add(m);
  const r = rng(31), units = [];
  for (let rr = 0; rr < ROWS; rr++) for (let c = 0; c < COLS; c++) units.push({ c, r: rr, p: unitPos(c, rr), ph: r(), stop: stopAt(c, rr), hero: c === HERO_C && rr === HERO_R });
  const Mx = new THREE.Matrix4(), Mr = new THREE.Matrix4(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const cOn = new THREE.Color(0xfff2a0).multiplyScalar(2.2), cOff = new THREE.Color(0x777777);
  // 静止部分は動かないので先に置く
  units.forEach((u, i) => { statI.set(i, Mx.makeTranslation(u.p.x, u.p.y, u.p.z)); bulbIM.setMatrixAt(i, Mx.makeTranslation(u.p.x + 1.3, u.p.y + 1.3, u.p.z - 1.2)); });
  statI.flush();

  // 主役の組
  const hero = makeRig(); for (const m of hero.gen) m.scale.setScalar(1);
  const HP = unitPos(HERO_C, HERO_R); hero.root.position.copy(HP); scene.add(hero.root);
  const heroRing = new THREE.Mesh(ringGeo(), makeRingMat()); hero.root.add(heroRing);

  // 街：倉庫のまわりのビル。距離で8つの組に分け、組ごとに灯りをつける・消す
  const NB = 8, win = windowTex(), bandM = [];
  for (let b = 0; b < NB; b++) bandM.push(new THREE.MeshStandardMaterial({ color: 0xffffff, map: win.map, emissive: 0xffffff, emissiveMap: win.em, emissiveIntensity: 0, roughness: 0.8 }));
  const roofM = M(0x3a4150, { roughness: 0.9 }), rc = rng(17), bands = [];
  for (let ix = -13; ix <= 13; ix++) for (let iz = -15; iz <= 11; iz++) {
    const x = ix * 10 + (rc() - 0.5) * 2, z = iz * 10 + (rc() - 0.5) * 2;
    if (Math.abs(x) < WX / 2 + 8 && Math.abs(z) < WZ / 2 + 8) continue;
    if (z > 0 && Math.abs(x) < WX / 2 + 14) continue; // 手前は広場（カメラが通る）
    const w = 5 + rc() * 3, h = 4 + rc() * 20, d = Math.hypot(x / 1.3, z), b = clamp(Math.floor((d - 40) / 16), 0, NB - 1);
    const m = mesh(buildingGeo(w, h, Math.floor(rc() * 4) / 4, Math.floor(rc() * 4) / 4), [bandM[b], bandM[b], roofM, roofM, bandM[b], bandM[b]], false);
    m.position.set(x, 0, z); m.castShadow = false; scene.add(m); bands.push(b);
  }

  function update(t) {
    const R = TL.rev(t), ro = ringOpacity(Math.min(t, T.end));
    ringMat.opacity = ro;
    units.forEach((u, i) => {
      if (u.hero) { rotI.set(i, ZERO); ringIM.setMatrixAt(i, ZERO); bulbIM.setColorAt(i, cOff); return; }
      const on = t < u.stop;
      const ang = on ? TAU * (R + u.ph) : TAU * Math.ceil(TL.rev(u.stop) + u.ph);
      Mx.makeTranslation(u.p.x, u.p.y, u.p.z).multiply(Mr.makeRotationX(ang));
      rotI.set(i, Mx);
      ringIM.setMatrixAt(i, on ? Mx.makeTranslation(u.p.x, u.p.y, u.p.z) : ZERO);
      bulbIM.setColorAt(i, on ? cOn : cOff);
    });
    rotI.flush(); ringIM.instanceMatrix.needsUpdate = true; bulbIM.instanceColor.needsUpdate = true;

    // 主役：17.1秒に止まり、背中のトーストを顔の前へ動かしてかじる
    const hOn = t < T.stop;
    hero.rot.rotation.x = hOn ? TAU * R : TAU * Math.ceil(TL.rev(T.stop));
    heroRing.material.opacity = hOn ? ro : 0;
    hero.bulbM.color.copy(hOn ? cOn : cOff);
    const s = sstep(T.stop + 0.05, T.stop + 0.4, t);
    hero.toast.position.set(lerp(0, 1.3, s), lerp(0.38, 0.02, s), lerp(0, 0.3, s));
    hero.toast.rotation.set(Math.PI / 2 * s, -0.7 * s, 0, 'YXZ');
    const nb = T.bites.filter(b => t >= b + 0.12).length;
    hero.toast.scale.set(1, 1, 1).multiplyScalar(0.8 ** nb);
    hero.cat.head.rotation.z = -0.25 * T.bites.reduce((a, b) => a + bump(t, b + 0.06, 0.07), 0);

    // 街の灯り：近い順につき、遠い順に消える
    bandM.forEach((m, b) => {
      const on = sstep(0, 0.15, t - lerp(T.cityOn0, T.cityOn1, b / (NB - 1)));
      const off = sstep(0, 0.15, t - lerp(T.cityOff1, T.cityOff0, b / (NB - 1)));
      m.emissiveIntensity = 1.4 * on * (1 - off);
    });

    // カメラ
    const ease = (a, b, x, p = 4) => { const k = clamp((x - a) / (b - a)); return (Math.exp(p * k) - 1) / (Math.exp(p) - 1); };
    if (t < T.end) {
      const e = ease(T.plant + 0.4, T.end - 0.3, t);
      const e2 = ease(T.plant + 0.4, T.end - 0.8, t, 2.5);
      cam.position.set(lerp(HP.x - 0.4, 0, e), lerp(HP.y + 0.6, 240, e2), lerp(HP.z + 8.2, 200, e));
      cam.lookAt(V3().lerpVectors(V3(HP.x - 0.4, HP.y + 0.15, HP.z), V3(0, 0, -6), e));
    } else {
      const e = ease(T.eatEnd, T.rowsStop1 + 0.3, t);
      cam.position.lerpVectors(V3(HP.x + 3.6, HP.y + 0.9, HP.z + 3.6), V3(0, 220, 190), e);
      cam.lookAt(V3().lerpVectors(V3(HP.x + 0.2, HP.y + 0.05, HP.z), V3(0, 0, -6), e));
    }
  }
  return {
    scene, cam, update,
    samples: t => (t < T.stop ? 24 : 8),
    bloom: () => 0.6, anchors: {},
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const lab = buildLab(stage), plant = buildPlant(stage);
  function frame(t) {
    stage.draw(t < T.plant ? lab : plant, t, FPS);
    ui.title(t, '猫は足から落ちる<br><b style="font-size:90px">トーストはバター面から</b><br>じゃあ両方なら？', { to: T.title });
    ui.header(t, 'バター猫のパラドックス実験', { from: T.header, to: T.end });
    if (t >= T.attach && t < T.plant) {
      const w = TL.watts(t);
      const [num, unit] = w < 1000 ? [String(Math.round(w)), 'W'] : w < 1e7 ? [Math.round(w / 1000).toLocaleString('en'), 'kW'] : ['1万', 'kW'];
      ui.counter(t, { pill: '発電', num, unit, popAt: t < T.bulb ? T.attach : T.bulb });
    }
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE, T.note0, T.note1);
    ui.flash(t, T.exp2); ui.flash(t, T.exp3); ui.flash(t, T.plant);
    ui.fade(t, TL.DUR, 0.4);
  }
  return { frame };
}
