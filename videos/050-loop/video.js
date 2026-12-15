// 050 この動画はループしています
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 全部の動きは DUR 秒の周期。update は t を DUR で割った余り u だけから絵を決めるので、最後のコマの次が最初のコマになる。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makePlate, makeSushi, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'この動画はループしています', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T } = TL;
const NX = -0.3, CUP_X = 0.1, R = 5.5, WALL_H = 6.5, CAM_Y = 2.8, CAM_R = 1.0, PITCH = 0.2, POSTER_Y = 3.45, NORTH_POSTER_Y = 3.1, NORTH_S = 0.8;
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

// ============ 部屋 ============
function makeRoom(scene) {
  const wood = canvasTex(512, 512, (g, w, h) => {
    const r = rng(5);
    for (let i = 0; i < 8; i++) {
      const c = 150 + Math.floor(r() * 30); g.fillStyle = `rgb(${c},${Math.floor(c * 0.66)},${Math.floor(c * 0.38)})`; g.fillRect(0, i * h / 8, w, h / 8);
      g.fillStyle = 'rgba(60,35,15,0.5)'; g.fillRect(0, i * h / 8, w, 3); g.fillRect(Math.floor(r() * w), i * h / 8, 3, h / 8);
    }
  }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(2 * R, 2 * R), M(0xffffff, { map: wood, roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const paper = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9dcc3'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(170,140,100,0.18)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 10, h);
  }, [6, 3]);
  const wallM = M(0xffffff, { map: paper, roughness: 0.9 }), trimM = M(0x7a5232, { roughness: 0.7 });
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, g = new THREE.Group(); g.rotation.y = -a; scene.add(g);  // k=0 北、1 東、2 南、3 西
    const wall = mesh(new THREE.PlaneGeometry(2 * R, WALL_H), wallM, false); wall.position.set(0, WALL_H / 2, -R); g.add(wall);
    const kosi = mesh(new THREE.BoxGeometry(2 * R, 1.0, 0.06), trimM, false); kosi.position.set(0, 0.5, -R + 0.03); g.add(kosi);
    const rail = mesh(new THREE.BoxGeometry(2 * R, 0.1, 0.1), trimM, false); rail.position.set(0, 1.0, -R + 0.05); g.add(rail);
    const post = mesh(new THREE.BoxGeometry(0.3, WALL_H, 0.3), trimM, false); post.position.set(R - 0.15, WALL_H / 2, -R + 0.15); g.add(post);
  }
  const ceil = mesh(new THREE.PlaneGeometry(2 * R, 2 * R), M(0xd8ccb4, { roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = WALL_H; scene.add(ceil);
  // 四隅の観葉植物（向きを変える途中の角が空かないように）
  for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, p = makePlant(10 + k); p.position.set(Math.sin(a) * 6.3, 0, -Math.cos(a) * 6.3); p.scale.setScalar(1.5); scene.add(p); }
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.12, 32), glowM(0xfff1d0, 1.3)); lamp.position.y = WALL_H - 0.06; scene.add(lamp);
}

function makePlant(seed) {
  const g = new THREE.Group(), r = rng(seed);
  const pot = mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.9, 24), M(0xc8643c, { roughness: 0.7 })); pot.position.y = 0.45; g.add(pot);
  const soil = mesh(new THREE.CircleGeometry(0.52, 24), M(0x3a2a1c), false); soil.rotation.x = -Math.PI / 2; soil.position.y = 0.88; g.add(soil);
  const leafM = M(0x2f8f3f, { roughness: 0.6 }), leafM2 = M(0x46a84f, { roughness: 0.6 });
  for (let i = 0; i < 14; i++) {
    const a = r() * TAU, tilt = 0.25 + r() * 0.7, len = 1.2 + r() * 1.1, p = new THREE.Group();
    p.position.y = 0.85; p.rotation.set(0, a, tilt); g.add(p);
    const l = mesh(new THREE.SphereGeometry(0.22, 12, 8), i % 2 ? leafM : leafM2); l.scale.set(0.9, len / 0.44, 0.3); l.position.y = len / 2; p.add(l);
  }
  return g;
}

