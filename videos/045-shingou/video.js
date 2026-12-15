// 045 歩行者信号の中の人
// 台本は script.md。時刻は timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, clamp, lerp, sstep } from '../../lib/util.js';
import { DUR, FPS, T, PRESS_HZ, blinkOut, lamp } from './timeline.js';

export const meta = { title: '歩行者信号の中の人', duration: DUR, fps: FPS };

const RED = 0xff2e2e, GREEN = 0x22e070;
const UP_Y = 6.65, LO_Y = 4.95;          // 外の灯の高さ
const LEDGE = 3.45;                       // 中の棚の上面
const WIN_UP = V3(0, 5.2, -2.97), WIN_LO = V3(0, 1.75, -2.97), WIN_R = 1.3;
const RED_WIN = V3(0, LEDGE, -2.35), RED_SEAT = V3(2.3, LEDGE - 0.75, -2.0), RED_SEAT_ST = V3(2.3, LEDGE, -2.0);
const GREEN_WIN = V3(0, 0, -2.3), GREEN_SEAT = V3(1.9, 0, 0.8), GREEN_SEAT_RY = 0.2;
const TABLE = V3(0.6, 0, 1.0), RUN_R = 1.32;

const inRange = (t, a, b) => t >= a && t < b;
const V = (a, b, k) => V3().lerpVectors(a, b, k);

// 信号の人の形（白で描き、材質の色で赤・緑にする）
function pictoTex(walking) {
  return canvasTex(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256); c.strokeStyle = c.fillStyle = '#ffffff'; c.lineCap = 'round'; c.lineJoin = 'round';
    const line = (w, pts) => { c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.stroke(); };
    if (!walking) {
      c.beginPath(); c.arc(128, 50, 25, 0, TAU); c.fill();
      line(46, [[128, 98], [128, 156]]);
      line(17, [[100, 96], [97, 160]]); line(17, [[156, 96], [159, 160]]);
      line(21, [[116, 160], [116, 232]]); line(21, [[140, 160], [140, 232]]);
    } else {
      c.beginPath(); c.arc(140, 46, 24, 0, TAU); c.fill();
      line(40, [[134, 94], [126, 148]]);
      line(17, [[136, 92], [166, 128], [178, 152]]); line(17, [[124, 94], [100, 126], [86, 152]]);
      line(21, [[128, 152], [150, 192], [176, 230]]); line(21, [[124, 152], [104, 192], [70, 222]]);
    }
  });
}

// 立ち姿の人物の脚を、太もも・すねの2段に付け替える（座る・歩く用。040 から写した）
function twoStepLegs(f, col) {
  const old = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  for (const o of old) f.inner.remove(o);
  const pants = M(col), shoe = M(col);
  return [-0.22, 0.22].map(x => {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, 0); f.inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 12), pants); th.position.y = -0.25; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.15, 0.22, 6, 12), pants); sh.position.y = -0.25; knee.add(sh);
    const ft = mesh(new THREE.BoxGeometry(0.26, 0.12, 0.42), shoe); ft.position.set(0, -0.44, 0.08); knee.add(ft);
    return { hip, knee };
  });
}

// 全身が光る人。湯のみと汗つき
function makeGlowMan(col) {
  const f = makeFigure({ standing: true, shirt: col, skin: col });
  const legs = twoStepLegs(f, col);
  f.inner.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.isMeshStandardMaterial) { o.material.emissive = new THREE.Color(col); o.material.emissiveIntensity = 0.45; o.material.roughness = 0.4; }
    else if (o.material.transparent) o.visible = false;   // ほおの丸
  });
  for (const e of f.eyes) e.scale.setScalar(1.25);
  const cup = new THREE.Group(); cup.position.set(0, -0.98, 0.14); f.armR.add(cup);
  const cm = mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.24, 20), M(0xe8e0d0, { roughness: 0.5 })); cup.add(cm);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.12, 20), M(0x7a9a3a)); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.1; cup.add(tea);
  const sweat = [[-0.42, 0.25], [0.45, 0.1], [0.2, 0.42]].map(([x, y]) => {
    const d = mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshStandardMaterial({ color: 0x9fdcff, emissive: 0x5fb8ff, emissiveIntensity: 0.6, roughness: 0.1 }), false);
    d.scale.set(1, 1.5, 1); f.head.add(d); return { d, x, y };
  });
  return { f, legs, cup, sweat };
}

