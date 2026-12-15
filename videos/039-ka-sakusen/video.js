// 039 蚊を1匹倒す作戦
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makeStars, makeEarth, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '蚊を1匹倒す作戦', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, DUR } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const shotAt = t => TL.SHOTS.find(s => t >= s[0] && t < s[1]) || TL.SHOTS[TL.SHOTS.length - 1];
const lerpV = (a, b, k) => a.clone().lerp(b, k);

// ============ 蚊（頭が +x、脚が −y。全長 約2.6） ============
function makeMosquito() {
  const g = new THREE.Group();
  const black = M(0x15161a, { roughness: 0.35, metalness: 0.1 });
  const thorax = mesh(new THREE.SphereGeometry(0.35, 24, 16), black); thorax.scale.set(1.1, 0.9, 0.85); g.add(thorax);
  const abd = mesh(new THREE.CapsuleGeometry(0.2, 1.0, 8, 16), black); abd.rotation.z = Math.PI / 2 + 0.18; abd.position.set(-0.9, -0.08, 0); g.add(abd);
  for (let i = 0; i < 4; i++) { const r = mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 20), M(0xe8e8e8, { roughness: 0.5 }), false); r.rotation.y = Math.PI / 2; r.rotation.x = 0.18; r.position.set(-0.55 - i * 0.24, -0.02 - i * 0.045, 0); g.add(r); }
  const head = mesh(new THREE.SphereGeometry(0.2, 20, 14), black); head.position.set(0.48, 0.02, 0); g.add(head);
  for (const z of [-0.1, 0.1]) { const e = mesh(new THREE.SphereGeometry(0.1, 12, 10), M(0x3a1010, { roughness: 0.2 }), false); e.position.set(0.55, 0.06, z); g.add(e); }
  // 長い針
  const prob = mesh(new THREE.CylinderGeometry(0.018, 0.03, 1.1, 8), black, false); prob.rotation.z = Math.PI / 2 + 0.35; prob.position.set(1.0, -0.17, 0); g.add(prob);
  // 触角
  for (const z of [-0.06, 0.06]) { const a = mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.6, 6), black, false); a.rotation.set(z * 4, 0, -0.9); a.position.set(0.75, 0.22, z * 2); g.add(a); }
  // 細い脚6本（2節）
  const legM = M(0x1d1e22, { roughness: 0.5 });
  for (const lx of [0.18, 0, -0.18]) for (const s of [1, -1]) {
    const hip = new THREE.Group(); hip.position.set(lx, -0.2, 0.12 * s); hip.rotation.y = s * (lx > 0.05 ? -0.5 : lx < -0.05 ? 0.5 : 0) * 1; g.add(hip);
    const fem = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.8, 6), legM, false); fem.position.set(0, 0.25, 0.32 * s); fem.rotation.x = s * 1.0; hip.add(fem);
    const tib = mesh(new THREE.CylinderGeometry(0.012, 0.016, 1.3, 6), legM, false); tib.position.set(lx * 1.2, -0.15, 0.85 * s); tib.rotation.x = -s * 0.35; hip.add(tib);
  }
  // 透明な羽2枚（葉脈つき）
  const vein = canvasTex(256, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(60,70,90,0.9)'; c.lineWidth = 3;
    c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, TAU); c.stroke();
    for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(4, h / 2); c.quadraticCurveTo(w / 2, h * (0.2 + i * 0.15), w - 6, h * (0.3 + i * 0.1)); c.stroke(); }
  });
  const wingM = new THREE.MeshStandardMaterial({ color: 0xdfeaff, map: vein, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, roughness: 0.1, metalness: 0.2 });
  const wings = [1, -1].map(s => {
    const p = new THREE.Group(); p.position.set(0.05, 0.25, 0.08 * s); g.add(p);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.38), wingM); w.rotation.x = -Math.PI / 2; w.position.set(-0.65, 0, 0.12 * s); w.rotation.z = s * 0.18; p.add(w);
    return p;
  });
  return { g, wings };
}

// ============ 手（手首が原点、指が +z、手のひらは x 方向を向く薄い板） ============
function makeHand(skin) {
  const g = new THREE.Group(), m = M(skin, { roughness: 0.7 });
  const palm = mesh(new RoundedBoxGeometry(0.09, 0.3, 0.32, 3, 0.04), m); palm.position.z = 0.16; g.add(palm);
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.042, 0.16, 4, 8), m); f.rotation.x = Math.PI / 2; f.position.set(0, -0.11 + i * 0.073, 0.42 - Math.abs(i - 1.5) * 0.02); g.add(f); }
  const th = mesh(new THREE.CapsuleGeometry(0.045, 0.14, 4, 8), m); th.rotation.x = Math.PI / 2 - 0.7; th.position.set(0, 0.19, 0.14); g.add(th);
  return g;
}
function makeArm(color) {
  const g = new THREE.Group();
  const a = mesh(new THREE.CapsuleGeometry(0.13, 1, 6, 12), M(color)); a.rotation.x = Math.PI / 2; g.add(a);
  return { g, a };
}
function placeArm(arm, from, to) {
  arm.g.position.copy(from); arm.g.up.set(0, 0, -1); arm.g.lookAt(to);
  const L = from.distanceTo(to); arm.a.scale.set(1, (L - 0.1) / 1.26, 1); arm.a.position.z = L / 2;
}
function placeHand(h, wrist, dir, up) { h.position.copy(wrist); h.up.copy(up); h.lookAt(wrist.clone().add(dir)); }

