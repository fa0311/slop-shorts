// 114 もしもシャンプーの泡が、こするたびに2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもシャンプーの泡が、こするたびに2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, RUB, CUT, clamp, lerp, sstep, grow } = TL;
const HX = 0.7, HZ = 0.3; // 主人公の位置

// ============ 共通の小物 ============
const foamTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f4f7fa'; g.fillRect(0, 0, w, h); const r = rng(5);
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 4 + r() * 14; g.strokeStyle = `rgba(150,170,190,${0.25 + r() * 0.3})`; g.lineWidth = 2; g.beginPath(); g.arc(x, y, s, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(x - s * 0.35, y - s * 0.35, s * 0.2, 0, TAU); g.fill(); }
});
const foamM = () => M(0xe9eff5, { roughness: 0.38 });
const foamFlatM = rep => { const t = foamTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return M(0xffffff, { map: t, roughness: 0.45 }); };
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const sparkTex = canvasTex(128, 128, (g, w) => {
  const c = w / 2, gr = g.createRadialGradient(c, c, 0, c, c, c); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,240,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w); g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(c, 0); g.lineTo(c + 7, c - 7); g.lineTo(w, c); g.lineTo(c + 7, c + 7); g.lineTo(c, w); g.lineTo(c - 7, c + 7); g.lineTo(0, c); g.lineTo(c - 7, c - 7); g.closePath(); g.fill();
});
const noteTex = col => canvasTex(128, 128, (g, w) => { g.font = 'bold 110px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#222'; g.strokeText('♪', w / 2, w / 2); g.fillStyle = col; g.fillText('♪', w / 2, w / 2); });

// 玉をまとめて描く入れ物
function makeBlobs(n, mat, seg = [14, 10]) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, seg[0], seg[1]), mat, n); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
  const D = new THREE.Object3D(); let k = 0;
  return {
    m, begin() { k = 0; },
    put(x, y, z, r, sy = 1) { if (k >= n || r < 0.002) return; D.position.set(x, y, z); D.scale.set(r, r * sy, r); D.rotation.set(0, 0, 0); D.updateMatrix(); m.setMatrixAt(k++, D.matrix); },
    end() { D.position.set(0, -9999, 0); D.scale.setScalar(1e-4); D.updateMatrix(); while (k < n) m.setMatrixAt(k++, D.matrix); m.instanceMatrix.needsUpdate = true; },
  };
}
// きらきら（加算の板）
function makeSparkles(scene, n, seed, place) {
  const r = rng(seed), list = [];
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    scene.add(s); list.push({ s, p: place(r), ph: r() * TAU, sp: 2 + r() * 3, sz: 0.6 + r() });
  }
  return (t, on, size = 1, origin = null) => list.forEach(o => {
    const k = on * Math.max(0, Math.sin(t * o.sp * 2 + o.ph)) ** 2; o.s.scale.setScalar(Math.max(1e-4, k * o.sz * size));
    o.s.position.copy(o.p); if (origin) o.s.position.multiplyScalar(size).add(origin);
  });
}
function camPath(cam, keys, t) {
  let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++;
  const a = keys[i], b = keys[Math.min(i + 1, keys.length - 1)], k = b === a ? 0 : sstep(a[0], b[0], t);
  cam.position.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k));
  cam.lookAt(lerp(a[2][0], b[2][0], k), lerp(a[2][1], b[2][1], k), lerp(a[2][2], b[2][2], k));
}
// 柱にした泡（床の上の格子。各柱は layers 段の玉）
function makeColumns(scene, xs, zs, layers, mat, rmax, seed) {
  const r = rng(seed), cols = [];
  for (const x of xs) for (const z of zs) cols.push({ x: x + (r() - 0.5) * 0.15 * rmax, z: z + (r() - 0.5) * 0.15 * rmax, j: r() * 2 - 1, s: 0.85 + r() * 0.3 });
  const b = makeBlobs(cols.length * layers, mat); scene.add(b.m);
  return hf => {
    b.begin();
    for (const c of cols) {
      const h = hf(c.x, c.z); if (h < 0.02) continue; const top = h * (1 + 0.08 * c.j);
      const rr = Math.min(rmax, 0.25 + top * 0.5) * c.s;
      for (let l = 0; l < layers; l++) { const y = top * (l + 0.5) / layers; b.put(c.x, Math.max(y, Math.min(rr, top) * 0.5), c.z, l === layers - 1 ? rr : Math.min(rr, top / layers * 1.6 + 0.1)); }
    }
    b.end();
  };
}
// 頭の上などの泡の山（半球に玉を詰める。半径1）
function makeHeap(n, seed, mat) {
  const r = rng(seed), b = makeBlobs(n, mat);
  const pts = Array.from({ length: n }, () => { const a = r() * TAU, u = Math.sqrt(r()), y = r() ** 0.7; const rad = u * Math.sqrt(1 - y * y * 0.6); return [Math.cos(a) * rad, y * 0.9, Math.sin(a) * rad, 0.32 + r() * 0.22]; });
  b.begin(); for (const p of pts) b.put(...p); b.end();
  return b.m;
}

// ============ 主人公 ============
function makeHero(scene) {
  const f = makeFigure({ shirt: 0xe9eff5 });
  const skinM = M(0xffd9b3, { roughness: 0.7 });
  for (const a of [f.armR, f.armL]) a.children[0].material = skinM;
  const stoolM = M(0x7cc6e0, { roughness: 0.35 }); f.stool.children.forEach(c => { c.material = stoolM; });
  f.body.material = foamM();
  // 胴の泡
  const r = rng(11), bodyFoam = new THREE.Group(); f.inner.add(bodyFoam);
  const bm = foamM();
  for (let i = 0; i < 28; i++) { const a = r() * TAU, y = 1.0 + r() * 1.1, s = mesh(new THREE.SphereGeometry(0.17 + r() * 0.09, 12, 10), bm); s.position.set(Math.cos(a) * 0.5, y, Math.sin(a) * 0.5); bodyFoam.add(s); }
  // 髪
  const hairM = M(0x3a2518, { roughness: 0.4 });
  const hair = mesh(new THREE.SphereGeometry(0.565, 24, 12, 0, TAU, 0, 1.25), hairM); hair.rotation.x = -0.35; f.head.add(hair);
  // 頭の泡
  const headFoam = makeHeap(46, 21, foamM()); headFoam.position.y = 0.35; f.head.add(headFoam);
  // おけ
  const oke = new THREE.Group(); oke.position.set(0, 0.86, 0.62); f.g.add(oke);
  const okeM = M(0xf5c542, { roughness: 0.35, side: THREE.DoubleSide });
  const wall = mesh(new THREE.CylinderGeometry(0.58, 0.5, 0.5, 32, 1, true), okeM); wall.position.y = 0.25; oke.add(wall);
  const bottom = mesh(new THREE.CircleGeometry(0.5, 32), okeM); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; oke.add(bottom);
  const rim = mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 40), okeM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.5; oke.add(rim);
  oke.rotation.x = 0.25;
  // 胴に巻いたタオル（最後の場面）
  const towelM = M(0x8fd0e8, { roughness: 0.9 });
  const wrap = mesh(new THREE.CapsuleGeometry(0.56, 0.55, 8, 24), towelM); wrap.position.y = 1.5; f.inner.add(wrap);
  const stripe = mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 32), M(0xffffff)); stripe.rotation.x = Math.PI / 2; stripe.position.y = 1.85; f.inner.add(stripe);
  // 顔をふくタオル
  const faceTowel = mesh(new THREE.BoxGeometry(1.15, 0.75, 0.08), towelM); scene.add(faceTowel);
  // 音符
  const notes = ['#ffe033', '#ff8fb1', '#8fd3ff'].map(c => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex(c), transparent: true, depthWrite: false })); scene.add(s); return s; });
  f.g.position.set(HX, 0, HZ); scene.add(f.g);
  const hands = [f.armR, f.armL].map(a => a.children[1]);
  return { f, headFoam, bodyFoam, oke, wrap, stripe, faceTowel, notes, hands, hair, hairM };
}

