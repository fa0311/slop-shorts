// 026 全人類が同時にジャンプしたら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '全人類が同時にジャンプしたら？', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT, COUNT_T } = TL;

const SKIN = 0xf1c9a5, SHIRTS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0x6b7280];
const PARKAS = [0xe5484d, 0xff7a1a, 0xf5b301];
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

// 秒読み中の画面のゆれ（1秒に15回より遅い揺れだけを重ねる）。0→1 の強さ
const tension = t => (t >= COUNT_T[0] && t < CUT.jump ? lerp(0.15, 1, sstep(COUNT_T[0], CUT.jump, t)) : 0);
const shakeXY = t => [Math.sin(TAU * 7.3 * t) + 0.6 * Math.sin(TAU * 11.1 * t + 1), Math.sin(TAU * 6.1 * t + 2) + 0.6 * Math.sin(TAU * 9.7 * t)];

// ============ 人の群れ（頭・胴・腕・手・もも・すね・靴の InstancedMesh） ============
// 足元が原点。L はももとすねの長さ。立った姿で腰の高さは 2L+0.1
const L = 0.46;
function makeCrowd(n, seed, shirts = SHIRTS) {
  const g = new THREE.Group(), r = rng(seed);
  const parts = {
    body: [new THREE.CapsuleGeometry(0.5, 0.6, 6, 16), M(0xffffff), 1],
    head: [new THREE.SphereGeometry(0.54, 20, 14), M(SKIN, { roughness: 0.7 }), 1],
    eye: [new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1b1b1b }), 2],
    arm: [new THREE.CapsuleGeometry(0.13, 0.6, 4, 10), M(0xffffff), 2],
    hand: [new THREE.SphereGeometry(0.16, 10, 8), M(SKIN), 2],
    leg: [new THREE.CapsuleGeometry(0.16, 0.3, 4, 10), M(0x2b3140), 4],
    shoe: [new THREE.BoxGeometry(0.3, 0.14, 0.46), M(0x1e1e22), 2],
  };
  const im = {};
  for (const [k, [geo, mat, per]] of Object.entries(parts)) {
    const m = new THREE.InstancedMesh(geo, mat, n * per); m.castShadow = k !== 'eye'; m.receiveShadow = true; m.frustumCulled = false; g.add(m); im[k] = m;
  }
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.setHex(shirts[Math.floor(r() * shirts.length)]); im.body.setColorAt(i, c); im.arm.setColorAt(2 * i, c); im.arm.setColorAt(2 * i + 1, c); }
  const Hd = new THREE.Matrix4(), B = new THREE.Matrix4(), Hp = new THREE.Matrix4(), X = new THREE.Matrix4(), Y = new THREE.Matrix4(), Tm = new THREE.Matrix4(), Rm = new THREE.Matrix4();
  const Qy = new THREE.Quaternion(), S = V3(), P = V3(), UP = V3(0, 1, 0);
  const tr = (m, x, y, z) => m.multiply(Tm.makeTranslation(x, y, z));
  const rx = (m, a) => m.multiply(Rm.makeRotationX(a));
  return {
    g, n,
    setCount(k) { for (const [key, m] of Object.entries(im)) m.count = k * parts[key][2]; },
    // pose: th/sh = [左, 右] のもも・すねの前への角度（鉛直から）、lean 前かがみ、arm 腕の角度（正で後ろ）
    set(i, x, lift, z, yaw, s, pose) {
      const { th, sh, lean = 0, arm = 0 } = pose;
      const hip = Math.max(...[0, 1].map(k => L * (Math.cos(th[k]) + Math.cos(sh[k])))) + 0.1;
      B.compose(P.set(x, lift, z), Qy.setFromAxisAngle(UP, yaw), S.setScalar(s));
      Hp.copy(B); tr(Hp, 0, hip, 0); rx(Hp, lean);
      im.body.setMatrixAt(i, tr(X.copy(Hp), 0, 0.55, 0));
      tr(Hd.copy(Hp), 0, 1.53, 0); im.head.setMatrixAt(i, Hd);
      for (let k = 0; k < 2; k++) {
        const sd = k ? 1 : -1;
        im.eye.setMatrixAt(2 * i + k, tr(Y.copy(Hd), sd * 0.2, 0.07, 0.49));
        tr(Y.copy(Hp), sd * 0.6, 0.98, 0); rx(Y, arm); Y.multiply(Rm.makeRotationZ(sd * 0.08));
        im.hand.setMatrixAt(2 * i + k, tr(X.copy(Y), 0, -0.86, 0));
        im.arm.setMatrixAt(2 * i + k, tr(Y, 0, -0.42, 0));
        tr(X.copy(Hp).copy(B), sd * 0.22, hip, 0); rx(X, -th[k]);
        Y.copy(X); im.leg.setMatrixAt(4 * i + 2 * k, tr(Y, 0, -L / 2, 0));
        tr(X, 0, -L, 0); rx(X, th[k] - sh[k]);
        Y.copy(X); im.leg.setMatrixAt(4 * i + 2 * k + 1, tr(Y, 0, -L / 2, 0));
        tr(X, 0, -L, 0); rx(X, sh[k]); tr(X, 0, -0.03, 0.08);
        im.shoe.setMatrixAt(2 * i + k, X);
      }
    },
    flush() { for (const m of Object.values(im)) m.instanceMatrix.needsUpdate = true; },
  };
}
// 姿勢
const STAND = { th: [0, 0], sh: [0, 0], lean: 0, arm: 0 };
const crouchPose = (c, armUp = 0) => ({ th: [1.05 * c, 1.05 * c], sh: [-0.9 * c, -0.9 * c], lean: 0.45 * c, arm: 0.9 * c - 2.7 * armUp });
const walkPose = ph => { const a = 0.45 * Math.sin(ph); return { th: [a, -a], sh: [a - 0.15 * Math.max(0, Math.sin(ph)), -a - 0.15 * Math.max(0, -Math.sin(ph))], lean: 0.05, arm: -0.5 * Math.sin(ph) }; };

