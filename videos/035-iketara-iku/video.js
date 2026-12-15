// 035 「行けたら行く」が10人
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '「行けたら行く」が10人', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const TABLE_Y = 0.85;
const SEAT_Z = [2.2, 0.55, -1.1, -2.75, -4.4], SEAT_X = 1.6;
const WALL_Z = -6.3;

// ============ 部屋：畳、壁、のれん、障子、提灯、時計 ============
function makeRoom(scene) {
  // 畳：黄緑の地に濃い縁（1枚 1.8×3.6）
  const tatami = canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = '#c9c27a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,110,50,0.35)'; g.lineWidth = 2;
    for (let y = 0; y < h; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#3b3a2a'; g.fillRect(0, 0, 14, h); g.fillRect(w - 14, 0, 14, h);
  }, [4, 4]);
  const floor = mesh(new THREE.PlaneGeometry(7.2, 14.4), M(0xffffff, { map: tatami, roughness: 0.85 }), false);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0.9); scene.add(floor);
  const wallM = M(0xeadfc6, { roughness: 0.9 }), woodM = M(0x5a3a22, { roughness: 0.7 });
  const back = mesh(new THREE.PlaneGeometry(7.2, 5.5), wallM, false); back.position.set(0, 2.75, WALL_Z); scene.add(back);
  for (const s of [-1, 1]) {
    const side = mesh(new THREE.PlaneGeometry(14.4, 5.5), wallM, false); side.rotation.y = -s * Math.PI / 2; side.position.set(s * 3.6, 2.75, 0.9); scene.add(side);
    const post = mesh(new THREE.BoxGeometry(0.22, 5.5, 0.22), woodM); post.position.set(s * 3.5, 2.75, WALL_Z + 0.1); scene.add(post);
  }
  const beam = mesh(new THREE.BoxGeometry(7.2, 0.2, 0.15), woodM); beam.position.set(0, 2.85, WALL_Z + 0.08); scene.add(beam);
  // 奥の左：厨房への出入口（暗い穴）と紺ののれん
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.75), new THREE.MeshBasicMaterial({ color: 0x15110d }));
  dark.position.set(-2.7, 1.375, WALL_Z + 0.01); scene.add(dark);
  for (let i = 0; i < 3; i++) { const n = mesh(new THREE.BoxGeometry(0.44, 0.95, 0.02), M(0x1f3a6b, { roughness: 0.9 }), false); n.position.set(-3.16 + i * 0.46, 2.27, WALL_Z + 0.06); scene.add(n); }
  // 奥の右：障子2枚（右の1枚が左へ開く）。後ろは暗い廊下
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x2a2018 }));
  hall.position.set(2.7, 1.3, WALL_Z + 0.01); scene.add(hall);
  const shojiT = canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#fbf6e8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a44'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.lineWidth = 3;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(w * i / 3, 0); g.lineTo(w * i / 3, h); g.stroke(); }
    for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, h * i / 6); g.lineTo(w, h * i / 6); g.stroke(); }
  });
  const shojiM = new THREE.MeshStandardMaterial({ map: shojiT, roughness: 0.9, emissive: 0xffe9c0, emissiveIntensity: 0.15 });
  const shojiL = mesh(new THREE.BoxGeometry(0.8, 2.6, 0.04), shojiM, false); shojiL.position.set(2.3, 1.3, WALL_Z + 0.05); scene.add(shojiL);
  const shojiR = mesh(new THREE.BoxGeometry(0.8, 2.6, 0.04), shojiM, false); shojiR.position.set(3.1, 1.3, WALL_Z + 0.1); scene.add(shojiR);
  // 提灯：卓の上に3つ
  for (const z of [1.2, -1.4, -4.0]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), glowM(0xffcf8a, 1.15)); l.scale.y = 1.3; l.position.set(0, 4.3, z); scene.add(l);
    for (const dy of [-0.43, 0.43]) { const c = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), M(0x222222), false); c.position.set(0, 4.3 + dy, z); scene.add(c); }
  }
  // 壁の時計（半径 0.8）
  const face = canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 4, 0, TAU); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 12; g.stroke();
    g.fillStyle = '#222';
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r0 = w / 2 - 22, r1 = i % 3 ? w / 2 - 34 : w / 2 - 48; g.lineWidth = i % 3 ? 5 : 10; g.beginPath(); g.moveTo(w / 2 + r0 * Math.sin(a), w / 2 - r0 * Math.cos(a)); g.lineTo(w / 2 + r1 * Math.sin(a), w / 2 - r1 * Math.cos(a)); g.stroke(); }
  });
  const clock = new THREE.Group(); clock.position.set(0, 3.95, WALL_Z + 0.05); scene.add(clock);
  const rim = mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.08, 48), M(0x6b4a2b), false); rim.rotation.x = Math.PI / 2; clock.add(rim);
  const fc = new THREE.Mesh(new THREE.CircleGeometry(0.8, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 })); fc.position.z = 0.045; clock.add(fc);
  const hand = (len, wid, z) => { const p = new THREE.Group(); p.position.z = z; const m = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 })); m.position.y = len / 2 - 0.08; p.add(m); clock.add(p); return p; };
  const hourH = hand(0.45, 0.08, 0.06), minH = hand(0.68, 0.05, 0.075);
  const minutes = t => { const C = TL.CLOCK; for (let i = 1; i < C.length; i++) if (t < C[i][0]) return lerp(C[i - 1][1], C[i][1], (t - C[i - 1][0]) / (C[i][0] - C[i - 1][0])); return C[C.length - 1][1]; };
  return t => {
    const m = minutes(t);
    minH.rotation.z = -TAU * (m % 60) / 60; hourH.rotation.z = -TAU * (m / 60 % 12) / 12;
    shojiR.position.x = lerp(3.1, 2.35, sstep(T.shoji, T.shoji + 0.3, t));
  };
}

