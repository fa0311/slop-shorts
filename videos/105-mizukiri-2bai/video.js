// 105 もしも水切りの石が、はねるたびに2倍遠くへ飛んだら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも水切りの石が、はねるたびに2倍遠くへ飛んだら', duration: TL.DUR, fps: TL.FPS };
const { FPS, B, CUT, E, HOP, SUM } = TL;
const ARC = 0.2; // はねの山の高さ ＝ 飛ぶ距離 × ARC
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), fog: false, ...o });
const A = V3(), Bv = V3(), P = V3(), Q = V3();

// ============ 石の通り道（どの場面も同じ式） ============
// def = { O: 基準のはねの位置, e: 基準のはねの番号, D: 進む向き, U: 1m の長さ, yOf(n): はねる面の高さ }
function bouncePos(def, n, out) {
  out.copy(def.O).addScaledVector(def.D, def.U * (SUM(n) - SUM(def.e)));
  out.y = def.yOf ? def.yOf(n) : def.O.y; return out;
}
function stoneAt(def, t, out) {
  let n = 1; while (n < 26 && t >= B[n + 1]) n++;
  const u = clamp((t - B[n]) / (B[n + 1] - B[n]));
  bouncePos(def, n, A); bouncePos(def, n + 1, Bv);
  out.lerpVectors(A, Bv, u); out.y += 4 * ARC * def.U * HOP(n) * u * (1 - u); return out;
}
// 画面上で最低 px ピクセルの大きさに見える寸法
const pxSize = (cam, d, px) => d * 2 * Math.tan(cam.fov * Math.PI / 360) * px / H;
// 遠すぎる物は、同じ視線の上で LIM の距離に置き直す（見え方は同じ）
function placeOnRay(cam, world, LIM, out) {
  const d = world.distanceTo(cam.position);
  if (d <= LIM) { out.copy(world); return d; }
  out.copy(world).sub(cam.position).multiplyScalar(LIM / d).add(cam.position); return LIM;
}

// 石と、うしろに残る光の粒
function makeStone(scene, LIM = 4000) {
  const stone = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.4, emissive: 0x333333, fog: false }));
  stone.scale.set(1, 0.4, 1); scene.add(stone);
  const NT = 22, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glowM(0xfff2c0, 1.6, { transparent: true, opacity: 0.8, depthWrite: false }), NT);
  trail.frustumCulled = false; scene.add(trail);
  const D = new THREE.Object3D();
  // posFn(t, out) が石の位置を返す。null を返したら見えない
  function update(t, cam, posFn, px = 40) {
    const ok = posFn(t, P);
    if (!ok) { stone.visible = false; } else {
      stone.visible = true; const d = placeOnRay(cam, P, LIM, stone.position);
      const s = pxSize(cam, d, px) / 2; stone.scale.set(s, s * 0.4, s); stone.rotation.set(0.3, t * 20, 0.15);
    }
    for (let k = 0; k < NT; k++) {
      const tk = t - (k + 1) * 0.014, ok2 = ok && posFn(tk, Q);
      if (!ok2) { D.scale.setScalar(0); } else { const d = placeOnRay(cam, Q, LIM, D.position); D.scale.setScalar(pxSize(cam, d, px * 0.34 * (1 - k / NT))); }
      D.updateMatrix(); trail.setMatrixAt(k, D.matrix);
    }
    trail.instanceMatrix.needsUpdate = true;
  }
  return { stone, update };
}

// しぶき。items = [{ t, p: V3, base: 寸法 }]。輪・水柱・粒
function makeSplashes(scene, items, LIM = 4000) {
  const K = 14, r = rng(5);
  const ringM = items.map(() => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const rings = items.map((_, i) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 48), ringM[i]); m.rotation.x = -Math.PI / 2; scene.add(m); return m; });
  const colM = items.map(() => new THREE.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  const cols = items.map((_, i) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1, 16, 1, true), colM[i]); scene.add(m); return m; });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glowM(0xffffff, 1.1), items.length * K); drops.frustumCulled = false; scene.add(drops);
  const dv = Array.from({ length: items.length * K }, () => [r() * TAU, 0.6 + r() * 0.9, 2.2 + r() * 2.2]);
  const D = new THREE.Object3D(), C = V3();
  function update(t, cam) {
    items.forEach((it, i) => {
      const tau = t - it.t, live = tau >= 0 && tau < 1.1;
      const d = placeOnRay(cam, it.p, LIM, C), s = live ? Math.max(it.base * (d / it.p.distanceTo(cam.position)), pxSize(cam, d, 70)) : 0;
      rings[i].position.copy(C); rings[i].position.y += 0.02 * s; rings[i].scale.setScalar(live ? s * (0.5 + 1.8 * Math.sqrt(tau)) : 0);
      ringM[i].opacity = live ? 0.9 * (1 - tau / 1.1) : 0;
      const ch = live ? s * 1.6 * Math.max(0, 3.2 * tau - 6 * tau * tau) / 0.43 : 0;
      cols[i].position.copy(C); cols[i].position.y += ch / 2; cols[i].scale.set(s * (0.6 + tau), Math.max(ch, 1e-3), s * (0.6 + tau)); colM[i].opacity = live && ch > 0 ? 0.85 : 0;
      for (let k = 0; k < K; k++) {
        const [a, sp, up] = dv[i * K + k], y = s * (up * tau - 5 * tau * tau);
        if (!live || y < 0) D.scale.setScalar(0);
        else { D.position.set(C.x + Math.cos(a) * s * sp * tau * 2, C.y + y, C.z + Math.sin(a) * s * sp * tau * 2); D.scale.setScalar(s * 0.09); }
        D.updateMatrix(); drops.setMatrixAt(i * K + k, D.matrix);
      }
    });
    drops.instanceMatrix.needsUpdate = true;
  }
  return { update };
}

