// 111 自信がないカーナビ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '自信がないカーナビ', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT, DRIVE } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// ============ 車 ============
// 前が +z。wheels を回し、lamps の明るさを変える
function makeCar(color, { driver = true, snow = false } = {}) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const paint = M(color, { roughness: 0.32, metalness: 0.25 });
  const dark = M(0x22252b, { roughness: 0.7 });
  const lower = mesh(new RoundedBoxGeometry(1.9, 0.72, 4.2, 4, 0.24), paint); lower.position.y = 0.66; body.add(lower);
  const glass = new THREE.MeshStandardMaterial({ color: 0x1c2a38, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.62 });
  const cabin = mesh(new RoundedBoxGeometry(1.7, 0.64, 2.2, 4, 0.16), glass); cabin.position.set(0, 1.26, -0.25); cabin.castShadow = false; body.add(cabin);
  const roof = mesh(new RoundedBoxGeometry(1.74, 0.12, 1.9, 2, 0.05), paint); roof.position.set(0, 1.6, -0.3); body.add(roof);
  for (const x of [-0.82, 0.82]) for (const z of [0.78, -0.25, -1.28]) { const p = mesh(new THREE.BoxGeometry(0.07, 0.62, 0.1), paint); p.position.set(x, 1.26, z); body.add(p); }
  for (const z of [2.12, -2.12]) { const b = mesh(new THREE.BoxGeometry(1.86, 0.22, 0.12), dark); b.position.set(0, 0.42, z); body.add(b); }
  const plate = mesh(new THREE.BoxGeometry(0.5, 0.22, 0.03), M(0xf4f4f0)); plate.position.set(0, 0.62, -2.14); body.add(plate);
  const head = glowM(0xfff4d8, 1.6), tail = glowM(0xff2a2a, 1.2);
  const lamps = { head: [], tail: [] };
  for (const x of [-0.62, 0.62]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), head.clone()); h.position.set(x, 0.78, 2.1); body.add(h); lamps.head.push(h);
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.06), tail.clone()); r.position.set(x, 0.8, -2.1); body.add(r); lamps.tail.push(r);
  }
  // ミラー
  for (const x of [-1.0, 1.0]) { const m = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.22), paint); m.position.set(x, 1.05, 0.7); body.add(m); }
  const wheels = [];
  const tireG = new THREE.CylinderGeometry(0.4, 0.4, 0.32, 24), hubG = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12);
  const tireM = M(0x151515, { roughness: 0.9 }), hubM = M(0xc8ccd2, { metalness: 0.8, roughness: 0.3 });
  for (const x of [-0.86, 0.86]) for (const z of [1.35, -1.35]) {
    const w = new THREE.Group(); w.position.set(x, 0.4, z); g.add(w);
    const tire = mesh(tireG, tireM); tire.rotation.z = Math.PI / 2; w.add(tire);
    const hub = mesh(hubG, hubM); hub.rotation.z = Math.PI / 2; w.add(hub);
    const spoke = mesh(new THREE.BoxGeometry(0.35, 0.06, 0.36), hubM); w.add(spoke);
    wheels.push(w);
  }
  if (driver) {
    const d = makeFigure({ shirt: 0x2f7df6 }); d.stool.visible = false;
    d.g.scale.setScalar(0.42); d.g.position.set(-0.42, 0.05, 0.05); body.add(d.g);
    for (const a of [d.armR, d.armL]) a.rotation.x = -1.15;
  }
  if (snow) { const s = mesh(new RoundedBoxGeometry(1.6, 0.16, 1.7, 2, 0.07), M(0xffffff, { roughness: 0.9 })); s.position.set(0, 1.72, -0.3); body.add(s); }
  return {
    g, body, wheels, lamps,
    roll(dist) { for (const w of wheels) w.rotation.x = dist / 0.4; },
    brake(k) { for (const r of lamps.tail) r.material.color.setHex(0xff2a2a).multiplyScalar(1.2 + 2.2 * k); },
    beam(k) { for (const h of lamps.head) h.material.color.setHex(0xfff4d8).multiplyScalar(1.6 + 4 * k); },
  };
}

// 曲線の値（Hermite）：keys = [[t, s, v]]
function hermite(keys, t) {
  if (t <= keys[0][0]) return keys[0][1] + keys[0][2] * (t - keys[0][0]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, s0, v0] = keys[i], [t1, s1, v1] = keys[i + 1];
    if (t <= t1) {
      const h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
      return (2 * u3 - 3 * u2 + 1) * s0 + (u3 - 2 * u2 + u) * h * v0 + (-2 * u3 + 3 * u2) * s1 + (u3 - u2) * h * v1;
    }
  }
  return keys.at(-1)[1];
}

// ============ 街の道のり ============
// 上から見て x 右、z 下。向き a は (cos a, sin a)。右折で a が増える
const LANE = 2.2;
function makePath() {
  const segs = []; let x = -LANE, z = 8, a = -Math.PI / 2, s = 0;
  const line = len => { segs.push({ L: true, x, z, a, len, s }); x += Math.cos(a) * len; z += Math.sin(a) * len; s += len; };
  const arc = (r, ang) => {
    const sg = Math.sign(ang), cx = x + sg * r * -Math.sin(a), cz = z + sg * r * Math.cos(a), len = r * Math.abs(ang);
    segs.push({ L: false, cx, cz, r, sg, a, ang, len, s });
    a += ang; x = cx + sg * r * Math.sin(a); z = cz - sg * r * Math.cos(a); s += len;
  };
  line(44.2); arc(6, Math.PI / 2); line(6); arc(LANE, Math.PI); line(2.6); arc(5, -Math.PI / 2); line(24.7);
  const marks = segs.map(g => g.s).concat([s]);
  function pose(d) {
    d = clamp(d, -40, s + 40);
    let g = segs[0]; for (const q of segs) if (d >= q.s) g = q;
    let u = d - g.s; if (g === segs.at(-1)) u = d - g.s; else u = Math.min(u, g.len);
    if (d < 0) { g = segs[0]; u = d; }
    if (g.L) return { x: g.x + Math.cos(g.a) * u, z: g.z + Math.sin(g.a) * u, a: g.a };
    const aa = g.a + g.ang * (u / g.len);
    return { x: g.cx + g.sg * g.r * Math.sin(aa), z: g.cz - g.sg * g.r * Math.cos(aa), a: aa };
  }
  return { pose, marks, total: s };
}
const PATH = makePath();
// 区切り：0 start, 1 arc1, 2 east, 3 uturn, 4 west, 5 arc2, 6 south, 7 end
const M_ = PATH.marks;
const DRIVE_KEYS = [
  [0, 0, 12], [DRIVE.arc1, M_[1], 10], [DRIVE.arc1End, M_[2], 9], [DRIVE.uturn, M_[3], 7],
  [DRIVE.uturnEnd, M_[4], 7], [DRIVE.arc2, M_[5], 9], [DRIVE.arc2End, M_[6], 12], [DRIVE.stop, M_[7], 0],
];
const distAt = t => hermite(DRIVE_KEYS, t);
const STOP = PATH.pose(M_[7]);
// 後ろの車（大通りの南行き、こちらの 6.6 後ろ）
const rearZ = t => STOP.z - 6.6 - 45 * (1 - sstep(TL.REAR.appear - 1.2, TL.REAR.stop, t)) ** 1.6;

