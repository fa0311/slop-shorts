// 102 3秒ルールにビデオ判定が入った
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '3秒ルールにビデオ判定が入った', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T } = TL;
const FONT = '"Noto Sans CJK JP", sans-serif';
const KR = 0.2; // からあげの半径
const ease = (a, b, t) => sstep(a, b, t);

// ---------- からあげ：凸凹の球を重ね、衣の粒を散らす ----------
function makeKaraage(seed = 22) {
  const g = new THREE.Group(), r = rng(seed);
  const c0 = new THREE.Color(0xc07a30), c1 = new THREE.Color(0x8a4b16);
  const lumps = [[0, 0, 0, 0.12], [0.09, 0.02, 0.04, 0.09], [-0.08, 0.01, 0.05, 0.09], [0.02, 0.04, -0.09, 0.09], [-0.05, 0.08, -0.03, 0.08], [0.06, 0.08, 0.03, 0.07], [-0.02, -0.02, 0.1, 0.08]];
  for (const [x, y, z, s] of lumps) {
    const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, ph = r() * 10;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const d = 1 + 0.16 * Math.sin(vx * 7 + ph) * Math.sin(vy * 6 + ph * 2) * Math.sin(vz * 8 + ph * 3) + 0.07 * Math.sin(vx * 19 + vy * 17 + vz * 13 + ph);
      p.setXYZ(i, vx * d, vy * d * 0.85, vz * d);
    }
    geo.computeVertexNormals();
    const m = mesh(geo, M(c0.clone().lerp(c1, r()), { roughness: 0.8 })); m.scale.setScalar(s); m.position.set(x, y, z); g.add(m);
  }
  // 衣の粒
  const bm = M(0xd9a050, { roughness: 0.9 });
  for (let i = 0; i < 40; i++) {
    const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u), rad = 0.13 + r() * 0.04;
    const b = mesh(new THREE.IcosahedronGeometry(0.014 + r() * 0.012, 0), bm, false); b.position.set(s * Math.cos(a) * rad, u * rad * 0.85 + 0.02, s * Math.sin(a) * rad); g.add(b);
  }
  const o = new THREE.Group(); g.scale.setScalar(1.25); o.add(g); return o;
}

// ---------- 人物：makeFigure に髪・脚（股から回る）・好きな色のズボンを足す ----------
function makePerson({ shirt, pants, hair, sticks = false, seated = false }) {
  const f = makeFigure({ shirt, sticks, standing: !seated });
  // 既定の脚を消して、股を軸に回る脚に付け替える
  const legs = [];
  if (!seated) {
    f.inner.children.filter(c => c.isMesh && Math.abs(c.position.y - 0.54) < 1e-3).forEach(c => (c.visible = false));
    for (const x of [-0.22, 0.22]) {
      const p = new THREE.Group(); p.position.set(x, 1.08, 0); f.inner.add(p);
      const l = mesh(new THREE.CapsuleGeometry(0.16, 0.76, 6, 12), M(pants)); l.position.y = -0.54; p.add(l);
      const shoe = mesh(new RoundedBoxGeometry(0.3, 0.14, 0.42, 3, 0.05), M(0x1a1a1a)); shoe.position.set(0, -1.0, 0.07); p.add(shoe);
      legs.push(p);
    }
  }
  const hm = M(hair, { roughness: 0.8 });
  const h = mesh(new THREE.SphereGeometry(0.565, 28, 14, 0, TAU, 0, Math.PI * 0.48), hm); h.rotation.x = -0.35; h.position.set(0, 0.04, -0.03); f.head.add(h);
  // 黒目を少し大きく、白目を付ける
  f.eyes.forEach(e => { const w = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); w.position.copy(e.position).add(V3(0, 0, -0.035)); f.head.add(w); });
  return { ...f, legs };
}

// 腕（肩の group）の先を、世界座標の点 p へ向ける
const _l = V3(), _d = V3(), DOWN = V3(0, -1, 0);
function aimArm(f, arm, p) {
  f.g.updateMatrixWorld(true);
  f.inner.worldToLocal(_l.copy(p)); _d.copy(_l).sub(arm.position).normalize();
  arm.quaternion.setFromUnitVectors(DOWN, _d);
}
// 体の前の点（体の座標）へ向ける
function aimLocal(f, arm, x, y, z) { _d.set(x, y, z).sub(arm.position).normalize(); arm.quaternion.setFromUnitVectors(DOWN, _d); }
const armEuler = (arm, x, z = 0) => { arm.quaternion.setFromEuler(new THREE.Euler(x, 0, z)); };

// しゃがむ：c=0 立つ、1 しゃがむ。体を下げて前に傾け、脚は足先が床に残るように前へ回す
function crouch(f, c) {
  const d = 0.72 * c;
  f.inner.position.y = -d; f.inner.rotation.x = 0.42 * c; f.head.rotation.x = -0.35 * c;
  const th = Math.acos(clamp((1.08 - d) / 1.08, -1, 1));
  // 体を前に傾けた分だけ脚を戻す
  f.legs.forEach((l, i) => { l.rotation.x = -th - 0.42 * c + (i ? 0.25 : -0.1) * c; });
}

