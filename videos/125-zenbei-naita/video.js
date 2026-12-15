// 105 「全米が泣いた」の涙を集めてみた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, CUT } = TL;
export const meta = { title: '「全米が泣いた」の涙を集めてみた', duration: DUR, fps: FPS };
const frac = x => x - Math.floor(x);
const FONT = '"Noto Sans CJK JP"';
const TEAR = 0x8fe3ff;
const tearM = () => new THREE.MeshStandardMaterial({ color: TEAR, emissive: 0x4fc8ff, emissiveIntensity: 0.9, roughness: 0.1 });
const SKIN = 0xf1c9a5, SHIRTS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xffffff, 0xff8a3d, 0x444b57];

// ============ 場面1・8：映画館の壁のポスター ============
function posterTex() {
  return canvasTex(1000, 1414, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.62, 20, w / 2, h * 0.62, h * 0.7);
    gr.addColorStop(0, '#1b2333'); gr.addColorStop(1, '#030305'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#d9d9d9'; g.font = `bold 64px ${FONT}`; g.fillText('この冬、', w / 2, h * 0.09);
    const gold = g.createLinearGradient(0, h * 0.16, 0, h * 0.5);
    gold.addColorStop(0, '#fff3b0'); gold.addColorStop(0.45, '#e8b931'); gold.addColorStop(1, '#a8741a');
    g.fillStyle = gold; g.font = `bold 250px ${FONT}`;
    g.fillText('全米が', w / 2, h * 0.24); g.fillText('泣いた！', w / 2, h * 0.42);
    // 光る涙のしずく（人物の絵はなし）
    g.save(); g.translate(w / 2, h * 0.66); g.shadowColor = '#7fd8ff'; g.shadowBlur = 60;
    g.fillStyle = '#9fe6ff'; g.beginPath(); g.moveTo(0, -130); g.bezierCurveTo(40, -40, 95, 10, 95, 60); g.arc(0, 60, 95, 0, Math.PI); g.bezierCurveTo(-95, 10, -40, -40, 0, -130); g.fill(); g.restore();
    g.fillStyle = '#ffffff'; g.font = `bold 120px ${FONT}`; g.fillText('ナミダ', w / 2, h * 0.84);
    g.fillStyle = '#e8b931'; g.font = `bold 56px ${FONT}`; g.fillText('近日公開', w / 2, h * 0.93);
  });
}
function stripTex() {
  return canvasTex(1100, 300, (g, w, h) => {
    g.fillStyle = '#0b0b0e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a3a40'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    const gold = g.createLinearGradient(0, 30, 0, h - 30);
    gold.addColorStop(0, '#fff3b0'); gold.addColorStop(0.45, '#e8b931'); gold.addColorStop(1, '#a8741a');
    g.fillStyle = gold; g.font = `bold 150px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = '25mプール1杯が', m = g.measureText(text).width, k = Math.min(1, (w - 60) / m);
    g.save(); g.translate(w / 2, h / 2 + 8); g.scale(k, 1); g.fillText(text, 0, 0); g.restore();
  });
}
function buildPoster(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0405);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.35, sun: 0.9, pos: [2, 6, 8], range: 6, env: 0.3 });
  // 壁（えんじ色の布）と床
  const wallT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#5a161c'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x, 0, 10, h); } }, [6, 3]);
  const wall = mesh(new THREE.PlaneGeometry(16, 9), M(0xffffff, { map: wallT, roughness: 0.95 }), false); wall.position.set(0, 2.5, -0.05); scene.add(wall);
  const floor = mesh(new THREE.PlaneGeometry(16, 8), M(0x2a1418, { roughness: 1 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, -1.9, 3); scene.add(floor);
  // 額縁と、明かりの入ったポスター
  const PW = 2.4, PH = 3.4;
  const frameM = M(0xc9a034, { metalness: 0.8, roughness: 0.3 });
  for (const [w, h, x, y] of [[PW + 0.4, 0.2, 0, PH / 2 + 0.1], [PW + 0.4, 0.2, 0, -PH / 2 - 0.1], [0.2, PH, -PW / 2 - 0.1, 0], [0.2, PH, PW / 2 + 0.1, 0]]) {
    const b = mesh(new THREE.BoxGeometry(w, h, 0.16), frameM); b.position.set(x, y + 1.2, 0.05); scene.add(b);
  }
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshBasicMaterial({ map: posterTex(), toneMapped: false, color: 0xdddddd }));
  poster.position.set(0, 1.2, 0.04); scene.add(poster);
  // 貼りかえた紙（「全米が」の上に、少し傾けて貼る）
  const strip = new THREE.Group(); strip.position.set(0.02, 1.2 + PH * (0.5 - 0.24), 0.07); strip.rotation.z = 0.035; scene.add(strip);
  strip.add(new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.02, PW * 1.02 * 300 / 1100), new THREE.MeshBasicMaterial({ map: stripTex(), toneMapped: false, color: 0xdddddd })));
  const tapeM = new THREE.MeshBasicMaterial({ color: 0xf3ecd0, transparent: true, opacity: 0.75 });
  for (const [x, y, r] of [[-1.18, 0.3, 0.6], [1.18, 0.3, -0.6], [-1.18, -0.3, -0.6], [1.18, -0.3, 0.6]]) { const tp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), tapeM); tp.position.set(x, y, 0.005); tp.rotation.z = r; strip.add(tp); }
  // 額縁のまわりの電球
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xffd36b, emissiveIntensity: 2.2 }), 40);
  const D = new THREE.Object3D(); let bi = 0;
  const bx = PW / 2 + 0.32, by = PH / 2 + 0.32;
  for (let k = 0; k < 10; k++) for (const [x, y] of [[-bx + 2 * bx * k / 9, by], [-bx + 2 * bx * k / 9, -by], [-bx, -by + 2 * by * k / 9], [bx, -by + 2 * by * k / 9]]) { D.position.set(x, y + 1.2, 0.12); D.updateMatrix(); bulbs.setMatrixAt(bi++, D.matrix); }
  scene.add(bulbs);
  // 上からのスポットライト
  const spot = new THREE.SpotLight(0xfff0d0, 40, 12, 0.5, 0.6); spot.position.set(0, 6, 3); spot.target = poster; scene.add(spot);
  function update(t) {
    const after = t >= CUT.poster;
    strip.visible = after;
    if (!after) { const k = sstep(0, CUT.map, t); cam.position.set(0.25 - 0.25 * k, 1.3, 9.6 - 0.9 * k); cam.lookAt(0, 1.55, 0); }
    else { const k = sstep(CUT.poster, DUR, t); cam.position.set(0.15 - 0.15 * k, 1.35, 8.0 - 0.5 * k); cam.lookAt(0, 1.32, 0); }
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.45 };
}

// ============ アメリカの形（経度・緯度のおおまかな輪郭） ============
const USA = [
  [-124.7, 48.4], [-123.0, 49.0], [-95.2, 49.0], [-94.8, 49.4], [-89.6, 48.0], [-84.8, 46.8], [-82.5, 45.3], [-82.2, 43.0], [-83.1, 42.0],
  [-79.0, 42.6], [-79.0, 43.3], [-76.5, 43.6], [-75.0, 45.0], [-71.5, 45.0], [-70.0, 46.7], [-69.2, 47.4], [-67.8, 47.1], [-67.0, 45.0],
  [-70.2, 43.6], [-70.6, 42.6], [-70.0, 41.8], [-71.5, 41.4], [-73.9, 40.6], [-74.9, 38.9], [-75.5, 37.8], [-76.0, 37.0], [-75.5, 35.3],
  [-76.9, 34.6], [-78.5, 33.8], [-80.0, 32.6], [-81.4, 31.0], [-80.6, 28.5], [-80.0, 26.8], [-80.4, 25.2], [-81.2, 25.2], [-81.8, 26.5],
  [-82.7, 28.0], [-83.0, 29.1], [-84.3, 30.0], [-85.3, 29.7], [-86.5, 30.4], [-88.5, 30.4], [-89.6, 30.2], [-89.4, 29.0], [-90.5, 29.1],
  [-92.0, 29.6], [-93.8, 29.7], [-94.8, 29.3], [-96.6, 28.1], [-97.4, 27.0], [-97.2, 25.9], [-99.1, 26.4], [-100.0, 27.7], [-101.4, 29.8],
  [-102.4, 29.8], [-103.2, 29.0], [-104.5, 29.6], [-106.5, 31.8], [-108.2, 31.8], [-108.2, 31.3], [-111.1, 31.3], [-114.8, 32.5], [-117.1, 32.5],
  [-118.5, 34.0], [-120.6, 34.6], [-121.9, 36.6], [-122.5, 37.8], [-123.8, 39.8], [-124.4, 40.4], [-124.2, 42.0], [-124.1, 44.0], [-124.0, 46.3],
];
const KMAP = 0.33, MAP_TOP = 0.5;
// 地図の座標：x は東、y は北（世界では z = -y）
const USA_XY = USA.map(([lo, la]) => [(lo + 96) * Math.cos(38 * Math.PI / 180) * KMAP, (la - 37.5) * KMAP]);
function inside(x, y) {
  let c = false;
  for (let i = 0, j = USA_XY.length - 1; i < USA_XY.length; j = i++) {
    const [xi, yi] = USA_XY[i], [xj, yj] = USA_XY[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// 人の立つ位置（地図の上、格子を少しずらして並べる。まん中の管の場所はあける）
const PEOPLE = (() => {
  const r = rng(105), out = [], sp = 0.27;
  for (let y = -4.6; y < 4.6; y += sp) for (let x = -8.2; x < 8.2; x += sp) {
    const px = x + (r() - 0.5) * sp * 0.7, py = y + (r() - 0.5) * sp * 0.7;
    if (!inside(px, py)) continue;
    // 輪郭のすぐそばは落ちそうに見えるので少し内側だけ
    if (!inside(px + 0.12, py) || !inside(px - 0.12, py) || !inside(px, py + 0.12) || !inside(px, py - 0.12)) continue;
    if (Math.hypot(px, py) < 0.95) continue;
    out.push({ x: px, z: -py, c: SHIRTS[Math.floor(r() * SHIRTS.length)], ph: r(), ry: (r() - 0.5) * 0.6 });
  }
  return out;
})();

// 小さな人の群れ（胴・頭・目・口・脚）と涙
function makeCrowd(list) {
  const n = list.length, g = new THREE.Group();
  const S = 1.0;
  const legGeo = new THREE.CapsuleGeometry(0.03, 0.1, 3, 6); legGeo.translate(0, 0.08, 0);
  const bodyGeo = new THREE.CapsuleGeometry(0.075, 0.12, 4, 10); bodyGeo.translate(0, 0.27, 0);
  const headGeo = new THREE.SphereGeometry(0.08, 12, 10); headGeo.translate(0, 0.47, 0);
  const legs = new THREE.InstancedMesh(legGeo, M(0x2b3140), n * 2);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff), n);
  const head = new THREE.InstancedMesh(headGeo, M(SKIN, { roughness: 0.7 }), n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 6, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }), n * 2);
  const mouth = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: 0x7a2b2b }), n);
  const NT = 4, tears = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 8, 6), tearM(), n * NT);
  const c = new THREE.Color();
  list.forEach((p, i) => body.setColorAt(i, c.setHex(p.c)));
  for (const m of [legs, body, head, eyes, mouth, tears]) { m.frustumCulled = false; m.castShadow = m !== eyes && m !== mouth && m !== tears; m.receiveShadow = true; g.add(m); }
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3(), SC = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  // 止まった姿の脚
  list.forEach((p, i) => {
    Q.setFromEuler(E.set(0, p.ry, 0)); B.compose(P.set(p.x, MAP_TOP, p.z), Q, SC.set(S, S, S));
    for (const k of [0, 1]) legs.setMatrixAt(2 * i + k, X.multiplyMatrices(B, L.makeTranslation(k ? 0.035 : -0.035, 0, 0)));
  });
  legs.instanceMatrix.needsUpdate = true;
  function update(t) {
    const cry = sstep(TL.CRY - 0.1, TL.CRY + 0.15, t);
    list.forEach((p, i) => {
      const shake = cry * 0.012 * Math.sin((t * 9 + p.ph * 7) * TAU / 2);
      Q.setFromEuler(E.set(-0.12 * cry, p.ry, 0)); B.compose(P.set(p.x, MAP_TOP + Math.abs(shake), p.z), Q, SC.set(S, S, S));
      body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      for (const k of [0, 1]) { L.compose(P.set(k ? 0.028 : -0.028, 0.485, 0.07), Q.identity(), SC.set(1, lerp(1, 0.25, cry), 1)); eyes.setMatrixAt(2 * i + k, X.multiplyMatrices(B, L)); }
      L.compose(P.set(0, 0.44, 0.075), Q.identity(), SC.set(lerp(1, 1.6, cry), lerp(0.5, 1.6, cry), 0.5)); mouth.setMatrixAt(i, X.multiplyMatrices(B, L));
      // 涙：顔の左右から飛ぶ。0.6秒ごとに1粒ずつ
      for (let k = 0; k < NT; k++) {
        const side = k % 2 ? 1 : -1, tau = t - TL.CRY - (k >> 1) * 0.3 - p.ph * 0.6;
        if (tau < 0) { tears.setMatrixAt(i * NT + k, Z); continue; }
        const ph = frac(tau / 0.6), s = 0.6 * ph;
        L.makeTranslation(side * (0.06 + 0.55 * s), 0.49 + 0.5 * s - 2.2 * s * s, 0.06 + 0.08 * s); tears.setMatrixAt(i * NT + k, X.multiplyMatrices(B, L));
      }
    });
    for (const m of [body, head, eyes, mouth, tears]) m.instanceMatrix.needsUpdate = true;
  }
  return { g, update };
}

// ============ 場面2・4：アメリカの立体地図 ============
function buildMap(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4f5);
  scene.fog = new THREE.Fog(0x9fd4f5, 40, 80);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [5, 16, 9], range: 11 });
  const sea = mesh(new THREE.PlaneGeometry(120, 120), M(0x3d7cc9, { roughness: 0.35 }), false); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  const shape = new THREE.Shape(USA_XY.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: MAP_TOP, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 });
  const land = mesh(geo, [M(0x63b64f, { roughness: 0.9 }), M(0x8a6a3e, { roughness: 0.9 })]); land.rotation.x = -Math.PI / 2; land.position.y = -0.05; scene.add(land);
  const crowd = makeCrowd(PEOPLE); scene.add(crowd.g);

  // まん中の大きな管（ガラス）と、たまっていく涙
  const PIPE_R = 0.75, PIPE_H = 12;
  const pipe = new THREE.Group(); pipe.position.set(0, MAP_TOP, 0); scene.add(pipe);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(PIPE_R, PIPE_R, PIPE_H, 40, 1, true), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.28, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.y = PIPE_H / 2; pipe.add(glass);
  for (const y of [0.15, 3, 6, 9]) { const ring = mesh(new THREE.TorusGeometry(PIPE_R + 0.03, 0.07, 8, 40), M(0x9aa4b2, { metalness: 0.7, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.y = y; pipe.add(ring); }
  const water = mesh(new THREE.CylinderGeometry(PIPE_R - 0.06, PIPE_R - 0.06, 1, 40), new THREE.MeshStandardMaterial({ color: 0x5cc8f5, emissive: 0x1d7fb8, emissiveIntensity: 0.5, transparent: true, opacity: 0.85, roughness: 0.1 }), false);
  pipe.add(water);

  // 地図じゅうから管へ向かう水色の筋（粒が流れる）
  const NS = 56, ND = 34, r = rng(7);
  const streams = [];
  for (let i = 0; i < NS; i++) {
    const p = PEOPLE[Math.floor(r() * PEOPLE.length)], a = Math.atan2(p.z, p.x);
    const end = V3(Math.cos(a) * PIPE_R, MAP_TOP + 0.25, Math.sin(a) * PIPE_R), start = V3(p.x, MAP_TOP + 0.55, p.z);
    const mid = start.clone().lerp(end, 0.5); mid.y += 0.8 + start.distanceTo(end) * 0.12;
    streams.push({ curve: new THREE.QuadraticBezierCurve3(start, mid, end), d: r() * 1.4, sp: 0.55 + r() * 0.3 });
  }
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), tearM(), NS * ND); drops.frustumCulled = false; scene.add(drops);
  const Dm = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0), P = V3();

  function update(t) {
    crowd.update(t);
    const flow = t >= CUT.flow;
    pipe.scale.setScalar(flow ? 1 : 0);
    const lvl = 0.2 + 7.5 * sstep(TL.FLOW_GROW[0] + 0.6, CUT.hype, t);
    water.scale.y = lvl; water.position.y = lvl / 2;
    streams.forEach((s, i) => {
      const reveal = flow ? clamp((t - TL.FLOW_GROW[0] - s.d * (TL.FLOW_GROW[1] - TL.FLOW_GROW[0] - 0.7) / 1.4) / 0.7) : 0;
      for (let j = 0; j < ND; j++) {
        const u = frac(t * s.sp + j / ND);
        if (u > reveal) { drops.setMatrixAt(i * ND + j, Z); continue; }
        s.curve.getPoint(u, P); Dm.makeTranslation(P.x, P.y, P.z); drops.setMatrixAt(i * ND + j, Dm);
      }
    });
    drops.instanceMatrix.needsUpdate = true;
    if (!flow) {
      // 引きで形を見せてから、泣きだすところで寄る
      const k = sstep(TL.CRY - 0.4, CUT.close, t);
      cam.position.set(lerp(0, 2.2, k), lerp(23, 5.2, k), lerp(19, 6.6, k)); cam.lookAt(lerp(0, 1.6, k), 0, lerp(-0.6, 0.6, k));
    } else {
      const k = sstep(CUT.flow, CUT.hype, t);
      cam.position.set(lerp(-1.0, 1.0, k), lerp(22, 23, k), lerp(20, 19, k)); cam.lookAt(0, lerp(-1.2, -0.8, k), -0.6);
    }
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35 };
}

// ============ 場面3：1人に寄る。涙が計量カップに落ちる ============
function cupLabelTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#e02a2a'; g.strokeStyle = '#e02a2a';
    // カップの高さ 0.6 のうち、1mL の線を下から 0.36 に置く（h の 40% の位置）
    for (let k = 1; k <= 5; k++) { const y = h - h * 0.12 * k; g.fillRect(w * 0.3, y - 3, w * 0.12, 6); }
    g.fillRect(w * 0.18, h * 0.4 - 6, w * 0.4, 12);
    g.font = `bold 120px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('1mL', w * 0.6 - 40, h * 0.4 - 4);
  });
}
function buildClose(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4f5);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [4, 10, 8], range: 6 });
  const ground = mesh(new THREE.PlaneGeometry(60, 60), M(0x63b64f, { roughness: 0.9 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 後ろにも泣いている人がいる（ぼんやり）
  const back = [];
  const br = rng(33);
  for (let i = 0; i < 9; i++) { const f = makeFigure({ shirt: SHIRTS[i % SHIRTS.length], skin: SKIN, standing: true }); f.g.position.set(-7 + i * 1.8 + (br() - 0.5), 0, -6 - br() * 4); f.g.rotation.y = (br() - 0.5) * 0.5; f.eyes.forEach(e => e.scale.y = 0.25); f.mouth.scale.set(2, 2.2, 0.6); scene.add(f.g); back.push(f); }
  const hero = makeFigure({ shirt: 0x2f7df6, skin: SKIN, standing: true }); scene.add(hero.g);
  hero.eyes.forEach(e => e.scale.set(1.3, 0.22, 1)); hero.mouth.scale.set(2.4, 2.4, 0.6);
  // 台と計量カップ
  const TOP = 1.45, CUP_R = 0.3, CUP_H = 0.6, CUP_Z = 1.25;
  const stand = new THREE.Group(); stand.position.set(0, 0, CUP_Z); scene.add(stand);
  const top = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 32), M(0xb98a5a)); top.position.y = TOP - 0.04; stand.add(top);
  const leg = mesh(new THREE.CylinderGeometry(0.07, 0.12, TOP - 0.08, 12), M(0x8a6a3e)); leg.position.y = (TOP - 0.08) / 2; stand.add(leg);
  const cup = new THREE.Group(); cup.position.y = TOP; stand.add(cup);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R, CUP_R * 0.92, CUP_H, 40, 1, true), glassM); wall.position.y = CUP_H / 2; cup.add(wall);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(CUP_R * 0.92, 40), glassM); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.01; cup.add(bottom);
  const handle = mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.5 })); handle.rotation.z = -Math.PI / 2; handle.position.set(CUP_R + 0.01, CUP_H / 2, 0); cup.add(handle);
  // 目盛り（カップの正面に貼る）
  const label = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R + 0.005, CUP_R * 0.92 + 0.005, CUP_H, 24, 1, true, -0.75, 1.5), new THREE.MeshBasicMaterial({ map: cupLabelTex(), transparent: true, depthWrite: false }));
  label.position.y = CUP_H / 2; cup.add(label);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(CUP_R * 0.96, CUP_R * 0.9, 1, 40), new THREE.MeshStandardMaterial({ color: 0x6fd0ff, emissive: 0x2a8fc8, emissiveIntensity: 0.4, transparent: true, opacity: 0.8, roughness: 0.1 })); cup.add(water);
  // 涙：両目からカップへ落ちる粒と、横へ飛ぶ粒
  const N = 24, tears = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 12, 8), tearM(), N); tears.frustumCulled = false; scene.add(tears);
  const Dm = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const G = 6;
  function update(t) {
    const tc = t - CUT.close;
    hero.inner.rotation.x = 0.12 + 0.03 * Math.sin(tc * 14);
    hero.head.rotation.z = 0.06 * Math.sin(tc * 5);
    hero.armR.rotation.set(-0.5, 0, 0.25); hero.armL.rotation.set(-0.5, 0, -0.25);
    back.forEach((f, i) => { f.inner.rotation.x = 0.1 + 0.03 * Math.sin(t * 12 + i); });
    const fill = sstep(TL.CUP_FILL[0], TL.CUP_FILL[1], t), lvl = 0.02 + 0.34 * fill;
    water.scale.y = lvl; water.position.y = lvl / 2 + 0.01;
    hero.g.updateMatrixWorld(true);
    const EP = hero.eyes.map(e => e.getWorldPosition(V3()));
    for (let k = 0; k < N; k++) {
      const eye = k % 2 ? 1 : -1, kind = k % 4 < 2 ? 'cup' : 'side';
      const per = 0.55, tau = tc - 0.15 - (k >> 1) * per / (N / 2) * 2;
      if (tau < 0) { tears.setMatrixAt(k, Z); continue; }
      const s = frac(tau / per) * per;
      let x, y, z;
      const ep = EP[eye < 0 ? 0 : 1], x0 = ep.x, y0 = ep.y, z0 = ep.z + 0.06;
      if (kind === 'cup') {
        const T = 0.5, x1 = eye * 0.05, y1 = TOP + 0.3, z1 = CUP_Z;
        const u = s / per * T; const vy = (y1 - y0 + 0.5 * G * T * T) / T;
        x = lerp(x0, x1, u / T); z = lerp(z0, z1, u / T); y = y0 + vy * u - 0.5 * G * u * u;
      } else { x = x0 + eye * 2.2 * s; y = y0 + 1.6 * s - 0.5 * G * s * s; z = z0 + 0.4 * s; }
      Dm.makeTranslation(x, y, z); tears.setMatrixAt(k, Dm);
    }
    tears.instanceMatrix.needsUpdate = true;
    const k = sstep(CUT.close, CUT.flow, t);
    cam.position.set(lerp(1.6, 0.9, k), lerp(2.6, 2.4, k), lerp(5.6, 4.9, k)); cam.lookAt(0, 2.0, 0.7);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.3 };
}

