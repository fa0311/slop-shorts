// 047 かっぱ巻きの逆襲
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeSushi, makePlate, makeFigure, canvasTex, lights, makeStars } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'かっぱ巻きの逆襲', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const SERIF = '"Noto Serif CJK JP", serif';
const GREEN = 0x7dff6a;

// ============ 共通の小道具 ============
// かっぱ巻き（lib/parts.js の makeSushi('kappa') を写し、きゅうりを光る材質にした）
// set(turn, glow, dir)：turn 0=立った姿、1=断面が dir（+1 で +z、−1 で −z）を向く。glow は光の強さ
function makeKappa() {
  const g = new THREE.Group();
  const cukeM = new THREE.MeshStandardMaterial({ color: 0x43b049, emissive: GREEN, emissiveIntensity: 0, roughness: 0.5 });
  const pieces = [-0.14, 0.14].map(x => {
    const r = new THREE.Group();
    r.add(mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.17, 40), M(0x13201a, { roughness: 0.9 })));
    r.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.176, 40), M(0xfbfbf6)));
    r.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.182, 24), cukeM));
    r.position.set(x, 0.085, 0); g.add(r); return r;
  });
  function set(turn, glow, dir = 1) {
    pieces.forEach(p => { p.rotation.x = dir * turn * Math.PI / 2; p.position.y = lerp(0.085, 0.125, clamp(turn)); });
    cukeM.emissiveIntensity = glow;
  }
  return { g, pieces, cukeM, set };
}
function makeKappaPlate(rim = 0x22b573) {
  const g = new THREE.Group(), pl = makePlate(rim), k = makeKappa(); k.g.position.y = 0.06; g.add(pl, k.g);
  return { g, k };
}
function plateWith(type, rim) {
  const g = new THREE.Group(); g.add(makePlate(rim));
  if (type) { const su = makeSushi(type); su.position.y = 0.06; g.add(su); }
  return g;
}
// 001 の店（床・壁・カウンター・レーン・中央の島）
function addShop(scene, { wallColor = 0x8c3b2a, front = false } = {}) {
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [10, 10]);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(wallColor, { roughness: 0.9 });
  const walls = [[0, -8.5, 0], [-7.5, -1, Math.PI / 2], [7.5, -1, Math.PI / 2]]; if (front) walls.push([0, 8.5, 0]);
  for (const [x, z, ry] of walls) { const wl = mesh(new THREE.BoxGeometry(16, 8, 0.4), wallM); wl.position.set(x, 4, z); wl.rotation.y = ry; scene.add(wl); }
  const menuT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a14'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.fillText('まぐろ  サーモン  玉子', 30, h / 2); });
  const menu = mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshStandardMaterial({ map: menuT, roughness: 0.9 }), false); menu.position.set(0, 4.6, -8.28); scene.add(menu);
  const counter = mesh(new THREE.CylinderGeometry(3.75, 3.75, 1.0, 72), M(0xd9a05b, { roughness: 0.5 })); counter.position.y = 0.5; scene.add(counter);
  const edge = mesh(new THREE.TorusGeometry(3.75, 0.06, 8, 96), M(0x6b3f1d)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.0; scene.add(edge);
  const belt = mesh(new THREE.RingGeometry(2.45, 3.5, 96), M(0x2d3340, { roughness: 0.4, metalness: 0.3 }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 1.012; scene.add(belt);
  const island = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.35, 64), M(0xf2e3c6)); island.position.y = 0.675; scene.add(island);
  const islandTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 64), M(0x8a5a2b), false); islandTop.position.y = 1.36; scene.add(islandTop);
}
const R = 3.0;
const ringPos = (a, y, out = V3()) => out.set(Math.cos(a) * R, y, Math.sin(a) * R);
const shake = (cam, t, s) => { cam.position.x += s * Math.sin(t * 53); cam.position.y += s * Math.sin(t * 67 + 1); };