// ---------- 家の食卓 ----------
function makeRoom(scene) {
  const wood = canvasTex(512, 512, (c, w, h) => {
    const r = rng(3);
    for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(30, 45%, ${52 + r() * 10}%)`; c.fillRect(0, i * h / 8, w, h / 8); c.fillStyle = 'rgba(80,45,15,0.5)'; c.fillRect(0, i * h / 8, w, 3); }
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(90,50,20,${0.05 + r() * 0.1})`; c.fillRect(r() * w, r() * h, 30 + r() * 90, 2); }
  }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(24, 24), M(0xffffff, { map: wood, roughness: 0.55 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(24, 12), M(0xf1e6d2, { roughness: 0.9 }), false); wall.position.set(0, 6, -3.2); scene.add(wall);
  const base = mesh(new THREE.BoxGeometry(24, 0.25, 0.06), M(0x8a5a2b)); base.position.set(0, 0.125, -3.17); scene.add(base);
  // 窓（夜）
  const win = mesh(new THREE.PlaneGeometry(2.2, 1.7), new THREE.MeshBasicMaterial({ map: canvasTex(256, 200, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2550'); g.addColorStop(1, '#3a3f78'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f0f0d0'; c.beginPath(); c.arc(190, 50, 16, 0, TAU); c.fill();
    c.fillStyle = '#e8e2d4'; c.fillRect(w / 2 - 5, 0, 10, h); c.fillRect(0, h / 2 - 5, w, 10);
    c.lineWidth = 16; c.strokeStyle = '#e8e2d4'; c.strokeRect(0, 0, w, h);
  }) }), false); win.position.set(-2.4, 3.4, -3.15); scene.add(win);
  // 壁の時計
  const clock = new THREE.Group(); clock.position.set(1.5, 3.75, -3.1); scene.add(clock);
  const rim = mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 48), M(0x2b2b2b, { roughness: 0.4 })); rim.rotation.x = Math.PI / 2; clock.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, w); c.fillStyle = '#222';
    for (let i = 0; i < 60; i++) { c.save(); c.translate(128, 128); c.rotate(i / 60 * TAU); c.fillRect(-(i % 5 ? 1.5 : 4), -120, i % 5 ? 3 : 8, i % 5 ? 10 : 22); c.restore(); }
  }) })); face.position.z = 0.051; clock.add(face);
  const hand = (len, wid, col, z) => { const p = new THREE.Group(); p.position.z = z; clock.add(p); const m = mesh(new THREE.BoxGeometry(wid, len, 0.015), new THREE.MeshBasicMaterial({ color: col }), false); m.position.y = len / 2 - 0.05; p.add(m); return p; };
  const hH = hand(0.3, 0.06, 0x222222, 0.06), hM = hand(0.46, 0.04, 0x222222, 0.07), hS = hand(0.5, 0.018, 0xd62828, 0.08);
  const pin = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 16), M(0xd62828)); pin.rotation.x = Math.PI / 2; pin.position.z = 0.09; clock.add(pin);
  // 食卓（男のうしろ）
  const table = new THREE.Group(); table.position.set(-1.3, 0, -1.9); scene.add(table);
  const tm = M(0x9a6233, { roughness: 0.5 });
  const top = mesh(new RoundedBoxGeometry(3.4, 0.12, 1.6, 3, 0.04), tm); top.position.y = 1.5; table.add(top);
  for (const [x, z] of [[-1.55, -0.65], [1.55, -0.65], [-1.55, 0.65], [1.55, 0.65]]) { const l = mesh(new THREE.BoxGeometry(0.12, 1.45, 0.12), tm); l.position.set(x, 0.72, z); table.add(l); }
  // 皿のからあげ、ご飯、みそ汁
  const plate = mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.06, 40), M(0xf6f3ea, { roughness: 0.25 })); plate.position.set(0.6, 1.59, 0.2); table.add(plate);
  [[0.45, 0.1], [0.75, 0.15], [0.6, 0.38], [0.6, 0.12]].forEach(([x, z], i) => { const k = makeKaraage(40 + i); k.scale.setScalar(0.85); k.position.set(x, 1.62 + KR * 0.8 + (i === 3 ? 0.12 : 0), z); table.add(k); });
  const lettuce = mesh(new THREE.SphereGeometry(0.16, 12, 8), M(0x7cc04a, { roughness: 0.8 })); lettuce.scale.y = 0.4; lettuce.position.set(0.88, 1.66, 0.35); table.add(lettuce);
  const bowl = mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.24, 28), M(0x34495e, { roughness: 0.4 })); bowl.position.set(-0.35, 1.68, 0.25); table.add(bowl);
  const rice = mesh(new THREE.SphereGeometry(0.22, 20, 10, 0, TAU, 0, Math.PI / 2), M(0xfbfbf6, { roughness: 0.9 })); rice.position.set(-0.35, 1.78, 0.25); table.add(rice);
  const soup = mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.22, 28), M(0x7a2b20, { roughness: 0.3 })); soup.position.set(-0.95, 1.67, 0.3); table.add(soup);
  const miso = mesh(new THREE.CircleGeometry(0.2, 24), M(0xb5843f)); miso.rotation.x = -Math.PI / 2; miso.position.set(-0.95, 1.775, 0.3); table.add(miso);
  // 椅子
  const chair = new THREE.Group(); chair.position.set(-1.6, 0, -0.95); scene.add(chair);
  const seat = mesh(new THREE.BoxGeometry(0.9, 0.1, 0.9), tm); seat.position.y = 0.95; chair.add(seat);
  const back = mesh(new THREE.BoxGeometry(0.9, 1.1, 0.08), tm); back.position.set(0, 1.5, 0.42); chair.add(back);
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) { const l = mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), tm); l.position.set(x, 0.47, z); chair.add(l); }
  // 吊り下げの照明
  const lamp = mesh(new THREE.ConeGeometry(0.6, 0.45, 32, 1, true), M(0xf2c14e, { side: THREE.DoubleSide, roughness: 0.5 })); lamp.position.set(-1.3, 5.6, -1.9); scene.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1c8).multiplyScalar(2) })); bulb.position.set(-1.3, 5.42, -1.9); scene.add(bulb);
  const cord = mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 6), M(0x222222)); cord.position.set(-1.3, 7.3, -1.9); scene.add(cord);
  return { hH, hM, hS };
}