// ============ 卓と10人ぶんの席 ============
function makeTable(scene) {
  const top = mesh(new RoundedBoxGeometry(2.0, 0.12, 8.7, 3, 0.04), M(0x7a4a26, { roughness: 0.45 })); top.position.set(0, TABLE_Y - 0.06, -1.4); scene.add(top);
  for (const x of [-0.85, 0.85]) for (const z of [2.6, -1.4, -5.4]) { const l = mesh(new THREE.BoxGeometry(0.12, TABLE_Y - 0.12, 0.12), M(0x4a2c16)); l.position.set(x, (TABLE_Y - 0.12) / 2, z); scene.add(l); }
  const zabutonM = M(0x8e2b3a, { roughness: 0.85 }), plateM = M(0xffffff, { roughness: 0.3 }), stickM = M(0x3a2414), towelM = M(0xf2f2ec, { roughness: 0.95 });
  for (const s of [-1, 1]) for (const z of SEAT_Z) {
    const zb = mesh(new RoundedBoxGeometry(1.0, 0.14, 1.0, 3, 0.06), zabutonM); zb.position.set(s * SEAT_X, 0.07, z); scene.add(zb);
    const p = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.04, 24), plateM); p.position.set(s * 0.62, TABLE_Y + 0.02, z - 0.05); scene.add(p);
    for (const dx of [-0.03, 0.03]) { const c = mesh(new THREE.BoxGeometry(0.025, 0.025, 0.55), stickM, false); c.position.set(s * 0.86 + dx, TABLE_Y + 0.015, z - 0.05); scene.add(c); }
    const tw = mesh(new RoundedBoxGeometry(0.14, 0.07, 0.32, 2, 0.03), towelM); tw.position.set(s * 0.7, TABLE_Y + 0.035, z - 0.45); scene.add(tw);
  }
}

