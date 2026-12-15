// 005 もしも「温めますか？」に「はい」と言うたび2倍熱くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも「温めますか？」に「はい」と言うたび2倍熱くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, HAI, T } = TL;

// 冷やし中華の文字（貼り紙と弁当で共用）
const hiyashiTex = (w, h, sub) => canvasTex(w, h, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#d7263d'; g.font = `bold ${Math.round(w * 0.18)}px "Noto Sans CJK JP"`; g.fillText('冷やし中華', w / 2, sub ? h * 0.4 : h / 2);
  if (sub) { g.fillStyle = '#111111'; g.font = `bold ${Math.round(w * 0.09)}px "Noto Sans CJK JP"`; g.fillText('はじめました', w / 2, h * 0.72); }
});

// 人物2人（店員と客）。shirt は [店員, 客]
function makePair(scene, shirts) {
  const clerk = makeFigure({ shirt: shirts[0], cap: 0x1f9d55, standing: true });
  clerk.g.position.set(-1.15, 0, 0); clerk.g.rotation.y = Math.PI / 2; scene.add(clerk.g);
  const cust = makeFigure({ shirt: shirts[1], standing: true });
  cust.g.position.set(1.15, 0, 0); cust.g.rotation.y = -Math.PI / 2; scene.add(cust.g);
  cust.head.rotation.x = 0.35;
  return { clerk, cust };
}
// 吹き出しは頭の上。画面の端で切れないよう、中央寄りに 0.35 ずらす
const headTop = f => () => { const p = f.head.getWorldPosition(V3()); return p.add(V3(-Math.sign(p.x) * 0.35, 0.9, 0)); };

// ============ 場面1: 店内 ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6f1e7);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [3, 10, 8], range: 6 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xc9c4b8, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 壁と棚の絵
  const wallT = canvasTex(1024, 896, (g, w, h) => {
    g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, w, h);
    const r = rng(5), cols = ['#e5484d', '#2f7df6', '#ffd23f', '#22b573', '#ff8a00', '#8b5cf6'];
    for (let i = 0; i < 4; i++) {
      const y = 120 + i * 190;
      g.fillStyle = '#8a7a66'; g.fillRect(0, y, w, 10);
      for (let x = 10; x < w - 40;) { const bw = 30 + r() * 40, bh = 60 + r() * 80; g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(x, y - bh, bw, bh); x += bw + 8; }
    }
  });
  const wall = mesh(new THREE.PlaneGeometry(8, 7), M(0xffffff, { map: wallT, roughness: 0.9 }), false); wall.position.set(0, 3.5, -2); scene.add(wall);
  const poster = mesh(new THREE.PlaneGeometry(1.3, 1.0), new THREE.MeshStandardMaterial({ map: hiyashiTex(520, 400, true), roughness: 0.9 }), false); poster.position.set(0, 3.0, -1.98); scene.add(poster);
  // カウンター（溶けて縮む）
  const counter = mesh(new THREE.BoxGeometry(1.1, 1.1, 1.6), M(0xe8e8ea)); scene.add(counter);
  // レンジ
  const oven = new THREE.Group(); scene.add(oven);
  const bodyM = M(0xf2f2f2, { emissive: 0xffffff, emissiveIntensity: 0 });
  oven.add(mesh(new THREE.BoxGeometry(1.0, 0.8, 0.8), bodyM));
  const winM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), winM); win.position.set(0, 0, 0.401); oven.add(win);
  // 人物
  const { clerk, cust } = makePair(scene, [0x1f9d55, 0x2f7df6]);
  cust.armR.rotation.x = -1.0;
  const phone = mesh(new THREE.BoxGeometry(0.16, 0.03, 0.3), M(0x111111, { roughness: 0.3 })); phone.position.set(0, -0.98, 0.06); cust.armR.add(phone);
  // 帽子の上の炎
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a00).multiplyScalar(1.6) });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 20), flameM); clerk.head.add(flame);

  const winCol = new THREE.Color();
  function update(t) {
    const n = TL.haiAt(t);
    // カウンター 1.1→0.5
    const ch = lerp(1.1, 0.5, sstep(T.melt, T.city, t));
    counter.scale.y = ch / 1.1; counter.position.set(0, ch / 2, 0);
    // レンジ：「はい」のたびに 0.15 跳ねる（0.2秒）
    let jump = 0; for (const h of HAI) { const k = (t - h) / 0.2; if (k >= 0 && k < 1) jump = Math.max(jump, Math.sin(Math.PI * k)); }
    oven.position.set(0, ch + 0.4 + 0.15 * jump, 0);
    winCol.setHex(n >= 7 ? 0xffffff : n >= 5 ? 0xffd23f : n >= 3 ? 0xff8a00 : 0x111111);
    if (n >= 7) winCol.multiplyScalar(1.3 + 1.5 * sstep(HAI[6], T.city, t));
    winM.color.copy(winCol);
    bodyM.emissiveIntensity = 1.2 * sstep(HAI[6], T.city, t);
    // 炎（1秒に10回、高さ±30%）
    const fs = 1 + 0.3 * Math.sin(TAU * 10 * t);
    if (t < T.flame) flame.scale.setScalar(0); else flame.scale.set(1, fs, 1);
    flame.position.set(0, 0.62 + 0.2 * fs, 0);
    // カメラ（7.4秒までに 0.8 寄る。揺れ 0→0.12、1秒に12回）
    const sh = 0.12 * sstep(T.fast, T.city, t);
    const z = 9.5 - 0.8 * sstep(0, T.city, t);
    cam.position.set(sh * Math.sin(TAU * 12 * t), 3.2 + sh * Math.sin(TAU * 12 * t + 1.7), z);
    cam.lookAt(0, 2.4, 0);
  }
  const anchors = { clerk: headTop(clerk), cust: headTop(cust) };
  return { scene, cam, update, samples: t => (t < T.fast ? 8 : 16), bloom: t => lerp(0.2, 1.2, sstep(T.fast, T.city, t)), anchors };
}