// ============ 黒地のカード（この冬／47周／題名） ============
// 背景は中央がわずかに明るい黒。灰色の粒がゆっくり動く（dir −1 で落ちる雪、+1 で昇る火の粉）
function buildCard(dir, seed) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 100); cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
  const bgT = canvasTex(512, 512, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#2a2b33'); gr.addColorStop(1, '#000000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(9, 12), new THREE.MeshBasicMaterial({ map: bgT })); bg.position.z = -2; scene.add(bg);
  const N = 80, r = rng(seed), seeds = Array.from({ length: N }, () => [(r() - 0.5) * 4.4, r() * 8, r() * 2, 0.25 + r() * 0.35, r() * TAU]);
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9a9aa6, size: 0.045, transparent: true, opacity: 0.8 })); scene.add(pts);
  function update(t) {
    seeds.forEach(([x, y0, z, v, ph], i) => {
      const y = ((y0 + dir * v * t) % 8 + 8) % 8 - 4;
      pos[i * 3] = x + 0.15 * Math.sin(t * 0.8 + ph); pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    });
    geo.attributes.position.needsUpdate = true;
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.1 };
}
function buildBlack() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  return { scene, cam: new THREE.PerspectiveCamera(40, W / H, 0.1, 10), update() {}, samples: () => 1, bloom: () => 0 };
}

// ============ 場面2：昼の店。皿が次々取られ、かっぱ巻きだけ残る ============
function buildShopDay(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24140f);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [5, 14, 7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 0); scene.add(warm);
  addShop(scene);
  // 奥の客3人（中央向き）
  const guests = [-0.8, 0, 0.8].map((da, i) => {
    const a = -Math.PI / 2 + da, f = makeFigure({ shirt: [0xe5484d, 0xf5b301, 0x2f7df6][i] });
    f.g.position.set(Math.cos(a) * 4.9, 0, Math.sin(a) * 4.9); f.g.lookAt(0, 0, 0); scene.add(f.g); return { f, a };
  });
  // 皿8枚。0 がかっぱ巻き。ORDER の順に TAKE_T で取られる
  const TYPES = [null, 'maguro', 'ebi', 'salmon', 'tamago', 'maguro', 'salmon', 'maguro'];
  const RIMS = [0x22b573, 0xf5b301, 0xe5484d, 0x2f7df6, 0xe5484d, 0xf5b301, 0x2f7df6, 0xf5b301];
  const ORDER = [7, 4, 3, 5, 6, 1, 2];
  const kp = makeKappaPlate(RIMS[0]);
  const plates = TYPES.map((ty, i) => {
    const g = i === 0 ? kp.g : plateWith(ty, RIMS[i]); g.scale.setScalar(1.6); scene.add(g);
    const oi = ORDER.indexOf(i);
    return { g, off: i * TAU / 8, take: oi < 0 ? Infinity : TL.TAKE_T[oi] };
  });
  const A0 = Math.PI / 2 + 0.55, ang = (p, t) => A0 + p.off - TL.LANE_W * (t - CUT.shop);
  const tmp = V3(), out = V3();
  function update(t) {
    plates.forEach(p => {
      if (t < p.take) { const a = ang(p, t); ringPos(a, 1.02, p.g.position); p.g.rotation.y = -a; p.g.scale.setScalar(1.6); return; }
      const a = ang(p, p.take), k = sstep(p.take, p.take + 0.35, t);
      ringPos(a, 1.02, tmp); out.set(Math.cos(a) * 5.2, 2.4, Math.sin(a) * 5.2);
      p.g.position.lerpVectors(tmp, out, k); p.g.position.y += 0.6 * Math.sin(Math.PI * k);
      p.g.scale.setScalar(1.6 * (1 - sstep(p.take + 0.3, p.take + 0.5, t)));
    });
    guests.forEach(({ f, a }) => {
      let reach = 0;
      plates.forEach(p => { if (p.take < 99) { const pa = ((ang(p, p.take) - a) % TAU + TAU) % TAU; const d = Math.min(pa, TAU - pa); if (d < 0.7) reach = Math.max(reach, bump(t, p.take + 0.05, 0.22)); } });
      f.armR.rotation.x = -0.3 - 1.4 * reach; f.inner.rotation.x = 0.25 * reach; f.head.rotation.x = -0.3;
    });
    const k = sstep(CUT.shop, TL.BLACK[1], t);
    cam.position.set(0, 6.8, 7.2).lerp(V3(0, 1.0, 0.6), 0.04 * k); cam.lookAt(0, 1.0, 0.6);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面4：夜の閉店後の店。かっぱ巻きがこちらを向いて光る ============
function buildNight(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a1226);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.35, sun: 0.5, pos: [-4, 10, 6], range: 8, env: 0.15 });
  const moon = new THREE.PointLight(0x6f8cff, 10, 20); moon.position.set(-2, 4, 6); scene.add(moon);
  const gl = new THREE.PointLight(GREEN, 0, 8); gl.position.set(0, 1.6, 3.9); scene.add(gl);
  addShop(scene, { wallColor: 0x3b2430 });
  // 空の皿が奥にいくつか
  [1, 2, 6, 7].forEach(i => { const p = plateWith(null, 0x2f7df6); p.scale.setScalar(1.6); ringPos(Math.PI / 2 + i * TAU / 8, 1.02, p.position); scene.add(p); });
  const kp = makeKappaPlate(); kp.g.scale.setScalar(2.4); ringPos(Math.PI / 2, 1.02, kp.g.position); scene.add(kp.g);
  function update(t) {
    const turn = sstep(TL.TURN[0], TL.TURN[1], t), glow = 2 * sstep(TL.GLOW_T, TL.GLOW_T + 0.4, t);
    kp.k.set(turn, glow); gl.intensity = 0.3 * glow;
    const k = sstep(CUT.night, TL.BLACK[3], t);
    cam.position.set(0, 1.95, 7.0 - 0.6 * k); cam.lookAt(0, 1.4, 3.0);
  }
  return { scene, cam, update, samples: () => 4, bloom: t => 0.2 + 0.3 * sstep(TL.GLOW_T, TL.GLOW_T + 0.4, t) };
}

