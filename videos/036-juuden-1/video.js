// 036 充電1%がいちばん長い
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, T, ACT_AT, ACT_LEN, CHECK, FLASHES } = TL;
export const meta = { title: '充電1%がいちばん長い', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const inAct = (t, i) => t >= ACT_AT[i] && t < ACT_AT[i] + ACT_LEN;
// 首をかしげる量（check の時刻から 0.8秒、0→1→0）
const tilt = t => { let v = 0; for (const c of CHECK) { const k = (t - c) / 0.8; if (k >= 0 && k < 1) v = Math.sin(Math.PI * k); } return v; };

// 立ち姿の人物の脚を、腰を軸に振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// ひげ（顎の下の楕円球）
function addBeard(f) {
  // 口のすぐ下を付け根にして、下へ伸びる（胸の前に垂れる）
  const b = mesh(new THREE.SphereGeometry(1, 24, 16), M(0x3a2a1c, { roughness: 0.9 }), false);
  const g = new THREE.Group(); g.position.set(0, -0.24, 0.36); g.add(b); b.scale.set(0.36, 0.4, 0.24); b.position.y = -0.36; f.head.add(g); return g;
}
// スマホ（腕の先に付ける）。画面は +y（肩の側＝顔の側）
function makePhone() {
  const g = new THREE.Group();
  const body = mesh(new RoundedBox(0.22, 0.035, 0.4), M(0x15161a, { roughness: 0.3 })); g.add(body);
  const scrM = glowM(0xbfe3ff, 1.3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.36), scrM); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.019; g.add(scr);
  return { g, scrM };
}
function RoundedBox(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
// 先端が原点、-y へ伸びる円錐（光の筋）
function beamCone(r, len, color, opacity) {
  const geo = new THREE.ConeGeometry(r, len, 32, 1, true); geo.translate(0, -len / 2, 0); geo.rotateX(Math.PI);
  // rotateX(π) で先端が原点・+y へ伸びる形にし、aim で向ける
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
}
const UP = V3(0, 1, 0);
const aim = (m, from, to) => { m.position.copy(from); m.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize()); };

// ノートパソコン（ふたの画面は持ち主の側＝-z の反対、手前 +z の端に立てる）
function makeLaptop() {
  const g = new THREE.Group(), grey = M(0xc9ccd2, { metalness: 0.4, roughness: 0.35 });
  const base = mesh(new THREE.BoxGeometry(0.7, 0.04, 0.5), grey); g.add(base);
  const keys = mesh(new THREE.BoxGeometry(0.6, 0.005, 0.28), M(0x33363c), false); keys.position.set(0, 0.023, -0.05); g.add(keys);
  const lid = new THREE.Group(); lid.position.set(0, 0.02, 0.25); lid.rotation.x = -0.25; g.add(lid);
  const back = mesh(new THREE.BoxGeometry(0.7, 0.45, 0.03), grey); back.position.y = 0.225; lid.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), glowM(0x7fd6ff, 1.4)); scr.position.set(0, 0.225, -0.017); scr.rotation.y = Math.PI; lid.add(scr);
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), glowM(0x7fd6ff, 1.8)); logo.position.set(0, 0.225, 0.017); lid.add(logo);
  return g;
}

// ============ 場面1: 桜の道（昼・夜・季節） ============
const ROAD_L = 84, SPEED = 1.7;
// 歩いた距離。テザリングの間（11.2〜13.0）は立ち止まる
const walkK = t => 1 - sstep(ACT_AT[3], ACT_AT[3] + 0.3, t) + sstep(ACT_AT[4] - 0.3, ACT_AT[4], t);
const travel = t => SPEED * (t - clamp(t - (ACT_AT[3] + 0.15), 0, ACT_LEN - 0.3));
const wrapZ = (z0, t) => { const z = ((z0 - travel(t)) % ROAD_L + ROAD_L) % ROAD_L; return z - ROAD_L + 14; };

