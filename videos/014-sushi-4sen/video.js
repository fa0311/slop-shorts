// 014 危険な寿司4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeSushi, makePlate, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '危険な寿司4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;

// ============ 共通の小道具 ============
// 回転寿司のカウンターとレーン（001 の店内から写した）
function addCounter(scene) {
  const counter = mesh(new THREE.CylinderGeometry(3.75, 3.75, 1.0, 72), M(0xd9a05b, { roughness: 0.5 })); counter.position.y = 0.5; scene.add(counter);
  const edge = mesh(new THREE.TorusGeometry(3.75, 0.06, 8, 96), M(0x6b3f1d)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.0; scene.add(edge);
  const belt = mesh(new THREE.RingGeometry(2.45, 3.5, 96), M(0x2d3340, { roughness: 0.4, metalness: 0.3 }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 1.012; scene.add(belt);
  const island = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.35, 64), M(0xf2e3c6)); island.position.y = 0.675; scene.add(island);
  const islandTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 64), M(0x8a5a2b), false); islandTop.position.y = 1.36; scene.add(islandTop);
}
// 001 の店の床
function addFloor(scene) {
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [10, 10]);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
}
// 回る台：白い円柱（半径1.3、高さ0.15）、上面 y=1.0
function makeTable() {
  const g = new THREE.Group();
  const top = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.15, 64), M(0xffffff, { roughness: 0.4 })); top.position.y = 1.0 - 0.075; g.add(top);
  return g;
}
const tableAngle = t => TAU * t / TL.TABLE_PERIOD;
const cam4 = (cam, k = 0) => { const p = V3(0, 3.0, 8), look = V3(0, 1.5, 0); cam.position.copy(p).lerp(look, k); cam.lookAt(look); };

// ============ 題名：暗い台と寿司の影 ============
function buildTitle(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141a2a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.1, sun: 0.6, env: 0.05 });
  const table = makeTable(); scene.add(table);
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  ['maguro', 'tamago', 'kappa', 'ebi'].forEach((ty, i) => {
    const su = makeSushi(ty); su.scale.setScalar(1.6); su.traverse(o => { if (o.isMesh) o.material = black; });
    const a = i / 4 * TAU; su.position.set(Math.cos(a) * 0.8, 1.0, Math.sin(a) * 0.8); su.rotation.y = -a; table.add(su);
  });
  function update(t) { table.rotation.y = tableAngle(t); cam.position.set(0, 3.2, 9); cam.lookAt(0, 1.6, 0); }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ ①光速マグロ ============
function buildLight(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24140f);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [5, 14, 7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 0); scene.add(warm);
  addFloor(scene);
  const wallM = M(0x8c3b2a, { roughness: 0.9 });
  for (const [x, z, ry] of [[0, -8.5, 0], [-7.5, -1, Math.PI / 2], [7.5, -1, Math.PI / 2]]) { const wl = mesh(new THREE.BoxGeometry(16, 8, 0.4), wallM); wl.position.set(x, 4, z); wl.rotation.y = ry; scene.add(wl); }
  addCounter(scene);
  // 光の輪：発光する白い輪（半径3.0、太さ0.12）、y=1.15
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.12, 12, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(1.6) }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.15; scene.add(ring);
  // 1秒に6周するマグロ（皿つき、1.25倍）
  const tuna = new THREE.Group(); const pl = makePlate(0xf5b301); const su = makeSushi('maguro'); su.position.y = 0.06; pl.add(su); tuna.add(pl); tuna.scale.setScalar(1.25); scene.add(tuna);
  // 主人公
  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xf5b301, sticks: true }); hero.g.position.set(0, 0, -5.0); hero.g.scale.setScalar(1.3); scene.add(hero.g);
  function update(t) {
    const a = -Math.PI / 2 - TAU * TL.RING_REV * (t - CUT.s1);
    tuna.position.set(Math.cos(a) * 3.0, 1.15, Math.sin(a) * 3.0); tuna.rotation.y = -a;
    // 箸を伸ばして空振り（001 の動きから）
    let reach = 0; for (const rt of TL.REACH_T) reach = Math.max(reach, bump(t, rt + 0.1, 0.17));
    hero.inner.rotation.x = 0.28 * reach;
    hero.armR.rotation.x = -(0.35 + 1.15 * reach); hero.armR.rotation.z = 0.25 * (1 - reach);
    hero.armL.rotation.x = -0.3; hero.armL.rotation.z = -0.25;
    hero.head.rotation.x = -0.55 + 0.35 * reach;
    const ey = 1 + 0.6 * sstep(CUT.s1, TL.CAP_T, t); hero.eyes.forEach(e => e.scale.setScalar(ey)); hero.mouth.scale.set(1, 0.5 + 1.2 * sstep(CUT.s1, TL.CAP_T, t), 0.4);
    // 4.0秒に帽子が後ろへ飛ぶ
    const tau = t - TL.CAP_T;
    if (tau > 0) { hero.cap.position.set(Math.sin(tau * 3) * 0.6, 0.12 + 6 * tau - 2 * tau * tau, -7 * tau); hero.cap.rotation.set(tau * 9, tau * 4, 0); }
    else { hero.cap.position.set(0, 0.12, 0); hero.cap.rotation.set(-0.55, 0, 0); }
    // カメラ（001 の店内と同じ）＋画面のゆれ 0.08
    const sh = 0.08;
    cam.position.set(sh * Math.sin(t * 53), 10.4 + sh * Math.sin(t * 67 + 1), 8.3 + sh * 0.5 * Math.sin(t * 59 + 2));
    cam.lookAt(0, 1.6, -3.1);
  }
  return { scene, cam, update, samples: () => 48, bloom: () => 0.9 };
}

