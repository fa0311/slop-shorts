// 106 もしもブランコが1こぎごとに2倍高くなったら
// 台本は script.md。時刻とブランコの動きはすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもブランコが1こぎごとに2倍高くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, KT, CUT, TAU, clamp, lerp, sstep } = TL;
const KS = 0.4; // 人物の部品（身長約3.1）をメートルに直す倍率

// ============ 部品 ============
function makeShoe() {
  // 横から見てスニーカーに見える形：白い靴底、低いつま先、高いかかと、はき口
  const g = new THREE.Group(), red = M(0xe5484d, { roughness: 0.5 }), wh = M(0xffffff, { roughness: 0.6 });
  const sole = mesh(new RoundedBoxGeometry(0.36, 0.08, 0.64, 2, 0.03), wh); sole.position.set(0, 0.04, 0); g.add(sole);
  const toe = mesh(new RoundedBoxGeometry(0.34, 0.17, 0.36, 3, 0.08), red); toe.position.set(0, 0.15, 0.12); g.add(toe);
  const heel = mesh(new RoundedBoxGeometry(0.34, 0.34, 0.3, 3, 0.1), red); heel.position.set(0, 0.22, -0.15); g.add(heel);
  const cap = mesh(new THREE.SphereGeometry(0.17, 16, 10, 0, TAU, 0, Math.PI / 2), wh); cap.scale.set(1.02, 0.55, 0.7); cap.position.set(0, 0.08, 0.2); g.add(cap);
  const hole = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), M(0x2a1d1d), false); hole.scale.z = 0.8; hole.position.set(0, 0.395, -0.17); g.add(hole);
  for (let i = 0; i < 3; i++) { const l = mesh(new THREE.BoxGeometry(0.24, 0.025, 0.035), wh, false); l.position.set(0, 0.245 + i * 0.03, 0.17 - i * 0.08); l.rotation.x = 0.5; g.add(l); }
  const stripe = mesh(new THREE.BoxGeometry(0.35, 0.05, 0.4), wh, false); stripe.position.set(0, 0.2, -0.06); stripe.rotation.x = -0.5; g.add(stripe);
  return g;
}
const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0).rotateX(Math.PI / 2);
function makeRod(color) { const m = mesh(rodGeo, M(color, { metalness: 0.5, roughness: 0.4 }), false); m.frustumCulled = false; return m; }
function setRod(m, a, b, r, maxLen = Infinity) {
  const d = a.distanceTo(b); m.position.copy(a); m.lookAt(b); m.scale.set(r, r, Math.max(1e-4, Math.min(d, maxLen)));
}
// 主人公：座板に座る子ども。原点が座面。脚は腰を軸に回り、先にくつ
function makeKid() {
  const root = new THREE.Group();
  const f = makeFigure({ shirt: 0xff8a1f }); f.stool.visible = false; f.g.position.y = -0.95; root.add(f.g);
  // 前髪の帽子は付けない（顔が見えるように）。髪だけ黒く
  const hair = mesh(new THREE.SphereGeometry(0.565, 24, 12, 0, TAU, 0, Math.PI * 0.42), M(0x2a1d16, { roughness: 0.8 })); hair.rotation.x = -0.35; f.head.add(hair);
  const seat = mesh(new THREE.BoxGeometry(1.7, 0.14, 0.8), M(0xf5b301, { roughness: 0.5 })); seat.position.y = -0.07; root.add(seat);
  const legs = [], shoes = [];
  for (const side of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(side * 0.24, 1.0, 0.15); f.inner.add(p);
    const l = mesh(new THREE.CapsuleGeometry(0.16, 0.62, 6, 12), M(0x2b3140)); l.position.y = -0.42; p.add(l);
    const s = makeShoe(); s.position.set(0, -0.98, 0.02); s.scale.setScalar(1.1); p.add(s);
    legs.push(p); shoes.push(s);
  }
  return { root, f, legs, shoes, ends: [V3(-0.78, 0.02, 0), V3(0.78, 0.02, 0)] };
}
function poseKid(k, t, sw) {
  // こぐ：前へ行くときは脚を伸ばし、後ろでは曲げる
  const fwd = clamp(sw.th / 0.6, -1, 1);
  const kick = sstep(CUT.kick - 0.12, CUT.kick + 0.05, t) * (1 - sstep(CUT.kick + 0.3, CUT.kick + 0.8, t));
  k.legs[0].rotation.x = -0.75 - 0.55 * fwd;
  k.legs[1].rotation.x = -0.75 - 0.55 * fwd - 1.1 * kick;
  k.f.armR.rotation.set(-2.75, 0, 0.18); k.f.armL.rotation.set(-2.75, 0, -0.18);
  k.f.inner.rotation.x = -0.12 * fwd;
  const surp = sstep(6.2, 6.6, t), joy = 1 - surp;
  k.f.eyes.forEach(e => e.scale.set(1 + 0.6 * surp, 1 + 0.6 * surp, 1));
  k.f.mouth.scale.set(1.3 + 0.4 * surp, 0.6 + 1.9 * surp - 0.2 * joy, 0.4);
}