// 時刻 t の構えの強さ（人ごとにずらす）
const crouchAt = (t, d) => sstep(CUT.crouch + d, CUT.crouchEnd + d * 0.5, t);

// ============ ペンギン ============
function makePenguin() {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const black = M(0x1c1f26, { roughness: 0.6 }), white = M(0xf4f4f0, { roughness: 0.7 }), orange = M(0xff9a1f);
  const body = mesh(new THREE.CapsuleGeometry(0.55, 0.7, 8, 20), black); body.position.y = 0.95; body.scale.set(1, 1, 0.85); inner.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.5, 20, 14), white); belly.scale.set(0.9, 1.35, 0.6); belly.position.set(0, 0.85, 0.2); inner.add(belly);
  const head = mesh(new THREE.SphereGeometry(0.42, 20, 14), black); head.position.y = 1.85; inner.add(head);
  for (const x of [-0.17, 0.17]) {
    const pat = mesh(new THREE.SphereGeometry(0.15, 12, 8), white, false); pat.position.set(x, 1.9, 0.3); pat.scale.set(1, 1, 0.5); inner.add(pat);
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(x, 1.92, 0.39); inner.add(e);
    const foot = mesh(new THREE.BoxGeometry(0.25, 0.08, 0.35), orange); foot.position.set(x * 1.3, 0.04, 0.2); g.add(foot);
  }
  const beak = mesh(new THREE.ConeGeometry(0.1, 0.32, 10), orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, 1.78, 0.48); inner.add(beak);
  const wings = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * 0.55, 1.35, 0); inner.add(p); const w = mesh(new THREE.CapsuleGeometry(0.1, 0.6, 4, 8), black); w.position.y = -0.4; w.scale.set(1, 1, 2); p.add(w); return { p, sd }; });
  return { g, inner, wings };
}