// 姿勢をあてる。s = { p, ry, sit, amp, ph, freeze, armR, armL, spread, tilt, eyeY, mouth, hop, cup, sweat, t }
function pose(G, s) {
  const { f, legs } = G;
  f.g.position.copy(s.p); f.g.rotation.y = s.ry || 0;
  const sw = Math.sin(s.ph || 0), amp = s.amp || 0, sit = s.sit || 0, fr = s.freeze || 0;
  legs.forEach((l, k) => {
    const w = k ? -sw : sw;
    l.hip.rotation.x = -Math.PI / 2 * sit - 0.6 * w * amp + fr * (k ? 0.5 : -0.55);
    l.knee.rotation.x = Math.PI / 2 * sit + 0.8 * Math.max(0, w) * amp + fr * (k ? 0.6 : 0.05);
  });
  f.inner.position.y = (s.hop || 0) + 0.08 * Math.abs(sw) * amp;
  f.armR.rotation.x = s.armR ?? 0.6 * sw * amp; f.armL.rotation.x = s.armL ?? -0.6 * sw * amp;
  f.armR.rotation.z = s.spread || 0; f.armL.rotation.z = -(s.spread || 0);
  f.inner.rotation.z = s.tilt || 0; f.head.rotation.z = (s.tilt || 0) * 2.2;
  for (const e of f.eyes) e.scale.set(1.25, 1.25 * (s.eyeY ?? 1), 1.25);
  const mo = s.mouth ?? 1; f.mouth.scale.set(1 + 0.3 * (mo - 1), 0.5 * mo, 0.4);
  G.cup.scale.setScalar(s.cup ? 1 : 1e-4);
  const sv = s.sweat || 0;
  G.sweat.forEach(({ d, x, y }, i) => {
    const k = ((s.t || 0) * 1.6 + i / 3) % 1;
    d.position.set(x, y - 0.55 * k, 0.32); d.scale.set(sv, 1.5 * sv, sv);
  });
}