// ============ 街 ============
const winTex = canvasTex(256, 512, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { g.fillStyle = (r * 7 + c * 3) % 5 === 0 ? '#ffe9a8' : '#5b6f86'; g.fillRect(18 + c * 60, 18 + r * 62, 42, 40); }
});
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd0f5); scene.fog = new THREE.Fog(0x9fd0f5, 60, 170);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [14, 30, 10], range: 30 }); scene.add(sun.target);
  const ground = mesh(new THREE.PlaneGeometry(500, 500), M(0xb9bcbf, { roughness: 0.9 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const roadTex = canvasTex(64, 256, (g, w, h) => { g.fillStyle = '#3a3d42'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f4f4'; g.fillRect(w / 2 - 3, 0, 6, h * 0.55); }, [1, 30]);
  const roadM = M(0xffffff, { map: roadTex, roughness: 0.85 });
  const plain = M(0x3a3d42, { roughness: 0.85 });
  const road = (x, z, w, l, rot) => { const r = mesh(new THREE.PlaneGeometry(w, l), rot ? roadM.clone() : roadM, false); r.rotation.x = -Math.PI / 2; if (rot) r.rotation.z = Math.PI / 2; r.position.set(x, 0.02, z); scene.add(r); return r; };
  road(0, -30, 10, 260);
  const crossTex = roadTex.clone(); crossTex.needsUpdate = true; crossTex.repeat.set(1, 20);
  for (const z of [-40, 2]) { const r = mesh(new THREE.PlaneGeometry(10, 200), M(0xffffff, { map: crossTex, roughness: 0.85 }), false); r.rotation.x = -Math.PI / 2; r.rotation.z = Math.PI / 2; r.position.set(0, 0.03, z); scene.add(r); }
  // 交差点の中は無地、横断歩道
  for (const z of [-40, 2]) {
    const c = mesh(new THREE.PlaneGeometry(10, 10), plain, false); c.rotation.x = -Math.PI / 2; c.position.set(0, 0.04, z); scene.add(c);
    const zebra = M(0xf2f2f2);
    for (const side of [-1, 1]) for (let i = -4; i <= 4; i++) {
      const a = mesh(new THREE.PlaneGeometry(0.6, 2.4), zebra, false); a.rotation.x = -Math.PI / 2; a.position.set(i * 1.05, 0.045, z + side * 6.4); scene.add(a);
      const b = mesh(new THREE.PlaneGeometry(2.4, 0.6), zebra, false); b.rotation.x = -Math.PI / 2; b.position.set(side * 6.4, 0.045, z + i * 1.05); scene.add(b);
    }
  }
  // 停止線（南行き、交差点Bの手前）
  const stopLine = mesh(new THREE.PlaneGeometry(4.6, 0.5), M(0xffffff), false); stopLine.rotation.x = -Math.PI / 2; stopLine.position.set(2.5, 0.05, -6.1); scene.add(stopLine);
  // ビル
  const r = rng(111), cols = [0xd8cbb8, 0xa9b4c2, 0xe7e2d8, 0x8f9aa6, 0xc9b49a, 0xb6c7b0, 0xe0c9c2];
  const mats = cols.map(c => M(c, { map: winTex, roughness: 0.75 }));
  const free = (x, z, w, d) => {
    const bands = [[-46.5, -33.5], [-4.5, 8.5]];
    if (Math.abs(x) - w / 2 < 7.5 && bands.some(([a, b]) => z + d / 2 > a && z - d / 2 < b)) return false;
    if (x > 0 && x - w / 2 < 17 && z + d / 2 > -18 && z - d / 2 < -7) return false; // コンビニ
    if (x + w / 2 > 5 && x - w / 2 < 34 && z + d / 2 > -64 && z - d / 2 < -25) return false; // U ターンが見えるように空ける
    return true;
  };
  const addB = (x, z, w, d) => { if (!free(x, z, w, d)) return; const h = 5 + r() * 12; const b = mesh(new THREE.BoxGeometry(w, h, d), mats[Math.floor(r() * mats.length)]); b.position.set(x, h / 2, z); scene.add(b); };
  for (const side of [-1, 1]) for (let z = -130; z < 60;) { const d = 7 + r() * 5, w = 7 + r() * 4; addB(side * (8.5 + w / 2), z + d / 2, w, d); z += d + 1; }
  for (const side of [-1, 1]) for (let x = 8; x < 90;) { const w = 7 + r() * 5, d = 7 + r() * 4; for (const zc of [-40, 2]) { const zz = zc + side * (8.5 + d / 2); if (Math.abs(zz - (side > 0 ? -40 : 2)) > 0 || true) addB(x + w / 2, zz, w, d); addB(-x - w / 2, zz, w, d); } x += w + 1; }
  // 街路樹
  const trunkM = M(0x6b4a2b), leafM = M(0x3f8f3a, { roughness: 0.8 });
  for (const x of [-6.3, 6.3]) for (let z = -120; z < 50; z += 11) {
    if ((z > -47 && z < -33) || (z > -5 && z < 9)) continue; if (x > 0 && z > -18 && z < -7) continue;
    const tr = mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.6, 8), trunkM); tr.position.set(x, 0.8, z); scene.add(tr);
    const lf = mesh(new THREE.SphereGeometry(0.95, 14, 10), leafM); lf.position.set(x, 2.2, z); scene.add(lf);
  }
  // コンビニ（大通りの東、交差点Aの南）
  const store = new THREE.Group(); store.position.set(11.5, 0, -13); scene.add(store);
  const wall = mesh(new THREE.BoxGeometry(8, 4, 7), M(0xf6f6f2)); wall.position.y = 2; store.add(wall);
  const signTex = canvasTex(512, 96, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f9d55'; g.fillRect(0, 0, w, 28); g.fillStyle = '#ff8a1c'; g.fillRect(0, 28, w, 14); g.fillStyle = '#2f6fd6'; g.fillRect(0, h - 22, w, 22);
    g.fillStyle = '#1f9d55'; g.font = 'bold 40px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('コンビニ', w / 2, 58);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 1.3), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.35 }));
  sign.rotation.y = -Math.PI / 2; sign.position.set(-4.03, 3.25, 0); store.add(sign);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 2.2), glowM(0xdff3ff, 1.1)); front.rotation.y = -Math.PI / 2; front.position.set(-4.02, 1.3, 0); store.add(front);
  for (const zz of [-1.6, 0, 1.6]) { const f = mesh(new THREE.BoxGeometry(0.08, 2.2, 0.1), M(0x9aa0a6)); f.position.set(-4.05, 1.3, zz); store.add(f); }
  // 遠くからも見える看板の柱（両面）
  const pyl = mesh(new THREE.BoxGeometry(0.3, 6.5, 0.3), M(0x9aa0a6)); pyl.position.set(-4.2, 3.25, -3.6); store.add(pyl);
  const pylTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f9d55'; g.fillRect(0, 0, w, 60); g.fillStyle = '#ff8a1c'; g.fillRect(0, 60, w, 24); g.fillStyle = '#2f6fd6'; g.fillRect(0, h - 50, w, 50);
    g.fillStyle = '#1f9d55'; g.font = 'bold 58px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('コンビニ', w / 2, 144);
  });
  const pylM = new THREE.MeshStandardMaterial({ map: pylTex, emissive: 0xffffff, emissiveMap: pylTex, emissiveIntensity: 0.4 });
  const pylB = mesh(new THREE.BoxGeometry(2.6, 2.6, 0.4), [M(0xffffff), M(0xffffff), M(0xffffff), M(0xffffff), pylM, pylM]); pylB.position.set(-4.2, 7.3, -3.6); store.add(pylB);
  for (const zz of [3.52, -3.52]) { const sg2 = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.95), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.35 })); sg2.position.set(0, 3.25, zz); if (zz < 0) sg2.rotation.y = Math.PI; store.add(sg2); }
  const lot = mesh(new THREE.PlaneGeometry(3, 7), M(0x55595e), false); lot.rotation.x = -Math.PI / 2; lot.position.set(-5.5, 0.03, 0); store.add(lot);
  // 信号（交差点Bの北の角、南行きの車に向く）
  const sig = new THREE.Group(); sig.position.set(6.2, 0, -4.8); scene.add(sig);
  const pole = mesh(new THREE.CylinderGeometry(0.12, 0.14, 5.4, 10), M(0x8a9097, { metalness: 0.5 })); pole.position.y = 2.7; sig.add(pole);
  const armB = mesh(new THREE.BoxGeometry(4, 0.14, 0.14), M(0x8a9097)); armB.position.set(-2, 5.2, 0); sig.add(armB);
  const box = mesh(new THREE.BoxGeometry(2.0, 0.66, 0.4), M(0x2a2d33)); box.position.set(-3.4, 5.2, 0); sig.add(box);
  const lampCols = [0x18d28c, 0xffc21a, 0xff3030], lampMs = lampCols.map(c => glowM(c, 0.2));
  lampMs.forEach((m, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), m); l.position.set(-3.4 + 0.62 - i * 0.62, 5.2, -0.21); l.rotation.y = Math.PI; sig.add(l); });
  // 車
  const car = makeCar(0xd7263d); scene.add(car.g);
  const rear = makeCar(0x2f6fd6); rear.g.rotation.y = 0; scene.add(rear.g);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamP = new THREE.Mesh(new THREE.CircleGeometry(1, 32), beamM); beamP.rotation.x = -Math.PI / 2; beamP.scale.set(1.6, 3.2, 1); scene.add(beamP);

  const carPose = t => PATH.pose(distAt(t));
  function update(t) {
    const d = distAt(t), p = PATH.pose(d);
    car.g.position.set(p.x, 0, p.z); car.g.rotation.y = Math.atan2(Math.cos(p.a), Math.sin(p.a));
    car.roll(d);
    const v = (distAt(t + 0.05) - distAt(t - 0.05)) / 0.1;
    car.body.rotation.x = -0.012 * clamp((distAt(t + 0.1) - 2 * d + distAt(t - 0.1)) / 0.01, -6, 6);
    car.brake(t > DRIVE.stop - 1.2 ? 1 : 0);
    // 後ろの車
    const rz = rearZ(t), vis = t > TL.REAR.appear - 1.2;
    rear.g.scale.setScalar(vis ? 1 : 0); rear.g.position.set(LANE, 0, rz); rear.roll(rz);
    const honk = Math.max(...TL.HONK.map(h => bump(t, h + 0.1, 0.12)));
    rear.beam(honk); rear.body.position.y = 0.04 * honk; rear.brake(t > TL.REAR.stop - 0.8 ? 1 : 0);
    beamM.opacity = 0.55 * honk; beamP.position.set(LANE, 0.06, rz + 4.8);
    // 信号
    const st = t < TL.SIGNAL.yellow ? 0 : t < TL.SIGNAL.red ? 1 : 2;
    lampMs.forEach((m, i) => m.color.setHex(lampCols[i]).multiplyScalar(i === st ? 2.2 : 0.18));
    // カメラ：斜め後ろの上から。向きは少し遅れて追う
    const pl = carPose(t - 0.3), al = pl.a;
    const k = sstep(TL.PULL[0], TL.PULL[1], t);
    // U ターンの間は上から見下ろす（ビルに入らないように）
    const u = sstep(DRIVE.arc1 + 0.6, DRIVE.uturn, t) * (1 - sstep(DRIVE.arc2 - 0.1, DRIVE.arc2End + 0.4, t));
    const D = lerp(10, 16, k), Hh = lerp(5.5, 10, k), side = lerp(-2.2, -3, k);
    const dx = Math.cos(al), dz = Math.sin(al);
    // 横へのずらしはいつも西（-x）へ。コンビニ（東）が画面に入るように
    const cx = p.x - dx * D - Math.abs(side), cz = p.z - dz * D;
    const look = V3(p.x + dx * lerp(2.5, -2, k), lerp(0.2, -0.6, k), p.z + dz * lerp(2.5, -2, k));
    // U ターンの間は、交差点Aの上の高い所から見下ろす（ビルに入らないように）
    cam.position.set(lerp(cx, -3, u), lerp(Hh, 30, u), lerp(cz, -22, u));
    cam.lookAt(look.lerp(V3(7, 0, -39), u));
    sun.position.set(p.x + 14, 30, p.z + 10); sun.target.position.set(p.x, 0, p.z);
    void v;
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, carPose };
}