// ============ 背景の小物 ============
function skyTex(top, mid, bottom) {
  return canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.22, mid); gr.addColorStop(0.42, bottom); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
function makeWater(scene, color, size = 40000, rep = 400) {
  const tex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.fillRect(r() * w, r() * h, 10 + r() * 30, 2); g.fillStyle = `rgba(0,0,40,${0.08 + r() * 0.1})`; g.fillRect(r() * w, r() * h, 8 + r() * 26, 2); } }, [rep, rep]);
  const m = mesh(new THREE.PlaneGeometry(size, size), M(color, { map: tex, roughness: 0.3, metalness: 0.05 }), false);
  m.rotation.x = -Math.PI / 2; scene.add(m); return m;
}
function makeTrees(scene, list, seed) { // list = [[x, z, 大きさ]]
  const n = list.length, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.16, 1, 8), M(0x6b4423), n);
  const leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.75, 2.2, 10), M(0xffffff, { roughness: 0.8 }), n);
  const D = new THREE.Object3D(), c = new THREE.Color(), r = rng(seed), pal = [0x2f7d3a, 0x3c8f45, 0x24693a, 0x4a9a4c];
  list.forEach(([x, y, z, s], i) => {
    D.position.set(x, y + 0.5 * s, z); D.scale.setScalar(s); D.updateMatrix(); trunk.setMatrixAt(i, D.matrix);
    D.position.set(x, y + 1.9 * s, z); D.updateMatrix(); leaf.setMatrixAt(i, D.matrix); leaf.setColorAt(i, c.setHex(pal[Math.floor(r() * pal.length)]));
  });
  for (const m of [trunk, leaf]) { m.castShadow = true; scene.add(m); }
}
function makeClouds(scene, seed) {
  const r = rng(seed | 0), m = new THREE.MeshBasicMaterial({ color: 0xf7faff });
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), a = -Math.PI / 2 + (r() - 0.5) * 2.6, d = 900 + r() * 2200;
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m); b.scale.set(1.3 + r(), 0.7 + r() * 0.5, 1 + r()); b.position.set((k - 2.5) * 1.1, r() * 0.6, r()); g.add(b); }
    g.scale.setScalar(40 + r() * 70); g.position.set(Math.cos(a) * d, 180 + r() * 420, Math.sin(a) * d); scene.add(g);
  }
}
function makeMountains(scene, list, color) { for (const [x, z, r, h] of list) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), M(color, { roughness: 1, flatShading: true })); m.position.set(x, h / 2 - 2, z); scene.add(m); } }
// 手の位置（石を持たせる）
function addHand(f) { const o = new THREE.Object3D(); o.position.set(0, -0.9, 0); f.armR.add(o); return o; }
const headTop = (f, up = 0.9) => () => f.head.getWorldPosition(V3()).add(V3(0, up * f.g.scale.y, 0));