// ============ 貼り紙 ============
function makePoster(lines) {
  const tex = canvasTex(1050, 575, (g, w, h) => {
    g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d64545'; g.lineWidth = 14; g.strokeRect(26, 26, w - 52, h - 52);
    g.fillStyle = 'rgba(240,220,140,0.85)';
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { g.save(); g.translate(x, y); g.rotate(x === y || (x && y) ? Math.PI / 4 : -Math.PI / 4); g.fillRect(-80, -24, 160, 48); g.restore(); }
    const n = lines.length, maxW = w - 130;
    let fs = Math.min(380 / n, 260);
    g.font = `bold ${fs}px "Noto Sans CJK JP", sans-serif`;
    const widest = Math.max(...lines.map(l => g.measureText(l).width));
    if (widest > maxW) fs *= maxW / widest;
    g.font = `bold ${fs}px "Noto Sans CJK JP", sans-serif`; g.fillStyle = '#1b1b1b'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (n - 1) / 2) * fs * 1.18));
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.86), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
}

// ============ 北：カップ麺とやかん ============
function makeCup() {
  const g = new THREE.Group();
  const label = canvasTex(512, 128, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d7263d'; c.fillRect(0, h * 0.25, w, h * 0.42);
    c.fillStyle = '#ffd23f'; c.fillRect(0, h * 0.72, w, h * 0.08);
  });
  const body = mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.55, 40, 1, true), M(0xffffff, { map: label, roughness: 0.5, side: THREE.DoubleSide })); body.position.y = 0.275; g.add(body);
  const bottom = mesh(new THREE.CircleGeometry(0.25, 32), M(0xffffff)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; g.add(bottom);
  const noodle = mesh(new THREE.CylinderGeometry(0.31, 0.28, 0.12, 32), M(0xf0c860, { roughness: 0.8 })); noodle.position.y = 0.42; g.add(noodle);
  const r = rng(7);
  for (let i = 0; i < 6; i++) { const b = mesh(new THREE.BoxGeometry(0.07, 0.03, 0.07), M([0x3d9b3d, 0xd7263d, 0xffd23f][i % 3]), false); const a = r() * TAU, d = r() * 0.2; b.position.set(d * Math.cos(a), 0.06, d * Math.sin(a)); noodle.add(b); }
  const lidP = new THREE.Group(); lidP.position.set(0, 0.555, -0.34); g.add(lidP);
  const lid = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.015, 40), M(0xc4c8ce, { metalness: 0.3, roughness: 0.5 })); lid.position.z = 0.34; lidP.add(lid);
  const tab = mesh(new THREE.BoxGeometry(0.12, 0.016, 0.12), M(0xd7263d), false); tab.position.z = 0.72; lidP.add(tab);
  return { g, noodle, lidP };
}
// 持ち手の握りが原点。注ぎ口は -x
function makeKettle() {
  const g = new THREE.Group(), steel = M(0xc9ced6, { metalness: 0.75, roughness: 0.25 });
  const body = mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.42, 32), steel); body.position.set(-0.3, -0.33, 0); g.add(body);
  const top = mesh(new THREE.SphereGeometry(0.24, 24, 12, 0, TAU, 0, Math.PI / 2), steel); top.scale.y = 0.45; top.position.set(-0.3, -0.12, 0); g.add(top);
  const knob = mesh(new THREE.SphereGeometry(0.05, 12, 8), M(0x222222)); knob.position.set(-0.3, -0.0, 0); g.add(knob);
  const spout = mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.42, 12), steel); spout.position.set(-0.68, -0.3, 0); spout.rotation.z = 0.9; g.add(spout);
  const handle = mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 24, Math.PI), M(0x222222)); handle.position.set(-0.22, -0.2, 0); handle.rotation.z = -0.3; g.add(handle);
  const tip = new THREE.Object3D(); tip.position.set(-0.86, -0.17, 0); g.add(tip);
  return { g, tip };
}

