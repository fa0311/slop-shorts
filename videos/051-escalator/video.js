// 051 もしもエスカレーターが乗るたび長くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもエスカレーターが乗るたび長くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, RIDE } = TL;

// ============ エスカレーター ============
// 坂は 30度。水平の位置 h（-z 方向が上り）で、段の鼻先は y = tan30 × h にある
const TH = Math.PI / 6, TAN = Math.tan(TH), COS = Math.cos(TH);
const P = 0.72, RISE = P * TAN, SW = 3.4, LANE = 0.85, NS = 420;
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// 段の上面：灰色の溝と、ふちの黄色い線
const treadDraw = glow => (g, w, h) => {
  g.fillStyle = glow ? '#000' : '#7d838b'; g.fillRect(0, 0, w, h);
  if (!glow) { g.fillStyle = '#5b6068'; for (let x = 0; x < w; x += 6) g.fillRect(x, 0, 2, h); }
  g.fillStyle = '#ffd400';
  g.fillRect(0, 0, 12, h); g.fillRect(w - 12, 0, 12, h); g.fillRect(0, 0, w, 8); g.fillRect(0, h - 8, w, 8);
};
const metal = (c = 0xc9ced6) => M(c, { metalness: 0.75, roughness: 0.28 });

// 坂に沿う長い箱。長さは scale.z で決める（start は坂の下端、slope は坂に沿った長さ）
function slopeBox(parent, w, h, mat, x, yOff, sh = false) {
  const geo = new THREE.BoxGeometry(w, h, 1); geo.translate(0, yOff, -0.5);
  const m = mesh(geo, mat, sh); m.rotation.x = TH; m.position.x = x; parent.add(m);
  return (h0, len) => { m.position.y = TAN * h0; m.position.z = -h0; m.scale.z = Math.max(0.001, len); };
}

// flat: 下端（h<0）が平らな床になっている（地下の場面）
function makeEscalator(parent, { flat = false } = {}) {
  const top = M(0xffffff, { map: canvasTex(256, 64, treadDraw(false)), emissive: 0xffffff, emissiveMap: canvasTex(256, 64, treadDraw(true)), emissiveIntensity: 0, metalness: 0.4, roughness: 0.45 });
  const side = M(0x4a4f57, { metalness: 0.5, roughness: 0.4 });
  const riser = M(0x3a3e45, { metalness: 0.5, roughness: 0.5 });
  const stepH = RISE + 0.5;
  const steps = new THREE.InstancedMesh(new THREE.BoxGeometry(SW, stepH, P), [side, side, top, side, riser, side], NS);
  steps.castShadow = true; steps.receiveShadow = true; steps.frustumCulled = false; parent.add(steps);
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(slopeBox(parent, 0.14, 2.0, metal(), s * (SW / 2 + 0.07), 0.4, true));            // 銀の側板
    parts.push(slopeBox(parent, 0.34, 0.24, M(0x121212, { roughness: 0.35 }), s * (SW / 2 + 0.12), 1.47, true)); // 黒いベルト
    parts.push(slopeBox(parent, 0.7, 0.16, metal(0xaab0b8), s * (SW / 2 + 0.5), 0.95));          // 外側のふた
  }
  parts.push(slopeBox(parent, SW + 1.6, 2.0, metal(0xb7bdc5), 0, -1.45, true));                 // 骨組み
  const X = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  // noseAt: 段の鼻先の位置を1つ（どれでもよい）。lo..hi の範囲の段を出す。top は降り口
  function update({ noseAt, lo, hi, bottom = 0, topH = 1e9 }) {
    const base = Math.floor((lo - noseAt) / P);
    for (let i = 0; i < NS; i++) {
      const n = noseAt + (base + i) * P;
      if (n > hi || n + P > topH || (flat && n < -0.7)) { steps.setMatrixAt(i, Z); continue; }
      const y = TAN * (flat ? Math.max(0, n) : n);
      X.makeTranslation(0, y - stepH / 2, -(n + P / 2)); steps.setMatrixAt(i, X);
    }
    steps.instanceMatrix.needsUpdate = true;
    const len = (Math.min(topH, 1e6) - bottom) / COS;
    for (const f of parts) f(bottom, len);
  }
  return { update, top };
}

// 人物。立ち姿で、坂の上（-z）を向く。脚は腰を軸に振れるように付け替える
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
const SHIRTS = [0xe5484d, 0x22b573, 0x9b59b6, 0xff8a00, 0x3a3f47, 0xf2f2f2, 0x1aa3a3, 0xc0397a, 0x6b4f3a];
function person(parent, { shirt, cap = null, phone = false, bag = false }) {
  const f = makeFigure({ shirt, cap, standing: true }); parent.add(f.g);
  f.legs = legPivots(f); f.g.rotation.y = Math.PI;
  if (phone) {
    const ph = mesh(new THREE.BoxGeometry(0.2, 0.04, 0.34), M(0x111111, { roughness: 0.3 }), false); ph.position.set(0, -0.98, 0.1); f.armL.add(ph);
    const sc = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.042, 0.29), glowM(0xbfe3ff, 1.2)); ph.add(sc);
    f.armL.rotation.x = -1.25; f.head.rotation.x = 0.38;
  }
  if (bag) { const b = mesh(new RoundedBoxGeometry(0.7, 0.85, 0.35, 4, 0.1), M(0x23262d, { roughness: 0.8 })); b.position.set(0, 1.62, -0.6); f.inner.add(b); }
  return f;
}
// 鼻先 n の段の上に立たせる
const stand = (f, x, n, lift = 0) => f.g.position.set(x, TAN * Math.max(0, n) + lift, -(n + P / 2));
const walkLegs = (f, t, k = 1) => { const a = 0.45 * k * Math.sin(TAU * 1.6 * t); f.legs[0].rotation.x = a; f.legs[1].rotation.x = -a; };