// ---------- 場面A：食卓 ----------
function buildHome(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1e6d2);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [4, 12, 9], range: 7 });
  const room = makeRoom(scene);

  const man = makePerson({ shirt: 0x3f8f5a, pants: 0x2e3a5c, hair: 0x2a1a10, sticks: true });
  const MAN = V3(-1.0, 0, 0.1), MAN_RY = 0.5;
  man.g.position.copy(MAN); man.g.rotation.y = MAN_RY; scene.add(man.g);
  const ref = makePerson({ shirt: 0x17181c, pants: 0x111114, hair: 0x0b0b0b });
  // 審判の笛とひも、襟
  const cord = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.018, 6, 32, Math.PI * 1.1), M(0xe8e8e8)); cord.rotation.set(Math.PI / 2 + 0.95, 0, Math.PI * 0.95); cord.position.set(0, 2.03, 0.08); ref.inner.add(cord);
  const whistle = mesh(new RoundedBoxGeometry(0.16, 0.1, 0.24, 3, 0.04), M(0xd8dde3, { metalness: 0.8, roughness: 0.25 })); whistle.position.set(0.06, 1.72, 0.5); whistle.rotation.x = 0.3; ref.inner.add(whistle);
  const collar = mesh(new THREE.TorusGeometry(0.3, 0.05, 8, 24), M(0x0c0c0e)); collar.rotation.x = Math.PI / 2; collar.position.y = 2.12; ref.inner.add(collar);
  const badge = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.02), M(0xf2c14e)); badge.position.set(-0.25, 1.95, 0.5); ref.inner.add(badge);
  scene.add(ref.g);
  const REF = V3(1.25, 0, 0.55);

  const kara = makeKaraage(); scene.add(kara);

  // しゃがんで左手が届く床の点 P を先に求める
  const P = (() => {
    crouch(man, 1); man.g.updateMatrixWorld(true);
    const s = man.inner.localToWorld(man.armL.position.clone());
    const dir = V3(0, -0.8, 0.6).normalize().applyQuaternion(man.inner.getWorldQuaternion(new THREE.Quaternion()));
    const p = s.addScaledVector(dir, 0.86); p.y = KR; crouch(man, 0); return p;
  })();
  // 箸で持っている位置（右腕を前に上げた姿）
  const HOLD_ARM = -1.15;
  const tip0 = (() => { armEuler(man.armR, HOLD_ARM, 0.15); man.g.updateMatrixWorld(true); return man.tip.getWorldPosition(V3()); })();
  const handL = () => man.armL.localToWorld(V3(0, -0.86, 0.05));
  const mouthPt = () => man.head.localToWorld(V3(0, -0.25, 1.05));

  function manPose(t) {
    man.g.position.copy(MAN); man.g.rotation.y = MAN_RY;
    man.head.rotation.set(0, 0, 0); man.inner.position.set(0, 0, 0); man.inner.rotation.set(0, 0, 0);
    man.eyes.forEach(e => e.scale.setScalar(1)); man.mouth.scale.set(1, 0.5, 0.4);
    let c = 0;
    c = Math.max(c, ease(T.crouch1, T.crouch1 + 0.5, t) * (1 - ease(T.pick + 0.05, T.mouth, t)));
    c = Math.max(c, ease(T.point + 0.15, T.putBack - 0.1, t) * (1 - ease(T.putBack + 0.1, T.putBack + 0.6, t)));
    c = Math.max(c, ease(T.reach, T.reach + 0.7, t));
    // 手をのばす間は、からあげから少し下がった所にしゃがむ（手がからあげの上で止まるように）
    man.g.position.addScaledVector(V3(Math.sin(MAN_RY), 0, Math.cos(MAN_RY)), -0.4 * ease(T.reach, T.reach + 0.7, t));
    crouch(man, c);
    // 右手：箸を前に上げる → 落ちたら下ろす
    const down = ease(T.land, T.land + 0.4, t);
    armEuler(man.armR, lerp(HOLD_ARM, -0.25, down), lerp(0.15, 0.1, down));
    // 左手
    armEuler(man.armL, 0, -0.08);
    man.g.updateMatrixWorld(true);
    if (t >= T.crouch1 && t < T.mouth + 0.01) {
      if (t < T.pick) aimArm(man, man.armL, P.clone().lerp(V3(P.x, P.y + 0.6, P.z), 1 - ease(T.crouch1, T.pick, t)));
      else aimArm(man, man.armL, P.clone().lerp(mouthPt(), ease(T.pick, T.mouth, t)));
    } else if (t >= T.mouth && t < T.point + 0.15) aimArm(man, man.armL, mouthPt());
    else if (t >= T.point + 0.15 && t < T.putBack + 0.6) {
      const k = ease(T.point + 0.15, T.putBack, t);
      aimArm(man, man.armL, k < 1 ? mouthPt().lerp(P, k) : P.clone().lerp(V3(P.x, 1.2, P.z), ease(T.putBack, T.putBack + 0.6, t)));
    } else if (t >= T.reach) {
      // 手をのばす：ゆっくり近づき、halt で止まる
      const k = 0.3 + 0.55 * ease(T.reach + 0.3, T.halt, t);
      aimArm(man, man.armL, V3(P.x, lerp(P.y + 1.0, P.y + 0.52, k), P.z));
    }
    // 表情
    if (t >= T.land && t < T.crouch1) man.eyes.forEach(e => e.scale.setScalar(1.6)), man.mouth.scale.set(1, 1.0, 0.4);
    if (t >= T.mouth - 0.2 && t < T.whistle) man.mouth.scale.set(1.4, 1.6, 0.4);
    if (t >= T.whistle && t < T.point) { man.eyes.forEach(e => e.scale.setScalar(1.6)); man.mouth.scale.set(1.4, 1.6, 0.4); man.head.rotation.y = 0.5 * ease(T.whistle, T.whistle + 0.3, t); }
    if (t >= T.back && t < T.safe) { man.head.rotation.y = 0.45; man.eyes.forEach(e => e.scale.set(1, 1, 1)); man.mouth.scale.set(0.8, 0.3, 0.4); }
    if (t >= T.safe && t < T.reach) {
      const k = ease(T.safe + 0.2, T.safe + 0.5, t);
      armEuler(man.armR, 0, lerp(0, 2.7, k)); armEuler(man.armL, 0, lerp(0, -2.7, k));
      man.eyes.forEach(e => e.scale.set(1.3, 0.35, 1)); man.mouth.scale.set(1.8, 1.6, 0.4);
      man.g.position.y = 0.25 * Math.abs(Math.sin((t - T.safe) * 7)) * k;
    }
    if (t >= T.reach) { man.mouth.scale.set(1.2, 0.8, 0.4); }
    if (t >= T.halt) { const k = ease(T.halt, T.halt + 0.25, t); man.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * k)); man.mouth.scale.set(1, 0.5 + 0.8 * k, 0.4); }
  }

  function refPose(t) {
    ref.head.rotation.set(0, 0, 0); ref.inner.position.set(0, 0, 0); ref.inner.rotation.set(0, 0, 0);
    ref.legs.forEach(l => l.rotation.set(0, 0, 0)); armEuler(ref.armR, 0, 0.08); armEuler(ref.armL, 0, -0.08);
    ref.eyes.forEach(e => e.scale.set(1, 0.7, 1)); ref.mouth.scale.set(1.2, 0.25, 0.4);
    // 走ってくる
    const k = ease(T.runIn, T.stop, t), x = lerp(7.5, REF.x, k);
    ref.g.position.set(x, 0, REF.z); ref.g.rotation.y = -Math.PI / 2;
    if (t >= T.runIn && t < T.stop + 0.1) {
      const ph = (t - T.runIn) * 13, a = 0.75 * (1 - ease(T.stop - 0.15, T.stop + 0.1, t));
      ref.legs[0].rotation.x = a * Math.sin(ph); ref.legs[1].rotation.x = -a * Math.sin(ph);
      armEuler(ref.armR, -a * Math.sin(ph), 0.1); armEuler(ref.armL, a * Math.sin(ph), -0.1);
      ref.inner.rotation.x = 0.2 * a; ref.g.position.y = 0.1 * Math.abs(Math.sin(ph)) * a;
    }
    // 止める（右手を前へ）
    if (t >= T.stop && t < T.point) { const k2 = ease(T.stop - 0.1, T.stop + 0.15, t); armEuler(ref.armR, -1.6 * k2, 0.05); ref.eyes.forEach(e => e.scale.set(1, 1.1, 1)); }
    // 床を指さす
    if (t >= T.point && t < T.square - 0.2) { armEuler(ref.armL, 0, -0.08); aimArm(ref, ref.armR, P.clone().lerp(V3(REF.x - 1, 1.6, REF.z), 1 - ease(T.point, T.point + 0.25, t))); ref.head.rotation.x = 0.3; }
    // カメラの方へ向き、両手で四角を描く
    const turn = ease(T.square - 0.4, T.square, t) * (1 - ease(T.square + 1.4, T.square + 1.8, t));
    if (t >= T.square - 0.4 && t < T.back) {
      ref.g.rotation.y = lerp(-Math.PI / 2, -0.3, turn);
      if (t >= T.square && t < T.square + 1.2) {
        const u = clamp((t - T.square) / 1.1);
        // 上の中央 → 上の角 → 下の角 → 下の中央
        let x, y;
        if (u < 0.33) { x = lerp(0.08, 0.75, u / 0.33); y = 2.25; } else if (u < 0.66) { x = 0.75; y = lerp(2.25, 1.35, (u - 0.33) / 0.33); } else { x = lerp(0.75, 0.08, (u - 0.66) / 0.34); y = 1.35; }
        aimLocal(ref, ref.armR, x, y, 0.75); aimLocal(ref, ref.armL, -x, y, 0.75);
      }
    }
    // 待つ（直立）
    if (t >= T.back) { ref.g.rotation.y = -0.9; ref.head.rotation.y = 0.2; }
    // 耳に手を当てる・うなずく
    if (t >= T.ear && t < T.safe) {
      const k2 = ease(T.ear, T.ear + 0.25, t);
      aimLocal(ref, ref.armL, lerp(-0.9, -0.58, k2), lerp(1.1, 2.55, k2), lerp(0, 0.05, k2));
      ref.head.rotation.x = t > T.nod ? 0.25 * Math.max(0, Math.sin((t - T.nod) * TAU * 2.4)) : 0; ref.head.rotation.z = 0.12 * k2;
      ref.eyes.forEach(e => e.scale.set(1, 0.4, 1));
    }
    // 両腕を横に広げる
    if (t >= T.safe) {
      const k2 = ease(T.safe - 0.15, T.safe + 0.1, t) * (1 - ease(T.reach, T.reach + 0.6, t));
      ref.g.rotation.y = lerp(-0.9, -0.3, k2);
      armEuler(ref.armR, 0, lerp(0.08, Math.PI / 2, k2)); armEuler(ref.armL, 0, lerp(-0.08, -Math.PI / 2, k2));
      ref.eyes.forEach(e => e.scale.set(1, 1, 1)); ref.mouth.scale.set(1.2, 0.4, 0.4);
    }
  }

  function karaPose(t) {
    if (t < T.drop) { kara.position.copy(tip0); kara.rotation.set(0, 0, 0); return; }
    if (t < T.land) {
      const k = (t - T.drop) / (T.land - T.drop);
      kara.position.set(lerp(tip0.x, P.x, k), lerp(tip0.y, KR, k * k), lerp(tip0.z, P.z, k));
      kara.rotation.set(k * 2.2, k * 1.1, k * 0.6); return;
    }
    kara.rotation.set(2.2, 1.1, 0.6);
    const u = t - T.land;
    kara.position.copy(P); kara.position.y = KR + 0.12 * Math.max(0, Math.sin(u * 14)) * Math.exp(-u * 9);
    if (t >= T.pick && t < T.putBack) { kara.position.copy(handL()); kara.position.y = Math.max(KR, kara.position.y); }
  }

  function update(t) {
    manPose(t); refPose(t);
    man.g.updateMatrixWorld(true);
    karaPose(t);
    // 壁の時計
    const s = TL.clockSec(t);
    room.hS.rotation.z = -(s % 60) / 60 * TAU; room.hM.rotation.z = -(s % 3600) / 3600 * TAU; room.hH.rotation.z = -(s % 43200) / 43200 * TAU;
    // カメラ
    const wide = { p: V3(0.2, 3.1, 9.6), l: V3(0.1, 1.75, 0.2) };
    let p = wide.p.clone(), l = wide.l.clone();
    if (t < T.land + 0.3) { const k = 1 - ease(T.land - 0.2, T.land + 0.3, t); p.lerp(V3(-0.1, 2.6, 7.6), k); l.lerp(V3(-0.2, 1.5, 0.6), k); }
    if (t >= T.back && t < T.safe) { const k = ease(T.back, T.safe, t); p.lerp(V3(0.5, 3.1, 8.0), k * 0.5); }
    if (t >= T.reach) {
      const k = ease(T.reach, T.halt, t) * 0.35;
      p.lerp(V3(0.2, 2.6, 7.5), k); l.lerp(V3(0, 1.3, 0.6), k);
      const c = ease(T.close, T.close + 0.5, t);
      const away = P.clone().sub(MAN).setY(0).normalize();
      p.lerp(P.clone().addScaledVector(away, 3.0).add(V3(0.6, 0.95, 0)), c); l.lerp(P.clone().add(V3(0, 0.12, 0)), c);
      p.lerp(P.clone().addScaledVector(away, 2.6).add(V3(0.5, 0.8, 0)), ease(T.close + 0.5, DUR, t) * c);
    }
    cam.position.copy(p); cam.lookAt(l);
  }
  const samples = t => (t > T.runIn && t < T.stop + 0.2) || (t > T.square && t < T.square + 1.2) || (t > T.close && t < T.close + 0.6) ? 12 : (t < T.land + 0.2 ? 8 : 6);
  return { scene, cam, update, samples, bloom: () => 0.2, P };
}

