// 103 もしもくしゃみが1回ごとに2倍強くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもくしゃみが1回ごとに2倍強くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, SN, CUT, END, PRE, clamp, lerp, sstep, countAt } = TL;
const P = V3(), D = new THREE.Object3D();

// ============ 共通の部品 ============
// くしゃみの姿勢。pre＝息を吸う（は…）、snap＝出した直後（クション！）
function sneeze(t) {
  let pre = 0, last = -1;
  for (let i = 0; i < SN.length; i++) { const s = SN[i]; if (t >= s - PRE && t < s) pre = sstep(s - PRE, s - 0.04, t); if (t >= s) last = i; }
  const snap = last >= 0 ? Math.exp(-(t - SN[last]) * 6) : 0;
  return { pre: pre * (1 - snap), snap, last };
}
// 段ごとの押し出し（0→1 を短い時間で）
const kick = (t, s, d = 0.3) => sstep(s, s + d, t);

// 主人公：花粉症の人。いすごと動く（背もたれを足す）。赤い鼻
function makeHero() {
  const f = makeFigure({ shirt: 0x3b82f6 });
  const back = mesh(new THREE.BoxGeometry(1.0, 1.1, 0.14), M(0xb3202a)); back.position.set(0, 1.55, -0.55); f.g.add(back);
  const nose = mesh(new THREE.SphereGeometry(0.11, 16, 12), M(0xff6f6f, { roughness: 0.5 })); nose.position.set(0, -0.03, 0.53); f.head.add(nose);
  f.nose = nose;
  return f;
}
// 姿勢と表情。reach＝右手を前へ伸ばす量
function poseHero(f, t, { reach = 0, relief = 0, sniff = 0 } = {}) {
  const { pre, snap } = sneeze(t);
  f.head.rotation.set(-0.75 * pre + 0.5 * snap - 0.25 * sniff, 0, 0);
  f.inner.rotation.x = -0.2 * pre + 0.35 * snap;
  const fling = snap;
  f.armR.rotation.x = -1.45 * reach * (1 - fling) - 2.0 * fling - 0.2 * pre; f.armR.rotation.z = 0.15 + 0.5 * fling;
  f.armL.rotation.x = -0.25 - 1.8 * fling - 0.2 * pre; f.armL.rotation.z = -0.2 - 0.5 * fling;
  const ey = clamp(1 - 0.55 * pre - 0.85 * snap - 0.75 * relief, 0.12, 1);
  f.eyes.forEach(e => e.scale.set(1 + 0.25 * snap + 0.15 * relief, ey, 1));
  f.mouth.scale.set(1 + 0.5 * pre + 1.6 * snap + 1.3 * relief, 0.5 + 1.5 * pre + 0.6 * snap - 0.1 * relief, 0.4);
}
// 顔の向き face と頭の向き head から体の向きを決める
const BX = V3(), BY = V3(), BZ = V3(), MB = new THREE.Matrix4();
function orient(obj, face, head) {
  BZ.copy(face).normalize(); BY.copy(head).addScaledVector(BZ, -head.dot(BZ)).normalize(); BX.crossVectors(BY, BZ);
  obj.quaternion.setFromRotationMatrix(MB.makeBasis(BX, BY, BZ));
}
// 白い煙（くしゃみ・雲）の玉。InstancedMesh
function makePuffs(scene, n, { color = 0xffffff, basic = false, opacity = 0.92 } = {}) {
  const mat = basic ? new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color, roughness: 1, transparent: true, opacity });
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), mat, n); m.frustumCulled = false; scene.add(m);
  return {
    m, set(i, x, y, z, s) { D.position.set(x, y, z); D.rotation.set(0, 0, 0); D.scale.setScalar(Math.max(0, s)); D.updateMatrix(); m.setMatrixAt(i, D.matrix); },
    flush() { m.instanceMatrix.needsUpdate = true; },
  };
}
// くしゃみの吹き出し（白い煙）。origin(i) は i 回目の鼻の位置、dir は吹く向き
function sneezeJet(puffs, base, t, list, origin, dir, { size = 1, len = 1 } = {}) {
  const r = rng(5); let k = base;
  for (const i of list) {
    const o = origin(i), n = i + 1, L = Math.min(1.3 * 1.5 ** n, 40) * len;
    for (let j = 0; j < 16; j++, k++) {
      const a = r() - 0.5, b = r() - 0.5, c = 0.4 + r() * 0.6, rs = 0.5 + r();
      const tau = t - SN[i];
      if (tau < 0 || tau > 1.1) { puffs.set(k, 0, -999, 0, 0); continue; }
      const dd = L * c * (1 - Math.exp(-tau * 5));
      const sp = dd * 0.35;
      P.copy(dir).multiplyScalar(dd).add(o);
      P.x += a * sp * 1.4; P.y += b * sp;
      const s = size * (0.07 + 0.05 * n ** 0.7) * rs * (0.5 + 2.0 * tau) * (1 - sstep(0.6, 1.1, tau));
      puffs.set(k, P.x, P.y, P.z, s);
    }
  }
  return k;
}
// ティッシュの箱（上から1枚出ている）
function makeTissueBox() {
  const g = new THREE.Group();
  const side = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#7cc4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { const x = (i * 61) % w, y = 20 + (i * 37) % (h - 30); for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x + 9 * Math.cos(k * 1.256), y + 9 * Math.sin(k * 1.256), 7, 4, k * 1.256, 0, TAU); c.fill(); } } c.fillStyle = '#ffd84a'; c.fillRect(0, h - 16, w, 16); });
  const top = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#7cc4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9f4fb'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.36, h * 0.16, 0, 0, TAU); c.fill(); });
  const sm = new THREE.MeshStandardMaterial({ map: side, roughness: 0.7 }), tm = new THREE.MeshStandardMaterial({ map: top, roughness: 0.7 });
  const box = mesh(new THREE.BoxGeometry(1.0, 0.45, 0.55), [sm, sm, tm, sm, sm, sm]); g.add(box);
  const tissueM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const mkSheet = () => { const s = new THREE.Group(); const a = mesh(new THREE.PlaneGeometry(0.42, 0.36), tissueM); a.rotation.y = 0.5; const b = mesh(new THREE.PlaneGeometry(0.36, 0.3), tissueM); b.rotation.y = -0.6; b.position.y = -0.03; s.add(a, b); return s; };
  const tissue = mkSheet(); tissue.position.y = 0.36; g.add(tissue);
  const spare = mkSheet(); spare.position.y = 0.33; spare.scale.setScalar(0.8); g.add(spare);
  return { g, tissue, spare };
}
// 家（壁の箱と三角屋根）
function makeHouse(w, h, d, wall, roof, winT) {
  const g = new THREE.Group();
  const mats = winT ? new THREE.MeshStandardMaterial({ color: wall, map: winT, roughness: 0.85 }) : M(wall, { roughness: 0.85 });
  const b = mesh(new THREE.BoxGeometry(w, h, d), mats); b.position.y = h / 2; g.add(b);
  const rl = Math.hypot(w / 2, w * 0.3) + 0.3;
  for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(rl, 0.25, d + 0.8), M(roof, { roughness: 0.7 })); r.position.set(s * w / 4, h + w * 0.15, 0); r.rotation.z = -s * Math.atan2(w * 0.3, w / 2); g.add(r); }
  const gab = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, w * 0.3)]);
  for (const s of [-1, 1]) { const gm = mesh(new THREE.ShapeGeometry(gab), M(wall, { side: THREE.DoubleSide })); gm.position.set(0, h, s * d / 2); g.add(gm); }
  return g;
}
const winTex = (bg, fg) => canvasTex(256, 256, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { c.fillRect(34 + x * 120, 40 + y * 120, 70, 70); } });