// ============ 東：カピバラ（035 の形を写した） ============
function makeCapybara() {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const fur = M(0x9c6b3c, { roughness: 0.95 }), dark = M(0x6b4524, { roughness: 0.9 });
  const body = mesh(new THREE.CapsuleGeometry(0.42, 0.7, 8, 20), fur); body.rotation.x = Math.PI / 2; body.position.y = 0.62; inner.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.9, 0.7); inner.add(head);
  head.add(mesh(new RoundedBoxGeometry(0.46, 0.46, 0.8, 4, 0.14), fur));
  const snout = mesh(new RoundedBoxGeometry(0.42, 0.4, 0.22, 4, 0.1), M(0x7d5430, { roughness: 0.95 })); snout.position.set(0, -0.03, 0.34); head.add(snout);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), eyeM); e.position.set(s * 0.22, 0.14, 0.05); head.add(e); return e; });
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM); n.position.set(s * 0.08, 0.06, 0.45); head.add(n); const ear = mesh(new THREE.SphereGeometry(0.06, 12, 8), dark); ear.scale.set(1, 0.8, 0.6); ear.position.set(s * 0.18, 0.25, -0.26); head.add(ear); }
  const mikan = mesh(new THREE.SphereGeometry(0.16, 20, 14), M(0xff9a1f, { roughness: 0.6 })); mikan.scale.y = 0.85; mikan.position.set(0, 0.36, -0.02); head.add(mikan);
  const leaf = mesh(new THREE.SphereGeometry(0.06, 10, 6), M(0x3d8b3d)); leaf.scale.set(1.4, 0.4, 0.7); leaf.position.set(0.05, 0.5, -0.02); head.add(leaf);
  return { g, inner, head, eyes };
}

// ============ 南：ロボット掃除機（017 の形を写して簡単にした。足元が原点、+z が前） ============
function makeRoomba() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.45; g.add(body);
  const add = (m, x, y, z) => { m.position.set(x, y, z); body.add(m); return m; };
  add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 48), M(0x2a2d33, { roughness: 0.35 })), 0, 0.05, 0);
  add(mesh(new THREE.CylinderGeometry(1.62, 1.66, 0.05, 48), M(0x3a3f48, { roughness: 0.2, metalness: 0.4 }), false), 0, 0.37, 0);
  const ring = add(mesh(new THREE.TorusGeometry(1.15, 0.045, 8, 64), M(0xb8bcc4, { metalness: 0.8, roughness: 0.25 }), false), 0, 0.4, 0); ring.rotation.x = Math.PI / 2;
  add(mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.09, 32), M(0xd8dce2, { roughness: 0.3 }), false), 0, 0.42, -0.1);
  const ledM = glowM(0x3dff6a, 1.5);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 8, 0, TAU, 0, Math.PI / 2), ledM), 0, 0.39, 0.62);
  add(mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.4, 48, 1, true, -Math.PI / 2 * 0.95, Math.PI * 0.95), M(0x141619, { roughness: 0.5, side: THREE.DoubleSide })), 0, -0.02, 0);
  add(mesh(new THREE.CylinderGeometry(1.77, 1.77, 0.12, 24, 1, true, -0.35, 0.7), M(0x050608, { roughness: 0.1, metalness: 0.5, side: THREE.DoubleSide }), false), 0, 0.1, 0);
  const brush = new THREE.Group(); add(brush, 1.05, -0.3, 1.05);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * TAU / 3; brush.add(arm);
    const b = mesh(new THREE.BoxGeometry(0.06, 0.04, 0.9), M(0xe5484d, { roughness: 0.6 }), false); b.position.set(0, 0, 0.45); arm.add(b);
  }
  return { g, ledM, brush };
}