// ============ 場面1と落ち: 川 ============
const RIVER = { O: V3(0.1, 0, -3.3), e: 1, D: V3(0, 0, -1), U: 2.2 };
function buildRiver(stage) {
  const scene = new THREE.Scene(); scene.background = skyTex('#5fa8e8', '#a9d6f5', '#e6f3fb');
  scene.fog = new THREE.Fog(0xcfe6f5, 250, 2600);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 6000);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [8, 16, 10], range: 14, env: 0.35 });
  makeWater(scene, 0x3f86b8);
  // 手前の河原
  const shoreT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c4b59b'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 260; i++) { const v = 150 + r() * 80; g.fillStyle = `rgb(${v},${v - 8},${v - 22})`; g.beginPath(); g.ellipse(r() * w, r() * h, 3 + r() * 6, 2 + r() * 4, r() * 3, 0, TAU); g.fill(); } }, [30, 10]);
  const shore = mesh(new THREE.BoxGeometry(400, 0.4, 60), M(0xffffff, { map: shoreT, roughness: 0.95 })); shore.position.set(0, -0.05, 29.2); scene.add(shore);
  // 両岸
  const bankM = M(0x5f9a48, { roughness: 1 });
  for (const s of [-1, 1]) { const b = mesh(new THREE.BoxGeometry(600, 1.2, 4000), bankM); b.position.set(s * (16 + 300), 0.4, -2000); scene.add(b); }
  const tr = rng(17), trees = [];
  for (let z = -4; z > -900; z -= 5 + tr() * 6) for (const s of [-1, 1]) trees.push([s * (18 + tr() * 30), 1.0, z, 2.4 + tr() * 2.2]);
  makeTrees(scene, trees, 4);
  makeMountains(scene, [[-700, -2300, 500, 700], [-150, -2600, 600, 900], [500, -2400, 550, 650], [1100, -2700, 650, 800], [-1300, -2600, 600, 600]], 0x6f8fa6);

  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xffcf33, standing: true }); hero.g.position.set(-0.9, 0.15, 0); hero.g.rotation.y = Math.PI; scene.add(hero.g);
  const friend = makeFigure({ shirt: 0xe5484d, standing: true }); friend.g.position.set(1.1, 0.15, 0.2); friend.g.rotation.y = Math.PI; scene.add(friend.g);
  const hHand = addHand(hero), fHand = addHand(friend);

  const st = makeStone(scene);
  const splItems = [];
  for (let n = 1; n <= 7; n++) splItems.push({ t: B[n], p: bouncePos(RIVER, n, V3()), base: 0.9 });
  const sink = V3(-0.45, 0, -1.4), toss = [V3(-0.3, 0, -9), V3(0.2, 0, -16)];
  splItems.push({ t: E.sink, p: sink, base: 1.2 }, { t: E.throwT + 0.35, p: toss[0], base: 0.9 }, { t: E.throwT + 0.75, p: toss[1], base: 0.8 });
  const spl = makeSplashes(scene, splItems);

  const rel = V3(), hold = V3(), passP = V3(0.1, 2.5, 0.1), fromP = V3(0.6, 9, 22);
  function stonePos(t, out) {
    if (t < CUT.end) {
      if (t < TL.THROW) { hHand.getWorldPosition(out); return true; }
      if (t < B[1]) { const u = (t - TL.THROW) / (B[1] - TL.THROW); bouncePos(RIVER, 1, A); out.lerpVectors(rel, A, u); out.y += 1.2 * u * (1 - u) * 4 * 0.3; return true; }
      stoneAt(RIVER, t, out); return true;
    }
    if (t < E.come) return false;
    if (t < E.pass) { const u = (t - E.come) / (E.pass - E.come); out.lerpVectors(fromP, passP, u); return true; }
    if (t < E.sink) { const u = (t - E.pass) / (E.sink - E.pass); out.lerpVectors(passP, sink, u); out.y += 0.5 * u * (1 - u); return true; }
    if (t < E.hold) return false;
    if (t < E.throwT) { fHand.getWorldPosition(out); return true; }
    const tau = t - E.throwT;
    if (tau < 0.35) { const u = tau / 0.35; out.lerpVectors(hold, toss[0], u); out.y += 0.8 * u * (1 - u); return true; }
    if (tau < 0.75) { const u = (tau - 0.35) / 0.4; out.lerpVectors(toss[0], toss[1], u); out.y += 2.4 * u * (1 - u); return true; }
    const u = (tau - 0.75) / 0.5; out.lerpVectors(toss[1], V3(1, 0, -30), u); out.y += 5 * u * (1 - u); return true;
  }
  // 放す位置と、友だちが投げる位置（ポーズが決まった時刻で一度だけ計算）
  function pose(t) {
    const end = t >= CUT.end;
    // 主人公
    for (const f of [hero, friend]) { f.inner.rotation.set(0, 0, 0); f.armR.rotation.set(0, 0, 0.12); f.armL.rotation.set(0, 0, -0.12); f.head.rotation.set(0, 0, 0); f.g.position.y = 0.15; f.eyes.forEach(e => e.scale.setScalar(1)); f.mouth.scale.set(1, 0.5, 0.4); }
    friend.g.position.x = 1.1; friend.g.position.z = 0.2;
    if (!end) {
      const k1 = sstep(0.3, 0.95, t), k2 = sstep(0.95, TL.THROW, t), back = 1 - sstep(1.4, 2.2, t);
      hero.armR.rotation.x = 1.0 * k1 * (1 - k2) - 1.3 * k2 * back; hero.armR.rotation.z = 0.12 + 1.0 * Math.max(k1 * (1 - k2), k2 * back);
      hero.inner.rotation.y = 0.55 * k1 * (1 - k2) - 0.45 * k2 * back; hero.inner.rotation.x = 0.15 * k1 * back;
      // 5回目：こぶしをにぎる
      const fist = sstep(B[5] + 0.05, B[5] + 0.25, t) * (1 - sstep(B[6] - 0.1, B[6], t));
      if (fist > 0) { hero.armR.rotation.x = -1.7 * fist + 0.25 * fist * Math.sin((t - B[5]) * 18); hero.armR.rotation.z = 0.12 + 0.35 * fist; hero.inner.rotation.x = 0.12 * fist; }
      // 6回目：とびはねる
      const jt = t - B[6] - 0.05;
      if (jt > 0) {
        const ph = jt % 0.45, y = Math.max(0, 8 * ph - 17.8 * ph * ph);
        hero.g.position.y = 0.15 + y; const up = sstep(0, 0.12, jt);
        hero.armR.rotation.set(-2.9 * up, 0, 0.3 * up); hero.armL.rotation.set(-2.9 * up, 0, -0.3 * up);
        friend.head.rotation.y = -0.6 * sstep(0.1, 0.4, jt); friend.armL.rotation.x = -0.4 * up;
      }
      friend.head.rotation.y = Math.min(friend.head.rotation.y, -0.5 * bump(t, B[5] + 0.3, 0.3));
    } else {
      // 落ち：2人とも石の飛んだ方を見ている
      const startle = bump(t, E.sink + 0.1, 0.1);
      for (const f of [hero, friend]) { f.inner.rotation.x = -0.12 * startle; }
      const look = sstep(E.sink, E.sink + 0.3, t);
      hero.head.rotation.x = 0.45 * look; hero.head.rotation.y = -0.15 * look; friend.head.rotation.x = 0.3 * look; friend.head.rotation.y = 0.35 * look;
      hero.eyes.forEach(e => e.scale.set(1, 1 - 0.25 * look, 1)); hero.mouth.scale.set(1.2, 0.22, 0.4);
      // 友だちが石をひろって投げる
      const walk = sstep(E.pick - 0.25, E.pick + 0.1, t), bend = sstep(E.pick, E.hold, t) * (1 - sstep(E.hold + 0.05, E.hold + 0.3, t));
      friend.g.position.x = lerp(1.1, 0.35, walk); friend.g.position.z = lerp(0.2, -0.25, walk);
      friend.inner.rotation.x = 0.85 * bend; friend.g.position.y = 0.15 - 0.35 * bend; friend.head.rotation.x = 0.3 * look * (1 - bend) + 0.2 * bend;
      friend.armR.rotation.x = -0.9 * bend;
      const w1 = sstep(E.hold + 0.2, E.throwT, t), w2 = sstep(E.throwT, E.throwT + 0.15, t);
      if (t > E.hold + 0.2) { friend.armR.rotation.x = 1.0 * w1 * (1 - w2) - 1.3 * w2; friend.armR.rotation.z = 0.12 + 1.0 * w1; friend.inner.rotation.y = 0.55 * w1 * (1 - w2) - 0.45 * w2; friend.head.rotation.y = 0; friend.head.rotation.x = 0; }
    }
  }
  pose(TL.THROW); scene.updateMatrixWorld(true); hHand.getWorldPosition(rel);
  pose(E.throwT); scene.updateMatrixWorld(true); fHand.getWorldPosition(hold);

  function update(t) {
    pose(t);
    // カメラ
    if (t < CUT.end) {
      const k = sstep(5.6, 7.4, t);
      cam.position.set(lerp(1.2, 1.5, k), lerp(5.6, 7.0, k), lerp(7.2, 9.6, k));
      cam.lookAt(lerp(-0.2, -0.2, k), lerp(-0.6, -1.2, k), lerp(-9, -18, k));
    } else if (t < E.front) {
      const k = sstep(CUT.end, E.front, t);
      cam.position.set(1.2, 5.6 - 0.2 * k, 7.2 - 0.5 * k); cam.lookAt(-0.2, -0.6, -9);
    } else {
      const k = sstep(E.front, TL.DUR, t);
      cam.position.set(lerp(-3.1, -2.9, k), 2.4, lerp(-6.2, -5.7, k)); cam.lookAt(0.1, 2.35, 0);
    }
    cam.updateMatrixWorld(); scene.updateMatrixWorld(true);
    st.update(t, cam, stonePos, t > CUT.end ? 30 : 40);
    spl.update(t, cam);
  }
  const anchors = { hero: headTop(hero), friend: headTop(friend) };
  const samples = t => (t > E.quiet - 0.2 && t < E.come ? 1 : 12);
  return { scene, cam, update, samples, bloom: () => 0.22, anchors };
}