// 乗っている人の列。左は立つ、右は歩く。k は主人公から何段離れているか
function makeRiders(parent, list, seed) {
  const r = rng(seed);
  return list.map((o, i) => ({ ...o, f: person(parent, { shirt: SHIRTS[(i + seed) % SHIRTS.length], phone: o.phone, bag: r() < 0.4 }) }));
}
function updRiders(riders, t, heroN, t0, lift = 0) {
  for (const o of riders) {
    const n = heroN + o.k * P + (o.walk || 0) * (t - t0);
    stand(o.f, o.lane * LANE, n, lift + (o.walk ? 0.06 * Math.abs(Math.sin(TAU * 1.6 * t)) : 0));
    if (o.walk) walkLegs(o.f, t + o.k);
    const a = o.appear ?? -9, s = t < a ? 0 : sstep(a, a + 0.18, t) * (1 + 0.25 * bump(t, a + 0.2, 0.08));
    o.f.g.scale.setScalar(s);
  }
}

function makeHero(parent) {
  const f = person(parent, { shirt: 0x2f7df6, cap: 0xffd23f });
  const skin = f.head.children[0].material;
  // 青ざめたときの縦線（おでこ）
  const lines = [-0.18, 0, 0.18].map(x => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.02), new THREE.MeshBasicMaterial({ color: 0x2a4bd7 })); l.position.set(x, 0.24, 0.5); f.head.add(l); l.scale.setScalar(0); return l; });
  const card = mesh(new THREE.BoxGeometry(0.34, 0.03, 0.5), M(0x22b573, { roughness: 0.4 }), false); card.position.set(0, -1.02, 0.12); f.armL.add(card); card.visible = false;
  return { ...f, skin, lines, card, pale(k) { skin.color.setHex(0xffd9b3).lerp(new THREE.Color(0x9fb8ff), k); lines.forEach(l => l.scale.setScalar(k > 0.5 ? 1 : 0)); } };
}
const headTop = f => () => f.head.getWorldPosition(V3()).add(V3(0, 0.9, 0));