// ---------- 別室のモニターの絵（canvas に毎コマ描く） ----------
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function blobKaraage(c, x, y, r, seed = 1) {
  // でこぼこの塊：小さな丸を重ね、明るい衣の粒を散らす
  const q = rng(seed + 7);
  const lumps = [[0, 0.05, 0.62], [-0.42, 0.12, 0.45], [0.42, 0.1, 0.48], [-0.15, -0.35, 0.45], [0.25, -0.3, 0.42], [0.05, 0.38, 0.4], [-0.45, -0.2, 0.32], [0.5, -0.12, 0.3]];
  c.fillStyle = '#5a2a08'; c.beginPath(); for (const [dx, dy, s] of lumps) { c.moveTo(x + dx * r + s * r * 1.08, y + dy * r); c.arc(x + dx * r, y + dy * r, s * r * 1.08, 0, TAU); } c.fill();
  for (const [dx, dy, s] of lumps) {
    const cx = x + dx * r, cy = y + dy * r, rr2 = s * r;
    const g = c.createRadialGradient(cx - rr2 * 0.35, cy - rr2 * 0.4, rr2 * 0.1, cx, cy, rr2); g.addColorStop(0, '#f0b860'); g.addColorStop(0.6, '#b8681e'); g.addColorStop(1, '#7a3e10');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, rr2, 0, TAU); c.fill();
  }
  for (let i = 0; i < 40; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * 0.85, s = r * (0.04 + q() * 0.06); c.fillStyle = q() < 0.5 ? 'rgba(255,225,160,0.85)' : 'rgba(110,50,10,0.7)'; c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, s, 0, TAU); c.fill(); }
}
function floorBg(c, w, h, fy, tint = 0) {
  c.fillStyle = tint ? '#3a3328' : '#4a4030'; c.fillRect(0, 0, w, fy);
  const g = c.createLinearGradient(0, fy, 0, h); g.addColorStop(0, '#b07a45'); g.addColorStop(1, '#7a5030'); c.fillStyle = g; c.fillRect(0, fy, w, h - fy);
  c.strokeStyle = 'rgba(60,30,10,0.5)'; c.lineWidth = 3; for (let i = 1; i < 4; i++) { const y = fy + (h - fy) * i / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
}
function handDown(c, x, y, s) {
  // 上から下りてくる指先（人差し指と親指）
  c.fillStyle = '#f3c9a0'; c.strokeStyle = '#8a5a3a'; c.lineWidth = 3 * s;
  rr(c, x - 40 * s, y - 260 * s, 80 * s, 200 * s, 30 * s); c.fill(); c.stroke();
  rr(c, x - 18 * s, y - 90 * s, 36 * s, 92 * s, 18 * s); c.fill(); c.stroke();
  rr(c, x + 22 * s, y - 120 * s, 30 * s, 70 * s, 15 * s); c.fill(); c.stroke();
}
function timerText(c, x, y, size, val, col = '#ffe033') {
  c.font = `bold ${size}px ${FONT}`; c.textAlign = 'right'; c.textBaseline = 'middle'; c.lineWidth = size * 0.14; c.strokeStyle = '#000'; c.strokeText(val, x, y); c.fillStyle = col; c.fillText(val, x, y);
}
function label(c, text, x, y, col = '#e5242f') {
  c.font = `bold 30px ${FONT}`; const w = c.measureText(text).width + 24;
  c.fillStyle = col; rr(c, x, y, w, 44, 8); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, x + 12, y + 23);
}
function circleMark(c, x, y, r, t) { c.strokeStyle = '#ff2a2a'; c.lineWidth = 7; c.setLineDash([]); c.beginPath(); c.arc(x, y, r * (1 + 0.04 * Math.sin(t * 9)), 0, TAU); c.stroke(); }
function floorLine(c, y, w) { c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.setLineDash([22, 12]); c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); c.setLineDash([]); }

