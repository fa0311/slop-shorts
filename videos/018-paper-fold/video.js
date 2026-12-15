// 018 紙を折り続けると
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '紙を折り続けると', duration: TL.DUR, fps: TL.FPS };
const { FPS, F, CUT, foldsAt, nSmooth, mm } = TL;
const DOWN = V3(0, -1, 0);

// ============ 厚さの表示 ============
const num = v => (v < 100 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v)));
function thick(n) {
  const v = mm(n);
  if (v < 10) return [num(v), 'mm'];
  if (v < 1e3) return [num(v / 10), 'cm'];
  if (v < 1e6) return [num(v / 1e3), 'm'];
  const km = v / 1e6;
  if (km < 1e4) return [num(km), 'km'];
  if (km < 1e8) return [num(km / 1e4), '万km'];
  const ly = km / 9.461e12;
  if (ly < 1) return [num(km / 1e8), '億km'];
  if (ly < 1e4) return [num(ly), '光年'];
  if (ly < 1e8) return [num(ly / 1e4) + '万', '光年'];
  return [num(ly / 1e8) + '億', '光年'];
}

// ============ 紙の束（上面は白、側面は横線） ============
function lineTex(lines = 16) {
  return canvasTex(64, 512, (g, w, h) => {
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < lines; i++) { g.fillStyle = i % 2 ? '#c9c9c2' : '#b5b5ad'; g.fillRect(0, Math.round(i * h / lines), w, 3); }
  }, [1, 1]);
}
function makeStack({ lit = true } = {}) {
  const tex = lineTex(), geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const side = lit ? M(0xffffff, { map: tex, roughness: 0.85 }) : new THREE.MeshBasicMaterial({ map: tex, color: 0xf4f4f4 });
  const top = lit ? M(0xfbfbf7, { roughness: 0.85 }) : new THREE.MeshBasicMaterial({ color: 0xffffff });
  const m = mesh(geo, [side, side, top, top, side, side]);
  // 側面の線の数を、高さ÷幅に合わせる
  m.setSize = (w, h, d) => { m.scale.set(w, h, d); tex.repeat.set(1, clamp(h / Math.max(w, d) * 0.25, 0.06, 400)); };
  return m;
}

// 腕を目標の位置へ向ける（腕は肩から -y 向き）
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const d = fig.inner.worldToLocal(target.clone()).sub(arm.position);
  arm.quaternion.setFromUnitVectors(DOWN, d.normalize());
}

// ============ 場面1: 机と部屋（1単位 = 0.55m） ============
const PAPER = { x: 2.2, z: 1.5, y: 1.151, cz: -0.1 };
const Lx = n => PAPER.x / 2 ** Math.ceil(n / 2), Lz = n => PAPER.z / 2 ** Math.floor(n / 2);
const Th = n => 0.002 * 2 ** n;
// 折る側：奇数回は左右、偶数回は奥と手前。めくる側は回ごとに入れ替える
const flapSide = k => (Math.floor((k - 1) / 2) % 2 ? -1 : 1);
const CX = [0], CZ = [PAPER.cz];
for (let k = 1; k <= 7; k++) {
  const s = flapSide(k);
  CX[k] = CX[k - 1] - (k % 2 ? s * Lx(k - 1) / 4 : 0);
  CZ[k] = CZ[k - 1] - (k % 2 ? 0 : s * Lz(k - 1) / 4);
}
const FOLD_DUR = k => (k === 7 ? 0.2 : 0.3);
// 柱（部屋）：n≤7 は誇張した厚さ、その先は実寸（0.55m=1単位）に寄せる
const roomH = n => Math.max(0.256 * 1.4 ** (n - 7), mm(n) / 550);