// ============ 場面5：あおり。街をのみこむ大波（想像） ============
function waveGeo() {
  const pts = [V3(-25, 0), V3(-25, 1.2)].map(v => new THREE.Vector2(v.x, v.y));
  const C = 7, R = 7;
  for (let a = 235; a >= 5; a -= 5) { const r = a * Math.PI / 180; pts.push(new THREE.Vector2(R * Math.cos(r), C + R * Math.sin(r))); }
  for (let a = 5; a <= 260; a += 5) { const rr = lerp(6.3, 3.0, (a - 5) / 255), r = a * Math.PI / 180; pts.push(new THREE.Vector2(rr * Math.cos(r), C + rr * Math.sin(r))); }
  pts.push(new THREE.Vector2(1.5, 0));
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 60, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -30);
  // 高さで色を変える（下は暗い紺、上は明るい水色）
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), lo = new THREE.Color(0x06183a), hi = new THREE.Color(0x5cc8ff), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { c.copy(lo).lerp(hi, clamp(pos.getY(i) / 14) ** 1.3); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
function buildHype(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14060a);
  scene.fog = new THREE.Fog(0x14060a, 40, 110);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.35, sun: 1.6, pos: [-14, 18, 6], range: 30, env: 0.25 });
  const red = new THREE.PointLight(0xff3030, 60, 40); red.position.set(0, 8, 6); scene.add(red);
  const ground = mesh(new THREE.PlaneGeometry(100, 100), M(0x221a1c, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 街（窓の明かりつきのビル）
  const winT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#2a2a33'; g.fillRect(0, 0, w, h); const r = rng(3); for (let y = 8; y < h; y += 24) for (let x = 8; x < w; x += 24) { g.fillStyle = r() < 0.55 ? '#ffd877' : '#14141a'; g.fillRect(x, y, 14, 14); } });
  const br = rng(51);
  for (let i = 0; i < 46; i++) {
    const w = 1.4 + br() * 1.6, h = 2 + br() * 7, d = 1.4 + br() * 1.4, x = -13 + (i % 12) * 2.3 + (br() - 0.5) * 0.6, z = -4 + Math.floor(i / 12) * 3.2 + (br() - 0.5);
    const tex = winT.clone(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(Math.max(1, Math.round(w)), Math.max(1, Math.round(h / 2))); tex.needsUpdate = true;
    const b = mesh(new THREE.BoxGeometry(w, h, d), M(0xffffff, { map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.6, roughness: 0.8 }));
    b.position.set(x, h / 2, z); scene.add(b);
  }
  const wave = new THREE.Group(); wave.scale.setScalar(2.1); wave.rotation.y = 0.6; scene.add(wave);
  const body = mesh(waveGeo(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, emissive: 0x0b2c5a, emissiveIntensity: 0.4, roughness: 0.15, metalness: 0.1, side: THREE.DoubleSide }));
  body.rotation.y = -Math.PI / 2; wave.add(body);
  // 波頭の泡
  const NF = 700, foam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 10, 8), M(0xf2f8ff, { roughness: 0.6 }), NF); foam.frustumCulled = false; wave.add(foam);
  const fr = rng(9), D = new THREE.Object3D();
  for (let i = 0; i < NF; i++) {
    const a = (fr() < 0.75 ? lerp(2, 16, fr()) : lerp(16, 90, fr())) * Math.PI / 180, rr = 6.75 + (fr() - 0.5) * 0.5;
    D.position.set(lerp(-30, 30, fr()), 7 + rr * Math.sin(a), rr * Math.cos(a)); D.scale.set(0.5 + fr() * 1.2, 0.4 + fr() * 0.5, 0.5 + fr() * 1.2); D.updateMatrix(); foam.setMatrixAt(i, D.matrix);
  }
  function update(t) {
    const k = sstep(CUT.hype, CUT.pool, t);
    wave.position.set(0, -1 + 2 * k, lerp(-24, -17, k));
    cam.position.set(lerp(-1.5, 0.5, k), lerp(5.5, 5.0, k), lerp(30, 27.5, k)); cam.lookAt(2, 11, -8);
    red.intensity = 50 + 15 * Math.sin(t * 6);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.45 };
}

