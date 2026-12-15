// 004 もしも81億人が同時に傘を開いたら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makeSushi, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { textMask, imageGrid } from '../../lib/mosaic.js';
import { clamp, lerp, sstep, rng, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも81億人が同時に傘を開いたら', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
// 地色5色
const BASE = [0xe5484d, 0x2f7df6, 0x22b573, 0x8b5cf6, 0xff7a45];
const GOLD = 2.39996;
const Q = new THREE.Quaternion(), P = V3(), S = V3(), B = new THREE.Matrix4(), UP = V3(0, 1, 0);

// 現れてから 0.15 秒で拡大率 0→1
const grow = (t, t0) => (t < t0 ? 0 : clamp((t - t0) / TL.POP));
// 主人公の傘と柄：2.0〜2.15秒で 0→1.3、2.15〜2.35秒で 1.3→1
const heroPop = t => {
  const { at, peak, end, over } = TL.OPEN;
  if (t < at) return 0;
  if (t < peak) return lerp(0, over, (t - at) / (peak - at));
  return lerp(over, 1, clamp((t - peak) / (end - peak)));
};
// 番号 i が現れる倍増の時刻（場面A：番号が「人数−1」未満なら現れる）
const crowdAt = i => { for (let n = 0; n <= TL.DBL_N; n++) if (i < 2 ** n - 1) return TL.DBL_T[n]; return Infinity; };

function instances(geo, n, sh = false) {
  const m = new THREE.InstancedMesh(geo, M(0xffffff), n);
  m.castShadow = sh; m.receiveShadow = true; m.frustumCulled = false; return m;
}
function paint(m, colors) { const c = new THREE.Color(); colors.forEach((h, i) => m.setColorAt(i, c.setHex(h))); }
function setAt(m, i, pos, s, quat = Q.identity()) { B.compose(pos, quat, S.set(s, s, s)); m.setMatrixAt(i, B); }

// 主人公と傘（場面A と場面D で同じ形）。円錐の底の中心 (0.3, 3.5, 0.2)、柄は円錐の中心の真下で下端 y=1.5
function makeHero(scene) {
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(hero.g);
  const cone = mesh(new THREE.ConeGeometry(1.3, 0.6, 16), M(0xe5484d)); cone.position.set(0.3, 3.5 + 0.3, 0.2); scene.add(cone);
  const handle = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 12), M(0x444444)); handle.position.set(0.3, 1.5 + 1.15, 0.2); scene.add(handle);
  return { hero, cone, handle };
}