function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd9cdb8);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [3, 9, 6], range: 6, env: 0.35 });
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [6, 6]);
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 14), M(0xe9e1d3, { roughness: 0.95 }), false); wall.position.set(0, 7, -4); scene.add(wall);
  // 窓
  const win = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.0), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfe6ff).multiplyScalar(1.1) })); win.position.set(2.9, 3.6, -3.98); scene.add(win);
  const frM = M(0xffffff, { roughness: 0.5 });
  for (const [w, h, x, y] of [[2.6, 0.12, 2.9, 4.6], [2.6, 0.12, 2.9, 2.6], [0.12, 2.1, 1.7, 3.6], [0.12, 2.1, 4.1, 3.6], [0.08, 2.0, 2.9, 3.6], [2.4, 0.08, 2.9, 3.6]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.1), frM); b.position.set(x, y, -3.93); scene.add(b); }
  // 本棚
  const shelf = mesh(new THREE.BoxGeometry(1.8, 3.4, 0.55), M(0x7a4f2c)); shelf.position.set(-3.6, 1.7, -3.7); scene.add(shelf);
  const br = rng(5), bookCols = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xf4f1ea];
  for (let row = 0; row < 4; row++) { let x = -4.4; while (x < -2.85) { const w = 0.1 + br() * 0.1, h = 0.45 + br() * 0.25; const b = mesh(new THREE.BoxGeometry(w, h, 0.4), M(bookCols[Math.floor(br() * bookCols.length)])); b.position.set(x + w / 2, 0.3 + row * 0.82 + h / 2, -3.45); scene.add(b); x += w + 0.015; } }
  // 机
  const deskM = M(0xb07a48, { roughness: 0.6 });
  const top = mesh(new THREE.BoxGeometry(2.6, 0.1, 1.6), deskM); top.position.set(0, 1.1, 0); scene.add(top);
  for (const [x, z] of [[-1.2, -0.7], [1.2, -0.7], [-1.2, 0.7], [1.2, 0.7]]) { const l = mesh(new THREE.BoxGeometry(0.1, 1.05, 0.1), deskM); l.position.set(x, 0.525, z); scene.add(l); }
  // 人物
  const fig = makeFigure({ shirt: 0x2f7df6, standing: true }); fig.g.position.set(0, 0, -1.25); scene.add(fig.g);
  const skin = fig.head.children[0].material, skinC = skin.color.clone(), red = new THREE.Color(0xff5a4a);
  // 紙：止まっている束（base）と、めくれる半分（flap）
  const base = makeStack(); scene.add(base);
  const pivot = new THREE.Group(); scene.add(pivot);
  const flap = makeStack(); flap.geometry = flap.geometry.clone(); flap.geometry.translate(0, -1, 0); pivot.add(flap);

  const tR = V3(), tL = V3(), tmp = V3(), look = V3();
  // 折る k 回目の、めくれる側の端（ワールド座標）。p は 0→1
  function flapEdge(k, p, out) {
    const s = flapSide(k), th = Th(k - 1), y = PAPER.y + th;
    if (k % 2) { out.set(CX[k] + s * Lx(k) / 2 + s * Lx(k) * Math.cos(Math.PI * p), y + Lx(k) * Math.sin(Math.PI * p) + 0.08, CZ[k]); }
    else { out.set(CX[k], y + Lz(k) * Math.sin(Math.PI * p) + 0.08, CZ[k] + s * Lz(k) / 2 + s * Lz(k) * Math.cos(Math.PI * p)); }
    return out;
  }
  function update(t) {
    const n = Math.min(foldsAt(t), 7);
    const anim = n >= 1 && t < F[n] + FOLD_DUR(n), p = anim ? sstep(F[n], F[n] + FOLD_DUR(n), t) : 1;
    const column = t >= F[7] + FOLD_DUR(7);
    // 紙
    if (column) {
      const h = roomH(nSmooth(t));
      const g = 1 + 0.8 * sstep(F[7] + 0.2, F[9], t); base.setSize(Lx(7) * g, h, Lz(7) * g); base.position.set(CX[7], PAPER.y, CZ[7]); pivot.visible = false;
    } else if (anim) {
      const k = n, s = flapSide(k), th = Th(k - 1);
      base.setSize(Lx(k), th, Lz(k)); base.position.set(CX[k], PAPER.y, CZ[k]);
      pivot.visible = true; flap.setSize(Lx(k), th, Lz(k));
      if (k % 2) { pivot.position.set(CX[k] + s * Lx(k) / 2, PAPER.y + th, CZ[k]); flap.position.set(s * Lx(k) / 2, 0, 0); pivot.rotation.set(0, 0, s * Math.PI * p); }
      else { pivot.position.set(CX[k], PAPER.y + th, CZ[k] + s * Lz(k) / 2); flap.position.set(0, 0, s * Lz(k) / 2); pivot.rotation.set(-s * Math.PI * p, 0, 0); }
    } else {
      base.setSize(Lx(n), Th(n), Lz(n)); base.position.set(CX[n], PAPER.y, CZ[n]); pivot.visible = false;
    }
    // 人物
    const strain = sstep(TL.STRAIN, TL.STRAIN + 0.2, t) * (1 - sstep(CUT.room, CUT.room + 0.15, t));
    const free = sstep(CUT.room, CUT.room + 0.5, t);
    const shake = 0.025 * strain * Math.sin(t * TAU * 12);
    fig.g.position.set(shake, 0, -1.25 - 0.45 * free);
    fig.inner.rotation.set(0.22 + 0.08 * strain - 0.45 * free, 0, 0);
    skin.color.copy(skinC).lerp(red, strain * 0.85 + 0.85 * (1 - sstep(CUT.room, CUT.room + 0.6, t)) * sstep(TL.STRAIN, TL.STRAIN + 0.2, t) * (1 - strain));
    const hRoom = column ? roomH(nSmooth(t)) : 0.2;
    fig.head.rotation.set(-0.6 * (1 - free) + 0.2 * strain - 0.75 * free * sstep(0.5, 3, hRoom), 0, 0);
    fig.eyes.forEach(e => e.scale.set(1 + 0.6 * free, (1 - 0.75 * strain) * (1 + 0.6 * free), 1));
    fig.mouth.scale.set(1 + 0.8 * strain, 0.5 + 0.3 * strain + 0.5 * free, 0.4);
    // 手
    if (n < 7 || t < CUT.room) {
      const cx = CX[n], cz = CZ[n];
      tR.set(cx + Lx(n) / 2 + 0.05, PAPER.y + Th(n) + 0.12, cz - Lz(n) * 0.2);
      tL.set(cx - Lx(n) / 2 - 0.05, PAPER.y + Th(n) + 0.12, cz - Lz(n) * 0.2);
      // 折る回の手
      for (const k of [n, n + 1]) {
        if (k < 1 || k > 6) continue;
        const w = sstep(F[k] - 0.2, F[k] - 0.05, t) * (1 - sstep(F[k] + 0.3, F[k] + 0.42, t));
        if (w <= 0) continue;
        flapEdge(k, k === n ? p : 0, tmp);
        const useR = k % 2 ? flapSide(k) > 0 : true;
        (useR ? tR : tL).lerp(tmp, w);
      }
      if (strain > 0) { const yT = PAPER.y + Th(6) + 0.1; tR.lerp(V3(CX[6] + 0.1, yT, CZ[6]), strain); tL.lerp(V3(CX[6] - 0.1, yT, CZ[6]), strain); }
      aim(fig, fig.armR, tR); aim(fig, fig.armL, tL);
    } else {
      // 驚いて手を上げる
      const up = free;
      fig.armR.quaternion.identity(); fig.armL.quaternion.identity();
      fig.armR.rotation.set(-1.2 * up, 0, 0.9 * up); fig.armL.rotation.set(-1.2 * up, 0, -0.9 * up);
    }
    // カメラ
    const push = sstep(0, 4.3, t), pull = sstep(CUT.room, CUT.city, t);
    cam.position.set(lerp(0, 1.6, pull), lerp(lerp(3.6, 3.3, push), 4.4, pull), lerp(lerp(4.8, 3.9, push), 12.5, pull));
    look.set(lerp(0, -0.1, pull), lerp(lerp(2.15, 2.0, push), 1.15 + Math.min(hRoom, 7) * 0.45, pull), lerp(-0.4, -0.6, pull));
    cam.lookAt(look);
  }
  const samples = t => (t < CUT.room - 0.8 ? 8 : 12);
  return { scene, cam, update, samples, bloom: () => 0.12 };
}