// ============ 寝室（家ごと。衛星から見下ろす場面にも使う） ============
const HEAD = V3(0, 0.85, -1.55), EAR = V3(0.85, 1.2, -1.55);
function mosAt(t) {
  // 耳元を回る。たたく場面では両手の間にいて、パン！の直前に逃げる
  if (t >= T.bed2 && t < T.open) {
    const base = V3(0.05, 2.25, -1.1).add(V3(0.08 * Math.sin(TAU * 1.3 * t), 0.06 * Math.sin(TAU * 0.9 * t), 0.05 * Math.cos(TAU * 1.1 * t)));
    const e = Math.max(0, t - (T.clap - 0.06));
    return { p: base.add(V3(10 * e * e + 3 * e, 6 * e, 0)), yaw: 0, s: e > 0.5 ? 0 : 1 };
  }
  if (t >= T.nearHead && t < T.satEnd) return { p: EAR.clone().add(V3(0.02 * Math.sin(TAU * 0.7 * t), 0.03 * Math.sin(TAU * 1.1 * t), 0)), yaw: Math.PI, s: 1 };
  if (t >= T.bed2) return { p: V3(0, -5, 0), yaw: 0, s: 0 };
  const a = 2.4 * t + 0.5;
  const p = EAR.clone().add(V3(0.2 + 0.3 * Math.cos(a), 0.25 + 0.1 * Math.sin(3 * a), 0.3 + 0.3 * Math.sin(a)));
  return { p, yaw: Math.atan2(-Math.cos(a), -Math.sin(a)), s: 1 };
}
function buildBedroom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x070b18);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.03, 300);
  const sun = lights(scene, stage, { amb: 0.32, sun: 1.0, pos: [8, 7, -1], range: 5, env: 0.08 });
  sun.color.setHex(0xa9c4ff);
  const hemi = scene.children.find(o => o.isHemisphereLight); hemi.color.setHex(0x8fa8ff); hemi.groundColor.setHex(0x1a1a2a);
  // 床・壁・天井（内向きの面だけ。外からは見えない）
  const wood = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6b5640'; g.fillRect(0, 0, w, h); g.strokeStyle = '#584634'; g.lineWidth = 3; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(6, 6), M(0xffffff, { map: wood, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0x9aa3c0, { roughness: 0.9 }), RH = 3.6;
  const wall = (w, x, z, ry) => { const m = mesh(new THREE.PlaneGeometry(w, RH), wallM, false); m.castShadow = false; m.position.set(x, RH / 2, z); m.rotation.y = ry; scene.add(m); };
  wall(6, 0, -3, 0); wall(6, 0, 3, Math.PI); wall(6, -3, 0, Math.PI / 2); wall(6, 3, 0, -Math.PI / 2);
  const ceil = mesh(new THREE.PlaneGeometry(6, 6), M(0xb9b3a4, { roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = RH; scene.add(ceil);
  // 月明かりの窓
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), glowM(0x9fc4ff, 0.8)); win.position.set(2.98, 1.9, -0.5); win.rotation.y = -Math.PI / 2; scene.add(win);
  for (const [w, h, y, z] of [[0.06, 1.2, 1.9, -0.5], [1.4, 0.06, 1.9, -0.5]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(h === 1.2 ? 0.06 : 1.4, h === 1.2 ? 1.2 : 0.06), M(0x3b3328)); f.position.set(2.97, y, z); f.rotation.y = -Math.PI / 2; scene.add(f); }
  // 屋根（切妻）。衛星の場面で消える
  const roofM = M(0x7a4636, { roughness: 0.7, transparent: true });
  const tri = new THREE.Shape(); tri.moveTo(-3.4, 0); tri.lineTo(3.4, 0); tri.lineTo(0, 1.7); tri.closePath();
  const roof = mesh(new THREE.ExtrudeGeometry(tri, { depth: 6.8, bevelEnabled: false }), roofM, false); roof.position.set(0, RH, -3.4); scene.add(roof);
  const ridge = box(0.15, 0.15, 6.9, M(0x23262d, { transparent: true }), false); ridge.position.set(0, RH + 1.7, 0); scene.add(ridge);
  // 外：草地、道、隣の家
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0x1d2a22, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(5, 200), M(0x2a2c30, { roughness: 1 }), false); road.rotation.x = -Math.PI / 2; road.position.set(7, -0.01, 0); scene.add(road);
  for (const [x, z, c] of [[-9, -2, 0x6b3a2e], [1, 11, 0x2e4a6b], [-8, 10, 0x4a4a4a]]) {
    const h = box(5, 3, 5, M(0x8a8478)); h.position.set(x, 1.5, z); scene.add(h);
    const r = mesh(new THREE.ConeGeometry(4.0, 1.8, 4), M(c, { roughness: 0.8 })); r.rotation.y = Math.PI / 4; r.position.set(x, 3.9, z); scene.add(r);
  }
  // 布団
  const futon = mesh(new RoundedBoxGeometry(2.4, 0.3, 4.4, 3, 0.1), M(0xeef0f4, { roughness: 0.9 })); futon.position.set(0, 0.15, -0.4); scene.add(futon);
  const pillow = mesh(new RoundedBoxGeometry(1.0, 0.3, 0.6, 3, 0.12), M(0xf3e6c8, { roughness: 0.9 })); pillow.position.set(0, 0.38, -1.85); scene.add(pillow);
  const check = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#4f6fb8'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7f9be0'; g.lineWidth = 6; for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } });
  const kake = mesh(new RoundedBoxGeometry(2.3, 0.9, 2.6, 4, 0.3), M(0xffffff, { map: check, roughness: 0.95 })); kake.position.set(0, 0.95, 0.15); scene.add(kake);
  // 寝ている人
  const man = makeFigure({ shirt: 0x7aa0d8 }); man.stool.visible = false; man.armR.visible = false; man.armL.visible = false;
  man.g.rotation.x = -Math.PI / 2; man.g.position.set(0, 0.85, 1.0); scene.add(man.g);
  const bumpM = M(0xff3b3b, { roughness: 0.4 });
  const bumpMesh = mesh(new THREE.SphereGeometry(0.09, 16, 12), bumpM, false); bumpMesh.position.set(0.05, 0.3, 0.45); man.head.add(bumpMesh);
  // 自前の腕と手
  const arms = [1, -1].map(s => ({ s, arm: makeArm(0x7aa0d8), hand: makeHand(0xffd9b3) }));
  arms.forEach(o => scene.add(o.arm.g, o.hand));
  // 蚊
  const mos = makeMosquito(); scene.add(mos.g);
  // 手の中を照らす小さな明かり
  const face = new THREE.PointLight(0xffe2c0, 0, 4, 1.2); face.position.set(0, 1.5, -1.6); scene.add(face);

  function update(t) {
    const kind = shotAt(t)[2];
    // 目：寝ている → 1.5秒に開く。最後は半目
    const open = sstep(T.eyesOpen, T.eyesOpen + 0.12, t);
    man.eyes.forEach(e => e.scale.set(1, lerp(0.12, 1.3, open), 1));
    if (kind === 'clap') man.eyes.forEach(e => e.scale.set(1.2, 0.5, 1));
    if (kind === 'face') man.eyes.forEach(e => e.scale.set(1.3, 0.35, 1));
    man.mouth.scale.set(1, kind === 'clap' ? 0.25 : 0.5, 0.4);
    const bt = t - T.bump; bumpMesh.scale.setScalar(bt < 0 ? 0 : Math.min(1, bt / 0.08) * (1 + 0.3 * Math.exp(-bt * 10))); bumpMesh.scale.z *= 0.6;
    // 屋根：衛星の映像で消える
    const rf = t >= T.sat && t < T.satEnd ? 1 - sstep(T.roofGone, T.roofGoneEnd, t) : t >= T.sat ? 0 : 1;
    roofM.opacity = rf; ridge.material.opacity = rf; roof.visible = ridge.visible = rf > 0.01;
    // 腕と手
    let show = 0;
    for (const o of arms) {
      const sh = V3(o.s * 0.6, 0.85, -0.98);
      let wrist = null, dir = V3(0, 1, 0), up = V3(0, 0, -1);
      if (kind === 'clap') {
        const k1 = sstep(T.bed2, T.handsUp, t), k2 = sstep(T.handsUp, T.clap, t);
        wrist = lerpV(lerpV(V3(o.s * 0.6, 1.0, -0.6), V3(o.s * 0.6, 2.0, -1.1), k1), V3(o.s * 0.05, 2.0, -1.1), k2);
      } else if (kind === 'open') {
        const k = sstep(T.openHands, T.openHandsEnd, t);
        wrist = V3(o.s * lerp(0.1, 0.25, k), 2.5, -0.95); dir = V3(0, 0, -1); up = V3(o.s, 0, 0);
      }
      show = wrist ? 1 : 0;
      o.arm.g.visible = o.hand.visible = !!wrist;
      if (wrist) { placeArm(o.arm, sh, wrist); placeHand(o.hand, wrist, dir, up); }
    }
    face.intensity = show && kind === 'open' ? 3 : 0;
    // 蚊
    const ms = mosAt(t);
    mos.g.position.copy(ms.p); mos.g.rotation.set(0, ms.yaw, 0);
    mos.g.scale.setScalar(ms.s * (kind === 'bed1' ? 0.17 : 0.13));
    mos.wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * (0.25 + 0.45 * Math.sin(TAU * 14 * t)); });
    camera(t, kind);
  }
  function camera(t, kind) {
    const [a, b] = shotAt(t), k = sstep(a, b, t);
    cam.up.set(0, 1, 0); cam.fov = 40;
    const set = (p, look, push) => { const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    if (kind === 'bed1') set(V3(2.9, 3.4, 1.6), V3(0.2, 0.9, -1.2), 0.5);
    else if (kind === 'sat') {
      if (t < T.nearHead) {
        cam.up.set(0, 0, -1);
        const h = t < T.roofGoneEnd ? lerp(40, 12, sstep(T.sat, T.roofGoneEnd, t)) : lerp(12, 3.2, sstep(T.roofGoneEnd, T.nearHead, t));
        const xz = V3(0, 0, -0.8).lerp(V3(0.6, 0, -1.5), sstep(T.roofGoneEnd, T.nearHead, t));
        cam.position.set(xz.x, h, xz.z); cam.lookAt(xz.x, 0, xz.z - 0.001);
      } else {
        const m = mosAt(t).p, kk = sstep(T.nearHead, T.satEnd, t);
        cam.position.copy(m).add(V3(0.3, 0.3, -lerp(1.45, 1.2, kk))); cam.lookAt(m.clone().add(V3(0.02, 0, 0)));
      }
    }
    else if (kind === 'clap') { cam.fov = 42; set(V3(3.4, 2.4, -0.8), V3(0, 1.6, -1.3), 0.3); }
    else if (kind === 'open') { cam.up.set(0, 0, -1); cam.fov = 75; cam.position.set(0, 1.42, -1.75); cam.lookAt(0, 2.5, -1.25); }
    else { cam.up.set(0, 0, -1); set(V3(0.3, 3.8, -1.8), V3(0, 0.85, -1.6), 0.5); }
    cam.updateProjectionMatrix();
  }
  const samples = t => { const k = shotAt(t)[2]; return k === 'clap' ? 16 : k === 'sat' ? 12 : 8; };
  const anchors = { satTalk: () => { cam.updateMatrixWorld(); return cam.localToWorld(V3(0, 0.0, -1)); } };
  return { scene, cam, update, samples, bloom: () => 0.25, anchors };
}