// ============ 場面1: 地下 ============
const LA = n => 18 * 1.5 ** n;   // 坂に沿った長さ（1m = 1.8）
function buildUnder(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2620);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.75, sun: 1.2, pos: [5, 16, 10], range: 14 });
  const tile = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9bfa8'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); } }, [1, 1]);
  // ホームの床（灰色）と黄色い点字の線
  const floor = mesh(new THREE.PlaneGeometry(14, 24), M(0x8d8a84, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 12); scene.add(floor);
  const tact = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.5), M(0xffd400, { roughness: 0.7 })); tact.rotation.x = -Math.PI / 2; tact.position.set(0, 0.01, 4.2); scene.add(tact);
  const comb = mesh(new THREE.BoxGeometry(SW, 0.04, 2.6), metal(0xb0b6be), false); comb.position.set(0, 0.02, 1.0); scene.add(comb);
  // 広間の壁と天井
  const wallM = M(0xffffff, { map: tile, roughness: 0.8 });
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.3, 11, 24), wallM, false); w.position.set(s * 7, 5.5, 12); scene.add(w); }
  const ceil = mesh(new THREE.BoxGeometry(14, 0.3, 24), M(0xd9d4c8), false); ceil.position.set(0, 10.4, 12); scene.add(ceil);
  for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(3.2, 11, 0.3), wallM, false); w.position.set(s * 5.4, 5.5, 0); scene.add(w); }
  for (const z of [4, 10, 16]) { const l = new THREE.Mesh(new THREE.BoxGeometry(6, 0.1, 0.4), glowM(0xffffff, 1.5)); l.position.set(0, 10.2, z); scene.add(l); }
  // 柱と広告
  const adCols = ['#e5484d', '#2f7df6', '#22b573', '#ff8a00', '#9b59b6'];
  // 坂のトンネル（壁・天井・照明の帯）。広告は壁の絵に入れる
  const tunWall = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#ece6d8'; g.fillRect(0, 0, w, h);
    adCols.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 100 + 20, 30, 70, 60); g.fillStyle = '#fff'; g.fillRect(i * 100 + 30, 45, 50, 8); });
  });
  tunWall.wrapS = THREE.RepeatWrapping; tunWall.repeat.set(16, 1);
  const tw = [];
  for (const s of [-1, 1]) tw.push(slopeBox(scene, 0.3, 10, M(0xffffff, { map: tunWall, roughness: 0.8 }), s * 3.9, 4.0));
  tw.push(slopeBox(scene, 8.1, 0.3, M(0xd9d4c8), 0, 9.0));
  tw.push(slopeBox(scene, 0.5, 0.08, glowM(0xffffff, 1.6), -1.6, 8.8));
  tw.push(slopeBox(scene, 0.5, 0.08, glowM(0xffffff, 1.6), 1.6, 8.8));
  for (const f of tw) f(0, 400);
  // 出口：坂の先の明るい空と、降り口の床
  const exitG = new THREE.Group(); scene.add(exitG);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 16), glowM(0xcfe8ff, 1.25)); sky.position.y = 6; exitG.add(sky);
  const land = mesh(new THREE.BoxGeometry(7.6, 0.3, 4), M(0x8d8a84), false); land.position.set(0, -0.15, -2); exitG.add(land);
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.9), new THREE.MeshBasicMaterial({ map: canvasTex(320, 90, (g, w, h) => { g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 60px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('出口', w / 2, h / 2 + 3); }) }));
  exitSign.position.set(0, 7.2, 0.3); exitG.add(exitSign);

  const esc = makeEscalator(scene, { flat: true });
  const hero = makeHero(scene);
  const V = 0.9, ride = t => -0.5 + V * (t - T.boardEnd);
  // 乗る人：右は歩いて追い抜く、左は立つ
  const riders = makeRiders(scene, [
    { lane: 1, walk: 1.4 }, { lane: -1 }, { lane: 1, walk: 1.4 }, { lane: -1 },
  ], 3).map((o, i) => ({ ...o, appear: RIDE[i] }));
  function update(t) {
    const n = TL.ridersAt(t);
    // 人が乗るたび、0.35秒で先がにゅっと伸びる
    const grow = n === 0 ? 0 : n - 1 + sstep(RIDE[n - 1], RIDE[n - 1] + 0.35, t);
    const topH = LA(grow) * COS;
    esc.update({ noseAt: ride(t), lo: -3, hi: 400, bottom: 0, topH });
    exitG.position.set(0, TAN * topH, -topH);
    // 主人公：床を歩いて乗る
    let hn;
    if (t < T.boardEnd) { hn = lerp(-3.4, -0.5, sstep(T.board, T.boardEnd, t)); walkLegs(hero, t, t > T.board ? 1 : 0); stand(hero, -LANE, hn, 0.05 * Math.abs(Math.sin(TAU * 1.6 * t)) * (t > T.board ? 1 : 0)); }
    else { hn = ride(t); walkLegs(hero, t, 0); stand(hero, -LANE, hn); }
    hero.armR.rotation.z = 0.25;
    for (const o of riders) {
      const k = Math.round((ride(o.appear) + 0.6) / P);
      const n0 = ride(t) - k * P + (o.walk || 0) * Math.max(0, t - o.appear);
      stand(o.f, o.lane * LANE, n0, o.walk ? 0.06 * Math.abs(Math.sin(TAU * 1.6 * t)) : 0);
      walkLegs(o.f, t, o.walk ? 1 : 0);
      const s = t < o.appear ? 0 : sstep(o.appear, o.appear + 0.18, t) * (1 + 0.25 * bump(t, o.appear + 0.2, 0.08));
      o.f.g.scale.setScalar(s);
    }
    const cn = (t < T.boardEnd ? -0.5 : ride(t)) - 9.5;
    cam.position.set(1.5, Math.max(2.2, TAN * cn + 6.4), -cn); cam.lookAt(-0.3, TAN * (cn + 20) + 1.0, -(cn + 20));
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.35, anchors: { hero: headTop(hero) } };
}