// ============ 場面1: 公園から空まで（メートル） ============
function buildWorld(stage) {
  const scene = new THREE.Scene(); const bg = new THREE.Color(0x9fd8ff); scene.background = bg;
  scene.fog = new THREE.Fog(0x9fd8ff, 100, 1000);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 5000);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [10, 18, 12], range: 14, env: 0.3 });
  const r = rng(106);

  // 地面：遠くの畑、町、公園
  const fieldT = canvasTex(256, 256, (g, w, h) => { const cs = ['#7fb069', '#8cbf6a', '#6fa35c', '#a5c97a']; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = cs[(x * 3 + y * 5) % 4]; g.fillRect(x * 64, y * 64, 64, 64); } }, [400, 400]);
  const field = mesh(new THREE.PlaneGeometry(400000, 400000), M(0xffffff, { map: fieldT, roughness: 1 }), false); field.rotation.x = -Math.PI / 2; field.position.y = -0.05; scene.add(field);
  const townT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#5d636d'; g.fillRect(0, 0, w, 30); g.fillRect(0, 0, 30, h); }, [120, 120]);
  const town = mesh(new THREE.CircleGeometry(1700, 64), M(0xffffff, { map: townT, roughness: 1 }), false); town.rotation.x = -Math.PI / 2; town.position.y = -0.02; scene.add(town);
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7cc46a'; g.fillRect(0, 0, w, h); const q = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = q() < 0.5 ? '#6db35c' : '#8fd27a'; g.fillRect(q() * w, q() * h, 3, 7); } }, [12, 12]);
  const grass = mesh(new THREE.CircleGeometry(40, 64), M(0xffffff, { map: grassT, roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.y = 0; scene.add(grass);
  const dirt = mesh(new THREE.CircleGeometry(6.5, 48), M(0xd9c08f, { roughness: 1 }), false); dirt.rotation.x = -Math.PI / 2; dirt.position.set(0.5, 0.01, 1); scene.add(dirt);

  // 町のビル
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#6a88aa'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 18); });
  const bl = [];
  for (let x = -1600; x <= 1600; x += 30) for (let z = -1600; z <= 1600; z += 30) {
    const d = Math.hypot(x, z); if (d > 1650 || d < 60 || r() < 0.15) continue;
    bl.push({ x: x + (r() - 0.5) * 6, z: z + (r() - 0.5) * 6, w: 12 + r() * 10, h: 8 + r() ** 2 * 40 * (1 - d / 2500), c: [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xf0e2a8][Math.floor(r() * 6)] });
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), M(0xffffff, { map: winT, roughness: 0.8 }), bl.length);
  const D = new THREE.Object3D(), c = new THREE.Color();
  bl.forEach((b, i) => { D.position.set(b.x, 0, b.z); D.scale.set(b.w, b.h, b.w); D.updateMatrix(); bm.setMatrixAt(i, D.matrix); bm.setColorAt(i, c.setHex(b.c)); });
  bm.frustumCulled = false; scene.add(bm);

  // 団地（正面が +x、8階のベランダに人）
  const FL = 3.3, NF = 10, FX = -3.6;
  const facT = canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = '#efe8da'; g.fillRect(0, 0, w, h);
    for (let f = 0; f < NF; f++) for (let k = 0; k < 4; k++) { const y = h - (f + 1) * h / NF; g.fillStyle = '#4d6e8f'; g.fillRect(20 + k * 124, y + 18, 84, 60); g.fillStyle = '#c9bfae'; g.fillRect(0, y + h / NF - 8, w, 8); }
  });
  const dan = new THREE.Group(); scene.add(dan);
  const facM = M(0xffffff, { map: facT, roughness: 0.9 }), plain = M(0xe4dccb, { roughness: 0.9 });
  const body = mesh(new THREE.BoxGeometry(10, NF * FL, 26), [facM, plain, plain, plain, plain, plain]); body.position.set(FX - 5, NF * FL / 2, 5); dan.add(body);
  const railM = M(0xd8d2c4, { roughness: 0.8 });
  for (let f = 1; f < NF; f++) {
    const sl = mesh(new THREE.BoxGeometry(1.3, 0.18, 26), railM); sl.position.set(FX + 0.65, f * FL, 5); dan.add(sl);
    const rl = mesh(new THREE.BoxGeometry(0.1, 1.0, 26), railM); rl.position.set(FX + 1.25, f * FL + 0.55, 5); dan.add(rl);
    // 物干しざおと洗濯物
    const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 26, 6), M(0x999999), false); pole.rotation.x = Math.PI / 2; pole.position.set(FX + 0.9, f * FL + 2.1, 5); dan.add(pole);
    for (let i = 0; i < 4; i++) { const cl = mesh(new THREE.PlaneGeometry(0.7, 0.8), M([0xffffff, 0x7fb3ff, 0xff9aa2, 0xffe27a][(f + i) % 4], { side: THREE.DoubleSide }), false); cl.rotation.y = Math.PI / 2; cl.position.set(FX + 0.9, f * FL + 1.68, -6 + i * 6.3 + (f % 3) * 1.4); dan.add(cl); }
  }
  const dan2 = mesh(new THREE.BoxGeometry(10, 8 * FL, 30), [facM, plain, plain, plain, plain, plain]); dan2.position.set(-30, 4 * FL, -18); scene.add(dan2);
  // 8階（7×3.3=23.1m の床）の人。n=9 の頂点の z に立つ
  const z9 = TL.peakPos(9).z;
  const mom = makeFigure({ shirt: 0x8b5cf6, standing: true }); mom.g.scale.setScalar(0.52); mom.g.position.set(FX + 0.85, 7 * FL + 0.09, z9 - 0.4); mom.g.rotation.y = Math.PI / 2; scene.add(mom.g);
  const towel = mesh(new THREE.PlaneGeometry(0.9, 1.1), M(0x7fb3ff, { side: THREE.DoubleSide }), false); towel.position.set(0, -1.5, 0.2); mom.armR.add(towel);

  // ブランコ（支柱は青）
  const blue = M(0x2f7df6, { roughness: 0.4, metalness: 0.3 });
  const frame = new THREE.Group(); scene.add(frame);
  const leg = (x, zs) => { const m = mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 10), blue); const a = V3(x, 0, zs), b = V3(x, TL.P, 0); m.position.copy(a).add(b).multiplyScalar(0.5); m.scale.y = a.distanceTo(b); m.lookAt(b); m.rotateX(Math.PI / 2); frame.add(m); };
  for (const x of [-0.9, 2.1]) { leg(x, -1.1); leg(x, 1.1); }
  const bar = mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 12), blue); bar.rotation.z = Math.PI / 2; bar.position.set(0.6, TL.P, 0); frame.add(bar);
  // 隣の空いたブランコ
  const seat2 = mesh(new THREE.BoxGeometry(0.62, 0.06, 0.3), M(0x22b573)); seat2.position.set(1.25, TL.Y0, 0); scene.add(seat2);
  for (const dx of [-0.26, 0.26]) { const ch = makeRod(0x9aa0a8); setRod(ch, V3(1.25 + dx, TL.Y0, 0), V3(1.25 + dx, TL.P, 0), 0.015); scene.add(ch); }
  // 鉄棒（赤）
  const red = M(0xe5484d, { roughness: 0.4, metalness: 0.3 });
  for (const z of [-2.2, -0.6]) { const p = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 10), red); p.position.set(3.6, 0.65, z); scene.add(p); }
  const tb = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8), M(0xc0c4cc, { metalness: 0.7, roughness: 0.3 })); tb.rotation.x = Math.PI / 2; tb.position.set(3.6, 1.25, -1.4); scene.add(tb);
  // 砂場（からっぽ）
  const SB = V3(-1.3, 0, 3.6);
  const sand = mesh(new THREE.BoxGeometry(3, 0.16, 3), M(0xead39b, { roughness: 1 })); sand.position.set(SB.x, 0.08, SB.z); scene.add(sand);
  const wood = M(0xa0703a, { roughness: 0.8 });
  for (const [dx, dz, w, d] of [[0, 1.55, 3.3, 0.18], [0, -1.55, 3.3, 0.18], [1.55, 0, 0.18, 3.3], [-1.55, 0, 0.18, 3.3]]) { const e = mesh(new THREE.BoxGeometry(w, 0.3, d), wood); e.position.set(SB.x + dx, 0.15, SB.z + dz); scene.add(e); }
  // 友だち（巻き尺を持つ）
  const pal = makeFigure({ shirt: 0x22b573, cap: 0x2f7df6, standing: true }); pal.g.scale.setScalar(0.4); pal.g.position.set(SB.x - 0.4, 0, SB.z + 2.0); scene.add(pal.g);
  const tape = new THREE.Group(); const tc = mesh(new RoundedBoxGeometry(0.6, 0.6, 0.3, 3, 0.1), M(0xffcf33, { roughness: 0.4 })); tape.add(tc);
  const tcc = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 16), M(0x333333)); tcc.rotation.x = Math.PI / 2; tape.add(tcc);
  const tstrip = mesh(new THREE.BoxGeometry(0.2, 0.02, 0.9), M(0xffe27a), false); tstrip.position.set(0, -0.28, 0.45); tape.add(tstrip);
  tape.position.set(0, -0.95, 0.15); pal.armR.add(tape);

  // カラス（町の上、410m の少し下）
  const crowM = M(0x15161a, { roughness: 0.6 });
  const crows = [0, 1, 2].map(i => {
    const g = new THREE.Group(); const b = mesh(new THREE.SphereGeometry(0.2, 16, 10), crowM); b.scale.set(1, 0.85, 2); g.add(b);
    const h = mesh(new THREE.SphereGeometry(0.13, 14, 10), crowM); h.position.set(0, 0.08, 0.38); g.add(h);
    const bk = mesh(new THREE.ConeGeometry(0.05, 0.2, 8), M(0x333333)); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.06, 0.55); g.add(bk);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(s * 0.09, 0.12, 0.47); g.add(e); }
    const wings = [-1, 1].map(s => { const p = new THREE.Group(); const w = mesh(new THREE.BoxGeometry(0.75, 0.03, 0.32), crowM); w.position.x = s * 0.38; p.add(w); p.position.set(s * 0.12, 0.06, 0); g.add(p); return p; });
    const tl = mesh(new THREE.BoxGeometry(0.2, 0.03, 0.3), crowM); tl.position.set(0, 0, -0.45); g.add(tl);
    g.rotation.y = Math.PI / 2; scene.add(g); return { g, wings, i };
  });
  const p13 = TL.peakPos(13);

  // 雲（2.3〜2.9km）
  const NC = 110, cr = rng(77), cg = new THREE.SphereGeometry(1, 16, 10);
  const cloud = new THREE.InstancedMesh(cg, M(0xffffff, { roughness: 1, emissive: 0x8899aa, emissiveIntensity: 0.35 }), NC * 5);
  for (let i = 0; i < NC; i++) {
    const cx = (cr() - 0.5) * 14000, cz = -3000 + cr() * 12000, cy = 2350 + cr() * 450, s = 220 + cr() * 260;
    for (let k = 0; k < 5; k++) { D.position.set(cx + (cr() - 0.5) * s * 2.2, cy + (cr() - 0.3) * s * 0.5, cz + (cr() - 0.5) * s * 1.6); D.scale.set(s * (0.7 + cr() * 0.5), s * (0.45 + cr() * 0.3), s * (0.7 + cr() * 0.5)); D.updateMatrix(); cloud.setMatrixAt(i * 5 + k, D.matrix); }
  }
  cloud.frustumCulled = false; scene.add(cloud);

  // 飛行機（機長が上を見る）
  const plane = new THREE.Group(); scene.add(plane);
  const white = M(0xf4f6fa, { roughness: 0.4 });
  const fus = mesh(new THREE.CapsuleGeometry(2.2, 30, 8, 24), white); fus.rotation.z = Math.PI / 2; plane.add(fus);
  const stripe = mesh(new THREE.CylinderGeometry(2.23, 2.23, 26, 24, 1, true), M(0x2f7df6), false); stripe.rotation.z = Math.PI / 2; stripe.scale.set(1, 1, 0.35); stripe.position.y = -0.4; plane.add(stripe);
  const wing = mesh(new THREE.BoxGeometry(9, 0.5, 38), white); wing.position.set(1, -0.8, 0); plane.add(wing);
  const tailw = mesh(new THREE.BoxGeometry(4, 0.4, 13), white); tailw.position.set(-15, 0.5, 0); plane.add(tailw);
  const fin = mesh(new THREE.BoxGeometry(5, 7, 0.5), M(0x2f7df6)); fin.position.set(-15, 4, 0); plane.add(fin);
  for (const z of [-8, 8]) { const en = mesh(new THREE.CylinderGeometry(1.1, 1.1, 4, 16), M(0x9aa0a8)); en.rotation.z = Math.PI / 2; en.position.set(3, -2.2, z); plane.add(en); }
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.7, 24, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x99ccff, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false })); canopy.scale.set(1.6, 1, 1); canopy.position.set(13, 1.6, 0); plane.add(canopy);
  const pilot = makeFigure({ shirt: 0x1f2a44, cap: 0x1f2a44 }); pilot.stool.visible = false; pilot.g.scale.setScalar(0.62); pilot.g.position.set(13, -0.15, 0); pilot.g.rotation.y = Math.PI / 2; plane.add(pilot.g);
  const p18 = TL.peakPos(18);

  // 主人公とくさり
  const kid = makeKid(); scene.add(kid.root);
  const chains = [makeRod(0x8a9099), makeRod(0x8a9099)]; chains.forEach(ch => scene.add(ch));
  const piv = [V3(-0.3, TL.P, 0), V3(0.3, TL.P, 0)], wE = V3(), tgt = V3();
  const skyCol = [[1, 0x9fd8ff], [300, 0x8ccbff], [3000, 0x6fb0f0], [13000, 0x3f7fd8], [52000, 0x0f2a66]];
  const ca = new THREE.Color(), cb = new THREE.Color();
  let sig = 1, Dcur = 6;

  function update(t) {
    const sw = TL.swing(t), tr = TL.track(t), end = t >= CUT.park;
    // カメラ：頂点を追い、高くなるほど引いて見下ろす
    const b9 = bump(t, KT[8] - 0.05, 0.5);
    const D = (6.0 + 0.62 * Math.max(0, tr.y - 1.2)) * (1 - 0.4 * b9), lg = Math.log10(Math.max(1, tr.y));
    const s = Math.max(1, D / 6.0) ** (0.8 + 0.2 * sstep(1.5, 2.6, lg)); sig = s; Dcur = D;
    tgt.set(-1.3 * b9, lerp(Math.max(1.3, tr.y * 0.93 + 0.1), tr.y + 0.3, b9), tr.z * 0.85 + 0.35 * (1 - sstep(5.5, 7, t)));
    const el = lerp(0.12, 0.85, sstep(0.5, 3.6, lg)) * (1 - 0.85 * b9), az = lerp(0.42, 0.72, sstep(5.6, 6.6, t)) - 0.4 * b9;
    cam.position.set(tgt.x + D * Math.cos(el) * Math.sin(az), tgt.y + D * Math.sin(el), tgt.z + D * Math.cos(el) * Math.cos(az));
    cam.lookAt(tgt);
    if (end) {
      // 落ち：砂場の横で空を見上げる友だち
      const k = sstep(CUT.park, TL.DUR, t);
      cam.position.set(lerp(0.6, 0.4, k), lerp(2.4, 2.3, k), lerp(10.2, 9.7, k)); cam.lookAt(-1.4, 0.55, 4.3);
    }
    cam.near = end ? 0.05 : Math.max(0.05, D * 0.01); cam.far = D * 300 + 3000; cam.updateProjectionMatrix();
    // 空の色
    let i = 0; while (i < skyCol.length - 2 && tr.y > skyCol[i + 1][0]) i++;
    const kk = clamp(Math.log(tr.y / skyCol[i][0]) / Math.log(skyCol[i + 1][0] / skyCol[i][0]));
    bg.copy(ca.setHex(skyCol[i][1]).lerp(cb.setHex(skyCol[i + 1][1]), end ? 0 : kk)); if (end) bg.setHex(0x9fd8ff);
    scene.fog.color.copy(bg); scene.fog.near = end ? 60 : D * 4 + 40; scene.fog.far = end ? 1500 : D * 60 + 1500;

    // 主人公
    kid.root.visible = !end;
    kid.root.position.set(0, sw.y, sw.z); kid.root.scale.setScalar(KS * s);
    kid.root.rotation.set(-0.7 * Math.tanh(sw.th / 0.7), 0, 0);
    poseKid(kid, t, sw);
    // 9回目：団地の人のほうを見る
    const look9 = bump(t, KT[8] + 0.1, 0.45);
    kid.f.head.rotation.set(0.1 - 0.2 * sstep(9, 12, t), -1.0 * look9, 0);
    kid.root.updateMatrixWorld(true);
    chains.forEach((ch, j) => {
      kid.root.localToWorld(wE.copy(kid.ends[j]).multiplyScalar(1 / KS * 0.4 / 0.4));
      setRod(ch, piv[j], wE, 0.016 * Math.max(1, s * 0.8), end ? 3000 : Infinity);
    });
    // 団地の人：洗濯物をとりこむ手が、9回目で止まる
    const stop = sstep(KT[8] - 0.25, KT[8] - 0.1, t), move = Math.sin(t * 6) * (1 - stop);
    mom.armR.rotation.set(-2.0 + 0.5 * move, 0, 0.2); mom.armL.rotation.set(-1.6 + 0.4 * move, 0, -0.2);
    mom.head.rotation.set(-0.15 * stop, -0.5 * stop, 0);
    mom.eyes.forEach(e => e.scale.setScalar(1 + 0.8 * stop)); mom.mouth.scale.set(1, 0.5 + 1.6 * stop, 0.4);
    // 友だち
    const up = end ? sstep(CUT.park, CUT.park + 0.5, t) : sstep(6.3, 7.2, t);
    pal.g.rotation.y = end ? 0.35 : 2.8; pal.head.rotation.set(-0.9 * up, end ? -0.25 : 0.3, 0); pal.armR.rotation.set(-0.9, 0, 0.1); pal.armL.rotation.set(-0.3, 0, -0.15);
    pal.eyes.forEach(e => e.scale.setScalar(1 + 0.3 * up));
    // カラス：横へ飛び、13回目で追いこされる
    const cs = 1.5 * s;
    crows.forEach(cw => {
      const tau = t - 10.3;
      cw.g.position.set(-0.9 * cs * 6 + cw.i * cs * 2.2 + tau * cs * 4, p13.y - cs * (0.9 + cw.i * 0.35), p13.z + (cw.i - 1) * cs * 1.2);
      cw.g.scale.setScalar(cs);
      cw.wings.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * 0.6 * Math.sin(t * 13 + cw.i * 2); });
    });
    // 飛行機：18回目の頂点の下を横切る
    const ps = 0.075 * s;
    plane.scale.setScalar(ps); plane.position.set((t - KT[17]) * ps * 30 + ps * 4, p18.y - ps * 9, p18.z + ps * 9);
    const lookUp = sstep(KT[17] - 0.3, KT[17], t);
    pilot.head.rotation.set(-1.0 * lookUp, 0, 0); pilot.eyes.forEach(e => e.scale.setScalar(1 + 0.7 * lookUp)); pilot.mouth.scale.set(1, 0.5 + 1.5 * lookUp, 0.4);
  }
  const samples = t => (t >= CUT.park ? 4 : t < 5.5 ? 8 : 24);
  const anchors = { hero: () => kid.f.head.getWorldPosition(V3()).add(V3(0, 0.75 * KS * sig, 0)) };
  return { scene, cam, update, samples, bloom: () => 0.15, anchors };
}