// ============ 海の場面の共通部分 ============
function seaScene(stage, { sky, fog, water, def, from, to, camA, camB, lookA, lookB, fov = 55, sun = 1.6 }) {
  const scene = new THREE.Scene(); scene.background = skyTex(...sky);
  scene.fog = new THREE.Fog(fog[0], fog[1], fog[2]);
  const cam = new THREE.PerspectiveCamera(fov, W / H, 0.3, 60000);
  lights(scene, stage, { amb: 0.6, sun, pos: [30, 60, 40], range: 40, env: 0.35 });
  makeWater(scene, water, 120000, 3000);
  makeClouds(scene, from * 10);
  const st = makeStone(scene);
  const items = [];
  for (let n = 1; n <= 26; n++) if (B[n] > from - 0.6 && B[n] < to) items.push({ t: B[n], p: bouncePos(def, n, V3()), base: def.U * 1.1 });
  const spl = makeSplashes(scene, items);
  const stonePos = (t, out) => { if (t < B[1]) return false; stoneAt(def, t, out); return true; };
  function camUpdate(t) {
    const k = sstep(from, to, t);
    cam.position.lerpVectors(camA, camB, k); P.lerpVectors(lookA, lookB, k); cam.lookAt(P); cam.updateMatrixWorld();
  }
  return { scene, cam, fx: t => { st.update(t, cam, stonePos); spl.update(t, cam); }, camUpdate, stonePos };
}

// ============ 場面2: 河口（10回目） ============
const MOUTH = { O: V3(0, 0, 0), e: 10, D: V3(0, 0, 1), U: 1 };
function buildMouth(stage) {
  const s = seaScene(stage, { sky: ['#4f9de0', '#a6d3f3', '#e4f2fb'], fog: [0xe4f2fb, 300, 4000], water: 0x2f7fb3, def: MOUTH, from: CUT.mouth, to: CUT.boat,
    camA: V3(13, 6.5, 15), camB: V3(18, 10, 23), lookA: V3(1.2, 0.5, -6), lookB: V3(-2, 0, -14) });
  const { scene } = s;
  // 両岸の陸と、海に向かって開く河口
  const landM = M(0x5f9a48, { roughness: 1 }), sandM = M(0xd9c79f, { roughness: 1 });
  for (const sx of [-1, 1]) {
    const l = mesh(new THREE.BoxGeometry(1200, 3, 3000), landM); l.position.set(sx * (22 + 600), 0.5, -30 - 1500); scene.add(l);
    const b = mesh(new THREE.BoxGeometry(1200, 0.8, 14), sandM); b.position.set(sx * (22 + 600), 0.1, -24); scene.add(b);
  }
  const tr = rng(23), trees = [];
  for (let z = -40; z > -1200; z -= 6 + tr() * 8) for (const sx of [-1, 1]) trees.push([sx * (26 + tr() * 60), 2, z, 2 + tr() * 1.5]);
  makeTrees(scene, trees, 8);
  // 家
  const hr = rng(31);
  for (let i = 0; i < 14; i++) { const h = mesh(new THREE.BoxGeometry(5, 3.5, 5), M([0xf4efe4, 0xe8d6b8, 0xcfd8e3][i % 3])); const x = (i % 2 ? 1 : -1) * (34 + hr() * 50), z = -45 - hr() * 90; h.position.set(x, 3.75, z); scene.add(h); const rf = mesh(new THREE.ConeGeometry(4.2, 2, 4), M(0x8c3b2a)); rf.rotation.y = Math.PI / 4; rf.position.set(x, 6.5, z); scene.add(rf); }
  makeMountains(scene, [[-800, -2600, 600, 800], [0, -3000, 700, 1000], [800, -2500, 550, 700]], 0x6f8fa6);
  // 突堤とつり人
  const jetty = mesh(new THREE.BoxGeometry(4, 1.2, 34), M(0xb8b8b0, { roughness: 0.9 })); jetty.position.set(10, 0.4, -15); scene.add(jetty);
  const man = makeFigure({ shirt: 0x6b8e23, cap: 0xe8e1c8, standing: true }); man.g.scale.setScalar(0.9); man.g.position.set(10, 1.0, 0.8); man.g.rotation.y = -Math.PI / 2; scene.add(man.g);
  man.armR.rotation.set(-1.1, 0, 0); man.armL.rotation.set(-1.1, 0, 0);
  scene.updateMatrixWorld(true);
  const hand = addHand(man), hp = hand.getWorldPosition(V3()), tip = V3(4.5, 5.5, 1.6), floatP = V3(3.0, 0, 2.6);
  const rod = mesh(new THREE.CylinderGeometry(0.03, 0.06, 1, 6), M(0x222222)); rod.position.lerpVectors(hp, tip, 0.5); rod.scale.y = hp.distanceTo(tip); rod.lookAt(tip); rod.rotateX(Math.PI / 2); scene.add(rod);
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  scene.add(line);
  const fl = new THREE.Group(); const top = mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, TAU, 0, Math.PI / 2), M(0xe5332a)); const bot = mesh(new THREE.SphereGeometry(0.32, 16, 12, 0, TAU, Math.PI / 2, Math.PI / 2), M(0xffffff)); const stick = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), M(0xe5332a)); stick.position.y = 0.4; fl.add(top, bot, stick); scene.add(fl);
  function update(t) {
    s.camUpdate(t);
    const kick = bump(t, B[10] + 0.25, 0.25);
    fl.position.copy(floatP); fl.position.y = 0.05 + 0.06 * Math.sin(t * 5) + 0.35 * kick * Math.sin((t - B[10]) * 22); fl.rotation.z = 0.3 * kick * Math.sin((t - B[10]) * 17);
    const ft = fl.position.clone().add(V3(0, 0.6, 0)); line.position.lerpVectors(tip, ft, 0.5); line.scale.y = tip.distanceTo(ft); line.lookAt(ft); line.rotateX(Math.PI / 2);
    const look = sstep(B[10] - 0.3, B[10] + 0.4, t);
    man.head.rotation.set(-0.8 * look, 0.5 * sstep(B[10], B[10] + 0.5, t), 0); man.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * look)); man.mouth.scale.set(1, 0.5 + 1.4 * look, 0.4);
    s.fx(t);
  }
  return { scene, cam: s.cam, update, samples: () => 14, bloom: () => 0.22, anchors: {} };
}