// ============ 場面1: 部屋（1〜6回目）============
// 主人公は -z（前の壁）を向いて座る。後ろの壁は +z。カメラは後ろの上から見下ろす。
const HZ0 = 1.3, HZ_WALL = 3.75;
const HERO_STEP = [0.12, 0.18, 0.35, 0.55];
function heroZ(t) {
  let z = HZ0; for (let i = 0; i < 4; i++) z += HERO_STEP[i] * kick(t, SN[i], 0.25 + 0.05 * i);
  const z4 = HZ0 + HERO_STEP.reduce((a, b) => a + b, 0);
  return lerp(z, HZ_WALL, kick(t, SN[4], 0.28));
}
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2438);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [4, 14, 6], range: 9, env: 0.35 });
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b98a57'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ad7e4d' : '#c49461'; g.fillRect(i * 64, 0, 62, h); g.fillStyle = 'rgba(70,40,15,.45)'; g.fillRect(i * 64, (i * 173) % 450, 62, 3); } }, [3, 4]);
  const floor = mesh(new THREE.PlaneGeometry(8, 10), M(0xffffff, { map: floorT, roughness: 0.85 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = -0.5; scene.add(floor);
  const outside = mesh(new THREE.PlaneGeometry(80, 80), M(0x3a3046, { roughness: 1 }), false); outside.rotation.x = -Math.PI / 2; outside.position.y = -0.02; scene.add(outside);
  const stub = mesh(new THREE.BoxGeometry(0.3, 0.5, 10.6), new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.9 })); stub.position.set(4.15, 0.25, -0.5); scene.add(stub);
  const rug = mesh(new THREE.PlaneGeometry(4.2, 3.2), M(0x5b8f7b, { roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(0.3, 0.01, 0.8); scene.add(rug);
  const paperT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f1e6d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4d5bb'; for (let i = 0; i < 8; i++) g.fillRect(i * 32, 0, 14, h); }, [3, 2]);
  const wallM = new THREE.MeshStandardMaterial({ map: paperT, roughness: 0.9 });
  const front = mesh(new THREE.BoxGeometry(8.3, 4.2, 0.3), wallM); front.position.set(0, 2.1, -5.65); scene.add(front);
  const left = mesh(new THREE.BoxGeometry(0.3, 4.2, 10.6), wallM); left.position.set(-4.15, 2.1, -0.5); scene.add(left);
  const back = mesh(new THREE.BoxGeometry(8.3, 2.0, 0.3), wallM); back.position.set(0, 1.0, 4.65); scene.add(back);
  // ひび（6回目）
  const crackT = canvasTex(512, 256, (c, w, h) => { c.strokeStyle = '#2a1e14'; c.lineWidth = 6; const r = rng(9); for (let k = 0; k < 7; k++) { c.beginPath(); let x = w / 2, y = h / 2; c.moveTo(x, y); for (let s = 0; s < 7; s++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); } });
  const crackM = new THREE.MeshBasicMaterial({ map: crackT, transparent: true, opacity: 0, depthWrite: false });
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), crackM); crack.position.set(0, 2.1, -5.49); scene.add(crack);
  const crack2 = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.9), crackM); crack2.position.set(0, 1.0, 4.49); crack2.rotation.y = Math.PI; scene.add(crack2);
  // 窓とカーテン（左の壁）
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), new THREE.MeshBasicMaterial({ color: 0xbfe6ff })); win.position.set(-3.99, 2.4, -2.4); win.rotation.y = Math.PI / 2; scene.add(win);
  const curtM = M(0xf08aa8, { side: THREE.DoubleSide, roughness: 0.9 });
  const curtains = [-3.2, -1.6].map(z => { const hg = new THREE.Group(); hg.position.set(-3.9, 3.5, z); const c = mesh(new THREE.PlaneGeometry(1.5, 2.6), curtM); c.rotation.y = Math.PI / 2; c.position.y = -1.3; hg.add(c); scene.add(hg); return hg; });
  // 絵（前の壁）
  const paints = [
    (c, w, h) => { c.fillStyle = '#9fd4ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#4c8c4a'; c.beginPath(); c.moveTo(0, h); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.7, h); c.fill(); c.fillStyle = '#6aa95f'; c.beginPath(); c.moveTo(w * 0.4, h); c.lineTo(w * 0.75, h * 0.5); c.lineTo(w, h); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w * 0.29, h * 0.47); c.lineTo(w * 0.35, h * 0.35); c.lineTo(w * 0.41, h * 0.47); c.fill(); },
    (c, w, h) => { c.fillStyle = '#ffe9b0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff8a3d'; c.beginPath(); c.arc(w / 2, h / 2, h * 0.3, 0, TAU); c.fill(); },
    (c, w, h) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e5484d'; c.beginPath(); c.arc(w * 0.5, h * 0.45, h * 0.18, 0, TAU); c.fill(); c.fillStyle = '#3d8b4a'; c.fillRect(w * 0.48, h * 0.6, w * 0.04, h * 0.35); },
  ];
  const pics = paints.map((fn, i) => {
    const g = new THREE.Group(); const fr = mesh(new THREE.BoxGeometry(1.9, 1.45, 0.1), M(0x5a3a22)); g.add(fr);
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.15), new THREE.MeshStandardMaterial({ map: canvasTex(256, 192, fn), roughness: 0.8 })); pm.position.z = 0.06; g.add(pm);
    scene.add(g); return { g, x: (i - 1) * 2.5, y: 2.6 + (i === 1 ? 0.2 : 0) };
  });
  // 机
  const desk = new THREE.Group(); desk.position.set(0, 0, -0.4); scene.add(desk);
  const top = mesh(new THREE.BoxGeometry(3.2, 0.14, 1.5), M(0xe0b37a, { roughness: 0.6 })); top.position.y = 1.35; desk.add(top);
  for (const [x, z] of [[-1.45, -0.6], [1.45, -0.6], [-1.45, 0.6], [1.45, 0.6]]) { const l = mesh(new THREE.BoxGeometry(0.12, 1.3, 0.12), M(0x8a5a2b)); l.position.set(x, 0.65, z); desk.add(l); }
  const lamp = new THREE.Group(); lamp.position.set(-1.2, 1.42, -0.4); desk.add(lamp);
  lamp.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.08, 16), M(0x333a46))); const arm = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 8), M(0x333a46)); arm.position.y = 0.45; lamp.add(arm); const shade = mesh(new THREE.ConeGeometry(0.3, 0.35, 16, 1, true), M(0xffcf33, { side: THREE.DoubleSide })); shade.position.set(0, 0.95, 0.1); shade.rotation.x = 0.5; lamp.add(shade);
  // 机の上の紙（2回目に飛ぶ）
  const paperM = M(0xffffff, { side: THREE.DoubleSide, roughness: 0.9 });
  const papers = [[-0.6, 0.1, 0.3], [-0.2, -0.2, -0.4], [0.9, 0.25, 0.9]].map(([x, z, r]) => { const p = mesh(new THREE.PlaneGeometry(0.55, 0.75), paperM); scene.add(p); return { p, x, z, r }; });
  // ティッシュの箱
  const tb = makeTissueBox(); scene.add(tb.g);
  // 主人公
  const hero = makeHero(); hero.g.scale.setScalar(1.2); scene.add(hero.g);
  const puffs = makePuffs(scene, 16 * 6, { opacity: 0.8 });

  const look = V3(), cpos = V3(), dir = V3(0.85, 0.72, 0.55).normalize();
  const boxAt = (t, out) => {
    // 1回目：少し向こうへ。2回目：机の端へ。3回目：部屋のすみへ飛ぶ
    const dz = -0.15 - 0.5 * kick(t, SN[0], 0.35) - 0.35 * kick(t, SN[1], 0.3);
    const tau = t - SN[2];
    if (tau < 0) { out.set(0.35, 1.65, dz); return 0; }
    const k = clamp(tau / 0.45), e = 1 - (1 - k) ** 2;
    out.set(lerp(0.35, -3.45, e), lerp(1.65, 0.23, k) + 2.2 * Math.sin(Math.PI * k), lerp(-0.5, -5.05, e));
    return k;
  };
  function update(t) {
    const shake = 0.04 * Math.exp(-(t - SN[Math.max(0, sneeze(t).last)]) * 5) * (sneeze(t).last + 1) + 0.12 * sstep(SN[5], SN[5] + 0.1, t);
    const sx = shake * Math.sin(t * 61), sy = shake * Math.sin(t * 53 + 1);
    // 主人公
    const hz = heroZ(t);
    hero.g.position.set(0.2, 0, hz); hero.g.rotation.set(0, Math.PI - 0.6, 0);
    hero.g.rotation.x = -0.12 * bump(t, SN[4] + 0.15, 0.15) + 0.08 * (sneeze(t).snap);
    const reach = sstep(0.4, 1.2, t) * (1 - sstep(SN[2], SN[2] + 0.2, t));
    poseHero(hero, t, { reach });
    // 箱
    const k3 = boxAt(t, tb.g.position);
    tb.g.rotation.set(0.15 * bump(t, SN[1] + 0.3, 0.2) + k3 * 5.5, 0.2 + k3 * 3.1, k3 * 2.5 * (1 - (k3 >= 1 ? 1 : 0)));
    if (k3 >= 1) tb.g.rotation.set(0, 0.9, 0);
    // 紙（2回目）
    papers.forEach((o, i) => {
      const tau = t - SN[1] - i * 0.04;
      const dz0 = -0.4 + o.z;
      if (tau < 0) { o.p.position.set(o.x, 1.43, dz0); o.p.rotation.set(-Math.PI / 2, 0, o.r); return; }
      const z = dz0 - 4.4 * (1 - Math.exp(-tau * 3)), y = Math.max(0.03, 1.43 + 2.2 * tau - 3.2 * tau * tau);
      o.p.position.set(o.x + 0.6 * Math.sin(tau * 3 + i), y, Math.max(z, -5.3));
      o.p.rotation.set(-Math.PI / 2 + (y > 0.05 ? 2.5 * Math.sin(tau * 6 + i) : 0), tau * 2, o.r + tau);
    });
    // 机（4回目に前の壁まですべる）
    const dk = kick(t, SN[3], 0.35);
    desk.position.set(0, 0, lerp(-0.4, -4.65, dk)); desk.rotation.y = 0.12 * dk;
    lamp.rotation.z = dk * 0.9 * Math.sin(Math.min(1, (t - SN[3]) / 0.4) * 2.2);
    // カーテン（3回目からめくれる）
    curtains.forEach((c, i) => { const w = sstep(SN[2], SN[2] + 0.25, t); c.rotation.z = w * (1.15 + 0.15 * Math.sin(t * 13 + i)) + 0.02 * Math.sin(t * 2); c.rotation.x = -w * 0.35; });
    // 絵（5回目に全部落ちる）
    pics.forEach((p, i) => {
      const tau = t - SN[4] - 0.05 * i;
      if (tau < 0) { p.g.position.set(p.x, p.y, -5.43); p.g.rotation.set(0, 0, 0.03 * Math.sin(t * 3 + i) * sstep(SN[3], SN[3] + 0.2, t)); return; }
      const y = Math.max(0.08, p.y - 9 * tau * tau), k = clamp((p.y - y) / (p.y - 0.08));
      p.g.position.set(p.x, y, -5.43 + 0.9 * k); p.g.rotation.set(-Math.PI / 2 * k, 0, 0.3 * (i - 1) * k);
    });
    // ひび（6回目）
    crackM.opacity = sstep(SN[5], SN[5] + 0.08, t);
    // くしゃみの煙
    const n = sneezeJet(puffs, 0, t, [0, 1, 2, 3, 4, 5], i => V3(0.6, 2.8, heroZ(SN[i]) - 0.7), V3(0.2, -0.05, -1).normalize(), { len: 0.8 });
    puffs.flush();
    // カメラ：最初は主人公と箱に寄り、3回目と5回目で部屋全体へ引く
    const pull = sstep(SN[2], SN[2] + 0.4, t) * 0.55 + sstep(SN[4], SN[4] + 0.4, t) * 0.45;
    const dist = lerp(11, 18.5, sstep(SN[2], SN[2] + 0.4, t)) + 3 * sstep(SN[4], SN[4] + 0.4, t) + 0.8 * sstep(SN[5], SN[5] + 0.4, t);
    look.set(lerp(0.2, -0.9, pull), lerp(1.7, 1.0, pull), lerp(0.1, -1.2, sstep(SN[2], SN[2] + 0.4, t)) + 0.6 * sstep(SN[4], SN[4] + 0.4, t));
    cpos.copy(look).addScaledVector(dir, dist);
    cam.position.set(cpos.x + sx, cpos.y + sy, cpos.z); cam.lookAt(look);
  }
  const samples = t => { const { snap } = sneeze(t); return snap > 0.2 ? 12 : 6; };
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 1.0, 0)) };
  return { scene, cam, update, samples, bloom: () => 0.15, anchors };
}