const FEEDS = {
  // 拾う瞬間の横から（主）
  pick(c, w, h, t) {
    const s = TL.scrub(t), fy = 250; floorBg(c, w, h, fy);
    floorLine(c, fy + 6, w);
    blobKaraage(c, 320, fy - 30, 52, 3); circleMark(c, 320, fy - 30, 86, t);
    handDown(c, 330, lerp(130, fy - 70, s), 0.9);
    timerText(c, w - 20, 50, 74, TL.scrubSec(t).toFixed(2)); label(c, 'REPLAY ×0.25', 16, 14);
    c.fillStyle = '#fff'; c.font = `bold 26px ${FONT}`; c.textAlign = 'left'; c.fillText(`F ${String(Math.round(86 + s * 8)).padStart(4, '0')}`, 16, h - 24);
  },
  // 落ちる瞬間
  fall(c, w, h, t) {
    const u = ((t - T.var) % 1.2) / 1.2, q = Math.round(u * 6) / 6, fy = 260; floorBg(c, w, h, fy, 1);
    floorLine(c, fy + 4, w);
    const y = lerp(40, fy - 34, Math.min(1, q * 1.25));
    blobKaraage(c, 300, y, 44, 5); circleMark(c, 300, y, 72, t);
    timerText(c, w - 20, 50, 74, q * 1.25 >= 1 ? '0.00' : '-.--'); label(c, 'CAM 2', 16, 14, '#2463d6');
  },
  // 真上から
  top(c, w, h, t) {
    c.fillStyle = '#9a6a3a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(60,30,10,0.55)'; c.lineWidth = 4; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, h); c.stroke(); }
    const s = TL.scrub(t);
    c.fillStyle = `rgba(0,0,0,${0.15 + 0.3 * s})`; c.beginPath(); c.ellipse(330, 190, 90 + 30 * (1 - s), 60, 0, 0, TAU); c.fill();
    blobKaraage(c, 320, 185, 58, 9); circleMark(c, 320, 185, 92, t);
    c.strokeStyle = '#ffe033'; c.lineWidth = 3; c.beginPath(); c.moveTo(320, 40); c.lineTo(320, 330); c.moveTo(150, 185); c.lineTo(490, 185); c.stroke();
    timerText(c, w - 20, 50, 74, TL.scrubSec(t).toFixed(2)); label(c, 'CAM 4 真上', 16, 14, '#2463d6');
  },
  // 拡大：指と衣が触れるところ
  zoom(c, w, h, t) {
    const s = TL.scrub(t), fy = 300; floorBg(c, w, h, fy);
    floorLine(c, fy + 6, w);
    blobKaraage(c, 300, fy - 90, 150, 3); circleMark(c, 300, fy - 90, 190, t);
    handDown(c, 340, lerp(-60, fy - 170, s), 2.2);
    timerText(c, w - 20, 50, 74, TL.scrubSec(t).toFixed(2)); label(c, 'ZOOM ×4', 16, 14);
  },
  // 引きの絵：食卓としゃがむ人
  wide(c, w, h, t) {
    const fy = 250; floorBg(c, w, h, fy, 1);
    const s = TL.scrub(t);
    c.fillStyle = '#6a4a2a'; c.fillRect(40, 150, 260, 20); c.fillRect(60, 170, 14, 80); c.fillRect(270, 170, 14, 80);
    // 人（頭と胴）
    const bx = 400, by = lerp(110, 150, s);
    c.fillStyle = '#3f8f5a'; rr(c, bx - 40, by, 80, 100, 36); c.fill();
    c.fillStyle = '#ffd9b3'; c.beginPath(); c.arc(bx, by - 30, 34, 0, TAU); c.fill();
    c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(bx, by - 38, 34, Math.PI, TAU); c.fill();
    blobKaraage(c, 470, fy - 12, 14, 2); circleMark(c, 470, fy - 12, 34, t);
    timerText(c, w - 20, 50, 74, TL.scrubSec(t).toFixed(2)); label(c, 'CAM 1', 16, 14, '#2463d6');
  },
  // 大きな計時
  timer(c, w, h, t) {
    c.fillStyle = '#05070c'; c.fillRect(0, 0, w, h);
    const v = TL.scrubSec(t);
    timerText(c, w - 50, h / 2 + 10, 190, v.toFixed(2), v >= 3 ? '#ff4d4d' : '#4dff8f');
    label(c, '計時', 16, 14, '#444');
    c.fillStyle = '#fff'; c.font = `bold 34px ${FONT}`; c.textAlign = 'left'; c.fillText('◀◀  ▶▶', 24, h - 34);
  },
};