// ============ 場面2: 街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 5000);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [60, 120, 50], range: 60, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(6000, 6000), M(0x7a8a74, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const city = mesh(new THREE.PlaneGeometry(92, 92), M(0x5b606b, { roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.y = 0.01; scene.add(city);
  // 地面の橙の円（半径は球の2倍）
  const discM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), discM); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.05; scene.add(disc);
  // ビル 15×15、間隔6、中心は店
  const r = rng(17), bs = [];
  for (let ix = -7; ix <= 7; ix++) for (let iz = -7; iz <= 7; iz++) {
    if (!ix && !iz) continue;
    bs.push({ x: ix * 6, z: iz * 6, d: Math.hypot(ix * 6, iz * 6), h: 3 + r() * 11 });
  }
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(3.6, 1, 3.6), M(0xffffff, { roughness: 0.8 }), bs.length);
  bm.castShadow = bm.receiveShadow = true; bm.frustumCulled = false; scene.add(bm);
  const D = new THREE.Object3D(), cGray = new THREE.Color(0x8d99a8), cHot = new THREE.Color(0xff7a1a);
  // 店の外観
  const shop = mesh(new THREE.BoxGeometry(8, 3, 6), M(0xf4f4f4)); shop.position.y = 1.5; scene.add(shop);
  const band = mesh(new THREE.BoxGeometry(8.05, 0.6, 6.05), M(0x1f9d55)); band.position.y = 2.7; scene.add(band);
  // 光の球
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(1.4) })); scene.add(ball);
  const dir = V3(0.3, 3, 1).normalize();
  function update(t) {
    const R = TL.ballR(t);
    ball.scale.setScalar(R);
    disc.scale.setScalar(2 * R);
    bs.forEach((b, i) => {
      const hot = b.d < R * 1.5, h = b.h * (hot ? 0.1 : 1);
      D.position.set(b.x, h / 2, b.z); D.scale.set(1, h, 1); D.updateMatrix(); bm.setMatrixAt(i, D.matrix);
      bm.setColorAt(i, hot ? cHot : cGray);
    });
    bm.instanceMatrix.needsUpdate = true; bm.instanceColor.needsUpdate = true;
    const Dc = Math.max(30, R * 6), sh = Dc * 0.004;
    cam.position.copy(dir).multiplyScalar(Dc).add(V3(sh * Math.sin(TAU * 12 * t), sh * Math.sin(TAU * 12 * t + 1.7), 0));
    cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5, anchors: {} };
}

