// 093 「押すな」のボタンを押し続ける
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import { DUR, FPS, T, P, R, count, lastPress } from './timeline.js';

export const meta = { title: '「押すな」のボタンを押し続ける', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const COLS = [0xff3b5c, 0xffc21a, 0x2ee86a, 0x2fa8ff, 0xb44dff, 0xff7a1a, 0x20e3d2, 0xff4dc4];
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), Pv = V3(), Sv = V3(), E = new THREE.Euler(), C = new THREE.Color();

// ---- 押す動き ----
const CAP_TOP = 1.44, DEPTH = 0.09, BASE = CAP_TOP - DEPTH;
// 指先の高さ。押す時刻に BASE に着き、間の時間に持ち上がる
function tipY(t) {
  if (t < P[0]) return BASE + 0.75 * clamp((P[0] - t) / 0.35) ** 0.8;
  if (t >= P.at(-1) && t < R[0]) {
    if (t < T.stop - 0.12) return BASE + 0.55 * sstep(P.at(-1), P.at(-1) + 0.15, t);
    // 21回目：勢いよく下りてきて、ボタンの直前で止まる
    return BASE + 0.11 + 0.44 * (1 - sstep(T.stop - 0.12, T.stop, t)) + 0.012 * Math.sin(TAU * 7 * t) * sstep(T.stop, T.stop + 0.3, t) * (1 - sstep(R[0] - 0.3, R[0] - 0.1, t)) - 0.11 * sstep(R[0] - 0.1, R[0], t);
  }
  const L = t < R[0] ? P : R;
  if (t >= L.at(-1)) return BASE;
  let i = 0; while (L[i + 1] <= t) i++;
  const a = L[i], g = L[i + 1] - a, u = (t - a) / g;
  return BASE + clamp(0.9 * g, 0.16, 0.75) * Math.sin(Math.PI * u) ** 0.7;
}

