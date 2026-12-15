// 004 もしも81億人が同時に傘を開いたら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { clamp, lerp, sstep, rng, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも81億人が同時に傘を開いたら', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const COLORS = [0xe5484d, 0x2f7df6, 0xffd23f, 0x22b573, 0x8b5cf6, 0xff7a45, 0xffffff];
const GOLD = 2.39996;
const Q = new THREE.Quaternion(), P = V3(), S = V3(), B = new THREE.Matrix4(), UP = V3(0, 1, 0);

// 現れてから 0.15 秒で拡大率 0→1
const grow = (t, t0) => (t < t0 ? 0 : clamp((t - t0) / TL.POP));
// 主人公の傘：0.15 秒で 0→1、そのあと 1.3 倍まで行って戻る
const heroPop = (t) => (t < TL.OPEN ? 0 : grow(t, TL.OPEN) + 0.3 * Math.sin(Math.PI * clamp((t - TL.OPEN - TL.POP) / 0.2)));
// 番号 i が現れる倍増の時刻（場面A：番号が「人数−1」未満なら現れる）
const crowdAt = i => { for (let n = 0; n <= TL.DBL_N; n++) if (i < 2 ** n - 1) return TL.DBL_T[n]; return Infinity; };

function coloredInstances(geo, n, seed, sh = false) {
  const m = new THREE.InstancedMesh(geo, M(0xffffff), n), r = rng(seed), c = new THREE.Color();
  for (let i = 0; i < n; i++) m.setColorAt(i, c.setHex(COLORS[Math.floor(r() * COLORS.length)]));
  m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function setAt(m, i, pos, s, quat = Q.identity()) { B.compose(pos, quat, S.set(s, s, s)); m.setMatrixAt(i, B); }

// 主人公と傘（場面A と場面D で同じ形）
function makeHero(scene) {
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.stool.visible = false; scene.add(hero.g);
  const hand = V3(0, -0.86, 0).applyAxisAngle(V3(1, 0, 0), -2.6).add(V3(0.6, 1.98, 0));
  const umb = new THREE.Group(); umb.position.set(hand.x, 0, hand.z); scene.add(umb);
  const cone = mesh(new THREE.ConeGeometry(1.3, 0.6, 16), M(0xe5484d)); cone.position.y = 3.5 + 0.3; umb.add(cone);
  const handle = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.2, 12), M(0x444444)); handle.position.y = hand.y + 1.1; umb.add(handle);
  return { hero, umb, cone, handle };
}