// ============ 場面2: ビル街 ============
function windowTex(seed) {
  const r = rng(seed), lit = []; for (let i = 0; i < 64; i++) lit.push(r() < 0.35);
  const draw = glow => (g, w, h) => {
    g.fillStyle = glow ? '#000' : '#9aa6b5'; g.fillRect(0, 0, w, h);
    const c = w / 8;
    for (let i = 0; i < 64; i++) { if (glow && !lit[i]) continue; const x = (i % 8) * c, y = Math.floor(i / 8) * c; g.fillStyle = lit[i] ? '#ffefc0' : '#3e5a78'; g.fillRect(x + c * 0.15, y + c * 0.18, c * 0.7, c * 0.62); }
  };
  const map = canvasTex(256, 256, draw(false)), em = canvasTex(256, 256, draw(true));
  for (const tx of [map, em]) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return { map, em };
}
function boxUV(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d); geo.translate(0, h / 2, 0);
  const uv = geo.attributes.uv, sz = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const [a, b] = sz[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * a / 6, uv.getY(i) * b / 6); }
  return geo;
}
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fcaf5);
  scene.fog = new THREE.Fog(0x8fcaf5, 120, 420);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.5, 1500);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [40, 90, 30], range: 60, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(2000, 2000), M(0x6f7a68, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(14, 900), M(0x3a3f47, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, -300); scene.add(road);
  // 坂の位置は地下から：鼻先の線は y = tan30 × h − 6
  const rig = new THREE.Group(); rig.position.y = -6; scene.add(rig);
  const esc = makeEscalator(rig);
  // 地下鉄の出口（屋根を突き破られている）
  const exitB = new THREE.Group(); scene.add(exitB);
  const wallM = M(0xe9e4da, { roughness: 0.8 });
  const eb = (w, h, d, x, y, z, m = wallM) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); exitB.add(b); return b; };
  eb(0.4, 5, 14, -5, 2.5, -8); eb(0.4, 5, 14, 5, 2.5, -8); eb(10.4, 5, 0.4, 0, 2.5, -15);
  const shard = M(0xd0cbc0);
  [[-3.6, 5.8, -9, 0.5, 0.3], [3.6, 6.1, -10, -0.6, 0.4], [-2.8, 6.6, -12.5, 0.9, -0.3], [3.0, 5.6, -13, -0.3, -0.8]].forEach(([x, y, z, a, b]) => { const s = eb(2.4, 0.4, 2.8, x, y, z, shard); s.rotation.set(a, 0.3, b); });
  const signB = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.4), new THREE.MeshBasicMaterial({ map: canvasTex(600, 140, (g, w, h) => { g.fillStyle = '#1d5fbf'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 90px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('地下鉄 出口', w / 2, h / 2 + 5); }) }));
  signB.position.set(0, 4.2, -0.98); exitB.add(signB);
  // ビル：坂の両側に並べる。窓から人がこちらを見る
  const r = rng(29), win = [windowTex(5), windowTex(6)], faces = [];
  const roofM = M(0x7b8492, { roughness: 0.9 });
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1, z = -20 - Math.floor(i / 2) * 13 - r() * 3;
    const w = 10 + r() * 4, d = 11, h = 30 + r() * 90 + Math.floor(i / 2) * 3;
    const wm = win[i % 2], bm = new THREE.MeshStandardMaterial({ color: [0xffffff, 0xdfe6ee, 0xf1e6d6][i % 3], map: wm.map, emissive: 0xffffff, emissiveMap: wm.em, emissiveIntensity: 0.35, roughness: 0.7 });
    const b = mesh(boxUV(w, h, d), [bm, bm, roofM, roofM, bm, bm]); const x = side * (9 + w / 2 + r() * 2); b.position.set(x, 0, z); scene.add(b);
    // 坂のほうを向いた壁の窓に人を2人
    for (let j = 0; j < 2; j++) {
      const hz = -z, yAt = TAN * hz - 6;
      const y = clamp(yAt + 4 + (j ? 9 : -3) + r() * 4, 3, h - 6), fz = z + (j ? -2.5 : 2.5);
      const fx = x - side * (w / 2);
      const frame = mesh(new THREE.BoxGeometry(0.2, 3.2, 3.0), M(0x2a3442), false); frame.position.set(fx - side * 0.02, y + 1.4, fz); scene.add(frame);
      const p = makeFigure({ shirt: SHIRTS[(i * 2 + j) % SHIRTS.length], standing: true }); p.g.position.set(fx - side * 0.15, y - 0.4, fz); p.g.scale.setScalar(0.9); scene.add(p.g);
      p.eyes.forEach(e => e.scale.setScalar(1.5)); p.armL.rotation.x = p.armR.rotation.x = -0.4;
      faces.push(p);
    }
  }
  const hero = makeHero(rig);
  // 列：左に立つ人（前後）、右を歩く人
  const riders = makeRiders(rig, [
    { lane: -1, k: -5 }, { lane: -1, k: -10 }, { lane: -1, k: 5 }, { lane: -1, k: 10 }, { lane: -1, k: 15 }, { lane: -1, k: 20 }, { lane: -1, k: 25 }, { lane: -1, k: 30 },
    { lane: 1, k: -6, walk: 1.6 }, { lane: 1, k: 2, walk: 1.6 }, { lane: 1, k: 9, walk: 1.6 }, { lane: 1, k: 17, walk: 1.6 }, { lane: 1, k: 26, walk: 1.6 },
    { lane: -1, k: -15, appear: RIDE[4] }, { lane: -1, k: -20, appear: RIDE[5] }, { lane: 1, k: -12, walk: 1.6, appear: RIDE[6] }, { lane: -1, k: -25, appear: RIDE[7] },
  ], 11);
  const heroN = t => 15 + 13 * (t - T.city);
  const look = V3();
  function update(t) {
    const hn = heroN(t);
    esc.update({ noseAt: hn, lo: hn - 40, hi: hn + 260, bottom: 0 });
    stand(hero, -LANE, hn); hero.armR.rotation.z = 0.35;
    updRiders(riders, t, hn, T.city);
    const back = 1 - sstep(T.city, T.city + 1.3, t), cn = hn - 9.5 - 7 * back;
    cam.position.set(1.8 + 3 * back, TAN * cn + 6.4 - 6 + 7 * back, -cn); look.set(-0.3, TAN * (cn + 20) + 1.0 - 6, -(cn + 20)); cam.lookAt(look);
    for (const p of faces) { p.g.lookAt(cam.position.x, p.g.position.y, cam.position.z); }
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, anchors: { hero: headTop(hero) } };
}

