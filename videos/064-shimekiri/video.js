// 064 締切が向こうから歩いてくる
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng } from '../../lib/util.js';
import { DUR, FPS, T, shadowZ, steps, LIGHTS, days, DAY_CHANGES } from './timeline.js';

export const meta = { title: '締切が向こうから歩いてくる', duration: DUR, fps: FPS };

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const HX = -0.6; // 主人公の x
const DARK = 0.15; // 消えた区画の明るさ

// ============ 廊下（電灯ごとの区画に分けて、区画ごとに暗くできるようにする） ============
function makeCorridor(scene) {
  const floorT = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#d8d2c6'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#bdb6a8'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2);
    c.strokeStyle = '#8f887a'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke();
  }, [3, 4]);
  const wallT = canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#e4ded0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#8b8577'; c.fillRect(0, h - 40, w, 40); // 幅木
    c.fillStyle = '#c4bdae'; c.fillRect(0, h * 0.55, w, 10); // 腰の線
  }, [2, 1]);
  const sections = [];
  const addSection = (z0, z1, lightZ) => {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    const fM = new THREE.MeshStandardMaterial({ map: floorT, roughness: 0.55 });
    const wM = new THREE.MeshStandardMaterial({ map: wallT, roughness: 0.8 });
    const cM = M(0xb8b2a5, { roughness: 0.9 });
    const dM = M(0x7a5236, { roughness: 0.6 });
    const floor = mesh(new THREE.PlaneGeometry(6, len), fM, false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, zc); scene.add(floor);
    const ceil = mesh(new THREE.PlaneGeometry(6, len), cM, false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 7, zc); scene.add(ceil);
    for (const s of [-1, 1]) { const wl = mesh(new THREE.PlaneGeometry(len, 7), wM, false); wl.rotation.y = -s * Math.PI / 2; wl.position.set(s * 3, 3.5, zc); scene.add(wl); }
    // 扉（区画ごとに左右交互）
    const side = Math.round(zc / 8) % 2 ? 1 : -1;
    const door = box(0.1, 4.2, 2.0, dM, false); door.position.set(side * 2.97, 2.1, zc); scene.add(door);
    const knob = mesh(new THREE.SphereGeometry(0.09, 10, 8), M(0xd9b25a, { metalness: 0.7, roughness: 0.3 }), false); knob.position.set(side * 2.88, 2.0, zc + 0.7); scene.add(knob);
    let lamp = null;
    if (lightZ != null) {
      lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      lamp.position.set(0, 6.94, lightZ); scene.add(lamp);
    }
    const base = { f: fM.color.clone(), w: wM.color.clone(), c: cM.color.clone(), d: dM.color.clone() };
    sections.push({ lightZ, fM, wM, cM, dM, lamp, base });
  };
  for (const z of LIGHTS) addSection(z - 4, z + 4, z);
  addSection(2, 12, null);
  addSection(-120, -110, null);
  const end = box(6, 7, 0.2, M(0x3a3a40), false); end.position.set(0, 3.5, -120); scene.add(end);
  // 区画の明るさ k（0..1）を入れる
  function set(sec, k) {
    const m = DARK + (1 - DARK) * k;
    sec.fM.color.copy(sec.base.f).multiplyScalar(m); sec.wM.color.copy(sec.base.w).multiplyScalar(m);
    sec.cM.color.copy(sec.base.c).multiplyScalar(m); sec.dM.color.copy(sec.base.d).multiplyScalar(m);
    if (sec.lamp) sec.lamp.material.color.setRGB(1, 0.96, 0.86).multiplyScalar(0.08 + 1.9 * k);
  }
  return { sections, set };
}