// ============ 場面2: 家と庭（7〜9回目）============
function heroGarden(t) {
  // 7回目：後ろの壁を抜けて庭へ。8回目：さらに後ろへ。9回目：浮き上がる
  let z = HZ_WALL + 7.5 * sstep(SN[6], SN[6] + 0.5, t) + 3.0 * sstep(SN[7], SN[7] + 0.4, t), y = 0;
  const tau = t - SN[8];
  if (tau > 0) { z += 22 * tau + 6 * tau * tau; y = 13 * tau + 4 * tau * tau; }
  return V3(0.2, y, z);
}
function buildGarden(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0x9fd4ff, 80, 220);
  const cam = new THREE.PerspectiveCamera(48, W / H, 0.5, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [20, 40, 18], range: 40, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(800, 800), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const road = mesh(new THREE.PlaneGeometry(800, 6), M(0x5b606b, { roughness: 1 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -9); scene.add(road);
  const roadL = mesh(new THREE.PlaneGeometry(800, 0.25), M(0xf2f2f2), false); roadL.rotation.x = -Math.PI / 2; roadL.position.set(0, 0.03, -9); scene.add(roadL);
  const wallM = M(0xf1e6d2, { roughness: 0.9 });
  // 自分の家：左右の壁と屋根は残る。前と後ろの壁は板に分けて飛ばす
  for (const x of [-4.15, 4.15]) { const w = mesh(new THREE.BoxGeometry(0.3, 4.2, 10.6), wallM); w.position.set(x, 2.1, -0.5); scene.add(w); }
  const rl = 5.2;
  for (const s of [-1, 1]) { const r = mesh(new THREE.BoxGeometry(rl, 0.3, 11.4), M(0x9a4a3a)); r.position.set(s * 2.1, 5.25, -0.5); r.rotation.z = -s * 0.55; scene.add(r); }
  const floor = mesh(new THREE.PlaneGeometry(8, 10), M(0xb98a57), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.03, -0.5); scene.add(floor);
  const r = rng(17), panels = [];
  for (const [zw, dirz] of [[-5.65, -1], [4.65, 1]]) for (let ix = 0; ix < 4; ix++) for (let iy = 0; iy < 2; iy++) {
    const p = mesh(new THREE.BoxGeometry(2.05, 2.1, 0.3), wallM); scene.add(p);
    panels.push({ p, b: V3(-3.1 + ix * 2.07, 1.05 + iy * 2.1, zw), v: V3((ix - 1.5) * 2.5 + (r() - 0.5) * 3, 3 + r() * 6, dirz * (14 + r() * 14)), sp: V3(r() * 6 - 3, r() * 6 - 3, r() * 6 - 3) });
  }
  // 庭：木と柵
  const trunk = mesh(new THREE.CylinderGeometry(0.3, 0.4, 3, 10), M(0x7a5232)); trunk.position.set(5.6, 1.5, 9); scene.add(trunk);
  const crown = mesh(new THREE.SphereGeometry(2.0, 20, 14), M(0x3f8f3f)); crown.position.set(5.6, 4.2, 9); scene.add(crown);
  const pickets = []; const fenceM = M(0xe8e0d0);
  for (let i = 0; i < 17; i++) { const p = mesh(new THREE.BoxGeometry(0.7, 1.6, 0.15), fenceM); scene.add(p); pickets.push({ p, x: -8 + i, v: V3((r() - 0.5) * 8, 6 + r() * 6, 18 + r() * 12), sp: V3(r() * 8, r() * 8, r() * 8) }); }
  for (const x of [-8.4, 8.4]) { const f = mesh(new THREE.BoxGeometry(0.15, 1.6, 11), fenceM); f.position.set(x, 0.8, 10.6); scene.add(f); }
  // いす（9回目で置いていかず、いすごと飛ぶ）
  // 向かいの家と物干し
  const nb = makeHouse(10, 5, 7, 0xbcd7f0, 0x3a4c6b, winTex('#bcd7f0', '#5b7da3')); nb.position.set(0, 0, -21); scene.add(nb);
  for (const [x, z, c] of [[-16, -24, 0xf7c9b6], [20, -24, 0xe8dcc8], [-16, 2, 0xdcd3f0], [16, 2, 0xf0e2a8], [-16, 26, 0xcfd8e3], [16, 26, 0xb9d7c2]]) { const h = makeHouse(9, 4.6, 8, c, 0x5a4a44, winTex('#' + c.toString(16), '#5b7da3')); h.position.set(x, 0, z); scene.add(h); }
  const poleM = M(0x9aa3ad, { metalness: 0.5, roughness: 0.4 });
  for (const x of [-5, 5]) { const p = mesh(new THREE.CylinderGeometry(0.1, 0.1, 3, 8), poleM); p.position.set(x + 9, 1.5, -14.5); scene.add(p); }
  const bar = mesh(new THREE.CylinderGeometry(0.07, 0.07, 10.4, 8), poleM); bar.rotation.z = Math.PI / 2; bar.position.set(9, 2.9, -14.5); scene.add(bar);
  const shirtShape = new THREE.Shape([[-0.35, 0], [-0.75, -0.05], [-0.95, -0.45], [-0.6, -0.55], [-0.45, -0.35], [-0.45, -1.3], [0.45, -1.3], [0.45, -0.35], [0.6, -0.55], [0.95, -0.45], [0.75, -0.05], [0.35, 0], [0, -0.15]].map(([x, y]) => new THREE.Vector2(x, y)));
  const cloths = [[-4, 'shirt', 0xe5484d], [-2.6, 'towel', 0xffe033], [-1.2, 'shirt', 0x2f7df6], [0.2, 'towel', 0xffffff], [1.5, 'shirt', 0x22b573], [2.9, 'towel', 0xf08aa8], [4.2, 'shirt', 0xff8a3d]].map(([x, kind, c], i) => {
    const geo = kind === 'shirt' ? new THREE.ShapeGeometry(shirtShape) : new THREE.PlaneGeometry(1.0, 1.5).translate(0, -0.75, 0);
    const m = mesh(geo, M(c, { side: THREE.DoubleSide, roughness: 0.9 })); m.scale.setScalar(1.5); scene.add(m);
    return { m, x, v: V3((r() - 0.5) * 10, 8 + r() * 10, -(18 + r() * 16)), sp: V3(r() * 10 - 5, r() * 10 - 5, r() * 10 - 5), d: r() * 0.08 };
  });
  // 衝撃波（8回目）
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 10, 96), ringM); scene.add(ring);
  const ground = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 96), ringM); ground.rotation.x = -Math.PI / 2; ground.position.y = 0.1; scene.add(ground);
  // 主人公
  const hero = makeHero(); hero.g.scale.setScalar(1.2); scene.add(hero.g);
  const puffs = makePuffs(scene, 16 * 3);

  const look = V3(), cp = V3(), dir = V3(0.2, 0.5, 1.0).normalize();
  function update(t) {
    const t7 = t - SN[6], t8 = t - SN[7], t9 = t - SN[8];
    panels.forEach(o => { const tau = Math.max(0, t7); o.p.position.copy(o.b).addScaledVector(o.v, tau); o.p.position.y += -9 * tau * tau; o.p.rotation.set(o.sp.x * tau, o.sp.y * tau, o.sp.z * tau); o.p.visible = o.p.position.y > -3; });
    pickets.forEach(o => { const tau = Math.max(0, t9 + 0.05); o.p.position.set(o.x, 0.8, 16).addScaledVector(o.v, tau); o.p.position.y += -12 * tau * tau; o.p.rotation.set(o.sp.x * tau, o.sp.y * tau, o.sp.z * tau); });
    crown.position.z = 9 - 1.2 * sstep(SN[7], SN[7] + 0.2, t) + 0.15 * Math.sin(t * 9); crown.rotation.x = -0.25 * sstep(SN[7], SN[7] + 0.2, t);
    cloths.forEach((o, i) => {
      if (t8 < o.d) { o.m.position.set(o.x + 9, 2.9, -14.5); o.m.rotation.set(-0.5 * sstep(SN[6], SN[6] + 0.3, t) - 0.15 * Math.sin(t * 17 + i) * sstep(SN[6], SN[6] + 0.3, t), 0, 0); return; }
      const tau = t8 - o.d; o.m.position.set(o.x + 9, 2.9, -14.5).addScaledVector(o.v, tau); o.m.position.y -= 3 * tau * tau; o.m.rotation.set(o.sp.x * tau - 0.6, o.sp.y * tau, o.sp.z * tau);
    });
    // 衝撃波
    const hp = heroGarden(t);
    if (t8 > 0) { const R = 1.5 + 16 * t8 ** 0.7; ring.scale.setScalar(R); ring.position.set(0.2, 3.0, heroGarden(SN[7]).z - 1 - 26 * t8); ground.scale.setScalar(R * 1.6); ground.position.set(0.2, 0.1, heroGarden(SN[7]).z); ringM.opacity = 0.95 * (1 - sstep(0.35, 0.8, t8)); ringM.color.setScalar(2.2); }
    else { ringM.opacity = 0; ring.scale.setScalar(0.01); ground.scale.setScalar(0.01); }
    hero.g.position.copy(hp);
    const tilt = t9 > 0 ? -0.5 * sstep(0, 0.4, t9) : -0.15 * bump(t, SN[6] + 0.25, 0.2);
    hero.g.rotation.set(tilt, Math.PI - 0.35, 0);
    poseHero(hero, t);
    sneezeJet(puffs, 0, t, [6, 7, 8], i => heroGarden(SN[i]).add(V3(0, 2.8, -0.9)), V3(0, -0.02, -1), { size: 1.2, len: 0.7 });
    puffs.flush();
    // カメラ：7回目は家と庭、8回目で向かいの家まで、9回目でさらに上へ引く
    const a = sstep(SN[7], SN[7] + 0.4, t), b = sstep(SN[8], SN[8] + 0.5, t);
    const dist = 32 + 12 * a + 16 * b;
    look.set(0, 1.5 + 6 * b, lerp(1.5, 3.5, a) + 10 * b);
    const sh = 0.25 * Math.exp(-Math.max(0, t - SN[sneeze(t).last]) * 5);
    cp.copy(look).addScaledVector(dir, dist); cam.position.set(cp.x + sh * Math.sin(t * 57), cp.y + sh * Math.sin(t * 61), cp.z); cam.lookAt(look);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 1.2, 0)) };
  return { scene, cam, update, samples: () => 10, bloom: t => 0.2 + 0.5 * bump(t, SN[7] + 0.1, 0.2), anchors };
}