// ============ 作戦室 ============
function makeMap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const g = c.getContext('2d');
  return {
    canvas: c,
    draw(t) {
      g.fillStyle = '#04122a'; g.fillRect(0, 0, 1024, 576);
      g.strokeStyle = 'rgba(80,200,255,0.18)'; g.lineWidth = 2;
      for (let x = 0; x < 1024; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 576); g.stroke(); }
      for (let y = 0; y < 576; y += 48) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
      // 部屋の見取り図（北が上）
      const rx = 312, ry = 58, rw = 400, rh = 460;
      g.strokeStyle = '#bfe9ff'; g.lineWidth = 10; g.strokeRect(rx, ry, rw, rh);
      g.fillStyle = '#9fc4ff'; g.fillRect(rx + rw - 6, ry + 150, 12, 110);      // 窓
      g.strokeStyle = '#bfe9ff'; g.lineWidth = 4; g.beginPath(); g.arc(rx + 20, ry + rh, 80, -Math.PI / 2, 0); g.stroke(); // 戸
      g.strokeStyle = '#7fb4e0'; g.lineWidth = 5; g.strokeRect(rx + 120, ry + 70, 160, 300); // 布団
      g.strokeRect(rx + 160, ry + 80, 80, 40);                                     // 枕
      g.fillStyle = '#7fb4e0'; g.beginPath(); g.arc(rx + 200, ry + 140, 26, 0, TAU); g.fill(); // 頭
      g.fillStyle = '#bfe9ff'; g.font = 'bold 40px "Noto Sans CJK JP"'; g.textAlign = 'left'; g.fillText('寝室', 30, 60);
      // 北の矢印
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(900, 70); g.lineTo(930, 150); g.lineTo(870, 150); g.closePath(); g.fill();
      g.font = 'bold 50px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('N', 900, 200);
      // 赤い点（北東へ動く）
      const k = sstep(4.9, 6.5, t);
      const x = lerp(rx + 200, rx + 300, k), y = lerp(ry + 200, ry + 100, k);
      const pulse = 0.5 + 0.5 * Math.sin(TAU * 2 * t);
      g.strokeStyle = `rgba(255,60,60,${0.8 - 0.6 * pulse})`; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 22 + 30 * pulse, 0, TAU); g.stroke();
      g.fillStyle = '#ff3030'; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.fill();
    },
  };
}
function makeRadar() {
  const S = 640, c = document.createElement('canvas'); c.width = S; c.height = S; const g = c.getContext('2d');
  return {
    canvas: c,
    draw(t) {
      const R = S / 2 - 8, cx = S / 2, cy = S / 2;
      g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
      g.fillStyle = '#021a08'; g.fillRect(0, 0, S, S);
      // 回る線と残像（時計回り）
      const sw = -Math.PI / 4 + TAU * (t - T.beeps[0]) / T.sweep;
      for (let i = 0; i < 40; i++) { const a0 = sw - (i + 1) * 0.03; g.fillStyle = `rgba(60,255,110,${0.35 * (1 - i / 40)})`; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a0 + 0.031); g.closePath(); g.fill(); }
      g.strokeStyle = '#7dff9e'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.cos(sw), cy + R * Math.sin(sw)); g.stroke();
      // 同心円と十字
      g.strokeStyle = 'rgba(80,255,120,0.6)'; g.lineWidth = 3;
      for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(cx, cy, R * i / 4, 0, TAU); g.stroke(); }
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
      // 中心＝耳
      g.fillStyle = '#c8ffd4'; g.font = 'bold 44px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('耳', cx, cy + 58);
      g.beginPath(); g.arc(cx, cy, 8, 0, TAU); g.fill();
      // 点：線が通ると光る
      const r = lerp(0.62, 0.18, sstep(T.radar, T.runway - 0.2, t)) * R;
      let since = 9; for (const b of T.beeps) if (t >= b) since = t - b;
      const br = clamp(0.35 + Math.exp(-since * 2.5));
      const px = cx + r * Math.cos(-Math.PI / 4), py = cy + r * Math.sin(-Math.PI / 4);
      g.fillStyle = `rgba(200,255,200,${br})`; g.beginPath(); g.arc(px, py, 14 + 10 * Math.exp(-since * 4), 0, TAU); g.fill();
      g.restore();
      g.strokeStyle = '#2b3a2f'; g.lineWidth = 16; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
    },
  };
}
const UNIFORM = 0x4a5a3a, CAP = 0x2f3a28;
function buildOps(stage, map, radar) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05070a);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.35, sun: 0.8, pos: [3, 10, 8], range: 8, env: 0.2 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x1a1f26, { roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const back = mesh(new THREE.PlaneGeometry(30, 12), M(0x20262e), false); back.position.set(0, 6, -7.2); scene.add(back);
  const back2 = mesh(new THREE.PlaneGeometry(30, 12), M(0x20262e), false); back2.position.set(0, 6, 12); back2.rotation.y = Math.PI; scene.add(back2);
  // 大画面
  const mapTex = new THREE.CanvasTexture(map.canvas); mapTex.colorSpace = THREE.SRGBColorSpace;
  const frame = box(8.4, 4.9, 0.2, M(0x0e1116)); frame.position.set(0, 4.6, -7.05); scene.add(frame);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(8, 4.5), new THREE.MeshBasicMaterial({ map: mapTex })); scr.position.set(0, 4.6, -6.94); scene.add(scr);
  const glow = new THREE.PointLight(0x4fb4ff, 18, 14, 1.3); glow.position.set(0, 4.2, -5.5); scene.add(glow);
  // 赤い警告灯（両脇）
  for (const x of [-5, 5]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), glowM(0xff3030, 1.5)); l.position.set(x, 7.4, -7); scene.add(l); }
  // 机と端末
  const deskM = M(0x2b3138, { roughness: 0.5 }), monM = glowM(0x2fd0c0, 0.7);
  const monTex = canvasTex(256, 160, (g, w, h) => { g.fillStyle = '#062a28'; g.fillRect(0, 0, w, h); g.strokeStyle = '#3ff0d8'; g.lineWidth = 4; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(16, 24 + i * 22); g.lineTo(60 + (i * 53) % 170, 24 + i * 22); g.stroke(); } });
  for (const z of [-2.5, 0]) {
    const top = box(10, 0.1, 0.9, deskM); top.position.set(0, 1.45, z); scene.add(top);
    const front = box(10, 1.4, 0.08, deskM); front.position.set(0, 0.7, z - 0.4); scene.add(front);
    for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) {
      const mb = box(0.95, 0.62, 0.06, M(0x111418)); mb.position.set(x, 1.85, z - 0.25); scene.add(mb);
      const ms = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.54), new THREE.MeshBasicMaterial({ map: monTex, color: 0xffffff })); ms.position.set(x, 1.85, z - 0.215); scene.add(ms);
    }
  }
  // レーダー台（左）
  const radTex = new THREE.CanvasTexture(radar.canvas); radTex.colorSpace = THREE.SRGBColorSpace;
  const rad = new THREE.Group(); rad.position.set(-5.4, 0, -2.2); rad.rotation.y = 0.35; scene.add(rad);
  const rbase = box(2.0, 1.6, 1.2, deskM); rbase.position.y = 0.8; rad.add(rbase);
  const rhead = new THREE.Group(); rhead.position.set(0, 2.1, 0); rhead.rotation.x = -0.35; rad.add(rhead);
  const rbox = box(2.0, 2.0, 0.3, M(0x2d3a30)); rhead.add(rbox);
  const rscr = new THREE.Mesh(new THREE.CircleGeometry(0.85, 64), new THREE.MeshBasicMaterial({ map: radTex })); rscr.position.z = 0.16; rhead.add(rscr);
  const rbez = mesh(new THREE.TorusGeometry(0.87, 0.05, 8, 48), M(0x8a9a8e, { metalness: 0.6, roughness: 0.4 }), false); rbez.position.z = 0.17; rhead.add(rbez);
  // 隊員 12人（列1：5人、列2：5人、司令官と副官）
  const crew = [];
  const seated = (x, z) => { const f = makeFigure({ shirt: UNIFORM, cap: CAP }); f.stool.children[0].material = M(0x333a44); f.g.position.set(x, 0, z); f.g.rotation.y = Math.PI; scene.add(f.g); crew.push(f); return f; };
  let rep = null;
  for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) { const f = seated(x, -1.55); if (x === 0) rep = f; }
  for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) seated(x, 0.95);
  const cmd = makeFigure({ shirt: UNIFORM, cap: 0x1f2618, standing: true }); cmd.g.position.set(-0.9, 0, 3.4); cmd.g.rotation.y = Math.PI; scene.add(cmd.g); crew.push(cmd);
  const badge = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), M(0xf2c037, { metalness: 0.8, roughness: 0.3 }), false); badge.rotation.x = Math.PI / 2 - 0.55; badge.position.set(0, 0.2, 0.52); cmd.cap.add(badge);
  const aide = makeFigure({ shirt: UNIFORM, cap: CAP, standing: true }); aide.g.position.set(1.4, 0, 3.6); aide.g.rotation.y = Math.PI - 0.15; scene.add(aide.g); crew.push(aide);
  // 報告役のヘッドセット
  const hs = mesh(new THREE.TorusGeometry(0.58, 0.04, 6, 24, Math.PI), M(0x111111), false); hs.rotation.y = Math.PI / 2; rep.head.add(hs);
  const mic = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), M(0x111111), false); mic.rotation.set(0, 0, 1.2); mic.position.set(0.38, -0.25, 0.3); rep.head.add(mic);

  function update(t) {
    const kind = shotAt(t)[2];
    mapTex.needsUpdate = true; radTex.needsUpdate = true;
    // 表情：息をのむ（目 1.6、口 縦2倍）→ 目が横線
    const g = kind === 'opsFace' ? sstep(T.gaspAt, T.gaspAt + 0.15, t) : 0;
    for (const f of crew) {
      if (kind === 'opsFlat') { f.eyes.forEach(e => e.scale.set(1.5, 0.15, 1)); f.mouth.scale.set(1.2, 0.3, 0.4); }
      else { f.eyes.forEach(e => e.scale.setScalar(lerp(1, 1.6, g))); f.mouth.scale.set(1, lerp(0.5, 1.6, g), 0.4); }
      f.head.rotation.x = kind === 'opsFace' ? -0.08 * g : 0;
    }
    camera(t, kind);
  }
  function camera(t, kind) {
    const [a, b] = shotAt(t), k = sstep(a, b, t);
    cam.fov = 42;
    const set = (p, look, push) => { const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    if (kind === 'opsWide') set(V3(0, 5.2, 11.5), V3(0, 3.2, -4), 1.5);
    else if (kind === 'opsRep') set(V3(-2.4, 3.6, -6.6), V3(0, 2.6, -1.5), 0.5);
    else if (kind === 'radar') {
      rad.updateMatrixWorld(true);
      const c = rscr.getWorldPosition(V3()), n = V3(0, 0, 1).applyQuaternion(rscr.getWorldQuaternion(new THREE.Quaternion()));
      cam.position.copy(c).addScaledVector(n, lerp(4.3, 4.0, k)); cam.lookAt(c.clone().add(V3(0, -0.15, 0)));
    }
    else if (kind === 'opsFace') set(V3(0, 3.6, -6.6), V3(-0.5, 2.6, 2.5), 1.2);
    else set(V3(0, 3.6, -6.6), V3(-0.3, 2.6, 2.0), 0.5);
    cam.updateProjectionMatrix();
  }
  const anchors = {
    cmd: () => cmd.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)),
    rep: () => rep.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)),
    radar: () => rscr.getWorldPosition(V3()).add(V3(0, -1.25, 0.4)),
  };
  return { scene, cam, update, samples: t => (shotAt(t)[2] === 'radar' ? 8 : 4), bloom: t => (shotAt(t)[2] === 'radar' ? 0.5 : 0.4), anchors };
}