// ============ 場面A：広場 ============
function buildSquare(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c4d0);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.5, sun: 1.5, range: 45, size: 4096 });
  const floor = mesh(new THREE.PlaneGeometry(400, 400), M(0x8f9aa8), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const { hero, cone, handle } = makeHero(scene);
  // 並べ方A：格子の点を原点から近い順に並べる（(0,0) は主人公なので除く）
  const pts = [];
  for (let ix = -16; ix <= 15; ix++) for (let iz = -16; iz <= 15; iz++) if (ix || iz) pts.push([ix * 2.6, iz * 2.6]);
  pts.sort((a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2));
  const NA = 1024, at = Array.from({ length: NA }, (_, i) => (pts[i] ? crowdAt(i) : Infinity));
  const bodies = instances(new THREE.CapsuleGeometry(0.35, 0.9, 6, 12), NA, true); paint(bodies, Array(NA).fill(0x3a4252)); scene.add(bodies);
  const umbs = instances(new THREE.ConeGeometry(1.0, 0.45, 8), NA, true); scene.add(umbs);
  { const r = rng(5); paint(umbs, Array.from({ length: NA }, () => BASE[Math.floor(r() * BASE.length)])); }
  function update(t) {
    hero.armR.rotation.x = TL.ARM.x * sstep(TL.ARM.from, TL.ARM.to, t);
    const s = heroPop(t); cone.scale.setScalar(s); handle.scale.setScalar(s);
    for (let i = 0; i < NA; i++) {
      const p = pts[i] || [0, 0], k = grow(t, at[i]);
      setAt(bodies, i, P.set(p[0], 0.95, p[1]), k);
      setAt(umbs, i, P.set(p[0], 2.0 + 0.225, p[1]), k);
    }
    bodies.instanceMatrix.needsUpdate = true; umbs.instanceMatrix.needsUpdate = true;
    const { from, len, h0, hk, d0, dk } = TL.CAM_A, k = Math.max(0, (t - from) / len);
    cam.position.set(0, h0 * hk ** k, d0 * dk ** k); cam.lookAt(0, 2.4, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面B：街（隠し絵） ============
// ない画像を読みに行くとブラウザが「ページのエラー」を出して検査に落ちるので、先にフォルダの一覧で有無を確かめる
async function cityColors(cols, rows) {
  try {
    const grid = await imageGrid('004-mosaic.png', cols, rows); if (!grid) throw new Error('画像なし');
    return grid;
  } catch {
    const mask = textMask(['114', '514'], cols, rows), r = rng(6);
    return mask.map(on => (on ? 0xffffff : BASE[Math.floor(r() * BASE.length)]));
  }
}
async function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xb9c4d0);
  const cam = new THREE.PerspectiveCamera(50, W / H, 1, 6000); cam.up.set(0, 0, -1);
  lights(scene, stage, { amb: 0.5, sun: 1.5, range: 10 });
  const floor = mesh(new THREE.PlaneGeometry(4000, 4000), M(0x6f7c8a), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 隠し絵は粗く、並びも不ぞろいにする（42×42 = 1764本）。色は4色だけに丸める（顔・服と髪・ブラインド・壁）
  const C = 42, R = 42, N = C * R, SP = 3.5, umbs = instances(new THREE.ConeGeometry(1.0, 0.45, 6), N); scene.add(umbs);
  const PAL = [0xa1736b, 0x3e343f, 0x979f9b, 0xc9bfb6], ch = c => [c >> 16 & 255, c >> 8 & 255, c & 255];
  const near = (c, col) => { const [r0, g0, b0] = ch(c); let best = PAL[0], bd = 1e9; for (const p of PAL) { const [r1, g1, b1] = ch(p), d = (r0 - r1) ** 2 + (g0 - g1) ** 2 + (b0 - b1) ** 2; if (d < bd) { bd = d; best = p; } }
    // 壁に落ちた影は灰色で、顔の茶色に近いと判定されやすい。赤みの弱い色は顔にせず、壁かブラインドのうち近いほうにする
    if (best === PAL[0] && r0 - b0 < 34) { const dist = p => { const [r1, g1, b1] = ch(p); return (r0 - r1) ** 2 + (g0 - g1) ** 2 + (b0 - b1) ** 2; }; best = col > C / 2 || dist(PAL[3]) <= dist(PAL[2]) ? PAL[3] : PAL[2]; }
    if (col > C / 2 && best === PAL[2]) best = PAL[3]; // 右半分にブラインドはない（影が緑がかって判定されたもの）
    return best; };
  paint(umbs, (await cityColors(C, R)).map((c, i) => near(c, i % C)));
  const jr = rng(12);
  const pos = Array.from({ length: N }, (_, i) => [((i % C) - (C - 1) / 2) * SP + (jr() - 0.5) * 2.4, (Math.floor(i / C) - (R - 1) / 2) * SP + (jr() - 0.5) * 2.4]);
  const size = pos.map(() => 2.0 + jr() * 0.9);
  const r = rng(9), at = pos.map(() => TL.CITY.start + TL.CITY.spread * r());
  function update(t) {
    for (let i = 0; i < N; i++) setAt(umbs, i, P.set(pos[i][0], 2.225 + i % 7 * 0.2, pos[i][1]), grow(t, at[i]) * size[i]);
    umbs.instanceMatrix.needsUpdate = true;
    const { h0, h1, len, hold, h2 } = TL.CAM_B;
    const h = t < hold ? h0 * (h1 / h0) ** Math.min(1, (t - CUT.city) / len) : lerp(h1, h2, clamp((t - hold) / (CUT.earth - hold)));
    cam.position.set(0, h, -22); cam.lookAt(0, 0, -22);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面C：地球と巨人 ============
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2000, 8, 2000));
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: sunDir.clone().multiplyScalar(120).toArray(), range: 90 });
  const spin = new THREE.Group(); scene.add(spin);
  const earth = makeEarth(sunDir); spin.add(earth.g);
  const N = TL.EARTH.n, umbs = instances(new THREE.ConeGeometry(0.32, 0.15, 6), N); spin.add(umbs);
  { const cols = [...BASE, 0xffffff, 0xffd23f], r = rng(8); paint(umbs, Array.from({ length: N }, () => cols[Math.floor(r() * cols.length)])); }
  const nrm = Array.from({ length: N }, (_, i) => { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), a = i * GOLD; return V3(r * Math.cos(a), y, r * Math.sin(a)); });
  const at = nrm.map(n => TL.EARTH.start + TL.EARTH.spread * Math.acos(clamp(n.dot(nrm[0]), -1, 1)) / Math.PI);
  const quat = nrm.map(n => new THREE.Quaternion().setFromUnitVectors(UP, n));
  // 巨人と傘の柄
  const giant = makeFigure({ shirt: 0x2f7df6, standing: true });
  giant.g.scale.setScalar(22); giant.g.position.set(-14, -78, 0); giant.armR.rotation.x = TL.ARM.x; scene.add(giant.g);
  const pole = mesh(new THREE.CylinderGeometry(0.5, 0.5, 62, 24), M(0x444444)); pole.position.y = -31; scene.add(pole);
  function update(t) {
    earth.u.ct.value = t * 0.02;
    spin.rotation.y = TL.EARTH.spin * (t - CUT.earth);
    for (let i = 0; i < N; i++) setAt(umbs, i, P.copy(nrm[i]).multiplyScalar(10 + 0.1 + 0.075), grow(t, at[i]), quat[i]);
    umbs.instanceMatrix.needsUpdate = true;
    giant.g.visible = pole.visible = t >= CUT.giant;
    const { d0, d1, pull, d2, d3, lookY } = TL.CAM_C;
    const k = clamp((t - CUT.giant) / (pull - CUT.giant));
    const d = t < CUT.giant ? lerp(d0, d1, clamp((t - CUT.earth) / (CUT.giant - CUT.earth)))
      : t < pull ? lerp(d1, d2, k) : lerp(d2, d3, clamp((t - pull) / (CUT.sky - pull)));
    cam.position.set(0, 14, d); cam.lookAt(0, lookY * k, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面D：青空とマグロ ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x5ab4ff);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const ground = mesh(new THREE.PlaneGeometry(200, 200), M(0x7dbb68), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff3b0).multiplyScalar(2) }));
  sun.position.set(1.0, 5.0, -4); scene.add(sun);
  const { hero, cone } = makeHero(scene);
  hero.armR.rotation.x = TL.ARM.x;
  const tuna = makeSushi('maguro'); scene.add(tuna);
  function update(t) {
    hero.head.rotation.x = TL.LOOK.x * sstep(TL.LOOK.from, TL.LOOK.to, t);
    const c = clamp((t - TL.CLOSE.from) / (TL.CLOSE.to - TL.CLOSE.from));
    cone.scale.set(lerp(1, 0.15, c), lerp(1, 1.8, c), lerp(1, 0.15, c));
    // 目：18.2秒から横線、19.4秒から丸に戻して1.5倍
    hero.eyes.forEach(e => (t >= TL.TUNA.land ? e.scale.setScalar(1.5) : e.scale.set(1, t >= TL.SAD ? 0.18 : 1, 1)));
    // マグロ：18.9〜19.4秒に落ちて、頭の上に載る
    const { from, land, y, k, scale } = TL.TUNA;
    tuna.scale.setScalar(t >= from ? scale : 0);
    tuna.position.set(0, t < land ? y + k * (land - t) ** 2 : y, 0);
    hero.head.position.y = 2.55 - (t >= land ? TL.SINK.depth * (1 - clamp((t - land) / TL.SINK.len)) : 0);
    cam.position.set(0, 2.4, lerp(TL.CAM_D.d0, TL.CAM_D.d1, clamp((t - TL.CAM_D.from) / (TL.DUR - TL.CAM_D.from)))); cam.lookAt(0, 2.6, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5, anchors };
}