// ============ 場面2: 宇宙（地球の半径 10） ============
const E = 10 / 6.371e6;
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.01, 5000);
  const sunDir = V3(0.6, 0.5, 0.6).normalize();
  scene.add(makeStars(2600, 4, 3000));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0xffffff, 0.55)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); earth.atmo.visible = false; earth.g.rotation.set(0.9, 0, 0.5); scene.add(earth.g);
  const moonT = canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, w, h); const q = rng(8); for (let i = 0; i < 160; i++) { const x = q() * w, y = q() * h, s = 4 + q() ** 2 * 40; g.fillStyle = `rgba(90,90,95,${0.25 + q() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(235,235,235,.5)'; g.lineWidth = 2; g.stroke(); } });
  const MOON = V3(-4.6, 10 + TL.peakPos(33).y * E - 5.2, TL.peakPos(33).z * E - 1.5), MR = 2.7;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(MR, 64, 32), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1 })); moon.position.copy(MOON); scene.add(moon);
  const kid = makeKid(); scene.add(kid.root);
  const chain = makeRod(0x8a9099); scene.add(chain);
  const fly = makeShoe(); scene.add(fly);
  const top = V3(0, 10.0, 0), wE = V3(), tgt = V3(), foot = V3();
  const HIT = V3(MOON.x + 1.6, MOON.y + 2.0, MOON.z + 1.0).sub(MOON).normalize().multiplyScalar(MR).add(MOON);
  let ks = 1;
  function update(t) {
    const sw = TL.swing(t), tr = TL.track(t), hang = Math.max(0, t - KT[32]);
    const ty = Math.max(tr.y * E, 0.165);
    const Ds = 6.0 * (ty / 0.165) ** 0.22;
    ks = 0.06 * Ds; // 主人公の大きさは画面に対して一定
    const drift = 0.25 * hang;
    earth.u.ct.value = t * 0.02;
    moon.rotation.y = t * 0.05;
    // 主人公
    kid.root.position.set(0, 10 + tr.y * E + drift + (sw.y / tr.y - 1) * Math.min(Ds * 0.8, tr.y * E * 1.5), tr.z * E + (sw.z - tr.z) / tr.y * Ds * 0.8); kid.root.scale.setScalar(ks);
    kid.root.rotation.set(-0.7 * Math.tanh(sw.th / 0.7), 0.25 * sstep(17.6, 18.6, t), 0);
    poseKid(kid, t, sw);
    const lookMoon = sstep(18.2, 18.9, t);
    kid.f.head.rotation.set(0.35 * lookMoon, -0.6 * lookMoon, 0);
    const det = sstep(19.0, 19.4, t); kid.f.eyes.forEach(e => e.scale.set(1.6 - 0.2 * det, 1.6 - 0.9 * det, 1)); kid.f.mouth.scale.set(1.7, 2.5 - 2.0 * det, 0.4);
    kid.root.updateMatrixWorld(true);
    kid.root.localToWorld(wE.set(0, 0, 0)); setRod(chain, top, wE, 0.05 * ks);
    // くつ：けった瞬間に足から離れ、ゆっくり回りながら月へ
    const fl = t - CUT.kick - 0.05;
    kid.shoes[1].visible = fl < 0;
    if (fl < 0) { fly.visible = false; }
    else {
      fly.visible = true; kid.shoes[1].getWorldPosition(foot);
      const k = clamp(fl / (CUT.moon - CUT.kick - 0.05)), e = 1 - (1 - k) ** 1.6;
      fly.position.lerpVectors(foot, HIT, e); fly.position.y += Math.sin(Math.PI * k) * 1.2 * ks;
      fly.scale.setScalar(ks * 1.1 * (1 + 1.4 * sstep(0, 0.35, fl))); fly.rotation.set(fl * 2.6, fl * 1.1, fl * 0.7);
    }
    // カメラ：主人公を追い、月の横で止まる。くつを飛ばしたら、くつを追って月へ寄る
    tgt.set(0, 10 + tr.y * E + drift, tr.z * E);
    const kM = sstep(17.0, 17.6, t);
    tgt.lerp(V3(-1.9, MOON.y + 3.2, MOON.z + 1.5), kM);
    const el = lerp(0.5, 0.12, sstep(14.4, 17.0, t)), az = 0.55 + 0.05 * (t - 14.2);
    const kf = sstep(CUT.kick + 0.1, CUT.moon, t); if (fl > 0) tgt.lerp(fly.position, kf);
    const Dd = Ds * (1 + 0.06 * sstep(18, 19.6, t)) * (1 - 0.5 * kf);
    cam.position.set(tgt.x + Dd * Math.cos(el) * Math.sin(az), tgt.y + Dd * Math.sin(el), tgt.z + Dd * Math.cos(el) * Math.cos(az));
    cam.lookAt(tgt); cam.near = Ds * 0.005; cam.updateProjectionMatrix();
  }
  const anchors = { hero: () => kid.f.head.getWorldPosition(V3()).add(V3(0, 0.75 * ks, 0)) };
  return { scene, cam, update, samples: t => (t < KT[32] + 0.1 ? 24 : 6), bloom: () => 0.3, anchors };
}

// ============ 場面3: 月の地面 ============
function buildMoon(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 3000);
  scene.add(makeStars(2000, 9, 2000));
  lights(scene, stage, { amb: 0.35, sun: 2.2, pos: [8, 10, 6], range: 12, env: 0.2 });
  const gT = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#a9a9a9'; g.fillRect(0, 0, w, h); const q = rng(19); for (let i = 0; i < 260; i++) { const x = q() * w, y = q() * h, s = 3 + q() ** 3 * 60; g.fillStyle = `rgba(80,80,85,${0.2 + q() * 0.3})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(220,220,220,.45)'; g.lineWidth = 2; g.stroke(); } }, [6, 6]);
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0xffffff, { map: gT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const q = rng(23);
  for (let i = 0; i < 14; i++) { const rr = 1 + q() * 4; const c = mesh(new THREE.TorusGeometry(rr, rr * 0.18, 8, 32), M(0x9a9a9a, { roughness: 1 })); c.rotation.x = -Math.PI / 2; c.scale.z = 0.5; c.position.set((q() - 0.5) * 60, 0, -8 - q() * 60); scene.add(c); }
  const earth = makeEarth(V3(0.6, 0.3, 0.7).normalize()); earth.g.scale.setScalar(0.5); earth.g.position.set(-22, 14, -70); scene.add(earth.g);
  const shoe = makeShoe(); shoe.scale.setScalar(4.2); shoe.rotation.order = 'YXZ'; scene.add(shoe);
  const NDu = 40, du = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M(0xc8c8c8, { roughness: 1 }), NDu); du.frustumCulled = false; scene.add(du);
  const dr = rng(31), dust = Array.from({ length: NDu }, () => ({ a: dr() * TAU, v: 1.5 + dr() * 3, u: 1 + dr() * 2.5, s: 0.07 + dr() * 0.13 }));
  const D = new THREE.Object3D();
  function update(t) {
    const tau = t - CUT.stick;
    if (tau < 0) {
      const k = clamp((t - CUT.moon) / (CUT.stick - CUT.moon));
      shoe.position.set(lerp(4.5, 0, k), lerp(10, 1.55, k), lerp(-3, 0, k));
      shoe.rotation.set(Math.PI / 2 - 0.2 + (1 - k) * 3.4, Math.PI / 2 + 0.3 + (1 - k) * 1.5, 0);
    } else { shoe.position.set(0, 1.55 - 0.08 * sstep(0, 0.1, tau), 0); shoe.rotation.set(Math.PI / 2 - 0.2, Math.PI / 2 + 0.3, 0); }
    dust.forEach((d, i) => {
      if (tau < 0) { D.scale.setScalar(0); }
      else { const rr = d.v * tau ** 0.6 * 1.6; D.position.set(Math.cos(d.a) * rr, Math.max(0, d.u * tau - 1.0 * tau * tau) + 0.1, Math.sin(d.a) * rr); D.scale.setScalar(d.s * (1 - sstep(0.4, 0.6, tau))); }
      D.updateMatrix(); du.setMatrixAt(i, D.matrix);
    });
    du.instanceMatrix.needsUpdate = true;
    const z = sstep(CUT.moon, CUT.park, t);
    cam.position.set(lerp(3.5, 2.4, z), lerp(3.0, 2.0, z), lerp(12.5, 9.5, z)); cam.lookAt(0.3, lerp(3.2, 2.4, z), 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

const HEADER = 'もしもブランコが1こぎごとに2倍高くなったら';
const STAMPS = [...TL.STAMPS.map(([n, text, d]) => [KT[n - 1], text, d ?? 1.15]), TL.STAMP_END];

export default function ({ ui }) {
  const stage = createStage();
  const world = buildWorld(stage), space = buildSpace(stage), moon = buildMoon(stage);
  const pick = t => (t < CUT.space ? world : t < CUT.moon ? space : t < CUT.park ? moon : world);
  ui.el.header.style.fontSize = '42px';

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもブランコが<br><b>1こぎごとに2倍</b><br>高くなったら', { to: 1.55 });
    ui.header(t, HEADER, { from: 1.35 });
    if (t >= KT[0] - 0.05) {
      const n = Math.max(1, TL.kogiAt(t)), [num, unit] = TL.LABEL[n - 1];
      ui.counter(t, { pill: n + '回目', label: '', num, unit, color: n >= 21 ? '#ffffff' : n >= 13 ? '#ff5a3c' : '#ffe033', popAt: KT[n - 1] });
    }
    // 落ちの札は2行で大きく、友だちの下に出す
    const st = ui.el.stamp.style, last = t >= CUT.park;
    st.fontSize = last ? '136px' : ''; st.whiteSpace = last ? 'pre' : ''; st.top = last ? '1270px' : ''; st.lineHeight = last ? '1.1' : '';
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[0.25, 1.45, '砂場までとばす！']], sc.anchors?.hero(), sc.cam, 0);
    ui.flash(t, CUT.space, { pre: 0.15, post: 0.35 }); ui.flash(t, CUT.moon, { pre: 0.1, post: 0.3 });
    ui.fade(t, CUT.park, 0.25); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