// ============ 料理 ============
function makeKaraage() {
  const g = new THREE.Group(), r = rng(31);
  const plate = mesh(new THREE.CylinderGeometry(0.46, 0.34, 0.05, 40), M(0xf4f4f4, { roughness: 0.25 })); plate.position.y = 0.025; g.add(plate);
  const km = M(0xa8621e, { roughness: 0.75 });
  for (let i = 0; i < 16; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 0.28, k = mesh(new THREE.DodecahedronGeometry(0.1 + 0.03 * r(), 1), km);
    k.position.set(d * Math.cos(a), 0.1 + 0.12 * (1 - d / 0.3) * r(), d * Math.sin(a)); k.rotation.set(r() * 3, r() * 3, 0); k.scale.set(1, 0.8, 1.1); g.add(k);
  }
  const lemon = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16, 1, false, 0, Math.PI), M(0xffe04a)); lemon.rotation.z = Math.PI / 2; lemon.position.set(0.3, 0.12, 0.15); g.add(lemon);
  return g;
}
function makeFuna() {
  const g = new THREE.Group(), r = rng(32), wood = M(0xc49a63, { roughness: 0.7 });
  const hull = mesh(new THREE.BoxGeometry(1.15, 0.16, 0.5), wood); hull.position.y = 0.1; g.add(hull);
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(0.3, 0.12, 0.5), wood); b.position.set(s * 0.68, 0.2, 0); b.rotation.z = s * 0.6; g.add(b); }
  const ice = mesh(new THREE.BoxGeometry(1.05, 0.04, 0.42), M(0xffffff, { roughness: 0.9 })); ice.position.y = 0.19; g.add(ice);
  const cols = [0xd7263d, 0xff7a45, 0xf6f6f0, 0xd7263d, 0xff7a45];
  cols.forEach((c, i) => { for (let j = 0; j < 3; j++) { const s = mesh(new RoundedBoxGeometry(0.16, 0.05, 0.3, 2, 0.02), M(c, { roughness: 0.35 })); s.position.set(-0.4 + i * 0.2, 0.24 + j * 0.02, -0.06 + j * 0.06); s.rotation.x = -0.35; g.add(s); } });
  const leaf = mesh(new THREE.BoxGeometry(0.2, 0.01, 0.2), M(0x3d9b3d)); leaf.position.set(0.48, 0.23, 0.08); g.add(leaf);
  return g;
}
function makeNabe() {
  const g = new THREE.Group();
  const stove = mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.12, 32), M(0x8a8f99, { metalness: 0.5, roughness: 0.35 })); stove.position.y = 0.06; g.add(stove);
  const pot = mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.22, 40, 1, true), M(0x2b2b2e, { roughness: 0.4, side: THREE.DoubleSide })); pot.position.y = 0.23; g.add(pot);
  const soup = mesh(new THREE.CircleGeometry(0.4, 40), M(0xd9682b, { roughness: 0.3 }), false); soup.rotation.x = -Math.PI / 2; soup.position.y = 0.3; g.add(soup);
  const r = rng(33), vc = [0x4caf50, 0xf5f0e0, 0xff9aa2, 0xe8d38a];
  for (let i = 0; i < 12; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.3, v = mesh(new THREE.BoxGeometry(0.1, 0.04, 0.08), M(vc[i % 4])); v.position.set(d * Math.cos(a), 0.31, d * Math.sin(a)); v.rotation.y = r() * 3; g.add(v); }
  for (const s of [-1, 1]) { const h = mesh(new THREE.BoxGeometry(0.1, 0.05, 0.12), M(0x2b2b2e)); h.position.set(s * 0.46, 0.3, 0); g.add(h); }
  // 湯気
  const puffs = [], pr = rng(34);
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); g.add(m); puffs.push({ m, ph: i / 6, dx: (pr() - 0.5) * 0.4, dz: (pr() - 0.5) * 0.4 }); }
  g.userData.steam = (t, on) => puffs.forEach(p => {
    const k = ((t / 1.6 + p.ph) % 1 + 1) % 1;
    p.m.scale.setScalar(on ? lerp(0.08, 0.22, k) : 0);
    p.m.position.set(p.dx + 0.06 * Math.sin(TAU * k + p.ph * 6), 0.35 + k * 0.9, p.dz);
    p.m.material.opacity = 0.5 * Math.sin(Math.PI * k);
  });
  return g;
}
function makeEdamame() {
  const g = new THREE.Group(), r = rng(35);
  const bowl = mesh(new THREE.CylinderGeometry(0.3, 0.2, 0.1, 32), M(0x2e4a7a, { roughness: 0.3 })); bowl.position.y = 0.05; g.add(bowl);
  const em = M(0x6dbb3a, { roughness: 0.6 });
  for (let i = 0; i < 14; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.2, e = mesh(new THREE.CapsuleGeometry(0.035, 0.12, 4, 8), em); e.position.set(d * Math.cos(a), 0.12 + 0.04 * r(), d * Math.sin(a)); e.rotation.set(Math.PI / 2, 0, r() * 3); g.add(e); }
  return g;
}
const DISH_MAKERS = { karaage: makeKaraage, funa: makeFuna, nabe: makeNabe, edamame: makeEdamame };

