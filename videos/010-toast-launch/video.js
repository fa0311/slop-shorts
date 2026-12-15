// 010 【生中継】食パン、打ち上げ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makePlate, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '【生中継】食パン、打ち上げ', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

// 発光する材質（色を明るくして bloom に拾わせる）
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);

// ============ 管制室 ============
// 机の画面：緑の波形と小さい数字
function screenTex(seed) {
  const r = rng(seed);
  return canvasTex(256, 176, (g, w, h) => {
    g.fillStyle = '#0b2a3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1f5a72'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#3dff6a'; g.lineWidth = 4; g.beginPath();
    const a = 0.5 + r(), f = 2 + 3 * r();
    for (let x = 0; x <= w; x += 4) { const y = h * 0.55 + 34 * a * Math.sin(x / w * TAU * f) * Math.sin(x / w * 7 + r() * 0.3); x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = '#3dff6a'; g.font = 'bold 22px "Noto Sans CJK JP"';
    for (let i = 0; i < 3; i++) g.fillText(String(Math.floor(r() * 9000 + 1000)), 10 + i * 82, 28);
  });
}
// 大画面：紺の地に白い線のトースターの略図、右上に赤い丸と LIVE
const bigTex = () => canvasTex(880, 440, (g, w, h) => {
  g.fillStyle = '#0d1b44'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1e3270'; g.lineWidth = 2;
  for (let x = 0; x < w; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y < h; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.lineJoin = 'round';
  const x0 = 270, y0 = 190, tw = 340, th = 190;
  g.beginPath(); g.roundRect(x0, y0, tw, th, 36); g.stroke();
  // 食パン2枚と穴
  for (const dx of [0.3, 0.62]) { g.beginPath(); g.roundRect(x0 + tw * dx - 60, y0 - 70, 120, 80, [26, 26, 0, 0]); g.stroke(); }
  g.beginPath(); g.moveTo(x0 + 40, y0 + 6); g.lineTo(x0 + tw - 40, y0 + 6); g.stroke();
  // レバーとつまみ
  g.strokeRect(x0 + tw, y0 + 50, 30, 18);
  g.beginPath(); g.arc(x0 + tw / 2, y0 + 120, 22, 0, TAU); g.stroke();
  // 足と寸法線
  for (const dx of [40, tw - 60]) g.strokeRect(x0 + dx, y0 + th, 20, 12);
  g.lineWidth = 3; g.setLineDash([10, 8]);
  g.beginPath(); g.moveTo(x0 + tw * 0.3, y0 - 80); g.lineTo(x0 + tw * 0.3, 40); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#ffffff'; g.font = 'bold 30px "Noto Sans CJK JP"'; g.fillText('TOAST-1', 40, 60);
  g.font = 'bold 22px "Noto Sans CJK JP"'; g.fillText('T- 00:00:10', 40, 100);
  g.fillStyle = '#ff2a2a'; g.beginPath(); g.arc(w - 150, 50, 16, 0, TAU); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 36px "Noto Sans CJK JP"'; g.fillText('LIVE', w - 124, 63);
});

// ヘッドセット：頭の上の半円の輪、右耳の黒い箱、口元への細い棒
function addHeadset(head) {
  const k = M(0x111111, { roughness: 0.4 });
  const band = mesh(new THREE.TorusGeometry(0.57, 0.035, 8, 32, Math.PI), k, false); head.add(band);
  const ear = box(0.1, 0.26, 0.2, k, false); ear.position.set(0.56, 0, 0); head.add(ear);
  const earL = box(0.08, 0.22, 0.18, k, false); earL.position.set(-0.56, 0, 0); head.add(earL);
  const a = V3(0.6, -0.08, 0.05), b = V3(0.18, -0.2, 0.55), d = b.clone().sub(a);
  const boom = mesh(new THREE.CylinderGeometry(0.018, 0.018, d.length(), 8), k, false);
  boom.position.copy(a).add(b).multiplyScalar(0.5); boom.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); head.add(boom);
  const mic = mesh(new THREE.SphereGeometry(0.045, 12, 8), k, false); mic.position.copy(b); head.add(mic);
}

const SCREEN_C = 0x5fd0ff;
function buildControl(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0e18);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.25, sun: 0.35, pos: [2, 10, 6], range: 6, env: 0.15 });
  const roomM = M(0x141a2a, { roughness: 0.9 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), roomM, false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 12), roomM, false); wall.position.set(0, 6, -2.3); scene.add(wall);
  // 大画面と枠
  const big = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.2), new THREE.MeshBasicMaterial({ map: bigTex(), color: new THREE.Color(1.15, 1.15, 1.15) }));
  big.position.set(0, 4.2, -2.2); scene.add(big);
  const frame = box(4.6, 2.4, 0.05, M(0x05070c)); frame.position.set(0, 4.2, -2.25); scene.add(frame);
  // 大画面の光が部屋と人物の背中に当たる
  const bigL = new THREE.PointLight(0x7fa0ff, 6, 8, 2); bigL.position.set(0, 4.2, -1.4); scene.add(bigL);
  // 赤い回転灯
  const beacons = [-2.5, 2.5].map(x => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), glowM(0xff2020));
    m.position.set(x, 5.55, -2.1); scene.add(m);
    const base = box(0.22, 0.08, 0.22, M(0x222222)); base.position.set(x, 5.38, -2.1); scene.add(base);
    const l = new THREE.PointLight(0xff2020, 0, 4, 2); l.position.set(x, 5.4, -1.8); scene.add(l);
    return { m, l };
  });
  // 机と画面
  const desk = box(4.6, 0.9, 0.9, M(0x2a3145, { roughness: 0.5 })); desk.position.set(0, 0.45, 1.1); scene.add(desk);
  const top = box(4.7, 0.04, 1.0, M(0x3a4258, { roughness: 0.4 }), false); top.position.set(0, 0.92, 1.1); scene.add(top);
  const crew = [-1.3, 0, 1.3].map((x, i) => {
    const chief = i === 1;
    const f = makeFigure({ shirt: chief ? 0x1d2a4d : 0xf4f4f4 });
    f.g.position.set(x, 0, 0); if (chief) f.g.scale.setScalar(1.1); scene.add(f.g);
    addHeadset(f.head);
    // 画面：0.8×0.55×0.05 を 15度寝かせる。表（管制官側）と裏（カメラ側）の両方に絵を貼る
    const tex = screenTex(30 + i);
    const scrM = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(SCREEN_C).lerp(new THREE.Color(1, 1, 1), 0.6).multiplyScalar(1.25) });
    const edge = M(0x0b0f18, { roughness: 0.5 });
    const scr = mesh(new THREE.BoxGeometry(0.8, 0.55, 0.05), [edge, edge, edge, edge, scrM, scrM], false);
    scr.position.set(x, 0.94 + 0.275 * Math.cos(0.26), 1.25); scr.rotation.x = 0.26; scr.rotation.y = Math.PI; scene.add(scr);
    // 画面の光が顔に当たる
    const fl = new THREE.PointLight(SCREEN_C, 2.2, 2.6, 2); fl.position.set(x, 2.3, 1.0); scene.add(fl);
    return f;
  });
  const [left, chief, right] = crew;
  // 紙吹雪 300枚
  const COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.08, 0.12), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 300);
  conf.frustumCulled = false; scene.add(conf);
  const r = rng(77), cc = new THREE.Color(), cf = [];
  for (let i = 0; i < 300; i++) {
    conf.setColorAt(i, cc.setHex(COLS[i % COLS.length]).multiplyScalar(1.2));
    cf.push({ x: (r() - 0.5) * 5.4, z: -1.2 + r() * 4.5, v: 2.5 + 1.5 * r(), d: r() * 2.4, ph: r() * TAU, w: 1 + 2 * r(), ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize() });
  }
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3();
  // 涙：両目から 1秒に3個ずつ
  const tearM = glowM(0x7fd6ff, 1.1);
  const tears = []; for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), tearM); scene.add(m); tears.push(m); }

  function update(t) {
    const k2 = t >= T.k2 && t < T.k3, k3 = t >= T.k3;
    // 回転灯：明るさ 0.2↔1.5。9.2〜11.6秒は1秒に3回
    const fast = t >= T.hold && t < T.launch, b = 0.85 + 0.65 * Math.sin(TAU * (fast ? 3 : 1) * t);
    for (const be of beacons) { be.m.material.color.setHex(0xff2020).multiplyScalar(b); be.l.intensity = 4 * b; }
    // 姿勢
    for (const f of crew) { f.armR.rotation.set(-0.9, 0, 0); f.armL.rotation.set(-0.9, 0, 0); f.inner.position.y = 0; f.g.rotation.y = 0; f.head.rotation.set(0, 0, 0); f.eyes.forEach(e => e.scale.set(1, 1, 1)); f.mouth.scale.set(1, 0.5, 0.4); }
    left.head.rotation.x = right.head.rotation.x = 0.15;
    if (k2) {
      left.armR.rotation.x = lerp(-0.9, -2.8, sstep(T.hold, T.hold + 0.2, t));
      if (t >= T.hold) left.eyes.forEach(e => e.scale.setScalar(1.6));
      chief.head.rotation.x = 0.15 * Math.sin(Math.PI * clamp((t - T.resume) / 0.4));
    }
    if (k3) {
      const hop = 0.3 * Math.abs(Math.sin(TAU * (t - T.k3)));
      for (const f of crew) { f.armR.rotation.x = f.armL.rotation.x = -2.8; f.inner.position.y = hop; f.head.rotation.x = 0; f.mouth.scale.set(1.6, 1.4, 0.5); }
      left.g.rotation.y = 0.5; right.g.rotation.y = -0.5;
      chief.eyes.forEach(e => e.scale.set(1.2, 0.25, 1));
    }
    // 紙吹雪（15.0秒から）
    for (let i = 0; i < 300; i++) {
      const c = cf[i], tau = t - T.k3 - c.d;
      if (!k3 || tau < 0) { conf.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      const y = 6 - ((c.v * tau) % 6.2);
      P.set(c.x + 0.3 * Math.sin(c.w * TAU * tau * 0.5 + c.ph), y, c.z);
      Q.setFromAxisAngle(c.ax, c.ph + 6 * tau); Mx.compose(P, Q, S.set(1, 1, 1)); conf.setMatrixAt(i, Mx);
    }
    conf.instanceMatrix.needsUpdate = true;
    // 涙
    chief.g.updateMatrixWorld(true);
    tears.forEach((m, i) => {
      const eye = chief.eyes[i % 2], j = Math.floor(i / 2), tau = (((t - T.k3 - j / 3) % 2) + 2) % 2;
      if (!k3 || t - T.k3 < j / 3) { m.scale.setScalar(0); return; }
      const p = eye.getWorldPosition(V3()); m.position.set(p.x, p.y - 0.12 - 1.5 * tau, p.z + 0.05); m.scale.setScalar(1);
    });
    // カメラ
    // 台本の位置では3人が画面の幅に収まらないので、同じ向きのまま 1.6倍 引く（NOTES.md）
    if (k3) { cam.position.set(0, 3.6, 12.8 - 0.5 * sstep(T.k3, T.end, t)); cam.lookAt(0, 3.0, 0); }
    else if (k2) { cam.position.set(0, 3.3, 9.6 - 0.4 * sstep(T.k2, T.launch, t)); cam.lookAt(0, 2.8, 0); }
    else { cam.position.set(0, 3.6, 13.6 - 0.5 * sstep(0, T.pad1, t)); cam.lookAt(0, 2.8, 0); }
  }
  // 吹き出しは頭の上。画面の端で切れないよう、中央寄りに 0.35 ずらす
  const headTop = f => () => { const p = f.head.getWorldPosition(V3()); return p.add(V3(-Math.sign(p.x) * 0.6, 0.95, 0)); };
  const anchors = { chief: headTop(chief), left: headTop(left), right: headTop(right) };
  return { scene, cam, update, samples: t => (t >= T.k3 ? 8 : 4), bloom: () => 0.5, anchors };
}