// ============ 場面A：広場 ============
function buildSquare(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24304a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.5, sun: 1.5, range: 45, size: 4096 });
  const floor = mesh(new THREE.PlaneGeometry(200, 200), M(0x8f9aa8), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const { hero, umb, cone, handle } = makeHero(scene);
  // 格子の点を原点から近い順に並べる（(0,0) は主人公なので除く）
  const pts = [];
  for (let ix = -16; ix <= 15; ix++) for (let iz = -16; iz <= 15; iz++) if (ix || iz) pts.push([ix * 2.6, iz * 2.6]);
  pts.sort((a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2));
  const NA = 1024, at = pts.map((_, i) => crowdAt(i));
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.35, 0.9, 6, 12), M(0x3a4252), NA); bodies.castShadow = true; bodies.receiveShadow = true; bodies.frustumCulled = false; scene.add(bodies);
  const umbs = coloredInstances(new THREE.ConeGeometry(1.0, 0.45, 8), NA, 5, true); scene.add(umbs);
  function update(t) {
    hero.armR.rotation.x = -2.6 * sstep(TL.ARM.from, TL.ARM.to, t);
    const s = heroPop(t); cone.scale.setScalar(s); handle.visible = t >= TL.OPEN;
    for (let i = 0; i < NA; i++) {
      const p = pts[i], on = p && t >= at[i];
      setAt(bodies, i, P.set(p ? p[0] : 0, 0.95, p ? p[1] : 0), on ? 1 : 0);
      setAt(umbs, i, P.set(p ? p[0] : 0, 2.0 + 0.225, p ? p[1] : 0), on ? grow(t, at[i]) : 0);
    }
    bodies.instanceMatrix.needsUpdate = true; umbs.instanceMatrix.needsUpdate = true;
    const k = clamp((t - TL.DBL0) / (CUT.city - TL.DBL0));
    cam.position.set(0, 3 * 20 ** k, 9 * 5.56 ** k); cam.lookAt(0, 2.2, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面B：街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24304a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 6000);
  lights(scene, stage, { amb: 0.5, sun: 1.5, range: 10 });
  const floor = mesh(new THREE.PlaneGeometry(4000, 4000), M(0x6f7c8a), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const N = TL.CITY_N, umbs = coloredInstances(new THREE.ConeGeometry(1.0, 0.45, 6), N, 6); scene.add(umbs);
  const pos = Array.from({ length: N }, (_, i) => { const r = 1.5 * Math.sqrt(i), a = i * GOLD; return [r * Math.cos(a), r * Math.sin(a)]; });
  // 個数 = N×((t−6)/4)² なので、番号 i が現れる時刻は 6 + 4√(i/N)
  const at = pos.map((_, i) => CUT.city + TL.CITY_LEN * Math.sqrt(i / N));
  function update(t) {
    for (let i = 0; i < N; i++) setAt(umbs, i, P.set(pos[i][0], 2.225, pos[i][1]), grow(t, at[i]));
    umbs.instanceMatrix.needsUpdate = true;
    const h = 80 * (340 / 80) ** clamp((t - CUT.city) / TL.CITY_LEN);
    cam.position.set(0, h, h * 0.35); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面C：地球 ============
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2000, 8, 2000));
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: sunDir.clone().multiplyScalar(30).toArray(), range: 12 });
  const spin = new THREE.Group(); scene.add(spin);
  const earth = makeEarth(sunDir); spin.add(earth.g);
  const N = TL.EARTH_N, umbs = coloredInstances(new THREE.ConeGeometry(0.32, 0.15, 6), N, 8); spin.add(umbs);
  const nrm = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * GOLD; return V3(r * Math.cos(a), y, r * Math.sin(a)); });
  const at = nrm.map(n => TL.EARTH_START + TL.EARTH_SPREAD * Math.acos(clamp(n.dot(nrm[0]), -1, 1)) / Math.PI);
  const quat = nrm.map(n => new THREE.Quaternion().setFromUnitVectors(UP, n));
  function update(t) {
    earth.u.ct.value = t * 0.02;
    spin.rotation.y = TL.EARTH_SPIN * (t - CUT.earth);
    for (let i = 0; i < N; i++) setAt(umbs, i, P.copy(nrm[i]).multiplyScalar(10 + 0.1 + 0.075), t >= at[i] ? 1 : 0, quat[i]);
    umbs.instanceMatrix.needsUpdate = true;
    const d = lerp(46, 34, clamp((t - CUT.earth) / (CUT.full - CUT.earth)));
    cam.position.set(0, 12, d); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面D：青空 ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x5ab4ff);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff3b0).multiplyScalar(3) }));
  sun.position.set(2.2, 6.6, -6); scene.add(sun); // 台本は (3.5, 9, -6) だが画角40度の外に出るため、画面に入る位置へ寄せた
  const { hero, umb } = makeHero(scene);
  function update(t) {
    const down = sstep(TL.LOWER.from, TL.LOWER.from + TL.LOWER.len, t);
    hero.armR.rotation.x = lerp(-2.6, -0.4, down);
    umb.position.y = -1.4 * down;
    hero.head.rotation.x = -0.5 * sstep(TL.LOOK.from, TL.LOOK.from + TL.LOOK.len, t);
    const sad = t >= CUT.sad ? 0.18 : 1;
    hero.eyes.forEach(e => e.scale.set(1, sad, 1));
    cam.position.set(0, 2.6, lerp(7.5, 6.5, clamp((t - CUT.sad) / (TL.DUR - CUT.sad)))); cam.lookAt(0, 2.6, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const square = buildSquare(stage), city = buildCity(stage), earth = buildEarth(stage), sky = buildSky(stage);
  const pick = t => (t < CUT.city ? square : t < CUT.earth ? city : t < CUT.sky ? earth : sky);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも81億人が<br><b>同時に傘</b>を<br>開いたら', TL.TITLE);
    ui.header(t, 'もしも81億人が同時に傘を開いたら', TL.HEADER);
    if (t >= TL.COUNTER.from && t < TL.COUNTER.to) {
      const n = TL.dblAt(t), v = 2 ** n;
      const num = v >= TL.CAP ? '81億' : v < 10 ? String(v) : fmtJP(v);
      ui.counter(t, { pill: '傘', num, unit: '本', color: n >= TL.POP_RED_N ? '#ff5a3c' : '#ffe033', popAt: TL.DBL_T[n] });
    }
    ui.stamp(t, TL.STAMPS);
    ui.bubble(t, [TL.BUBBLE], sc.anchors?.hero(), sc.cam, 0);
    ui.big(t, TL.BIG);
    ui.flash(t, CUT.city); ui.flash(t, CUT.earth);
    ui.fade(t, TL.FADE.at, TL.FADE.half);
  }
  return { frame };
}
