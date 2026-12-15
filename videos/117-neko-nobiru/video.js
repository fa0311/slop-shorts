// 117 もしも猫が、なでるたびに2倍のびたら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump, clamp, lerp, sstep } from '../../lib/util.js';
import { makeCat, polyPath, stripeTex, FUR, STRIPE } from './cat.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも猫が、なでるたびに2倍のびたら', duration: TL.DUR, fps: TL.FPS };
const { FPS, NADE, CUT, EV } = TL;
const ns = TL.nSmooth;
// 区切りごとの値を n でなめらかにつなぐ（keys = [[n, 値...], ...]）
function keyed(keys, n) {
  if (n <= keys[0][0]) return keys[0].slice(1);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (n <= b[0]) { const k = sstep(0, 1, (n - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => lerp(v, b[j + 1], k)); }
  }
  return keys[keys.length - 1].slice(1);
}
// なでる手の動き（なでた時刻の直前 0.3秒で1往復）
function strokeAt(t) {
  let v = 0;
  for (let n = 1; n <= TL.N_MAX; n++) { const k = (t - (NADE[n] - 0.32)) / 0.32; if (k > 0 && k < 1) v = Math.max(v, Math.sin(Math.PI * k)); }
  return v;
}
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
function boxAt(w, h, d, col, x, y, z, parent, o = {}) { const b = mesh(new THREE.BoxGeometry(w, h, d), M(col, o)); b.position.set(x, y, z); parent.add(b); return b; }

// ============ ワイプ（ひざの上の猫の顔）。カメラに付ける ============
const WIPE_PX = { x: 860, y: 1150, r: 175 };
function makeWipe(cam, tex) {
  const g = new THREE.Group(), d = cam.near * 4;
  const hh = d * Math.tan(cam.fov * Math.PI / 360), hw = hh * W / H, rad = WIPE_PX.r / (H / 2) * hh;
  g.position.set((WIPE_PX.x / (W / 2) - 1) * hw, (1 - WIPE_PX.y / (H / 2)) * hh, -d);
  const mk = (geo, mat, o) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = 900 + o; m.layers.set(1); g.add(m); return m; };
  const flat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, toneMapped: false });
  mk(new THREE.CircleGeometry(rad * 1.12, 64), flat(0x111111), 0);
  mk(new THREE.CircleGeometry(rad * 1.06, 64), flat(0xffffff), 1);
  mk(new THREE.CircleGeometry(rad, 64), new THREE.MeshBasicMaterial({ map: tex, depthTest: false, depthWrite: false }), 2);
  cam.layers.enable(1); cam.add(g);
  return g;
}