// ============ ジョッキ ============
function makeJug(foamM) {
  const g = new THREE.Group();
  const beer = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 24), M(0xf0a21a, { roughness: 0.15, transparent: true, opacity: 0.92 })); beer.position.y = 0.17; g.add(beer);
  const foam = mesh(new THREE.CylinderGeometry(0.155, 0.155, 1, 24), foamM); g.add(foam);
  const handle = mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 16, Math.PI), M(0xe8eef2, { roughness: 0.1, transparent: true, opacity: 0.8 })); handle.rotation.z = -Math.PI / 2; handle.position.set(0.15, 0.18, 0); g.add(handle);
  g.userData.foam = foam;
  return g;
}
// 泡の高さ：20:00 に 0.1、だんだん減って 21:30 ごろ 0.015
const foamH = t => lerp(0.1, 0.015, sstep(T.s4 + 0.5, T.s6 + 1, t));
const setFoam = (j, t) => { const h = foamH(t); j.userData.foam.scale.y = h; j.userData.foam.position.y = 0.34 + h / 2; };

// ============ カピバラ ============
function makeCapybara() {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const fur = M(0x9c6b3c, { roughness: 0.95 }), dark = M(0x6b4524, { roughness: 0.9 });
  const body = mesh(new THREE.CapsuleGeometry(0.42, 0.7, 8, 20), fur); body.rotation.x = Math.PI / 2; body.position.y = 0.62; inner.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.86, 0.72); inner.add(head);
  head.add(mesh(new RoundedBoxGeometry(0.46, 0.46, 0.8, 4, 0.14), fur));
  const snout = mesh(new RoundedBoxGeometry(0.42, 0.4, 0.22, 4, 0.1), M(0x7d5430, { roughness: 0.95 })); snout.position.set(0, -0.03, 0.34); head.add(snout);
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), eyeM); e.position.set(s * 0.22, 0.14, 0.05); head.add(e); return e; });
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM); n.position.set(s * 0.08, 0.06, 0.45); head.add(n); const ear = mesh(new THREE.SphereGeometry(0.06, 12, 8), dark); ear.scale.set(1, 0.8, 0.6); ear.position.set(s * 0.18, 0.25, -0.26); head.add(ear); }
  const mikan = mesh(new THREE.SphereGeometry(0.16, 20, 14), M(0xff9a1f, { roughness: 0.6 })); mikan.scale.y = 0.85; mikan.position.set(0, 0.36, -0.02); head.add(mikan);
  const leaf = mesh(new THREE.SphereGeometry(0.06, 10, 6), M(0x3d8b3d)); leaf.scale.set(1.4, 0.4, 0.7); leaf.position.set(0.05, 0.5, -0.02); head.add(leaf);
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const p = new THREE.Group(); p.position.set(sx * 0.25, 0.42, sz * 0.4); inner.add(p);
    const l = mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.42, 10), dark); l.position.y = -0.21; p.add(l); return p;
  });
  return { g, inner, head, eyes, legs };
}