// ============ 場面6・7：学校の25mプール ============
const RIM = -0.15; // 止まる水面（ふちの 15cm 下）
function buildPool(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7cc8ff);
  const cam = new THREE.PerspectiveCamera(48, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [10, 24, 14], range: 20, env: 0.35 });
  const PL = 25, PWD = 12, DEPTH = 1.2;
  // プールサイド（穴のあいた床を4枚の板で）
  const deckM = M(0xbdb39e, { roughness: 0.9 });
  const deck = (w, d, x, z) => { const b = mesh(new THREE.BoxGeometry(w, 0.4, d), deckM); b.position.set(x, -0.2, z); scene.add(b); };
  deck(60, 30, 0, -PL / 2 - 15); deck(60, 30, 0, PL / 2 + 15); deck(24, PL, -PWD / 2 - 12, 0); deck(24, PL, PWD / 2 + 12, 0);
  // 白いふち
  const rimM = M(0xffffff, { roughness: 0.5 });
  for (const [w, d, x, z] of [[PWD + 1, 0.5, 0, -PL / 2 - 0.25], [PWD + 1, 0.5, 0, PL / 2 + 0.25], [0.5, PL, -PWD / 2 - 0.25, 0], [0.5, PL, PWD / 2 + 0.25, 0]]) { const b = mesh(new THREE.BoxGeometry(w, 0.1, d), rimM); b.position.set(x, 0.03, z); scene.add(b); }
  // 底と壁（水色に塗った底、黒いコースの線）
  const floorT = canvasTex(480, 1000, (g, w, h) => {
    g.fillStyle = '#c4dbe4'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3f7a';
    for (let i = 0; i < 6; i++) { const x = (i + 0.5) * w / 6; g.fillRect(x - 6, 60, 12, h - 120); g.fillRect(x - 22, 60, 44, 10); g.fillRect(x - 22, h - 70, 44, 10); }
  });
  const pfloor = mesh(new THREE.PlaneGeometry(PWD, PL), M(0xffffff, { map: floorT, roughness: 0.7 }), false); pfloor.rotation.x = -Math.PI / 2; pfloor.position.y = -DEPTH; scene.add(pfloor);
  const wallM = M(0xb9d8e4, { roughness: 0.7 });
  for (const [w, d, x, z] of [[PWD, 0.1, 0, -PL / 2], [PWD, 0.1, 0, PL / 2], [0.1, PL, -PWD / 2, 0], [0.1, PL, PWD / 2, 0]]) { const b = mesh(new THREE.BoxGeometry(w, DEPTH, d), wallM, false); b.position.set(x, -DEPTH / 2, z); scene.add(b); }
  // 水
  const water = new THREE.Mesh(new THREE.BoxGeometry(PWD - 0.1, 1, PL - 0.1), new THREE.MeshStandardMaterial({ color: 0x1d8fe0, transparent: true, opacity: 0.8, roughness: 0.08, metalness: 0.1, emissive: 0x0b4f80, emissiveIntensity: 0.25, depthWrite: false }));
  scene.add(water);
  // コースロープ5本（はしの5mは赤、ほかは青と白）
  const NB = 120, ropes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.19, 10), M(0xffffff, { roughness: 0.4 }), 5 * NB); ropes.frustumCulled = false; scene.add(ropes);
  const c = new THREE.Color();
  for (let l = 0; l < 5; l++) for (let i = 0; i < NB; i++) { const z = -PL / 2 + (i + 0.5) * PL / NB, end = Math.abs(z) > PL / 2 - 5; ropes.setColorAt(l * NB + i, c.setHex(end ? (i % 2 ? 0xe5484d : 0xffffff) : (i % 2 ? 0x2f7df6 : 0xffffff))); }
  // 飛びこみ台6台（奥のはし、番号つき）
  for (let i = 0; i < 6; i++) {
    const x = -PWD / 2 + (i + 0.5) * PWD / 6;
    const blk = mesh(new THREE.BoxGeometry(0.6, 0.7, 0.7), M(0xf4f4f4, { roughness: 0.5 })); blk.position.set(x, 0.35, -PL / 2 - 0.45); blk.rotation.x = 0.12; scene.add(blk);
    const num = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#1f3f7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `bold 100px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), w / 2, h / 2 + 6); }) }));
    num.position.set(x, 0.38, -PL / 2 - 0.09); scene.add(num);
  }
  // 緑のフェンスと校舎
  const fenceT = canvasTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#2f8a4a'; g.lineWidth = 6; for (let k = -h; k < w + h; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); } }, [30, 1.2]);
  const fence = new THREE.Mesh(new THREE.PlaneGeometry(60, 2.4), new THREE.MeshStandardMaterial({ map: fenceT, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })); fence.position.set(0, 1.2, -PL / 2 - 4); scene.add(fence);
  for (const sx of [-1, 1]) { const f = fence.clone(); f.rotation.y = Math.PI / 2; f.position.set(sx * (PWD / 2 + 4), 1.2, 0); scene.add(f); }
  const schoolT = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#f2ead8'; g.fillRect(0, 0, w, h);
    for (let f = 0; f < 3; f++) for (let i = 0; i < 16; i++) { g.fillStyle = '#8cc0dc'; g.fillRect(14 + i * 63, 22 + f * 78, 44, 50); }
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 34, 0, 0, TAU); g.fill();
  });
  const school = mesh(new THREE.BoxGeometry(56, 11, 6), M(0xffffff, { map: schoolT, roughness: 0.9 })); school.position.set(0, 5.5, -PL / 2 - 14); scene.add(school);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, TAU); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 10; g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2, 50); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 60, h / 2 + 10); g.stroke(); }) }));
  clock.position.set(0, 12.3, -PL / 2 - 10.9); scene.add(clock);
  const tower = mesh(new THREE.BoxGeometry(4, 3, 4), M(0xf2ead8)); tower.position.set(0, 12.3, -PL / 2 - 13); scene.add(tower);
  // 注ぐ管（左のプールサイドから水面の上へ）
  const pipeM = M(0x8a96a6, { metalness: 0.6, roughness: 0.35 });
  const PX = 3.0, PZ = 8.5, PY = 3.6;
  const hp = mesh(new THREE.CylinderGeometry(0.45, 0.45, 14, 24), pipeM); hp.rotation.z = Math.PI / 2; hp.position.set(PX + 7, PY + 0.5, PZ); scene.add(hp);
  const elbow = mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 24), pipeM); elbow.position.set(PX, PY + 0.2, PZ); scene.add(elbow);
  const mouthRing = mesh(new THREE.TorusGeometry(0.47, 0.08, 8, 24), pipeM); mouthRing.rotation.x = Math.PI / 2; mouthRing.position.set(PX, PY - 0.4, PZ); scene.add(mouthRing);
  const support = mesh(new THREE.CylinderGeometry(0.12, 0.12, PY, 10), pipeM); support.position.set(PX + 4, PY / 2, PZ); scene.add(support);
  const streamM = new THREE.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x3aa8e0, emissiveIntensity: 0.5, transparent: true, opacity: 0.85, roughness: 0.05 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20), streamM); scene.add(stream);
  const splash = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 8, 32), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 })); splash.rotation.x = Math.PI / 2; scene.add(splash);
  // 浮き輪の子ども
  const kid = makeFigure({ shirt: 0xff6fa8, skin: SKIN, standing: true });
  const KS = 0.42, kidG = new THREE.Group(); kid.g.scale.setScalar(KS); kidG.add(kid.g); scene.add(kidG);
  const ringT = canvasTex(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff4040'; g.fillRect(i * w / 8, 0, w / 8, h); } });
  const ring = mesh(new THREE.TorusGeometry(0.34, 0.13, 14, 32), M(0xffffff, { map: ringT, roughness: 0.35 })); ring.rotation.x = Math.PI / 2; ring.position.y = 1.55 * KS; kidG.add(ring);
  kid.armR.rotation.z = 1.1; kid.armL.rotation.z = -1.1;
  const KX = 1.5, KZ = 2.0;
  const Dm = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), P = V3(), SC = V3(1, 1, 1);
  function level(t) { return lerp(-DEPTH, RIM, clamp((t - TL.POUR[0]) / (TL.POUR[1] - TL.POUR[0]))); }
  function update(t) {
    const lv = level(t), h = lv + DEPTH;
    water.material.opacity = 0.25 + 0.6 * clamp(h / (RIM + DEPTH)); water.scale.y = Math.max(0.01, h); water.position.y = -DEPTH + Math.max(0.01, h) / 2;
    for (let l = 0; l < 5; l++) for (let i = 0; i < NB; i++) {
      const z = -PL / 2 + (i + 0.5) * PL / NB, x = -PWD / 2 + (l + 1) * PWD / 6;
      P.set(x, lv + 0.03 + 0.02 * Math.sin(t * 2 + i * 0.3 + l), z); Dm.compose(P, Q, SC); ropes.setMatrixAt(l * NB + i, Dm);
    }
    ropes.instanceMatrix.needsUpdate = true;
    // 注ぐ水：止まったあとは細いちょろちょろ
    const pouring = t >= TL.POUR[0] - 0.2 && t < TL.POUR[1];
    const top = PY - 0.4, r = pouring ? 0.36 * sstep(TL.POUR[0] - 0.25, TL.POUR[0], t) : t >= TL.POUR[1] ? lerp(0.36, 0.035, sstep(TL.POUR[1], TL.POUR[1] + 0.3, t)) * (1 + 0.35 * Math.sin(t * 13)) : 0;
    stream.scale.set(Math.max(r, 0.0001), top - lv, Math.max(r, 0.0001)); stream.position.set(PX + (t > TL.POUR[1] + 0.3 ? 0.04 * Math.sin(t * 9) : 0), (top + lv) / 2, PZ);
    const sp = r > 0.05 ? 0.6 + 0.15 * Math.sin(t * 14) : 0.12 + 0.03 * Math.sin(t * 11);
    splash.scale.set(r > 0 ? sp : 0.0001, r > 0 ? sp : 0.0001, 1); splash.position.set(PX, lv + 0.02, PZ);
    // 子ども
    const kidOn = t >= CUT.kid;
    kidG.scale.setScalar(kidOn ? 1 : 0);
    kidG.position.set(KX + 0.15 * Math.sin(t * 0.7), lv - 1.55 * KS + 0.04 * Math.sin(t * 2.4), KZ + 0.1 * Math.sin(t * 0.5));
    kidG.rotation.set(0.05 * Math.sin(t * 2.1), 0.4 + 0.15 * Math.sin(t * 0.6), 0.06 * Math.sin(t * 1.7));
    if (!kidOn) {
      const k = sstep(CUT.pool, CUT.kid, t);
      cam.position.set(lerp(8, 6, k), lerp(16, 14.5, k), lerp(25, 23, k)); cam.lookAt(-0.5, -1, -1.5);
    } else {
      const k = sstep(CUT.kid, CUT.poster, t);
      cam.position.set(lerp(4.2, 3.8, k), lerp(2.2, 2.0, k), lerp(7.6, 7.0, k)); cam.lookAt(KX, -0.4, KZ - 0.5);
    }
  }
  return { scene, cam, update, samples: t => (t < CUT.kid ? 6 : 2), bloom: () => 0.15 };
}