// ============ 場面A・F: 部屋 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a2230);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 300); scene.add(cam);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [6, 16, 12], range: 20, env: 0.35 });
  const lamp = new THREE.PointLight(0xffc27a, 10, 18); lamp.position.set(1.5, 4, 3); scene.add(lamp);
  const floorT = canvasTex(512, 512, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b98a5a' : '#c69766'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(80,50,20,.45)'; g.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [14, 14]);
  const floor = mesh(new THREE.PlaneGeometry(80, 80), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const rug = mesh(new THREE.CircleGeometry(2.6, 48), M(0x5d7fb0, { roughness: 1 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(-1.5, 0.01, 2.6); rug.scale.set(1.5, 1, 1); rug.receiveShadow = true; scene.add(rug);
  // 壁（奥 z=-0.85、左 x=-9.4。窓とドアの穴）
  const wallC = 0xe9dcc6, WH = 3.8;
  boxAt(9.4, WH, 0.3, wallC, -4.7, WH / 2, -1.0, scene);           // 窓より左
  boxAt(2.6, WH, 0.3, wallC, 3.5, WH / 2, -1.0, scene);            // 窓より右
  boxAt(2.2, 1.85, 0.3, wallC, 1.1, 0.925, -1.0, scene);           // 窓の下
  boxAt(2.2, 0.45, 0.3, wallC, 1.1, 3.575, -1.0, scene);           // 窓の上
  const sky = mesh(new THREE.PlaneGeometry(4, 3), glowM(0x9fd4ff, 1.1), false); sky.position.set(1.1, 2.6, -1.6); scene.add(sky);
  for (const [w, h, x, y] of [[2.3, 0.1, 1.1, 1.85], [2.3, 0.1, 1.1, 3.35], [0.1, 1.6, 0.0, 2.6], [0.1, 1.6, 2.2, 2.6], [0.08, 1.5, 1.1, 2.6]]) boxAt(w, h, 0.36, 0xffffff, x, y, -0.95, scene);
  // 左の壁とドア（z 1.0〜2.8 が開いている）
  boxAt(0.3, WH, 1.85, wallC, -9.4, WH / 2, -0.07, scene);
  boxAt(0.3, WH, 3.2, wallC, -9.4, WH / 2, 4.4, scene);
  boxAt(0.3, 1.1, 1.8, wallC, -9.4, 3.25, 1.9, scene);
  // ろうか（x -12.6〜-9.4、奥へのびる）
  boxAt(0.3, WH, 36, 0xd8cbb2, -9.4, WH / 2, -19, scene);
  boxAt(0.3, WH, 42, 0xd8cbb2, -12.8, WH / 2, -15, scene);
  const runner = mesh(new THREE.PlaneGeometry(1.6, 40), M(0x8a3b3b, { roughness: 1 }), false); runner.rotation.x = -Math.PI / 2; runner.position.set(-11.1, 0.012, -16); runner.receiveShadow = true; scene.add(runner);
  // ソファ（座面の上 y=1.02）
  const sofaC = 0x3f7f73;
  boxAt(6.0, 0.6, 1.5, sofaC, 0, 0.72, 0.05, scene, { roughness: 0.9 });
  boxAt(6.8, 0.5, 1.5, 0x2f5f56, 0, 0.25, 0.05, scene);
  boxAt(6.8, 1.6, 0.4, sofaC, 0, 1.75, -0.6, scene, { roughness: 0.9 });
  for (const x of [-3.2, 3.2]) boxAt(0.45, 1.05, 1.5, sofaC, x, 1.0, 0.05, scene, { roughness: 0.9 });
  // 小物
  const plant = new THREE.Group(); plant.position.set(4.2, 0, 0.0); scene.add(plant);
  boxAt(0.7, 0.8, 0.7, 0xc8643c, 0, 0.4, 0, plant);
  for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(0.45, 12, 8), M(0x3f9a4a)); l.position.set(Math.sin(i * 2.4) * 0.35, 1.2 + i * 0.18, Math.cos(i * 2.4) * 0.35); plant.add(l); }
  const tv = boxAt(2.4, 1.4, 0.15, 0x1b1d22, -5.5, 2.4, -0.8, scene);
  boxAt(2.6, 0.9, 0.7, 0x8a6a4a, -5.5, 0.45, -0.4, scene);

  // 飼い主
  const owner = makeFigure({ shirt: 0x5b8def }); owner.stool.visible = false; owner.g.position.set(0, 0.05, 0.0); scene.add(owner.g);
  const pantsM = M(0x3a4458);
  for (const x of [-0.24, 0.24]) {
    const th = mesh(new THREE.CapsuleGeometry(0.21, 0.8, 6, 12), pantsM); th.rotation.x = Math.PI / 2; th.position.set(x, 1.12, 0.45); owner.g.add(th);
    const sh = mesh(new THREE.CapsuleGeometry(0.19, 0.8, 6, 12), pantsM); sh.position.set(x, 0.55, 0.95); owner.g.add(sh);
  }
  owner.armR.scale.set(1, 0.85, 1);

  // 猫（首はひざの上）
  const r = 0.33;
  const cat = makeCat({ r, max: 420 }); scene.add(cat.g);
  const path = polyPath([[0.5, 1.62, 0.62], [-0.3, 1.62, 0.62], [-0.8, 1.48, 0.55], [-1.3, 1.36, 0.4], [-2.6, 1.36, 0.3], [-3.15, 1.86, 0.3], [-3.6, 1.6, 0.35], [-3.9, 0.7, 0.5], [-4.3, 0.33, 0.8],
    [-6.5, 0.33, 1.2], [-8.4, 0.33, 1.8], [-9.6, 0.33, 1.9], [-10.8, 0.33, 1.6], [-11.1, 0.33, 0.4], [-11.1, 0.33, -10], [-11.1, 0.33, -34]], 900);
  const Lroom = n => 0.8 * 2 ** n;

  // 落ちで窓から入ってくるしっぽ
  const tr = 0.12, tail = new THREE.InstancedMesh(new THREE.SphereGeometry(tr, 14, 10), M(0xffffff, { roughness: 0.85 }), 120);
  tail.frustumCulled = false; tail.castShadow = true; scene.add(tail);
  const tailCurve = new THREE.CatmullRomCurve3([V3(1.4, 3.0, -3.5), V3(1.35, 2.9, -1.0), V3(1.4, 2.8, 0.3), V3(1.45, 2.4, 1.1), V3(1.38, 1.85, 1.3), V3(1.12, 1.58, 1.35)]);
  const tailLen = tailCurve.getLength(), tip = mesh(new THREE.SphereGeometry(tr * 1.05, 14, 10), M(STRIPE, { roughness: 0.85 })); scene.add(tip);
  const cA = new THREE.Color(FUR), cB = new THREE.Color(STRIPE), D = new THREE.Object3D(), Pt = V3();

  // ワイプ用のカメラ
  const faceCam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  const faceRT = new THREE.WebGLRenderTarget(512, 512, { samples: 4, type: THREE.HalfFloatType });
  const wipe = makeWipe(cam, faceRT.texture);

  const look = V3();
  function update(t) {
    const n = ns(t), fall = t >= CUT.fall;
    // 飼い主：なでる
    const st = fall ? 0 : strokeAt(t);
    owner.armR.rotation.set(-1.25 - 0.15 * st, 0, 0.15 - 0.55 * st);
    owner.armL.rotation.set(-0.35, 0, -0.15);
    owner.head.rotation.set(0.45, 0.1, 0);
    owner.inner.rotation.x = 0.08;
    // 猫
    const purr = fall ? 0 : 0.012 * Math.sin(t * 2 * Math.PI * 9);
    let open = 0, round = 0, paw = 0, yaw = -0.95, pitch = -0.1;
    const headOff = V3(0, purr, 0);
    if (fall) {
      open = sstep(CUT.eyeOpen, CUT.eyeOpen + 0.15, t); round = sstep(CUT.round, CUT.round + 0.12, t);
      paw = bump(t, CUT.pashi, 0.12) * (t < CUT.pashi ? 1 : 1) ;
      paw = t < CUT.pashi ? sstep(CUT.pashi - 0.25, CUT.pashi, t) : 1 - sstep(CUT.pashi + 0.1, CUT.pashi + 0.35, t);
      pitch = -0.1 - 0.35 * sstep(CUT.tailStop - 0.4, CUT.tailStop, t);
      const ch = sstep(CUT.chase, CUT.chase + 0.5, t);
      yaw = -0.95 + 0.5 * sstep(CUT.round, CUT.round + 0.2, t) - 1.8 * ch;
      headOff.set(0.25 * ch, 0.35 * ch, 0.2 * ch);
    }
    cat.set(path, Math.min(Lroom(n), path.total - 0.5), { t, yaw, pitch, open, round, paw, headOff });
    // しっぽ（落ち）
    let prog = 0, flick = 0;
    if (fall) {
      prog = sstep(CUT.tailIn, CUT.tailStop, t) * (1 - sstep(CUT.chase, CUT.chase + 0.5, t));
      flick = bump(t, CUT.twitch + 0.08, 0.07) - 0.6 * bump(t, CUT.twitch + 0.22, 0.06);
    }
    const NT = tail.count, len = tailLen * prog;
    for (let i = 0; i < NT; i++) {
      const s = len - i * tr * 0.55;
      if (prog <= 0 || s < 0) { D.position.set(0, -100, 0); D.scale.setScalar(0); }
      else {
        tailCurve.getPointAt(clamp(s / tailLen, 0, 1), D.position);
        const w = clamp(1 - i / 9); D.position.x += 0.35 * flick * w * w; D.position.y += 0.18 * flick * w * w;
        D.scale.setScalar(1);
      }
      D.updateMatrix(); tail.setMatrixAt(i, D.matrix); tail.setColorAt(i, i % 5 < 2 ? cB : cA);
    }
    tail.instanceMatrix.needsUpdate = true; tail.instanceColor.needsUpdate = true;
    if (prog > 0) { tailCurve.getPointAt(clamp(len / tailLen, 0, 1), tip.position); tip.position.x += 0.35 * flick; tip.position.y += 0.18 * flick; tip.visible = true; } else tip.visible = false;
    // カメラ
    if (!fall) {
      const [px, py, pz, lx, ly, lz] = keyed([[0, 1.5, 2.7, 5.0, 0.35, 1.65, 0.45], [1, 1.1, 2.9, 5.6, 0.05, 1.6, 0.4], [2, 0.2, 3.6, 6.6, -0.9, 1.4, 0.4], [3, -1.6, 5.8, 9.8, -2.4, 1.0, 0.4], [4, -3.6, 10, 14, -5.0, 0.5, -0.4], [5, -5.0, 19, 15.5, -7.2, 0, -5.5]], n);
      const z0 = 1 + 0.03 * sstep(0, 1.8, t);
      cam.position.set(px, py, pz).sub(look.set(lx, ly, lz)).multiplyScalar(1 / z0).add(look); cam.lookAt(look);
    } else {
      const z = sstep(CUT.fall, CUT.round, t);
      cam.position.set(lerp(1.55, 1.3, z), lerp(2.35, 2.25, z), lerp(4.1, 3.5, z)); cam.lookAt(0.75, lerp(2.15, 2.05, z), 0.45);
    }
    // ワイプ
    wipe.visible = t >= TL.WIPE.from && t < TL.WIPE.to;
    faceCam.position.set(1.55, 2.15, 2.3); faceCam.lookAt(0.6, 1.8, 0.6);
  }
  function renderFace() {
    const rd = stage.renderer, prev = rd.getRenderTarget();
    rd.setRenderTarget(faceRT); rd.render(scene, faceCam); rd.setRenderTarget(prev);
  }
  function updateAll(t) { update(t); if (t >= TL.WIPE.from && t < TL.WIPE.to) renderFace(); }
  const anchors = { cat: () => cat.head.g.getWorldPosition(V3()).add(V3(-0.3, 0.6, 0)) };
  return { scene, cam, update: updateAll, updateOnly: update, renderFace, faceTex: faceRT.texture, samples: t => (t >= CUT.fall ? 1 : 6), bloom: () => 0.15, anchors };
}

// ============ 場面B: 家の前の道 ============
function buildStreet(stage, room) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 600); scene.add(cam);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [30, 60, 25], range: 60, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(800, 800), M(0x86c06c, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const strip = (w, d, col, z, y = 0.02) => { const m = mesh(new THREE.PlaneGeometry(w, d), M(col, { roughness: 0.95 }), false); m.rotation.x = -Math.PI / 2; m.position.set(0, y, z); m.receiveShadow = true; scene.add(m); return m; };
  strip(400, 3, 0xc9c3b8, -14.5); strip(400, 8, 0x4d5260, -20); strip(400, 3, 0xc9c3b8, -25.5);
  const lineT = canvasTex(256, 32, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 10, w * 0.55, 12); });
  const cl = mesh(new THREE.PlaneGeometry(400, 0.3), new THREE.MeshStandardMaterial({ map: (lineT.repeat.set(100, 1), lineT), transparent: true }), false); cl.rotation.x = -Math.PI / 2; cl.position.set(0, 0.03, -20); scene.add(cl);
  // 家（正面 z=0、ドア x=0）
  const house = new THREE.Group(); scene.add(house);
  boxAt(12, 5, 8, 0xf2e6d0, 0, 2.5, 4, house);
  const roof = mesh(new THREE.CylinderGeometry(5.2, 5.2, 13, 3), M(0x9c3b30)); roof.rotation.set(0, 0, Math.PI / 2); roof.rotation.y = Math.PI / 2; roof.rotation.order = 'YXZ'; roof.rotation.set(Math.PI / 2, Math.PI / 2, 0); roof.scale.set(1, 1, 0.55); roof.position.set(0, 6.3, 4); house.add(roof);
  boxAt(1.6, 2.8, 0.1, 0x3a2a1f, 0, 1.4, -0.02, house);
  for (const x of [-3.8, 3.8]) { boxAt(2.2, 1.6, 0.1, 0x8fc6ea, x, 2.9, -0.03, house); }
  // へいと門
  for (const sd of [-1, 1]) boxAt(10, 1.2, 0.4, 0xbfb6a8, sd * 7, 0.6, -12.6, scene);
  // 木
  for (const [x, z] of [[-8, -6], [8, -4], [-14, -32], [12, -36], [-6, -45]]) { boxAt(0.6, 2.5, 0.6, 0x7a5232, x, 1.25, z, scene); const c = mesh(new THREE.SphereGeometry(2.2, 14, 10), M(0x3f9a4a)); c.position.set(x, 3.6, z); scene.add(c); }
  // 道の向こうの家
  for (const [x, z, c] of [[-16, -34, 0xdfe7f2], [16, -34, 0xf2d9c4], [-30, -36, 0xe7f2d9], [30, -33, 0xf2f0c4]]) { boxAt(9, 5, 7, c, x, 2.5, z, scene); }

  // 猫
  const r = 0.36, cat = makeCat({ r, max: 700 }); scene.add(cat.g);
  const path = polyPath([[0, r, 3], [0, r, -0.5], [-1.2, r, -4], [1.0, r, -8], [0, r, -12.6], [0, r, -16], [0.5, r, -24], [1.5, r, -32], [-2, r, -48], [2, r, -70], [0, r, -110]], 1200);
  const Lst = n => 5 * 2 ** (n - 6);

  // 車（2台）
  const mkCar = col => {
    const c = new THREE.Group(); scene.add(c);
    boxAt(4.4, 1.1, 2.0, col, 0, 0.85, 0, c); boxAt(2.4, 0.9, 1.8, col, -0.2, 1.8, 0, c);
    boxAt(2.45, 0.6, 1.85, 0x223344, -0.2, 1.85, 0, c, { roughness: 0.2 });
    for (const [x, z] of [[1.4, 1], [1.4, -1], [-1.4, 1], [-1.4, -1]]) { const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), M(0x1a1a1a)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.42, z); c.add(w); }
    return c;
  };
  const car1 = mkCar(0xe5484d), car2 = mkCar(0x2f7df6);
  // 小学生の列
  const kids = Array.from({ length: 6 }, (_, i) => {
    const f = makeFigure({ shirt: [0xf5f5f5, 0xffb3c6, 0xa8d8ff][i % 3], cap: 0xffd400, standing: true }); f.g.scale.setScalar(0.72); scene.add(f.g);
    const bag = mesh(new THREE.BoxGeometry(0.75, 0.85, 0.45), M(i % 2 ? 0x222222 : 0xc0262d, { roughness: 0.5 })); bag.position.set(0, 1.65, -0.62); f.inner.add(bag);
    return f;
  });
  const KX0 = -1.2, KSP = 1.6, KV = 3.4;

  const wipe = makeWipe(cam, room.faceTex), look = V3();
  function update(t) {
    const n = ns(t);
    cat.set(path, Lst(n), { t, sLo: 2.5 });
    // 車：減速して猫の手前で止まる
    const c1 = Math.max(0, EV.carStop - t), c2 = Math.max(0, EV.carStop + 0.3 - t);
    car1.position.set(2.9 + 26 * c1 * c1 + 0, 0, -18); car1.rotation.set(0, Math.PI, 0.03 * bump(t, EV.carStop, 0.12));
    car2.position.set(-3.1 - 26 * c2 * c2, 0, -22); car2.rotation.set(0, 0, -0.03 * bump(t, EV.carStop + 0.3, 0.12));
    // 小学生：歩道を歩き、猫をまたぐ
    kids.forEach((f, i) => {
      const x = KX0 - i * KSP + KV * Math.max(0, t - EV.kids);
      const cx = path.pts[0] && 0; // 猫は歩道を x≈0 で横切る
      const hop = Math.max(0, 1 - ((x - cx) / 1.1) ** 2);
      f.g.position.set(x, 0.85 * hop + 0.06 * Math.abs(Math.sin((t - EV.kids) * 9 + i)) * (t > EV.kids ? 1 : 0), -14.5);
      f.g.rotation.y = Math.PI / 2; f.inner.rotation.x = 0.15 * hop;
      f.armR.rotation.x = 0.5 * Math.sin((t - EV.kids) * 9 + i) * (t > EV.kids ? 1 : 0); f.armL.rotation.x = -f.armR.rotation.x;
      f.head.rotation.x = 0.25 * hop;
    });
    const [px, py, pz, lx, ly, lz] = keyed([[5.5, 6, 6.5, -11, 0, 1.0, -1.5], [7, 8, 9, -17, 0, 0.5, -5], [8, 11, 12, -26, 0, 0, -11], [9, 12, 13, -31, 0, 0, -15.5], [10, 10, 11, -30, 0, 0, -16]], n);
    const z0 = 1 + 0.04 * sstep(EV.kids, CUT.cross, t);
    cam.position.set(px, py, pz).sub(look.set(lx, ly, lz)).multiplyScalar(1 / z0).add(look); cam.lookAt(look);
    wipe.visible = true;
    room.updateOnly(t); room.renderFace();
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.15 };
}