// ============ 発射台（台所） ============
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#c9a26b'; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,80,40,${0.1 + 0.2 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
}, [3, 1]);
const tileTex = () => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#9a9ea6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f7f7f5'; g.fillRect(3, 3, w - 6, h - 6);
}, [24, 16]);

// トースター：中心 (0, 0.6, 0)、1.7×1.1×0.95
const BREAD_Y0 = 0.925; // 穴から上の 0.25 が見える高さ（NOTES.md 参照）
const BREAD_RAW = new THREE.Color(0xf6e7c1), BREAD_DONE = new THREE.Color(0xd9a05b);
function makeBread() {
  const g = new THREE.Group();
  const face = M(0xf6e7c1, { roughness: 0.9 });
  g.add(box(0.85, 0.85, 0.13, face));
  const crust = M(0xb9793a, { roughness: 0.8 });
  const e = 0.05;
  for (const [w, h, x, y] of [[0.95, e, 0, 0.45], [0.95, e, 0, -0.45], [e, 0.85, 0.45, 0], [e, 0.85, -0.45, 0]]) { const c = box(w, h, 0.135, crust); c.position.set(x, y, 0); g.add(c); }
  // 上の耳は山形に少しふくらませる
  const dome = mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.135, 32, 1, false, -Math.PI / 2, Math.PI), crust); dome.rotation.x = Math.PI / 2; dome.scale.set(1, 1, 0.28); dome.position.y = 0.45; g.add(dome);
  const domeIn = mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.13, 32, 1, false, -Math.PI / 2, Math.PI), face); domeIn.rotation.x = Math.PI / 2; domeIn.scale.set(1, 1, 0.26); domeIn.position.y = 0.43; g.add(domeIn);
  return { g, face };
}
function makeToaster() {
  const g = new THREE.Group(); g.position.set(0, 0.6, 0);
  const silver = M(0xc9ced6, { metalness: 0.8, roughness: 0.3 });
  const black = M(0x111111, { roughness: 0.5 });
  g.add(mesh(new RoundedBoxGeometry(1.7, 1.1, 0.95, 6, 0.18), silver));
  // 上面の穴（黒い箱）と電熱線の光
  const heatM = glowM(0xff6a1a, 0.2);
  for (const z of [-0.2, 0.2]) {
    const s = box(1.05, 0.05, 0.2, black, false); s.position.set(0, 0.535, z); g.add(s);
    const hp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.16), heatM); hp.rotation.x = -Math.PI / 2; hp.position.set(0, 0.562, z); g.add(hp);
  }
  // 側面の縦の溝とレバー
  const slot = box(0.03, 0.75, 0.08, black, false); slot.position.set(0.85, 0, 0); g.add(slot);
  const lever = box(0.12, 0.18, 0.3, black); g.add(lever);
  // 足4つ
  for (const x of [-0.65, 0.65]) for (const z of [-0.3, 0.3]) { const f = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 12), black); f.position.set(x, -0.58, z); g.add(f); }
  // 前面：つまみと赤いランプ、黒い帯
  const strip = box(1.2, 0.16, 0.02, black, false); strip.position.set(0, -0.33, 0.48); g.add(strip);
  const knob = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24), M(0x222222, { roughness: 0.35 })); knob.rotation.x = Math.PI / 2; knob.position.set(0.45, 0.05, 0.5); g.add(knob);
  const tick = box(0.02, 0.09, 0.02, M(0xffffff), false); tick.position.set(0.45, 0.09, 0.55); g.add(tick);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), glowM(0xff2a1a, 2.0)); lamp.position.set(-0.45, 0.05, 0.48); g.add(lamp);
  const bread = [0.2, -0.2].map(z => { const b = makeBread(); b.g.position.set(0, BREAD_Y0 - 0.6, z); g.add(b.g); return b; });
  return { g, lever, heatM, bread };
}
// 整備塔：はしご形（高さ 2.2、幅 0.5）、上に腕
function makeTower() {
  const g = new THREE.Group(), m = M(0x8a8f98, { metalness: 0.5, roughness: 0.5 });
  for (const z of [-0.25, 0.25]) for (const x of [-0.12, 0.12]) { const p = box(0.05, 2.2, 0.05, m); p.position.set(x, 1.1, z); g.add(p); }
  for (let i = 0; i < 6; i++) { const y = 0.3 + i * 0.36; for (const x of [-0.12, 0.12]) { const b = box(0.04, 0.04, 0.5, m); b.position.set(x, y, 0); g.add(b); } const c = box(0.24, 0.03, 0.03, m); c.position.set(0, y, 0.25); g.add(c); }
  const arm = box(0.6, 0.05, 0.05, m); arm.position.set(0.42, 2.0, 0); g.add(arm);
  const base = box(0.4, 0.04, 0.7, M(0x55595f)); base.position.y = 0.02; g.add(base);
  return g;
}
function makeMilk() {
  const g = new THREE.Group();
  const white = M(0xf8f8f8, { roughness: 0.6 }), blue = M(0x2f6fe0, { roughness: 0.6 });
  const b = box(0.5, 1.1, 0.5, white); b.position.y = 0.55; g.add(b);
  const band = box(0.505, 0.35, 0.505, blue, false); band.position.y = 0.55; g.add(band);
  const roof = mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.5, 3), white); roof.rotation.z = Math.PI / 2; roof.rotation.x = Math.PI / 2; roof.scale.set(1, 1, 0.55); roof.position.y = 1.15; g.add(roof);
  return g;
}
function makeMug() {
  const g = new THREE.Group(), m = M(0xe5484d, { roughness: 0.4 });
  const c = mesh(new THREE.CylinderGeometry(0.28, 0.26, 0.6, 24), m); c.position.y = 0.3; g.add(c);
  const h = mesh(new THREE.TorusGeometry(0.15, 0.04, 8, 20), m); h.position.set(0.3, 0.32, 0); g.add(h);
  return g;
}
// サーチライト：半透明の円錐（先端が根元）
function makeSearch(x) {
  const g = new THREE.Group(); g.position.set(x, 0.05, 1.6);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 6, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  cone.position.y = -3; cone.rotation.x = Math.PI; // 先端を根元に
  const piv = new THREE.Group(); piv.add(cone); g.add(piv);
  const lamp = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.2, 16), M(0x333333)); g.add(lamp);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), glowM(0xffffff, 1.5)); g.add(face);
  return { g, piv, face };
}