export default function ({ ui }) {
  const stage = createStage();
  const poster = buildPoster(stage), map = buildMap(stage), close = buildClose(stage), hype = buildHype(stage), pool = buildPool(stage);
  const pick = t => (t < CUT.map ? poster : t < CUT.close ? map : t < CUT.flow ? close : t < CUT.hype ? map : t < CUT.pool ? hype : t < CUT.poster ? pool : poster);

  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, '<b>全米が泣いた</b>の<br>涙を集めてみた', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '「全米が泣いた」の涙を集めてみた', { from: TL.TITLE[1] - 0.2 });
    // 札（長い札は字を小さく）
    const longStamp = (t >= TL.SIGN[0] && t < TL.SIGN[1]) || (t >= TL.POOL_STAMP && t < CUT.kid);
    ui.el.stamp.style.fontSize = longStamp ? '70px' : '';
    ui.stamp(t, [[TL.SIGN[0], '全米　3億4000万人', TL.SIGN[1] - TL.SIGN[0]], [TL.SOUZOU, '※想像', CUT.pool - TL.SOUZOU], [TL.POOL_STAMP, '25mプール　ほぼ1杯', CUT.kid - TL.POOL_STAMP]]);
    // 集まる量（画面の下）と、あおりの赤い字（画面の上）
    if (t >= TL.COUNT[0][0] && t < CUT.hype) {
      let cur = TL.COUNT[0]; for (const c of TL.COUNT) if (t >= c[0]) cur = c;
      ui.el.counter.style.top = '1310px';
      ui.counter(t, { num: cur[1] >= 1e4 ? fmtJP(cur[1]).replace(/0000$/, '') : fmtJP(cur[1]), unit: 'リットル', popAt: cur[0] });
    } else if (t >= CUT.hype && t < CUT.pool) {
      ui.el.counter.style.top = '';
      ui.counter(t, { num: '34万', unit: 'リットル', color: '#ff3b3b', popAt: CUT.hype + 0.15 });
    }
    ui.flash(t, CUT.map); ui.flash(t, CUT.close); ui.flash(t, CUT.flow);
    ui.fade(t, CUT.hype, 0.2);
    ui.flash(t, CUT.pool, { pre: 0.05, post: 0.5 });
    ui.fade(t, CUT.kid, 0.12); ui.fade(t, CUT.poster, 0.18);
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