// ============ 田んぼ道と山道（景色が後ろへ流れる） ============
const SPEED = 24;
const wrapZ = (z0, t, len = 200, far = -170) => ((((z0 + SPEED * t - far) % len) + len) % len) + far;
function buildCountry(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa6d8ff); scene.fog = new THREE.Fog(0xa6d8ff, 50, 190);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [12, 26, 6], range: 14 });
  const car = makeCar(0xd7263d); car.g.rotation.y = Math.PI; scene.add(car.g);
  // 道（流れる）
  const roadTex = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#3f4247'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f4f4'; g.fillRect(w / 2 - 3, 0, 6, h / 2); g.fillRect(2, 0, 3, h); g.fillRect(w - 5, 0, 3, h); }, [1, 40]);
  const road = mesh(new THREE.PlaneGeometry(8, 400), M(0xffffff, { map: roadTex, roughness: 0.85 }), false); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; scene.add(road);
  const field = new THREE.Group(), mount = new THREE.Group(); scene.add(field, mount);
  // 田んぼ：水を張った区画の絵柄
  const paddyTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a6b3f'; g.fillRect(0, 0, w, h);
    for (const [x, y] of [[6, 6], [134, 6], [6, 134], [134, 134]]) {
      g.fillStyle = '#7fb8a4'; g.fillRect(x, y, 116, 116);
      g.fillStyle = '#4f9a3a'; for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) g.fillRect(x + 6 + i * 12.5, y + 6 + j * 12.5, 5, 5);
    }
  }, [24, 24]);
  const fg = mesh(new THREE.PlaneGeometry(480, 480), M(0xffffff, { map: paddyTex, roughness: 0.4 }), false); fg.rotation.x = -Math.PI / 2; field.add(fg);
  const tile = 480 / 24;
  const poles = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Group(); const post = mesh(new THREE.CylinderGeometry(0.12, 0.15, 7, 8), M(0x8d8478)); post.position.y = 3.5; p.add(post);
    const bar = mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), M(0x8d8478)); bar.position.y = 6.5; p.add(bar);
    p.position.x = 6.2; field.add(p); poles.push([p, -i * 22]);
  }
  const hillM = M(0x4f8c46, { roughness: 0.9 });
  for (const [x, z, s] of [[-60, -160, 40], [30, -180, 55], [90, -150, 35], [-120, -120, 45]]) { const h = mesh(new THREE.SphereGeometry(s, 24, 12), hillM, false); h.scale.y = 0.4; h.position.set(x, 0, z); field.add(h); }
  const houses = [];
  for (let i = 0; i < 5; i++) {
    const hs = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(4, 2.6, 4), M(0xefe6d6)); b.position.y = 1.3; hs.add(b);
    const rf = mesh(new THREE.ConeGeometry(3.4, 1.8, 4), M(0x5a6e8c)); rf.position.y = 3.5; rf.rotation.y = Math.PI / 4; hs.add(rf);
    hs.position.x = (i % 2 ? -1 : 1) * (22 + i * 6); field.add(hs); houses.push([hs, -i * 41 - 15]);
  }
  // 山道
  const mg = mesh(new THREE.PlaneGeometry(480, 480), M(0x3d6b35, { roughness: 0.95 }), false); mg.rotation.x = -Math.PI / 2; mount.add(mg);
  const peakM = M(0x5d7a5a, { roughness: 0.9 }), capM = M(0xf4f6f8);
  for (const [x, z, r, h] of [[-50, -150, 45, 70], [40, -175, 55, 90], [110, -140, 40, 60], [-120, -130, 50, 65]]) {
    const pk = mesh(new THREE.ConeGeometry(r, h, 7), peakM, false); pk.position.set(x, h / 2 - 2, z); mount.add(pk);
    const cp = mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, 7), capM, false); cp.position.set(x, h - 2 - h * 0.15 + 0.5, z); mount.add(cp);
  }
  const trees = [], tr = rng(7), pineM = M(0x245a2c, { roughness: 0.9 }), trunkM = M(0x5b3d22);
  for (let i = 0; i < 70; i++) {
    const tg = new THREE.Group(), s = 0.8 + tr() * 0.8;
    const tk = mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.2, 6), trunkM); tk.position.y = 0.6; tg.add(tk);
    for (let j = 0; j < 3; j++) { const c = mesh(new THREE.ConeGeometry(1.4 - j * 0.35, 1.8, 8), pineM); c.position.y = 1.6 + j * 1.0; tg.add(c); }
    tg.scale.setScalar(s * 1.3); const side = i % 2 ? -1 : 1; tg.position.x = side * (6.5 + tr() * 22); mount.add(tg); trees.push([tg, -tr() * 200]);
  }
  const rails = [];
  for (let i = 0; i < 26; i++) {
    const rg = new THREE.Group();
    const bar = mesh(new THREE.BoxGeometry(0.08, 0.3, 7.8), M(0xf0f0f0, { metalness: 0.5, roughness: 0.4 })); bar.position.y = 0.75; rg.add(bar);
    const post = mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), M(0xd8d8d8)); post.position.y = 0.4; rg.add(post);
    rg.position.x = (i % 2 ? -1 : 1) * 4.6; mount.add(rg); rails.push([rg, -Math.floor(i / 2) * 8]);
  }
  function update(t) {
    const isField = t < CUT.mount;
    field.visible = isField; mount.visible = !isField;
    scene.background.setHex(isField ? 0xa6d8ff : 0x8fbfe6); scene.fog.color.copy(scene.background);
    const s = SPEED * t;
    road.position.z = s % 10; fg.position.z = s % tile; mg.position.z = 0;
    for (const [p, z0] of poles) p.position.z = wrapZ(z0, t, 198);
    for (const [h, z0] of houses) h.position.z = wrapZ(z0, t, 205);
    for (const [g, z0] of trees) g.position.z = wrapZ(z0, t, 200);
    for (const [g, z0] of rails) g.position.z = wrapZ(z0, t, 104, -96);
    car.roll(s); car.body.position.y = 0.025 * Math.sin(t * 13);
    const sw = Math.sin(t * 0.9) * 0.8;
    cam.position.set(-2.4 + sw, 5.2, 10.5); cam.lookAt(0 + sw * 0.3, 0.2, -2.5);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 砂浜 ============
function buildBeach(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd2ff); scene.fog = new THREE.Fog(0x8fd2ff, 80, 260);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.7, sun: 1.7, pos: [10, 24, 12], range: 14 });
  const sand = mesh(new THREE.PlaneGeometry(400, 300), M(0xe9d29a, { roughness: 0.95 }), false); sand.rotation.x = -Math.PI / 2; sand.position.z = 148; scene.add(sand);
  const wet = mesh(new THREE.PlaneGeometry(400, 4), M(0xc9ad72, { roughness: 0.5 }), false); wet.rotation.x = -Math.PI / 2; wet.position.set(0, 0.01, -1.2); scene.add(wet);
  const sea = mesh(new THREE.PlaneGeometry(600, 300), M(0x1f86c8, { roughness: 0.15, metalness: 0.2 }), false); sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.04, -152.8); scene.add(sea);
  const foamM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const foams = [0, 1, 2].map(i => { const f = new THREE.Mesh(new THREE.PlaneGeometry(400, 0.5 - i * 0.1), foamM.clone()); f.rotation.x = -Math.PI / 2; scene.add(f); return f; });
  const roadM = M(0x3f4247, { roughness: 0.85 });
  const road = mesh(new THREE.PlaneGeometry(8, 60), roadM, false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 44); scene.add(road);
  const palmT = M(0x8a6a44), palmL = M(0x3f9a3c, { roughness: 0.8 });
  for (const [x, z, s] of [[-9, 6, 1], [10, 12, 1.2], [-15, 24, 1.1], [14, 30, 0.9], [-24, 2, 1.3], [22, 0, 1.2]]) {
    const pg = new THREE.Group();
    for (let i = 0; i < 6; i++) { const seg = mesh(new THREE.CylinderGeometry(0.25 - i * 0.02, 0.3 - i * 0.02, 1.1, 8), palmT); seg.position.set(i * i * 0.03, 0.55 + i * 1.05, 0); seg.rotation.z = -i * 0.05; pg.add(seg); }
    for (let k = 0; k < 7; k++) { const lf = mesh(new THREE.BoxGeometry(0.5, 0.06, 3.0), palmL); const a = k / 7 * TAU; lf.position.set(1.1 + Math.sin(a) * 1.2, 6.4, Math.cos(a) * 1.2); lf.rotation.set(0.45 * Math.cos(a), a, 0.45 * -Math.sin(a) * 0); lf.rotation.order = 'YXZ'; lf.rotation.set(-0.45, a, 0); pg.add(lf); }
    pg.scale.setScalar(s); pg.position.set(x, 0, z); scene.add(pg);
  }
  const car = makeCar(0xd7263d); car.g.rotation.y = Math.PI; scene.add(car.g);
  const zAt = t => { const u = clamp((t - CUT.beach) / (TL.BEACH_STOP - CUT.beach)); return 1 + 10 * (1 - u) ** 2; };
  function update(t) {
    const z = zAt(t); car.g.position.set(0, 0, z); car.roll(-z); car.brake(t > TL.BEACH_STOP - 0.3 ? 1 : 0);
    foams.forEach((f, i) => { const ph = t * 1.4 + i * 2.1; f.position.set(0, 0.05 + i * 0.002, -1.6 + 0.9 * Math.sin(ph) - i * 1.6); f.material.opacity = 0.85 - i * 0.25; });
    const k = sstep(TL.BEACH_STOP, CUT.snow, t);
    cam.position.set(lerp(-2.8, -2.2, k), lerp(5.0, 4.3, k), z + lerp(9.5, 7.8, k)); cam.lookAt(0, 0.4, z - 7);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 雪山の頂上 ============
function buildSnow(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc6d0db); scene.fog = new THREE.Fog(0xd5dde6, 12, 80);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.0, pos: [8, 20, 10], range: 12 });
  const hill = mesh(new THREE.SphereGeometry(60, 48, 24), M(0xf4f7fb, { roughness: 0.95 }), false); hill.scale.y = 0.32; hill.position.y = -60 * 0.32 + 0.02; scene.add(hill);
  const rockM = M(0x6f7782, { roughness: 0.9 });
  for (const [x, z, s] of [[-5, -3, 0.9], [6, 4, 0.7], [-7, 6, 1.1], [4, -7, 0.8]]) { const rk = mesh(new THREE.DodecahedronGeometry(s), rockM); rk.position.set(x, 0, z); rk.scale.y = 0.6; scene.add(rk); }
  for (const [x, z, r, h] of [[-60, -90, 30, 50], [50, -110, 40, 60], [100, -60, 30, 40]]) { const pk = mesh(new THREE.ConeGeometry(r, h, 7), M(0xe8eef4), false); pk.position.set(x, h / 2 - 30, z); scene.add(pk); }
  const car = makeCar(0xd7263d, { snow: true }); car.g.position.set(0, 0, 0); car.g.rotation.y = Math.PI * 0.9; scene.add(car.g);
  // 旗
  const flag = new THREE.Group(); flag.position.set(-2.2, 0, -2.2); scene.add(flag);
  const fp = mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 8), M(0xdcdcdc, { metalness: 0.6 })); fp.position.y = 2; flag.add(fp);
  const cloth = new THREE.Group(); cloth.position.y = 3.5; flag.add(cloth);
  const cl = mesh(new THREE.BoxGeometry(1.5, 0.95, 0.03), M(0xe5303a)); cl.position.x = 0.78; cloth.add(cl);
  const mound = mesh(new THREE.SphereGeometry(0.5, 16, 8), M(0xffffff)); mound.scale.y = 0.4; flag.add(mound);
  // 吹雪
  const N = 1600, r = rng(23), base = new Float32Array(N * 3), pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) base.set([r() * 40 - 20, r() * 16, r() * 40 - 20], i * 3);
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const flakes = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.3, transparent: true, opacity: 0.95, fog: false }));
  flakes.frustumCulled = false; scene.add(flakes);
  const wrap = (v, a, b) => a + ((((v - a) % (b - a)) + (b - a)) % (b - a));
  function update(t) {
    const tau = t - CUT.snow;
    for (let i = 0; i < N; i++) {
      const j = i * 3, sp = 0.8 + (i % 7) * 0.08;
      pos[j] = wrap(base[j] + 9 * tau * sp + Math.sin(tau * 2 + i) * 0.3, -20, 20);
      pos[j + 1] = wrap(base[j + 1] - 3 * tau * sp, 0, 16);
      pos[j + 2] = wrap(base[j + 2] + 2.5 * tau * sp, -20, 20);
    }
    pg.attributes.position.needsUpdate = true;
    cloth.rotation.y = -0.4 + 0.25 * Math.sin(t * 9); cl.rotation.y = 0.15 * Math.sin(t * 13);
    const a = 0.55 + 0.3 * sstep(CUT.snow, CUT.inside, t), d = 11.5;
    cam.position.set(Math.sin(a) * d, 5.0, Math.cos(a) * d); cam.lookAt(-0.6, 0.9, -0.6);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 車内 ============
const phoneTex = canvasTex(160, 300, (g, w, h) => {
  g.fillStyle = '#eef2e6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff'; g.lineWidth = 14; for (const x of [40, 115]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (const y of [70, 190]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#2f7df6'; g.lineWidth = 10; g.beginPath(); g.moveTo(115, h); g.lineTo(115, 190); g.lineTo(40, 190); g.lineTo(40, 70); g.stroke();
  g.fillStyle = '#e5303a'; g.beginPath(); g.arc(40, 60, 14, 0, TAU); g.fill();
});
function buildInside(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2f38);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.45, sun: 0.7, pos: [3, 6, 8], range: 6 });
  const drv = makeFigure({ shirt: 0x2f7df6 }); drv.stool.visible = false; scene.add(drv.g);
  const cloth = M(0x3a3e46, { roughness: 0.9 });
  const seat = mesh(new RoundedBoxGeometry(1.4, 0.4, 1.3, 3, 0.12), cloth); seat.position.set(0, 0.75, 0); scene.add(seat);
  const back = mesh(new RoundedBoxGeometry(1.4, 2.0, 0.35, 3, 0.12), cloth); back.position.set(0, 1.85, -0.65); back.rotation.x = -0.12; scene.add(back);
  const rest = mesh(new RoundedBoxGeometry(0.8, 0.5, 0.3, 3, 0.1), cloth); rest.position.set(0, 3.15, -0.82); scene.add(rest);
  const dash = mesh(new RoundedBoxGeometry(4.5, 0.8, 1.4, 3, 0.2), M(0x24272d, { roughness: 0.8 })); dash.position.set(0.8, 1.75, 1.9); scene.add(dash);
  const wheel = mesh(new THREE.TorusGeometry(0.5, 0.07, 10, 32), M(0x1a1a1a)); wheel.position.set(0, 2.05, 1.05); wheel.rotation.x = -0.45; scene.add(wheel);
  const col = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.8, 8), M(0x1a1a1a)); col.position.set(0, 1.95, 1.4); col.rotation.x = 1.1; scene.add(col);
  // 窓の外は吹雪の白
  const outM = glowM(0xe4ebf2, 1.05);
  const wind = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.2), outM); wind.position.set(0.8, 3.0, 2.4); wind.rotation.x = 0.5; wind.rotation.y = Math.PI; scene.add(wind);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.5), outM); side.position.set(-1.25, 2.9, 0.2); side.rotation.y = Math.PI / 2; scene.add(side);
  const frameM = M(0x30343b);
  const pillar = mesh(new THREE.BoxGeometry(0.18, 2.4, 0.18), frameM); pillar.position.set(-1.0, 2.9, 1.8); pillar.rotation.x = 0.5; scene.add(pillar);
  const doorP = mesh(new THREE.BoxGeometry(0.15, 1.6, 3.4), frameM); doorP.position.set(-1.3, 1.4, 0.2); scene.add(doorP);
  const roof = mesh(new THREE.BoxGeometry(4.5, 0.12, 4), frameM); roof.position.set(0.8, 3.75, 0.3); scene.add(roof);
  // 雪の粒（窓の外を横に流れる）
  const r = rng(5), flakes = [];
  const fM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let i = 0; i < 40; i++) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), fM); scene.add(f); flakes.push([f, r() * 6, r()]); }
  // スマホ（右手。カメラ側）。手の位置に置き、腕はそこへ向ける
  const phone = new THREE.Group(); scene.add(phone);
  const ph = mesh(new RoundedBoxGeometry(0.36, 0.66, 0.05, 2, 0.03), M(0x15171a, { roughness: 0.3 })); phone.add(ph);
  const scrM = new THREE.MeshBasicMaterial({ map: phoneTex, color: 0x000000 });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.58), scrM); scr.position.z = 0.03; phone.add(scr);
  const glow = new THREE.PointLight(0xcfe4ff, 0, 3, 1.5); glow.position.set(0, 0, 0.35); phone.add(glow);
  const SH = V3(0.6, 1.98, 0), P0 = V3(0.55, 1.35, 0.75), P1 = V3(0.66, 2.12, 1.0), Q = new THREE.Quaternion(), DOWN = V3(0, -1, 0);
  const wheelHand = V3(0.42, 1.85, 0.95);
  function update(t) {
    const up = sstep(TL.PHONE.up0, TL.PHONE.up1, t), on = sstep(TL.PHONE.on, TL.PHONE.on + 0.15, t);
    drv.armL.rotation.set(-1.15, 0, 0.12);
    const hand = up > 0 ? P0.clone().lerp(P1, up) : wheelHand;
    const dir = hand.clone().sub(SH).normalize();
    drv.armR.quaternion.copy(Q.setFromUnitVectors(DOWN, dir));
    phone.position.copy(hand).addScaledVector(dir, 0.05);
    phone.scale.setScalar(up > 0.01 ? 1 : 0.001);
    phone.lookAt(cam.position.clone().lerp(V3(0, 2.6, 0.4), 0.45));
    scrM.color.setScalar(lerp(0.04, 1.2, on)); glow.intensity = 2.2 * on;
    drv.head.rotation.set(0.32 * up, 0.35 * up, 0);
    for (const e of drv.eyes) e.scale.set(1, 1 - 0.3 * up, 1);
    for (const [f, y, s] of flakes) { const tau = t - CUT.inside; f.position.set(-1.35, 2.3 + y * 0.2, 1.8 - ((tau * (2 + s * 3) + s * 9) % 3.4)); }
    const k = sstep(CUT.inside, TL.DUR, t);
    cam.position.set(lerp(3.4, 3.1, k), 3.1, lerp(4.6, 4.2, k)); cam.lookAt(0.15, 2.05, 0.5);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.3 };
}