// ============ 場面C: 踏切 ============
function buildCross(stage, room) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa8d8f5);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 600); scene.add(cam);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [25, 50, 30], range: 45, env: 0.3, size: 4096 });
  const grass = mesh(new THREE.PlaneGeometry(800, 800), M(0x8cbf6a, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const road = mesh(new THREE.PlaneGeometry(7, 400), M(0x4d5260, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  const ballast = mesh(new THREE.PlaneGeometry(400, 4.2), M(0x8a7d6e, { roughness: 1 }), false); ballast.rotation.x = -Math.PI / 2; ballast.position.y = 0.04; ballast.receiveShadow = true; scene.add(ballast);
  const sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.15, 3.0), M(0x6b5640), 220), D = new THREE.Object3D();
  for (let i = 0; i < 220; i++) { D.position.set(-110 + i * 1.0, 0.1, 0); D.updateMatrix(); sl.setMatrixAt(i, D.matrix); } sl.receiveShadow = true; scene.add(sl);
  for (const z of [-0.75, 0.75]) boxAt(400, 0.18, 0.14, 0xb8bcc4, 0, 0.26, z, scene, { metalness: 0.7, roughness: 0.3 });
  boxAt(7, 0.1, 3.2, 0x2f2f33, 0, 0.2, 0, scene);
  // 遮断機と警報機
  const arms = [], lamps = [];
  const armT = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#111' : '#ffd400'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  for (const [x, z, sd] of [[-4.3, 2.6, 1], [4.3, -2.6, -1]]) {
    boxAt(0.25, 3.4, 0.25, 0xdddddd, x, 1.7, z, scene);
    const xb = canvasTex(128, 128, (g, w, h) => { g.translate(w / 2, h / 2); for (const a of [0.7, -0.7]) { g.save(); g.rotate(a); g.fillStyle = '#111'; g.fillRect(-62, -14, 124, 28); g.fillStyle = '#ffd400'; g.fillRect(-58, -10, 116, 20); g.restore(); } });
    const sign = mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshStandardMaterial({ map: xb, transparent: true, side: THREE.DoubleSide }), false); sign.position.set(x, 3.5, z + 0.15); scene.add(sign);
    for (const dx of [-0.42, 0.42]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), new THREE.MeshBasicMaterial({ color: 0x400000 })); l.position.set(x + dx, 2.7, z + 0.2); scene.add(l); lamps.push(l); }
    const piv = new THREE.Group(); piv.position.set(x, 1.1, z + 0.3 * sd); scene.add(piv);
    const arm = mesh(new THREE.BoxGeometry(5.2, 0.16, 0.16), M(0xffffff, { map: armT })); arm.position.x = 2.6 * -Math.sign(x); piv.add(arm); arms.push({ piv, sx: -Math.sign(x) });
  }
  // 電車
  const train = new THREE.Group(); scene.add(train);
  const carT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#e8eaee'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f8a4c'; g.fillRect(0, h * 0.72, w, h * 0.1); g.fillStyle = '#2b3a4a'; for (let i = 0; i < 6; i++) g.fillRect(20 + i * 82, h * 0.2, 56, h * 0.36); });
  for (let k = 0; k < 3; k++) { const b = mesh(new THREE.BoxGeometry(14, 3.4, 2.9), [M(0xe8eaee), M(0xe8eaee), M(0xdfe2e7), M(0x9aa0a8), M(0xffffff, { map: carT }), M(0xffffff, { map: carT })]); b.position.set(7.2 + k * 14.4, 2.15, 0); train.add(b); }
  const faceT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#e8eaee'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2a36'; g.fillRect(20, 30, w - 40, 90); g.fillStyle = '#1f8a4c'; g.fillRect(0, 180, w, 26); });
  const face = mesh(new THREE.PlaneGeometry(2.9, 3.4), M(0xffffff, { map: faceT }), false); face.rotation.y = -Math.PI / 2; face.position.set(0.18, 2.15, 0); train.add(face);
  for (const z of [-0.9, 0.9]) { const hl = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), glowM(0xfff2c0, 3)); hl.rotation.y = -Math.PI / 2; hl.position.set(0.16, 1.0, z); train.add(hl); }
  // 駅員
  const staff = makeFigure({ shirt: 0x1f2f5a, cap: 0x1f2f5a, standing: true }); staff.g.position.set(-3.0, 0, -3.4); staff.g.rotation.y = -0.2; scene.add(staff.g);
  // 遠くの家
  const hr = rng(5);
  for (let i = 0; i < 16; i++) { const x = (hr() - 0.5) * 120, z = -20 - hr() * 60; if (Math.abs(x) < 8) continue; boxAt(6 + hr() * 4, 3 + hr() * 5, 6, [0xf2e6d0, 0xdfe7f2, 0xf2d9c4, 0xe7f2d9][i % 4], x, 2.5, z, scene); }

  // 猫（道に沿って踏切を横切る。頭は手前のずっと先）
  const r = 0.42, cat = makeCat({ r, max: 700 }); scene.add(cat.g);
  const path = { at(s, P, T, U) { P.set(0.6, r + 0.2, 1000 - s); if (T) T.set(0, 0, -1); if (U) U.set(0, 1, 0); } };
  const Lc = n => 1150 * 2 ** (n - 11);

  const wipe = makeWipe(cam, room.faceTex);
  function update(t) {
    const n = ns(t);
    cat.set(path, Lc(n), { t, sLo: 1000 - 70, sHi: 1000 + 70, pat: 8, dark: 4 });
    const down = sstep(CUT.cross, CUT.cross + 0.7, t);
    arms.forEach(a => { a.piv.rotation.z = a.sx * (1 - down) * 1.35; });
    const on = Math.floor((t - CUT.cross) * 4) % 2;
    lamps.forEach((l, i) => l.material.color.setHex((i % 2) === on ? 0xff2a1a : 0x400000).multiplyScalar((i % 2) === on ? 3 : 1));
    const c = Math.max(0, EV.trainStop - t); train.position.set(5.2 + 55 * c * c, 0, 0);
    const bow = sstep(EV.bow, EV.bow + 0.35, t);
    staff.inner.rotation.x = 0.75 * bow; staff.head.rotation.x = 0.2 * bow;
    staff.armR.rotation.set(0, 0, 0.1); staff.armL.rotation.set(0, 0, -0.1);
    const z0 = sstep(CUT.cross, CUT.map, t);
    cam.position.set(lerp(-7, -8.5, z0), lerp(9, 11, z0), lerp(17, 20, z0)); cam.lookAt(1.5, 0.5, -1.5);
    wipe.visible = true;
    room.updateOnly(t); room.renderFace();
  }
  return { scene, cam, update, samples: t => 10, bloom: () => 0.25 };
}