// ============ 場面1: ふろ場（落ちの2場面もここ） ============
function buildBath(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a4358);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [4, 12, 9], range: 9, env: 0.35 });
  const X0 = -2.4, X1 = 2.1, Z0 = -1.6, Z1 = 2.6, RH = 4.2;
  const tileT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d4ebf3'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a9c9d6'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); } }, [3, 3]);
  const floorT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9c6cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8e9ca6'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * w / 8, 0); g.lineTo(i * w / 8, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 8); g.lineTo(w, i * h / 8); g.stroke(); } }, [2, 2]);
  const tileM = M(0xffffff, { map: tileT, roughness: 0.3 });
  const floor = mesh(new THREE.BoxGeometry(X1 - X0, 0.1, Z1 - Z0), M(0xffffff, { map: floorT, roughness: 0.4 }), false); floor.position.set((X0 + X1) / 2, -0.05, (Z0 + Z1) / 2); scene.add(floor);
  const back = mesh(new THREE.BoxGeometry(X1 - X0 + 0.3, RH, 0.15), tileM); back.position.set((X0 + X1) / 2, RH / 2, Z0 - 0.075); scene.add(back);
  const right = mesh(new THREE.BoxGeometry(0.15, RH, Z1 - Z0), tileM); right.position.set(X1 + 0.075, RH / 2, (Z0 + Z1) / 2); scene.add(right);
  // 左の壁（ドアの穴 z -0.2〜1.2、高さ 2.9）
  const DZ0 = -0.2, DZ1 = 1.2, DH = 2.9;
  const lw = (z0, z1, y0, y1) => { const m = mesh(new THREE.BoxGeometry(0.15, y1 - y0, z1 - z0), tileM); m.position.set(X0 - 0.075, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m); };
  lw(Z0, DZ0, 0, RH); lw(DZ1, Z1, 0, RH); lw(DZ0, DZ1, DH, RH);
  const door = mesh(new THREE.BoxGeometry(0.08, DH - 0.12, DZ1 - DZ0 - 0.12), M(0xf3f3ee, { roughness: 0.4 })); door.position.set(X0 - 0.075, DH / 2 + 0.02, (DZ0 + DZ1) / 2); scene.add(door);
  const knob = mesh(new THREE.SphereGeometry(0.08, 12, 10), M(0xc0c4cc, { metalness: 0.8, roughness: 0.2 })); knob.position.set(X0 - 0.16, 1.4, DZ1 - 0.25); scene.add(knob);
  // ドアのすき間から出る泡（ろうか側の白い線）
  const gapM = foamM();
  const gaps = [[0.06, DH, 0.12, DZ0 + 0.03], [0.06, DH, 0.12, DZ1 - 0.03]].map(([w, h, d, z]) => { const m = mesh(new THREE.BoxGeometry(w, h, d), gapM); m.position.set(X0 - 0.2, h / 2, z); scene.add(m); return m; });
  const gapTop = mesh(new THREE.BoxGeometry(0.06, 0.12, DZ1 - DZ0), gapM); gapTop.position.set(X0 - 0.2, DH, (DZ0 + DZ1) / 2); scene.add(gapTop); gaps.push(gapTop);
  // ろうか
  const woodT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b07a48'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8a5a30'; g.lineWidth = 3; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); g.stroke(); } }, [3, 6]);
  const hall = mesh(new THREE.PlaneGeometry(6, 9), M(0xffffff, { map: woodT, roughness: 0.6 }), false); hall.rotation.x = -Math.PI / 2; hall.position.set(X0 - 3, 0, 0.5); scene.add(hall);
  const hallWall = mesh(new THREE.BoxGeometry(6, 3.4, 0.15), M(0xefe6d2)); hallWall.position.set(X0 - 3, 1.7, Z0 - 1.5); scene.add(hallWall);
  // 湯船
  const tub = new THREE.Group(); tub.position.set(-1.35, 0, -1.05); scene.add(tub);
  const tubM = M(0xf8f8f8, { roughness: 0.25 });
  const tw1 = mesh(new THREE.BoxGeometry(2.0, 1.0, 0.12), tubM); tw1.position.set(0, 0.5, 0.5); tub.add(tw1);
  const tw2 = mesh(new THREE.BoxGeometry(0.12, 1.0, 1.1), tubM); tw2.position.set(0.94, 0.5, 0); tub.add(tw2);
  const water = mesh(new THREE.BoxGeometry(1.9, 0.8, 1.0), M(0x6fc3e8, { roughness: 0.1, transparent: true, opacity: 0.85 }), false); water.position.y = 0.4; tub.add(water);
  // じゃぐちとシャワー
  const metal = M(0xd0d4da, { metalness: 0.85, roughness: 0.18 });
  const tap = mesh(new THREE.BoxGeometry(0.2, 0.22, 0.5), metal); tap.position.set(X1 - 0.08, 2.35, 0.35); scene.add(tap);
  const spout = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 12), metal); spout.rotation.z = Math.PI / 2; spout.position.set(X1 - 0.3, 2.22, 0.35); scene.add(spout);
  const lever = new THREE.Group(); lever.position.set(X1 - 0.12, 2.45, 0.35); scene.add(lever);
  const lv = mesh(new THREE.BoxGeometry(0.08, 0.06, 0.32), M(0x3a8ee0, { roughness: 0.3 })); lv.position.z = 0.16; lever.add(lv);
  const showerHead = new THREE.Group(); showerHead.position.set(X1 - 0.25, 3.45, 0.05); showerHead.rotation.z = 0.6; scene.add(showerHead);
  showerHead.add(mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.12, 20), metal));
  const holder = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 8), metal); holder.rotation.z = Math.PI / 2; holder.position.set(X1 - 0.1, 3.4, 0.05); scene.add(holder);
  const hose = mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 24, Math.PI), M(0x9aa0a8, { roughness: 0.4 })); hose.position.set(X1 - 0.1, 2.85, 0.15); hose.rotation.set(0, Math.PI / 2, Math.PI / 2); scene.add(hose);
  // シャワーの水
  const NW = 40, wr = rng(77), drops = Array.from({ length: NW }, () => ({ a: wr() * TAU, s: wr() * 0.12, ph: wr() }));
  const waterM = glowM(0x9fdcff, 1.2, { transparent: true, opacity: 0.8 });
  const streaks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.015, 0.015, 0.35, 5), waterM, NW); streaks.frustumCulled = false; scene.add(streaks);
  // シャンプーのボトル
  [[0xff8fb1, 1.75], [0x8fd3ff, 1.45]].forEach(([c, z], i) => { const b = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 16), M(c, { roughness: 0.3 })); b.position.set(X1 - 0.3, 0.3, -1.0 - i * 0.36 + 0 * z); scene.add(b); const p = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), M(0xffffff)); p.position.set(X1 - 0.3, 0.7, -1.0 - i * 0.36); scene.add(p); });

  const hero = makeHero(scene);
  const f = hero.f;
  // 部屋の泡
  const xs = [], zs = []; for (let x = X0 + 0.2; x <= X1 - 0.1; x += 0.42) xs.push(x); for (let z = Z0 + 0.2; z <= Z1 - 0.15; z += 0.42) zs.push(z);
  const room = makeColumns(scene, xs, zs, 9, foamM(), 0.42, 31);
  const hxs = [], hzs = []; for (let x = X0 - 4.2; x <= X0 - 0.3; x += 0.42) hxs.push(x); for (let z = -1.6; z <= 3.0; z += 0.42) hzs.push(z);
  const hallFoam = makeColumns(scene, hxs, hzs, 5, foamM(), 0.42, 32);

  // 回数ごとの泡の値（0〜9回）
  const HEAD = [0.25, 0.32, 0.40, 0.50, 0.63, 0.80, 1.0, 1.05, 1.0, 1.0];
  const A = [0, 0, 0, 0, 0, 1.1, 2.15, 2.6, 3.0, 3.1], R = [0.6, 0.6, 0.6, 0.6, 0.6, 0.9, 1.3, 1.8, 2.5, 3.0], F = [0, 0, 0, 0, 0, 0.12, 0.45, 1.3, 2.3, 2.8];
  const LEAK = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1], HALL = [0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.9];
  const TMP = V3(), D = new THREE.Object3D(), UP = V3(0, 1, 0);

  function update(t) {
    const grope = t >= CUT.grope && t < CUT.towel, clean = t >= CUT.towel;
    const ph = TL.rubPhase(t), wig = Math.sin(TAU * ph);
    let hs = grow(t, HEAD), a = grow(t, A), rr = grow(t, R), fl = grow(t, F), leak = grow(t, LEAK), hallH = grow(t, HALL) + 0.3 * sstep(8.6, CUT.house, t);
    if (grope) { hs = 0.55; a = 2.05; rr = 1.4; fl = 1.5; leak = 0; hallH = 0; }
    if (clean) { hs = 0; a = 0; fl = 0; leak = 0; hallH = 0; }
    hero.headFoam.scale.setScalar(Math.max(1e-4, hs)); hero.headFoam.visible = hs > 0.01;
    hero.bodyFoam.visible = !clean; hero.wrap.visible = hero.stripe.visible = clean; f.body.visible = !clean;
    // 目はつぶったまま。最後に開ける
    const open = clean ? sstep(CUT.open, CUT.open + 0.15, t) : 0;
    f.eyes.forEach(e => e.scale.set(lerp(1.5, 1.1, open), lerp(0.2, 1.1, open), 1));
    f.mouth.scale.set(lerp(0.9, 1.5, open), lerp(0.9, 0.5, open) + (t < 4.6 ? 0.25 * Math.sin(t * 9) : 0), 0.4);
    // 腕
    const stretch = t >= RUB[8] - 0.1 && t < CUT.house ? lerp(1, 2.5, sstep(RUB[8] - 0.1, RUB[8] + 0.3, t)) : 1;
    let zR, zL, xR = 0, xL = 0;
    if (clean) {
      const wipe = 1 - sstep(25.0, 25.35, t);
      zR = lerp(-0.12, -0.5, wipe); zL = lerp(0.12, 0.5, wipe); xR = xL = lerp(-0.25, -2.55, wipe) + 0.15 * wipe * Math.sin(t * 14);
    } else if (grope) {
      const touch = sstep(CUT.touch - 0.15, CUT.touch, t);
      zR = lerp(1.75 + 0.25 * Math.sin(t * 5.5), 2.0, touch); xR = lerp(-0.35 + 0.3 * Math.sin(t * 3.7), -0.05, touch);
      zL = -2.9 + 0.1 * Math.sin(t * 8); xL = 0;
    } else {
      const spread = 0.35 * clamp((hs - 0.25) / 0.8);
      zR = -(2.8 - spread) + 0.14 * wig; zL = (2.8 - spread) + 0.14 * wig; xR = -0.05 - 0.2 * Math.cos(TAU * ph); xL = -0.05 + 0.2 * Math.cos(TAU * ph);
      if (stretch > 1) { zR = 2.72 + 0.18 * wig; zL = -2.72 + 0.18 * wig; xR = xL = 0; }
    }
    f.armR.rotation.set(xR, 0, zR); f.armL.rotation.set(xL, 0, zL);
    for (const a2 of [f.armR, f.armL]) { a2.scale.set(1, stretch, 1); a2.children[1].scale.set(1, 1 / stretch, 1); }
    f.head.rotation.set(grope ? 0.05 : -0.05, 0, (t < 4.6 ? 0.08 * Math.sin(t * 3) : 0));
    // 音符
    hero.notes.forEach((s, i) => {
      const tau = (t * 0.55 + i / 3) % 1, on = t < 4.9 ? 1 : 0;
      s.position.set(HX + 0.8 + 0.5 * tau + 0.15 * Math.sin(t * 4 + i), 2.9 + 1.0 * tau, HZ + 0.3);
      s.scale.setScalar(Math.max(1e-4, on * 0.42 * Math.sin(Math.PI * tau)));
    });
    // 部屋の泡
    room((x, z) => { const d2 = (x - HX) ** 2 + (z - HZ) ** 2; return Math.max(fl, a * Math.exp(-d2 / (rr * rr))); });
    hallFoam((x, z) => { const d2 = (x - X0) ** 2 + (z - 0.5) ** 2; return hallH * Math.exp(-d2 / (1.6 + 2 * hallH) ** 2) * (x < X0 - 0.15 ? 1 : 0); });
    gaps.forEach((g, i) => { g.scale.set(1 + 2.5 * leak * (0.6 + 0.4 * Math.sin(t * 7 + i)), Math.max(1e-3, leak), 1); g.position.y = i < 2 ? DH / 2 * leak : DH; });
    // じゃぐちのレバー
    const tw = grope || clean ? sstep(CUT.twist, CUT.twist + 0.2, t) : 0;
    lever.rotation.y = -1.2 * tw;
    // シャワーの水
    const flow = grope ? sstep(CUT.twist + 0.1, CUT.twist + 0.3, t) : 0;
    const sp = showerHead.position;
    for (let i = 0; i < NW; i++) {
      const d = drops[i], u = (t * 2.2 + d.ph) % 1;
      D.position.set(sp.x - 0.3 - 1.0 * u - d.s * Math.cos(d.a), sp.y - 0.15 - 2.6 * u * u - 0.6 * u, sp.z + d.s * 3 * Math.sin(d.a));
      TMP.set(-1.0, -0.6 - 5.2 * u, 0).normalize(); D.quaternion.setFromUnitVectors(UP, TMP); D.scale.setScalar(flow > 0 ? flow : 1e-4); D.updateMatrix(); streaks.setMatrixAt(i, D.matrix);
    }
    streaks.instanceMatrix.needsUpdate = true;
    // 顔をふくタオル
    if (clean && t < 25.35) {
      const hp = f.head.getWorldPosition(TMP); const k = sstep(25.0, 25.35, t);
      hero.faceTowel.position.set(hp.x + 0.12 * Math.sin(t * 14) * (1 - k), hp.y - 0.05 - 1.2 * k, hp.z + 0.65 + 0.2 * k); hero.faceTowel.rotation.set(-0.1, 0, 0.1 * Math.sin(t * 14)); hero.faceTowel.scale.setScalar(1);
    } else hero.faceTowel.scale.setScalar(1e-4);
    // ぴかぴか
    tileM.roughness = clean ? 0.08 : 0.3;
    // カメラ
    if (grope) camPath(cam, [[CUT.grope, [1.2, 3.1, 6.6], [1.25, 2.75, 0.3]], [CUT.rain, [1.2, 3.05, 6.1], [1.25, 2.75, 0.3]]], t);
    else if (clean) camPath(cam, [[CUT.towel, [HX, 3.0, 7.4], [HX, 2.55, HZ]], [CUT.end, [HX, 2.95, 6.6], [HX, 2.55, HZ]]], t);
    else camPath(cam, [
      [0, [HX, 2.7, 7.0], [HX, 2.0, HZ]], [RUB[2] + 0.3, [HX, 2.7, 6.6], [HX, 2.05, HZ]],
      [RUB[5] + 0.3, [0.4, 3.4, 8.8], [0.4, 1.8, HZ]], [RUB[7] + 0.3, [-0.6, 4.4, 10.4], [-0.3, 1.8, 0]],
      [RUB[8] + 0.35, [-6.2, 6.4, 11.5], [-0.9, 1.7, 0.3]], [CUT.house, [-6.5, 6.6, 12.0], [-0.9, 1.7, 0.3]]], t);
  }
  const anchors = { hero: () => f.head.getWorldPosition(V3()).add(V3(0.35, 1.05, 0)) };
  return { scene, cam, update, samples: t => (t >= CUT.grope ? 4 : 8), bloom: t => (t >= CUT.towel ? 0.35 : 0.15), anchors };
}

