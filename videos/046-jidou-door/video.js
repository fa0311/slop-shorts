// 046 自動ドアに気づかれない人
// 台本は script.md。時刻は timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import { DUR, FPS, T, DOOR, DOT, DOOR_MOVE } from './timeline.js';

export const meta = { title: '自動ドアに気づかれない人', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const DW = 1.7, DH = 3.85;                 // ドア1枚の幅と高さ
const SENSOR = V3(0, 4.35, 0.2);
const S = V3(0, 0, 1.4), WAIT = V3(1.8, 0, 3.4);
const NQ = 8;
const QSPOT = k => V3(k % 2 ? 0.15 : -0.15, 0, 2.75 + 0.78 * k);
const QFROM = k => V3(-7.5, 0, 3.2 + 0.8 * k);
const CARRY = k => V3(-1.65 + 1.1 * (k % 4), 0, k < 4 ? 0.7 : 1.7);
const INSIDE = [V3(1.0, 0, -2.0), V3(-0.9, 0, -3.0), V3(2.4, 0, -2.6), V3(0.2, 0, -3.6), V3(3.4, 0, -1.6), V3(-2.6, 0, -2.6), V3(1.6, 0, -3.8), V3(-0.4, 0, -1.9)];
const LIFT_Y = 3.35, LIFT_Z = 1.2;
const SHIRTS = [0x5b8def, 0xe25b6a, 0x47b39d, 0x9b6bd6, 0xf2c14e, 0x6c7a89, 0xd96c3a, 0x3fa7d6];

// 0→1→0 の開き具合（区間の一覧から）
function openness(list, t, mv) {
  let k = 0;
  for (const [a, b] of list) k = Math.max(k, sstep(a, a + mv, t) * (1 - sstep(b, b + mv, t)));
  return k;
}
const lit = t => DOT.some(([a, b]) => t >= a && t < b);

// 太もも・すねの2段の脚に付け替える（040 から写した）
function twoStepLegs(f, pantsC = 0x2b3140) {
  const old = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  for (const o of old) f.inner.remove(o);
  const pants = M(pantsC), shoe = M(0x3a2a22, { roughness: 0.5 });
  return [-0.22, 0.22].map(x => {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, 0); f.inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 12), pants); th.position.y = -0.25; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.15, 0.22, 6, 12), pants); sh.position.y = -0.25; knee.add(sh);
    const ft = mesh(new THREE.BoxGeometry(0.26, 0.12, 0.42), shoe); ft.position.set(0, -0.44, 0.08); knee.add(ft);
    return { hip, knee };
  });
}
function makePerson(shirt, o = {}) {
  const f = makeFigure({ standing: true, shirt, ...o });
  const legs = twoStepLegs(f, o.pants);
  return { ...f, legs };
}
// 姿勢を毎コマ初期化する
function rest(p) {
  p.g.rotation.set(0, 0, 0); p.inner.rotation.set(0, 0, 0); p.inner.position.set(0, 0, 0);
  p.armR.rotation.set(-0.15, 0, 0.08); p.armL.rotation.set(-0.15, 0, -0.08);
  p.head.rotation.set(0, 0, 0); p.head.scale.set(1, 1, 1);
  for (const e of p.eyes) e.scale.set(1, 1, 1);
  p.mouth.scale.set(1, 0.5, 0.4);
  for (const l of p.legs) { l.hip.rotation.set(0, 0, 0); l.knee.rotation.set(0, 0, 0); }
}
// 歩く・走る（ph は歩みの位相、a は振れ幅 0〜1）
function walk(p, ph, a, run = false) {
  const s = Math.sin(ph), m = run ? 1.5 : 1;
  p.legs.forEach((l, k) => { const sw = k ? -s : s; l.hip.rotation.x = -0.55 * sw * a * m; l.knee.rotation.x = 0.75 * Math.max(0, sw) * a * m; });
  p.armR.rotation.x = -0.15 + 0.5 * s * a * m; p.armL.rotation.x = -0.15 - 0.5 * s * a * m;
  p.inner.position.y = 0.07 * Math.abs(s) * a;
  if (run) p.inner.rotation.x = 0.25 * a;
}
// keys = [[t, x, z], ...] の折れ線を進む。dir は進む向き（止まっていれば null）
function track(keys, t) {
  if (t <= keys[0][0]) return { p: V3(keys[0][1], 0, keys[0][2]), mv: 0, dir: null };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (t < b[0]) {
      const k = (t - a[0]) / (b[0] - a[0]), dx = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dz);
      return { p: V3(lerp(a[1], b[1], k), 0, lerp(a[2], b[2], k)), mv: d > 0.01 ? 1 : 0, dir: d > 0.01 ? Math.atan2(dx, dz) : null };
    }
  }
  const l = keys[keys.length - 1]; return { p: V3(l[1], 0, l[2]), mv: 0, dir: null };
}