// ============ 場面2: 街（1単位 = 1m） ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fc8f5);
  scene.fog = new THREE.Fog(0x8fc8f5, 200, 3000);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 20000);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [60, 120, 80], range: 120, env: 0.3 });
  const ground = mesh(new THREE.PlaneGeometry(20000, 20000), M(0x86a875, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const roadT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#9aa0a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#4b5059'; g.fillRect(0, 0, w, 40); g.fillRect(0, 0, 40, h); }, [60, 60]);
  const city = mesh(new THREE.PlaneGeometry(1800, 1800), M(0xffffff, { map: roadT, roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.y = 0.05; scene.add(city);
  const winT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) g.fillRect(10 + x * 30, 6 + y * 16, 20, 10); });
  // 家
  const house = mesh(new THREE.BoxGeometry(10, 6, 10), M(0xf2e6d0)); house.position.y = 3; scene.add(house);
  const roof = mesh(new THREE.ConeGeometry(8.2, 3.2, 4), M(0xb4473a)); roof.position.y = 7.6; roof.rotation.y = Math.PI / 4; scene.add(roof);
  // 街のビル
  const r = rng(18), bs = [];
  for (let ix = -30; ix <= 30; ix++) for (let iz = -30; iz <= 30; iz++) {
    const x = ix * 30, z = iz * 30;
    if (Math.hypot(x, z) < 25 || Math.hypot(x + 34, z + 6) < 35 || Math.hypot(x + 150, z + 120) < 60 || r() < 0.15) continue;
    bs.push([x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, 14 + r() * 8, 8 + r() ** 2 * 42 * (0.5 + 0.8 * Math.exp(-Math.hypot(x, z) / 300))]);
  }
  const pal = [0x9aa6b8, 0xb59f86, 0x8f9fb3, 0xa597b8, 0x8fa88f], c = new THREE.Color(), D = new THREE.Object3D();
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const bm = new THREE.InstancedMesh(geo, M(0xffffff, { map: winT, roughness: 0.8 }), bs.length); bm.castShadow = bm.receiveShadow = true;
  bs.forEach(([x, z, w, h], i) => { D.position.set(x, 0, z); D.scale.set(w, h, w); D.updateMatrix(); bm.setMatrixAt(i, D.matrix); bm.setColorAt(i, c.setHex(pal[Math.floor(r() * pal.length)])); });
  scene.add(bm);
  // 30階建てビル
  const tallT = canvasTex(128, 512, (g, w, h) => { g.fillStyle = '#c9d3df'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5878'; for (let y = 0; y < 30; y++) for (let x = 0; x < 5; x++) g.fillRect(6 + x * 24, 4 + y * 17, 18, 11); });
  const tall = mesh(new THREE.BoxGeometry(30, 105, 30), M(0xffffff, { map: tallT, roughness: 0.6 })); tall.position.set(-34, 52.5, -6); scene.add(tall);
  // スカイツリーに似た塔（634m）
  const tower = new THREE.Group(); tower.position.set(-150, 0, -120); scene.add(tower);
  const tM = M(0xe8eef5, { roughness: 0.4, metalness: 0.3 });
  const shaft = mesh(new THREE.CylinderGeometry(8, 35, 500, 12), tM); shaft.position.y = 250; tower.add(shaft);
  const deck1 = mesh(new THREE.CylinderGeometry(24, 20, 22, 24), M(0x9fb3c8)); deck1.position.y = 350; tower.add(deck1);
  const deck2 = mesh(new THREE.CylinderGeometry(16, 13, 14, 24), M(0x9fb3c8)); deck2.position.y = 450; tower.add(deck2);
  const ant = mesh(new THREE.CylinderGeometry(3, 7, 134, 8), tM); ant.position.y = 567; tower.add(ant);
  // 柱
  const col = makeStack(); scene.add(col);
  const look = V3(), dir = V3(0.5, 0.55, 1).normalize();
  function update(t) {
    const h = mm(nSmooth(t)) / 1000;
    const Dc = Math.max(75, h * 1.3), w = Math.max(1.6, Dc * 0.014);
    col.setSize(w, h, w); col.position.set(0, 1, 0);
    look.set(0, Math.max(6, h * 0.55), 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
    cam.near = Dc * 0.01; cam.updateProjectionMatrix();
    scene.fog.near = Dc * 1.2; scene.fog.far = Dc * 6;
  }
  return { scene, cam, update, samples: () => 2, bloom: () => 0.15 };
}

// ============ 場面3: 地球と月 ============
const earthH = km => 60 * Math.sqrt(km / 384400);
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.01, 6000);
  const sunDir = V3(1, 0.35, 0.55).normalize();
  scene.add(makeStars(2600, 4, 3000));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); earth.g.rotation.set(1.1, 0.6, 0.3); scene.add(earth.g);
  const moonT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 4 + r() ** 2 * 26; g.fillStyle = `rgba(90,90,95,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); } });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 48, 24), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1 })); scene.add(moon);
  const col = makeStack({ lit: false }); scene.add(col);
  const look = V3(), dir = V3(1, 0.12, 0.85).normalize();
  function update(t) {
    earth.u.ct.value = t * 0.02;
    const h = earthH(mm(nSmooth(t)) / 1e6);
    const k = sstep(2, 40, h), bottom = 10 - 20 * k, top = 10 + h + 4 * k;
    let visH = Math.max(2.6, (top - bottom) / 0.42);
    if (t > CUT.moon) visH *= 1 - 0.04 * sstep(CUT.moon, CUT.solar, t);
    const Dc = visH / 0.828;
    col.setSize(Math.max(0.02, Dc * 0.011), h + 0.05, Math.max(0.02, Dc * 0.011)); col.position.set(0, 9.97, 0);
    const mt = t - CUT.moon;
    moon.position.set(mt > 0 ? 0.6 * Math.sin(mt * 40) * Math.exp(-mt * 4) : 0, 72 + (mt > 0 ? 1.2 * sstep(0, 0.3, mt) : 0), 0); moon.rotation.y = t * 0.1;
    look.set(0, top - 0.22 * visH, 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
    cam.near = Dc * 0.005; cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 8, bloom: t => 0.35 + 0.4 * Math.exp(-Math.max(0, t - CUT.moon) * 3) * (t > CUT.moon ? 1 : 0) };
}

// ============ 場面4: 太陽系（1単位 = 100万km） ============
function buildSolar(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 20000);
  scene.add(makeStars(2600, 9, 8000));
  const SUN = V3(0, 150, 0);
  const sunM = new THREE.Mesh(new THREE.SphereGeometry(14, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffcf5a).multiplyScalar(2.2) })); sunM.position.copy(SUN); scene.add(sunM);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(22, 32, 16), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); glow.position.copy(SUN); scene.add(glow);
  const light = new THREE.PointLight(0xffffff, 4, 0, 0); light.position.copy(SUN); scene.add(light); scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const earth = makeEarth(V3(0, 1, 0)); earth.g.scale.setScalar(0.5); scene.add(earth.g);
  const ringM = new THREE.MeshBasicMaterial({ color: 0x6f88c8, transparent: true, opacity: 0.55 });
  const pr = rng(31);
  for (const R of [58, 108, 150, 228, 420, 760]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, R * 0.004 + 0.4, 6, 256), ringM); ring.position.copy(SUN); scene.add(ring);
    if (R !== 150) { const a = pr() * TAU, pl = new THREE.Mesh(new THREE.SphereGeometry(2 + R * 0.006, 16, 12), M([0xc7a27a, 0xe8c27a, 0xd25b3a, 0xe2b98a, 0x9fc7e0][Math.floor(pr() * 5)])); pl.position.set(SUN.x + Math.cos(a) * R, SUN.y + Math.sin(a) * R, 0); scene.add(pl); }
  }
  const col = makeStack({ lit: false }); scene.add(col);
  const look = V3(), dir = V3(0.18, -0.12, 1).normalize();
  function update(t) {
    const L = Math.min(1e5, mm(nSmooth(t)) / 1e12);
    const Dc = lerp(585, 1000, sstep(CUT.solar + 0.3, CUT.cosmos, t)), w = Dc * 0.006;
    col.setSize(w, L + 5, w); col.position.set(0, 0, 0);
    earth.g.rotation.y = t * 0.3;
    look.set(0, lerp(77, 130, sstep(CUT.solar + 0.3, CUT.cosmos, t)), 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 16, bloom: t => 0.6 + 0.6 * Math.exp(-Math.max(0, t - CUT.sun) * 4) * (t > CUT.sun ? 1 : 0) };
}

// ============ 場面5: 銀河がたくさん見える宇宙 ============
function buildCosmos(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010108);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 20000);
  scene.add(makeStars(1500, 12, 8000));
  const galT = [0, 1, 2, 3].map(v => canvasTex(256, 256, (g, w) => {
    const r = rng(100 + v), c = w / 2, hue = [40, 210, 20, 260][v];
    const gr = g.createRadialGradient(c, c, 0, c, c, c * 0.35); gr.addColorStop(0, 'rgba(255,245,220,1)'); gr.addColorStop(1, 'rgba(255,230,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 900; i++) {
      const arm = i % 2, d = r() ** 0.8, a = arm * Math.PI + d * 5.5 + (r() - 0.5) * 0.7, rr = d * c * 0.95;
      g.fillStyle = `hsla(${hue + r() * 40},80%,${60 + r() * 30}%,${0.5 * (1 - d) + 0.15})`;
      g.beginPath(); g.arc(c + Math.cos(a) * rr, c + Math.sin(a) * rr, 1 + r() * 3, 0, TAU); g.fill();
    }
  }));
  const gr = rng(77);
  for (let i = 0; i < 320; i++) {
    const u = gr() * 2 - 1, a = gr() * TAU, s = Math.sqrt(1 - u * u), R = 135 * gr() ** 0.5;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: galT[i % 4], transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(s * Math.cos(a) * R, u * R, s * Math.sin(a) * R); m.rotation.set(gr() * TAU, gr() * TAU, 0); m.scale.setScalar(5 + gr() * 9); scene.add(m);
  }
  // 観測できる宇宙の境目（縁が光る球）
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),3.); gl_FragColor=vec4(vec3(.35,.55,1.)*(f*1.3+.04),1.); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  })); scene.add(bubble);
  const col = makeStack({ lit: false }); scene.add(col);
  const LEN = 100 * 1072 / 465, look = V3();
  function update(t) {
    const k = sstep(CUT.cosmos, TL.DUR, t), Dc = lerp(560, 760, k), az = 0.5 + (t - CUT.cosmos) * 0.08;
    const w = Dc * 0.007;
    col.setSize(w, LEN, w); col.position.set(0, -LEN / 2, 0);
    look.set(0, -8, 0);
    cam.position.set(look.x + Math.sin(az) * Dc * 0.97, look.y + Dc * 0.1, look.z + Math.cos(az) * Dc * 0.97); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.55 };
}

const HEADER = '0.1mmの紙を折るたび厚さ2倍';
const STAMPS = TL.STAMPS.map(([n, text, dur]) => [F[n], text, dur]);

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), city = buildCity(stage), earth = buildEarth(stage), solar = buildSolar(stage), cosmos = buildCosmos(stage);
  const pick = t => (t < CUT.city ? room : t < CUT.earth ? city : t < CUT.solar ? earth : t < CUT.cosmos ? solar : cosmos);

  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, '紙を<br><b>42回折ると</b><br>月に届く');
    ui.header(t, HEADER, { to: CUT.end });
    if (t >= F[1] && t < CUT.end) {
      const n = foldsAt(t), [v, u] = thick(n);
      ui.counter(t, { pill: n + '回目', label: '厚さ', num: v, unit: u, color: n >= 43 ? '#fff' : n >= 8 ? '#ff5a3c' : '#ffe033', popAt: n > 42 && n < 103 ? -9 : F[n] });
    }
    ui.el.stamp.style.fontSize = t >= CUT.cosmos ? '76px' : '';
    ui.stamp(t, STAMPS);
    ui.note(t, '※人間はだいたい7回が限界', ...TL.NOTE1);
    ui.note(t, '※このとき紙の幅は原子より細い', ...TL.NOTE2);
    ui.flash(t, CUT.city); ui.flash(t, CUT.earth); ui.flash(t, CUT.solar, { pre: 0.15, post: 0.4 }); ui.flash(t, CUT.cosmos, { pre: 0.15, post: 0.5 });
    ui.fade(t, TL.DUR, 0.4);
  }
  return { frame };
}