// ============ 場面D: 地図 ============
function buildMap(stage, room) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 3000); scene.add(cam);
  lights(scene, stage, { amb: 0.5, sun: 2.0, pos: [120, 70, 40], range: 160, env: 0.3, size: 4096 });
  const peaks = [[-25, 15, 26, 16], [15, -25, 30, 18], [35, -70, 22, 14], [-45, -40, 18, 14], [50, 30, 16, 12], [-10, -95, 20, 13]];
  const island = (x, z) => { const a = Math.atan2(z, x), rr = 105 + 14 * Math.sin(3 * a) + 9 * Math.sin(5 * a + 1) + 6 * Math.sin(9 * a + 2); return rr - Math.hypot(x * 1.15, z * 0.8); };
  const Hh = (x, z) => { let h = 0; for (const [px, pz, ph, pw] of peaks) h += ph * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (pw * pw)); const isl = island(x, z); return isl < 0 ? -1 : h * clamp(isl / 20) + 0.6 * clamp(isl / 5); };
  const SZ = 300, seeds = []; const sr = rng(17); for (let i = 0; i < 16; i++) seeds.push([(sr() - 0.5) * 220, (sr() - 0.5) * 260]);
  const pal = ['#a8d8a0', '#f2e39a', '#f5c2a6', '#c9b8e8', '#a8d4e8', '#f0b8c8', '#d8e8a0', '#f5d3a6'];
  const cell = (x, z) => { let b = 0, bd = 1e9, b2 = 1e9; seeds.forEach(([sx, sz], i) => { const d = (x - sx) ** 2 + (z - sz) ** 2; if (d < bd) { b2 = bd; bd = d; b = i; } else if (d < b2) b2 = d; }); return [b, Math.sqrt(b2) - Math.sqrt(bd)]; };
  const mapT = canvasTex(1024, 1024, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const x = (px / w - 0.5) * SZ, z = (py / h - 0.5) * SZ, isl = island(x, z), o = (py * w + px) * 4;
      let c;
      if (isl < 0) c = [70, 140, 210];
      else {
        const [i, gap] = cell(x, z), hx = Hh(x, z);
        const base = pal[i % pal.length]; c = [parseInt(base.slice(1, 3), 16), parseInt(base.slice(3, 5), 16), parseInt(base.slice(5, 7), 16)];
        const m = clamp(hx / 18); c = c.map((v, j) => lerp(v, [150, 120, 90][j], m * 0.55));
        if (hx > 17) c = [245, 245, 250];
        if (gap < 1.0) c = [255, 255, 255];
        if (isl < 1.5) c = [240, 230, 190];
      }
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  const geo = new THREE.PlaneGeometry(SZ, SZ, 220, 220); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(-0.3, Hh(pos.getX(i), pos.getZ(i)))); geo.computeVertexNormals();
  const land = mesh(geo, M(0xffffff, { map: mapT, roughness: 0.95 }), false); land.receiveShadow = true; scene.add(land);
  const sea = mesh(new THREE.PlaneGeometry(4000, 4000), M(0x4a8fd6, { roughness: 0.6 }), false); sea.rotation.x = -Math.PI / 2; sea.position.y = -0.05; scene.add(sea);
  // 家（出発点）
  const home = new THREE.Group(); home.position.set(-55, Hh(-55, 75), 75); scene.add(home);
  boxAt(7, 4.5, 6, 0xf2e6d0, 0, 2.25, 0, home); const hroof = mesh(new THREE.ConeGeometry(5.6, 3, 4), M(0x9c3b30)); hroof.position.y = 6; hroof.rotation.y = Math.PI / 4; home.add(hroof);

  const r = 3.4, cat = makeCat({ r, max: 500, headK: 2.0 }); scene.add(cat.g);
  const way = [[-49, 0, 75], [-38, 0, 55], [-30, 0, 30], [-25, 0, 14], [-10, 0, -2], [12, 0, -22], [18, 0, -45], [34, 0, -68], [20, 0, -92], [-8, 0, -112], [-40, 0, -120]];
  const flat = polyPath(way, 1500);
  const pts = flat.pts.map(p => [p.x, Math.max(0, Hh(p.x, p.z)) + r * 0.9, p.z]);
  const path = polyPath(pts, 1500);
  const Lm = n => 12 * 2 ** (n - 16);

  const wipe = makeWipe(cam, room.faceTex), look = V3(), hp = V3(), tp = V3();
  function update(t) {
    const n = ns(t);
    cat.set(path, Math.min(Lm(n), path.total - 1), { t, yaw: 0.6, pitch: -0.2 });
    path.at(0, hp); path.at(Math.min(Lm(n), path.total - 1), tp);
    const span = hp.distanceTo(tp), d = Math.max(110, 1.55 * span + 40);
    const z0 = 1 + 0.04 * sstep(TL.NADE[20] + 0.4, CUT.space, t);
    look.lerpVectors(hp, tp, 0.42).setY(0); look.x += 0.03 * d;
    cam.position.set(look.x - 0.1 * d, 0.78 * d / z0, look.z + 0.62 * d / z0); cam.lookAt(look);
    wipe.visible = true;
    room.updateOnly(t); room.renderFace();
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.15 };
}