// ============ 猫 ============
function makeCat() {
  const g = new THREE.Group(), fur = M(0xe09a4a, { roughness: 0.8 }), white = M(0xfff4e6), black = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const body = mesh(new THREE.CapsuleGeometry(0.28, 0.6, 8, 16), fur); body.rotation.x = Math.PI / 2; body.position.y = 0.55; g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.85, 0.5); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.3, 20, 16), fur));
  for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.11, 0.22, 4), fur); e.position.set(s * 0.17, 0.27, 0); e.rotation.z = -s * 0.3; head.add(e); const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), black); eye.position.set(s * 0.11, 0.05, 0.27); head.add(eye); }
  const muzzle = mesh(new THREE.SphereGeometry(0.13, 14, 10), white); muzzle.position.set(0, -0.08, 0.22); muzzle.scale.set(1.2, 0.8, 0.8); head.add(muzzle);
  const legs = [[-0.15, 0.35], [0.15, 0.35], [-0.15, -0.3], [0.15, -0.3]].map(([x, z]) => { const l = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 8), fur); l.position.set(x, 0.22, z); g.add(l); return l; });
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.5); g.add(tail);
  const tl = mesh(new THREE.CapsuleGeometry(0.06, 0.6, 6, 8), fur); tl.position.y = 0.35; tail.add(tl);
  return { g, legs, tail, head };
}