// ============ 屋外（交差点・砂漠・雪山） ============
function buildWorld(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141b2e);
  scene.fog = new THREE.Fog(0x141b2e, 60, 220);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 600);
  const sun = lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [8, 18, 14], range: 18, env: 0.3 });
  const hemi = scene.children.find(o => o.isHemisphereLight);

  // ---- 交差点 ----
  const city = new THREE.Group(); scene.add(city);
  const asphalt = mesh(new THREE.PlaneGeometry(300, 300), M(0x30343b, { roughness: 1 }), false); asphalt.rotation.x = -Math.PI / 2; city.add(asphalt);
  const lineM = M(0xe8e8e8, { roughness: 0.9 });
  for (const [cx, cz, along] of [[0, 10.5, 'x'], [0, -18.5, 'x'], [-14.5, -4, 'z'], [14.5, -4, 'z']]) {
    for (let k = -6; k <= 6; k++) {
      const st = mesh(new THREE.BoxGeometry(along === 'x' ? 0.55 : 3.2, 0.02, along === 'x' ? 3.2 : 0.55), lineM, false);
      st.position.set(cx + (along === 'x' ? k * 1.1 : 0), 0.01, cz + (along === 'z' ? k * 1.1 : 0)); city.add(st);
    }
  }
  // 歩道
  const walkM = M(0x8d8f94, { roughness: 1 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(60, 0.2, 60), walkM, false); w.position.set(sx * 47, 0.1, -4 + sz * 51); city.add(w); }
  // ビル（窓が光る）
  const facade = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a5260'; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) c.fillRect(6 + x * 14, 6 + y * 15, 9, 9); }, [2, 4]);
  const winMask = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) if ((x * 7 + y * 3) % 5) c.fillRect(6 + x * 14, 6 + y * 15, 9, 9); }, [2, 4]);
  const bldM = M(0x9aa3b0, { map: facade, emissive: 0xffd98a, emissiveMap: winMask, emissiveIntensity: 1.0, roughness: 0.8 });
  const br = rng(7);
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) for (const zz of [-1, 1]) {
    const h = 14 + br() * 18, b = mesh(new THREE.BoxGeometry(10, h, 10), bldM); b.position.set(sx * (24 + k * 12), h / 2, zz > 0 ? 22 + br() * 4 : -30 - br() * 6); city.add(b);
  }
  for (let k = -3; k <= 3; k++) { const h = 20 + br() * 22, b = mesh(new THREE.BoxGeometry(11, h, 10), bldM); b.position.set(k * 12, h / 2, -45 - br() * 8); city.add(b); }
  // 大きな画面（ビルの壁）
  const screenM = glowM(0x5aa9ff, 0.9);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), screenM); scr.position.set(-12, 20, -39.9); city.add(scr);
  // 歩行者信号
  const sig = new THREE.Group(); sig.position.set(-4.2, 0, 9); city.add(sig);
  const pole = mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.2, 10), M(0x6b6f76, { metalness: 0.5 })); pole.position.y = 2.1; sig.add(pole);
  const box = mesh(new THREE.BoxGeometry(0.8, 1.6, 0.4), M(0x2a2d33)); box.position.y = 4.6; sig.add(box);
  const manTex = (col, walking) => canvasTex(128, 128, (c, w) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, w, w); c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.arc(64, 26, 13, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(64, 44); c.lineTo(64, 80); c.stroke();
    c.beginPath(); if (walking) { c.moveTo(64, 80); c.lineTo(44, 114); c.moveTo(64, 80); c.lineTo(86, 112); c.moveTo(64, 52); c.lineTo(40, 72); c.moveTo(64, 52); c.lineTo(88, 66); } else { c.moveTo(56, 80); c.lineTo(56, 116); c.moveTo(72, 80); c.lineTo(72, 116); c.moveTo(58, 50); c.lineTo(42, 84); c.moveTo(70, 50); c.lineTo(86, 84); } c.stroke();
  });
  const redM = new THREE.MeshBasicMaterial({ map: manTex('#ff3b30', false) }), greenM = new THREE.MeshBasicMaterial({ map: manTex('#2bdc6a', true) });
  const redP = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), redM); redP.position.set(0, 4.98, 0.21); sig.add(redP);
  const greenP = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), greenM); greenP.position.set(0, 4.22, 0.21); sig.add(greenP);
  const crowd = makeCrowd(360, 11); scene.add(crowd.g);
  const cr = rng(12), cp = [];
  for (let ix = 0; ix < 19; ix++) for (let iz = 0; iz < 19; iz++) cp.push({ x: -11.7 + ix * 1.3 + (cr() - 0.5) * 0.4, z: -15.4 + iz * 1.3 + (cr() - 0.5) * 0.4 });
  cp.length = 360;
  for (const p of cp) { p.yaw = (cr() - 0.5) * 0.6; p.s = 0.92 + cr() * 0.12; p.d = cr() * 0.4; p.w = cr() * 0.6; p.dir = Math.floor(cr() * 4); p.ph = cr() * TAU; }

  // ---- 砂漠 ----
  const desert = new THREE.Group(); scene.add(desert);
  const sand = mesh(new THREE.PlaneGeometry(600, 600), M(0xb8925a, { roughness: 1 }), false); sand.rotation.x = -Math.PI / 2; desert.add(sand);
  const pyrM = M(0xc9a36b, { roughness: 0.95, flatShading: true });
  for (const [x, z, rr, h] of [[6, -70, 28, 26], [-34, -90, 16, 15], [44, -110, 20, 18]]) { const p = mesh(new THREE.ConeGeometry(rr, h, 4), pyrM); p.rotation.y = Math.PI / 4; p.position.set(x, h / 2, z); desert.add(p); }
  const dr = rng(21), dp = Array.from({ length: 160 }, (_, i) => ({ x: -8 + (i % 16) * 1.07 + (dr() - 0.5) * 0.5, z: -10 + Math.floor(i / 16) * 1.6 + (dr() - 0.5) * 0.5, yaw: (dr() - 0.5) * 0.6, s: 0.92 + dr() * 0.12, d: dr() * 0.3 }));

  // ---- 雪山の基地 ----
  const snow = new THREE.Group(); scene.add(snow);
  const snowG = mesh(new THREE.PlaneGeometry(600, 600), M(0xc8d3e0, { roughness: 1 }), false); snowG.rotation.x = -Math.PI / 2; snow.add(snowG);
  const mtM = M(0xdfe7f0, { roughness: 1, flatShading: true });
  for (const [x, z, rr, h] of [[-30, -90, 34, 40], [20, -110, 40, 52], [60, -80, 26, 30]]) { const m = mesh(new THREE.ConeGeometry(rr, h, 7), mtM); m.position.set(x, h / 2, z); snow.add(m); }
  const baseM = M(0xe0662b, { roughness: 0.6 });
  const base = mesh(new THREE.BoxGeometry(8, 3, 5), baseM); base.position.set(-6, 1.5, -14); snow.add(base);
  const dome = mesh(new THREE.SphereGeometry(2.2, 24, 12, 0, TAU, 0, Math.PI / 2), M(0xeeeeee, { roughness: 0.4 })); dome.position.set(-2.5, 3, -14); snow.add(dome);
  for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.7), glowM(0xffd98a, 1.3)); w.position.set(-9 + k * 1.8, 1.9, -11.49); snow.add(w); }
  const ant = mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 8), M(0x999999)); ant.position.set(-8.5, 5, -14); snow.add(ant);
  const pens = Array.from({ length: 12 }, (_, i) => { const p = makePenguin(); p.g.position.set(1 + (i % 4) * 1.9, 0, -4 + Math.floor(i / 4) * 2.6 + (i % 2) * 0.5); p.g.rotation.y = -0.2; snow.add(p.g); return p; });
  const sp = Array.from({ length: 30 }, (_, i) => ({ x: -9 + (i % 6) * 1.5 + 0.3 * ((i / 6 | 0) % 2), z: -5 + Math.floor(i / 6) * 1.8, yaw: 0.2, s: 0.95, d: 0 }));
  const parka = makeCrowd(30, 33, PARKAS); snow.add(parka.g);

  const camLook = V3();
  function update(t) {
    const mode = t < CUT.desert ? 'city' : t < CUT.snow ? 'desert' : t < CUT.jump ? 'snow' : 'city';
    city.visible = mode === 'city'; desert.visible = mode === 'desert'; snow.visible = mode === 'snow';
    const bright = sstep(CUT.cross2 - 0.01, CUT.cross2, t);
    // 光：秒読みは暗く、13秒からは昼の明るさ
    let bg, amb, sunI, sunC, fogFar;
    if (mode === 'desert') { bg = 0x2b2140; amb = 0.35; sunI = 1.1; sunC = 0xffb070; fogFar = 300; }
    else if (mode === 'snow') { bg = 0x1f2c48; amb = 0.35; sunI = 0.9; sunC = 0xbcd0ff; fogFar = 300; }
    else { bg = bright ? 0x9fd0ff : 0x141b2e; amb = bright ? 0.6 : 0.28; sunI = bright ? 1.5 : 0.7; sunC = bright ? 0xfff2dd : 0x9fb4ff; fogFar = 220; }
    scene.background.setHex(bg); scene.fog.color.setHex(bg); scene.fog.far = fogFar;
    hemi.intensity = amb; sun.intensity = sunI; sun.color.setHex(sunC);
    bldM.emissiveIntensity = bright ? 0.0 : 1.0; bldM.color.setHex(bright ? 0x9aa3b0 : 0x4a5262);
    scene.environmentIntensity = mode === 'city' && !bright ? 0.08 : 0.3;
    screenM.color.setHex(bright ? 0x9ac8f0 : 0x5aa9ff);
    const green = t >= CUT.green;
    redM.color.setScalar(green ? 0.15 : 1.4); greenM.color.setScalar(green ? 1.4 : 0.15);

    // 群れ
    if (mode === 'city') {
      crowd.setCount(360);
      cp.forEach((p, i) => {
        let lift = 0, pose = STAND, x = p.x, z = p.z, yaw = p.yaw;
        if (t < CUT.jump) {
          const c = crouchAt(t, p.d), tr = 0.02 * Math.sin(TAU * (3.1 * t + p.ph)) * c * tension(t) * 3;
          pose = crouchPose(c + tr);
        } else if (t < CUT.land) {
          const tau = t - CUT.jump, k = clamp(tau / 0.25), e = 1 - k; // 跳ぶ瞬間に脚を伸ばす
          lift = TL.JUMP_H * Math.sin(Math.PI * clamp(tau / (2 * TL.JUMP_UP)));
          pose = crouchPose(e, sstep(0, 0.4, tau) * (1 - sstep(1.6, 2.0, tau)));
          const land = sstep(1.7, 2.0, tau); pose.th = [0.25 * land, 0.25 * land]; pose.sh = [-0.25 * land + 0.0, -0.25 * land];
          if (tau < 0.25) pose = crouchPose(e);
        } else if (t < CUT.cross2) {
          const tau = t - CUT.land; pose = crouchPose(0.8 * (1 - sstep(0.2, 0.5, tau)));
        } else {
          const tw = Math.max(0, t - CUT.walk - p.w), dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]], [dx, dz] = dirs[p.dir];
          if (tw > 0) {
            const k = sstep(0, 0.4, tw), dist = 1.2 * Math.max(0, tw - 0.2);
            x += dx * dist; z += dz * dist; yaw = lerp(p.yaw, Math.atan2(dx, dz), k);
            pose = walkPose(TAU * 1.6 * tw + p.ph); for (const key of ['th', 'sh']) pose[key] = pose[key].map(v => v * k); pose.arm *= k;
            lift = 0.05 * k * Math.abs(Math.sin(TAU * 1.6 * tw + p.ph));
          } else pose = { ...STAND, arm: 0.05 * Math.sin(TAU * 0.5 * t + p.ph) };
        }
        crowd.set(i, x, lift, z, yaw, p.s, pose);
      });
    } else if (mode === 'desert') {
      crowd.setCount(160);
      dp.forEach((p, i) => crowd.set(i, p.x, 0, p.z, p.yaw, p.s, crouchPose(1 + 0.04 * Math.sin(TAU * (3 * t + i * 0.37)))));
    } else crowd.setCount(0);
    crowd.flush();
    if (mode === 'snow') {
      parka.setCount(30);
      sp.forEach((p, i) => parka.set(i, p.x, 0, p.z, p.yaw, p.s, crouchPose(1 + 0.04 * Math.sin(TAU * (3 * t + i * 0.37)))));
      parka.flush();
      pens.forEach((p, i) => { const w = 1 + 0.03 * Math.sin(TAU * (3 * t + i * 0.5)); p.inner.scale.set(1.05, 0.85 * w, 1); p.inner.rotation.x = 0.15; for (const wg of p.wings) wg.p.rotation.set(0.7, 0, wg.sd * 0.25); });
    }

    // カメラ
    const ten = tension(t), [sx, sy] = shakeXY(t);
    if (mode === 'desert') { cam.fov = 50; cam.position.set(0, 5, 20 - 0.6 * sstep(CUT.desert, CUT.snow, t)); camLook.set(0, 4, -20); }
    else if (mode === 'snow') { cam.fov = 50; cam.position.set(0, 4, 16 - 0.6 * sstep(CUT.snow, CUT.earth1, t)); camLook.set(0, 2, -4); }
    else if (t < CUT.jump) { cam.fov = 50; cam.position.set(0, 6.5, 21 - 1.0 * sstep(0, CUT.desert, t)); camLook.set(0, 1.2, 0); }
    else if (t < CUT.cross2) { cam.fov = 50; cam.position.set(0, 1.4, 17.5 - 0.6 * sstep(CUT.jump, CUT.earth2, t)); camLook.set(0, 3.2, 0); }
    else { cam.fov = 50; cam.position.set(0, 6.5, 21 * (1 - 0.04 * sstep(CUT.cross2, CUT.room2, t))); camLook.set(0, 1.2, 0); }
    // 着地のゆれ
    const landShake = t >= CUT.land && t < CUT.land + 0.4 ? 0.25 * (1 - (t - CUT.land) / 0.4) : 0;
    const a = 0.12 * ten + landShake;
    cam.position.x += a * sx; cam.position.y += a * sy;
    cam.updateProjectionMatrix(); cam.lookAt(camLook);
  }
  const samples = t => (t >= CUT.land - 0.1 && t < CUT.land + 0.4 ? 16 : 8);
  return { scene, cam, update, samples, bloom: t => (t < CUT.cross2 ? 0.45 : 0.2) };
}