export default async function ({ ui }) {
  const stage = createStage();
  const square = buildSquare(stage), city = await buildCity(stage), earth = buildEarth(stage), sky = buildSky(stage);
  const pick = t => (t < CUT.city ? square : t < CUT.earth ? city : t < CUT.sky ? earth : sky);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも81億人が<br><b>同時に傘</b>を<br>開いたら', TL.TITLE);
    ui.header(t, 'もしも81億人が同時に傘を開いたら', TL.HEADER);
    if (t >= TL.COUNTER.from && t < TL.COUNTER.to) {
      const n = TL.dblAt(t), v = 2 ** n;
      const num = v >= TL.CAP ? '81億' : fmtJP(v);
      ui.counter(t, { pill: '傘', num, unit: '本', ...(n >= TL.POP_RED_N ? { color: '#ff5a3c' } : {}), popAt: TL.DBL_T[n] });
    }
    ui.stamp(t, TL.STAMPS);
    ui.bubble(t, [TL.BUBBLE], sc.anchors?.hero(), sc.cam, 0);
    ui.big(t, TL.BIG);
    ui.flash(t, CUT.city); ui.flash(t, CUT.earth);
    ui.fade(t, TL.FADE.at, TL.FADE.half);
    ui.fade(t, TL.END_FADE.at, TL.END_FADE.half);
  }
  return { frame };
}