// ============ 場面3: 町の上（10〜12回目）============
const T10 = SN[9];
function heroTown(t) {
  const tau = t - T10, up = Math.max(0, t - SN[11]);
  return V3(0, 45 + 12 * tau + 70 * up * up, 45 * tau + 14 * tau * tau + 20 * up);
}
function buildTown(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0x9fd4ff, 200, 900);
  const cam = new THREE.PerspectiveCamera(50, W / H, 1, 3000);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [80, 160, 60], range: 160, env: 0.3, size: 4096 });
  const SP = 7, NG = 26;
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5b606b'; g.fillRect(0, 0, w, h); g.fillStyle = '#8fae7c'; g.fillRect(30, 30, 196, 196); g.fillStyle = '#9aa0aa'; g.fillRect(40, 40, 176, 176); }, [2 * NG + 1, 2 * NG + 1]);
  const city = mesh(new THREE.PlaneGeometry((2 * NG + 1) * SP, (2 * NG + 1) * SP), M(0xffffff, { map: groundT, roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.set(0, 0.02, 60); scene.add(city);
  const grass = mesh(new THREE.PlaneGeometry(6000, 6000), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) g.fillRect(10 + x * 40, 10 + y * 40, 26, 26); });
  const r = rng(23), pal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0, 0xf0e2a8];
  const bs = [];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) { if (r() < 0.08) continue; bs.push([ix * SP, iz * SP + 60, 2.5 + r() ** 2.5 * 16 + (r() < 0.03 ? 18 : 0), pal[Math.floor(r() * pal.length)]]); }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(4.6, 1, 4.6), M(0xffffff, { map: winT, roughness: 0.8 }), bs.length); bm.castShadow = bm.receiveShadow = true; scene.add(bm);
  const c = new THREE.Color();
  bs.forEach(([x, z, h, col], i) => { D.position.set(x, h / 2, z); D.rotation.set(0, 0, 0); D.scale.set(1, h, 1); D.updateMatrix(); bm.setMatrixAt(i, D.matrix); bm.setColorAt(i, c.setHex(col)); });
  // 雲：下の薄い雲と、11回目に突き抜ける雲のかたまり
  const NC = 58, clouds = makePuffs(scene, NC, { opacity: 0.95 }), cr = rng(31);
  const NB = 18, low = Array.from({ length: NC - NB }, () => [-40 - cr() * 160, 16 + cr() * 8, -60 + cr() * 360, 4 + cr() * 5]);
  const hc = heroTown(SN[10]);
  const bank = Array.from({ length: NB }, () => [hc.x - 3 + (cr() - 0.5) * 10, hc.y + 2 + (cr() - 0.5) * 8, hc.z + 6 + cr() * 10, 2.0 + cr() * 1.6]);
  // 雲の道（鼻の先から、通ってきた跡へ伸びる）
  const NT = 140, trail = makePuffs(scene, NT, { opacity: 0.9 });
  const hero = makeHero(); hero.g.scale.setScalar(1.6); scene.add(hero.g);
  const sky = new THREE.Color(), skyA = new THREE.Color(0x9fd4ff), skyB = new THREE.Color(0x24357a);
  const face = V3(), headUp = V3(), off = V3();
  function update(t) {
    const hp = heroTown(t), hp2 = heroTown(t + 0.02);
    face.subVectors(hp, hp2).normalize(); headUp.set(0, 1, 0);
    hero.g.position.copy(hp); orient(hero.g, face, headUp); hero.g.scale.setScalar(1.6 + 3.4 * sstep(SN[11], SN[11] + 0.4, t));
    poseHero(hero, t); hero.g.updateMatrixWorld(true);
    const nz = hero.nose.getWorldPosition(V3()).sub(hp).addScaledVector(face, 0.8);
    // 雲の道：通ってきた点に煙を置く。古いほど太い
    for (let i = 0; i < NT; i++) {
      const k = i / (NT - 1), tt = lerp(T10 - 0.25, t, k), p = tt < T10 ? heroTown(T10).add(V3(0, 0, (tt - T10) * 60)) : heroTown(tt);
      const age = t - tt;
      const s = (0.5 + 1.6 * Math.min(age, 1.5) + 0.3 * Math.sin(i * 1.7)) * (k > 0.985 ? 0.6 : 1);
      // 鼻の先から前へ少しはみ出す
      trail.set(i, p.x + nz.x + Math.sin(i * 2.3) * 0.5, p.y + nz.y + Math.cos(i * 1.9) * 0.4, p.z + nz.z, s);
    }
    trail.flush();
    // 雲
    const t11 = t - SN[10];
    for (let i = 0; i < NC; i++) {
      if (i < low.length) { const [x, y, z, s] = low[i]; clouds.set(i, x, y, z, s); continue; }
      const [x, y, z, s] = bank[i - low.length];
      if (t11 <= 0) { clouds.set(i, x, y, z, s); continue; }
      off.set(x - hc.x, y - hc.y, (z - hc.z) * 0.3).normalize().multiplyScalar(40 * (1 - Math.exp(-t11 * 3)));
      clouds.set(i, x + off.x, y + off.y, z + off.z + 25 * t11, s * (1 + t11));
    }
    clouds.flush();
    // 空（12回目から暗くなる）
    sky.copy(skyA).lerp(skyB, sstep(SN[11], SN[12], t)); scene.background.copy(sky); scene.fog.color.copy(sky);
    // カメラ：段ごとに引く
    const a = sstep(SN[10], SN[10] + 0.35, t), b = sstep(SN[11], SN[11] + 0.4, t);
    const dist = 20 + 24 * a + 100 * b;
    off.set(1, 0.22 + 0.5 * b, 0.3).normalize().multiplyScalar(dist);
    cam.position.copy(hp).add(off); cam.lookAt(hp.x, hp.y + 1.5 - 0.06 * dist * b, hp.z - 0.08 * dist);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 1.5, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2, anchors };
}