// ============ 場面3: 漁船（14回目） ============
const BOAT = { O: V3(0, 0, -11), e: 14, D: V3(0, 0, 1), U: 1 };
function buildBoat(stage) {
  const s = seaScene(stage, { sky: ['#3f8fd8', '#9fd0f2', '#e2f1fa'], fog: [0xe2f1fa, 400, 9000], water: 0x22679b, def: BOAT, from: CUT.boat, to: CUT.whale,
    camA: V3(9, 5.5, 14), camB: V3(14, 9, 22), lookA: V3(0, 2.5, -2), lookB: V3(0, 3, -6) });
  const { scene } = s;
  const boat = new THREE.Group(); boat.rotation.y = 0.7; scene.add(boat);
  const hull = mesh(new THREE.BoxGeometry(12, 2.2, 4.2), M(0xf4f4f0)); hull.position.y = 0.6; boat.add(hull);
  const stripe = mesh(new THREE.BoxGeometry(12.05, 0.5, 4.25), M(0x1f5fa8)); stripe.position.y = -0.2; boat.add(stripe);
  const bow = mesh(new THREE.CylinderGeometry(0.01, 2.1, 4, 4, 1), M(0xf4f4f0)); bow.rotation.z = -Math.PI / 2; bow.rotation.x = Math.PI / 4; bow.scale.set(1, 1, 1); bow.position.set(8, 0.6, 0); boat.add(bow);
  const winT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#2c4d6e'; for (let i = 0; i < 3; i++) g.fillRect(16 + i * 80, 24, 60, 50); });
  const cabin = mesh(new THREE.BoxGeometry(4, 2.6, 3.4), M(0xffffff, { map: winT })); cabin.position.set(-3, 3.0, 0); boat.add(cabin);
  const roof = mesh(new THREE.BoxGeometry(4.6, 0.3, 3.9), M(0x1f5fa8)); roof.position.set(-3, 4.45, 0); boat.add(roof);
  const mast = mesh(new THREE.CylinderGeometry(0.1, 0.1, 6, 8), M(0xdddddd)); mast.position.set(-3, 7.3, 0); boat.add(mast);
  const flags = [0xe5484d, 0xffe033, 0x22b573].map((c, i) => { const f = mesh(new THREE.PlaneGeometry(1.3, 0.8), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide })); f.position.set(-2.3, 9.6 - i * 1.0, 0); boat.add(f); return f; });
  const crew = [[1.5, 0.9, 0x2f7df6], [4.4, -0.8, 0xff8a00]].map(([x, z, c]) => { const f = makeFigure({ shirt: c, cap: 0xffffff, standing: true }); f.g.scale.setScalar(0.62); f.g.position.set(x, 1.7, z); f.g.rotation.y = 0.5; boat.add(f.g); return f; });
  function update(t) {
    s.camUpdate(t);
    boat.position.y = 0.12 * Math.sin(t * 2.2); boat.rotation.set(0.02 * Math.sin(t * 2.1 + 1), 0.7, 0.025 * Math.sin(t * 1.7));
    flags.forEach((f, i) => { f.rotation.y = 0.3 * Math.sin(t * 6 + i); });
    const look = sstep(B[14] - 0.05, B[14] + 0.35, t);
    crew.forEach((f, i) => {
      f.head.rotation.set(-1.0 * look, -0.3 * look, 0); f.inner.rotation.x = -0.15 * look;
      f.armR.rotation.set(-2.6 * look * (i ? 1 : 0.4), 0, 0.2); f.armL.rotation.set(-0.6 * look, 0, -0.3);
      f.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * look)); f.mouth.scale.set(1, 0.5 + 1.6 * look, 0.4);
    });
    s.fx(t);
  }
  return { scene, cam: s.cam, update, samples: () => 14, bloom: () => 0.22, anchors: {} };
}