// ============ 場面2: 家 ============
function buildHouse(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [8, 18, 12], range: 16, env: 0.3 });
  const grassT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7dbb58'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 400; i++) { g.fillStyle = r() < 0.5 ? '#6aa84a' : '#8fcb68'; g.fillRect(r() * w, r() * h, 3, 9); } }, [40, 40]);
  const ground = mesh(new THREE.PlaneGeometry(300, 300), M(0xffffff, { map: grassT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(300, 5), M(0x5a5f68), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 10); scene.add(road);
  const house = new THREE.Group(); scene.add(house);
  const wallM = M(0xefe6d2), roofM = M(0xb5443a, { roughness: 0.5 });
  const body = mesh(new THREE.BoxGeometry(7, 5.4, 6.4), wallM); body.position.y = 2.7; house.add(body);
  for (const s of [1, -1]) { const p = mesh(new THREE.BoxGeometry(7.8, 0.25, 4.4), roofM); p.position.set(0, 5.4 + 1.17, s * 1.72); p.rotation.x = s * 0.6; house.add(p); }
  const gableShape = new THREE.Shape([new THREE.Vector2(-3.2, 0), new THREE.Vector2(3.2, 0), new THREE.Vector2(0, 2.2)]);
  for (const x of [-3.5, 3.5]) { const gm = mesh(new THREE.ShapeGeometry(gableShape), M(0xefe6d2, { side: THREE.DoubleSide })); gm.rotation.y = Math.PI / 2; gm.position.set(x, 5.4, 0); house.add(gm); }
  const chim = mesh(new THREE.BoxGeometry(0.9, 2.4, 0.9), M(0x8a5040)); chim.position.set(2.0, 7.2, -1.0); house.add(chim);
  const WINS = [[-2.0, 1.7], [2.0, 1.7], [-2.0, 4.1], [2.0, 4.1]];
  const winM = M(0x4f78a8, { roughness: 0.15, metalness: 0.3 }), frameM = M(0xffffff);
  for (const [x, y] of WINS) { const fr = mesh(new THREE.BoxGeometry(1.5, 1.3, 0.1), frameM); fr.position.set(x, y, 3.22); house.add(fr); const w = mesh(new THREE.BoxGeometry(1.3, 1.1, 0.1), winM); w.position.set(x, y, 3.26); house.add(w); }
  const door = mesh(new THREE.BoxGeometry(1.1, 2.1, 0.1), M(0x7a4b2a)); door.position.set(0, 1.05, 3.24); house.add(door);
  // 生け垣と木、となりの家
  for (let x = -9; x <= 9; x += 0.9) { if (Math.abs(x) < 1.2) continue; const b = mesh(new THREE.SphereGeometry(0.6, 12, 10), M(0x3f8a3a)); b.position.set(x, 0.5, 7.3); b.scale.y = 0.9; scene.add(b); }
  const trunk = mesh(new THREE.CylinderGeometry(0.3, 0.4, 3.5, 10), M(0x7a5232)); trunk.position.set(-6.5, 1.75, -2); scene.add(trunk);
  for (const [x, y, z, r] of [[-6.5, 4.6, -2, 2.1], [-7.4, 4.0, -1.4, 1.5], [-5.6, 4.1, -1.6, 1.5]]) { const s = mesh(new THREE.SphereGeometry(r, 20, 14), M(0x4f9a3c)); s.position.set(x, y, z); scene.add(s); }
  for (const [x, z, c] of [[-14, -6, 0xd9e4ef], [14, -5, 0xf2d9c4], [-4, -20, 0xe8e0c8], [9, -22, 0xd4e8d0]]) { const b = mesh(new THREE.BoxGeometry(6.5, 5, 6), M(c)); b.position.set(x, 2.5, z); scene.add(b); const r = mesh(new THREE.ConeGeometry(5.0, 2.2, 4), M(0x3d4a5c)); r.rotation.y = Math.PI / 4; r.position.set(x, 6.1, z); scene.add(r); }
  // 泡
  const spout = makeBlobs(4 * 14, foamM()); scene.add(spout.m);
  const chimFoam = makeBlobs(40, foamM()); scene.add(chimFoam.m);
  const gxs = [], gzs = []; for (let x = -10; x <= 10; x += 0.85) gxs.push(x); for (let z = -4; z <= 9.5; z += 0.85) gzs.push(z);
  const groundFoam = makeColumns(scene, gxs, gzs, 3, foamM(), 0.7, 41);
  const cat = makeCat(); cat.g.scale.setScalar(1.6); scene.add(cat.g);
  const WIN = [0, 1, 1.0, 1.0], CH = [0, 0, 1, 1], GH = [0, 0.9, 1.8, 2.9], GW = [1, 2.5, 4, 7];
  const sr = rng(43), jit = Array.from({ length: 200 }, () => sr() * 2 - 1);
  function update(t) {
    const n = TL.rubCount(t) - 9, at = i => RUB[8 + i];
    const step = (tbl, i) => tbl[clamp(i, 0, tbl.length - 1)];
    const g3 = tbl => { if (n <= 0) return tbl[0]; return lerp(step(tbl, n - 1), step(tbl, n), sstep(at(n), at(n) + 0.45, t)); };
    // 窓から
    const wl = clamp((t - CUT.house) / 0.7) * 1.0 + (t > CUT.house ? 0 : 0), grown = 1 + 0.5 * sstep(RUB[10], RUB[11] + 0.5, t);
    spout.begin();
    WINS.forEach(([x, y], wi) => {
      for (let k = 0; k < 14; k++) {
        const u = k / 13; if (u > wl) continue;
        const z = 3.35 + (0.3 + 2.4 * u) * grown, yy = Math.max(0.4, y - y * u * u * 0.95 + 0.3 * Math.sin(u * 3));
        spout.put(x + 0.25 * jit[wi * 14 + k] * u, yy, z, (0.45 + 0.35 * u) * grown * (0.9 + 0.1 * Math.sin(t * 6 + k)));
      }
    });
    spout.end();
    // えんとつから
    const ch = 7.5 * sstep(RUB[10], RUB[10] + 0.6, t) + 2.5 * sstep(RUB[11], CUT.town, t);
    chimFoam.begin();
    for (let k = 0; k < 28; k++) { const y = 8.4 + k * 0.42; if (y - 8.4 > ch) break; chimFoam.put(2.0 + 0.35 * Math.sin(k * 1.3 + t * 3) * (k / 28), y, -1.0 + 0.3 * Math.cos(k * 0.9), 0.55 + 0.035 * k); }
    if (ch > 1) for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; chimFoam.put(2.0 + Math.cos(a) * 0.9 * (ch / 10), 8.4 + ch + 0.3 * Math.sin(k), -1 + Math.sin(a) * 0.9 * (ch / 10), 0.8 + 0.5 * ch / 10); }
    chimFoam.end();
    const gh = g3(GH) + 0.6 * sstep(RUB[11], CUT.town, t), gw = g3(GW);
    groundFoam((x, z) => { const dx = Math.max(Math.abs(x) - 3.5, 0), dz = Math.max(Math.abs(z) - 3.2, 0); return gh * Math.exp(-(dx * dx + dz * dz) / (gw * gw)); });
    // 猫：12回目に屋根へにげる
    const c0 = RUB[11], j1 = sstep(c0, c0 + 0.4, t), j2 = sstep(c0 + 0.4, c0 + 0.75, t);
    const p0 = V3(4.4, 0, 4.4), p1 = V3(3.2, 5.45, 3.35), p2 = V3(2.9, 7.65, 0.1);
    const pos = t < c0 + 0.4 ? p0.clone().lerp(p1, j1).add(V3(0, 2.2 * Math.sin(Math.PI * j1), 0)) : p1.clone().lerp(p2, j2);
    cat.g.position.copy(pos);
    const yaw = t < c0 ? -2.4 : t < c0 + 0.4 ? -2.6 : Math.PI;
    cat.g.rotation.set(t >= c0 + 0.4 && t < c0 + 0.75 ? -0.55 : 0, yaw, 0);
    const run = t >= c0 && t < c0 + 0.8 ? Math.sin(t * 30) : 0;
    cat.legs.forEach((l, i) => { l.rotation.x = 0.7 * run * (i < 2 ? 1 : -1); });
    cat.tail.rotation.x = t >= c0 ? -1.2 : -0.5 + 0.2 * Math.sin(t * 3);
    cat.head.rotation.y = t < c0 ? 0.4 : 0;
    camPath(cam, [[CUT.house, [2.5, 5.2, 16.5], [0, 4.2, 0]], [RUB[10] + 0.4, [2.8, 7.0, 21], [0, 4.8, 0]], [RUB[11] + 0.5, [3.0, 9.0, 27], [0, 5.4, 0]], [CUT.town, [3.0, 9.5, 28.5], [0, 5.6, 0]]], t);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15, anchors: {} };
}