// ============ 速いカット ============
// 1. レーンが逆回転する
function buildReverse(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a0505);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.35, sun: 0.6, env: 0.1 });
  const red = new THREE.PointLight(0xff3020, 30, 20); red.position.set(0, 4, 4); scene.add(red);
  addShop(scene, { wallColor: 0x3b1515 });
  const plates = Array.from({ length: 8 }, (_, i) => { const p = plateWith(i % 2 ? null : 'maguro', 0xe5484d); p.scale.setScalar(1.6); scene.add(p); return p; });
  function update(t) {
    const tau = t - TL.FAST[0];
    plates.forEach((p, i) => { const a = Math.PI / 2 + i * TAU / 8 + 2.2 * tau; ringPos(a, 1.02, p.position); p.rotation.y = -a; });
    cam.position.set(0, 4.2, 7.2); shake(cam, t, 0.06); cam.lookAt(0, 1.0, 1.8);
  }
  return { scene, cam, update, samples: () => 12, bloom: () => 0.3 };
}
// カウンターの天板だけの場面（2〜3 で使う）
function counterScene(stage, bg) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
  lights(scene, stage, { amb: 0.4, sun: 1.2, pos: [3, 8, 5], range: 4, env: 0.2 });
  const top = mesh(new THREE.BoxGeometry(12, 1, 6), M(0xd9a05b, { roughness: 0.5 }), false); top.position.y = 0.5; scene.add(top);
  return scene;
}
// 2. しょうゆ差しが倒れて黒い川になる
function buildSoy(stage) {
  const scene = counterScene(stage, 0x120a08), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
  const gl = new THREE.PointLight(GREEN, 6, 6); gl.position.set(-1, 2, 2); scene.add(gl);
  const bottle = new THREE.Group(); bottle.position.set(-0.3, 1.0, 0); scene.add(bottle);
  const body = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.55, 32), M(0x2a1a12, { roughness: 0.15, metalness: 0.1 })); body.position.y = 0.275; bottle.add(body);
  const cap = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.14, 32), M(0xd12a2a, { roughness: 0.4 })); cap.position.y = 0.62; bottle.add(cap);
  const spout = mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.1, 12), M(0xd12a2a)); spout.position.y = 0.73; bottle.add(spout);
  const river = mesh(new THREE.CylinderGeometry(1, 1, 0.02, 40), M(0x120804, { roughness: 0.08, metalness: 0.2 }), false); scene.add(river);
  function update(t) {
    const k = sstep(TL.SOY_T, TL.SOY_T + 0.25, t);
    bottle.rotation.z = -k * Math.PI / 2; bottle.position.y = 1.0 + 0.2 * k;
    const len = 2.6 * sstep(TL.SOY_T + 0.1, TL.SOY_T + 0.35, t) + 0.01, x0 = -0.3 + 0.8 * k;
    river.scale.set(len / 2, 1, 0.22 + 0.1 * (len / 2.6)); river.position.set(x0 + len / 2, 1.01, 0);
    cam.position.set(0.3, 1.75, 2.9); shake(cam, t, 0.02); cam.lookAt(0.4, 1.2, 0);
  }
  return { scene, cam, update, samples: () => 16, bloom: () => 0.3 };
}
// 3. 湯のみが割れる
function buildCup(stage) {
  const scene = counterScene(stage, 0x0e1220), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 100);
  const gl = new THREE.PointLight(GREEN, 6, 6); gl.position.set(1, 2, 2); scene.add(gl);
  const cupM = new THREE.MeshStandardMaterial({ color: 0x6b8f71, roughness: 0.35, side: THREE.DoubleSide });
  const shards = Array.from({ length: 8 }, (_, i) => {
    const m = mesh(new THREE.CylinderGeometry(0.35, 0.3, 0.7, 6, 1, true, i * TAU / 8, TAU / 8), cupM); scene.add(m);
    const mid = (i + 0.5) * TAU / 8; return { m, dx: Math.sin(mid), dz: Math.cos(mid), sp: 3 + (i % 3) };
  });
  const tea = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.02, 32), M(0x9bbf55, { roughness: 0.1 }), false); scene.add(tea);
  function update(t) {
    const tau = Math.max(0, t - TL.CUP_T), wob = t < TL.CUP_T ? 0.03 * Math.sin(t * 70) : 0;
    shards.forEach(s => { s.m.position.set(s.dx * 2.2 * tau + wob, 1.35 + 1.6 * tau - 5 * tau * tau, s.dz * 2.2 * tau); s.m.rotation.set(s.dz * s.sp * tau, 0, -s.dx * s.sp * tau); });
    tea.position.set(0, tau > 0 ? Math.max(1.01, 1.6 - 6 * tau * tau) : 1.6, 0); tea.scale.setScalar(1 + 3 * sstep(0.05, 0.3, tau));
    cam.position.set(0, 1.7, 2.5); cam.lookAt(0, 1.3, 0);
  }
  return { scene, cam, update, samples: () => 24, bloom: () => 0.3 };
}
// 4. 板前が後ずさる
function buildChef(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b1224);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.3, sun: 0.4, env: 0.1 });
  const gl = new THREE.PointLight(GREEN, 40, 12); gl.position.set(0, 1.8, 3); scene.add(gl);
  const back = mesh(new THREE.PlaneGeometry(20, 12), M(0x3b2430), false); back.position.set(0, 4, -3); scene.add(back);
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M(0x5a4030), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const chef = makeFigure({ shirt: 0xffffff, chef: true, standing: true }); scene.add(chef.g);
  function update(t) {
    const k = sstep(TL.FAST[3], TL.FAST[3] + 0.45, t);
    chef.g.position.z = -1.2 * k; chef.inner.rotation.x = -0.15 * k;
    chef.armR.rotation.x = chef.armL.rotation.x = -2.6 * (0.4 + 0.6 * k); chef.armR.rotation.z = 0.4; chef.armL.rotation.z = -0.4;
    chef.eyes.forEach(e => e.scale.setScalar(1.6)); chef.mouth.scale.set(1.2, 2, 0.5);
    cam.position.set(0, 2.7, 6.0); shake(cam, t, 0.03); cam.lookAt(0, 2.3, 0);
  }
  return { scene, cam, update, samples: () => 16, bloom: () => 0.4 };
}
// 5. 巨大かっぱ巻きが屋根を突き破る
function buildRoof(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a1022);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.35, sun: 0.5, pos: [-6, 12, 10], range: 14, env: 0.1 });
  scene.add(makeStars(600, 3, 200));
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0x2a2e38), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const shop = mesh(new THREE.BoxGeometry(8, 3, 8), M(0x8c3b2a)); shop.position.y = 1.5; scene.add(shop);
  const signT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0282d'; g.font = 'bold 84px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('回転寿司', w / 2, h / 2); });
  const sign = mesh(new THREE.PlaneGeometry(5, 1.25), new THREE.MeshBasicMaterial({ map: signT }), false); sign.position.set(0, 2.2, 4.02); scene.add(sign);
  const r = rng(5), roofs = Array.from({ length: 6 }, (_, i) => { const m = mesh(new THREE.BoxGeometry(4.2, 0.3, 2.8), M(0x3a4252)); scene.add(m); return { m, bx: (i % 2 - 0.5) * 4.1, bz: (Math.floor(i / 2) - 1) * 2.8, v: [r() * 14 - 7, 10 + r() * 8, r() * 10 - 3], sp: [r() * 6, r() * 6, r() * 6] }; });
  const kp = makeKappa(); kp.g.scale.setScalar(18); scene.add(kp.g);
  const gl = new THREE.PointLight(GREEN, 25, 60); gl.position.set(0, 8, 8); scene.add(gl);
  function update(t) {
    const tau = Math.max(0, t - TL.ROOF_T), rise = sstep(TL.FAST[4], TL.FAST_END, t);
    kp.g.position.set(0, lerp(-3, 4.5, rise), 0); kp.set(1, 1.3);
    roofs.forEach(o => { o.m.position.set(o.bx + o.v[0] * tau, 3.15 + o.v[1] * tau - 9 * tau * tau, o.bz + o.v[2] * tau); o.m.rotation.set(o.sp[0] * tau, o.sp[1] * tau, o.sp[2] * tau); });
    cam.position.set(0, 1.5, 17); shake(cam, t, 0.12); cam.lookAt(0, 5, 0);
  }
  return { scene, cam, update, samples: () => 16, bloom: () => 0.7 };
}