// ============ 人影（身長5.4、足元が原点、+z 向き） ============
function faceTex(lines, w, h, size) {
  return canvasTex(w, h, (c) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${size}px "Noto Sans CJK JP"`;
    lines.forEach((s, i) => c.fillText(s, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.05));
  });
}
function makeShade(faces) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const blk = M(0x0a0a0d, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.62, 1.25, 8, 20), blk); body.position.y = 3.35; inner.add(body);
  const head = new THREE.Group(); head.position.y = 4.92; inner.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.5, 28, 20), blk));
  const plates = faces.map(([tex, pw, ph]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, color: new THREE.Color(1.6, 1.6, 1.6), depthWrite: false }));
    p.position.set(0, 0, 0.52); head.add(p); return p;
  });
  const limb = (x, y, r, len) => { const p = new THREE.Group(); p.position.set(x, y, 0); inner.add(p); const a = mesh(new THREE.CapsuleGeometry(r, len, 6, 12), blk); a.position.y = -len / 2 - r * 0.6; p.add(a); return p; };
  const armR = limb(0.8, 4.25, 0.17, 1.75), armL = limb(-0.8, 4.25, 0.17, 1.75);
  const legR = limb(0.3, 2.45, 0.24, 1.95), legL = limb(-0.3, 2.45, 0.24, 1.95);
  const hand = new THREE.Object3D(); hand.position.set(0, -2.1, 0); armL.add(hand);
  return { g, inner, head, plates, armR, armL, legR, legL, hand };
}
function walkPose(s, ph, amp = 0.5) {
  const w = Math.sin(ph * Math.PI);
  s.armR.scale.y = s.armL.scale.y = 1;
  s.armR.position.set(0.8, 4.25, 0); s.armL.position.set(-0.8, 4.25, 0);
  s.legR.rotation.set(w * amp, 0, 0); s.legL.rotation.set(-w * amp, 0, 0);
  s.armR.rotation.set(-w * amp * 0.8, 0, 0.08); s.armL.rotation.set(w * amp * 0.8, 0, -0.08);
  s.inner.position.y = Math.abs(Math.cos(ph * Math.PI)) * 0.12 - 0.06;
}
function standPose(s) { for (const l of [s.legR, s.legL, s.armR, s.armL]) { l.rotation.set(0, 0, 0); l.scale.y = 1; } s.armR.position.set(0.8, 4.25, 0); s.armL.position.set(-0.8, 4.25, 0); s.armR.rotation.z = 0.08; s.armL.rotation.z = -0.08; s.inner.position.y = 0; }

// ============ 机の上の物 ============
function makeBook(col) {
  const g = new THREE.Group();
  const cov = box(0.2, 0.62, 0.46, M(col, { roughness: 0.5 })); cov.position.y = 0.31; g.add(cov);
  const pg = box(0.21, 0.56, 0.42, M(0xf5f1e6), false); pg.position.set(0, 0.31, 0.03); g.add(pg);
  return g;
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141418);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.2, pos: [0.6, 14, -9], range: 6 });
  sun.target.position.set(HX, 0, 1.2); scene.add(sun.target);
  const fill = new THREE.DirectionalLight(0xfff4e6, 1.0); fill.position.set(1, 6, 10); scene.add(fill);
  const cor = makeCorridor(scene);

  // 机と主人公
  const wood = M(0x9a6a3e, { roughness: 0.5 });
  const top = box(2.6, 0.1, 1.2, wood); top.position.set(HX, 1.3, 1.15); scene.add(top);
  for (const [x, z] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]]) { const l = box(0.1, 1.25, 0.1, wood); l.position.set(HX + x, 0.625, 1.15 + z); scene.add(l); }
  const hero = makeFigure({ shirt: 0x3f7fd8 }); hero.g.position.set(HX, 0, 0); scene.add(hero.g);

  const phone = new THREE.Group();
  const pb = mesh(new RoundedBoxGeometry(0.34, 0.6, 0.05, 3, 0.03), M(0xff6fa5, { roughness: 0.4 })); phone.add(pb);
  const lens = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), M(0x222222)); lens.rotation.x = Math.PI / 2; lens.position.set(-0.08, 0.2, 0.03); phone.add(lens);
  phone.position.set(HX, 2.0, 0.92); phone.rotation.x = -0.35; scene.add(phone);
  const glow = new THREE.PointLight(0x8fc8ff, 0, 3, 1.5); glow.position.set(HX, 2.2, 0.75); scene.add(glow);

  const manga = new THREE.Group();
  const covT = canvasTex(256, 360, (c, w, h) => {
    c.fillStyle = '#e2483d'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffe033'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 60 : 110; c.lineTo(w / 2 + Math.cos(a) * r, h * 0.45 + Math.sin(a) * r); } c.fill();
    c.fillStyle = '#ffffff'; c.fillRect(20, 20, w - 40, 46); c.fillStyle = '#222'; c.fillRect(30, h - 50, w - 60, 18);
  });
  for (const s of [-1, 1]) {
    const half = new THREE.Group(); half.position.set(0, 0, 0); half.rotation.y = s * 0.45; manga.add(half);
    const cv = mesh(new THREE.BoxGeometry(0.46, 0.66, 0.03), [M(0xe2483d), M(0xe2483d), M(0xe2483d), M(0xe2483d), new THREE.MeshStandardMaterial({ map: covT }), M(0xf5f1e6)]); cv.position.set(s * 0.23, 0, 0); half.add(cv);
  }
  manga.position.set(HX, 1.95, 0.95); scene.add(manga);

  const cloth = box(0.4, 0.05, 0.3, M(0x5ec2e8, { roughness: 0.9 })); scene.add(cloth);
  const books = [0xd64545, 0x3f9e5a, 0xe8b83a].map(c => { const b = makeBook(c); scene.add(b); return b; });

  const laptop = new THREE.Group(); laptop.position.set(HX, 1.35, 1.1); scene.add(laptop);
  const silver = M(0xc8ccd2, { roughness: 0.3, metalness: 0.5 });
  const lb = box(1.0, 0.05, 0.62, silver); laptop.add(lb);
  const lid = new THREE.Group(); lid.position.set(0, 0.02, 0.31); laptop.add(lid);
  const lp = box(1.0, 0.66, 0.04, silver); lp.position.y = 0.33; lid.add(lp); lid.rotation.x = 0.2;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.56), new THREE.MeshBasicMaterial({ color: 0x9fd0ff })); scr.position.set(0, 0.33, -0.025); scr.rotation.y = Math.PI; lid.add(scr);

  // 紙（飛ぶ）・煙・汗・渡す紙
  const paperM = new THREE.MeshStandardMaterial({ color: 0xfafafa, side: THREE.DoubleSide, roughness: 0.7 });
  const r = rng(64);
  const papers = Array.from({ length: 22 }, (_, k) => {
    const m = mesh(new THREE.PlaneGeometry(0.42, 0.58), paperM); scene.add(m);
    return { m, t0: T.type0 + 0.1 + k * 0.11, vx: (r() * 2 - 1) * 3.2, vy: 4 + r() * 2.5, vz: 0.5 + r() * 2.5, rx: (r() * 2 - 1) * 9, ry: (r() * 2 - 1) * 9, x0: (r() * 2 - 1) * 0.3 };
  });
  const puffs = Array.from({ length: 6 }, (_, k) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), new THREE.MeshStandardMaterial({ color: 0xb0b0b0, transparent: true, opacity: 0, depthWrite: false })); scene.add(m);
    return { m, ph: k / 6, dx: (r() * 2 - 1) * 0.6 };
  });
  const dropM = M(0x7fd3ff, { roughness: 0.1 });
  const drops = [0, 1, 2].map(k => { const d = mesh(new THREE.SphereGeometry(0.07, 12, 10), dropM, false); scene.add(d); return { d, side: k === 1 ? 1 : -1, ph: k / 3 }; });
  const sheet = mesh(new THREE.PlaneGeometry(0.5, 0.68), paperM); scene.add(sheet);

  // 人影
  const shade = makeShade([[faceTex(['12/31'], 512, 256, 170), 1.0, 0.5], [faceTex(['今日'], 512, 256, 200), 1.0, 0.5]]);
  scene.add(shade.g);
  const next = makeShade([[faceTex(['次の', '締切'], 512, 512, 210), 0.95, 0.95]]);
  next.g.scale.setScalar(1.25); scene.add(next.g);

  const front0 = { p: V3(0.3, 4.6, 7.6), l: V3(0, 2.4, -6) };
  const front1 = { p: V3(0.6, 4.3, 7.0), l: V3(0, 2.4, -4) };
  const over = { p: V3(1.0, 2.9, 2.7), l: V3(HX, 4.6, -1.9) };
  const tmpP = V3(), tmpL = V3(), tv = V3();

  function setArms(rxR, rzR, rxL, rzL) { hero.armR.rotation.set(rxR, 0, rzR); hero.armL.rotation.set(rxL, 0, rzL); }

  function update(t) {
    const typing = t >= T.type0;
    // ---------- 人影 ----------
    let sx, sz, sry = 0;
    if (!typing) {
      sz = shadowZ(t); sx = lerp(0.4, HX, sstep(-24, -2.5, sz));
      if (t < T.d1) walkPose(shade, steps(t), 0.5); else standPose(shade);
    } else if (t < T.back1) {
      sx = 1.75; sz = -1.6; sry = -0.35; standPose(shade);
      // 腕を組む → 受け取る
      const reach = sstep(T.hand, T.take, t);
      shade.armR.position.set(0.66, 3.75, 0.5); shade.armL.position.set(-0.66, lerp(3.6, 4.25, reach), lerp(0.62, 0, reach));
      shade.armR.rotation.set(-1.5, 0, -1.45); shade.armR.scale.y = 0.6;
      shade.armL.rotation.set(lerp(-1.5, -1.35, reach), 0, lerp(1.45, -0.35, reach)); shade.armL.scale.y = lerp(0.6, 1, reach);
      shade.head.rotation.x = 0.35 * Math.sin(clamp((t - T.nod0) / (T.nod1 - T.nod0)) * TAU) * (t > T.nod0 ? 1 : 0);
      sry = lerp(-0.35, Math.PI + 0.1, sstep(T.back0, T.back1, t));
      if (t > T.back0) { standPose(shade); shade.armL.rotation.set(-0.5, 0, -0.1); }
    } else {
      const u = t - T.back1;
      sx = 1.75; sz = -1.6 - 5 * u; sry = Math.PI + 0.1;
      walkPose(shade, 1.6 * u, 0.5); shade.armL.rotation.x = -0.5;
    }
    if (!typing) shade.head.rotation.x = 0;
    shade.g.position.set(sx, 0, sz); shade.g.rotation.y = sry;
    const isToday = t >= T.today;
    shade.plates[0].visible = !isToday; shade.plates[1].visible = isToday;

    // 次の人影
    if (t >= T.next) {
      const u = t - T.next;
      next.g.position.set(-1.6, 0, -55 + 17 * u); walkPose(next, 1.9 * u, 0.45);
    } else next.g.position.set(-1.6, 0, -140);

    // ---------- 電灯 ----------
    const fz = sz; // 人影の z
    for (const sec of cor.sections) {
      if (sec.lightZ == null) { cor.set(sec, 1); continue; }
      const k = 1 - clamp((fz - (sec.lightZ + 0.5)) / 1.2);
      cor.set(sec, typing ? (sec.lightZ >= -2 ? 0.35 : k) : k);
    }

    // ---------- 主人公 ----------
    hero.inner.position.y = 0; hero.inner.rotation.set(0, 0, 0); hero.head.rotation.set(0, 0, 0);
    hero.eyes.forEach(e => e.scale.set(1, 1, 1)); hero.mouth.scale.set(1, 0.5, 0.4);
    hero.g.rotation.y = 0;
    const hold = [-1.45, -0.42, -1.45, 0.42];
    let show = { phone: 0, manga: 0, cloth: 0, laptop: 0 };
    glow.intensity = 0;
    if (t < T.d20) {
      show.phone = 1; setArms(...hold);
      const lau = Math.abs(Math.sin(t * 3 * Math.PI));
      hero.inner.position.y = 0.06 * lau; hero.inner.rotation.z = 0.04 * Math.sin(t * 3 * Math.PI);
      hero.mouth.scale.set(2.2, 1.6, 0.6); hero.eyes.forEach(e => e.scale.set(1.1, 0.25, 1));
      glow.intensity = 0.8;
    } else if (t < T.d10) {
      show.manga = 1; setArms(-1.5, -0.5, -1.5, 0.5);
      hero.head.rotation.x = 0.18; hero.mouth.scale.set(1.6, 1.0, 0.5);
      hero.inner.rotation.z = 0.05 * Math.sin((t - T.d20) * 1.2 * TAU);
    } else if (t < T.d3) {
      show.cloth = 1;
      const wipe = Math.sin((t - T.d10) * 1.5 * TAU);
      hero.armR.rotation.set(-0.95, 0, 0.1 + 0.45 * wipe);
      hero.armL.rotation.set(-0.9 - 0.25 * sstep(9.3, 9.5, t), 0, 0.15 + 0.15 * Math.sin((t - 9.4) * 2.5 * TAU) * (t > 9.4 ? 1 : 0));
      hero.head.rotation.x = 0.3; hero.inner.rotation.z = 0.06 * wipe;
    } else if (t < T.turn0) {
      show.phone = 1; setArms(...hold);
      const gl = sstep(T.glance0, T.glance0 + 0.2, t) * (1 - sstep(T.glance1 - 0.2, T.glance1, t));
      hero.head.rotation.y = 1.1 * gl; hero.eyes.forEach(e => e.scale.set(1.3, 1.3, 1));
      hero.mouth.scale.set(1.2, 0.35, 0.4);
      if (t > T.video) glow.intensity = 1.6 + 0.6 * Math.sin(t * 7 * TAU);
      if (t > T.d1) { hero.eyes.forEach(e => e.scale.set(1.5, 1.5, 1)); glow.intensity *= 0.6; }
    } else if (t < T.type0) {
      // 振り向く
      show.phone = t < T.today ? 1 : 0;
      const k = sstep(T.turn0, T.turn1, t);
      hero.g.rotation.y = Math.PI * k;
      setArms(lerp(-1.45, -0.3, k), -0.42, lerp(-1.45, -0.3, k), 0.42);
      hero.head.rotation.x = -0.35 * k;
      if (t > T.today) { const j = t - T.today; hero.inner.position.y = Math.max(0, 2.2 * j - 9 * j * j); setArms(-2.6, 0.5, -2.6, -0.5); }
    } else if (t < T.hand) {
      show.laptop = 1;
      const f = 13 * TAU;
      hero.armR.rotation.set(-1.05 + 0.14 * Math.sin(t * f), 0, -0.25 + 0.1 * Math.sin(t * f * 0.77));
      hero.armL.rotation.set(-1.05 + 0.14 * Math.sin(t * f + 2), 0, 0.25 + 0.1 * Math.sin(t * f * 0.83 + 1));
      hero.inner.rotation.z = 0.04 * Math.sin(t * 11 * TAU); hero.head.rotation.x = 0.15;
      hero.eyes.forEach(e => e.scale.set(1.5, 1.5, 1)); hero.mouth.scale.set(1.3, 1.6, 0.5);
    } else {
      show.laptop = 1;
      const k = sstep(T.hand, T.hand + 0.4, t), back = sstep(T.take + 0.1, T.take + 0.5, t);
      hero.armR.rotation.set(lerp(-1.0, -1.55, k * (1 - back)), 0, lerp(0, 0.75, k * (1 - back)));
      hero.armL.rotation.set(-0.9, 0, 0.2);
      hero.head.rotation.y = 0.5 * k; hero.mouth.scale.set(1.8, 0.5, 0.4);
      hero.eyes.forEach(e => e.scale.set(1, 0.3 + 0.7 * (1 - k), 1));
    }
    phone.scale.setScalar(show.phone); manga.scale.setScalar(show.manga); cloth.scale.setScalar(show.cloth); laptop.scale.setScalar(show.laptop);
    scr.material.color.setHex(typing ? 0x9fd0ff : 0x9fd0ff);

    scene.updateMatrixWorld();
    // 布は右手の下
    if (show.cloth) { hero.armR.children[1].getWorldPosition(tv); cloth.position.set(tv.x, 1.38, tv.z); }
    // 本：最初は寝かせて積む、9.4〜10.8 で立てて並べる
    books.forEach((b, i) => {
      const k = sstep(9.5 + i * 0.4, 9.85 + i * 0.4, t);
      const pile = { x: HX - 0.95 + i * 0.12, y: 1.35 + i * 0.21 - 0.1 * (1 - 0), z: 1.25 + i * 0.05, rz: Math.PI / 2, ry: 0.3 * i - 0.3 };
      const st = { x: HX - 1.5 + i * 0.24, y: 1.35, z: 1.45, rz: 0, ry: 0 };
      b.position.set(lerp(pile.x, st.x, k), lerp(pile.y + 0.1, st.y, k) + Math.sin(k * Math.PI) * 0.4, lerp(pile.z, st.z, k));
      b.rotation.set(0, lerp(pile.ry, st.ry, k), lerp(pile.rz, st.rz, k));
    });
    // 汗
    drops.forEach(({ d, side, ph }) => {
      const on = t > T.glance0 && t < T.turn0;
      const u = ((t - T.glance0) * 1.4 + ph) % 1;
      d.scale.set(on ? 1 : 0, on ? 1.5 : 0, on ? 1 : 0);
      d.position.set(HX + side * (0.55 + 0.1 * u), 2.65 - 0.9 * u, 0.1);
    });
    // 紙
    for (const p of papers) {
      const u = t - p.t0;
      if (u < 0 || u > 1.6 || t > T.hand) { p.m.scale.setScalar(0); continue; }
      p.m.scale.setScalar(1);
      p.m.position.set(HX + p.x0 + p.vx * u, 1.6 + p.vy * u - 4.9 * u * u, 1.1 + p.vz * u);
      p.m.rotation.set(-1.2 + p.rx * u, p.ry * u, 0.3 * p.rx * u);
    }
    // 煙
    for (const p of puffs) {
      const on = t > T.type0 + 0.3 && t < T.hand + 0.6;
      const u = ((t - T.type0) * 0.9 + p.ph) % 1;
      p.m.position.set(HX + p.dx + 0.3 * u, 3.3 + 2.0 * u, -0.2 - 0.3 * u);
      p.m.scale.setScalar(0.4 + 1.2 * u); p.m.material.opacity = on ? 0.55 * Math.sin(u * Math.PI) : 0;
    }
    // 渡す紙：主人公の右手 → 人影の手
    if (t >= T.hand && t < DUR) {
      sheet.scale.setScalar(1);
      if (t < T.take) hero.armR.children[1].getWorldPosition(tv); else shade.hand.getWorldPosition(tv);
      sheet.position.copy(tv); sheet.rotation.set(0, -0.6, 0.1);
    } else sheet.scale.setScalar(0);

    // ---------- 光 ----------
    const near = sstep(T.d1 - 0.6, T.d1 + 0.4, t) * (1 - sstep(T.turn0, T.turn1, t));
    fill.intensity = 1.0 - 0.5 * near; sun.intensity = 0.6 + 2.0 * near;

    // ---------- カメラ ----------
    let fov = 52;
    if (t < T.turn0) {
      const z = sstep(T.d20, T.d1, t);
      tmpP.copy(front0.p).lerp(front0.l, 0.04 * z); tmpL.copy(front0.l);
    } else if (t < T.type0) {
      const k = sstep(T.turn0, T.turn1 + 0.2, t);
      tmpP.copy(front0.p).lerp(over.p, k); tmpL.copy(front0.l).lerp(over.l, k);
      if (t > T.today) { const j = t - T.today; tmpP.y += 0.12 * Math.sin(j * 9 * TAU) * Math.exp(-j * 4); }
    } else {
      tmpP.copy(front1.p); tmpL.copy(front1.l);
      if (t > T.zoom0) {
        const k = sstep(T.zoom0, T.zoom1, t);
        next.head.getWorldPosition(tv);
        tmpL.lerp(tv, k); fov = lerp(52, 13, k);
      }
    }
    cam.position.copy(tmpP); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(tmpL);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0.2, 0.9, 0)) };
  const samples = t => (t >= T.type0 && t < T.hand) ? 24 : 8;
  return { scene, cam, update, samples, bloom: () => 0.35, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>締切</b>が向こうから<br>歩いてくる', { from: 0, to: T.title });
    ui.header(t, '締切が向こうから歩いてくる', { from: T.title, to: DUR });
    if (t >= T.title && t < T.hand + 0.4) {
      const d = days(t), popAt = DAY_CHANGES.filter(c => c <= t).pop();
      ui.counter(t, { pill: '締切まで', num: String(d), unit: '日', color: d <= 1 ? '#ff4d4d' : '#ffe033', popAt });
    }
    ui.bubble(t, [[2.2, 3.9, 'まだ大丈夫']], main.anchors.hero(), main.cam, 0);
    ui.flash(t, T.today, { pre: 0.05, post: 0.3 });
    ui.flash(t, T.type0, { pre: 0.1, post: 0.25 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