// ============ 場面4: くじら（18回目） ============
const WHALE_TOP = 2.9;
const WHALE = { O: V3(0.5, WHALE_TOP, 0), e: 18, D: V3(0, 0, 1), U: 1, yOf: n => (n === 18 ? WHALE_TOP : 0) };
function buildWhale(stage) {
  const s = seaScene(stage, { sky: ['#3a86cf', '#97c9ee', '#dcedf8'], fog: [0xdcedf8, 500, 12000], water: 0x2a7ab3, def: WHALE, from: CUT.whale, to: CUT.beach,
    camA: V3(-6, 6.5, 19), camB: V3(-10, 10.5, 29), lookA: V3(0, 1.5, -2), lookB: V3(0, 2, -6), fov: 52 });
  const { scene } = s;
  const whale = new THREE.Group(); whale.rotation.y = 0.4; scene.add(whale);
  const skin = M(0x3a4552, { roughness: 0.55 }), belly = M(0xc9d3de, { roughness: 0.6 });
  const body = mesh(new THREE.SphereGeometry(1, 48, 24), skin); body.scale.set(9, 2.6, 3.2); body.position.y = 0.3; whale.add(body);
  const bel = mesh(new THREE.SphereGeometry(1, 40, 20), belly); bel.scale.set(7.5, 1.6, 2.9); bel.position.set(1.5, -0.9, 0); whale.add(bel);
  const tail = new THREE.Group(); tail.position.set(-8.5, 0, 0); whale.add(tail);
  const stem = mesh(new THREE.CylinderGeometry(0.5, 1.4, 4, 16), skin); stem.rotation.z = Math.PI / 2 - 0.5; stem.position.set(-1.5, 1, 0); tail.add(stem);
  for (const sz of [-1, 1]) { const fin = mesh(new THREE.SphereGeometry(1, 24, 12), skin); fin.scale.set(1.4, 0.25, 2.4); fin.position.set(-3.2, 2.2, sz * 1.8); fin.rotation.y = sz * 0.4; tail.add(fin); }
  const dors = mesh(new THREE.ConeGeometry(0.7, 1.6, 12), skin); dors.scale.z = 0.35; dors.position.set(-4.5, 2.0, 0); dors.rotation.z = 0.5; whale.add(dors);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.position.set(6.3, 0.5, 2.25); whale.add(eye);
  const eye2 = eye.clone(); eye2.position.z = -2.25; whale.add(eye2);
  // 潮
  const NS = 70, spout = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, transparent: true, opacity: 0.9 }), NS); spout.frustumCulled = false; scene.add(spout);
  const sr = rng(61), sv = Array.from({ length: NS }, () => [sr() * 0.5, sr() * TAU, sr() * 0.9, 12 + sr() * 6]);
  const D = new THREE.Object3D(), hole = V3(3.5, 2.75, 0), holeW = V3(), SP = B[18] + 0.15;
  function update(t) {
    s.camUpdate(t);
    const hit = bump(t, B[18] + 0.08, 0.1);
    whale.position.set(0, 0.1 * Math.sin(t * 1.3) - 0.35 * hit, 0); whale.rotation.set(0, 0.4, 0.02 * Math.sin(t * 1.1));
    tail.rotation.z = 0.25 * Math.sin(t * 2.0);
    whale.updateMatrixWorld(true); whale.localToWorld(holeW.copy(hole));
    sv.forEach(([d0, a, sp, v], i) => {
      const tau = t - SP - d0;
      if (tau < 0 || tau > 1.4) D.scale.setScalar(0);
      else { const y = v * tau - 6 * tau * tau; D.position.set(holeW.x + Math.cos(a) * sp * tau * 2.2, holeW.y + Math.max(0, y), holeW.z + Math.sin(a) * sp * tau * 2.2); D.scale.setScalar((0.35 + 0.5 * tau) * (y < 0 ? 0 : 1)); }
      D.updateMatrix(); spout.setMatrixAt(i, D.matrix);
    });
    spout.instanceMatrix.needsUpdate = true;
    s.fx(t);
  }
  return { scene, cam: s.cam, update, samples: () => 14, bloom: () => 0.22, anchors: {} };
}