// ============ 場面6：街を見下ろす巨大なかっぱ巻き。人が逃げる ============
const HALF = 1.15, SKIN = 0xffd9b3, SHIRTS = [0xe5484d, 0x2f7df6, 0xf5b301, 0x22b573, 0xffffff, 0x8b5cf6, 0xff7a45];
// 人の群れ（006 から写した）
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.8, 4, 12); bodyGeo.translate(0, 0.75 - HALF, 0);
  const headGeo = new THREE.SphereGeometry(0.36, 16, 12); headGeo.translate(0, 1.94 - HALF, 0);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff), n);
  const head = new THREE.InstancedMesh(headGeo, M(SKIN, { roughness: 0.7 }), n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) body.setColorAt(i, c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]));
  for (const m of [body, head]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  const B = new THREE.Matrix4(), S = V3();
  return {
    g, set(i, pos, quat, s) { B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B); },
    flush() { body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true; },
  };
}
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0c1430);
  scene.fog = new THREE.Fog(0x0c1430, 140, 320);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.2, pos: [-20, 40, 60], range: 80, env: 0.25 });
  scene.add(makeStars(800, 9, 400));
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x2a2e38, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(14, 400), M(0x3c414c, { roughness: 1 }), false); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; scene.add(road);
  // ビル（窓が光る）
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffd98a'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x * 7 + y * 3) % 5) g.fillRect(8 + x * 30, 8 + y * 30, 18, 18); });
  const facT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b6578'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 18, 18); });
  const r = rng(17), bs = [];
  for (const side of [-1, 1]) for (let col = 0; col < 3; col++) for (let z = 18; z > -160; z -= 9) bs.push({ x: side * (11 + col * 10 + r() * 2), z: z + r() * 3, h: 4 + r() * 10 + col * 3 });
  const geo = new THREE.BoxGeometry(8, 1, 7); geo.translate(0, 0.5, 0);
  const city = new THREE.InstancedMesh(geo, M(0x6d7686, { map: facT, emissive: 0xffffff, emissiveMap: winT, emissiveIntensity: 0.9, roughness: 0.8 }), bs.length);
  city.castShadow = city.receiveShadow = true; scene.add(city);
  const D = new THREE.Object3D();
  bs.forEach((b, i) => { D.position.set(b.x, 0, b.z); D.scale.set(1, b.h, 1); D.updateMatrix(); city.setMatrixAt(i, D.matrix); });
  // 巨大かっぱ巻き（皿ごと 70倍）
  const kp = makeKappaPlate(); kp.g.scale.setScalar(70); kp.g.position.set(0, 0, -60); scene.add(kp.g);
  const gl = new THREE.PointLight(GREEN, 80, 120, 1.5); gl.position.set(0, 14, -40); scene.add(gl);
  // 逃げる人
  const N = 220, crowd = makeCrowd(N, 23), cr = rng(29); scene.add(crowd.g);
  const ppl = Array.from({ length: N }, () => ({ x: (cr() - 0.5) * 12, z0: cr() * 50, v: 5 + cr() * 3, ph: cr() * TAU }));
  const P = V3(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.15, 0, 0));
  function update(t) {
    const tau = t - CUT.city;
    kp.k.set(1.12, 1.2); kp.g.rotation.z = 0.03 * Math.sin(tau * 1.5);
    ppl.forEach((p, i) => { const z = -42 + (p.z0 + p.v * tau) % 50; P.set(p.x + 0.3 * Math.sin(tau * 2 + p.ph), HALF + 0.2 * Math.abs(Math.sin(tau * 9 + p.ph)), z); crowd.set(i, P, Q, 1); });
    crowd.flush();
    const k = sstep(CUT.city, TL.BLACK[5], t);
    cam.position.set(0, 2.5, 22).lerp(V3(0, 10, -60), 0.04 * k); shake(cam, t, 0.08); cam.lookAt(0, 9, -60);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.45 };
}