// ===================== 外（交差点） =====================
function buildOutside(stage) {
  const scene = new THREE.Scene();
  const sky = canvasTex(64, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5fa8f0'); g.addColorStop(0.7, '#b8dcff'); g.addColorStop(1, '#e8f2ff'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const skyN = canvasTex(64, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#070a1c'); g.addColorStop(0.7, '#17204a'); g.addColorStop(1, '#2a2f5a'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [6, 14, 10], range: 12, env: 0.5 });
  const hemi = scene.children.find(o => o.isHemisphereLight);

  const road = mesh(new THREE.PlaneGeometry(80, 40), M(0x3d4048, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0, 10); scene.add(road);
  for (let i = 0; i < 7; i++) { const b = mesh(new THREE.BoxGeometry(0.55, 0.02, 9), M(0xf2f2ee, { roughness: 0.8 }), false); b.position.set(-3 + i, 0.01, 6.0); scene.add(b); }
  const walk = mesh(new THREE.BoxGeometry(80, 0.3, 9), M(0xb9b4aa, { roughness: 0.9 }), false); walk.position.set(0, 0.15, -3.7); scene.add(walk);
  const curb = mesh(new THREE.BoxGeometry(80, 0.32, 0.3), M(0xd8d4cc), false); curb.position.set(0, 0.16, 0.85); scene.add(curb);

  // ビル（窓の絵。夜は窓が光る）
  const winT = canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x * 3 + y * 5) % 7 < 4 ? '#ffd98a' : '#3a3f55'; c.fillRect(18 + x * 60, 20 + y * 62, 42, 40); } });
  const bmats = [];
  for (const [x, w, h, col] of [[-11, 7, 15, 0xc9b9a3], [-4.5, 5.5, 20, 0x8f9fb3], [1.5, 6, 13, 0xd6cfc4], [8, 6.5, 18, 0xa3a9b8], [14.5, 6, 11, 0xbfae98]]) {
    const wt = winT.clone(); wt.needsUpdate = true; wt.repeat.set(w / 5, h / 8); wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    const m = M(col, { roughness: 0.8, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 0 }); bmats.push(m);
    const b = mesh(new THREE.BoxGeometry(w, h, 5), m, false); b.position.set(x, h / 2, -13); scene.add(b);
  }

  // 柱・信号の箱・灯
  const metal = M(0x8a8f98, { metalness: 0.6, roughness: 0.4 });
  const pole = mesh(new THREE.CylinderGeometry(0.13, 0.15, 7.6, 20), metal); pole.position.set(0, 3.8, 0); scene.add(pole);
  const box = mesh(new THREE.BoxGeometry(1.7, 3.4, 0.7), M(0x3c4148, { roughness: 0.5 })); box.position.set(0, 5.8, 0.3); scene.add(box);
  const arm1 = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.3), metal); arm1.position.set(0, 6.9, 0.05); scene.add(arm1);
  const lamps = [[UP_Y, false, RED], [LO_Y, true, GREEN]].map(([y, walking, col]) => {
    const g = new THREE.Group(); g.position.set(0, y, 0.66); scene.add(g);
    const face = mesh(new THREE.PlaneGeometry(1.42, 1.42), M(0x0c0d10, { roughness: 0.35 }), false); g.add(face);
    const rim = mesh(new THREE.BoxGeometry(1.5, 0.08, 0.55), M(0x2c3036)); rim.position.set(0, 0.74, 0.26); g.add(rim);
    for (const sx of [-1, 1]) { const s = mesh(new THREE.BoxGeometry(0.06, 1.48, 0.42), M(0x2c3036)); s.position.set(sx * 0.74, 0.02, 0.2); g.add(s); }
    const pm = new THREE.MeshBasicMaterial({ map: pictoTex(walking), transparent: true, toneMapped: false });
    const picto = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), pm); picto.position.z = 0.01; g.add(picto);
    const glow = new THREE.PointLight(col, 0, 6, 2); glow.position.set(0, 0, 0.6); g.add(glow);
    return { picto, pm, glow, col: new THREE.Color(col) };
  });

  // 押しボタン箱
  const btnT = canvasTex(256, 384, (c, w, h) => {
    c.fillStyle = '#f2c230'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1b'; c.textAlign = 'center';
    c.font = 'bold 54px "Noto Sans CJK JP"'; c.fillText('おして', w / 2, 90); c.fillText('ください', w / 2, 160);
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, 270, 70, 0, TAU); c.fill();
  });
  const btnBox = mesh(new THREE.BoxGeometry(0.62, 0.9, 0.26), [M(0xf2c230), M(0xf2c230), M(0xf2c230), M(0xf2c230), M(0xffffff, { map: btnT, roughness: 0.5 }), M(0xf2c230)]);
  btnBox.position.set(0.08, 2.45, 0.24); btnBox.rotation.y = 0.35; scene.add(btnBox);
  const btn = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), new THREE.MeshStandardMaterial({ color: 0xe02020, emissive: 0xff2020, emissiveIntensity: 0 }));
  btn.rotation.x = Math.PI / 2; btn.position.set(0, -0.13, 0.15); btnBox.add(btn);

  // 押す人
  const man = makeFigure({ standing: true, shirt: 0x2f7df6, cap: 0xf26b1d }); man.g.position.set(0.85, 0.3, 1.55); man.g.rotation.y = -2.75; scene.add(man.g);

  // 街灯（夜だけ光る）
  const sl = mesh(new THREE.CylinderGeometry(0.1, 0.12, 8, 12), metal); sl.position.set(-5.5, 4, -0.5); scene.add(sl);
  const slh = mesh(new THREE.BoxGeometry(1.2, 0.2, 0.5), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 0 })); slh.position.set(-5.0, 8, -0.5); scene.add(slh);
  const slL = new THREE.PointLight(0xffe0a0, 0, 18, 1.5); slL.position.set(-4.8, 7.5, 0.5); scene.add(slL);

  const shots = [
    { a: 0, b: T.zoom0, p: V3(2.6, 3.6, 8.5), l: V3(0, 5.4, 0), f: 42 },
    { a: T.out1, b: T.in1, p: V3(1.6, 5.4, 4.8), l: V3(0, 5.75, 0), f: 45 },
    { a: T.out2, b: T.in2, p: V3(-1.4, 5.3, 4.8), l: V3(0, 5.75, 0), f: 45 },
    { a: T.btn0, b: T.alarm0, p: V3(2.8, 3.0, 5.4), l: V3(0.2, 3.9, 0), f: 60 },
    { a: T.night, b: T.inNight, p: V3(3.0, 2.6, 12), l: V3(0, 4.0, 0), f: 50 },
    { a: T.outEnd, b: DUR, p: V3(1.0, 5.9, 4.6), l: V3(0, 5.8, 0), f: 45 },
  ];

  function update(t) {
    const night = t >= T.night ? 1 : 0;
    scene.background = night ? skyN : sky;
    hemi.intensity = night ? 0.18 : 0.6; sun.intensity = night ? 0.12 : 1.6;
    for (const m of bmats) m.emissiveIntensity = night ? 0.9 : 0;
    slh.material.emissiveIntensity = night ? 2 : 0; slL.intensity = night ? 40 : 0;
    const L = lamp(t), on = [L.red, L.green];
    lamps.forEach((lp, i) => {
      const k = on[i];
      lp.pm.color.setRGB(0.16, 0.16, 0.16).lerp(lp.col.clone().multiplyScalar(1.7), k);
      lp.glow.intensity = 6 * k;
    });
    lamps[0].picto.rotation.z = t >= T.outEnd ? 0.2 * sstep(T.outEnd, T.outEnd + 0.5, t) + 0.2 * (t < T.outEnd + 0.5 ? 0 : 0) : 0;
    if (t >= T.outEnd) lamps[0].picto.rotation.z = 0.2;
    // 押す人（昼の 13.5〜17.0 だけ）
    const manOn = inRange(t, T.btn0, T.night);
    man.g.scale.setScalar(manOn ? 1 : 1e-4);
    const pressing = inRange(t, T.press0, T.press1);
    const pz = pressing ? 0.5 - 0.5 * Math.cos(TAU * PRESS_HZ * (t - T.press0)) : 0;
    man.armR.rotation.x = manOn ? lerp(-0.3, -1.25 - 0.35 * pz, sstep(T.btn0, T.press0, t)) : 0;
    man.armL.rotation.x = -0.2;
    for (const e of man.eyes) e.scale.set(1, pressing ? 1.4 : 1, 1);
    btn.material.emissiveIntensity = pressing ? 1.5 * pz : 0;

    // カメラ
    let sh = shots[0];
    for (const s of shots) if (t >= s.a - 1e-6) sh = s;
    if (t < T.in) {
      const k = sstep(T.zoom0, T.in, t);
      cam.fov = lerp(42, 40, k);
      cam.position.lerpVectors(V3(2.6, 3.6, 8.5), V3(0, UP_Y, 2.1), k * k * (1.4 - 0.4 * k));
      cam.lookAt(V(V3(0, 5.4, 0), V3(0, UP_Y, 0), k));
      cam.position.lerp(V3(0, UP_Y, 2.1), 0);
      if (t < T.zoom0) { const kk = sstep(0, T.zoom0, t); cam.position.copy(V(V3(2.6, 3.6, 8.5), V3(2.4, 3.8, 8.0), kk)); cam.lookAt(0, 5.4, 0); }
    } else {
      const k = sstep(sh.a, sh.b, t);
      cam.fov = sh.f; cam.position.copy(sh.l).add(sh.p.clone().sub(sh.l).multiplyScalar(1 - 0.05 * k)); cam.lookAt(sh.l);
    }
    cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => inRange(t, T.press0, T.press1) || inRange(t, T.zoom0, T.in) ? 10 : 4, bloom: () => 0.55, anchors: {} };
}