// ============ 滑走路と戦闘機 ============
function makeJet() {
  const g = new THREE.Group(), grey = M(0x7d8590, { metalness: 0.4, roughness: 0.45 }), dark = M(0x4d535c, { metalness: 0.4, roughness: 0.5 });
  const body = mesh(new THREE.CylinderGeometry(0.36, 0.4, 4, 20), grey); body.rotation.x = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.ConeGeometry(0.36, 1.5, 20), grey); nose.rotation.x = -Math.PI / 2; nose.position.z = -2.75; g.add(nose);
  const canopy = mesh(new THREE.SphereGeometry(0.3, 20, 12), M(0x10151c, { roughness: 0.1, metalness: 0.6 })); canopy.scale.set(0.9, 0.8, 2.4); canopy.position.set(0, 0.3, -1.3); g.add(canopy);
  const wing = new THREE.Shape(); wing.moveTo(0.3, -0.6); wing.lineTo(2.3, 1.2); wing.lineTo(2.3, 1.5); wing.lineTo(0.3, 1.6); wing.lineTo(-0.3, 1.6); wing.lineTo(-2.3, 1.5); wing.lineTo(-2.3, 1.2); wing.lineTo(-0.3, -0.6); wing.closePath();
  const wg = mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.08, bevelEnabled: false }), grey); wg.rotation.x = Math.PI / 2; wg.position.y = 0.04; g.add(wg);
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(1.1, 0); fin.lineTo(1.4, 1.1); fin.lineTo(1.0, 1.1); fin.closePath();
  for (const s of [1, -1]) { const f = mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.06, bevelEnabled: false }), dark); f.rotation.set(0, -Math.PI / 2, s * 0.25); f.position.set(s * 0.3, 0.2, 0.8); g.add(f); }
  const noz = mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.4, 20, 1, true), M(0x2a2c30, { side: THREE.DoubleSide })); noz.rotation.x = Math.PI / 2; noz.position.z = 2.15; g.add(noz);
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a2a).multiplyScalar(2.2), transparent: true, opacity: 0.9, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.6, 16, 1, true), flameM); flame.rotation.x = Math.PI / 2; flame.position.z = 3.1; g.add(flame);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), glowM(0xfff0c0, 2.5)); core.position.z = 2.3; g.add(core);
  return { g, flame };
}
function buildRunway(stage) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1533'); gr.addColorStop(0.45, '#33396b'); gr.addColorStop(0.62, '#c9714a'); gr.addColorStop(0.7, '#f0a060'); gr.addColorStop(1, '#2a1f25'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [-6, 6, -20], range: 20, env: 0.4 });
  const ground = mesh(new THREE.PlaneGeometry(600, 600), M(0x1b1e1a, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.z = -200; scene.add(ground);
  const strip = mesh(new THREE.PlaneGeometry(14, 400), M(0x2c2f33, { roughness: 0.85 }), false); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.01, -180); scene.add(strip);
  for (let z = 8; z > -380; z -= 8) { const d = mesh(new THREE.PlaneGeometry(0.3, 4), glowM(0xe8e8e8, 0.8), false); d.rotation.x = -Math.PI / 2; d.position.set(0, 0.02, z); scene.add(d); }
  const lampM = glowM(0xffd27a, 2.2);
  for (let z = 10; z > -380; z -= 4) for (const x of [-7.2, 7.2]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lampM); l.position.set(x, 0.12, z); scene.add(l); }
  for (const [x, s] of [[-60, 30], [-20, 22], [30, 35], [80, 28]]) { const h = mesh(new THREE.ConeGeometry(s * 1.6, s, 5), M(0x14161d, { roughness: 1 }), false); h.position.set(x, s / 2 - 2, -320); scene.add(h); }
  const jets = TL.T.jets.map((st, i) => { const j = makeJet(); j.x = [-2.4, 2.4, 0][i]; j.st = st; scene.add(j.g); return j; });
  function update(t) {
    for (const j of jets) {
      const tau = Math.max(0, t - j.st), lift = Math.max(0, tau - 0.9);
      j.g.position.set(j.x, 0.6 + 6 * lift * lift, 2 - 3 * tau - 12 * tau * tau);
      j.g.rotation.set(Math.min(0.4, Math.atan2(12 * lift, 3 + 24 * tau)), 0, 0);
      const on = t >= j.st - 0.3 ? 1 : 0.4;
      j.flame.scale.set(on, on * (1 + 0.15 * Math.sin(TAU * 13 * t + j.x)), on);
    }
    const k = sstep(T.runway, T.space, t);
    cam.position.set(0, 2.0, lerp(15, 13.5, k)); cam.lookAt(0, lerp(3, 6, k), -30);
  }
  return { scene, cam, update, samples: () => 16, bloom: () => 0.6, anchors: {} };
}