// ============ カーナビの画面（自前の canvas） ============
const NAV = { x: 50, y: 1245, w: 980, h: 450 };
function arrowAngle(t) {
  if (t >= TL.UNSURE[0]) return 14 * Math.sin((t - TL.UNSURE[0]) * 3.1) + 7 * Math.sin((t - TL.UNSURE[0]) * 7.3);
  if (t >= TL.SPIN[0]) return 360 * 4 * sstep(TL.SPIN[0], TL.SPIN[1], t);
  if (t >= CUT.field) return 0;
  if (t >= TL.WOBBLE[0]) return 360 + 90 * Math.cos(TAU * 1.25 * (t - TL.WOBBLE[0]));
  const K = TL.ARROW; let a = K[0][1];
  for (let i = 0; i < K.length - 1; i++) if (t >= K[i][0]) a = lerp(K[i][1], K[i + 1][1], sstep(K[i][0], K[i + 1][0], t));
  return a;
}
function createNav(city) {
  const root = document.getElementById('ui');
  const cv = document.createElement('canvas'); cv.width = NAV.w; cv.height = NAV.h;
  cv.style.cssText = `position:absolute;left:${NAV.x}px;top:${NAV.y}px;width:${NAV.w}px;height:${NAV.h}px;`;
  root.prepend(cv);
  const g = cv.getContext('2d');
  const AP = { x: 20, y: 20, w: 300, h: 410 };        // 矢印の枠
  const MP = { x: 335, y: 20, w: 625, h: 410 };       // 地図
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function drawArrow(cx, cy, deg, s) {
    g.save(); g.translate(cx, cy); g.rotate(deg * Math.PI / 180); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -95); g.lineTo(70, -15); g.lineTo(26, -15); g.lineTo(26, 85); g.lineTo(-26, 85); g.lineTo(-26, -15); g.lineTo(-70, -15); g.closePath();
    g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 8; g.strokeStyle = '#0b3d1e'; g.stroke(); g.restore();
  }
  // 地図：中心に自車、向きが上
  function mapCity(t) {
    const p = city.carPose(t), S = 3.2, dx = Math.cos(p.a), dz = Math.sin(p.a);
    const to = (x, z) => { const rx = x - p.x, rz = z - p.z; const f = rx * dx + rz * dz, s = rx * -dz + rz * dx; return [s * S, -f * S]; };
    g.fillStyle = '#e9e4d6'; g.fillRect(-400, -400, 800, 800);
    g.fillStyle = '#bfe0a8'; for (const [x, z] of [[-25, -70], [25, 25], [-25, 25], [60, -70], [-60, -15]]) { const a = to(x - 12, z - 12), b = to(x + 12, z + 12); g.save(); g.beginPath(); const c = [to(x - 12, z - 12), to(x + 12, z - 12), to(x + 12, z + 12), to(x - 12, z + 12)]; g.moveTo(...c[0]); for (const q of c) g.lineTo(...q); g.fill(); g.restore(); void a; void b; }
    const seg = (x1, z1, x2, z2, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...to(x1, z1)); g.lineTo(...to(x2, z2)); g.stroke(); };
    const roads = [[0, -200, 0, 200], [-200, -40, 200, -40], [-200, 2, 200, 2], [-200, -95, 200, -95], [-200, 50, 200, 50], [45, -200, 45, 200], [-45, -200, -45, 200]];
    for (const r of roads) seg(...r, 36, '#ffffff');
    for (const r of roads) seg(...r, 28, '#fbfbf8');
    // コンビニ
    const [sx, sy] = to(11.5, -13); g.fillStyle = '#ff8a1c'; g.fillRect(sx - 12, sy - 12, 24, 24); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(sx - 12, sy - 12, 24, 24);
    // ルート：これから通る道のり
    g.strokeStyle = '#2f7df6'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    const d0 = distAt(t); g.moveTo(...to(p.x, p.z));
    for (let d = d0; d <= PATH.total; d += 2) { const q = PATH.pose(d); g.lineTo(...to(q.x, q.z)); }
    g.lineTo(...to(LANE, 80)); g.stroke();
  }
  function mapCountry(t) {
    const mountain = t >= CUT.mount;
    g.fillStyle = mountain ? '#9cc48a' : '#cfe8b4'; g.fillRect(-400, -400, 800, 800);
    if (mountain) { g.strokeStyle = 'rgba(90,120,70,.45)'; g.lineWidth = 4; for (let i = 0; i < 8; i++) { g.beginPath(); g.ellipse(-200 + (i % 2) * 400, ((i * 90 + t * 160) % 720) - 360, 90, 60, 0, 0, TAU); g.stroke(); } }
    else { g.fillStyle = '#9fd0c0'; for (let i = -6; i < 6; i++) for (const sx of [-1, 1]) g.fillRect(sx > 0 ? 40 : -150, ((i * 70 + t * 140) % 840) - 60 - 360 + 360, 110, 55); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 40; g.beginPath(); g.moveTo(0, -400); g.lineTo(0, 400); g.stroke();
    g.strokeStyle = '#2f7df6'; g.lineWidth = 14; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -400); g.stroke();
  }
  function mapBeach(t) {
    g.fillStyle = '#f1dfae'; g.fillRect(-400, -400, 800, 800);
    g.fillStyle = '#3b9be0'; g.beginPath(); g.moveTo(-400, -400); g.lineTo(400, -400); g.lineTo(400, -40);
    for (let x = 400; x >= -400; x -= 20) g.lineTo(x, -40 + 8 * Math.sin(x * 0.05)); g.closePath(); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 40; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 400); g.stroke();
    g.strokeStyle = '#2f7df6'; g.lineWidth = 14; g.setLineDash([18, 14]); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -140); g.stroke(); g.setLineDash([]);
    flagIcon(0, -150);
  }
  function mapSnow(t) {
    g.fillStyle = '#f2f5f8'; g.fillRect(-400, -400, 800, 800);
    g.strokeStyle = 'rgba(120,135,150,.45)'; g.lineWidth = 4; for (let i = 1; i < 8; i++) { g.beginPath(); g.ellipse(10, -10, i * 42, i * 34, 0.3, 0, TAU); g.stroke(); }
    flagIcon(-45, -45);
  }
  function flagIcon(x, y) {
    g.strokeStyle = '#333'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x, y - 40); g.stroke();
    g.fillStyle = '#e5303a'; g.beginPath(); g.moveTo(x, y - 40); g.lineTo(x + 46, y - 26); g.lineTo(x, y - 12); g.closePath(); g.fill();
  }
  return function draw(t) {
    g.clearRect(0, 0, NAV.w, NAV.h);
    rr(0, 0, NAV.w, NAV.h, 34); g.fillStyle = '#111317'; g.fill();
    rr(6, 6, NAV.w - 12, NAV.h - 12, 30); g.strokeStyle = '#3a3f48'; g.lineWidth = 3; g.stroke();
    // 地図
    g.save(); rr(MP.x, MP.y, MP.w, MP.h, 18); g.clip();
    g.translate(MP.x + MP.w / 2, MP.y + MP.h * 0.58);
    if (t < CUT.field) mapCity(t);
    else if (t < CUT.beach) mapCountry(t);
    else if (t < CUT.snow) { g.rotate(Math.PI * sstep(TL.MAP_FLIP[0], TL.MAP_FLIP[1], t)); mapBeach(t); }
    else mapSnow(t);
    g.restore();
    // 自車の印
    g.save(); g.translate(MP.x + MP.w / 2, MP.y + MP.h * 0.58);
    g.beginPath(); g.moveTo(0, -22); g.lineTo(17, 16); g.lineTo(0, 7); g.lineTo(-17, 16); g.closePath(); g.fillStyle = '#e5303a'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); g.restore();
    // 目的地までの距離（地図の下の帯）
    let dist = TL.DIST[0]; for (const d of TL.DIST) if (t >= d[0]) dist = d;
    const pop = 1 + 0.35 * Math.exp(-Math.max(0, t - dist[0]) * 10) * (dist[0] > 0 ? 1 : 0);
    g.save(); rr(MP.x + 12, MP.y + MP.h - 92, MP.w - 24, 80, 16); g.fillStyle = 'rgba(17,19,23,.88)'; g.fill();
    g.fillStyle = '#fff'; g.font = 'bold 40px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('目的地まで', MP.x + 36, MP.y + MP.h - 52);
    g.translate(MP.x + MP.w - 40, MP.y + MP.h - 52); g.scale(pop, pop); g.textAlign = 'right';
    g.fillStyle = dist[1] === '2' ? '#ffffff' : '#ffd23f'; g.font = 'bold 64px "Noto Sans CJK JP"'; g.fillText(dist[1] + 'km', 0, 2); g.restore();
    // 矢印の枠
    const grd = g.createLinearGradient(0, AP.y, 0, AP.y + AP.h); grd.addColorStop(0, '#2fbf5f'); grd.addColorStop(1, '#16803c');
    rr(AP.x, AP.y, AP.w, AP.h, 18); g.fillStyle = grd; g.fill();
    drawArrow(AP.x + AP.w / 2, AP.y + AP.h / 2, arrowAngle(t), 1.45);
    // 暗くなる
    const off = sstep(TL.NAV_OFF[0], TL.NAV_OFF[1], t);
    if (off > 0) { rr(14, 14, NAV.w - 28, NAV.h - 28, 26); g.fillStyle = `rgba(5,6,8,${0.95 * off})`; g.fill(); }
  };
}