// ============ 場面3: 雲の上 ============
function gradTex(stops) { return canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(([k, c]) => gr.addColorStop(k, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
function makePlane() {
  const g = new THREE.Group(), white = M(0xf4f6f8, { roughness: 0.35 }), blue = M(0x1d4fa8, { roughness: 0.4 });
  const body = mesh(new THREE.CapsuleGeometry(1.8, 26, 8, 24), white); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.SphereGeometry(1.8, 24, 16), white); nose.scale.set(1.8, 1, 1); nose.position.x = 14; g.add(nose);
  const wing = mesh(new THREE.BoxGeometry(6, 0.35, 30), white); wing.position.set(1, -0.6, 0); wing.rotation.y = 0.35; g.add(wing);
  const tail = mesh(new THREE.BoxGeometry(4.5, 6, 0.35), blue); tail.position.set(-13.5, 3.6, 0); tail.rotation.z = -0.4; g.add(tail);
  const stab = mesh(new THREE.BoxGeometry(3, 0.3, 10), white); stab.position.set(-13.5, 0.6, 0); g.add(stab);
  for (const z of [-6, 6]) { const e = mesh(new THREE.CylinderGeometry(0.8, 0.8, 3.4, 16), M(0x9aa3ad, { metalness: 0.5, roughness: 0.3 })); e.rotation.z = Math.PI / 2; e.position.set(2.2, -1.6, z); g.add(e); }
  const stripe = mesh(new THREE.CylinderGeometry(1.83, 1.83, 26, 24, 1, true, 0.9, 1.3), blue, false); stripe.rotation.z = Math.PI / 2; g.add(stripe);
  const winM = new THREE.MeshBasicMaterial({ color: 0x1b2433 });
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.1), winM); w.position.set(-9 + i * 1.3, 0.6, s * 1.78); g.add(w); }
  return g;
}
function makeCloudSea(scene, n, seed, area, y0, minX = 0) {
  const r = rng(seed), im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), M(0xffffff, { roughness: 1, emissive: 0xdde8f5, emissiveIntensity: 0.12 }), n);
  im.frustumCulled = false; scene.add(im);
  const pts = []; for (let i = 0; i < n; i++) { const x0 = (r() - 0.5) * area[0]; pts.push({ x: x0 + Math.sign(x0) * minX, z: area[2] + (r() - 0.5) * area[1], y: y0 + (r() - 0.5) * 4, s: 5 + r() * 9 }); }
  const X = new THREE.Matrix4(), q = new THREE.Quaternion(), S = V3();
  return dy => { pts.forEach((p, i) => { X.compose(V3(p.x, p.y + dy, p.z), q, S.set(p.s * 1.6, p.s * 0.7, p.s * 1.3)); im.setMatrixAt(i, X); }); im.instanceMatrix.needsUpdate = true; };
}
function buildCloud(stage) {
  const scene = new THREE.Scene(); scene.background = gradTex([[0, '#2f7fd9'], [0.6, '#7fbff2'], [1, '#d4ecff']]);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.5, 3000);
  lights(scene, stage, { amb: 0.55, sun: 1.2, pos: [30, 60, -10], range: 20, env: 0.3 });
  const esc = makeEscalator(scene);
  const sea = makeCloudSea(scene, 700, 41, [500, 500, 30], -38);
  const puffs = makeCloudSea(scene, 30, 43, [120, 160, 40], 0, 22);
  const plane = makePlane(); scene.add(plane);
  const hero = makeHero(scene);
  const riders = makeRiders(scene, [
    { lane: -1, k: -4, phone: true }, { lane: -1, k: -8, phone: true }, { lane: -1, k: -12, phone: true }, { lane: -1, k: -16, phone: true }, { lane: -1, k: -20, phone: true }, { lane: -1, k: -24, phone: true },
    { lane: 1, k: -6, phone: true }, { lane: 1, k: -13, phone: true }, { lane: 1, k: -21, phone: true },
    { lane: -1, k: -28, phone: true }, { lane: 1, k: -26, phone: true },
    { lane: 1, k: -31, phone: true, appear: RIDE[12] }, { lane: -1, k: -32, phone: true, appear: RIDE[13] }, { lane: 1, k: -36, phone: true, appear: RIDE[14] }, { lane: -1, k: -36, phone: true, appear: RIDE[15] }, { lane: 1, k: -41, phone: true, appear: RIDE[16] },
  ], 23);
  function update(t) {
    const tau = t - T.cloud;
    esc.update({ noseAt: 0, lo: -40, hi: 260, bottom: -200 });
    stand(hero, -LANE, 0);
    // 主人公だけ手すりの外をのぞきこんで青ざめる
    const k = sstep(T.cloud + 0.5, T.cloud + 1.2, t);
    hero.g.rotation.y = Math.PI - 0.45 * k; hero.head.rotation.x = 0.22 * k; hero.head.rotation.z = -0.15 * k;
    hero.inner.rotation.x = 0.08 * k; hero.armR.rotation.z = 0.5 * k; hero.pale(k);
    hero.eyes.forEach(e => e.scale.set(1, 1 + 0.6 * k, 1));
    hero.mouth.scale.set(1, 0.5 + 1.0 * k, 0.4);
    updRiders(riders, t, 0, T.cloud);
    sea(-14 * tau); puffs(40 - 26 * ((tau * 0.6) % 6) * 1.0);
    // 飛行機：左から右へ、坂の向こう側
    const pk = clamp((t - T.plane) / (T.planeEnd - T.plane), 0, 1);
    plane.position.set(lerp(-160, 140, pk), -6, 40); plane.rotation.set(0, 0, 0.05);
    const zoom = sstep(T.cloud, T.space, t);
    cam.position.set(4.5 - 0.4 * zoom, 12.5, -11 + 0.8 * zoom); cam.lookAt(-0.8, 1.2, 2.5);
  }
  return { scene, cam, update, samples: t => (t > T.plane && t < T.planeEnd ? 10 : 6), bloom: () => 0.25, anchors: { hero: headTop(hero) } };
}