// ============ 場面9：子どもがひょいと取る ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24140f);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [-5, 14, -7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 2); scene.add(warm);
  const gl = new THREE.PointLight(GREEN, 4, 5); gl.position.set(0, 1.6, 2.4); scene.add(gl);
  addShop(scene, { front: true });
  [1, 7].forEach((i, j) => { const p = plateWith(['tamago', 'ebi'][j], 0xe5484d); p.scale.setScalar(1.6); ringPos(Math.PI / 2 + i * TAU / 8, 1.02, p.position); scene.add(p); });
  const kp = makeKappaPlate(); kp.g.scale.setScalar(1.6); scene.add(kp.g);
  // 子ども：黄色い帽子、0.75倍、中央向き
  const ca = Math.PI / 2 - 0.3, kid = makeFigure({ shirt: 0xff7aa8, cap: 0xffd200 });
  kid.g.scale.setScalar(0.75); kid.g.position.set(Math.cos(ca) * 4.4, 0.25, Math.sin(ca) * 4.4); kid.g.lookAt(0, 0.25, 0); scene.add(kid.g);
  const hand = new THREE.Object3D(); hand.position.y = -0.95; kid.armR.add(hand);
  const lane = V3(), hold = V3();
  function update(t) {
    const a = Math.PI / 2 + 0.15 - 0.1 * (Math.min(t, TL.GRAB_T) - CUT.end);
    ringPos(a, 1.02, lane);
    const reach = sstep(TL.REACH_T, TL.GRAB_T, t), back = sstep(TL.GRAB_T, TL.GRAB_T + 0.3, t);
    kid.armR.rotation.x = -0.4 - 1.1 * reach + 0.5 * back; kid.inner.rotation.x = 0.25 * reach - 0.2 * back; kid.head.rotation.x = -0.35 * (1 - back);
    const joy = back; kid.eyes.forEach(e => e.scale.set(1 + 0.25 * joy, 1 + 0.25 * joy, 1)); kid.mouth.scale.set(1 + joy, 0.5 + 1.5 * joy, 0.4);
    kid.g.updateMatrixWorld(true); hand.getWorldPosition(hold); hold.y -= 0.25;
    kp.g.position.lerpVectors(lane, hold, sstep(TL.GRAB_T, TL.GRAB_T + 0.15, t)); kp.g.rotation.y = -a;
    const glow = 3 * (1 - sstep(TL.GRAB_T, TL.GRAB_T + 0.15, t));
    kp.k.set(1 - sstep(TL.GRAB_T + 0.05, TL.GRAB_T + 0.3, t), glow, -1); gl.intensity = 1.5 * glow;
    const k = sstep(CUT.end, TL.DUR, t);
    cam.position.set(-0.2, 2.6, 0.4).lerp(V3(0.4, 1.4, 3.6), 0.04 * k); cam.lookAt(0.4, 1.4, 3.6);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.3 };
}