// ============ 場面4: 宇宙へ（13回目〜静けさ）============
const T13 = SN[12];
const heroSpaceY = t => 10.6 + 13 * (1 - Math.exp(-1.5 * Math.max(0, t - T13)));
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 6000);
  scene.add(makeStars(2600, 4, 2500));
  const sunDir = V3(0.6, 0.5, 0.6).normalize();
  scene.add(new THREE.AmbientLight(0xffffff, 0.45)); const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const hero = makeHero(); hero.g.scale.setScalar(0.55); scene.add(hero.g);
  const NT = 90, trail = makePuffs(scene, NT, { basic: true, color: 0xdff0ff, opacity: 0.75 });
  const face = V3(0, -1, 0), headUp = V3(1, 0, 0.3);
  function update(t) {
    const tau = t - T13, y = heroSpaceY(t);
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.03;
    hero.g.position.set(0, y, 0); orient(hero.g, face, headUp); hero.g.rotateZ(0);
    poseHero(hero, t);
    for (let i = 0; i < NT; i++) { const k = i / (NT - 1), yy = lerp(9.6, y - 0.7, k); trail.set(i, 0.25 * Math.sin(i * 2.1), yy, 0.25 * Math.cos(i * 1.7), (0.25 + 0.25 * (1 - k)) * (0.6 + 0.4 * sstep(0, 0.4, tau)) * (1 + 0.3 * Math.sin(i * 1.3))); }
    trail.flush();
    // カメラ：大気の近くから、地球全体が入るまで引く
    const k = sstep(T13, T13 + 1.6, t);
    const dist = lerp(9, 62, k), ly = lerp(y - 1, 12, k);
    cam.position.set(0.55 * dist, ly + 0.18 * dist, 0.84 * dist); cam.lookAt(0, ly, 0);
  }
  return { scene, cam, update, samples: t => (t < T13 + 1 ? 10 : 2), bloom: () => 0.35 };
}