// ============ 場面4・5: 宇宙・月・頂上の改札 ============
function moonTex() {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#a9a9a6'; g.fillRect(0, 0, w, h);
    const r = rng(77);
    for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(80,80,85,${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 90, 20 + r() * 60, r() * 3, 0, TAU); g.fill(); }
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = 3 + r() ** 2 * 26; g.fillStyle = 'rgba(60,60,64,0.55)'; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.fillStyle = 'rgba(220,220,215,0.5)'; g.beginPath(); g.arc(x - s * 0.2, y - s * 0.2, s * 0.75, 0, TAU); g.fill(); }
  });
}
function makeGate(mat) {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(0.7, 1.9, 3.2, 4, 0.12), mat); body.position.y = 0.95; g.add(body);
  const topP = mesh(new THREE.BoxGeometry(0.74, 0.06, 3.24), M(0x2b2f36, { roughness: 0.4 }), false); topP.position.y = 1.9; g.add(topP);
  return g;
}
function textTex(w, h, text, bg, fg, px) {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `bold ${px}px "Noto Sans CJK JP"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + px * 0.06); });
}
const TOP_H = 7.0;   // 頂上の場面での降り口（鼻先の位置）
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = gradTex([[0, '#0a1133'], [0.6, '#141f55'], [1, '#26357a']]);
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.5, 8000);
  scene.add(makeStars(3000, 9, 3000));
  const sunDir = V3(0.5, 0.6, -0.6).normalize();
  scene.environment = stage.envTex; scene.environmentIntensity = 0.4;
  scene.add(new THREE.HemisphereLight(0xbfd0ff, 0x223, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.copy(sunDir).multiplyScalar(60); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 200 }); sun.shadow.bias = -0.0004; scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const moon = mesh(new THREE.SphereGeometry(1, 96, 48), M(0xffffff, { map: moonTex(), roughness: 1 }), false); scene.add(moon);
  const esc = makeEscalator(scene);
  // 頂上：降り口の床、自動改札機3台、駅員の窓口
  const landG = new THREE.Group(); landG.position.set(0, TAN * TOP_H, -TOP_H); scene.add(landG);
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9e998f'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); } }, [3, 3]);
  const floor = mesh(new THREE.BoxGeometry(17, 0.5, 14), M(0xffffff, { map: floorT, roughness: 0.8 })); floor.position.set(1.4, -0.25, -7); landG.add(floor);
  const comb = mesh(new THREE.BoxGeometry(SW, 0.04, 1.6), metal(0xb0b6be), false); comb.position.set(0, 0.02, -0.8); landG.add(comb);
  const tact = new THREE.Mesh(new THREE.PlaneGeometry(17, 0.4), M(0xffd400)); tact.rotation.x = -Math.PI / 2; tact.position.set(1.4, 0.01, -2.5); landG.add(tact);
  if (false) for (const s of [-1, 1]) { const cap = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.24, 24, 1, false, 0, Math.PI), M(0x121212, { roughness: 0.35 })); cap.rotation.set(0, Math.PI / 2, Math.PI / 2); cap.position.set(s * (SW / 2 + 0.12), 1.47 - 1.0, -0.6); cap.scale.set(1, 1, 1); landG.add(cap); }
  const gateZ = -4.0, gateM = M(0xd9dde3, { roughness: 0.35, metalness: 0.2 });
  const gx = [-2.1, 0.4, 2.9];
  const gates = gx.map(x => { const gg = makeGate(gateM); gg.position.set(x, 0, gateZ - 1.6); landG.add(gg); return gg; });
  // IC の読み取り部（青く光る）と赤いランプ、画面、扉
  const readers = gx.map(x => { const rd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), glowM(0x46a8ff, 1.3)); rd.position.set(x, 1.95, gateZ - 0.5); rd.rotation.x = 0.15; landG.add(rd); return rd; });
  const lampM = glowM(0x552222, 1);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), lampM); lamp.position.set(0.4, 1.95, gateZ + 0.05); landG.add(lamp);
  const scrOK = textTex(512, 256, 'IC', '#0d2a52', '#7fd0ff', 120), scrNG = textTex(512, 256, '残高不足', '#1a0505', '#ff3b30', 118);
  const scrM = new THREE.MeshBasicMaterial({ map: scrOK });
  const scrBack = mesh(new THREE.BoxGeometry(1.3, 0.76, 0.12), M(0x2b2f36), false); scrBack.position.set(0.4, 2.45, gateZ - 0.25); scrBack.rotation.x = -0.25; landG.add(scrBack);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), scrM); scr.position.set(0, 0, 0.065); scrBack.add(scr);
  const flapM = M(0xff8a00, { roughness: 0.5 });
  const flaps = [-1, 1].map(s => { const f = mesh(new RoundedBoxGeometry(1.0, 0.9, 0.12, 3, 0.05), flapM); landG.add(f); return { f, s }; });
  // 駅員の窓口
  const booth = new THREE.Group(); booth.position.set(6.6, 0, -6.2); landG.add(booth);
  const bw = M(0xeee8dc, { roughness: 0.7 });
  const bb = (w, h, d, x, y, z, m = bw) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); booth.add(b); return b; };
  bb(4, 1.3, 3.4, 0, 0.65, 0); bb(4, 0.8, 3.4, 0, 3.9, 0); bb(0.3, 2.0, 3.4, -1.85, 2.3, 0); bb(0.3, 2.0, 3.4, 1.85, 2.3, 0); bb(4, 2.0, 0.3, 0, 2.3, -1.55);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.0), new THREE.MeshStandardMaterial({ color: 0xcfefff, transparent: true, opacity: 0.25, roughness: 0.05, depthWrite: false })); glass.position.set(0, 2.3, 1.7); booth.add(glass);
  const inLight = new THREE.PointLight(0xfff2d0, 6, 8, 2); inLight.position.set(0, 3.2, 0); booth.add(inLight);
  const staff = makeFigure({ shirt: 0x1f3a6b, cap: 0x1f3a6b }); staff.g.position.set(0, -0.3, -0.2); staff.g.scale.setScalar(0.9); booth.add(staff.g);
  const counterTop = bb(4.2, 0.12, 0.8, 0, 1.36, 1.5, M(0x8a6a48));
  const signW = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.6), new THREE.MeshBasicMaterial({ map: textTex(500, 100, 'きっぷ・精算', '#1d5fbf', '#fff', 64) })); signW.position.set(0, 3.9, 1.72); booth.add(signW);
  void counterTop;

  const hero = makeHero(scene);
  const riders = makeRiders(scene, [
    { lane: -1, k: -4, phone: true }, { lane: -1, k: -8, phone: true }, { lane: -1, k: -12 }, { lane: -1, k: -16, phone: true }, { lane: -1, k: -20 },
    { lane: 1, k: -3 }, { lane: 1, k: -9, phone: true }, { lane: 1, k: -15 }, { lane: 1, k: -21, phone: true }, { lane: -1, k: -24 }, { lane: 1, k: -27 },
    ...Array.from({ length: 8 }, (_, i) => ({ lane: i % 2 ? 1 : -1, k: -30 - i * 3, appear: RIDE[27 + i * 2] })),
  ], 31);
  function heroNose(t) {
    if (t < T.gate) return 0;
    return lerp(-1.0, TOP_H + 0.2, sstep(T.gate, T.arrive, t) * 0.25 + 0.75 * clamp((t - T.gate) / (T.arrive - T.gate), 0, 1));
  }
  const tmp = V3();
  function update(t) {
    const isGate = t >= T.gate, isMoon = t >= T.moon && !isGate;
    // 浮く量（宇宙に出たら少し浮く。頂上の床に着いたら下りる）
    const fl = 0.5 * sstep(T.float, T.floatEnd, t) * (1 - sstep(T.arrive - 0.4, T.arrive, t)), bob = t > T.float ? 0.08 * Math.sin(TAU * 0.6 * t) : 0;
    const lift = fl + bob * (isGate ? 0 : 1);
    const hn = heroNose(t);
    esc.update({ noseAt: isGate ? -1.0 + (TOP_H + 1.2) * clamp((t - T.gate) / (T.arrive - T.gate), 0, 1) : 0, lo: isGate ? -60 : -40, hi: 280, bottom: -400, topH: isGate ? TOP_H : 1e9 });
    // 黄色い線が光る
    esc.top.emissiveIntensity = 1.3 * sstep(T.space, T.float + 0.6, t);
    landG.visible = isGate;
    // 主人公
    hero.g.rotation.set(0, Math.PI, 0); hero.inner.rotation.set(0, 0, 0); hero.head.rotation.set(0, 0, 0); hero.pale(0);
    hero.eyes.forEach(e => e.scale.set(1, 1, 1)); hero.mouth.scale.set(1, 0.5, 0.4);
    hero.armR.rotation.set(0, 0, 0.55 * (t < T.arrive ? 1 : 0) + 0.1); hero.armL.rotation.set(0, 0, 0); hero.card.visible = false;
    walkLegs(hero, t, 0);
    let hx = -LANE;
    if (!isGate) {
      stand(hero, hx, hn, lift);
      // 浮いて手すりにつかまる：腕を手すりへ
      hero.armR.rotation.z = 0.55 + 0.35 * sstep(T.float, T.floatEnd, t);
      if (isMoon) { hero.g.rotation.y = Math.PI / 2 + 0.25; hero.eyes.forEach(e => e.scale.set(1.9, 0.16, 1)); hero.mouth.scale.set(1.4, 0.18, 0.4); }
      else { hero.eyes.forEach(e => e.scale.set(1.3, 1.3, 1)); }
    } else {
      if (t < T.arrive) stand(hero, hx, hn, lift);
      else {
        // 床を歩いて改札の前へ
        const w = sstep(T.arrive, T.tap - 0.25, t), zz = lerp(TOP_H + 0.2 + P / 2, TOP_H + 2.6, w);
        hero.g.position.set(lerp(-LANE, -0.85, w), TAN * TOP_H, -zz);
        walkLegs(hero, t, t < T.tap - 0.25 ? 1 : 0);
      }
      // カードをかざす
      const c = sstep(T.tap - 0.35, T.tap, t);
      hero.card.visible = t > T.tap - 0.6;
      hero.armL.rotation.set(-1.5 * c, 0, -0.55 * c);
      if (t > T.close) { const k = sstep(T.close, T.close + 0.3, t); hero.eyes.forEach(e => e.scale.set(1, 1 + 0.6 * k, 1)); hero.head.rotation.x = -0.15 * k; }
    }
    updRiders(riders, t, isGate ? -60 : 0, T.space, isGate ? 0 : lift);
    for (const o of riders) if (!o.walk) o.f.armR.rotation.z = o.lane < 0 ? 0.55 + 0.35 * sstep(T.float, T.floatEnd, t) : 0;
    for (const o of riders) { if (o.lane > 0) { o.f.armL.rotation.z = -(0.55 + 0.35 * sstep(T.float, T.floatEnd, t)); } }
    // ランプ・画面・扉
    const ng = t >= T.tap + 0.05;
    lampM.color.setHex(ng ? 0xff2a1a : 0x552222).multiplyScalar(ng ? 2.2 : 1);
    scrM.map = ng ? scrNG : scrOK;
    readers.forEach((rd, i) => rd.material.color.setHex(i === 1 && ng ? 0xff5050 : 0x46a8ff).multiplyScalar(1.3));
    const fc = sstep(T.close, T.close + 0.25, t);
    flaps.forEach(({ f, s }) => { const cx = s < 0 ? gx[0] + 0.35 : gx[1] - 0.35; f.position.set(cx - s * (0.0 + 0.55 * fc) - s * 0.1 * (1 - fc), 1.05, gateZ - 1.6); f.scale.x = lerp(0.15, 1, fc); });
    // 地球・月
    const sp = t - T.space;
    if (!isMoon && !isGate) {
      earth.g.visible = true; earth.g.scale.setScalar(11); earth.g.position.set(0, -165 - 3 * sp, 120); earth.g.rotation.y = 0.3 + sp * 0.02;
      moon.visible = false;
    } else if (isMoon) {
      earth.g.visible = false; moon.visible = true; moon.scale.setScalar(42);
      moon.position.set(-75, lerp(18, -30, sstep(T.moon, T.gate, t)), 30); moon.rotation.y = 1.0 + (t - T.moon) * 0.05;
    } else {
      earth.g.visible = false; moon.visible = true; moon.scale.setScalar(30); moon.position.set(-160, -120, 120);
    }
    earth.u.ct.value = t * 0.02;
    // カメラ
    if (!isMoon && !isGate) {
      const z = sstep(T.space, T.moon, t);
      cam.position.set(4.5 - 0.4 * z, 12.5, -11 + 0.8 * z); cam.lookAt(-0.8, 1.2, 2.5);
    } else if (isMoon) {
      const z = sstep(T.moon, T.gate, t);
      hero.head.getWorldPosition(tmp);
      cam.position.set(6.8 - 0.6 * z, tmp.y + 0.3, tmp.z - 3.6); cam.lookAt(-6, tmp.y - 0.6, tmp.z + 3.0);
    } else if (t < T.tap - 0.6) {
      hero.g.getWorldPosition(tmp);
      cam.position.set(2.6, tmp.y + 6.2, tmp.z + 8.5); cam.lookAt(0.6, TAN * TOP_H + 2.0, -TOP_H - 5);
    } else {
      const z = sstep(T.tap - 0.6, T.end + 1.0, t);
      cam.position.set(lerp(2.9, 2.6, z), TAN * TOP_H + 4.6, -TOP_H - lerp(-0.2, 0.4, z)); cam.lookAt(-0.1, TAN * TOP_H + 1.7, -TOP_H - 4.4);
    }
  }
  return { scene, cam, update, samples: t => (t >= T.gate && t < T.arrive + 0.6 ? 8 : 5), bloom: t => (t >= T.space ? 0.5 : 0.3), anchors: { hero: headTop(hero) } };
}

export default function ({ ui }) {
  const stage = createStage();
  const under = buildUnder(stage), city = buildCity(stage), cloud = buildCloud(stage), space = buildSpace(stage);
  const pick = t => (t < T.city ? under : t < T.cloud ? city : t < T.space ? cloud : space);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもエスカレーターが<br><b>乗るたび長くなったら</b>', { to: T.title });
    ui.header(t, 'エスカレーターが乗るたび長くなる', { from: T.title - 0.2 });
    if (t >= T.title - 0.1) {
      const n = TL.ridersAt(t), L = TL.lenText(n);
      ui.counter(t, { pill: '長さ', num: fmtJP(L.v), unit: L.unit, popAt: n ? RIDE[n - 1] : -9 });
    }
    ui.stamp(t, [[T.float + 0.3, '黄色い線の内側へ', 1.9]]);
    ui.big(t, [[T.end, TL.DUR, '残高不足', 'sad']]);
    ui.flash(t, T.city); ui.flash(t, T.cloud); ui.flash(t, T.space); ui.flash(t, T.moon); ui.flash(t, T.gate);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