// ============ 町の人（長い髪） ============
function makePerson(shirt, hairCol) {
  const f = makeFigure({ shirt, standing: true });
  const hm = M(hairCol, { roughness: 0.2, metalness: 0.25 });
  const dome = mesh(new THREE.SphereGeometry(0.58, 24, 12, 0, TAU, 0, 1.4), hm); dome.rotation.x = -0.45; f.head.add(dome);
  const strands = Array.from({ length: 9 }, (_, i) => {
    const p = new THREE.Group(); const a = (i / 8 - 0.5) * 2.4; p.position.set(Math.sin(a) * 0.5, 0.15, -Math.cos(a) * 0.45 - 0.05); f.head.add(p);
    const m = mesh(new THREE.CapsuleGeometry(0.12, 1.3, 6, 10), hm); m.position.y = -0.7; p.add(m); return p;
  });
  return { f, strands };
}

// ============ 場面3: 町（落ちの町の寄りもここ） ============
function buildTown(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0xb8def8, 90, 220);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 600);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [20, 40, 25], range: 40, env: 0.3 });
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x5d6370, { roughness: 0.8 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const grass = mesh(new THREE.PlaneGeometry(400, 400), M(0x7dbb58, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, 0); scene.add(grass);
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(16 + i * 64, 16 + j * 64, 34, 34); });
  const houseM = M(0xffffff, { map: winT, roughness: 0.7 }), roofM = M(0xffffff, { roughness: 0.6 }), walkM = M(0xc9ccd2, { roughness: 0.7 });
  const N = 11, cnt = N * N, r = rng(61);
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), houseM, cnt), roofs = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 1, 4), roofM, cnt), walks = new THREE.InstancedMesh(new THREE.BoxGeometry(5, 0.12, 5), walkM, cnt);
  for (const m of [houses, roofs, walks]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
  const D = new THREE.Object3D(), C = new THREE.Color(), WALLS = [0xefe6d2, 0xd9e4ef, 0xf2d9c4, 0xe8e0c8, 0xd4e8d0, 0xf5f0e6], ROOFS = [0xb5443a, 0x3d4a5c, 0x6b4a3a, 0x2f6f8f];
  let k = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i - 5) * 6, z = (j - 5) * 6, w = 2.8 + r() * 0.9, d = 2.8 + r() * 0.9, h = 2.0 + r() * 2.2;
    D.position.set(x, h / 2, z); D.scale.set(w, h, d); D.rotation.set(0, 0, 0); D.updateMatrix(); houses.setMatrixAt(k, D.matrix); houses.setColorAt(k, C.setHex(WALLS[k % WALLS.length]));
    D.position.set(x, h + 0.55, z); D.scale.set(w * 1.0, 1.1, d * 1.0); D.rotation.set(0, Math.PI / 4, 0); D.updateMatrix(); roofs.setMatrixAt(k, D.matrix); roofs.setColorAt(k, C.setHex(ROOFS[Math.floor(r() * 4)]));
    D.position.set(x, 0.06, z); D.scale.set(1, 1, 1); D.rotation.set(0, 0, 0); D.updateMatrix(); walks.setMatrixAt(k, D.matrix);
    k++;
  }
  // 信号
  const sigs = [];
  const poleM = M(0x8a9099, { metalness: 0.5, roughness: 0.4 }), boxM = M(0x2b2f36);
  const lampOn = [glowM(0xff3030, 2.2), glowM(0xffc020, 2.0), glowM(0x30ff80, 2.0)], lampOff = M(0x444a52);
  for (const sx of [-15, -9, -3, 9, 15]) for (const sz of [-9, -3, 3, 9, 15, 21]) {
    const g = new THREE.Group(); g.position.set(sx + 1.3, 0, sz + 1.3); scene.add(g);
    const pole = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 8), poleM); g.add(pole);
    const head = new THREE.Group(); g.add(head);
    head.add(mesh(new THREE.BoxGeometry(0.62, 1.6, 0.45), boxM));
    const lit = (Math.abs(sx * 7 + sz * 3)) % 3;
    [0.5, 0, -0.5].forEach((y, i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), i === lit ? lampOn[i] : lampOff); l.position.set(0, y, 0.24); head.add(l); });
    sigs.push({ pole, head });
  }
  // 泡（町をおおう箱、上の玉、手前のふち）
  const FX0 = -33, FX1 = 33, FZ0 = -33, FZ1 = 27.5;
  const slab = mesh(new THREE.BoxGeometry(FX1 - FX0, 1, FZ1 - FZ0), foamFlatM(8)); slab.position.set(0, 0, (FZ0 + FZ1) / 2); scene.add(slab);
  const topB = makeBlobs(800, foamM(), [10, 8]); scene.add(topB.m);
  const tr = rng(63), tops = [];
  for (let x = FX0 + 1; x <= FX1 - 1; x += 2.3) for (let z = FZ0 + 1; z <= FZ1 - 0.5; z += 2.3) tops.push([x + (tr() - 0.5), z + (tr() - 0.5), tr() * 2 - 1, 1.3 + tr() * 0.6]);
  const edgeB = makeBlobs(140, foamM(), [10, 8]); scene.add(edgeB.m);
  // 泡のトンネル
  const tunnel = new THREE.Group(); tunnel.position.set(3, 0, 31.5); scene.add(tunnel);
  const tubeG = new THREE.CylinderGeometry(1.8, 1.8, 8, 28, 1, true, Math.PI / 2, Math.PI);
  const tOut = mesh(tubeG, foamFlatM(2)); tOut.rotation.x = Math.PI / 2; tunnel.add(tOut);
  const tIn = mesh(tubeG, new THREE.MeshStandardMaterial({ color: 0x3a3f4a, side: THREE.BackSide, roughness: 1 })); tIn.rotation.x = Math.PI / 2; tunnel.add(tIn);
  for (let i = 0; i < 9; i++) { const s = mesh(new THREE.SphereGeometry(0.8, 12, 10), foamM()); s.position.set(Math.sin(i * 1.7) * 1.0, 1.6, -3.6 + i * 0.9); tunnel.add(s); }
  // 車
  const mkCar = col => {
    const g = new THREE.Group(), bm = M(col, { roughness: 0.25, metalness: 0.4 });
    const b = mesh(new THREE.BoxGeometry(1.5, 0.6, 2.7), bm); b.position.y = 0.55; g.add(b);
    const c = mesh(new THREE.BoxGeometry(1.3, 0.5, 1.4), bm); c.position.set(0, 1.08, -0.15); g.add(c);
    const gl = mesh(new THREE.BoxGeometry(1.32, 0.36, 1.2), M(0x223344, { roughness: 0.1 })); gl.position.set(0, 1.1, -0.15); g.add(gl);
    for (const [x, z] of [[-0.72, 0.85], [0.72, 0.85], [-0.72, -0.85], [0.72, -0.85]]) { const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14), M(0x222222)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.28, z); g.add(w); }
    for (const x of [-0.5, 0.5]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), glowM(0xfff2b0, 3)); h.position.set(x, 0.6, 1.36); g.add(h); }
    scene.add(g); return { g, bm };
  };
  const car = mkCar(0xe5484d), car2 = mkCar(0x2f7df6), car3 = mkCar(0xf5b301);
  // 町の人（落ち）
  const people = [[0x22b573, 0x1a1a1a, 1.7, 26.6, 0.25], [0xe5484d, 0x7a4a22, 3.1, 27.6, 0], [0x9b59b6, 0xe8c34a, 4.5, 26.4, -0.25]].map(([s, h, x, z, ry]) => { const p = makePerson(s, h); p.f.g.position.set(x, 0, z); p.f.g.rotation.y = ry; scene.add(p.f.g); return p; });
  const spark = makeSparkles(scene, 70, 71, r2 => V3(-5 + r2() * 16, 0.3 + r2() * 6, 8 + r2() * 24));
  const LEVEL = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1.2, 2.6, 4.0, 5.2, 5.8, 6.2];
  function update(t) {
    const shine = t >= CUT.shine;
    const lv = shine ? 0 : grow(t, LEVEL, 0.45);
    slab.scale.y = Math.max(1e-3, lv - 0.5); slab.position.y = Math.max(1e-3, lv - 0.5) / 2; slab.visible = lv > 0.05;
    topB.begin(); if (lv > 0.05) for (const [x, z, j, s] of tops) topB.put(x, lv - 0.6 + 0.25 * j + 0.08 * Math.sin(t * 2 + x), z, s * Math.min(1, lv));
    topB.end();
    edgeB.begin(); if (lv > 0.05) for (let i = 0; i < 34; i++) for (let l = 0; l < 4; l++) { const x = FX0 + 1 + i * 1.95, y = lv * (l + 0.5) / 4; if (Math.abs(x - 3) < 2.2 && y < 3.2) continue; edgeB.put(x, y, FZ1 + 0.1, Math.min(1.3, lv * 0.35 + 0.3)); }
    edgeB.end();
    const tk = shine ? 0 : sstep(1.6, 2.6, lv); tunnel.scale.set(Math.max(1e-3, tk), Math.max(1e-3, tk), 1);
    // 信号：泡の時は高い柱、落ちでは低い柱
    const ph = shine ? 3.4 : 6.7;
    for (const s of sigs) { s.pole.scale.y = ph; s.pole.position.y = ph / 2; s.head.position.y = ph + 0.6; }
    // 車
    if (shine) { car.g.position.set(1.4, 0, 18); car.g.rotation.y = 0; car2.g.position.set(5.2, 0, 12); car2.g.rotation.y = Math.PI; car3.g.position.set(-200, 0, 0); }
    else {
      car.g.position.set(3, 0, t < 12.4 ? -200 : 28 + 8.5 * (t - 12.4)); car.g.rotation.y = 0;
      car2.g.position.set(-14 + 9 * (t - CUT.town), 0, 3.6); car2.g.rotation.y = Math.PI / 2;
      car3.g.position.set(9.6, 0, 20 - 9 * (t - CUT.town)); car3.g.rotation.y = Math.PI;
    }
    houseM.roughness = roofM.roughness = shine ? 0.12 : 0.7; houseM.metalness = roofM.metalness = shine ? 0.2 : 0; walkM.roughness = shine ? 0.1 : 0.7; ground.material.roughness = shine ? 0.08 : 0.8; ground.material.metalness = shine ? 0.3 : 0;
    for (const c of [car, car2, car3]) { c.bm.roughness = shine ? 0.05 : 0.25; c.bm.metalness = shine ? 0.7 : 0.4; }
    people.forEach((p, pi) => {
      p.f.g.visible = shine;
      p.strands.forEach((s, i) => { s.rotation.set(-0.35 - 0.3 * Math.sin(t * 7 + i * 0.8 + pi), 0, 1.0 + 0.45 * Math.sin(t * 6 + i * 0.6 + pi * 2)); });
      p.f.eyes.forEach(e => e.scale.set(1.2, 0.35, 1)); p.f.mouth.scale.set(1.6, 0.6, 0.4);
      p.f.head.rotation.z = -0.1;
    });
    spark(t, shine ? 1 : 0, 1.8);
    if (shine) camPath(cam, [[CUT.shine, [3.1, 2.4, 40], [3.1, 2.6, 18]], [CUT.towel, [3.1, 2.5, 38], [3.1, 2.7, 18]]], t);
    else camPath(cam, [[CUT.town, [3, 16, 52], [2, 2, 14]], [RUB[15] + 0.4, [3, 22, 60], [2, 4, 12]], [CUT.sky, [3, 36, 66], [2, 12, 8]]], t);
  }
  return { scene, cam, update, samples: () => 8, bloom: t => (t >= CUT.shine ? 0.45 : 0.2), anchors: {} };
}