// ============ ②たまご ============
function buildEgg(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1ede4);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const table = makeTable(); scene.add(table);
  const pl = makePlate(0xffffff); pl.scale.setScalar(3); pl.position.y = 1.0; table.add(pl);
  const su = makeSushi('tamago'); su.scale.setScalar(3); su.position.y = 1.0 + 0.06 * 3; table.add(su);
  function update(t) { table.rotation.y = tableAngle(t); cam4(cam, 0.04 * sstep(CUT.s2, CUT.s3, t)); }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ ③誰にも取られなかったかっぱ巻き ============
function buildKappa(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x060a18);
  const cam = new THREE.PerspectiveCamera(70, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.08, sun: 0.0, env: 0.02 });
  addFloor(scene); addCounter(scene);
  // 空の椅子6脚（半径4.75 に等間隔）
  const seatM = M(0x8b1e2d), legM = M(0x555a66, { metalness: 0.6, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * TAU, c = new THREE.Group();
    const seat = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.12, 24), seatM); seat.position.y = 0.95; c.add(seat);
    const leg = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), legM); leg.position.y = 0.45; c.add(leg);
    c.position.set(Math.cos(a) * 4.75, 0, Math.sin(a) * 4.75); scene.add(c);
  }
  // かっぱ巻き（皿つき、1.25倍）
  const kappa = new THREE.Group(); const pl = makePlate(0x2f7df6); const su = makeSushi('kappa'); su.position.y = 0.06; pl.add(su); kappa.add(pl); kappa.scale.setScalar(2.6); scene.add(kappa);
  // 上からの青白いスポットライト。光の筋が見えるように薄い円錐も置く
  const spot = new THREE.SpotLight(0xcfe0ff, 9, 0, 0.2, 0.5, 0); spot.castShadow = true; scene.add(spot); scene.add(spot.target);
  const beamH = 7.5, beam = new THREE.Mesh(new THREE.ConeGeometry(beamH * Math.tan(0.2), beamH, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xcfe0ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  scene.add(beam);
  function update(t) {
    const a = Math.PI / 2 - TAU * (t - CUT.s3) / TL.KAPPA_PERIOD, x = Math.cos(a) * 3.0, z = Math.sin(a) * 3.0;
    kappa.position.set(x, 1.02, z); kappa.rotation.y = -a;
    spot.position.set(x, 1.02 + beamH, z); spot.target.position.set(x, 1.02, z);
    beam.position.set(x, 1.02 + beamH / 2, z);
    const k = sstep(CUT.s3, CUT.s4, t), p = V3(0, 4.5, 10.5), look = V3(0, 1.0, 0), dir = look.clone().sub(p).normalize();
    cam.position.copy(p).addScaledVector(dir, TL.CAM3_PUSH * k); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.3 };
}

// ============ ④皿 ============
function buildPlate(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xffd23f);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const table = makeTable(); scene.add(table);
  const pl = makePlate(0xf5b301); pl.scale.setScalar(3.5); pl.position.y = 1.0; scene.add(pl);
  // 紙吹雪 250枚（010 から）
  const N = 250, COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.08, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  conf.frustumCulled = false; scene.add(conf);
  const r = rng(14), cc = new THREE.Color(), cf = [];
  for (let i = 0; i < N; i++) {
    conf.setColorAt(i, cc.setHex(COLS[i % COLS.length]));
    cf.push({ x: (r() - 0.5) * 5.0, z: -2 + r() * 4.5, v: 3 + 2 * r(), d: r() * 2.0, ph: r() * TAU, w: 1 + 2 * r(), ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize() });
  }
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(1, 1, 1);
  function update(t) {
    table.rotation.y = tableAngle(t);
    pl.rotation.y = TAU * TL.PLATE_REV * t;
    for (let i = 0; i < N; i++) {
      const c = cf[i], tau = t - CUT.s4;
      const y = 5.2 - ((c.v * tau + c.d) % 7.4);
      P.set(c.x + 0.3 * Math.sin(c.w * TAU * tau * 0.5 + c.ph), y, c.z);
      Q.setFromAxisAngle(c.ax, c.ph + 6 * tau); Mx.compose(P, Q, S); conf.setMatrixAt(i, Mx);
    }
    conf.instanceMatrix.needsUpdate = true;
    cam4(cam);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5 };
}