// ============ 場面E・G: 宇宙 ============
function buildSpace(stage, room) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 6000); scene.add(cam);
  const sunDir = V3(0.4, 0.55, 0.75).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.55)); const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  const tilt = new THREE.Group(); tilt.rotation.set(0.42, 0, 0.18); scene.add(tilt);
  const earth = makeEarth(sunDir); tilt.add(earth.g);
  const r = 0.62, Rr = 10 + r * 0.8, cat = makeCat({ r, max: 700, headK: 1.7, shadow: false }); tilt.add(cat.g);
  const L27 = TAU * Rr - 2.6, Ls = n => L27 * 2 ** (n - 27);
  const A0 = Math.PI / 2 + 0.75; // 頭の位置（手前の左）
  let a0 = A0;
  const path = { at(s, P, T, U) { const a = a0 - s / Rr; P.set(Rr * Math.cos(a), 0, Rr * Math.sin(a)); if (T) T.set(Math.sin(a), 0, -Math.cos(a)); if (U) U.set(Math.cos(a), 0, Math.sin(a)); } };
  const wipe = makeWipe(cam, room.faceTex);
  const headW = V3(), look = V3();
  function update(t) {
    const end = t >= CUT.ring, n = end ? 27 : ns(t);
    const tau = t - CUT.ring;
    a0 = A0 + (end ? TAU * (0.35 * tau + 0.22 * tau * tau) : 0);
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = 0.6;
    cat.set(path, Ls(n), { t, yaw: 1.1, pitch: 0.1, open: end ? 1 : 0, round: end ? 1 : 0, headOff: null });
    // カメラ：頭の近くから地球全体へ
    path.at(0, headW); tilt.localToWorld(headW);
    const DIR = V3(0.1, 0.5, 1).normalize();
    let d = 14 * 2 ** (0.42 * (n - 21)), k = clamp((d - 14) / (80 - 14));
    if (end) { d = 60; k = 1; }
    look.copy(headW).multiplyScalar(1 - k);
    const z0 = t > TL.NADE[27] && !end ? 1 + 0.05 * sstep(TL.NADE[27], CUT.fall, t) : 1;
    cam.position.copy(look).addScaledVector(DIR, d / z0); cam.lookAt(look);
    wipe.visible = t < TL.WIPE.to;
    if (wipe.visible) { room.updateOnly(t); room.renderFace(); }
  }
  return { scene, cam, update, samples: t => (t >= CUT.ring ? 1 : 6), bloom: () => 0.3 };
}

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), street = buildStreet(stage, room), cross = buildCross(stage, room), map = buildMap(stage, room), space = buildSpace(stage, room);
  const pick = t => (t < CUT.street ? room : t < CUT.cross ? street : t < CUT.map ? cross : t < CUT.space ? map : t < CUT.fall ? space : t < CUT.ring ? room : space);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, TL.TITLE, { from: 0, to: 1.7 });
    ui.header(t, TL.HEADER, { from: 1.45, to: CUT.quiet });
    if (t >= NADE[1] - 0.1 && t < CUT.quiet) {
      const n = Math.max(1, TL.nAt(t)), lp = TL.lenParts(n);
      ui.counter(t, { pill: n + 'なで', label: '長さ', num: lp.num, unit: lp.unit, color: n >= 27 ? '#fff' : n >= 10 ? '#ff7a3c' : '#ffe033', popAt: NADE[n] });
    }
    ui.stamp(t, TL.STAMPS);
    if (sc === room) ui.bubble(t, TL.BUB_CAT, room.anchors.cat(), room.cam, 0);
    ui.flash(t, CUT.street, { pre: 0.12, post: 0.25 }); ui.flash(t, CUT.cross, { pre: 0.12, post: 0.25 }); ui.flash(t, CUT.map, { pre: 0.12, post: 0.25 }); ui.flash(t, CUT.space, { pre: 0.12, post: 0.3 });
    ui.flash(t, CUT.ring, { pre: 0.08, post: 0.2 });
    ui.fade(t, CUT.fall, 0.25); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