// ============ 場面5: よその国の浜（22回目） ============
const BEACH = { O: V3(0, 0, 0), e: 22, D: V3(0, 0, 1), U: 1 };
function buildBeach(stage) {
  const s = seaScene(stage, { sky: ['#2f8de0', '#8fd0f5', '#e8f7ff'], fog: [0xe8f7ff, 500, 12000], water: 0x22b2c2, def: BEACH, from: CUT.beach, to: CUT.ice,
    camA: V3(-2.5, 2.8, 7.5), camB: V3(-6, 5, 13), lookA: V3(3.4, 1.4, -2.2), lookB: V3(3.2, 1.4, -5), sun: 1.8 });
  const { scene } = s;
  const sand = mesh(new THREE.BoxGeometry(400, 1, 900), M(0xf0d9a3, { roughness: 1 })); sand.position.set(4 + 200, -0.35, -200); scene.add(sand);
  const pr = rng(71), palms = [];
  const leafM = M(0x2e9b4a, { roughness: 0.7, side: THREE.DoubleSide }), trunkM = M(0x9b6b3c);
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group(), x = 12 + pr() * 16, z = 6 - i * 9 - pr() * 4, h = 6 + pr() * 3;
    const tr = mesh(new THREE.CylinderGeometry(0.2, 0.32, h, 8), trunkM); tr.position.y = h / 2; tr.rotation.z = 0.12; g.add(tr);
    for (let k = 0; k < 7; k++) { const lf = mesh(new THREE.ConeGeometry(0.55, 4, 4), leafM); lf.scale.z = 0.25; lf.position.set(-h * 0.06, h, 0); lf.rotation.set(0, k / 7 * TAU, 0); lf.rotateZ(1.9); lf.translateY(-1.6); g.add(lf); }
    g.position.set(x, 0, z); scene.add(g);
  }
  // 水切りをしている子
  const kid = makeFigure({ shirt: 0x22b573, skin: 0xc68642, standing: true }); kid.g.scale.setScalar(0.8); kid.g.position.set(4.8, 0.15, -1.5); kid.g.rotation.y = -Math.PI / 2; scene.add(kid.g);
  const kStone = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), M(0x8d9299)); kStone.scale.y = 0.4; scene.add(kStone);
  const kHops = [[14.05, V3(4.3, 1.1, -1.2)], [14.3, V3(1.5, 0, -1.8)], [14.55, V3(-0.5, 0, -2.4)], [14.8, V3(-1.8, 0, -2.9)], [15.05, V3(-2.6, 0, -3.2)]];
  function update(t) {
    s.camUpdate(t);
    const k1 = sstep(13.75, 14.0, t), k2 = sstep(14.0, 14.1, t);
    kid.armR.rotation.set(1.0 * k1 * (1 - k2) - 1.2 * k2, 0, 0.12 + 1.0 * k1); kid.inner.rotation.y = 0.5 * k1 * (1 - k2) - 0.4 * k2;
    // 石が横を通りすぎるのを見る
    const look = sstep(B[22] - 0.15, B[22] + 0.35, t);
    kid.head.rotation.set(-0.45 * look, -1.1 * look, 0); kid.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * look)); kid.mouth.scale.set(1, 0.5 + 1.5 * look, 0.4);
    if (t < 14.05) { kStone.visible = false; }
    else {
      kStone.visible = true; let i = 0; while (i < kHops.length - 2 && t >= kHops[i + 1][0]) i++;
      const [ta, pa] = kHops[i], [tb, pb] = kHops[i + 1], u = clamp((t - ta) / (tb - ta)); kStone.position.lerpVectors(pa, pb, u); kStone.position.y += 0.5 * u * (1 - u) * (i ? 1 : 0); if (t > kHops[4][0]) kStone.visible = false;
    }
    s.fx(t);
  }
  return { scene, cam: s.cam, update, samples: () => 14, bloom: () => 0.22, anchors: {} };
}

// ============ 場面6: 氷の海（25回目） ============
const ICE = { O: V3(0, 0, 0), e: 25, D: V3(0, 0, 1), U: 1 };
function makePenguin() {
  const g = new THREE.Group(), black = M(0x1c1f26, { roughness: 0.5 }), white = M(0xf6f6f2, { roughness: 0.6 }), orange = M(0xf59e1b);
  const body = mesh(new THREE.SphereGeometry(0.45, 24, 16), black); body.scale.set(1, 1.45, 0.95); body.position.y = 0.7; g.add(body);
  const bel = mesh(new THREE.SphereGeometry(0.4, 24, 16), white); bel.scale.set(0.9, 1.3, 0.8); bel.position.set(0, 0.66, 0.16); g.add(bel);
  const head = new THREE.Group(); head.position.y = 1.38; g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.3, 24, 16), black));
  const face = mesh(new THREE.SphereGeometry(0.26, 20, 14), white); face.scale.set(1, 0.85, 0.7); face.position.set(0, -0.02, 0.1); head.add(face);
  const beak = mesh(new THREE.ConeGeometry(0.08, 0.28, 10), orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.04, 0.36); head.add(beak);
  for (const x of [-0.11, 0.11]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(x, 0.07, 0.27); head.add(e); }
  for (const sx of [-1, 1]) { const f = mesh(new THREE.SphereGeometry(0.3, 12, 8), black); f.scale.set(0.25, 1, 0.5); f.position.set(sx * 0.45, 0.72, 0); f.rotation.z = sx * 0.25; g.add(f); const ft = mesh(new THREE.SphereGeometry(0.12, 10, 8), orange); ft.scale.set(1, 0.4, 1.6); ft.position.set(sx * 0.16, 0.04, 0.12); g.add(ft); }
  return { g, head };
}
function buildIce(stage) {
  const s = seaScene(stage, { sky: ['#8fb7d8', '#d3e6f3', '#f3f8fc'], fog: [0xf3f8fc, 300, 9000], water: 0x1b4b6b, def: ICE, from: CUT.ice, to: CUT.space,
    camA: V3(-3.2, 2.5, 8.0), camB: V3(-6.5, 4.6, 13), lookA: V3(3.6, 1.3, -3.0), lookB: V3(3.4, 1.0, -5), sun: 1.3 });
  const { scene } = s;
  const iceM = M(0xf4f9fc, { roughness: 0.7 });
  const shelf = mesh(new THREE.BoxGeometry(80, 1.4, 120), iceM); shelf.position.set(3 + 40, 0.05, -20); scene.add(shelf);
  const fr = rng(81);
  for (let i = 0; i < 26; i++) { const f = mesh(new THREE.BoxGeometry(2 + fr() * 5, 0.5, 2 + fr() * 4), iceM); f.position.set(-4 - fr() * 60, 0.05, 10 - fr() * 140); f.rotation.y = fr() * 3; scene.add(f); }
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.ConeGeometry(30 + fr() * 40, 40 + fr() * 50, 6), M(0xe6f0f7, { flatShading: true })); b.position.set(-150 - fr() * 600, 10, -300 - fr() * 1200); scene.add(b); }
  const pens = [];
  for (let i = 0; i < 7; i++) { const p = makePenguin(); p.g.scale.setScalar(1.25); p.g.position.set(3.6 + (i % 2) * 0.25, 0.75, -6 + i * 1.25); p.g.rotation.y = -Math.PI / 2; scene.add(p.g); pens.push(p); }
  function update(t) {
    s.camUpdate(t);
    // 石の方向を全員そろって向く（真ん中のペンギンから見た向き）
    s.stonePos(t, P); const c = pens[3].g.position;
    const ang = Math.atan2(P.z - c.z, -(P.x - c.x)); // 正面（-x）から +z 側へ回る角
    const yaw = clamp(ang, -1.25, 1.25) * sstep(15.7, 15.9, t);
    pens.forEach((p, i) => { p.head.rotation.set(0, -yaw, 0); p.g.position.y = 0.75 + 0.04 * bump(t, B[25] + 0.05 + i * 0.03, 0.08); });
    s.fx(t);
  }
  return { scene, cam: s.cam, update, samples: () => 14, bloom: () => 0.22, anchors: {} };
}