// ============ 字幕（上） ============
function createSub() {
  const root = document.getElementById('ui');
  const e = document.createElement('div'); e.className = 't';
  e.style.cssText = 'opacity:0;left:540px;top:200px;width:1000px;white-space:normal;font-size:72px;line-height:1.22;-webkit-text-stroke:15px #000;transform-origin:50% 0;will-change:transform;';
  root.appendChild(e);
  return function draw(t) {
    let L = null; for (const l of TL.LINES) if (t >= l[0] && t < l[1]) L = l;
    if (!L) { e.style.opacity = 0; return; }
    e.innerHTML = L[2]; e.style.opacity = 1;
    e.style.transform = `translateX(-50%) scale(${1 + 0.22 * Math.exp(-(t - L[0]) * 14)})`;
  };
}

// ============ 組み立て ============
export default function ({ ui }) {
  const stage = createStage();
  const sc = { city: buildCity(stage), country: buildCountry(stage), beach: buildBeach(stage), snow: buildSnow(stage), inside: buildInside(stage) };
  const pick = t => (t < CUT.field ? sc.city : t < CUT.beach ? sc.country : t < CUT.snow ? sc.beach : t < CUT.inside ? sc.snow : sc.inside);
  const nav = createNav(sc.city), sub = createSub();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    nav(t); sub(t);
    ui.title(t, '<b>自信がない</b><br>カーナビ', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '自信がないカーナビ', { from: TL.HEADER[0], to: TL.HEADER[1] });
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.22 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