// ============ 宇宙 ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 6000);
  const stars = makeStars(2600, 4, 2500); scene.add(stars);
  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const earth = makeEarth(V3(0.8, 0.35, 0.5).normalize()); scene.add(earth.g);
  earth.g.rotation.set(0.35, 0, 0.1);
  function update(t) {
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = 2.2 + 0.03 * t;
    stars.rotation.set(0.1, 0.03 * t, 0.012 * t);
    let d;
    if (t < CUT.jump) d = lerp(52, 49, sstep(CUT.earth1, CUT.room1, t));
    else d = 52 * (1 - 0.04 * sstep(CUT.earth2, CUT.cross2, t));
    cam.position.set(0, 0, d);
    const a = 0.25 * tension(t), [sx, sy] = shakeXY(t);
    cam.position.x += a * sx; cam.position.y += a * sy;
    cam.lookAt(0, -3.5, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.4 };
}

// ============ 主人公の部屋 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a1a24);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 200);
  const sun = lights(scene, stage, { amb: 0.45, sun: 1.0, pos: [4, 9, 8], range: 6, env: 0.3 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const lamp = new THREE.PointLight(0xffc27a, 6, 12, 1.5); lamp.position.set(-2.6, 2.4, -1.2); scene.add(lamp);
  // 床（木目）と壁
  const wood = canvasTex(256, 256, (c, w, h) => { const r = rng(5); for (let i = 0; i < 8; i++) { c.fillStyle = ['#b07a46', '#a56f3e', '#ba8450'][i % 3]; c.fillRect(0, i * 32, w, 32); c.fillStyle = 'rgba(60,30,10,0.35)'; c.fillRect(0, i * 32, w, 2); c.fillRect(Math.floor(r() * w), i * 32, 2, 32); } }, [6, 6]);
  const floor = mesh(new THREE.PlaneGeometry(14, 14), M(0xffffff, { map: wood, roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0xe9e1d3, { roughness: 0.95 });
  const wall = mesh(new THREE.PlaneGeometry(14, 8), wallM, false); wall.position.set(0, 4, -3.5); scene.add(wall);
  const wallL = mesh(new THREE.PlaneGeometry(14, 8), wallM, false); wallL.position.set(-4.5, 4, 3.5); wallL.rotation.y = Math.PI / 2; scene.add(wallL);
  // 窓（夜空と月）
  const winT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#0d1530'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff6cf'; c.beginPath(); c.arc(180, 70, 30, 0, TAU); c.fill(); const r = rng(9); c.fillStyle = '#fff'; for (let i = 0; i < 30; i++) c.fillRect(r() * w, r() * h, 2, 2); });
  const winM = new THREE.MeshBasicMaterial({ map: winT });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), winM); win.position.set(1.8, 3.6, -3.48); scene.add(win);
  const frameM = M(0xffffff);
  for (const [w, h, x, y] of [[2.6, 0.12, 1.8, 4.6], [2.6, 0.12, 1.8, 2.6], [0.12, 2.1, 0.55, 3.6], [0.12, 2.1, 3.05, 3.6], [0.08, 2.0, 1.8, 3.6]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.06), frameM, false); f.position.set(x, y, -3.45); scene.add(f); }
  // ベッド
  const bed = mesh(new THREE.BoxGeometry(2.6, 0.7, 4.2), M(0x6d4c35)); bed.position.set(-3.0, 0.35, -1.2); scene.add(bed);
  const sheet = mesh(new THREE.BoxGeometry(2.5, 0.25, 4.1), M(0x9db7e0, { roughness: 0.9 })); sheet.position.set(-3.0, 0.82, -1.2); scene.add(sheet);
  const pillow = mesh(new THREE.BoxGeometry(1.4, 0.25, 0.7), M(0xf7f7f7)); pillow.position.set(-3.0, 1.05, -2.8); scene.add(pillow);
  // 電気スタンド
  const lampBase = mesh(new THREE.CylinderGeometry(0.06, 0.25, 1.6, 12), M(0x555555)); lampBase.position.set(-2.6, 0.8, -3.0); scene.add(lampBase);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 0.5, 20, 1, true), glowM(0xffd9a0, 1.2)); shade.position.set(-2.6, 1.8, -3.0); scene.add(shade);
  // 低いテーブル
  const tblM = M(0xa0703c, { roughness: 0.55 });
  const table = new THREE.Group(); table.position.set(1.2, 0, 1.05); scene.add(table);
  const top = mesh(new THREE.BoxGeometry(2.0, 0.1, 1.2), tblM); top.position.y = 0.75; table.add(top);
  for (const [x, z] of [[-0.9, -0.5], [0.9, -0.5], [-0.9, 0.5], [0.9, 0.5]]) { const lg = mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), tblM); lg.position.set(x, 0.35, z); table.add(lg); }
  const mug = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 16), M(0xe5484d)); mug.position.set(0.5, 0.91, 0.1); table.add(mug);
  // 衝撃の線
  const hitM = glowM(0xffe033, 1.6), hit = new THREE.Group(); hit.position.set(0.34, 0.1, 0.47); scene.add(hit);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, ln = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.02), hitM); ln.position.set(0.18 * Math.cos(a), 0.18 * Math.sin(a), 0.0); ln.rotation.z = a - Math.PI / 2; hit.add(ln); }
  hit.lookAt(1.9, 0.5, 0.15);

  // 主人公（パジャマ）。脚は自前で、もも・すね・素足・指
  const PJ = 0x8fc3ff;
  const stripes = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#8fc3ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; for (let x = 0; x < w; x += 16) c.fillRect(x, 0, 6, h); });
  const pjM = M(0xffffff, { map: stripes, roughness: 0.9 });
  const hero = makeFigure({ shirt: PJ }); hero.stool.visible = false; scene.add(hero.g);
  hero.g.traverse(o => { if (o.isMesh && o.material.color && o.material.color.getHex() === PJ) o.material = pjM; });
  const skinM = M(SKIN, { roughness: 0.7 }), toeRed = M(SKIN, { roughness: 0.7 });
  const legs = [-1, 1].map(sd => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.22, 1.02, 0); hero.inner.add(hip);
    const thigh = mesh(new THREE.CapsuleGeometry(0.17, 0.3, 6, 12), pjM); thigh.position.y = -L / 2; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -L; hip.add(knee);
    const shin = mesh(new THREE.CapsuleGeometry(0.15, 0.32, 6, 12), pjM); shin.position.y = -L / 2; knee.add(shin);
    const ankle = new THREE.Group(); ankle.position.y = -L; knee.add(ankle);
    const foot = mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 12), skinM); foot.rotation.x = Math.PI / 2; foot.scale.set(1.15, 1, 0.7); foot.position.set(0, -0.03, 0.1); ankle.add(foot);
    let pinky = null;
    // 指5本（親指が内側、小指が外側）
    for (let k = 0; k < 5; k++) {
      const big = k === 0, r = big ? 0.055 : 0.04 - k * 0.003, ox = -sd * 0.07 + sd * k * 0.04;
      const toe = mesh(new THREE.SphereGeometry(r, 12, 8), k === 4 && sd === 1 ? toeRed : skinM); toe.position.set(ox, -0.07, 0.3 - k * 0.012); ankle.add(toe);
      if (k === 4 && sd === 1) pinky = toe;
    }
    return { hip, knee, ankle, pinky };
  });
  const pinky = legs[1].pinky;
  // th/sh: 鉛直からの前への角度
  const setLeg = (lg, th, sh) => { lg.hip.rotation.x = -th; lg.knee.rotation.x = -(sh - th); lg.ankle.rotation.x = sh; };
  const camLook = V3();
  function update(t) {
    const after = t >= CUT.room2;
    hemi.intensity = after ? 0.6 : 0.4; sun.intensity = after ? 1.3 : 0.8;
    scene.background.setHex(after ? 0x2a2a36 : 0x15151e);
    // 初期化
    hero.g.position.set(0, 0, 0); hero.inner.position.set(0, 0, 0); hero.inner.rotation.set(0, 0, 0);
    for (const e of hero.eyes) e.scale.set(1, 1, 1); hero.mouth.scale.set(1, 0.5, 0.4);
    hero.armL.rotation.set(0, 0, -0.08); hero.armR.rotation.set(0, 0, 0.08);
    pinky.scale.setScalar(1); toeRed.color.setHex(SKIN); hit.scale.setScalar(0);
    let th = [0, 0], sh = [0, 0];
    if (!after) {
      // 構える
      const c = sstep(CUT.room1, CUT.room1 + 0.4, t), a = 1.05 * c + 0.03 * Math.sin(TAU * 3 * t);
      th = [a, a]; sh = [-0.86 * a, -0.86 * a];
      hero.inner.rotation.x = 0.15 * c;
      hero.armL.rotation.x = hero.armR.rotation.x = 0.9 * c;
      for (const e of hero.eyes) e.scale.set(1, 0.6, 1);
    } else if (t < CUT.wide) {
      // 大写し：上から降りて、小指が脚に当たる
      const k = sstep(CUT.room2, CUT.stub, t), hitk = t >= CUT.stub ? 1 : 0;
      hero.g.position.y = 0.5 * (1 - k); hero.g.position.z = 0.14 + 0.06 * k;
      const tau = t - CUT.stub;
      if (hitk) { pinky.scale.setScalar(lerp(1, 1.6, sstep(0, 0.4, tau))); toeRed.color.setHex(0xff3b30); hit.scale.setScalar(tau < 0.5 ? 1 + 0.6 * tau : 0); }
    } else {
      // ぴょんぴょん：左足（x−）で跳び、右足（小指）を後ろに上げる
      const tau = t - CUT.wide, hop = Math.abs(Math.sin(Math.PI * 2.5 * tau));
      hero.g.position.set(0.1 * Math.sin(Math.PI * 1.25 * tau), 0.35 * hop, 0);
      th = [0.15 * (1 - hop), 1.2]; sh = [-0.15 * (1 - hop), 0.2];
      hero.inner.rotation.z = 0.12 * Math.sin(Math.PI * 1.25 * tau);
      hero.armR.rotation.set(-0.9, 0, -0.1); hero.armL.rotation.set(-0.3, 0, -1.1);
      for (const e of hero.eyes) e.scale.set(1.3, 0.2, 1); hero.mouth.scale.set(1.6, 2.5, 0.5);
      pinky.scale.setScalar(1.6); toeRed.color.setHex(0xff3b30);
    }
    const hipH = Math.max(L * (Math.cos(th[0]) + Math.cos(sh[0])), L * (Math.cos(th[1]) + Math.cos(sh[1]))) + 0.1;
    hero.inner.position.y += hipH - 1.02;
    setLeg(legs[0], th[0], sh[0]); setLeg(legs[1], th[1], sh[1]);
    // カメラ
    if (!after) { cam.fov = 45; cam.position.set(3.6, 2.2, 7.6 - 0.4 * sstep(CUT.room1, CUT.jump, t)); camLook.set(0.6, 1.3, 0); const a = 0.12 * tension(t), [sx, sy] = shakeXY(t); cam.position.x += a * sx; cam.position.y += a * sy; }
    else if (t < CUT.wide) { cam.fov = 40; cam.position.set(1.9, 0.5, 0.15); camLook.set(0.3, 0.15, 0.4); const k = sstep(CUT.room2, CUT.wide, t); cam.position.lerp(camLook, 0.1 * k); if (t >= CUT.stub && t < CUT.stub + 0.3) cam.position.y += 0.02 * Math.sin(TAU * 9 * t); }
    else { cam.fov = 45; cam.position.set(0.6, 3.2, 10.5 - 0.5 * sstep(CUT.wide, TL.DUR, t)); camLook.set(0.6, 2.4, 0); }
    cam.updateProjectionMatrix(); cam.lookAt(camLook);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0.3, 0.9, 0)) };
  return { scene, cam, update, samples: t => (t >= CUT.wide ? 12 : 8), bloom: () => 0.3, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const world = buildWorld(stage), space = buildSpace(stage), room = buildRoom(stage);
  const pick = t => (t < CUT.earth1 ? world : t < CUT.room1 ? space : t < CUT.jump ? room : t < CUT.earth2 ? world : t < CUT.cross2 ? space : t < CUT.room2 ? world : room);
  const numEl = ui.el.counter.querySelector('.num');
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>全人類が同時に</b><br>ジャンプしたら？', TL.TITLE);
    ui.header(t, TL.HEADER.text, TL.HEADER);
    if (t >= TL.COUNTER_A.from && t < TL.COUNTER_A.to) {
      let k = 0; COUNT_T.forEach((c, i) => { if (t >= c) k = i; });
      ui.counter(t, { pill: 'ジャンプまで', num: String(5 - k), color: k === 5 ? '#ff5a3c' : '#ffe033', popAt: COUNT_T[k] });
    }
    if (t >= TL.COUNTER_B.from && t < TL.COUNTER_B.to) {
      ui.counter(t, { pill: '地球が動いた距離', label: '原子の幅の', num: '100分の1', popAt: TL.COUNTER_B.from });
      numEl.style.fontSize = '120px';
    }
    if (t >= TL.COUNTER_C.from && t < TL.COUNTER_C.to) ui.counter(t, { pill: '被害', label: '小指', num: '1', unit: '本', color: '#ff5a3c', popAt: TL.COUNTER_C.from });
    ui.stamp(t, TL.STAMPS);
    if (sc === room) ui.bubble(t, TL.BUB, room.anchors.hero(), room.cam, 0);
    for (const [at, half] of TL.FADES) ui.fade(t, at, half);
  }
  return { frame };
}