// ============ 人物の小物 ============
// 正座の脚（座った人形の下に置く）
function addSeiza(f, color) {
  f.stool.visible = false; f.inner.position.y = -0.62;
  const legs = mesh(new RoundedBoxGeometry(0.95, 0.3, 1.0, 3, 0.12), M(color)); legs.position.set(0, 0.77, 0.12); f.inner.add(legs);
}

// ============ 場面 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1d14);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.15, pos: [3, 12, 6], range: 9 });
  const fill = new THREE.PointLight(0xffc58a, 3.5, 14, 1.5); fill.position.set(0, 3.8, 0); scene.add(fill);
  const updRoom = makeRoom(scene);
  makeTable(scene);

  // 幹事：左の列の手前の席。+x（卓）を向く
  const hero = makeFigure({ shirt: 0x3b6fb6 }); addSeiza(hero, 0x2b3140);
  hero.g.position.set(-SEAT_X, 0.14, SEAT_Z[0]); hero.g.rotation.y = Math.PI / 2; scene.add(hero.g);
  const phone = new THREE.Group(); hero.armR.add(phone); phone.position.set(-0.1, -0.95, 0.06);
  phone.add(mesh(new RoundedBoxGeometry(0.24, 0.44, 0.04, 2, 0.02), M(0x1a1a1a), false));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.38), glowM(0xbfe3ff, 1.1)); scr.position.z = 0.022; phone.add(scr);

  // 店員：黒い法被に白いはちまき。立ち姿
  const staff = makeFigure({ shirt: 0x23262e, standing: true });
  const band = mesh(new THREE.TorusGeometry(0.53, 0.06, 8, 32), M(0xffffff)); band.rotation.x = Math.PI / 2; band.position.y = 0.2; staff.head.add(band);
  scene.add(staff.g);

  // 料理
  const dishes = TL.DISH_KIND.map((k, i) => { const d = DISH_MAKERS[k](); d.rotation.y = (i % 2) * 0.4 - 0.2; scene.add(d); return d; });
  // ジョッキ：各席に1つ。幹事のぶんは手に持つ用にもう1つ
  const foamM = M(0xfffaf0, { roughness: 0.9 });
  const jugs = [];
  for (const s of [-1, 1]) for (const z of SEAT_Z) { const j = makeJug(foamM); j.position.set(s * 0.5, TABLE_Y, z + 0.38); scene.add(j); jugs.push(j); }
  const heroJugTable = jugs[0], capyJugTable = jugs[5];
  const heroJug = makeJug(foamM); hero.armR.add(heroJug); heroJug.position.set(0, -1.2, 0.12);

  // カピバラ
  const capy = makeCapybara(); scene.add(capy.g);
  const capyJug = makeJug(foamM); scene.add(capyJug);

  // カメラ：場面ごとの位置と注視点。場面の中ではゆっくり寄る
  const SHOTS = [
    [0, T.s2, [1.2, 8.2, 10.6], [-0.4, 0.6, -1.4], 0.05],
    [T.s2, T.s3, [2.0, 3.4, 6.6], [-1.3, 2.4, 1.7], 0.08],
    [T.s3, T.s4, [-0.2, 9.4, 9.8], [-0.7, 0.4, -1.4], 0.05],
    [T.s4, T.s5, [-0.4, 4.6, 7.8], [-1.0, 1.5, 0.4], 0.06],
    [T.s5, T.s6, [1.4, 3.6, 5.6], [-1.5, 1.9, 1.9], 0.08],
    [T.s6, T.shoji, [-0.9, 4.8, 8.4], [-1.7, 1.8, 0.6], 0.05],
    [T.shoji, T.capySit, [0.3, 7.6, 10.2], [0.2, 0.8, -2.0], 0.04],
    [T.capySit, TL.DUR, [1.0, 3.4, 9.0], [0.3, 1.5, 2.0], 0.06],
  ];
  const camAt = t => {
    let i = SHOTS.findIndex(s => t < s[1]); if (i < 0) i = SHOTS.length - 1;
    const [a, b, p, l, z] = SHOTS[i], k = clamp((t - a) / (b - a));
    const pos = V3(...p), look = V3(...l); pos.lerp(look, z * k);
    // 最後の2場面のつなぎ（7→8）は 0.8秒かけて動く
    if (i === SHOTS.length - 1) { const m = sstep(a, a + 0.8, t), [, , p0, l0, z0] = SHOTS[i - 1]; const pp = V3(...p0).lerp(V3(...l0), z0); pos.lerp(pp, 1 - m); look.lerp(V3(...l0), 1 - m); }
    return [pos, look];
  };

  function update(t) {
    updRoom(t);
    const [cp, cl] = camAt(t); cam.position.copy(cp); cam.lookAt(cl);
    cam.fov = lerp(42, 50, sstep(T.capySit, T.capySit + 0.8, t)); cam.updateProjectionMatrix();

    // ---- 幹事 ----
    const phoneK = t >= T.s2 && t < T.s3 ? sstep(T.s2, T.s2 + 0.4, t) : 0;
    const raise = sstep(T.raise, T.raise + 0.35, t) * (1 - sstep(T.kanpaiEnd, T.kanpaiEnd + 0.3, t));
    const order = sstep(T.karaage - 0.2, T.karaage + 0.1, t) * (1 - sstep(T.karaageEnd - 0.2, T.karaageEnd + 0.1, t));
    const raise2 = sstep(T.raise2, T.raise2 + 0.4, t);
    const rest = -0.85;
    hero.armR.rotation.x = rest + (-1.75 - rest) * phoneK + (-2.3 - rest) * raise + (-1.75 - rest) * raise2;
    hero.armL.rotation.x = rest + (-1.65 - rest) * phoneK + (-2.7 - rest) * order;
    hero.armR.rotation.z = 0.25 * phoneK; hero.armL.rotation.z = -0.25 * phoneK;
    hero.inner.rotation.x = 0.25 * raise2;
    phone.visible = phoneK > 0.01; phone.rotation.x = 1.75 - 0.6;
    // 頭：スマホを見る→正面→障子を見上げる→カピバラを見る
    const look = sstep(T.look, T.look + 0.25, t) * (1 - sstep(T.capySit - 0.4, T.capySit, t));
    hero.head.rotation.x = 0.4 * phoneK - 0.25 * look + 0.15 * (t >= T.s5 && t < T.s6 ? sstep(T.flat, T.flat + 0.3, t) : 0);
    hero.head.rotation.y = 1.0 * look;
    // 目：21:00 に横線、障子で大きく、最後はにっこり
    const flat = t >= T.s5 && t < T.s6 ? sstep(T.flat, T.flat + 0.15, t) : 0;
    const big = sstep(T.look, T.look + 0.15, t) * (1 - sstep(T.capySit, T.capySit + 0.3, t));
    for (const e of hero.eyes) e.scale.set(1 + 0.6 * flat + 0.6 * big, 1 - 0.85 * flat + 0.6 * big, 1);
    hero.mouth.scale.set(1 + 0.6 * sstep(T.capySit, T.capySit + 0.3, t), 0.5 + 1.0 * big + 0.4 * sstep(T.capySit, T.capySit + 0.3, t), 0.4);

    // ---- ジョッキ ----
    jugs.forEach((j, i) => {
      const at = T.jugs + 0.08 * i, k = t < T.s4 ? 0 : sstep(at, at + 0.15, t);
      j.scale.setScalar(k); j.position.y = TABLE_Y + 0.3 * (1 - k); setFoam(j, t);
    });
    const heldR = raise > 0.01 || raise2 > 0.01;
    heroJugTable.visible = !heldR; heroJug.visible = heldR && t >= T.s4; setFoam(heroJug, t);
    heroJug.rotation.x = -hero.armR.rotation.x - hero.inner.rotation.x;

    // ---- 料理 ----
    dishes.forEach((d, i) => {
      const at = TL.DISH_AT[i], z = TL.DISH_Z[i], k = clamp((t - at) / 0.35);
      if (t < at) { d.scale.setScalar(0); return; }
      d.scale.setScalar(1);
      d.position.set(lerp(-2.3, 0, k), lerp(2.0, TABLE_Y, k) + 1.2 * k * (1 - k), z);
      if (d.userData.steam) d.userData.steam(t, true);
    });

    // ---- 店員 ----
    let sOn = false;
    if (t >= T.staffIn - 0.2 && t < T.s4) {
      sOn = true; const z = TL.staffZ(t), walking = t < T.staffOut;
      staff.g.position.set(-2.75, walking ? 0.06 * Math.abs(Math.sin(TAU * 2.5 * t)) : 0, z); staff.g.rotation.y = 0;
      staff.armR.rotation.x = -1.2; staff.armL.rotation.x = -1.2;
    } else if (t >= T.s6 && t < T.shoji + 0.3) {
      sOn = true; const k = clamp((t - T.staffLeave) / 1.0), z = lerp(0.2, -7.0, k);
      staff.g.position.set(-2.75, k > 0 && k < 1 ? 0.06 * Math.abs(Math.sin(TAU * 2.5 * t)) : 0, z);
      staff.g.rotation.y = lerp(Math.PI / 2, Math.PI, sstep(T.staffLeave, T.staffLeave + 0.25, t));
      staff.armR.rotation.x = 0; staff.armL.rotation.x = 0;
    }
    staff.g.scale.setScalar(sOn ? 1 : 0);

    // ---- カピバラ ----
    if (t < T.capyIn) { capy.g.scale.setScalar(0); }
    else {
      capy.g.scale.setScalar(1);
      const walkK = clamp((t - T.capyIn) / (T.capyAt - T.capyIn)), sitK = sstep(T.capyAt, T.capySit, t);
      const z = lerp(-7.2, SEAT_Z[0], walkK), x = lerp(2.7, SEAT_X - 0.05, sitK);
      capy.g.position.set(x, 0.14 * sitK, z);
      capy.g.rotation.y = lerp(0, -Math.PI / 2, sitK);
      capy.inner.rotation.x = -0.45 * sitK; capy.inner.position.y = -0.1 * sitK;
      const sw = walkK < 1 ? 0.7 * Math.sin(TAU * 4 * (t - T.capyIn)) : 0;
      capy.legs.forEach((l, i) => { l.rotation.x = (i === 0 || i === 3 ? sw : -sw); });
      // 乾杯：右の前脚でジョッキを持ち上げる
      const r2 = sstep(T.raise2, T.raise2 + 0.4, t);
      capy.legs[0].rotation.x += -1.5 * r2;
      capy.head.rotation.x = -0.15 * r2;
    }
    const capyHeld = t >= T.raise2;
    capyJugTable.visible = !capyHeld; capyJug.visible = capyHeld; setFoam(capyJug, t);
    // カピバラのジョッキは前脚の先にあるように動かし、幹事のジョッキの右へ寄せて当てる
    hero.g.updateMatrixWorld(true);
    const hp = heroJug.getWorldPosition(V3()), r2 = sstep(T.raise2, T.raise2 + 0.4, t);
    const target = hp.clone().add(V3(lerp(0.7, 0.31, sstep(T.raise2 + 0.3, T.clink, t)), 0, 0));
    capyJug.position.copy(V3(0.5, TABLE_Y, SEAT_Z[0] + 0.38).lerp(target, r2));
    capyJug.scale.setScalar(t < T.s4 ? 0 : sstep(T.jugs + 0.4, T.jugs + 0.55, t));
  }
  const headTop = f => () => f.head.getWorldPosition(V3()).add(V3(0, 0.85, 0));
  const anchors = { hero: headTop(hero), staff: () => staff.head.getWorldPosition(V3()).add(V3(1.1, 0.85, 0)) };
  const samples = t => (t >= T.capyIn && t < T.capySit ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.2, anchors };
}