// ---------- 場面B：ビデオ判定の部屋 ----------
function buildVar(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x070a12);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.22, sun: 0.5, pos: [2, 10, 6], range: 7 });
  const blue = new THREE.PointLight(0x7fb4ff, 30, 12, 1.5); blue.position.set(0, 3.6, 0.6); scene.add(blue);
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x1a1e28, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 14), M(0x161b26, { roughness: 0.9 }), false); wall.position.set(0, 7, -2.3); scene.add(wall);
  // モニター 2列×3段
  const kinds = [['fall', 'pick'], ['top', 'zoom'], ['wide', 'timer']];
  const mons = [];
  kinds.forEach((row, ri) => row.forEach((kind, ci) => {
    const cv = document.createElement('canvas'); cv.width = 640; cv.height = 360;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const x = ci ? 0.86 : -0.86, y = 5.25 - ri * 1.0;
    const frame = mesh(new RoundedBoxGeometry(1.66, 0.96, 0.08, 3, 0.02), M(0x0b0b0d, { roughness: 0.4 })); frame.position.set(x, y, -2.2); scene.add(frame);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.8775), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(x, y, -2.15); scene.add(scr);
    mons.push({ cv, tex, kind, pos: V3(x, y, -2.15) });
  }));
  // 机と審判2人（ヘッドホン）
  const desk = mesh(new RoundedBoxGeometry(3.6, 0.12, 1.1, 3, 0.03), M(0x2a2f3a, { roughness: 0.5 })); desk.position.set(0, 1.45, -1.6); scene.add(desk);
  const deskF = mesh(new THREE.BoxGeometry(3.6, 1.4, 0.06), M(0x20242e)); deskF.position.set(0, 0.72, -1.1); scene.add(deskF);
  for (const x of [-1.3, 1.2]) { const kb = mesh(new THREE.BoxGeometry(0.7, 0.04, 0.25), M(0x111111)); kb.position.set(x * 0.55, 1.53, -1.4); scene.add(kb); }
  const refs = [-0.8, 0.8].map((x, i) => {
    const f = makePerson({ shirt: 0x17181c, pants: 0x111114, hair: 0x0b0b0b, seated: true });
    f.g.position.set(x, 0, -0.35); f.g.rotation.y = Math.PI; scene.add(f.g);
    const hm = M(0x222a33, { roughness: 0.4 });
    const band = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28, Math.PI), hm); band.position.y = 0.05; f.head.add(band);
    for (const s of [-1, 1]) { const cup = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20), M(0xe5242f, { roughness: 0.4 })); cup.rotation.z = Math.PI / 2; cup.position.set(s * 0.58, 0.02, 0); f.head.add(cup); }
    const mic = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), hm); mic.rotation.set(Math.PI / 2, 0, 0.4); mic.position.set(-0.5, -0.2, 0.25); f.head.add(mic);
    return f;
  });
  function update(t) {
    for (const m of mons) { const c = m.cv.getContext('2d'); c.save(); FEEDS[m.kind](c, 640, 360, t); c.restore(); m.tex.needsUpdate = true; }
    refs.forEach((f, i) => {
      f.head.rotation.set(-0.25 + 0.06 * Math.sin(t * 1.3 + i), 0.15 * Math.sin(t * 0.9 + i * 2) + (i ? -0.25 : 0.25), 0);
      f.inner.rotation.x = 0.12;
      armEuler(f.armR, -1.0 + 0.05 * Math.sin(t * 3 + i), 0.15); armEuler(f.armL, -0.9, -0.15);
    });
    // カメラ：うしろから全体 → 主のモニターへ寄る → 拡大のモニターへ
    const pick = mons[1].pos, zoom = mons[3].pos;
    let p = V3(0, 4.5, 6.2), l = V3(0, 4.0, -2.2);
    p.lerp(V3(0, 4.45, 5.5), ease(T.var, T.zoom, t));
    const z1 = ease(T.zoom, T.zoom + 0.45, t), z2 = ease(T.angle, T.angle + 0.45, t);
    p.lerp(pick.clone().add(V3(0, 0, 4.3)), z1); l.lerp(pick, z1);
    p.lerp(zoom.clone().add(V3(0, 0, 4.3)), z2); l.lerp(zoom, z2);
    cam.position.copy(p); cam.lookAt(l);
  }
  const samples = t => ((t > T.zoom && t < T.zoom + 0.5) || (t > T.angle && t < T.angle + 0.5) ? 12 : 4);
  return { scene, cam, update, samples, bloom: () => 0.35 };
}