function buildStreet(stage) {
  const scene = new THREE.Scene(); const sky = new THREE.Color(0xbfe3ff); scene.background = sky;
  scene.fog = new THREE.Fog(0xbfe3ff, 22, 60);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 14, 8], range: 7 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  // 地面・道・縁石
  const grassM = M(0x7dbb5a, { roughness: 1 }), roadM = M(0x8a8f98, { roughness: 0.95 });
  const grass = mesh(new THREE.PlaneGeometry(120, 120), grassM, false); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const road = mesh(new THREE.PlaneGeometry(5, 120), roadM, false); road.rotation.x = -Math.PI / 2; road.position.y = 0.01; road.receiveShadow = true; scene.add(road);
  for (const x of [-2.6, 2.6]) { const c = mesh(new THREE.BoxGeometry(0.2, 0.12, 120), M(0xe8e8e8), false); c.position.set(x, 0.06, 0); c.receiveShadow = true; scene.add(c); }
  // 道の中央の白い破線（流れて歩いているのが分かる）
  const dashM = new THREE.MeshBasicMaterial({ color: 0xf4f4f4 }), dashes = [];
  for (let i = 0; i < 28; i++) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.4), dashM); d.rotation.x = -Math.PI / 2; scene.add(d); dashes.push({ d, z0: i * 3 }); }
  // 桜の木
  const trunkM = M(0x6b4a2b, { roughness: 0.9 }), crownM = M(0xffb7d0, { roughness: 0.8 });
  const r = rng(36), trees = [];
  for (const side of [-1, 1]) for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(); scene.add(g);
    const tr = mesh(new THREE.CylinderGeometry(0.13, 0.18, 2.4, 10), trunkM); tr.position.y = 1.2; g.add(tr);
    for (let k = 0; k < 3; k++) { const c = mesh(new THREE.SphereGeometry(1.1 + 0.3 * r(), 20, 14), crownM); c.position.set((r() - 0.5) * 1.2, 2.9 + r() * 0.8, (r() - 0.5) * 1.2); g.add(c); }
    trees.push({ g, x: side > 0 ? 7.6 + r() * 0.6 : -(4.0 + r() * 0.6), z0: i * 6 + (side > 0 ? 3 : 0) });
  }
  // 花びらと雪
  const dummy = new THREE.Object3D();
  const petals = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.07), new THREE.MeshBasicMaterial({ color: 0xff9ec0, side: THREE.DoubleSide }), 90);
  const snow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), 220);
  for (const m of [petals, snow]) { m.frustumCulled = false; scene.add(m); }
  const pr = rng(7), P = Array.from({ length: 90 }, () => [pr() * 12 - 6, pr() * 7, pr() * 22 - 16, pr() * TAU]);
  const sr = rng(8), S = Array.from({ length: 220 }, () => [sr() * 12 - 6, sr() * 7, sr() * 22 - 16, sr() * TAU]);

  // 主人公
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(hero.g);
  const legs = legPivots(hero), beard = addBeard(hero);
  const phone = makePhone(); phone.g.position.set(0, -1.0, 0.04); phone.g.scale.setScalar(1.5); hero.armR.add(phone.g);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(halo);
  const faceL = new THREE.PointLight(0xbfe3ff, 0, 2.2, 2); scene.add(faceL);
  // 動画の光の筋
  const vidCone = beamCone(0.5, 1, 0xffffff, 0.4); scene.add(vidCone);
  // 地図の矢印
  const sh = new THREE.Shape(); sh.moveTo(-0.12, -0.4); sh.lineTo(0.12, -0.4); sh.lineTo(0.12, 0.05); sh.lineTo(0.3, 0.05); sh.lineTo(0, 0.42); sh.lineTo(-0.3, 0.05); sh.lineTo(-0.12, 0.05); sh.closePath();
  const arrowGeo = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false }); arrowGeo.translate(0, 0, -0.04);
  const arrow = new THREE.Mesh(arrowGeo, new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.8 })); scene.add(arrow);
  // フラッシュ（スマホの裏）
  const flash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), glowM(0xffffff, 3)); flash.position.set(0, -0.05, 0.1); phone.g.add(flash);
  const flashL = new THREE.PointLight(0xffffff, 0, 9, 1.5); flashL.position.set(0, -0.3, 0.1); phone.g.add(flashL);
  // 友達3人とノートパソコン
  const friends = [[0xe5484d, -2.3, -0.2], [0x22b573, 1.2, -2.8], [0xf5b301, -0.9, -4.8]].map(([c, x, z]) => {
    const f = makeFigure({ shirt: c, standing: true }); scene.add(f.g);
    f.armR.rotation.x = f.armL.rotation.x = -1.2;
    const lap = makeLaptop(); lap.position.set(0, 1.42, 0.75); f.inner.add(lap);
    return { f, x, z, legs: legPivots(f) };
  });
  // Wi-Fi の弧
  const wifiMs = [0, 1, 2].map(() => glowM(0x7fd6ff, 1.6, { transparent: true }));
  const wifi = new THREE.Group(); scene.add(wifi);
  [0.22, 0.42, 0.62].forEach((rr, i) => { const a = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.045, 8, 24, Math.PI / 2), wifiMs[i]); a.rotation.z = Math.PI / 4; wifi.add(a); });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), wifiMs[0]); wifi.add(dot);
  // 懐中電灯
  const torchCone = beamCone(1.5, 4.2, 0xfff3c4, 0.3); scene.add(torchCone);
  const spot = new THREE.SpotLight(0xfff3c4, 0, 14, 0.45, 0.5, 1.2); scene.add(spot, spot.target);

  const VID = [0xff5a7a, 0x5ac8ff, 0xffe066, 0x7dff9a].map(c => new THREE.Color(c));
  const cDay = new THREE.Color(0xbfe3ff), cNight = new THREE.Color(0x0b1022), cWinter = new THREE.Color(0xd6dee8);
  const pink = new THREE.Color(0xffb7d0), green = new THREE.Color(0x7dbb5a), white = new THREE.Color(0xf4f6fa), roadC = new THREE.Color(0x8a8f98);
  const pp = V3(), hp = V3(), BLUE = new THREE.Color(0xbfe3ff);

  function update(t) {
    const night = t >= ACT_AT[4] && t < T.season, wk = sstep(T.season, T.white, t);
    // 空・光
    sky.copy(night ? cNight : cDay).lerp(cWinter, night ? 0 : wk); scene.fog.color.copy(sky);
    hemi.intensity = night ? 0.06 : 0.6; sun.intensity = night ? 0.05 : 1.5; scene.environmentIntensity = night ? 0.04 : 0.5;
    crownM.color.copy(pink).lerp(white, wk); grassM.color.copy(green).lerp(white, wk); roadM.color.copy(roadC).lerp(white, wk * 0.7);
    // 流れる景色
    for (const d of dashes) d.d.position.set(0, 0.02, wrapZ(d.z0, t));
    for (const tr of trees) tr.g.position.set(tr.x, 0, wrapZ(tr.z0, t));
    // 主人公：その場で歩く
    const w = walkK(t), ph = TAU * travel(t) / 2.4, sw = 0.45 * w * Math.sin(ph);
    legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
    hero.inner.position.y = 0.05 * w * Math.abs(Math.sin(ph));
    hero.armL.rotation.x = -0.35 * sw; hero.armL.rotation.z = 0;
    // 右腕はスマホを顔の前に。写真の間は前へ伸ばす
    const shoot = sstep(ACT_AT[2], ACT_AT[2] + 0.2, t) * (1 - sstep(ACT_AT[3] - 0.2, ACT_AT[3], t));
    hero.armR.rotation.set(lerp(-1.15, -1.5, shoot), 0, -0.25);
    phone.g.rotation.set(lerp(0.15, -0.15, shoot), 0, 0);
    // 1% になってあわてる（3.2〜4.4）
    const pan = t >= T.one && t < ACT_AT[0] ? 1 - sstep(ACT_AT[0] - 0.3, ACT_AT[0], t) : 0;
    if (pan > 0) {
      hero.armL.rotation.x = -2.6 + 0.4 * Math.sin(TAU * 4 * t); hero.armL.rotation.z = 0.3;
      hero.armR.rotation.x += -0.25 * Math.sin(TAU * 4 * t + 1);
      hero.inner.position.y = 0.12 * Math.abs(Math.sin(TAU * 2 * t));
    }
    hero.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * pan));
    hero.mouth.scale.set(1, 0.5 * (1 + pan), 0.4);
    // 頭はスマホを見る。確かめるたびに首をかしげる
    // 季節の場面は顔を上げ、伸びたひげを見せる
    hero.head.rotation.set(lerp(0.32, 0.02, sstep(T.season, T.season + 0.5, t)) * (1 - shoot) - 0.15 * pan, 0, 0.38 * tilt(t));
    beard.scale.setScalar(sstep(T.season, T.white + 0.2, t));

    phone.g.getWorldPosition(pp); hero.head.getWorldPosition(hp);
    // 画面の色
    const vid = inAct(t, 0) ? VID[Math.floor((t - ACT_AT[0]) / 0.25) % 4] : null;
    phone.scrM.color.copy(vid || BLUE).multiplyScalar(1.3);
    faceL.position.copy(hp).lerp(pp, 0.4); faceL.color.copy(vid || BLUE); faceL.intensity = vid ? 3 : night ? 1.5 : 0.6;
    // 動画の光
    vidCone.scale.setScalar(vid ? 1 : 0); if (vid) { aim(vidCone, pp, hp); vidCone.scale.set(1, pp.distanceTo(hp) * 0.85, 1); vidCone.material.color.copy(vid); }
    halo.scale.setScalar(vid ? 1 + 0.15 * Math.sin(TAU * 4 * t) : 0); halo.position.copy(pp); if (vid) halo.material.color.copy(vid);
    // 地図の矢印
    const mk = inAct(t, 1) ? sstep(ACT_AT[1], ACT_AT[1] + 0.25, t) : 0;
    arrow.scale.setScalar(1.5 * mk); arrow.position.set(pp.x + 0.1, pp.y + 1.05 + 0.08 * Math.sin(TAU * 1.5 * t), pp.z + 0.5); arrow.rotation.set(-Math.PI / 2 + 0.5, 0, 0);
    // フラッシュ
    let fl = 0; for (const f of FLASHES) { const k = t - f; if (k >= 0 && k < 0.09) fl = 1 - k / 0.09; }
    flash.scale.setScalar(fl > 0 ? 0.6 + 1.4 * fl : 0); flashL.intensity = 40 * fl;
    // 友達：11.0〜11.5 に後ろから走って入る。13.2 で消える
    const fin = t >= ACT_AT[3] && t < ACT_AT[4] ? sstep(ACT_AT[3], ACT_AT[3] + 0.5, t) : 0;
    friends.forEach((fr, i) => {
      fr.f.g.scale.setScalar(fin > 0 ? 1 : 0);
      fr.f.g.position.set(fr.x, 0, fr.z - 9 * (1 - fin));
      // カメラの方を向く（ふたの裏の光るマークが見える）
      fr.f.g.rotation.y = Math.atan2(cam.position.x - fr.f.g.position.x, cam.position.z - fr.f.g.position.z);
      const s2 = 0.5 * (1 - fin) * Math.sin(TAU * 3 * t + i); fr.legs[0].rotation.x = s2; fr.legs[1].rotation.x = -s2;
    });
    // Wi-Fi
    const wf = inAct(t, 3);
    wifi.scale.setScalar(wf ? 1.3 : 0); wifi.position.set(pp.x, pp.y + 0.55, pp.z); wifi.rotation.y = Math.atan2(cam.position.x - pp.x, cam.position.z - pp.z);
    wifiMs.forEach((m, i) => { const k = ((t - ACT_AT[3]) / 0.6 - i / 3) % 1; m.opacity = 0.35 + 0.65 * (k >= 0 && k < 0.5 ? 1 : 0); });
    // 懐中電灯
    torchCone.scale.setScalar(night ? 1 : 0); spot.intensity = night ? 60 : 0;
    const ahead = V3(pp.x, 0, pp.z + 3.2);
    if (night) aim(torchCone, pp, ahead);
    spot.position.copy(pp); spot.target.position.copy(ahead);
    // カメラ（場面ごとに 4% 寄る。テザリングは引く）
    let seg = T.title, segEnd = T.one;
    for (const a of ACT_AT) if (t >= a) { seg = a; segEnd = a + ACT_LEN; }
    if (t < T.one) { seg = 0; segEnd = T.one; } else if (t < ACT_AT[0]) { seg = T.one; segEnd = ACT_AT[0]; }
    if (t >= T.season) { seg = T.season; segEnd = T.home; }
    const z = 1 - 0.04 * sstep(seg, segEnd, t), back = sstep(ACT_AT[3] - 0.1, ACT_AT[3] + 0.4, t) * (1 - sstep(ACT_AT[4] - 0.1, ACT_AT[4] + 0.2, t));
    const look = V3(0.7, 2.25, 0.3), off = V3(lerp(4.0, 5.0, back), lerp(1.7, 2.2, back), lerp(6.6, 8.4, back)).multiplyScalar(z);
    cam.position.copy(look).add(off); cam.lookAt(look);
    // 花びらと雪
    const pk = t >= T.season ? 1 - sstep(T.snow, T.snow + 0.4, t) : 0, sk = sstep(T.snow, T.snow + 0.3, t);
    P.forEach(([x, y0, z0, a], i) => {
      const y = (((y0 - 0.9 * t) % 7) + 7) % 7; dummy.position.set(x + 0.3 * Math.sin(t * 2 + a), y, z0); dummy.rotation.set(t * 3 + a, t * 2 + a, 0); dummy.scale.setScalar(pk * 1.6); dummy.updateMatrix(); petals.setMatrixAt(i, dummy.matrix);
    });
    S.forEach(([x, y0, z0, a], i) => {
      const y = (((y0 - 1.2 * t) % 7) + 7) % 7; dummy.position.set(x + 0.15 * Math.sin(t * 1.5 + a), y, z0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sk); dummy.updateMatrix(); snow.setMatrixAt(i, dummy.matrix);
    });
    petals.instanceMatrix.needsUpdate = snow.instanceMatrix.needsUpdate = true;
  }
  const anchors = {};
  return {
    scene, cam, update, anchors,
    samples: t => (t >= ACT_AT[2] && t < ACT_AT[3] ? 12 : 8),
    bloom: t => (t >= ACT_AT[4] && t < T.season ? 0.5 : t >= ACT_AT[2] && t < ACT_AT[3] ? 0.6 : 0.3),
  };
}