// ============ 宇宙と衛星 ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.35, sun: 2.0, pos: [10, 10, 6], range: 6, env: 0.4 });
  scene.add(makeStars(1500, 7, 150));
  const earth = makeEarth(V3(0.6, 0.6, 0.5).normalize()); earth.g.rotation.set(1.2, 0, 0.3); scene.add(earth.g);
  const sat = new THREE.Group(); sat.position.set(0, 13, 0); scene.add(sat);
  const inner = new THREE.Group(); sat.add(inner);
  const gold = M(0xd4a017, { metalness: 0.85, roughness: 0.3 });
  const bodyB = mesh(new RoundedBoxGeometry(1.2, 1.2, 1.6, 2, 0.06), gold); inner.add(bodyB);
  const panelT = canvasTex(256, 96, (g, w, h) => { g.fillStyle = '#1f3f9a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fb0ff'; g.lineWidth = 3; for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  for (const s of [1, -1]) {
    const strut = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.8, 8), M(0xcccccc)); strut.rotation.z = Math.PI / 2; strut.position.x = s * 1.0; inner.add(strut);
    const p = box(3, 0.05, 1.1, M(0xffffff, { map: panelT, metalness: 0.5, roughness: 0.3 })); p.position.x = s * 2.9; inner.add(p);
  }
  const dish = mesh(new THREE.SphereGeometry(0.6, 24, 12, 0, TAU, 0, 0.9), M(0xf0f0f0, { side: THREE.DoubleSide }), false); dish.rotation.x = Math.PI; dish.position.set(0, 1.25, 0); inner.add(dish);
  const dpole = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), M(0xcccccc)); dpole.position.y = 0.85; inner.add(dpole);
  const lens = mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.7, 24), M(0x1a1a1a, { roughness: 0.4 })); lens.rotation.x = Math.PI / 2; lens.position.z = 1.15; inner.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), M(0x2244aa, { roughness: 0.05, metalness: 0.9 })); glass.position.z = 1.51; inner.add(glass);
  function update(t) {
    const k = sstep(T.turn, T.turnEnd, t);
    inner.rotation.set(k * Math.PI / 2, 0.4 + 0.1 * t, 0, 'YXZ');
    inner.rotation.order = 'YXZ';
    const p = sstep(T.space, T.sat, t);
    cam.position.set(lerp(6.5, 5.6, p), 15, lerp(9.5, 8.6, p)); cam.lookAt(0, 12.3, 0);
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.35, anchors: {} };
}