// ============ 最後の真っ黒 ============
function buildBlack() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 10);
  return { scene, cam, update() {}, samples: () => 1, bloom: () => 0 };
}

// ============ 自分で出す文字（番号・名前・説明文・独り言） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const base = 'opacity:0;left:540px;will-change:transform;';
  const num = mk(base + 'top:205px;font-size:64px;background:#e5484d;padding:2px 34px 8px;border-radius:999px;border:8px solid #000;-webkit-text-stroke:0;');
  const name = mk(base + 'top:340px;-webkit-text-stroke:10px #000;');
  const desc = mk(base + 'top:1420px;font-size:68px;-webkit-text-stroke:8px #000;');
  const mono = TL.MONO.map((_, i) => mk(base + `top:${1370 + 96 * i}px;font-size:60px;font-weight:700;-webkit-text-stroke:0;line-height:1;`));
  return function draw(t) {
    const n = pick(TL.NUMS, t);
    num.style.opacity = n ? 1 : 0; if (n) { num.textContent = n[2]; num.style.transform = 'translate(-50%,-50%)'; }
    const nm = pick(TL.NAMES, t);
    name.style.opacity = nm ? 1 : 0;
    if (nm) { name.innerHTML = nm[2]; name.style.fontSize = (nm[3] === 2 ? 80 : 96) + 'px'; name.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - nm[0]) / 0.15))})`; }
    const d = pick(TL.DESCS, t);
    desc.style.opacity = d ? 1 : 0; if (d) { desc.textContent = d[2]; desc.style.transform = 'translate(-50%,-50%)'; }
    TL.MONO.forEach(([a, b, s], i) => {
      const e = mono[i], on = t >= a && t < b;
      e.style.opacity = on ? 0.9 * clamp((t - a) / 0.4) : 0; e.textContent = s; e.style.transform = 'translate(-50%,-50%)';
    });
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const title = buildTitle(stage), light = buildLight(stage), egg = buildEgg(stage), kappa = buildKappa(stage), plate = buildPlate(stage), black = buildBlack();
  const scenes = t => (t < CUT.s1 ? title : t < CUT.s2 ? light : t < CUT.s3 ? egg : t < CUT.s4 ? kappa : t < CUT.end ? plate : black);
  const text = createText();
  // 縁取りの角の描き残しを防ぐため、ui の文字も別の層にする（NOTES.md）
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(scenes(t), t, FPS);
    ui.title(t, '危険な寿司<br><b>4選</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '危険な寿司4選', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
  }
  return { frame };
}