// ============ 場面2: 家（充電器を挿す） ============
function buildHome(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf1e6d2);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.65, sun: 1.4, pos: [4, 10, 7], range: 5 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xc99b6b, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 12), M(0xf1e6d2, { roughness: 0.95 }), false); wall.position.set(0, 6, -2.4); wall.receiveShadow = true; scene.add(wall);
  // 机
  const wood = M(0xa0703c, { roughness: 0.6 });
  const top = mesh(new THREE.BoxGeometry(2.4, 0.1, 1.2), wood); top.position.set(0, 1.1, 0); top.receiveShadow = true; scene.add(top);
  for (const [x, z] of [[-1.1, -0.5], [1.1, -0.5], [-1.1, 0.5], [1.1, 0.5]]) { const l = mesh(new THREE.BoxGeometry(0.08, 1.05, 0.08), wood); l.position.set(x, 0.525, z); scene.add(l); }
  // 主人公（ひげ）
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(0, 0, -1.2); scene.add(hero.g);
  addBeard(hero); hero.head.rotation.x = 0.3;
  // 机の上のスマホ（長い辺は x）
  const phone = new THREE.Group(); phone.position.set(-0.1, 1.17, 0.25); phone.rotation.y = 0; scene.add(phone);
  phone.add(mesh(new THREE.BoxGeometry(0.42, 0.035, 0.22), M(0x15161a, { roughness: 0.3 })));
  const scrM = glowM(0xbfe3ff, 1.3);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.19), scrM); scr.rotation.x = -Math.PI / 2; scr.position.y = 0.019; phone.add(scr);
  const port = mesh(new THREE.BoxGeometry(0.01, 0.012, 0.05), M(0x000000), false); port.position.set(0.211, 0, 0); phone.add(port);
  const PORT = V3(-0.1 + 0.215, 1.17, 0.25);
  // 充電器（白い箱）とケーブル、先のプラグ
  const white = M(0xf6f6f6, { roughness: 0.4 });
  const charger = mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), white); charger.position.set(0.85, 1.3, -0.2); scene.add(charger);
  for (const x of [-0.06, 0.06]) { const pin = mesh(new THREE.BoxGeometry(0.03, 0.1, 0.01), M(0xb8bcc4, { metalness: 0.8, roughness: 0.3 }), false); pin.position.set(x, -0.05, -0.17); pin.rotation.x = Math.PI / 2; charger.add(pin); }
  const plug = new THREE.Group(); scene.add(plug);
  const plugB = mesh(new THREE.BoxGeometry(0.14, 0.05, 0.07), white); plugB.position.x = 0.07; plug.add(plugB);
  const tip = mesh(new THREE.BoxGeometry(0.05, 0.012, 0.04), M(0xb8bcc4, { metalness: 0.8, roughness: 0.3 }), false); tip.position.x = -0.02; plug.add(tip);
  const cableM = white; let cable = null;
  // 手元の大写し用の手（腕の先）
  const hand = new THREE.Group(); scene.add(hand);
  const palm = mesh(new THREE.SphereGeometry(0.13, 20, 14), M(0xffd9b3, { roughness: 0.7 })); palm.position.set(0.2, 0.02, 0); palm.scale.set(1.2, 0.8, 1); hand.add(palm);
  const fore = mesh(new THREE.CapsuleGeometry(0.11, 0.6, 6, 12), M(0x2f7df6)); fore.rotation.z = Math.PI / 2; fore.position.set(0.62, 0.05, 0); hand.add(fore);
  const hp = V3(), cp = V3();
  function update(t) {
    const close = t >= T.close && t < T.face, face = t >= T.face;
    // プラグの位置：家の全景では右手の中。大写しでは右から近づき 19.6 に挿さる
    hero.armR.rotation.set(-1.0 - 0.25 * sstep(T.home, T.close, t), 0, 0.1);
    hero.armR.updateWorldMatrix(true, false);
    hp.set(0, -0.98, 0.1).applyMatrix4(hero.armR.matrixWorld);
    const k = sstep(T.close, T.click, t);
    if (t < T.close) plug.position.copy(hp).add(V3(0, 0.2 * sstep(T.home, T.close, t), 0));
    else plug.position.set(lerp(PORT.x + 0.55, PORT.x, k), PORT.y + 0.05 * (1 - k), PORT.z);
    plug.rotation.set(0, 0, 0);
    hand.scale.setScalar(close ? 1 : 0); hand.position.copy(plug.position).add(V3(0.08, 0.06, 0));
    // ケーブル：充電器から机の上を回ってプラグの後ろへ
    cp.copy(plug.position).add(V3(0.14, 0, 0));
    const curve = new THREE.CatmullRomCurve3([V3(0.85, 1.2, -0.05), V3(0.9, 1.17, 0.25), V3(lerp(cp.x, 0.9, 0.5), Math.max(1.17, cp.y - 0.05), lerp(cp.z, 0.25, 0.5) + 0.15), cp]);
    if (cable) { scene.remove(cable); cable.geometry.dispose(); }
    cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.018, 8, false), cableM); cable.castShadow = true; scene.add(cable);
    // 挿した瞬間に真っ暗
    scrM.color.set(t >= T.click ? 0x050505 : 0xbfe3ff).multiplyScalar(t >= T.click ? 1 : 1.3);
    // 目が横線
    hero.eyes.forEach(e => e.scale.set(face ? 1.9 : 1, face ? 0.15 : 1, 1));
    hero.mouth.scale.set(face ? 2.4 : 1, face ? 0.25 : 0.5, 0.4);
    hero.head.rotation.x = face ? 0.05 : 0.3;
    if (face) { cam.fov = 30; cam.position.set(0.2, 2.75, 3.4 - 0.25 * sstep(T.face, DUR, t)); cam.lookAt(0, 2.55, -1.2); }
    else if (close) { cam.fov = 38; cam.position.set(0.5, 2.25, 1.35 - 0.06 * sstep(T.close, T.face, t)); cam.lookAt(0.15, 1.17, 0.25); }
    else { cam.fov = 42; cam.position.set(2.8, 3.5, 5.6 - 0.25 * sstep(T.home, T.close, t)); cam.lookAt(0, 1.9, -0.4); }
    cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, anchors: {} };
}