// ============ 場面5: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 4000);
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.55)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.8); sun.position.set(4, 6, 8); scene.add(sun);
  const sunDir = V3(0.5, 0.5, 0.7).normalize();
  const earth = makeEarth(sunDir); earth.g.position.set(-22, -34, -130); scene.add(earth.g);
  const hero = makeHero(); scene.add(hero.g);
  const tb = makeTissueBox(); tb.g.scale.setScalar(1.1); scene.add(tb.g);
  // 手に取る1枚（取るまでは大きさ0）。箱の上の1枚は取った時に消す
  const held = new THREE.Group(); const hs = mesh(new THREE.PlaneGeometry(0.5, 0.45), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })); held.add(hs); const hs2 = hs.clone(); hs2.rotation.y = 0.7; held.add(hs2); scene.add(held);
  const from = V3(-5.4, 2.4, -1.5), stop = V3(0.95, -0.35, 1.35), hand = V3(), tmp = V3();
  function update(t) {
    const tau = t - CUT.end;
    hero.g.position.set(0, -2.25 + 0.08 * Math.sin(tau * 1.2), 0);
    hero.g.rotation.set(0.04 * Math.sin(tau * 0.8), -0.15 + 0.04 * Math.sin(tau * 0.6), 0.05 * Math.sin(tau));
    // すする、むずむずしない（頭を上げかけて止まる）、ほっとする
    const sniff = bump(t, END.sniff + 0.1, 0.12) + bump(t, END.sniff + 0.4, 0.12);
    const wait = sstep(END.itch, END.itch + 0.3, t) * (1 - sstep(END.itch + 0.5, END.itch + 0.8, t));
    const relief = sstep(END.relief, END.relief + 0.3, t) * (1 - sstep(END.grab - 0.3, END.grab, t)) + 0.6 * sstep(END.blowEnd, END.blowEnd + 0.3, t);
    const reach = sstep(END.grab - 0.5, END.grab, t) * (1 - sstep(END.grab + 0.1, END.blow, t));
    const blow = sstep(END.blow - 0.3, END.blow, t) * (1 - sstep(END.blowEnd, END.blowEnd + 0.3, t));
    poseHero(hero, t, { reach, relief, sniff });
    hero.head.rotation.x += -0.35 * wait + 0.15 * blow;
    hero.head.rotation.z = blow * 0.12 * Math.sin((t - END.blow) * 30);
    hero.eyes.forEach(e => { e.scale.y = Math.min(e.scale.y, 1 - 0.5 * wait - 0.8 * blow); });
    if (blow > 0) { hero.armR.rotation.x = lerp(hero.armR.rotation.x, -2.55, blow); hero.armR.rotation.z = lerp(hero.armR.rotation.z, -0.35, blow); hero.armL.rotation.x = lerp(hero.armL.rotation.x, -2.55, blow); hero.armL.rotation.z = lerp(hero.armL.rotation.z, 0.35, blow); }
    // 箱がゆっくり流れてくる
    const k = sstep(END.boxIn, END.boxArrive, t);
    tb.g.position.lerpVectors(from, stop, k).add(tmp.set(0, 0, 0).addScaledVector(V3(0.1, 0.06, 0), t > END.boxArrive ? (t - END.boxArrive) : 0));
    tb.g.rotation.set(lerp(0.9, 0.25, k), lerp(-1.6, -0.3, k) + 0.04 * tau, lerp(0.5, 0.05, k));
    // 1枚取る
    hero.g.updateMatrixWorld(true);
    tb.tissue.scale.setScalar(t < END.grab ? 1 : 0);
    if (t < END.grab) held.scale.setScalar(0);
    else {
      // 右手（または鼻）の位置へ
      hero.armR.children[1].getWorldPosition(hand);
      const nose = hero.nose.getWorldPosition(V3());
      const toNose = sstep(END.blow - 0.3, END.blow, t) * (1 - sstep(END.blowEnd, END.blowEnd + 0.3, t));
      const target = hand.clone().lerp(nose.add(V3(0, -0.05, 0.15)), toNose);
      const g0 = tb.g.localToWorld(V3(0, 0.36, 0)); const gk = sstep(END.grab, END.grab + 0.15, t);
      held.position.lerpVectors(g0, target, gk); held.rotation.set(0.3 * (1 - toNose), 0, 0); held.scale.setScalar(1.3 - 0.35 * toNose);
    }
    // カメラ
    const z = sstep(CUT.end, END.relief, t), z2 = sstep(END.boxIn, END.boxArrive, t);
    cam.position.set(lerp(0.1, 0.3, z2), 0.95, lerp(8.8, 8.0, z) + 0.5 * z2); cam.lookAt(lerp(0, 0.25, z2), 0.35, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.85, 0)) };
  return { scene, cam, update, samples: () => 2, bloom: () => 0.3, anchors };
}