// ============ 自前の表示（衛星の映像の枠） ============
function createHud() {
  const root = document.getElementById('ui');
  const el = document.createElement('div'); el.style.cssText = 'position:absolute;inset:0;opacity:0;pointer-events:none;';
  el.innerHTML = `
    <div style="position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(0,0,0,0.18) 0 3px,transparent 3px 7px);"></div>
    <div style="position:absolute;inset:0;background:rgba(60,255,120,0.08);"></div>
    ${[['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']].map(([h, v]) => `<div style="position:absolute;${h}:70px;${v}:${v === 'top' ? 480 : 260}px;width:120px;height:120px;border-${h}:10px solid #5dff8a;border-${v}:10px solid #5dff8a;"></div>`).join('')}
    <div style="position:absolute;left:490px;top:830px;width:100px;height:100px;"><div style="position:absolute;left:46px;top:0;width:8px;height:100px;background:#5dff8a"></div><div style="position:absolute;left:0;top:46px;width:100px;height:8px;background:#5dff8a"></div></div>
    <div class="rec" style="position:absolute;left:90px;top:620px;font:bold 52px 'Noto Sans CJK JP';color:#fff;"><span style="color:#ff3b3b">●</span> REC</div>`;
  root.appendChild(el);
  const rec = el.querySelector('.rec');
  return t => { const on = t >= T.sat && t < T.satEnd; el.style.opacity = on ? 1 : 0; rec.style.opacity = Math.sin(TAU * 1.5 * t) > -0.3 ? 1 : 0.2; };
}