// ===================== 中（信号の箱の中の楽屋） =====================
function buildInside(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a1410);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 100);
  const sun = lights(scene, stage, { amb: 0.55, sun: 0.9, pos: [3, 14, 12], range: 7, env: 0.55 });
  const hemi = scene.children.find(o => o.isHemisphereLight);

  // 部屋
  const floorT = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#b98a5a' : '#ad7f51'; c.fillRect(0, i * h / 8, w, h / 8); c.fillStyle = 'rgba(60,35,15,.35)'; c.fillRect(0, i * h / 8, w, 3); c.fillRect(((i * 197) % w), i * h / 8, 3, h / 8); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(6.8, 14), M(0xffffff, { map: floorT, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 4; scene.add(floor);
  const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#f1e4cc'; c.fillRect(0, 0, w, h); c.fillStyle = '#e8d8ba'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h); }, [4, 3]);
  const wallM = M(0xffffff, { map: wallT, roughness: 0.9 });
  const back = mesh(new THREE.PlaneGeometry(6.8, 7.4), wallM, false); back.position.set(0, 3.7, -3); scene.add(back);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(14, 7.4), wallM, false); w.position.set(3.4 * s, 3.7, 4); w.rotation.y = -s * Math.PI / 2; scene.add(w); }
  const ceil = mesh(new THREE.PlaneGeometry(6.8, 14), M(0xe6dccb, { roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 7.4, 4); scene.add(ceil);
  const skirt = mesh(new THREE.BoxGeometry(6.8, 0.2, 0.05), M(0x6b4a2e), false); skirt.position.set(0, 0.1, -2.97); scene.add(skirt);

  // 窓（丸い枠＋光る板）
  const wins = [[WIN_UP, RED, 0xff6a5a], [WIN_LO, GREEN, 0x4dffa0]].map(([p, col, lens]) => {
    const ring = mesh(new THREE.TorusGeometry(WIN_R + 0.1, 0.14, 16, 64), M(0x2c2f36, { metalness: 0.5, roughness: 0.4 }), false); ring.position.copy(p).setZ(-2.9); scene.add(ring);
    const lm = new THREE.MeshStandardMaterial({ color: 0x15161a, emissive: lens, emissiveIntensity: 0, roughness: 0.3 });
    const d = new THREE.Mesh(new THREE.CircleGeometry(WIN_R, 64), lm); d.position.copy(p); scene.add(d);
    const pl = new THREE.PointLight(col, 0, 9, 1.6); pl.position.copy(p).setZ(-2.2); scene.add(pl);
    return { lm, pl };
  });

  // 棚（2階）とはしご
  const wood = M(0x8a6440, { roughness: 0.7 });
  const ledge = mesh(new THREE.BoxGeometry(6.8, 0.2, 1.4), wood); ledge.position.set(0, LEDGE - 0.1, -2.3); scene.add(ledge);
  const lad = new THREE.Group(); lad.position.set(-2.6, 0, -1.45); scene.add(lad);
  for (const x of [-0.38, 0.38]) { const r = mesh(new THREE.BoxGeometry(0.1, 4.4, 0.1), M(0xa07850)); r.position.set(x, 2.2, 0); lad.add(r); }
  for (let i = 0; i < 8; i++) { const r = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.76, 8), M(0xa07850)); r.rotation.z = Math.PI / 2; r.position.set(0, 0.45 + i * 0.5, 0); lad.add(r); }

  // 座布団（赤の人の席）、いす・ちゃぶ台（緑の人の席）
  const cush = mesh(new RoundedBox(1.0, 0.15, 1.0), M(0x7a3fa0, { roughness: 0.9 })); cush.position.set(RED_SEAT.x, LEDGE + 0.075, -2.05); scene.add(cush);
  const chair = new THREE.Group(); chair.position.copy(GREEN_SEAT); chair.rotation.y = GREEN_SEAT_RY; scene.add(chair);
  const seat = mesh(new THREE.BoxGeometry(1.0, 0.12, 1.0), M(0x5a4a3a)); seat.position.y = 0.78; chair.add(seat);
  const backr = mesh(new THREE.BoxGeometry(1.0, 1.0, 0.12), M(0x5a4a3a)); backr.position.set(0, 1.3, -0.5); chair.add(backr);
  for (const [x, z] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]]) { const l = mesh(new THREE.BoxGeometry(0.08, 0.74, 0.08), M(0x3e3226)); l.position.set(x, 0.37, z); chair.add(l); }
  const table = new THREE.Group(); table.position.copy(TABLE); scene.add(table);
  const top = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 32), M(0x6b4a2e, { roughness: 0.5 })); top.position.y = 0.62; table.add(top);
  const tl = mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.6, 12), M(0x4a321f)); tl.position.y = 0.3; table.add(tl);
  const pot = mesh(new THREE.SphereGeometry(0.2, 18, 12), M(0x3d6b52, { roughness: 0.3 })); pot.scale.y = 0.85; pot.position.set(-0.15, 0.82, 0.05); table.add(pot);
  const spout = mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.2, 8), M(0x3d6b52)); spout.rotation.z = 1.0; spout.position.set(0.08, 0.86, 0.05); table.add(spout);
  const yun = mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.2, 16), M(0xe8e0d0)); yun.position.set(0.25, 0.76, 0.2); table.add(yun);

  // 楽屋の鏡（電球つき）
  const mir = new THREE.Group(); mir.position.set(3.37, 2.0, 0.6); mir.rotation.y = -Math.PI / 2; scene.add(mir);
  const mf = mesh(new THREE.BoxGeometry(2.2, 1.6, 0.06), M(0x3a2e24)); mir.add(mf);
  const mg = mesh(new THREE.PlaneGeometry(1.9, 1.3), M(0xcfe0ea, { metalness: 0.8, roughness: 0.08 }), false); mg.position.z = 0.04; mir.add(mg);
  const bulbM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe6a8, emissiveIntensity: 1.6 });
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), bulbM); b.position.set(-0.9 + i * 0.36, 0.86, 0.05); mir.add(b); }
  // 壁の札（楽屋らしさ。文字なしの和紙）
  const ps = mesh(new THREE.PlaneGeometry(0.8, 1.2), M(0xfaf3e0), false); ps.position.set(-3.38, 2.0, 0.8); ps.rotation.y = Math.PI / 2; scene.add(ps);

  // 天井の電灯（昼）と回転灯（警報）
  const lampM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 1.4 });
  const ceilLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.18, 24), lampM); ceilLamp.position.set(0.6, 7.3, 1.5); scene.add(ceilLamp);
  const roomL = new THREE.PointLight(0xfff0d8, 30, 16, 1.2); roomL.position.set(0.6, 6.6, 1.5); scene.add(roomL);
  const beacon = new THREE.Group(); beacon.position.set(-1.2, 7.4, 0.6); scene.add(beacon);
  const bbase = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.12, 20), M(0x333333), false); bbase.position.y = -0.06; beacon.add(bbase);
  const bdomeM = new THREE.MeshStandardMaterial({ color: 0xff3030, emissive: 0xff1010, emissiveIntensity: 0.3, transparent: true, opacity: 0.9 });
  const bdome = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 12, 0, TAU, 0, Math.PI / 2), bdomeM); bdome.rotation.x = Math.PI; bdome.position.y = -0.1; beacon.add(bdome);
  const alarmL = new THREE.PointLight(0xff2020, 0, 14, 1.2); alarmL.position.set(-1.2, 6.5, 1.0); scene.add(alarmL);

  // 2人と毛布
  const red = makeGlowMan(RED), green = makeGlowMan(GREEN); scene.add(red.f.g, green.f.g);
  const blanketT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ffd84a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(80,170,255,.55)'; for (let i = 0; i < 4; i++) { c.fillRect(i * 64 + 16, 0, 26, h); c.fillRect(0, i * 64 + 16, w, 26); } });
  const blanket = mesh(new RoundedBox(1.6, 1.9, 0.08), M(0xffffff, { map: blanketT, roughness: 0.95 })); scene.add(blanket);

  // ---- 赤の人の状態 ----
  function redState(t) {
    const base = { t, p: RED_WIN.clone(), ry: Math.PI, armR: 0, armL: 0 };
    if (t < T.swap1) return base;
    if (t < T.swap1End) { const k = sstep(T.swap1, T.swap1End, t); return { t, p: V(RED_WIN, RED_SEAT_ST, k), ry: lerp(Math.PI, Math.PI / 2, sstep(T.swap1, T.swap1 + 0.15, t)), amp: 1, ph: TAU * 3 * t }; }
    const sitting = (a) => { const k = sstep(a, a + 0.2, t), dr = 0.5 - 0.5 * Math.cos(TAU * (t - a) / 2.4); return { t, p: V(RED_SEAT_ST, RED_SEAT, k), ry: lerp(Math.PI / 2, 0, k), sit: k, cup: true, armR: lerp(-0.5, -2.0, dr * k), armL: -0.4 * k, eyeY: lerp(1, 0.35, dr * k) }; };
    if (t < T.blinkEnd) return sitting(T.swap1End);
    if (t < T.back2) { const k = sstep(T.blinkEnd, T.back2, t); return { t, p: V(RED_SEAT_ST, RED_WIN, k), ry: -Math.PI / 2, amp: 1.2, ph: TAU * 4 * t, eyeY: 1.5, mouth: 2 }; }
    if (t < T.alarm0) return base;
    if (t < T.swap3) {
      const ph = TAU * 0.9 * (t - T.alarm0), x = 2.0 * Math.sin(ph), v = Math.cos(ph);
      return { t, p: V3(x, LEDGE, -2.25), ry: Math.PI / 2 * clamp(v * 3, -1, 1), amp: 1.3, ph: TAU * 4 * t, armR: -2.6 + 0.5 * Math.sin(TAU * 4 * t), armL: -2.6 - 0.5 * Math.sin(TAU * 4 * t), spread: 0.4, eyeY: 1.6, mouth: 2.6 };
    }
    if (t < T.night) {
      const x0 = 2.0 * Math.sin(TAU * 0.9 * (T.swap3 - T.alarm0)), k = sstep(T.swap3, T.green3 - 0.1, t);
      if (t < T.green3 - 0.1) return { t, p: V3(lerp(x0, RED_SEAT_ST.x, k), LEDGE, lerp(-2.25, RED_SEAT_ST.z, k)), ry: Math.PI / 2, amp: 1.2, ph: TAU * 4 * t, eyeY: 1.5, mouth: 2 };
      const s = sitting(T.green3 - 0.1); s.mouth = 1.6; return s;
    }
    // 夜：立ったまま寝る
    const tilt = 0.06 + 0.06 * sstep(T.inNight, T.outEnd, t) + 0.015 * Math.sin(TAU * 0.5 * t);
    return { t, p: RED_WIN.clone(), ry: Math.PI, armR: 0, armL: 0, tilt, eyeY: 0.12, mouth: 0.8 + 0.4 * (0.5 + 0.5 * Math.sin(TAU * 0.5 * t)) };
  }
  // ---- 緑の人の状態 ----
  const WIN_POSE = (t, x = 0, extra = {}) => ({ t, p: GREEN_WIN.clone().add(V3(x, 0, 0)), ry: -Math.PI / 2, freeze: 1, armR: -0.7, armL: 0.6, ...extra });
  const runPos = t => { const a = Math.atan2(GREEN_SEAT.z - TABLE.z, GREEN_SEAT.x - TABLE.x) + TAU * 0.85 * (t - T.alarm0); return { p: V3(TABLE.x + RUN_R * Math.cos(a), 0, TABLE.z + RUN_R * Math.sin(a)), ry: Math.atan2(-Math.sin(a), Math.cos(a)) }; };
  function greenState(t) {
    const seated = (a) => { const dr = 0.5 - 0.5 * Math.cos(TAU * (t - a) / 2.0); return { t, p: GREEN_SEAT.clone(), ry: GREEN_SEAT_RY, sit: 1, cup: true, armR: lerp(-0.5, -2.0, dr), armL: -0.4, eyeY: lerp(1, 0.3, dr) }; };
    if (t < T.swap1) return seated(0);
    if (t < T.run1) { const k = sstep(T.swap1, T.run1, t); return { t, p: GREEN_SEAT.clone(), ry: GREEN_SEAT_RY, sit: 1 - k, hop: 0.3 * Math.sin(Math.PI * k), eyeY: 1.6, mouth: 2.2, armR: -1.5 * k, armL: -1.5 * k }; }
    if (t < T.swap1End) {
      const k = sstep(T.run1, T.swap1End, t), mid = V3(1.4, 0, -1.2);
      const p = k < 0.5 ? V(GREEN_SEAT, mid, k * 2) : V(mid, GREEN_WIN, k * 2 - 1);
      const dir = k < 0.5 ? mid.clone().sub(GREEN_SEAT) : GREEN_WIN.clone().sub(mid);
      return { t, p, ry: Math.atan2(dir.x, dir.z), amp: 1.4, ph: TAU * 4 * t, eyeY: 1.6, mouth: 2.2 };
    }
    if (t < T.blink0) return WIN_POSE(t);
    if (t < T.blinkEnd) {
      const o = blinkOut(t), e = sstep(T.blink0, T.blink0 + 1.0, t);
      const hop = 0.25 * Math.abs(Math.sin(2 * Math.PI * 2 * (t - T.blink0)));
      return WIN_POSE(t, 1.7 * o, { hop, sweat: e, mouth: 1 + 1.6 * e * (0.6 + 0.4 * Math.sin(TAU * 4 * t)), eyeY: lerp(1, 0.55, e), tilt: 0.04 * Math.sin(TAU * 2 * t) * e });
    }
    if (t < T.btn0 - 0.1) {
      const k = sstep(T.blinkEnd, T.btn0 - 0.25, t), from = GREEN_WIN.clone().add(V3(1.7 * blinkOut(T.blinkEnd - 1e-3), 0, 0));
      const dir = GREEN_SEAT.clone().sub(from);
      return { t, p: V(from, GREEN_SEAT, k), ry: k < 0.95 ? Math.atan2(dir.x, dir.z) : GREEN_SEAT_RY, amp: 1 - sstep(0.85, 1, k), ph: TAU * 3.5 * t, sit: sstep(0.8, 1, k), sweat: 1, mouth: 2, eyeY: 0.5 };
    }
    if (t < T.alarm0) return { ...seated(T.btn0), sweat: 1 };
    if (t < T.swap3) { const r = runPos(t); return { t, p: r.p, ry: r.ry, amp: 1.4, ph: TAU * 4.5 * t, armR: -2.7 + 0.5 * Math.sin(TAU * 4 * t), armL: -2.7 - 0.5 * Math.sin(TAU * 4 * t), spread: 0.4, eyeY: 1.6, mouth: 2.6, sweat: 1 }; }
    if (t < T.green3) { const r = runPos(T.swap3), k = sstep(T.swap3, T.green3, t), dir = GREEN_WIN.clone().sub(r.p); return { t, p: V(r.p, GREEN_WIN, k), ry: k < 0.9 ? Math.atan2(dir.x, dir.z) : -Math.PI / 2, amp: 1.4 * (1 - sstep(0.85, 1, k)), ph: TAU * 4.5 * t, freeze: sstep(0.85, 1, k), sweat: 1, eyeY: 1.5, mouth: 2.2 }; }
    if (t < T.night) return WIN_POSE(t, 0, { sweat: 1, mouth: 1.8 });
    // 夜：毛布を持って、はしごを上り、棚を歩いて、かける
    const L0 = V3(-2.6, 0, -0.95), L1 = V3(-2.6, LEDGE, -0.95), L2 = V3(-2.6, LEDGE, -2.2), L3 = V3(-1.15, LEDGE, -2.2);
    if (t < T.climb1 - 0.1) { const k = sstep(T.inNight, T.climb1 - 0.1, t); return { t, p: V(L0, L1, k), ry: Math.PI, armR: -2.6 + 0.5 * Math.sin(TAU * 3 * t), armL: -2.6 - 0.5 * Math.sin(TAU * 3 * t), amp: 0.6, ph: TAU * 3 * t }; }
    if (t < T.climb1) { const k = sstep(T.climb1 - 0.1, T.climb1, t); return { t, p: V(L1, L2, k), ry: Math.PI / 2, armR: -1.3, armL: -1.3 }; }
    if (t < T.walk1) { const k = sstep(T.climb1, T.walk1, t); return { t, p: V(L2, L3, k), ry: Math.PI / 2, amp: 0.7, ph: TAU * 2.5 * t, armR: -1.3, armL: -1.3 }; }
    const k = sstep(T.walk1, T.drape1, t);
    return { t, p: L3.clone(), ry: Math.PI / 2 + 0.25 * k, armR: lerp(-1.3, -2.4, Math.sin(Math.PI * k)) * (1 - 0.6 * sstep(0.8, 1, k)), armL: lerp(-1.3, -2.4, Math.sin(Math.PI * k)) * (1 - 0.6 * sstep(0.8, 1, k)), eyeY: lerp(1, 0.6, sstep(T.drape1, T.drape1 + 0.4, t)) };
  }

  // カメラ
  const MAIN = { p: V3(3.0, 3.4, 6.4), l: V3(0.5, 3.1, -1.6), f: 52 };
  const shots = [
    { a: T.in, b: T.out1, ...MAIN },
    { a: T.in1, b: T.blink0, ...MAIN },
    { a: T.blink0, b: T.out2, p: V3(2.2, 2.3, 3.6), l: V3(0.7, 1.8, -2.2), f: 50 },
    { a: T.in2, b: T.blinkEnd, p: V3(2.2, 2.3, 3.6), l: V3(0.7, 1.8, -2.2), f: 50 },
    { a: T.blinkEnd, b: T.btn0, ...MAIN },
    { a: T.alarm0, b: T.night, p: V3(3.4, 3.6, 7.2), l: V3(0.5, 3.0, -1.2), f: 56 },
    { a: T.inNight, b: T.outEnd, p: V3(2.4, 4.6, 4.6), l: V3(-0.9, 4.2, -2.2), f: 52 },
  ];

  function update(t) {
    const night = t >= T.night ? 1 : 0;
    const alarm = inRange(t, T.alarm0, T.swap3 + 0.2) ? 1 : 0;
    const pulse = alarm * (0.5 + 0.5 * Math.sin(TAU * 2.5 * t));
    hemi.intensity = night ? 0.3 : 0.55; hemi.color.setHex(night ? 0x8090c0 : 0xffffff);
    sun.intensity = night ? 0.1 : 0.9;
    roomL.intensity = night ? 0 : 30 * (1 - 0.5 * alarm); lampM.emissiveIntensity = night ? 0.05 : 1.4;
    bulbM.emissiveIntensity = night ? 0.1 : 1.6;
    alarmL.intensity = 60 * pulse; bdomeM.emissiveIntensity = 0.3 + 3 * pulse; beacon.rotation.y = TAU * 2 * t;
    const L = lamp(t), on = [L.red, L.green];
    wins.forEach((w, i) => { w.lm.emissiveIntensity = 0.04 + 1.8 * on[i]; w.pl.intensity = (night ? 18 : 12) * on[i]; });

    pose(red, redState(t)); pose(green, greenState(t));

    // 毛布
    if (t < T.inNight) blanket.scale.setScalar(1e-4);
    else {
      red.f.g.updateMatrixWorld(true); green.f.g.updateMatrixWorld(true);
      const carryP = green.f.inner.localToWorld(V3(0, 1.75, 0.62)), carryQ = green.f.inner.getWorldQuaternion(new THREE.Quaternion());
      const onP = red.f.inner.localToWorld(V3(0, 1.72, -0.6)), onQ = red.f.inner.getWorldQuaternion(new THREE.Quaternion());
      const k = sstep(T.walk1 + 0.1, T.drape1, t);
      blanket.position.lerpVectors(carryP, onP, k); blanket.position.y += 0.5 * Math.sin(Math.PI * k);
      blanket.quaternion.copy(carryQ).slerp(onQ, k);
      blanket.scale.set(lerp(0.55, 1, k), lerp(0.5, 1, k), 1);
    }

    // カメラ（場面の中で 5% 寄る）
    let sh = shots[0];
    for (const s of shots) if (t >= s.a - 1e-6) sh = s;
    const k = sstep(sh.a, sh.b, t);
    cam.fov = sh.f; cam.updateProjectionMatrix();
    cam.position.copy(sh.l).add(sh.p.clone().sub(sh.l).multiplyScalar(1 - 0.05 * k)); cam.lookAt(sh.l);
  }
  const anchors = { red: () => red.f.head.getWorldPosition(V3()).add(V3(0.2, 1.0, 0)) };
  const fast = t => (inRange(t, T.swap1, T.swap1End) || inRange(t, T.blink0, T.btn0) || inRange(t, T.alarm0, T.green3) ? 12 : 4);
  return { scene, cam, update, samples: fast, bloom: t => (t >= T.night ? 0.6 : 0.4), anchors };
}