// ---- 札の絵 ----
const signTex = (text, bg, fg, size) => canvasTex(640, 256, (g, w, h) => {
  g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
  g.fillStyle = bg; g.beginPath(); g.roundRect(14, 14, w - 28, h - 28, 26); g.fill();
  g.fillStyle = fg; g.font = `bold ${size}px "Noto Sans CJK JP"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 8);
});

// 台・ボタン・札
function makePedestal() {
  const g = new THREE.Group();
  const body = mesh(new RoundedBoxGeometry(1.4, 1.1, 1.0, 4, 0.06), M(0x3a3f4c, { roughness: 0.4, metalness: 0.5 })); body.position.y = 0.55; g.add(body);
  const house = mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.14, 40), M(0x15161a, { roughness: 0.3 })); house.position.y = 1.17; g.add(house);
  const ring = mesh(new THREE.TorusGeometry(0.5, 0.035, 10, 48), M(0xffc21a, { roughness: 0.3, metalness: 0.4 })); ring.rotation.x = Math.PI / 2; ring.position.y = 1.24; g.add(ring);
  const cap = new THREE.Group(); g.add(cap);
  const capM = new THREE.MeshStandardMaterial({ color: 0xe01820, roughness: 0.25, emissive: 0x5a0000 });
  const c1 = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 40), capM); c1.position.y = 1.3; cap.add(c1);
  const c2 = mesh(new THREE.SphereGeometry(0.42, 40, 16, 0, TAU, 0, Math.PI / 2), capM); c2.scale.y = 0.18 / 0.42; c2.position.y = 1.36; cap.add(c2);
  // 札（表「押すな」、裏「もっと押せ」）
  const sign = new THREE.Group(); sign.position.set(0, 0.55, 0.53); g.add(sign);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.52), new THREE.MeshStandardMaterial({ map: signTex('押すな', '#ffd400', '#111', 170), roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12, emissiveMap: null }));
  front.position.z = 0.012; sign.add(front);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.52), new THREE.MeshStandardMaterial({ map: signTex('もっと押せ', '#e3122b', '#fff', 116), roughness: 0.6 }));
  back.rotation.y = Math.PI; back.position.z = -0.012; sign.add(back);
  const plate = mesh(new THREE.BoxGeometry(1.34, 0.56, 0.02), M(0x111111)); sign.add(plate);
  return { g, cap, capM, sign, front, back };
}

// 白い手袋の手。原点が人差し指の先
function makeHand() {
  const g = new THREE.Group(), w = M(0xe9e9ee, { roughness: 0.85 });
  const idx = mesh(new THREE.CapsuleGeometry(0.085, 0.36, 6, 14), w); idx.position.set(0, 0.27, 0); g.add(idx);
  const palm = mesh(new RoundedBoxGeometry(0.5, 0.48, 0.26, 4, 0.1), w); palm.position.set(0.12, 0.72, 0); g.add(palm);
  for (let i = 0; i < 3; i++) { const f = mesh(new THREE.CapsuleGeometry(0.075, 0.12, 6, 12), w); f.rotation.x = Math.PI / 2; f.position.set(0.1 + i * 0.13, 0.5, 0.1); g.add(f); }
  const th = mesh(new THREE.CapsuleGeometry(0.075, 0.22, 6, 12), w); th.rotation.z = -0.7; th.position.set(-0.15, 0.62, 0.06); g.add(th);
  const cuff = mesh(new THREE.CylinderGeometry(0.27, 0.25, 0.18, 24), w); cuff.position.set(0.12, 1.05, 0); g.add(cuff);
  const sleeve = mesh(new THREE.CylinderGeometry(0.23, 0.23, 4, 20), M(0x1b2340, { roughness: 0.7 })); sleeve.position.set(0.12, 3.12, 0); g.add(sleeve);
  return g;
}

// ============ 部屋と街 ============
function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05060c);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.18, sun: 0.35, pos: [3, 10, 6], range: 6, env: 0.25 });
  // 台を照らす上からの光
  const spot = new THREE.SpotLight(0xfff0dd, 30, 12, 0.45, 0.6, 1.5); spot.position.set(0, 6, 1.2); spot.target.position.set(0, 1, 0); scene.add(spot, spot.target);

  // 夜空と地面（壁が倒れたあと見える）
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#02030c'); gr.addColorStop(0.42, '#0b1240'); gr.addColorStop(0.5, '#2a1f5c'); gr.addColorStop(1, '#05060c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
  scene.add(sky);
  const stars = (() => { const r = rng(5), n = 900, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = r() * TAU, e = 0.05 + r() * 1.2; pos.set([Math.cos(a) * Math.cos(e) * 250, Math.sin(e) * 250, Math.sin(a) * Math.cos(e) * 250], i * 3); } const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return new THREE.Points(gg, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, color: 0xbfd0ff })); })();
  scene.add(stars);
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x0d0f16, { roughness: 0.9 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);

  // ---- 床（市松のタイル）----
  const RX = 1.9, ZB = -2.6, ZF = 7.0, TS = 0.475;
  const tiles = [];
  for (let x = -RX + TS / 2; x < RX; x += TS) for (let z = ZB + TS / 2; z < ZF; z += TS) tiles.push({ x, z, k: (Math.round((x + RX) / TS) + Math.round((z - ZB) / TS)) % 2 });
  const tileIM = new THREE.InstancedMesh(new THREE.BoxGeometry(TS * 0.96, 0.06, TS * 0.96), new THREE.MeshStandardMaterial({ roughness: 0.5 }), tiles.length);
  tileIM.receiveShadow = true; tileIM.frustumCulled = false; scene.add(tileIM);
  const floorGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(TS * 0.9, TS * 0.9), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), tiles.length);
  floorGlow.frustumCulled = false; scene.add(floorGlow);
  // 床が波打つ（13回目から）
  const floorY = (x, z, t) => t < P[12] ? 0 : 0.16 * Math.sin(2.6 * Math.hypot(x, z) - 9 * (t - P[12])) * sstep(P[12], P[12] + 0.4, t) * (t < T.rapid ? 1 : 0.6);

  // ---- 壁（四方。下の辺を軸に外へ倒れる）----
  const wallM = M(0x3a2f5c, { roughness: 0.8 }), WH = 6;
  const mkWall = (w) => { const g = new THREE.Group(); const m = mesh(new THREE.BoxGeometry(w, WH, 0.12), wallM, false); m.position.y = WH / 2; g.add(m); scene.add(g); return g; };
  const wBack = mkWall(2 * RX + 0.24); wBack.position.set(0, 0, ZB - 0.06);
  const wFront = mkWall(2 * RX + 0.24); wFront.position.set(0, 0, ZF + 0.06);
  const wL = mkWall(ZF - ZB); wL.rotation.order = 'ZYX'; wL.position.set(-RX - 0.06, 0, (ZB + ZF) / 2);
  const wR = mkWall(ZF - ZB); wR.rotation.order = 'ZYX'; wR.position.set(RX + 0.06, 0, (ZB + ZF) / 2);
  // 壁の幅木（光る線）
  for (const [wg, w] of [[wBack, 2 * RX], [wFront, 2 * RX], [wL, ZF - ZB], [wR, ZF - ZB]]) for (const y of [0.1, WH - 0.1]) for (const z of [0.07, -0.07]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.02), glowM(0x8a6cff, 1.3)); b.position.set(0, y, z); wg.add(b); }

  // ---- 台・ボタン・手 ----
  const ped = makePedestal(); scene.add(ped.g);
  const hand = makeHand(); scene.add(hand);

  // 1. 電球
  const bulb = new THREE.Group(); bulb.position.set(-1.15, 3.35, -1.4); scene.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 3, 6), M(0x111111)); cord.position.y = 1.7; bulb.add(cord);
  const sock = mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.16, 16), M(0x333333, { metalness: 0.6 })); sock.position.y = 0.16; bulb.add(sock);
  const glassOff = new THREE.Color(0x3a3a30), glassOn = new THREE.Color(0xffd27a).multiplyScalar(1.5);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshBasicMaterial({ color: glassOff })); glass.scale.y = 1.2; bulb.add(glass);
  const bulbL = new THREE.PointLight(0xffc878, 0, 14, 1.4); bulb.add(bulbL);

  // 2. 紙吹雪 90枚（飛んで、床に落ちて残る）
  const r2 = rng(22), CN = 90, conf = [];
  for (let i = 0; i < CN; i++) { const a = r2() * TAU, s = 0.8 + 1.6 * r2(); conf.push({ vx: Math.cos(a) * s, vz: Math.sin(a) * s * 0.7 + 0.3, vy: 3 + 2.5 * r2(), d: r2() * 0.08, ax: V3(r2() - 0.5, r2() - 0.5, r2() - 0.5).normalize(), w: 6 + 8 * r2(), ry: r2() * TAU }); }
  const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.16), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.25 }), CN);
  confIM.frustumCulled = false; scene.add(confIM);
  for (let i = 0; i < CN; i++) confIM.setColorAt(i, C.setHex(COLS[i % COLS.length]));
  const GC = 4.5; // 紙吹雪はゆっくり落ちる
  for (const c of conf) { const y0 = 1.5; c.land = (c.vy + Math.sqrt(c.vy * c.vy + 2 * GC * y0)) / GC; c.lx = clamp(c.vx * c.land * 0.55, -RX + 0.1, RX - 0.1); c.lz = clamp(c.vz * c.land * 0.55, ZB + 0.1, 3); }

  // 3. 花（台の横から生える）6本
  const flowers = [-1, 1].flatMap((side, si) => [0, 1, 2].map(j => {
    const g = new THREE.Group(), h = 0.7 + 0.3 * ((j * 7 + si * 3) % 3) / 2;
    g.position.set(side * (0.88 + 0.32 * j), 0, [0.25, -0.35, 0.55][j]); scene.add(g);
    const stem = mesh(new THREE.CylinderGeometry(0.03, 0.04, h, 8), M(0x2fb84a)); stem.position.y = h / 2; g.add(stem);
    const leaf = mesh(new THREE.SphereGeometry(0.12, 12, 8), M(0x2fb84a)); leaf.scale.set(1.4, 0.3, 0.6); leaf.position.set(side * 0.12, h * 0.4, 0); g.add(leaf);
    const head = new THREE.Group(); head.position.y = h; g.add(head);
    const pc = [0xff4d8d, 0xffd23f, 0xb44dff, 0xff7a1a, 0x4dc3ff, 0xff4d4d][si * 3 + j];
    for (let k = 0; k < 6; k++) { const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), M(pc, { emissive: pc, emissiveIntensity: 0.25 })); p.scale.set(1, 0.45, 1.6); const a = k / 6 * TAU; p.position.set(Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13); p.rotation.y = -a + Math.PI / 2; head.add(p); }
    const ctr = mesh(new THREE.SphereGeometry(0.075, 12, 8), M(0xffe14d, { emissive: 0xffaa00, emissiveIntensity: 0.4 })); ctr.position.y = 0.03; head.add(ctr);
    head.rotation.x = 1.1; // 花の面をカメラへ
    return { g, head, d: j * 0.06 + si * 0.03 };
  }));

  // 4. 風船 9個
  const r4 = rng(44), balloons = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); scene.add(g);
    const col = COLS[i % COLS.length];
    const b = mesh(new THREE.SphereGeometry(0.27, 24, 16), M(col, { roughness: 0.15, emissive: col, emissiveIntensity: 0.25 })); b.scale.y = 1.2; g.add(b);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 4), M(0xdddddd)); s.position.y = -0.88; g.add(s);
    balloons.push({ g, x: -1.6 + 3.2 * i / 8 + 0.15 * (r4() - 0.5), z: -1.9 + 1.6 * r4(), y1: 2.5 + 1.3 * r4(), d: i * 0.04, ph: r4() * TAU });
  }

  // 5. ミラーボールと光の粒
  const mball = new THREE.Group(); scene.add(mball);
  const mbCord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 4, 6), M(0x888888)); mbCord.position.y = 2.3; mball.add(mbCord);
  const mbS = mesh(new THREE.IcosahedronGeometry(0.36, 2), new THREE.MeshStandardMaterial({ color: 0xdfe6ff, metalness: 1, roughness: 0.12, flatShading: true, envMapIntensity: 2.5, emissive: 0x30344a })); mball.add(mbS);
  const r5 = rng(55), SPN = 120, spots = [];
  for (let i = 0; i < SPN; i++) spots.push({ u: r5(), v: 0.4 + r5() * 5.2, c: COLS[i % COLS.length], s: 0.05 + 0.06 * r5() });
  const spotIM = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 12), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), SPN);
  spotIM.frustumCulled = false; wBack.add(spotIM);
  for (let i = 0; i < SPN; i++) spotIM.setColorAt(i, C.setHex(spots[i].c).multiplyScalar(1.6));
  const discoL = [0xff3b9a, 0x3bb0ff, 0x7dff3b].map(c => { const l = new THREE.PointLight(c, 0, 9, 1.5); scene.add(l); return l; });

  // 7. 滝（奥の壁から）
  const fallTex = canvasTex(128, 512, (g, w, h) => {
    const r = rng(7); g.fillStyle = '#1d6fe0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${200 + 55 * r() | 0},${230 + 25 * r() | 0},255,${0.35 + 0.6 * r()})`; g.fillRect(r() * w, r() * h, 2 + 5 * r(), 30 + 120 * r()); }
  }, [1, 1]);
  fallTex.wrapT = THREE.RepeatWrapping;
  const FW = 0.95, FH = 4.4, FX = 1.05;
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(FW, 1), new THREE.MeshBasicMaterial({ map: fallTex, color: new THREE.Color(1.25, 1.3, 1.4) }));
  wBack.add(fall);
  const spout = mesh(new THREE.BoxGeometry(FW + 0.2, 0.18, 0.35), M(0x888fa0, { metalness: 0.5 })); spout.position.set(FX, FH + 0.09, 0.15); wBack.add(spout);
  const foam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.7, 0.12, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfeaff).multiplyScalar(1.3) })); foam.scale.z = 0.5; foam.position.set(FX, 0.06, ZB + 0.3); scene.add(foam);

  // 8. 虹
  const RB = [0xff2a2a, 0xff8a1a, 0xffe21a, 0x2ee84a, 0x1a9cff, 0x3a3aff, 0xa83aff];
  const rainbow = new THREE.Group(); rainbow.position.set(0, 0, -2.2); scene.add(rainbow);
  RB.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.85 - i * 0.075, 0.04, 8, 72, Math.PI), glowM(c, 1.35)); rainbow.add(m); });

  // 9〜20. 花火（一度上がった花火は、くり返し開き続ける）
  const FWK = [8, 9, 10, 13, 15, 17, 19].map(i => P[i]); // 9,10,11,14,16,18,20回目
  const r9 = rng(99), FPN = 90, fws = FWK.map((t0, k) => ({ t0, x: [-1.0, 1.1, 0.05, -1.3, 1.3, -0.4, 0.6][k], y: [3.4, 3.1, 3.8, 2.6, 2.4, 2.9, 3.5][k], z: -1.2 - 0.6 * r9(), col: COLS[(k * 3) % COLS.length], col2: COLS[(k * 3 + 4) % COLS.length], per: 1.05 + 0.25 * r9() }));
  const fwDirs = []; for (let i = 0; i < FPN; i++) { const u = r9() * 2 - 1, a = r9() * TAU, s = Math.sqrt(1 - u * u); fwDirs.push({ d: V3(s * Math.cos(a), u, s * Math.sin(a)), sp: 1.3 + 0.35 * r9() }); }
  const fwIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial(), fws.length * FPN);
  fwIM.frustumCulled = false; scene.add(fwIM);
  fws.forEach((f, k) => { for (let i = 0; i < FPN; i++) fwIM.setColorAt(k * FPN + i, C.setHex(i % 3 ? f.col : f.col2).multiplyScalar(2.2)); });
  const fwL = fws.map(f => { const l = new THREE.PointLight(f.col, 0, 7, 1.5); scene.add(l); return l; });

  // 色の玉（12回目から、押すたびに降る）
  const BALLK = [11, 13, 14, 15, 16, 17, 18, 19].map(i => P[i]);
  const r12 = rng(1212), BPB = 45, balls = [];
  BALLK.forEach((t0, k) => { for (let i = 0; i < BPB; i++) balls.push({ t0: t0 + r12() * 0.25, x: (r12() * 2 - 1) * (RX - 0.15), z: ZB + 0.2 + r12() * 2.6, r: 0.08 + 0.06 * r12(), y0: 4.5 + r12() * 1.5, c: COLS[(i + k) % COLS.length] }); });
  const ballIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: 0.25 }), balls.length);
  ballIM.frustumCulled = false; ballIM.castShadow = false; scene.add(ballIM);
  balls.forEach(b => { if (Math.abs(b.x) < 0.85 && b.z > -0.65) b.z = -0.65 - 0.4 * ((b.x * 7) % 1 + 1) % 1; });
  balls.forEach((b, i) => ballIM.setColorAt(i, C.setHex(b.c)));
  const ballY = (b, t) => { // 落ちて、2回はねて止まる
    const tau = t - b.t0, g = 9.8, tf = Math.sqrt(2 * (b.y0 - b.r) / g);
    if (tau < tf) return b.y0 - 0.5 * g * tau * tau;
    let x = tau - tf, v = g * tf * 0.45;
    for (let k = 0; k < 2; k++) { const tb = 2 * v / g; if (x < tb) return b.r + v * x - 0.5 * g * x * x; x -= tb; v *= 0.4; }
    return b.r;
  };

  // ---- 街（壁が倒れると見える）----
  const city = new THREE.Group(); scene.add(city);
  const rC = rng(303), blds = [];
  const okPos = (x, z) => !(Math.abs(x) < 9 && z > -9.5) && z < 10;
  let tries = 0;
  while (blds.length < 70 && tries++ < 4000) {
    const z = -10 - 42 * rC() ** 0.8, x = (rC() * 2 - 1) * (4 + 0.45 * (-z));
    if (!okPos(x, z)) continue;
    blds.push({ x, z, w: 2.4 + 2.2 * rC(), d: 2.4 + 2 * rC(), h: 7 + 18 * rC() ** 1.3 });
  }
  for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; blds.push({ x: s * (10.5 + 3 * rC()), z: 6 - i * 1.0 - 2 * rC(), w: 2.6 + 1.2 * rC(), d: 2.6 + rC(), h: 5 + 9 * rC() }); }
  const bodyM = M(0x1b2033, { roughness: 0.8 });
  const wins = []; // 窓：{ b, lx, ly, lz, ry }
  blds.forEach((b, bi) => {
    b.g = new THREE.Group(); b.g.position.set(b.x, 0, b.z); city.add(b.g);
    b.g.rotation.y = Math.atan2(-b.x, 14 - b.z) * 0.9; // おおむねカメラを向く
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), bodyM); m.position.y = b.h / 2; b.g.add(m);
    const cols = Math.max(2, Math.floor(b.w / 0.62)), rows = Math.max(3, Math.floor((b.h - 0.6) / 0.8));
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) wins.push({ bi, x: -b.w / 2 + (c + 0.5) * b.w / cols, y: 0.6 + (r + 0.5) * (b.h - 0.6) / rows, z: b.d / 2 + 0.02, sx: b.w / cols * 0.62, sy: (b.h - 0.6) / rows * 0.6 });
    b.dist = Math.hypot(b.x, b.z);
  });
  // 点く順：近いビルから遠いビルへ、同じビルの中は下から上へ
  wins.forEach(w => { w.key = w.y + blds[w.bi].dist * 0.04 + rC() * 0.8; });
  const order = wins.map((w, i) => i).sort((a, b) => wins[a].key - wins[b].key);
  const rank = new Int32Array(wins.length); order.forEach((wi, k) => { rank[wi] = k; });
  const WCOL = [0xffd27a, 0xffd27a, 0xffe9b0, 0xff6ec7, 0x6ee7ff, 0xffb347, 0xa0ff8a];
  const wcol = wins.map((w, i) => new THREE.Color(WCOL[(i * 7 + w.bi) % WCOL.length]).multiplyScalar(1.05));
  const winIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), wins.length);
  winIM.frustumCulled = false; scene.add(winIM);
  const OFFC = new THREE.Color(0x0a0c14);
  const RN = R.length - 1; // 最後の1回（消灯）を除いた押す回数
  const bMat = new THREE.Matrix4(), wMat = new THREE.Matrix4();

  // 跳ねる高さ：連打のたびに着地
  function hop(t) {
    if (t < R[0] || t >= T.off) return 0;
    let i = 0; while (R[i + 1] <= t) i++;
    const u = (t - R[i]) / (R[i + 1] - R[i]);
    return Math.sin(Math.PI * u);
  }

  function update(t) {
    const n = count(t);
    // ---- 手とボタン ----
    const ty = tipY(t);
    hand.position.set(0, ty, 0.05);
    ped.cap.position.y = Math.min(0, ty - CAP_TOP);
    const lp = lastPress(t);
    ped.capM.emissive.setHex(0x5a0000).multiplyScalar(1 + 2.5 * Math.exp(-(t - lp) * 8) * (t >= lp ? 1 : 0));
    // 札がくるりと回る
    ped.sign.rotation.y = Math.PI * sstep(T.flip, T.flipEnd, t);

    // ---- 1. 電球 ----
    const on1 = t >= P[0];
    glass.material.color.copy(on1 ? glassOn : glassOff);
    bulbL.intensity = on1 ? 9 * (0.85 + 0.15 * Math.exp(-(t - P[0]) * 4)) : 0;
    bulb.rotation.z = on1 ? 0.12 * Math.sin(TAU * 0.6 * (t - P[0])) * Math.exp(-(t - P[0]) * 0.3) : 0;
    bulb.scale.setScalar(on1 ? 1 + 0.4 * Math.exp(-(t - P[0]) * 10) : 1);

    // ---- 2. 紙吹雪 ----
    for (let i = 0; i < CN; i++) {
      const c = conf[i], tau = t - P[1] - c.d;
      if (tau < 0) { confIM.setMatrixAt(i, HIDE); continue; }
      if (tau < c.land) {
        const k = tau / c.land;
        Pv.set(lerp(0, c.lx, k) + 0.15 * Math.sin(c.w * tau), 1.5 + c.vy * tau - 0.5 * GC * tau * tau, lerp(0.1, c.lz, k));
        Q.setFromAxisAngle(c.ax, c.w * tau);
      } else {
        Pv.set(c.lx, floorY(c.lx, c.lz, t) + 0.04, c.lz);
        Q.setFromEuler(E.set(-Math.PI / 2, 0, c.ry));
      }
      confIM.setMatrixAt(i, Mx.compose(Pv, Q, Sv.set(1, 1, 1)));
    }
    confIM.instanceMatrix.needsUpdate = true;

    // ---- 3. 花 ----
    for (const f of flowers) { const k = sstep(P[2] + f.d, P[2] + f.d + 0.25, t), pop = 1 + 0.35 * bump(t, P[2] + f.d + 0.3, 0.08); f.g.scale.set(k, k * pop, k); f.g.position.y = floorY(f.g.position.x, f.g.position.z, t); f.head.rotation.z = 0.1 * Math.sin(TAU * 1.3 * t + f.d * 20); }

    // ---- 4. 風船 ----
    for (const b of balloons) {
      const tau = t - P[3] - b.d;
      if (tau < 0) { b.g.scale.setScalar(0); continue; }
      const k = 1 - Math.exp(-tau * 3.2);
      b.g.scale.setScalar(Math.min(1, tau * 8));
      b.g.position.set(b.x + 0.08 * Math.sin(1.7 * t + b.ph), lerp(0.4, b.y1, k) + 0.07 * Math.sin(2.3 * t + b.ph), b.z);
    }

    // ---- 5. ミラーボール ----
    const mk = sstep(P[4], P[4] + 0.35, t);
    mball.position.set(-0.75, lerp(7.5, 3.55, mk) + 0.05 * bump(t, P[4] + 0.4, 0.1), -0.6);
    mbS.rotation.y = t * 1.8;
    for (let i = 0; i < SPN; i++) {
      const s = spots[i];
      if (t < P[4]) { spotIM.setMatrixAt(i, HIDE); continue; }
      const x = (((s.u + 0.12 * (t - P[4])) % 1) - 0.5) * 2 * RX;
      spotIM.setMatrixAt(i, Mx.compose(Pv.set(x, s.v, 0.075), Q.identity(), Sv.setScalar(s.s * (1 + 0.3 * Math.sin(5 * t + i)))));
    }
    spotIM.instanceMatrix.needsUpdate = true;
    discoL.forEach((l, i) => { l.intensity = t >= P[4] ? 4 : 0; const a = t * 1.8 + i * TAU / 3; l.position.set(-0.75 + 1.6 * Math.cos(a), 2.4, -0.6 + 1.6 * Math.sin(a)); });

    // ---- 6. 床の市松が光る、13回目から波打つ ----
    const f6 = t >= P[5];
    for (let i = 0; i < tiles.length; i++) {
      const tl = tiles[i], y = floorY(tl.x, tl.z, t);
      tileIM.setMatrixAt(i, Mx.makeTranslation(tl.x, y - 0.03, tl.z));
      if (!f6) { tileIM.setColorAt(i, C.setHex(tl.k ? 0x2a2a34 : 0x1c1c24)); floorGlow.setMatrixAt(i, HIDE); continue; }
      const ph = Math.floor((t - P[5]) * 2.5);
      const lit = (tl.k + ph) % 2 === 0;
      tileIM.setColorAt(i, C.setHex(lit ? COLS[(Math.round(tl.x / TS + tl.z / TS) + ph + 20) % COLS.length] : 0x14141a));
      floorGlow.setMatrixAt(i, lit ? Mx.compose(Pv.set(tl.x, y + 0.005, tl.z), Q.setFromEuler(E.set(-Math.PI / 2, 0, 0)), Sv.setScalar(1)) : HIDE);
      if (lit) floorGlow.setColorAt(i, C.setHex(COLS[(Math.round(tl.x / TS + tl.z / TS) + ph + 20) % COLS.length]).multiplyScalar(0.55 + 0.45 * Math.exp(-(t - Math.max(P[5], lp)) * 6)));
    }
    tileIM.instanceMatrix.needsUpdate = true; tileIM.instanceColor.needsUpdate = true;
    floorGlow.instanceMatrix.needsUpdate = true; if (floorGlow.instanceColor) floorGlow.instanceColor.needsUpdate = true;

    // ---- 7. 滝 ----
    const fk = sstep(P[6], P[6] + 0.3, t);
    fall.scale.set(1, Math.max(0.001, fk * FH), 1); fall.position.set(FX, FH - fk * FH / 2, 0.08);
    fallTex.offset.y = (t * 1.6) % 1; fallTex.repeat.set(1, Math.max(0.01, fk * 1.3));
    foam.scale.set(fk * (1 + 0.06 * Math.sin(TAU * 4 * t)), 1, fk * 0.5);
    spout.scale.setScalar(t >= P[6] ? 1 : 0); foam.visible = fk > 0.98;

    // ---- 8. 虹 ----
    const rk = sstep(P[7], P[7] + 0.25, t);
    rainbow.scale.setScalar(rk * (1 + 0.15 * bump(t, P[7] + 0.3, 0.08)));

    // ---- 花火 ----
    fws.forEach((f, k) => {
      const tau0 = t - f.t0;
      let light = 0;
      for (let i = 0; i < FPN; i++) {
        const idx = k * FPN + i;
        if (tau0 < 0) { fwIM.setMatrixAt(idx, HIDE); continue; }
        const tau = tau0 % f.per, d = fwDirs[i], rr = d.sp * (1 - Math.exp(-tau * 3.5));
        const s = (1 - tau / f.per) * (tau0 < f.per ? 1.4 : 1);
        Pv.set(f.x + d.d.x * rr, f.y + d.d.y * rr - 0.35 * tau * tau, f.z + d.d.z * rr * 0.6);
        fwIM.setMatrixAt(idx, Mx.compose(Pv, Q.identity(), Sv.setScalar(Math.max(0.001, s))));
        light = Math.exp(-tau * 4);
      }
      fwL[k].position.set(f.x, f.y, f.z + 0.5); fwL[k].intensity = tau0 >= 0 ? 6 * light : 0;
    });
    fwIM.instanceMatrix.needsUpdate = true;

    // ---- 色の玉 ----
    balls.forEach((b, i) => {
      if (t < b.t0) { ballIM.setMatrixAt(i, HIDE); return; }
      ballIM.setMatrixAt(i, Mx.compose(Pv.set(b.x, ballY(b, t) + floorY(b.x, b.z, t), b.z), Q.identity(), Sv.setScalar(b.r)));
    });
    ballIM.instanceMatrix.needsUpdate = true;

    // ---- 壁が四方に倒れる ----
    const wf = clamp((t - T.wall) / (T.wallEnd - T.wall)) ** 2, wa = Math.PI / 2 * wf * (1 - 0.04 * bump(t, T.wallEnd + 0.08, 0.05));
    wBack.rotation.x = -wa; wFront.rotation.x = wa; wL.rotation.z = wa; wR.rotation.z = -wa;
    wL.rotation.y = Math.PI / 2; wR.rotation.y = Math.PI / 2;

    // ---- 街：押すたびに窓が順番につく。ビルが跳ねる ----
    let j = 0; for (const p of R) if (p <= t) j++;
    const lit = t >= T.off ? 0 : Math.round(wins.length * Math.min(1, j / RN));
    const hp = hop(t);
    blds.forEach(b => { const a = 0.25 + 0.25 * ((b.dist * 3) % 1); b.g.position.y = hp * a * 1.2; b.g.scale.set(1 + 0.05 * (1 - hp), 1 - 0.05 * (1 - hp) * (t >= R[0] && t < T.off ? 1 : 0), 1); b.g.updateMatrixWorld(); });
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i], b = blds[w.bi];
      wMat.compose(Pv.set(w.x, w.y, w.z), Q.identity(), Sv.set(w.sx, w.sy, 1));
      winIM.setMatrixAt(i, bMat.multiplyMatrices(b.g.matrixWorld, wMat));
      const on = rank[i] < lit;
      winIM.setColorAt(i, on ? C.copy(wcol[i]).multiplyScalar(1 + 0.6 * Math.exp(-(t - lp) * 10)) : OFFC);
    }
    winIM.instanceMatrix.needsUpdate = true; winIM.instanceColor.needsUpdate = true;
    city.visible = t >= T.wall - 0.1;
    winIM.visible = city.visible;

    // ---- カメラ ----
    const shake = t >= P[8] && t < T.stop ? 0.035 * Math.exp(-(t - lp) * 12) : (t >= R[0] ? 0.03 * hp : 0);
    const p0 = V3(0, 2.55, 6.3 - 0.5 * sstep(0, T.stop, t)), l0 = V3(0, 1.75, 0);
    const p1 = V3(0, 1.3, 3.0), l1 = V3(0, 0.98, 0);
    const p2 = V3(0, 3.0, 6.9), l2 = V3(0, 3.2, -6);
    const pA = V3(0, 2.7, 6.5), lA = V3(0, 2.0, -3);
    let pos, look;
    if (t < T.rapid) { const k = sstep(T.stop + 0.05, T.flip, t); pos = p0.lerp(p1, k); look = l0.lerp(l1, k); }
    else if (t < T.wallEnd) { const k = sstep(T.rapid + 0.05, T.wall, t); pos = p1.lerp(pA, k); look = l1.lerp(lA, k); }
    else { const k = sstep(T.wallEnd, T.wallEnd + 1.0, t); pos = pA.clone().lerp(p2, k); look = lA.clone().lerp(l2, k); pos.z -= 0.4 * sstep(T.wallEnd + 1.0, T.off, t); }
    cam.position.copy(pos).add(V3(shake * Math.sin(97 * t), shake * Math.cos(83 * t), 0)); cam.lookAt(look);
  }
  const samples = t => (t > P[8] - 0.2 && t < T.stop + 0.1) || (t >= T.rapid - 0.15 && t < T.off) ? 16 : 8;
  const bloom = t => t < P[4] ? 0.35 : t < T.rapid ? 0.55 : 0.5;
  return { scene, cam, update, samples, bloom };
}