// ---------- 自前の文字（計時の札・実況の字幕・判定・落ち） ----------
function makeOverlay() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const board = mk('left:36px;top:160px;font-size:60px;-webkit-text-stroke:0;background:#0b0f1c;border:6px solid #ffe033;border-radius:18px;padding:4px 24px 10px;display:flex;gap:18px;align-items:center;');
  board.innerHTML = '<span style="font-size:36px;background:#e5242f;border-radius:10px;padding:2px 12px 6px">計時</span><span class="v" style="font-family:monospace,' + FONT + ';color:#ffe033;min-width:150px;text-align:right"></span>';
  const bv = board.querySelector('.v');
  const capTag = mk('left:40px;top:1530px;font-size:42px;-webkit-text-stroke:0;background:#e5242f;border:5px solid #000;border-radius:14px;padding:0 22px 6px;');
  capTag.textContent = '実況';
  const cap = mk('left:540px;top:1605px;font-size:72px;-webkit-text-stroke:14px #000;');
  const safe = mk('left:540px;top:600px;transform-origin:50% 50%;line-height:1.0;');
  safe.innerHTML = '<div style="font-size:250px;color:#ffe033;-webkit-text-stroke:26px #000">2.98秒</div><div style="font-size:220px;color:#fff;-webkit-text-stroke:24px #000;margin-top:20px">セーフ</div>';
  const fin = mk('left:540px;top:1300px;transform-origin:50% 50%;line-height:1.1;');
  fin.innerHTML = '<div style="font-size:70px;-webkit-text-stroke:14px #000">床の上にあった時間</div><div style="font-size:170px;color:#ffe033;-webkit-text-stroke:22px #000">3分15秒</div>';
  const pop = tau => 1 + 0.5 * Math.exp(-tau * 14);
  return function draw(t) {
    // 計時の札
    const on = t >= TL.BOARD[0] && t < TL.BOARD[1];
    board.style.opacity = on ? 1 : 0;
    if (on) {
      const run = t >= T.land && t < T.pick;
      bv.textContent = run ? ((t - T.land) * TL.TIMER_RATE).toFixed(2) : t < T.land ? '0.00' : '-.--';
      bv.style.color = run ? '#ffe033' : '#9aa3b5';
      board.style.transform = `scale(${t < T.land + 0.3 ? 1 + 0.2 * Math.exp(-(t - T.land) * 10) * (t >= T.land) : 1})`; board.style.transformOrigin = '0 50%';
    }
    // 実況の字幕
    const v = TL.VOICE.filter(([a, , , d, , hide]) => !hide && t >= a && t < a + Math.max(d, 0.7) + 0.3).pop();
    capTag.style.opacity = cap.style.opacity = v ? 1 : 0;
    if (v) {
      const lines = v[1].split('<br>');
      cap.innerHTML = v[1]; cap.style.fontSize = (lines.length > 1 ? 64 : 76) + 'px';
      cap.style.transform = `translateX(-50%) scale(${pop(t - v[0])})`; capTag.style.transform = `scale(${pop(t - v[0])})`;
      cap.style.color = v[4].speed < 1.2 ? '#dfe7ff' : '#fff';
    }
    // 2.98秒 セーフ
    const sOn = t >= T.safe && t < T.reach + 0.4;
    safe.style.opacity = sOn ? 1 - sstep(T.reach, T.reach + 0.4, t) : 0;
    if (sOn) safe.style.transform = `translateX(-50%) rotate(-4deg) scale(${pop(t - T.safe) * (1 + 0.03 * Math.sin((t - T.safe) * 6))})`;
    // 落ち
    fin.style.opacity = t >= T.halt ? 1 : 0;
    if (t >= T.halt) fin.style.transform = `translateX(-50%) scale(${pop(t - T.halt)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), home = buildHome(stage), room = buildVar(stage);
  const overlay = makeOverlay();
  function frame(t) {
    const inVar = t >= T.var && t < T.back;
    stage.draw(inVar ? room : home, t, FPS);
    ui.title(t, '3秒ルールに<br><b>ビデオ判定</b>が入った', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '3秒ルールにビデオ判定が入った', { from: TL.HEADER[0], to: TL.HEADER[1] });
    ui.stamp(t, [[T.square + 0.1, 'ビデオ判定中', T.var - T.square - 0.1]]);
    ui.flash(t, T.var, { pre: 0.08, post: 0.25 });
    ui.flash(t, T.back, { pre: 0.08, post: 0.25 });
    ui.flash(t, T.safe, { pre: 0.02, post: 0.2 });
    overlay(t);
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