function buildPad(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe3e8);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.4, pos: [3, 8, 6], range: 5 });
  const counter = box(12, 0.3, 5, M(0xffffff, { map: woodTex(), roughness: 0.7 })); counter.position.y = -0.15; scene.add(counter);
  // 台の下の戸棚（カメラが台の手前の縁より外にあるので、台の下が見える）
  const cab = box(12, 3, 4.6, M(0xf2efe8, { roughness: 0.6 }), false); cab.position.set(0, -1.8, -0.2); scene.add(cab);
  for (const x of [-3, -1, 1, 3]) { const hd = box(0.5, 0.06, 0.06, M(0x888c92, { metalness: 0.6 }), false); hd.position.set(x, -0.6, 2.13); scene.add(hd); }
  for (const x of [-4, -2, 0, 2, 4]) { const ln = box(0.02, 3, 0.02, M(0xc8c4bc), false); ln.position.set(x, -1.8, 2.11); scene.add(ln); }
  const wall = mesh(new THREE.PlaneGeometry(12, 8), M(0xffffff, { map: tileTex(), roughness: 0.4 }), false); wall.position.set(0, 3.7, -2.5); scene.add(wall);
  const toaster = makeToaster(); scene.add(toaster.g);
  const heatL = new THREE.PointLight(0xff6a1a, 0, 2.5, 2); heatL.position.set(0, 1.3, 0); scene.add(heatL);
  const tower = makeTower(); tower.position.set(-1.4, 0, 0); scene.add(tower);
  const milk = makeMilk(); milk.position.set(2.2, 0, -1.6); scene.add(milk);
  const mug = makeMug(); mug.position.set(-2.6, 0, -1.4); scene.add(mug);
  const plate = makePlate(0x2f6fe0); plate.position.set(2.6, 0, 0.6); scene.add(plate);
  const sl = [-1.9, 1.9].map(makeSearch); sl.forEach(s => scene.add(s.g));
  // 煙（最大40個）
  const smokeM = [];
  const r = rng(91), smoke = [];
  for (let i = 0; i < 40; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), mat); scene.add(m); smokeM.push(mat);
    const a = r() * TAU; smoke.push({ m, dx: Math.cos(a), dz: Math.sin(a) * 0.6, x0: (r() - 0.5) * 1.6, z0: (r() - 0.5) * 0.9, ph: r() });
  }
  // パンくず 40個
  const crumbM = M(0x9a5a24, { roughness: 0.9 }), crumbs = [];
  for (let i = 0; i < 40; i++) { const m = box(0.03, 0.03, 0.03, crumbM, false); scene.add(m); const a = r() * TAU, sp = 0.5 + r(); crumbs.push({ m, x0: (r() - 0.5) * 0.9, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp * 0.6, vy: 2 + 2 * r() }); }

  const col = new THREE.Color();
  function update(t) {
    const after = t >= T.launch;
    // 電熱線：明るさ 0.2→1.5、暗い赤→橙
    const hk = sstep(T.pad1, T.k2, t);
    const hb = lerp(0.2, 1.5, hk);
    toaster.heatM.color.setHex(0x8a1a08).lerp(col.setHex(0xff6a1a), hk).multiplyScalar(hb);
    heatL.intensity = 3 * hb;
    // パンの焼け具合（4.2〜11.6秒）
    const bk = sstep(T.pad1, T.launch, t);
    for (const b of toaster.bread) b.face.color.copy(BREAD_RAW).lerp(BREAD_DONE, bk);
    // レバー：11.6秒に 0.1秒で 0.5 上がる
    const lv = clamp((t - T.launch) / 0.1);
    toaster.lever.position.set(0.91, -0.3 + 0.5 * lv, 0);
    // 食パン1号機（手前）だけ上がる
    const h = TL.breadH(t);
    const b1 = toaster.bread[0].g;
    b1.position.y = BREAD_Y0 - 0.6 + h;
    b1.rotation.y = 0.3 * sstep(T.top, T.topEnd, t);
    // 整備塔：5.8〜7.0秒に外へ 50度倒れる
    tower.rotation.z = (50 * Math.PI / 180) * sstep(T.towerFrom, T.towerTo, t) ** 2;
    // サーチライト：1.5秒で1往復、±15度
    sl.forEach((s, i) => {
      const sw = (15 * Math.PI / 180) * Math.sin(TAU * t / 1.5 + i * Math.PI);
      const dir = V3(-s.g.position.x, 2.0 - 0.05, -s.g.position.z).normalize();
      s.piv.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); s.piv.rotateZ(sw);
      s.face.quaternion.copy(s.piv.quaternion); s.face.rotateX(-Math.PI / 2); s.face.position.copy(dir).multiplyScalar(0.11);
    });
    // 煙：4.2秒から 8個、11.6〜13.6秒は 40個
    const big = t >= T.launch && t < T.launch + 2;
    const n = big ? 40 : 8;
    smoke.forEach((s, i) => {
      const k = ((t - s.ph - i / n) % 1 + 1) % 1;
      if (i >= n || t < T.pad1) { s.m.scale.setScalar(0); return; }
      s.m.scale.setScalar(lerp(0.15, 0.5, k));
      s.m.position.set(s.x0 + s.dx * 0.8 * k, 0.1 + 0.8 * k, s.z0 * 0.5 + s.dz * 0.8 * k);
      s.m.material.opacity = 0.7 * (1 - k) * sstep(0, 0.1, k);
    });
    // パンくず（重力 6）
    crumbs.forEach(c => {
      const tau = t - T.launch;
      if (tau < 0) { c.m.scale.setScalar(0); return; }
      c.m.scale.setScalar(1);
      c.m.position.set(c.x0 + c.vx * tau, Math.max(0.015, 1.15 + c.vy * tau - 6 * tau * tau), 0.2 + c.vz * tau);
      c.m.rotation.set(tau * 7, tau * 5, 0);
    });
    // カメラ：下から見上げる。7.4秒までに 0.4 寄る。発射後は食パンを追って見る点を上げる
    const sh = t >= T.launch && t < T.shakeEnd ? 0.08 : 0;
    const ox = sh * Math.sin(TAU * 12 * t), oy = sh * Math.sin(TAU * 12 * t + 1.7);
    const base = V3(3.3, 0.45, 6.0);
    if (!after) { const d = base.clone().sub(V3(-0.3, 1.1, 0)).normalize(); base.addScaledVector(d, -0.4 * sstep(T.pad1, T.k2, t)); }
    else base.addScaledVector(base.clone().sub(V3(0, 1.1, 0)).normalize(), -0.4);
    cam.position.set(base.x + ox, base.y + oy, base.z);
    cam.lookAt(-0.3, after ? lerp(1.1, 1.9, clamp(h / RISE_K)) : 1.1, 0);
  }
  const RISE_K = TL.RISE;
  return { scene, cam, update, samples: t => (t >= T.launch && t < T.launch + 2 ? 24 : 8), bloom: t => (t >= T.launch ? 0.8 : 0.5), anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), ctl = buildControl(stage), pad = buildPad(stage);
  const pick = t => (t < T.pad1 ? ctl : t < T.k2 ? pad : t < T.launch ? ctl : t < T.k3 ? pad : ctl);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '【生中継】<br><b>食パン、打ち上げ</b><br>まであと10秒', { to: T.title });
    ui.header(t, '【生中継】食パン打ち上げ', { from: T.header, to: T.headerEnd });
    if (t >= TL.COUNT[0] && t < T.launch) {
      const n = TL.countAt(t), red = t >= T.hold;
      const blink = Math.floor((t - T.hold) * 6) % 2 === 0;
      ui.counter(t, { pill: '打ち上げまで', num: String(n), unit: '秒', color: red ? (blink ? '#ff3b30' : 'rgba(255,59,48,0.3)') : '#ffe033', popAt: TL.COUNT[10 - n] });
    } else if (t >= T.launch && t < T.k3) {
      ui.counter(t, { pill: '高度', num: String(Math.round(TL.breadH(t) / TL.RISE * 12)), unit: 'cm', popAt: T.launch });
    } else if (t >= T.k3 && t < T.end) {
      ui.counter(t, { pill: '最高高度', num: '12', unit: 'cm', popAt: T.k3 });
    }
    const a = sc.anchors;
    // 同時に2つまで：主任は枠0、左右の管制官は枠1（左右が同時に話す時刻はない）
    if (a.chief) {
      ui.bubble(t, TL.BUB_CHIEF, a.chief(), sc.cam, 0);
      ui.bubble(t, TL.BUB_RIGHT, a.right(), sc.cam, 1);
      ui.bubble(t, TL.BUB_LEFT, a.left(), sc.cam, 1);
    }
    ui.stamp(t, TL.STAMPS);
    ui.big(t, TL.BIG);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