// ============ 自前の文字（黒帯・カードの字） ============
function createText(ui) {
  const root = document.getElementById('ui');
  const bar = top => { const e = document.createElement('div'); e.style.cssText = `position:absolute;left:0;width:1080px;height:250px;top:${top}px;background:#000;`; root.prepend(e); };
  bar(0); bar(1670);
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = `left:540px;font-family:${SERIF};font-weight:bold;-webkit-text-stroke:0;color:#fff;text-shadow:0 0 30px rgba(255,255,255,.35);will-change:transform;opacity:0;` + css; root.appendChild(e); return e; };
  const card = mk('top:960px;letter-spacing:.08em;'), sub = mk('top:1335px;font-size:80px;letter-spacing:.1em;');
  // 題名は ui.title の要素を明朝・中央に直して使う
  Object.assign(ui.el.title.style, { fontFamily: SERIF, fontWeight: 'bold', top: '640px', webkitTextStroke: '0', textShadow: '0 0 36px rgba(255,255,255,.35)', lineHeight: '1.25', willChange: 'transform' });
  const CARDS = [[CUT.winter, TL.BLACK[0], 'この冬', 220], [CUT.laps, TL.BLACK[2], '47周', 300]];
  return function draw(t) {
    const c = CARDS.find(x => t >= x[0] && t < x[1]);
    card.style.opacity = c ? 1 : 0;
    if (c) { card.textContent = c[2]; card.style.fontSize = c[3] + 'px'; card.style.transform = `translate(-50%,-50%) scale(${lerp(1, 1.06, (t - c[0]) / (c[1] - c[0]))})`; }
    const on = t >= TL.SUB_T && t < TL.BLACK[6];
    sub.style.opacity = on ? sstep(TL.SUB_T, TL.SUB_T + 0.3, t) : 0; sub.textContent = '全国の回転寿司で'; sub.style.transform = `translate(-50%,-50%) scale(${lerp(1, 1.03, sstep(TL.SUB_T, TL.BLACK[6], t))})`;
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const black = buildBlack(), winter = buildCard(-1, 3), laps = buildCard(-1, 4), titleCard = buildCard(1, 5);
  const shop = buildShopDay(stage), night = buildNight(stage), city = buildCity(stage), end = buildEnd(stage);
  const fast = [buildReverse(stage), buildSoy(stage), buildCup(stage), buildChef(stage), buildRoof(stage)];
  const pick = t => {
    if (TL.BLACK.some(b => t >= b && t < b + TL.GAP)) return black;
    if (t < CUT.shop) return winter;
    if (t < CUT.laps) return shop;
    if (t < CUT.night) return laps;
    if (t < CUT.fast) return night;
    if (t < TL.FAST_END) { let i = 0; while (i < 4 && t >= TL.FAST[i + 1]) i++; return fast[i]; }
    if (t < CUT.title) return city;
    if (t < CUT.end) return titleCard;
    return end;
  };
  const text = createText(ui);
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    text(t);
    ui.title(t, '<span style="font-size:150px">かっぱ巻きの</span><br><span style="font-size:330px">逆襲</span>', { from: CUT.title, to: TL.BLACK[6] });
    if (t >= CUT.title && t < TL.BLACK[6]) ui.el.title.style.transform = `translateX(-50%) scale(${lerp(1, 1.05, sstep(CUT.title, TL.BLACK[6], t))})`;
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