// ============ 場面3・4: 宇宙 ============
const MOON_D = 36, PHI0 = Math.PI / 4;
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25)); const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(1.3), transparent: true, opacity: 0, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(10.05, 64, 32), glowM); scene.add(glow);
  const star = new THREE.Mesh(new THREE.SphereGeometry(14, 64, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(1.3) })); scene.add(star);
  const moon = mesh(new THREE.SphereGeometry(2.6, 48, 24), M(0x9a9a9a, { roughness: 1 }), false); scene.add(moon);
  function update(t) {
    const isStar = t >= T.star;
    earth.g.visible = glow.visible = !isStar; star.visible = isStar;
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.05;
    glowM.opacity = sstep(T.earth, T.star, t);
    // 月：星になってから1周8秒で回る（縦の面を回し、横幅の狭い画面に収める）
    const phi = PHI0 - (isStar ? TAU * (t - T.star) / 8 : 0);
    moon.position.set(0.12 * MOON_D * Math.cos(phi), MOON_D * Math.sin(phi), -MOON_D * Math.cos(phi));
    let Dc, sh;
    if (!isStar) { Dc = 60; sh = 0.75 * lerp(1, 3, sstep(T.earth, T.star, t)); }
    else { Dc = lerp(90, 70, sstep(T.star, T.end, t)); sh = 0; }
    cam.position.set(sh * Math.sin(TAU * 12 * t), sh * Math.sin(TAU * 12 * t + 1.7), Dc);
    cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: t => (t < T.star ? lerp(0.5, 1.2, sstep(T.earth, T.star, t)) : 0.8), anchors: {} };
}

// ============ 場面5: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 4000);
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.6)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(3, 6, 8); scene.add(sun);
  const { clerk, cust } = makePair(scene, [0x333333, 0x333333]);
  cust.armR.rotation.x = cust.armL.rotation.x = -1.2;
  // 弁当（上面に冷やし中華）
  const side = M(0x222222, { roughness: 0.5 });
  const topM = new THREE.MeshStandardMaterial({ map: hiyashiTex(512, 400, false), roughness: 0.7 });
  const bento = mesh(new THREE.BoxGeometry(0.9, 0.2, 0.7), [side, side, topM, side, side, side], false); scene.add(bento);
  function update(t) {
    const tau = t - T.end;
    const fc = 0.15 * Math.sin(tau * 1.4), fu = 0.15 * Math.sin(tau * 1.2 + 1.3);
    clerk.g.position.set(-1.15, fc, 0); cust.g.position.set(1.15, fu, 0);
    // 弁当は胸の前。17.2〜17.5秒に手前へ90度起きる
    const k = sstep(T.flip, T.flipEnd, t);
    // 起きながら手前（カメラ側）へ 0.8 出て、腕に隠れないようにする
    bento.position.set(0.4, 1.72 + fu, 0.8 * k); bento.rotation.set(Math.PI / 2 * k, 0, 0);
    // 客が顔を上げる
    cust.head.rotation.x = 0.35 * (1 - k);
    cust.eyes.forEach(e => e.scale.set(1, lerp(1, 0.18, k), 1));
    // カメラ
    if (t < T.flip) { cam.position.set(0, 3.0, lerp(9.0, 7.6, sstep(T.end, T.flip, t))); cam.lookAt(0, 2.2, 0); }
    else { cam.position.set(0.9, 2.4, 5.2); cam.lookAt(1.1, 2.0, 0); }
  }
  const anchors = { clerk: headTop(clerk), cust: headTop(cust) };
  return { scene, cam, update, samples: t => (t >= T.flip && t < T.flipEnd + 0.1 ? 8 : 2), bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const shop = buildShop(stage), city = buildCity(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < T.city ? shop : t < T.earth ? city : t < T.end ? space : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも『温めますか？』に<br><b>はいと言うたび2倍</b><br>熱くなったら', { to: T.title });
    ui.header(t, '「はい」と言うたび温度が2倍', { from: T.header, to: T.end });
    if (t >= HAI[0] && t < T.end) {
      const n = TL.haiAt(t);
      ui.counter(t, { pill: `はい ${n}回目`, num: fmtJP(TL.temp(n)), unit: '℃', color: n >= 15 ? '#fff' : n >= 9 ? '#ff5a3c' : '#ffe033', popAt: HAI[n - 1] });
    }
    ui.bubble(t, TL.BUB_CLERK, sc.anchors.clerk?.(), sc.cam, 0);
    ui.bubble(t, TL.BUB_CUST, sc.anchors.cust?.(), sc.cam, 1);
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.big(t, [[TL.PUNCH, TL.DUR, '冷やし中華だった', 'sad']]);
    ui.flash(t, T.city); ui.flash(t, T.earth); ui.flash(t, T.star, { post: 0.9 });
    ui.fade(t, T.end); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