// ============ 飛行機 ============
function makePlane() {
  const plane = new THREE.Group();
  const white = M(0xf4f6fa, { roughness: 0.12, metalness: 0.6 }), blue = M(0x2a5bd7, { roughness: 0.2, metalness: 0.4 });
  const body = mesh(new THREE.CylinderGeometry(1.7, 1.7, 34, 40), white); body.rotation.z = Math.PI / 2; plane.add(body);
  const nose = mesh(new THREE.SphereGeometry(1.7, 32, 20), white); nose.scale.set(1.8, 1, 1); nose.position.x = -17; plane.add(nose);
  const tailCone = mesh(new THREE.ConeGeometry(1.7, 5, 32), white); tailCone.rotation.z = -Math.PI / 2; tailCone.position.x = 19.5; plane.add(tailCone);
  const fin = mesh(new THREE.BoxGeometry(3.5, 5, 0.3), blue); fin.position.set(19, 3.5, 0); fin.rotation.z = -0.4; plane.add(fin);
  for (const s of [-1, 1]) { const wing = mesh(new THREE.BoxGeometry(5, 0.3, 16), white); wing.position.set(2, -0.9, s * 8.5); wing.rotation.y = -s * 0.35; plane.add(wing); }
  const stripe = mesh(new THREE.BoxGeometry(34, 0.32, 3.45), blue); stripe.position.set(0, -0.25, 0); plane.add(stripe);
  plane.scale.setScalar(0.5);
  return plane;
}