// ============ 猫（+x 向き、足の裏が y=0） ============
function makeCat() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.68; g.add(body);
  const fur = M(0xe6a15a, { roughness: 0.85 }), white = M(0xfff6ea, { roughness: 0.85 });
  const b = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), fur); b.rotation.z = Math.PI / 2; body.add(b);
  const belly = mesh(new THREE.SphereGeometry(0.3, 20, 14), white); belly.scale.set(1.5, 0.6, 0.9); belly.position.set(0.05, -0.15, 0); body.add(belly);
  const head = new THREE.Group(); head.position.set(0.55, 0.25, 0); body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.3, 28, 20), fur));
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), white); muzzle.position.set(0.22, -0.08, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.32, -0.02, 0); head.add(nose);
  for (const z of [-0.14, 0.14]) {
    const e = mesh(new THREE.SphereGeometry(0.05, 14, 10), M(0x1a1a12, { roughness: 0.2 }), false); e.position.set(0.25, 0.07, z); e.scale.set(0.6, 1.2, 1); head.add(e);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), fur); ear.position.set(-0.02, 0.3, z * 1.15); ear.rotation.set(z * -2, 0, -0.1); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.03, 0.28, z * 1.15); inn.rotation.set(z * -2, 0, -0.1); head.add(inn);
  }
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.15, 0), V3(-0.95, 0.4, 0), V3(-0.85, 0.65, 0)]);
  body.add(mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), fur));
  const legs = [];
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const p = new THREE.Group(); p.position.set(x, -0.2, z); body.add(p);
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.3, 6, 12), fur); l.position.y = -0.2; p.add(l);
    const f = mesh(new THREE.SphereGeometry(0.1, 12, 8), white); f.position.set(0.03, -0.42, 0); f.scale.set(1.2, 0.7, 1); p.add(f);
    legs.push(p);
  }
  return { g, legs, head };
}