// RoundedBoxGeometry の短縮
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
function RoundedBox(w, h, d) { return new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.45); }

export default function ({ ui }) {
  const stage = createStage(), out = buildOutside(stage), inn = buildInside(stage);
  const isOut = t => t < T.in || inRange(t, T.out1, T.in1) || inRange(t, T.out2, T.in2) || inRange(t, T.btn0, T.alarm0) || inRange(t, T.night, T.inNight) || t >= T.outEnd;
  function frame(t) {
    const tq = Math.floor(t * FPS + 1e-4) / FPS;   // コマの先頭で場面を選ぶ
    const sc = isOut(tq) ? out : inn;
    stage.draw(sc, t, FPS);
    ui.title(t, '歩行者信号の<br><b>中の人</b>', { from: 0, to: T.titleEnd });
    ui.header(t, '歩行者信号の中の人', { from: T.header, to: DUR });
    const cd = (list, end) => {
      for (let i = list.length - 1; i >= 0; i--) if (t >= list[i] && t < end) { ui.counter(t, { pill: '交代まで', num: String(3 - i), unit: '秒', popAt: list[i] }); return; }
    };
    cd(T.cd1, T.swap1); cd(T.cd2, T.swap3);
    ui.stamp(t, [[T.stampBlink, '点滅は反復横とび', 1.8]]);
    if (!isOut(tq)) ui.bubble(t, [[T.inNight + 0.2, T.outEnd, 'zzz']], inn.anchors.red(), inn.cam);
    ui.flash(t, T.in, { pre: 0.12, post: 0.3 });
    ui.fade(t, T.night, 0.3);
    ui.fade(t, DUR, 0.4);
  }
  return { frame };
}