// ============ 通知の札（自前の文字） ============
function createNotifs() {
  const root = document.getElementById('ui');
  const mk = (n) => {
    const e = document.createElement('div');
    e.style.cssText = 'position:absolute;left:90px;top:0;width:900px;box-sizing:border-box;padding:16px 26px 18px 120px;background:#fff;border-radius:30px;box-shadow:0 10px 24px rgba(0,0,0,.45);font-family:"Noto Sans CJK JP",sans-serif;font-weight:700;opacity:0;will-change:transform;';
    e.innerHTML = '<div style="position:absolute;left:24px;top:22px;width:76px;height:76px;border-radius:20px;background:#22b55a"><div style="position:absolute;left:14px;top:16px;width:48px;height:38px;border-radius:50%;background:#fff"></div></div>'
      + `<div style="font-size:34px;color:#666;line-height:1.2">${n.name}<span style="float:right;font-size:28px;color:#999">いま</span></div>`
      + `<div style="font-size:48px;color:#111;line-height:1.25">${n.text}</div>`;
    root.appendChild(e); return e;
  };
  const groups = [[TL.NOTIFS, T.s2, T.s3], [TL.LATE, T.s5, T.s6]].map(([list, from, to]) => ({ list, from, to, els: list.map(mk) }));
  const TOP = 500, STEP = 140;
  return t => {
    for (const g of groups) g.list.forEach((n, i) => {
      const e = g.els[i];
      if (t < g.from || t >= g.to || t < n.at) { e.style.opacity = 0; return; }
      const enter = sstep(n.at, n.at + 0.22, t);
      let p = 0; for (let j = i + 1; j < g.list.length; j++) p += sstep(g.list[j].at, g.list[j].at + 0.22, t);
      const y = TOP + p * STEP - 140 * (1 - enter);
      e.style.opacity = Math.min(enter, 1 - clamp(p - 3));
      e.style.transform = `translateY(${y}px) scale(${1 + 0.06 * (1 - enter)})`;
    });
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), notifs = createNotifs();
  for (const e of [ui.el.title, ui.el.header, ui.el.stamp]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>行けたら行く</b><br>が10人', { to: T.titleEnd });
    ui.header(t, '「行けたら行く」が10人');
    if (t >= T.titleEnd) ui.counter(t, { pill: '参加者', num: t >= T.count2 ? '2' : '1', unit: '／10人', popAt: t >= T.count2 ? T.count2 : T.titleEnd });
    notifs(t);
    for (const [a, b, s] of TL.TIMES) ui.note(t, s, a, b);
    ui.stamp(t, [[T.stamp, 'まだ行けたら行く', 1.1]]);
    ui.bubble(t, [[T.kanpai, T.kanpaiEnd, '乾杯'], [T.karaage, T.karaageEnd, '…唐揚げもう1つ']], room.anchors.hero(), room.cam, 0);
    ui.bubble(t, [[T.lastOrder, T.lastOrderEnd, 'ラストオーダーです']], room.anchors.staff(), room.cam, 1);
    for (const at of [T.s3, T.s4, T.s5, T.s6]) ui.flash(t, at, { pre: 0.06, post: 0.3 });
    ui.fade(t, TL.DUR, 0.35);
  }
  return { frame };
}