// ============ 場面7: 宇宙（26回目・地球を1周） ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.3)); const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const tilt = new THREE.Group(); tilt.rotation.set(-0.75, 0, 0.25); scene.add(tilt);
  const earth = makeEarth(sunDir); tilt.add(earth.g);
  // 通り道：角度 θ = 2π × 進んだ距離 ÷ 全体（27回目の位置）
  const TOT = SUM(27), th = n => TAU * SUM(n) / TOT;
  const heightAt = a => { let n = 1; while (n < 26 && a >= th(n + 1)) n++; const a0 = th(n), a1 = th(n + 1), u = (a - a0) / (a1 - a0); return 4.5 * Math.sqrt((a1 - a0) / TAU) * 4 * u * (1 - u); };
  const NPT = 1400, pts = [];
  for (let i = 0; i <= NPT; i++) { const a = i / NPT * TAU, r = 10.08 + heightAt(a); pts.push(V3(Math.cos(a) * r, 0, -Math.sin(a) * r)); }
  const curve = new THREE.CatmullRomCurve3(pts), RS = 8;
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, NPT, 0.12, RS, false), glowM(0xffb347, 2.2)); tilt.add(tube);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), glowM(0xffffff, 3)); tilt.add(head);
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), ringM); tilt.add(ring);
  const sAt = t => { let n = 1; while (n < 26 && t >= B[n + 1]) n++; const u = clamp((t - B[n]) / (B[n + 1] - B[n])); return n === 26 ? SUM(26) + HOP(26) * sstep(0, 1, u) ** 0.85 : SUM(n) + HOP(n) * u; };
  function update(t) {
    const a = TAU * sAt(t) / TOT, k = clamp(a / TAU);
    tube.geometry.setDrawRange(0, Math.floor(k * NPT) * RS * 6);
    const r = 10.08 + heightAt(Math.min(a, TAU - 1e-6)); head.position.set(Math.cos(a) * r, 0, -Math.sin(a) * r);
    const rt = t - B[26]; ring.position.set(Math.cos(Math.PI) * 10.1, 0, 0); ring.rotation.set(0, Math.PI / 2, 0);
    ring.scale.setScalar(rt > 0 ? 0.5 + 4 * Math.sqrt(rt) : 0); ringM.opacity = rt > 0 ? 0.9 * (1 - clamp(rt / 0.8)) : 0;
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.05;
    const Dc = lerp(50, 62, sstep(CUT.space, CUT.end, t)), az = 0.9 + (t - CUT.space) * 0.08;
    cam.position.set(Math.sin(az) * Dc, Dc * 0.42, Math.cos(az) * Dc); cam.lookAt(0, -1.0, 0);
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.4, anchors: {} };
}

const HEADER = '水切りの石がはねるたび2倍飛んだら';
const STAMPS = [[B[6], '記録こえた'], [B[10], '向こう岸'], [B[25], '地球の反対側'], [TL.STAMP_LOOP, '地球を1周', 1.0]];

export default function ({ ui }) {
  const stage = createStage();
  const river = buildRiver(stage), mouth = buildMouth(stage), boat = buildBoat(stage), whale = buildWhale(stage), beach = buildBeach(stage), ice = buildIce(stage), space = buildSpace(stage);
  const pick = t => (t < CUT.mouth ? river : t < CUT.boat ? mouth : t < CUT.whale ? boat : t < CUT.beach ? whale : t < CUT.ice ? beach : t < CUT.space ? ice : t < CUT.end ? space : river);

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも水切りの石が<br><b>はねるたびに2倍</b><br>遠くへ飛んだら');
    ui.header(t, HEADER);
    if (t >= B[1]) {
      const n = TL.bounceAt(t), d = TL.distLabel(n);
      ui.counter(t, { pill: n + '回目', label: '1回で', num: d.num, unit: d.unit, color: n >= 26 ? '#ffffff' : n >= 6 ? '#ff5a3c' : '#ffe033', popAt: B[n] });
    }
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[0.15, 1.6, 'おれの記録5回']], river.anchors.friend(), river.cam, 1);
    if (sc === river) ui.bubble(t, [[E.say, E.sayEnd, '…26回']], river.anchors.hero(), river.cam, 0);
    for (const c of [CUT.mouth, CUT.boat, CUT.whale, CUT.beach, CUT.ice]) ui.flash(t, c, { pre: 0.06, post: 0.3 });
    ui.flash(t, CUT.space, { pre: 0.2, post: 0.45 });
    ui.fade(t, CUT.end, 0.35); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