// ============ 自動ドアのガラス1枚（中心が原点、下端が y=0） ============
function makeDoorPanel(side) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(DW - 0.1, DH - 0.14, 0.03), new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.4, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  glass.position.y = DH / 2; g.add(glass);
  const fm = M(0xb8bec6, { metalness: 0.7, roughness: 0.3 });
  for (const [w, h, x, y] of [[0.09, DH, -DW / 2 + 0.045, DH / 2], [0.09, DH, DW / 2 - 0.045, DH / 2], [DW, 0.1, 0, DH - 0.05], [DW, 0.16, 0, 0.08]]) {
    const b = mesh(new THREE.BoxGeometry(w, h, 0.08), fm, false); b.position.set(x, y, 0); g.add(b);
  }
  // 縦の取っ手（合わせ目の側）
  const hx = -side * (DW / 2 - 0.22);
  const handle = mesh(new THREE.BoxGeometry(0.07, 1.0, 0.07), M(0x6b7380, { metalness: 0.6, roughness: 0.3 }), false); handle.position.set(hx, 1.8, 0.09); g.add(handle);
  const handle2 = handle.clone(); handle2.position.z = -0.09; g.add(handle2);
  // 腰の高さの赤白の帯（ぶつからないための印）
  const band = new THREE.Mesh(new THREE.PlaneGeometry(DW - 0.12, 0.14), new THREE.MeshBasicMaterial({ map: canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e23b3b'; c.fillRect(i * w / 8, 0, w / 8, h); } }) }));
  band.position.set(0, 1.15, 0.02); g.add(band);
  const band2 = band.clone(); band2.rotation.y = Math.PI; band2.position.z = -0.02; g.add(band2);
  return g;
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9cc8ef);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [5, 12, 10], range: 12, env: 0.5 });

  // ---- 外：歩道、玄関マット、向かいの街 ----
  const paveT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#9a9ea6'; c.fillRect(0, 0, w, h); c.fillStyle = '#a7abb2'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); c.strokeStyle = 'rgba(50,55,60,.35)'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); }, [30, 25]);
  const pave = mesh(new THREE.PlaneGeometry(60, 50), M(0xffffff, { map: paveT, roughness: 0.9 }), false); pave.rotation.x = -Math.PI / 2; pave.position.set(0, 0, 25); scene.add(pave);
  const mat = mesh(new THREE.BoxGeometry(3.6, 0.03, 1.8), M(0x3b3f47, { roughness: 0.95 }), false); mat.position.set(0, 0.015, 0.95); scene.add(mat);
  const cityT = canvasTex(1024, 384, (c, w, h) => {
    const r = rng(7); c.fillStyle = '#9cc8ef'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w;) { const bw = 70 + r() * 110, bh = 140 + r() * 220; c.fillStyle = ['#c9c2b6', '#a9b3bd', '#d8cfc0', '#8f9aa6'][Math.floor(r() * 4)]; c.fillRect(x, h - bh, bw - 6, bh);
      c.fillStyle = 'rgba(70,90,120,.55)'; for (let y = h - bh + 14; y < h - 20; y += 26) for (let xx = x + 10; xx < x + bw - 20; xx += 22) c.fillRect(xx, y, 12, 14); x += bw; }
  });
  const city = new THREE.Mesh(new THREE.PlaneGeometry(90, 34), new THREE.MeshBasicMaterial({ map: cityT })); city.position.set(0, 15, 40); city.rotation.y = Math.PI; scene.add(city);

  // ---- 店の正面 ----
  const wallM = M(0xe9e4da, { roughness: 0.9 });
  const box = (w, h, d, x, y, z, m, sh = false) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, sh); b.position.set(x, y, z); b.castShadow = sh; scene.add(b); return b; };
  box(14, 0.9, 0.3, 0, 4.35, -0.15, M(0xd8d4cc, { roughness: 0.8 }));           // ドアの上の壁
  box(14, 5.0, 0.3, 0, 8.7, -0.15, wallM);                                      // 上の壁
  box(1.0, 11.2, 0.6, -6.5, 5.6, -0.1, M(0xcfc8bb));                            // 両脇の柱
  box(1.0, 11.2, 0.6, 6.5, 5.6, -0.1, M(0xcfc8bb));
  box(26, 11.2, 0.4, -20, 5.6, -0.3, M(0x8a7f74));                              // となりの建物
  box(26, 11.2, 0.4, 20, 5.6, -0.3, M(0x8a7f74));
  const alu = M(0xb8bec6, { metalness: 0.7, roughness: 0.3 });
  box(12, 0.16, 0.2, 0, 3.92, -0.05, alu);                                     // 梁
  for (const s of [-1, 1]) {
    box(4.3, 0.3, 0.16, s * 3.85, 0.15, -0.1, alu);                             // 腰板
    for (const x of [1.72, 3.2, 4.6, 6.0]) box(0.1, 3.9, 0.16, s * x, 1.95, -0.1, alu); // 縦の枠
    const fix = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.6), new THREE.MeshPhysicalMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false }));
    fix.position.set(s * 3.85, 2.1, -0.12); scene.add(fix);
  }
  // 看板
  const signT = canvasTex(1400, 150, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2f9e5b'; c.fillRect(0, 10, w, 22); c.fillStyle = '#f08a24'; c.fillRect(0, h - 32, w, 22);
    c.fillStyle = '#1f6f42'; c.font = 'bold 84px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('コンビニ', w / 2, h / 2 + 2);
  });
  const sign = mesh(new THREE.BoxGeometry(14, 1.5, 0.4), [wallM, wallM, wallM, wallM, M(0xffffff, { map: signT, emissive: 0xffffff, emissiveMap: signT, emissiveIntensity: 0.25 }), wallM], false);
  sign.position.set(0, 5.55, 0.05); scene.add(sign);
  // センサー（黒い箱と赤い点）
  box(0.9, 0.3, 0.34, SENSOR.x, SENSOR.y, SENSOR.z - 0.17 + 0.17, M(0x1b1d22, { roughness: 0.4 }));
  const dotOn = glowM(0xff2a2a, 3.2), dotOff = M(0x401010, { roughness: 0.3 });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), dotOff); dot.position.set(SENSOR.x + 0.22, SENSOR.y, SENSOR.z + 0.16); scene.add(dot);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), M(0x40444c, { roughness: 0.1, metalness: 0.5 })); lens.position.set(SENSOR.x - 0.18, SENSOR.y, SENSOR.z + 0.172); scene.add(lens);

  // 自動ドア
  const doors = [-1, 1].map(s => { const d = makeDoorPanel(s); scene.add(d); return { d, s }; });

  // ---- 店内 ----
  const inT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#ecebe6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 3; c.strokeRect(0, 0, w, h); }, [14, 10]);
  const inFloor = mesh(new THREE.PlaneGeometry(14, 10), M(0xffffff, { map: inT, roughness: 0.5 }), false); inFloor.rotation.x = -Math.PI / 2; inFloor.position.set(0, 0.004, -5); scene.add(inFloor);
  const inWall = M(0xf4f2ee, { roughness: 0.9 });
  box(14, 4.2, 0.2, 0, 2.1, -10, inWall);
  box(0.2, 4.2, 10, -6.2, 2.1, -5, inWall); box(0.2, 4.2, 10, 6.2, 2.1, -5, inWall);
  const ceil = mesh(new THREE.PlaneGeometry(14, 10), M(0xf6f6f2), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 3.95, -5); scene.add(ceil);
  for (const z of [-2.5, -5.5, -8.5]) for (const x of [-3, 0, 3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.5), glowM(0xffffff, 1.1)); p.position.set(x, 3.9, z); scene.add(p); }
  const inLight = new THREE.PointLight(0xffffff, 30, 14, 1.5); inLight.position.set(0, 3.6, -4); scene.add(inLight);
  // 棚と商品
  const shelfM = M(0xd9dde2, { roughness: 0.6, metalness: 0.2 });
  const boxes = [];
  const r = rng(46);
  for (const z of [-4.6, -7.2]) for (const sx of [-1, 1]) {
    const cx = sx * 3.3;
    box(4.4, 2.0, 0.9, cx, 1.0, z, shelfM, true);
    for (let lv = 0; lv < 4; lv++) for (const fz of [-1, 1]) for (let i = 0; i < 11; i++) {
      const w = 0.24 + r() * 0.12, h = 0.24 + r() * 0.16;
      boxes.push({ x: cx - 2.0 + i * 0.4, y: 0.35 + lv * 0.46 + h / 2, z: z + fz * 0.5, w, h, c: [0xe63946, 0xf4a261, 0x2a9d8f, 0xffd166, 0x457b9d, 0x8ac926, 0xff70a6, 0xffffff][Math.floor(r() * 8)] });
    }
  }
  // 奥の飲み物の冷蔵庫
  box(10, 3.0, 0.6, 0, 1.5, -9.6, M(0x30353d));
  for (let i = 0; i < 6; i++) for (let lv = 0; lv < 5; lv++) for (let j = 0; j < 8; j++) boxes.push({ x: -4.5 + i * 1.6 + j * 0.18, y: 0.35 + lv * 0.55 + 0.17, z: -9.25, w: 0.13, h: 0.34, c: [0x2a9d8f, 0xe63946, 0xffd166, 0x457b9d, 0xffffff][Math.floor(r() * 5)] });
  const goods = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.5 }), boxes.length);
  const mtx = new THREE.Matrix4(), col = new THREE.Color();
  boxes.forEach((b, i) => { mtx.compose(V3(b.x, b.y, b.z), new THREE.Quaternion(), V3(b.w, b.h, 0.25)); goods.setMatrixAt(i, mtx); goods.setColorAt(i, col.setHex(b.c)); });
  scene.add(goods);
  for (let lv = 0; lv < 5; lv++) { const p = new THREE.Mesh(new THREE.BoxGeometry(10, 0.04, 0.4), glowM(0xffffff, 0.9)); p.position.set(0, 0.32 + lv * 0.55, -9.1); scene.add(p); }

  // ---- 人物 ----
  const clerk = makePerson(0x2a9d8f, { cap: 0x2a9d8f }); clerk.g.position.set(-2.0, 0, -1.6); scene.add(clerk.g);
  const holder = new THREE.Group(); scene.add(holder);
  const hero = makePerson(0xf28c28); holder.add(hero.g);
  const cust = makePerson(0x5b8def, { pants: 0x5a4a3a }); scene.add(cust.g);
  const queue = Array.from({ length: NQ }, (_, k) => { const p = makePerson(SHIRTS[k], { pants: k % 3 ? 0x2b3140 : 0x4a5568 }); scene.add(p.g); return p; });
  const cat = makeCat(); cat.g.scale.setScalar(0.8); scene.add(cat.g);

  // 旗（両手）
  const flags = [hero.armR, hero.armL].map((arm, k) => {
    const g = new THREE.Group(); g.position.set(0, -0.86, 0.05); arm.add(g);
    const stick = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 8), M(0x8a5a2b)); stick.position.y = -0.45; g.add(stick);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.44), M(k ? 0xffffff : 0xe23b3b, { side: THREE.DoubleSide, roughness: 0.8 })); cloth.position.set(0, -0.88, 0.32); cloth.rotation.y = Math.PI / 2; g.add(cloth);
    if (k) { const sun = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), M(0xe23b3b, { side: THREE.DoubleSide })); sun.position.set(0.004, -0.88, 0.32); sun.rotation.y = Math.PI / 2; g.add(sun); }
    g.scale.setScalar(1e-4); return g;
  });

  // 落ち葉
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, -0.3); leafShape.quadraticCurveTo(0.22, -0.05, 0, 0.3); leafShape.quadraticCurveTo(-0.22, -0.05, 0, -0.3);
  const leaf = new THREE.Group(); scene.add(leaf);
  leaf.add(mesh(new THREE.ShapeGeometry(leafShape, 12), M(0xe07a1f, { side: THREE.DoubleSide, emissive: 0x5a2000, roughness: 0.7 })));
  const vein = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.6), M(0x9c4a10, { side: THREE.DoubleSide })); vein.position.z = 0.002; leaf.add(vein);
  leaf.scale.setScalar(1.3);

  // ---- 主人公の動き ----
  const H_YAW = Math.PI;
  function heroUpdate(t) {
    rest(hero); hero.g.position.set(0, 0, 0); holder.position.set(0, 0, 0); holder.rotation.set(0, 0, 0);
    let p = S.clone(), yaw = H_YAW;
    flags.forEach(f => f.scale.setScalar(1e-4));
    if (t < T.step0) {
      p = WAIT.clone(); yaw = Math.atan2(-WAIT.x, -WAIT.z);
      hero.head.rotation.y = 0.3 * sstep(0.3, 1.0, t) * (1 - sstep(1.6, 2.4, t));
    } else if (t < T.step1) {
      const k = (t - T.step0) / (T.step1 - T.step0); p = WAIT.clone().lerp(S, k); yaw = Math.atan2(S.x - WAIT.x, S.z - WAIT.z);
      walk(hero, TAU * 2.2 * (t - T.step0), 1);
    } else if (t < T.tries[1]) {
      const back = sstep(T.back0, T.back1, t) * (1 - sstep(T.fwd0, T.fwd1, t));
      p = S.clone().add(V3(0, 0, 0.7 * back));
      const moving = (t > T.back0 && t < T.back1) || (t > T.fwd0 && t < T.fwd1);
      if (moving) walk(hero, TAU * 3 * (t - T.back0), 0.8);
      hero.head.rotation.z = 0.32 * sstep(T.fwd1, T.fwd1 + 0.2, t);
      hero.head.rotation.x = -0.2 * sstep(3.7, 3.9, t) * (1 - sstep(4.2, 4.3, t));   // センサーを見上げる
    } else if (t < T.tries[2]) {
      // 2回目：両手を振る
      const w = Math.sin(TAU * 2 * (t - T.tries[1])), up = sstep(T.tries[1], T.tries[1] + 0.2, t);
      hero.armR.rotation.x = lerp(-0.15, -2.9, up); hero.armL.rotation.x = lerp(-0.15, -2.9, up);
      hero.armR.rotation.z = (0.3 + 0.45 * w) * up; hero.armL.rotation.z = -(0.3 - 0.45 * w) * up;
      for (const e of hero.eyes) e.scale.set(1.2, 1.2, 1);
      hero.mouth.scale.set(1.4, 1.2, 0.4);
    } else if (t < T.cat0 + 0.2) {
      // 3回目：ジャンプ
      for (const j of T.jumps) {
        const tau = (t - j) / T.jumpLen;
        if (tau > -0.15 && tau < 1.1) {
          const air = tau > 0 && tau < 1;
          p.y = air ? 0.9 * 4 * tau * (1 - tau) : 0;
          const crouch = air ? 0 : Math.exp(-((Math.min(Math.abs(tau), Math.abs(tau - 1)) / 0.07) ** 2));
          hero.inner.position.y = -0.18 * crouch;
          hero.legs.forEach(l => { l.hip.rotation.x = -0.5 * crouch - (air ? 0.35 * Math.sin(Math.PI * tau) : 0); l.knee.rotation.x = 0.9 * crouch + (air ? 0.7 * Math.sin(Math.PI * tau) : 0); });
          if (air) { hero.armR.rotation.x = -2.8; hero.armL.rotation.x = -2.8; hero.armR.rotation.z = 0.3; hero.armL.rotation.z = -0.3; }
        }
      }
    } else if (t < T.dash0) {
      // 猫が通る：振り返って見る → ドアが開いて驚く
      hero.head.rotation.y = 1.1 * sstep(8.35, 8.6, t) * (1 - sstep(8.75, 8.9, t));
      const sur = sstep(8.8, 8.9, t);
      for (const e of hero.eyes) e.scale.setScalar(1 + 0.6 * sur);
      hero.mouth.scale.set(1, 0.5 + 1.2 * sur, 0.4);
    } else if (t < T.hit1) {
      const k = (t - T.dash0) / (T.hit1 - T.dash0); p = S.clone().lerp(V3(0, 0, 0.62), k);
      walk(hero, TAU * 3.5 * (t - T.dash0), 1, true);
    } else if (t < T.tries[3]) {
      const k = sstep(T.hit1, T.hitBack, t); p = V3(0, 0, lerp(0.62, S.z, k)); p.y = 0.35 * Math.sin(Math.PI * clamp((t - T.hit1) / 0.3));
      hero.inner.rotation.x = -0.3 * Math.sin(Math.PI * k);
      hero.armR.rotation.set(-1.8, 0, 0.6); hero.armL.rotation.set(-1.8, 0, -0.6);
      for (const e of hero.eyes) e.scale.set(1.3, 0.25, 1);
      hero.head.scale.set(1.08, 1.08, lerp(0.8, 1, sstep(T.hit1, T.hit1 + 0.3, t)));
    } else if (t < T.tries[4]) {
      // 4回目：反復横とび
      const u = t - T.tries[3], s = Math.sin(TAU * 1.4 * u);
      p = S.clone().add(V3(0.85 * Math.sign(s) * Math.abs(s) ** 0.5, 0.18 * Math.abs(Math.cos(TAU * 1.4 * u)), 0));
      hero.legs.forEach((l, k) => { l.hip.rotation.z = (k ? 1 : -1) * 0.35; });
      hero.inner.rotation.z = -0.15 * s;
      hero.armR.rotation.z = 0.5; hero.armL.rotation.z = -0.5;
    } else if (t < T.tries[5]) {
      // 5回目：踊る
      const u = t - T.tries[4], s = Math.sin(TAU * 1.5 * u);
      hero.inner.rotation.y = 0.55 * s; hero.g.rotation.z = 0.12 * Math.sin(TAU * 0.75 * u);
      hero.inner.position.y = 0.12 * Math.abs(Math.sin(TAU * 1.5 * u));
      hero.armR.rotation.set(-1.6 - 1.2 * s, 0, 0.4); hero.armL.rotation.set(-1.6 + 1.2 * s, 0, -0.4);
      hero.legs.forEach((l, k) => { const v = Math.max(0, k ? s : -s); l.hip.rotation.x = -0.6 * v; l.knee.rotation.x = 1.0 * v; });
      hero.mouth.scale.set(1.4, 1.0, 0.4);
    } else if (t < T.gather0) {
      // 6回目：両手に旗
      const u = t - T.tries[5], s = Math.sin(TAU * 1.4 * u), pop = sstep(T.tries[5], T.tries[5] + 0.15, t);
      flags.forEach(f => f.scale.setScalar(pop));
      hero.armR.rotation.set(lerp(-0.6, -2.9, 0.5 + 0.5 * s), 0, 0.5); hero.armL.rotation.set(lerp(-0.6, -2.9, 0.5 - 0.5 * s), 0, -0.5);
      hero.mouth.scale.set(1.3, 1.1, 0.4);
    } else if (t < T.gather1) {
      hero.head.rotation.y = 0.8 * Math.sin(TAU * 1.2 * (t - T.gather0));
    } else if (t < T.drop) {
      // 7回目：持ち上げられてセンサーにかざされる
      const k1 = sstep(T.gather1, T.lift1, t), k2 = sstep(T.lift1, T.tilt1, t);
      hero.g.rotation.y = H_YAW;
      holder.position.copy(V3(0, 0, LIFT_Z + 0.2).lerp(V3(-1.5, LIFT_Y, LIFT_Z), k1)).add(V3(0, 0.25 * k2, 0));
      holder.rotation.z = -Math.PI / 2 * k1 + 0.35 * k2;
      const wig = Math.sin(TAU * 2.5 * (t - T.lift1)) * k2;
      hero.armR.rotation.set(-2.9 + 0.15 * wig, 0, 0.15); hero.armL.rotation.set(-2.9 - 0.15 * wig, 0, -0.15);
      hero.legs.forEach((l, k) => { l.hip.rotation.x = 0.2 * wig * (k ? 1 : -1); });
      for (const e of hero.eyes) e.scale.setScalar(1.25);
      return;
    } else if (t < T.up1) {
      // 落とされる → 起き上がる
      hero.g.rotation.y = H_YAW;
      const fall = clamp((t - T.drop) / (T.dropLand - T.drop)), up = sstep(T.up0, T.up1, t);
      const top = V3(-1.5, LIFT_Y + 0.25, LIFT_Z), ground = V3(-1.5, 0.5, LIFT_Z + 0.3);
      holder.position.copy(top.clone().lerp(ground, fall * fall)).lerp(V3(-0.3, 0, 2.0), up);
      holder.rotation.z = lerp(lerp(-Math.PI / 2 + 0.35, -Math.PI / 2, fall), 0, up);
      for (const e of hero.eyes) e.scale.set(1.3, 0.25, 1);
      return;
    } else if (t < T.run1) {
      const k = (t - T.up1) / (T.run1 - T.up1); p = V3(-0.3, 0, 2.0).lerp(V3(0, 0, 0.62), k); yaw = Math.atan2(0.3, -1.38);
      walk(hero, TAU * 3.5 * (t - T.up1), 1, true);
      for (const e of hero.eyes) e.scale.setScalar(1.3);
    } else {
      // ガラスに顔をつける
      p = V3(0, 0, 0.72); hero.inner.rotation.x = 0.1;
      hero.head.scale.set(1.06, 1.04, 0.82);
      hero.armR.rotation.set(-2.25, 0, 0.35); hero.armL.rotation.set(-2.25, 0, -0.35);
      const flat = sstep(T.flat, T.flat + 0.12, t);
      for (const e of hero.eyes) e.scale.set(1 + 0.4 * flat, 1 - 0.82 * flat, 1);
      hero.mouth.scale.set(1.2, 0.3, 0.4);
    }
    hero.g.position.copy(p); hero.g.rotation.y = yaw;
  }

  // ---- 行列 ----
  function queueUpdate(t) {
    queue.forEach((q, k) => {
      rest(q);
      const t0 = T.qIn + T.qGap * k, from = QFROM(k), spot = QSPOT(k), carry = CARRY(k), ins = INSIDE[k];
      q.g.scale.setScalar(t < t0 ? 1e-4 : 1);
      let p, yaw = Math.PI;
      if (t < T.gather0) {
        const k1 = clamp((t - t0) / T.qWalk); p = from.clone().lerp(spot, k1);
        if (k1 > 0 && k1 < 1) { yaw = Math.atan2(spot.x - from.x, spot.z - from.z); walk(q, TAU * 2.4 * (t - t0), 1); }
        else { q.head.rotation.y = 0.25 * Math.sin(1.3 * t + k); q.head.rotation.x = -0.15; if (k1 >= 1 && t > T.tries[3]) q.mouth.scale.set(1, 0.9, 0.4); }
      } else if (t < T.rush0 + T.rushGap * k) {
        const k1 = clamp((t - T.gather0 - 0.03 * k) / 0.55); p = spot.clone().lerp(carry, k1);
        if (k1 < 1) { yaw = Math.atan2(carry.x - spot.x, carry.z - spot.z); walk(q, TAU * 3 * t, 1); }
        else {
          const up = sstep(T.gather1 - 0.05, T.lift1 - 0.1, t), drop = sstep(T.drop, T.drop + 0.15, t);
          const a = lerp(-0.2, -3.0, up * (1 - drop)) + 0.08 * Math.sin(TAU * 2.5 * t + k) * sstep(T.lift1, T.tilt1, t);
          q.armR.rotation.set(a, 0, 0.12); q.armL.rotation.set(a, 0, -0.12);
          q.head.rotation.x = -0.4 * up; q.mouth.scale.set(1.2, 1.0, 0.4);
          q.inner.position.y = -0.05 * up;
        }
      } else {
        const r0 = T.rush0 + T.rushGap * k, u = clamp((t - r0) / T.rushLen);
        const door = V3(clamp(carry.x * 0.35, -0.6, 0.6), 0, -0.3);
        const a = u < 0.45 ? carry : door, b = u < 0.45 ? door : ins, kk = u < 0.45 ? u / 0.45 : (u - 0.45) / 0.55;
        p = a.clone().lerp(b, kk);
        if (u < 1) { yaw = Math.atan2(b.x - a.x, b.z - a.z); walk(q, TAU * 3.6 * t, 1, true); for (const e of q.eyes) e.scale.setScalar(1.3); q.mouth.scale.set(1.3, 1.3, 0.4); }
        else { yaw = Math.PI + (k % 2 ? 0.9 : -0.9) + 0.3 * Math.sin(k); q.head.rotation.y = 0.3 * Math.sin(0.9 * t + k); }
      }
      q.g.position.copy(p); q.g.rotation.y = yaw;
    });
  }

  function update(t) {
    // ドアとセンサー
    const k = openness(DOOR, t, DOOR_MOVE);
    for (const { d, s } of doors) d.position.set(s * (DW / 2 + DW * k), 0.02, 0.03);
    dot.material = lit(t) ? dotOn : dotOff;

    // 前の客
    rest(cust);
    const c = track([[0, -2.4, 7.0], [T.c0Door, -0.2, 2.0], [T.c0In, 0, -2.6], [T.c0Shelf, -2.4, -3.3]], t);
    cust.g.position.copy(c.p); cust.g.rotation.y = c.dir ?? -Math.PI / 2;
    if (c.mv) walk(cust, TAU * 2.2 * t, 1);
    if (t > T.c0Shelf) { cust.head.rotation.x = 0.15; cust.armR.rotation.x = -1.2 * sstep(T.c0Shelf, T.c0Shelf + 0.4, t); }

    // 店員
    rest(clerk);
    clerk.g.rotation.y = t < T.endCam ? 0.6 : 1.0;
    if (t >= T.wave) {
      const up = sstep(T.wave, T.wave + 0.25, t);
      clerk.armR.rotation.set(lerp(-0.15, -2.8, up), 0, (0.25 + 0.45 * Math.sin(TAU * 2.5 * (t - T.wave))) * up);
      clerk.mouth.scale.set(1.5, 1.0, 0.4);
    }

    heroUpdate(t);
    queueUpdate(t);

    // 猫
    const ck = clamp((t - T.cat0) / (T.cat1 - T.cat0));
    cat.g.position.set(lerp(-5, 4.5, ck), 0, 2.7);
    cat.g.scale.setScalar(t < T.cat0 || t > T.cat1 ? 1e-4 : 0.8);
    cat.legs.forEach((l, i) => { l.rotation.z = 0.5 * Math.sin(TAU * 2.6 * t + (i === 0 || i === 3 ? 0 : Math.PI)); });
    cat.head.rotation.y = -0.5 * sstep(8.5, 8.7, t) * (1 - sstep(9.2, 9.4, t));

    // 落ち葉
    const lt = t - T.leaf0;
    if (lt < 0 || t > T.endCam) leaf.scale.setScalar(1e-4);
    else {
      leaf.scale.setScalar(1.3);
      const y = Math.max(0.03, 7.5 - 2.6 * lt);
      leaf.position.set(0.2 + 0.7 * Math.sin(TAU * 0.5 * lt), y, 0.75);
      leaf.rotation.set(y > 0.05 ? 0.3 : -Math.PI / 2, 0, y > 0.05 ? 0.8 * Math.cos(TAU * 0.5 * lt) : 0.6);
    }

    // カメラ
    const sh = shotAt(t), kc = sstep(sh.a, sh.b, t);
    cam.fov = sh.f; cam.updateProjectionMatrix();
    cam.position.copy(sh.l).add(sh.p.clone().sub(sh.l).multiplyScalar(1 - 0.05 * kc)); cam.lookAt(sh.l);
  }
  const A = { p: V3(4.4, 3.3, 8.6), l: V3(-0.2, 2.3, 0.5), f: 52 };
  const B = { p: V3(1.8, 8.2, 13.6), l: V3(-0.1, 1.6, 2.6), f: 50 };
  const C = { p: V3(3.4, 2.2, 7.6), l: V3(-0.1, 3.3, 0.6), f: 55 };
  const D = { p: V3(2.4, 3.0, -6.6), l: V3(-0.5, 2.3, -0.2), f: 58 };
  function shotAt(t) {
    const tq = Math.floor(t * FPS + 1e-4) / FPS;
    if (tq < T.tries[3]) return { ...A, a: 0, b: T.tries[3] };
    if (tq < T.gather0) return { ...B, a: T.tries[3], b: T.gather0 };
    if (tq < T.rush0) return { ...C, a: T.gather0, b: T.rush0 };
    if (tq < T.endCam) return { ...B, a: T.rush0, b: T.endCam };
    return { ...D, a: T.endCam, b: DUR };
  }
  const fast = t => ((t > T.rush0 && t < T.run1 + 0.1) || (t > 7.0 && t < 8.4) || (t > T.dash0 && t < T.hitBack) ? 16 : 8);
  return { scene, cam, update, samples: fast, bloom: () => 0.25, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>自動ドア</b>に<br>気づかれない人', { from: 0, to: T.titleEnd });
    ui.header(t, '自動ドアに気づかれない人', { from: T.header, to: DUR });
    if (t >= T.tries[0] && t < T.endCam) {
      let n = 0, at = 0;
      T.tries.forEach((s, i) => { if (t >= s) { n = i + 1; at = s; } });
      ui.counter(t, { pill: '挑戦', num: String(n), unit: '回目', popAt: at });
    }
    ui.stamp(t, [[T.stamp, '0／8', T.stampLen]]);
    ui.flash(t, T.endCam, { pre: 0.06, post: 0.3 });
    ui.fade(t, DUR, 0.4);
  }
  return { frame };
}