// ============ 消灯のあと：まっ暗、ボタンだけ赤く光る ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x17181f);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
  const hemi = new THREE.HemisphereLight(0x8090ff, 0x000000, 0); scene.add(hemi);
  const ped = makePedestal(); scene.add(ped.g);
  ped.front.material.emissiveIntensity = 0;
  const red = new THREE.PointLight(0xff2a2a, 0, 6, 1.6); red.position.set(0, 1.9, 0.9); scene.add(red);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), M(0x15151c, { roughness: 0.7 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  function update(t) {
    const g = t < T.glow ? 0 : sstep(T.glow, T.glow + 0.25, t) * (0.85 + 0.15 * Math.sin(TAU * 0.7 * (t - T.glow)));
    ped.capM.emissive.setRGB(0.9 * g + 0.006, 0.02 * g, 0.02 * g);
    red.intensity = 7 * g; hemi.intensity = 0.12 * g;
    const k = sstep(T.glow, DUR, t);
    cam.position.set(0, 1.75 - 0.1 * k, 4.6 - 0.7 * k); cam.lookAt(0, 0.85, 0);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.9 };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), end = buildEnd(stage);
  function frame(t) {
    stage.draw(t < T.off ? main : end, t, FPS);
    ui.title(t, '<b>押すな</b>のボタンを<br>押し続ける', { from: 0, to: T.titleEnd });
    if (t >= T.titleEnd && t < T.off) ui.counter(t, { num: String(count(t)), unit: '回目', popAt: lastPress(t), color: t >= T.stop ? '#ff4d6a' : '#ffe033' });
  }
  return { frame };
}