// ============ 場面4: 空 ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7fbef0);
  scene.fog = new THREE.Fog(0xa8d4f5, 80, 260);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 800);
  lights(scene, stage, { amb: 0.65, sun: 1.4, pos: [30, 60, 40], range: 60, env: 0.3 });
  const sea = mesh(new THREE.PlaneGeometry(800, 800), foamFlatM(60), false); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  const r = rng(81), bumps = makeBlobs(700, foamM(), [10, 8]); scene.add(bumps.m);
  bumps.begin(); for (let x = -70; x <= 70; x += 5) for (let z = -130; z <= 40; z += 6) bumps.put(x + r() * 3, 0.3, z + r() * 3, 2.4 + r() * 1.5, 0.8); bumps.end();
  const clouds = makeBlobs(300, M(0xffffff, { roughness: 1 }), [12, 8]); scene.add(clouds.m);
  clouds.begin(); for (let c = 0; c < 26; c++) { const cx = -90 + r() * 180, cz = -140 + r() * 120, cy = 36 + r() * 4; for (let i = 0; i < 11; i++) clouds.put(cx + (r() - 0.5) * 16, cy + (r() - 0.5) * 3, cz + (r() - 0.5) * 8, 3 + r() * 4, 0.7); } clouds.end();
  const TOW = [[-16, -25], [13, -38], [-36, -60], [30, -18], [2, -80], [44, -66]];
  const towers = makeBlobs(TOW.length * 22, foamM(), [12, 9]); scene.add(towers.m);
  const plane = makePlane(); scene.add(plane);
  const spark = makeSparkles(scene, 16, 83, r2 => V3((r2() - 0.5) * 12, (r2() - 0.5) * 4, (r2() - 0.5) * 8));
  const TH = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 12, 24, 38];
  const P0 = V3(-16, 24, -25), P1 = V3(8, 24, 22);
  function update(t) {
    const h = grow(t, TH, 0.4) + 3 * sstep(RUB[19], CUT.space, t);
    towers.begin();
    TOW.forEach(([x, z], ti) => { for (let k = 0; k < 22; k++) { const y = k * 1.8; if (y > h) break; const w = 1 + 0.15 * Math.sin(k * 1.9 + ti); towers.put(x + 0.8 * Math.sin(k * 0.7 + ti + t), y, z + 0.6 * Math.cos(k * 0.9 + ti), 4.2 * w + (y > 30 ? 2 : 0)); } });
    towers.end();
    const pk = clamp((t - RUB[19]) / (CUT.space - RUB[19]));
    if (t < RUB[19]) plane.position.set(0, -500, 0);
    else { plane.position.copy(P0).lerp(P1, pk); const d = P1.clone().sub(P0); plane.rotation.set(0, Math.atan2(d.z, -d.x), -0.15); }
    spark(t, t >= RUB[19] ? 1 : 0, 2.2, plane.position);
    camPath(cam, [[CUT.sky, [0, 18, 56], [0, 18, -10]], [CUT.space, [0, 24, 68], [0, 22, -20]]], t);
  }
  return { scene, cam, update, samples: () => 8, bloom: t => (t >= RUB[19] ? 0.5 : 0.2), anchors: {} };
}