// ============ 場面 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2018);
  const cam = new THREE.PerspectiveCamera(72, W / H, 0.1, 100); cam.rotation.order = 'YXZ';
  lights(scene, stage, { amb: 0.6, sun: 1.1, pos: [2, 12, 3], range: 7 });
  const fill = new THREE.PointLight(0xffe2b0, 8, 16, 1.6); fill.position.set(0, WALL_H - 0.6, 0); scene.add(fill);
  makeRoom(scene);

  // 貼り紙
  const POSTERS = [['この動画は', 'ループしています'], ['いま何周目？'], ['1周ごとに', '1つだけ変わります'], ['うそです']];
  POSTERS.forEach((lines, k) => {
    const p = makePoster(lines), a = k * Math.PI / 2;
    p.position.set(Math.sin(a) * (R - 0.03), k ? POSTER_Y : NORTH_POSTER_Y, -Math.cos(a) * (R - 0.03)); p.rotation.y = -a; scene.add(p);
  });

  // ---- 北：机と人物 ----
  // 題名の下に貼り紙、その下に人物が来るよう、北の物はまとめて NORTH_S 倍にする（人物の足元 z=-4.5 を中心に縮める）。座標は縮める前の値で書く
  const north = new THREE.Group(); north.scale.setScalar(NORTH_S); north.position.set(0, 0, -4.5 * (1 - NORTH_S)); scene.add(north);
  const deskM = M(0x8a5a33, { roughness: 0.5 });
  const desk = mesh(new THREE.BoxGeometry(2.8, 0.12, 1.2), deskM); desk.position.set(NX, 1.45, -3.6); north.add(desk);
  for (const x of [-1.3, 1.3]) for (const z of [-4.1, -3.1]) { const l = mesh(new THREE.BoxGeometry(0.1, 1.39, 0.1), M(0x5a3a22)); l.position.set(NX + x, 0.695, z); north.add(l); }
  const hero = makeFigure({ shirt: 0x3b6fb6 }); hero.g.position.set(NX, 0, -4.5); north.add(hero.g);
  hero.armL.rotation.set(-0.9, 0, 0.25);
  const cup = makeCup(); cup.g.position.set(CUP_X, 1.51, -3.4); north.add(cup.g);
  const kettle = makeKettle(); north.add(kettle.g);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1, 12), new THREE.MeshStandardMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0.85, roughness: 0.1 })); north.add(water);
  const steamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });
  const cupSteam = [0, 1, 2, 3].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), steamM); north.add(s); return s; });
  const SHOULDER = V3(NX + 0.6, 1.98, -4.5);
  const UP = V3(0.85, 2.95, -3.4), REST = V3(0.9, 2.02, -3.65);
  const d = V3(), tipW = V3(), cupTop = V3();

  // ---- 東：たらいとカピバラ ----
  const tub = new THREE.Group(); tub.position.set(4.3, 0, 0); scene.add(tub);
  const tubM = M(0xb9c0c8, { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide });
  const wallT = mesh(new THREE.CylinderGeometry(1.18, 1.0, 0.65, 48, 1, true), tubM); wallT.position.y = 0.325; tub.add(wallT);
  const rimT = mesh(new THREE.TorusGeometry(1.18, 0.05, 8, 48), tubM); rimT.rotation.x = Math.PI / 2; rimT.position.y = 0.65; tub.add(rimT);
  const waterT = mesh(new THREE.CircleGeometry(1.15, 48), M(0x7fd0e8, { roughness: 0.15, transparent: true, opacity: 0.85 }), false); waterT.rotation.x = -Math.PI / 2; waterT.position.y = 0.56; tub.add(waterT);
  const capy = makeCapybara(); capy.g.scale.setScalar(1.6); capy.g.rotation.y = -Math.PI / 2; capy.g.position.set(0.1, -0.35, 0); tub.add(capy.g);
  const towel = mesh(new RoundedBoxGeometry(0.9, 0.12, 0.5, 2, 0.05), M(0xf2a0a8, { roughness: 0.95 })); towel.position.set(-0.2, 0.68, 0.95); towel.rotation.y = 0.3; tub.add(towel);
  const tubSteam = [0, 1, 2, 3, 4, 5].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), steamM); scene.add(s); return s; });

  // ---- 南：ルンバ ----
  const roomba = makeRoomba(); roomba.g.scale.setScalar(0.55); scene.add(roomba.g);

  // ---- 西：棚とかっぱ巻き ----
  const shelf = mesh(new THREE.BoxGeometry(1.3, 0.12, 2.8), M(0x7a5232, { roughness: 0.6 })); shelf.position.set(-4.8, 1.7, 0); scene.add(shelf);
  for (const z of [-1.0, 1.0]) { const b = mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), M(0x333333, { metalness: 0.6 })); b.position.set(-5.42, 1.45, z); scene.add(b); }
  const dish = new THREE.Group(); dish.position.set(-4.75, 1.76, 0); dish.scale.setScalar(3.2); scene.add(dish);
  dish.add(makePlate(0x3aa655));
  const kappa = makeSushi('kappa'); kappa.position.y = 0.06; kappa.rotation.y = Math.PI / 2; dish.add(kappa);

  const cupState = u => {
    // ふた：0〜1（1 で開いている）
    const lid = 1 - sstep(T.lid0, T.lid1, u) + sstep(T.open0, T.open1, u);
    const fresh = u >= T.in0 || u < T.empty;
    const noodle = fresh ? (u >= T.in0 || u < T.open1 ? 1 : 1 - sstep(T.open1, T.empty, u)) : 0;
    const sc = u >= T.in0 ? sstep(T.in0, T.in1, u) * 1 : 1 - sstep(T.out0, T.out1, u);
    const dx = u >= T.in0 ? 0 : 0.6 * sstep(T.out0, T.out1, u);
    return { lid: Math.min(1, lid), noodle, sc, dx };
  };
  const kettleState = u => {
    const k = sstep(T.lower0, T.lower1, u) * (1 - sstep(T.lift0, T.lift1, u));
    const tilt = 0.75 * sstep(0, 0.35, u) * (1 - sstep(T.pour1 - 0.2, T.pour1 + 0.1, u));
    return { pos: V3().lerpVectors(UP, REST, k), tilt };
  };

  function update(t) {
    const u = ((t % DUR) + DUR) % DUR;
    // カメラ
    const yaw = TL.camYaw(u);
    cam.position.set(Math.sin(yaw) * CAM_R, CAM_Y, -Math.cos(yaw) * CAM_R); cam.rotation.set(-PITCH, -yaw, 0);

    // 北：やかん（握りの位置へ右腕を向ける）
    const ks = kettleState(u);
    kettle.g.position.copy(ks.pos); kettle.g.rotation.set(0, 0, ks.tilt);
    d.copy(ks.pos).sub(SHOULDER).normalize();
    hero.armR.rotation.set(Math.atan2(-d.z, -d.y), 0, Math.asin(d.x));
    hero.head.rotation.set(0.05 + 0.08 * sstep(0, 0.5, u) * (1 - sstep(2.6, 3.2, u)), 0, 0);
    const blink = [1.2, 6.0, 12.0, 18.8].some(b => u >= b && u < b + 0.12);
    hero.eyes.forEach(e => e.scale.y = blink ? 0.15 : 1);
    const cs = cupState(u);
    cup.g.scale.setScalar(Math.max(0.001, cs.sc)); cup.g.position.x = CUP_X + cs.dx;
    cup.lidP.rotation.x = -2.75 * cs.lid;
    cup.noodle.scale.set(1, Math.max(0.001, cs.noodle), 1); cup.noodle.visible = cs.noodle > 0.01;
    scene.updateMatrixWorld();
    kettle.tip.getWorldPosition(tipW); north.worldToLocal(tipW); cupTop.set(cup.g.position.x, 1.51 + 0.42, -3.4);
    const pouring = ks.tilt > 0.45;
    water.visible = pouring;
    if (pouring) { const len = tipW.distanceTo(cupTop); water.position.copy(tipW).add(cupTop).multiplyScalar(0.5); water.scale.set(1, len, 1); water.quaternion.setFromUnitVectors(V3(0, 1, 0), V3().subVectors(tipW, cupTop).normalize()); }
    cupSteam.forEach((s, i) => {
      const on = sstep(0.6, 1.2, u) * (1 - sstep(3.4, 4.0, u)), f = (u * 0.6 + i / 4) % 1;
      s.position.set(cup.g.position.x + 0.1 * Math.sin(TAU * (f + i * 0.3)), 2.15 + f * 0.9, -3.4);
      s.scale.setScalar(Math.max(0.001, on * (0.6 + f)));
    });

    // 東：カピバラが上下に揺れ、まばたき
    capy.inner.position.y = 0.04 * Math.sin(TAU * u / 2.5);
    capy.head.rotation.z = 0.05 * Math.sin(TAU * u / 5);
    const cb = TL.BLINKS.some(b => u >= b && u < b + 0.15);
    capy.eyes.forEach(e => e.scale.y = cb ? 0.15 : 1);
    tubSteam.forEach((s, i) => {
      const f = (u / 4 + i / 6) % 1, a = i * 2.1;
      s.position.set(4.3 + 0.7 * Math.cos(a), 0.7 + f * 2.2, 0.7 * Math.sin(a));
      s.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * f) * (0.8 + 0.6 * f)));
    });

    // 南：ルンバ
    let z = 2.9, yawR = 0;
    if (u >= T.go && u < T.bump) z = lerp(2.9, 4.4, (u - T.go) / (T.bump - T.go));
    else if (u >= T.bump && u < T.turnEnd) { z = 4.4 - 0.15 * sstep(T.bump, T.bump + 0.3, u); yawR = Math.PI * sstep(T.bump + 0.2, T.turnEnd, u); }
    else if (u >= T.turnEnd && u < T.backEnd) { z = lerp(4.25, 2.9, (u - T.turnEnd) / (T.backEnd - T.turnEnd)); yawR = Math.PI; }
    else if (u >= T.backEnd && u < T.turn2End) yawR = Math.PI + Math.PI * sstep(T.backEnd, T.turn2End, u);
    const bounce = u >= T.bump && u < T.bump + 0.3 ? 0.05 * Math.sin(Math.PI * (u - T.bump) / 0.3) : 0;
    roomba.g.position.set(-0.1, bounce, z); roomba.g.rotation.y = yawR;
    const moving = u >= T.go && u < T.turn2End;
    roomba.brush.rotation.y = moving ? -TAU * 3 * (u - T.go) : 0;
    roomba.ledM.color.set(u >= T.bump && u < T.bump + 0.5 ? 0xff3030 : 0x3dff6a).multiplyScalar(1.5);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage);
  // 検査が冒頭の題名を求めるので、北の壁を向いている間（つなぎ目をまたいで TITLE_IN〜TITLE_OUT）だけ題名を出す。
  // 最後と最初のコマを同じにするため、跳ねる登場はさせず、つなぎ目の前でゆっくり現れる。
  const TITLE = 'この動画は<br><b>ループしています</b>';
  function frame(t) {
    stage.draw(room, t, FPS);
    const u = ((t % DUR) + DUR) % DUR;
    if (u < TL.TITLE_OUT) ui.title(u, TITLE, { from: -DUR, to: TL.TITLE_OUT });
    else if (u >= TL.TITLE_IN) { ui.title(u - DUR, TITLE, { from: -DUR, to: TL.TITLE_OUT }); ui.el.title.style.opacity = sstep(TL.TITLE_IN, TL.TITLE_IN + 0.3, u); }
  }
  return { frame };
}