// ============ 右上のスマホの画面（自前の DOM） ============
function createPanel() {
  const root = document.getElementById('ui');
  const box = document.createElement('div'); root.appendChild(box);
  box.style.cssText = 'position:absolute;left:600px;top:478px;width:440px;height:230px;box-sizing:border-box;background:#101218;border:8px solid #000;border-radius:44px;box-shadow:0 0 0 6px #fff,10px 14px 0 6px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;gap:26px;font-family:"Noto Sans CJK JP",sans-serif;font-weight:bold;';
  const bat = document.createElement('div'); box.appendChild(bat);
  bat.style.cssText = 'position:relative;width:150px;height:78px;box-sizing:border-box;border:9px solid #fff;border-radius:16px;padding:6px;';
  const nub = document.createElement('div'); bat.appendChild(nub);
  nub.style.cssText = 'position:absolute;right:-22px;top:17px;width:11px;height:26px;background:#fff;border-radius:0 6px 6px 0;';
  const fill = document.createElement('div'); bat.appendChild(fill);
  fill.style.cssText = 'height:100%;border-radius:5px;';
  const txt = document.createElement('div'); box.appendChild(txt);
  txt.style.cssText = 'color:#fff;font-size:100px;line-height:1;width:190px;text-align:center;letter-spacing:-2px;';
  return t => {
    const p = TL.pct(t);
    fill.style.width = (p ? Math.max(p, 7) : 0) + '%'; fill.style.background = p > 20 ? '#34d058' : '#ff3b30';
    txt.textContent = p + '%'; txt.style.color = p === 0 ? '#9aa0a8' : p <= 10 ? '#ff5a4f' : '#fff';
    txt.style.fontSize = (p === 100 ? 82 : 100) + 'px';
    // 確かめるたびに、ぷるっと震える（1秒に9回、0.6秒で収まる）
    let dx = 0; for (const c of [...CHECK, T.one]) { const k = t - c; if (k >= 0 && k < 0.6) dx = 16 * Math.sin(TAU * 9 * k) * Math.exp(-5 * k); }
    // 1% になった瞬間と 0% になった瞬間に少し跳ねる
    let s = 1; for (const c of [T.one, T.click]) { const k = t - c; if (k >= 0 && k < 0.4) s = 1 + 0.18 * Math.exp(-k * 10); }
    box.style.transform = `translateX(${dx}px) scale(${s})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), street = buildStreet(stage), home = buildHome(stage), panel = createPanel();
  function frame(t) {
    const sc = t < T.home ? street : home;
    stage.draw(sc, t, FPS);
    panel(t);
    ui.title(t, '充電<b>1%</b>が<br>いちばん長い', { to: T.title });
    ui.header(t, '充電1%がいちばん長い', { from: T.title });
    if (t >= T.one) {
      let e = TL.ELAPSED[0]; for (const x of TL.ELAPSED) if (t >= x[0]) e = x;
      ui.counter(t, { pill: '1%になってから', num: e[1], unit: e[2], popAt: e[0] });
    }
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, ACT_AT[4]); ui.flash(t, T.season);
    ui.fade(t, T.home, 0.3); ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