// ============ 場面5: 宇宙（雨の場面もここ） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 4000);
  scene.add(makeStars(2200, 6, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x9aa8ff, 0.35)); const sun = new THREE.DirectionalLight(0xfff4e0, 2.0); sun.position.set(10, 8, 14); scene.add(sun);
  const sunDir = V3(0.5, 0.4, 0.75).normalize();
  const spin = new THREE.Group(); scene.add(spin);
  const earth = makeEarth(sunDir); spin.add(earth.g);
  const NF = 1500, r = rng(91), foam = makeBlobs(NF, foamM(), [10, 8]); spin.add(foam.m);
  const P0 = V3(0.85, 0.45, 0.25).normalize();
  const pts = Array.from({ length: NF }, (_, i) => {
    const y = 1 - 2 * (i + 0.5) / NF, rad = Math.sqrt(1 - y * y), a = i * 2.39996; const v = V3(Math.cos(a) * rad, y, Math.sin(a) * rad);
    const th = Math.acos(clamp(v.dot(P0), -1, 1)) / Math.PI * 0.92 + r() * 0.08;
    return { v, th, s: 0.95 + r() * 0.6, wash: CUT.rain + 0.15 + (1 - (y + 1) / 2) * 1.2 + r() * 0.15 };
  });
  // 雨
  const NR = 420, rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 5), glowM(0x9fdcff, 1.6, { transparent: true, opacity: 0.85 }), NR); rain.frustumCulled = false; scene.add(rain);
  const drops = Array.from({ length: NR }, () => { const u = r() * 1.3 - 0.3, a = r() * TAU, rad = Math.sqrt(Math.max(0, 1 - u * u)); return { d: V3(Math.cos(a) * rad, u, Math.sin(a) * rad), ph: r() }; });
  const spark = makeSparkles(scene, 18, 93, r2 => { const v = V3(r2() - 0.5, r2() - 0.5, r2() + 0.3).normalize().multiplyScalar(10.6); return v; });
  const COVER = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.12, 0.28, 0.45, 0.62, 0.8, 1.06];
  const D = new THREE.Object3D(), UP = V3(0, 1, 0);
  function update(t) {
    const rainOn = t >= CUT.grope;
    spin.rotation.set(0.2, -0.4 + 0.02 * (t - CUT.space), 0); earth.u.ct.value = t * 0.02;
    const cov = rainOn ? 1.06 : grow(t, COVER, 0.35);
    foam.begin();
    for (const p of pts) {
      let k = sstep(p.th - 0.05, p.th, cov); if (rainOn) k *= 1 - sstep(p.wash, p.wash + 0.3, t);
      if (k <= 0) continue; const R = 10.25 + 0.4 * k - (rainOn ? 0.5 * sstep(p.wash - 0.2, p.wash + 0.3, t) : 0);
      foam.put(p.v.x * R, p.v.y * R - (rainOn ? 1.5 * sstep(p.wash, p.wash + 0.3, t) : 0), p.v.z * R, 1.25 * p.s * k);
    }
    foam.end();
    const rk = rainOn ? sstep(CUT.rain, CUT.rain + 0.15, t) * (1 - sstep(CUT.shine - 0.5, CUT.shine, t)) : 0;
    for (let i = 0; i < NR; i++) {
      const d = drops[i], u = (t * 1.6 + d.ph) % 1, R = 24 - 13.5 * u;
      D.position.copy(d.d).multiplyScalar(R); D.quaternion.setFromUnitVectors(UP, d.d); D.scale.setScalar(rk > 0 ? rk : 1e-4); D.updateMatrix(); rain.setMatrixAt(i, D.matrix);
    }
    rain.instanceMatrix.needsUpdate = true;
    spark(t, rainOn ? sstep(CUT.rain + 1.0, CUT.rain + 1.3, t) : 0, 2.6);
    if (rainOn) camPath(cam, [[CUT.rain, [0, 4, 48], [0, 2.0, 0]], [CUT.shine, [0, 4, 44], [0, 2.0, 0]]], t);
    else camPath(cam, [[CUT.space, [0, 3, 40], [0, 2.0, 0]], [RUB[25] + 0.4, [0, 5, 50], [0, 2.0, 0]], [CUT.grope, [0, 6, 55], [0, 2.0, 0]]], t);
  }
  return { scene, cam, update, samples: t => (t >= CUT.rain ? 8 : 4), bloom: t => (t >= RUB[25] && t < CUT.grope ? 0.45 : t >= CUT.rain + 1.0 ? 0.5 : 0.25), anchors: {} };
}

const HEADER = 'もしもシャンプーの泡がこするたび2倍';
export default function ({ ui }) {
  const stage = createStage();
  const bath = buildBath(stage), house = buildHouse(stage), town = buildTown(stage), sky = buildSky(stage), space = buildSpace(stage);
  const pick = t => (t < CUT.house ? bath : t < CUT.town ? house : t < CUT.sky ? town : t < CUT.space ? sky : t < CUT.grope ? space
    : t < CUT.rain ? bath : t < CUT.shine ? space : t < CUT.towel ? town : bath);
  ui.el.title.style.top = '1290px';
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもシャンプーの泡が<br><b>こするたびに2倍</b><br>になったら');
    ui.header(t, HEADER);
    const n = TL.rubCount(t);
    ui.counter(t, { pill: n ? `こすった${n}回` : 'こする前', label: '泡', num: TL.foamText(n), unit: '倍', color: n >= 21 ? '#ffffff' : n >= 10 ? '#ff5a3c' : '#ffe033', popAt: n ? RUB[n - 1] : -9 });
    if (sc === bath) ui.bubble(t, [[18.85, 20.3, 'シャワーどこ…'], [25.2, CUT.end, '…さっぱりした']], bath.anchors.hero(), bath.cam, 0);
    for (const c of [CUT.house, CUT.town, CUT.sky, CUT.space, CUT.rain, CUT.shine]) ui.flash(t, c, { pre: 0.06, post: 0.3 });
    ui.fade(t, CUT.grope, 0.2); ui.fade(t, CUT.towel, 0.15);
    ui.fade(t, CUT.end, 0.3);
  }
  return { frame };
}