export default function ({ ui }) {
  const stage = createStage(), map = makeMap(), radar = makeRadar();
  const bed = buildBedroom(stage), ops = buildOps(stage, map, radar), run = buildRunway(stage), space = buildSpace(stage);
  const hud = createHud();
  for (const e of ui.el.bubbles) { e.style.whiteSpace = 'pre-line'; e.style.lineHeight = '1.2'; }
  const sceneOf = k => (k.startsWith('ops') || k === 'radar' ? ops : k === 'runway' ? run : k === 'space' ? space : bed);
  function frame(t) {
    const kind = shotAt(t)[2], sc = sceneOf(kind);
    map.draw(t); radar.draw(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>蚊を1匹</b><br>倒す作戦', { to: T.title });
    ui.header(t, '蚊を1匹倒す作戦', { from: T.header });
    // 投入戦力
    let f = null; for (const x of TL.FORCE) if (t >= x[0]) f = x;
    if (f) ui.counter(t, { pill: '投入戦力', num: String(f[1]), unit: '人', popAt: f[0] });
    // 吹き出し
    if (sc === ops) {
      ui.bubble(t, TL.CMD, ops.anchors.cmd(), ops.cam, 0);
      ui.bubble(t, TL.REP, kind === 'radar' ? ops.anchors.radar() : ops.anchors.rep(), ops.cam, 1);
    } else if (kind === 'sat') ui.bubble(t, TL.CMD, bed.anchors.satTalk(), bed.cam, 0);
    // 吹き出しは上の数字と下の端にかからない範囲に収める
    for (const e of ui.el.bubbles) if (e.style.top) { e.style.top = clamp(parseFloat(e.style.top), 720, 1350) + 'px'; e.style.left = clamp(parseFloat(e.style.left), 340, 740) + 'px'; }
    hud(t);
    for (const c of TL.CUTS) ui.flash(t, c, { pre: 0.05, post: 0.15 });
    ui.flash(t, T.clap, { pre: 0.03, post: 0.5 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