const HEADER = 'くしゃみが1回ごとに2倍強くなったら';
const STAMPS = TL.STAMPS.map(([n, text, dur]) => [SN[n - 1], text, dur]);

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), garden = buildGarden(stage), town = buildTown(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < CUT.garden ? room : t < CUT.town ? garden : t < CUT.space ? town : t < CUT.end ? space : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもくしゃみが<br><b>1回ごとに2倍</b><br>強くなったら', { to: 1.55 });
    ui.header(t, HEADER);
    const n = countAt(t);
    if (n > 0) ui.counter(t, { pill: n + '回目', label: '時速', num: TL.speedText(n), unit: 'km', color: n >= 13 ? '#ffffff' : n >= 8 ? '#ff5a3c' : '#ffe033', popAt: SN[n - 1] });
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[SN[0], SN[0] + 0.8, 'ハクション！'], [END.bubble, END.bubbleEnd, '…花粉がない']], sc.anchors?.hero(), sc.cam, 0);
    ui.flash(t, CUT.garden, { pre: 0.05, post: 0.3 }); ui.flash(t, CUT.town, { pre: 0.05, post: 0.3 }); ui.flash(t, CUT.space, { pre: 0.08, post: 0.45 });
    ui.fade(t, CUT.end, 0.3); ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
