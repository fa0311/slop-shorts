// 107 除夜の鐘、いま何回目か分からなくなった
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '除夜の鐘、いま何回目か分からなくなった', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, STRIKES, FF, FF_STEP, SEASON: S } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const cyl = (r1, r2, h, mat, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const addM = (hex, op = 0.5) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const hide = o => o.scale.setScalar(0.0001);
const win = (t, a, b, e = 0.3) => sstep(a - e, a, t) * (1 - sstep(b, b + e, t));
function between(m, a, b) { const d = b.clone().sub(a); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); m.scale.set(1, d.length(), 1); }

const LOG_Y = 2.1, LOG_X0 = 1.25, LOG_LEN = 3.0, MONK_X = 5.05;
const QUEUE = [0, 1, 2, 3, 4, 5, 6].map(i => V3(-1.7 + 0.72 * i, 0, 6.0 + 0.35 * (i % 2)));

// ============ 季節の色 ============
const ST = {
  night:   { top: 0x0d1638, bot: 0x34427a, hemi: 0.75, hemiC: 0x9fb0e0, sun: 0.7, sunC: 0xb8c8ff, env: 0.35 },
  dawn:    { top: 0x34558f, bot: 0xf0bca0, hemi: 0.7, hemiC: 0xd8d0e0, sun: 1.0, sunC: 0xffd6b8, env: 0.45 },
  sunrise: { top: 0x4a82cc, bot: 0xffb072, hemi: 0.65, hemiC: 0xffe8d0, sun: 1.4, sunC: 0xffcf98, env: 0.5 },
  winter:  { top: 0x4e8fe0, bot: 0xd6ecfa, hemi: 0.6, hemiC: 0xffffff, sun: 1.5, sunC: 0xfff2dd, env: 0.5 },
  spring:  { top: 0x6db2f0, bot: 0xf7e8f2, hemi: 0.62, hemiC: 0xffffff, sun: 1.5, sunC: 0xfff2e8, env: 0.5 },
  summer:  { top: 0x1d6be0, bot: 0xa2d6ff, hemi: 0.62, hemiC: 0xffffff, sun: 1.8, sunC: 0xffffff, env: 0.5 },
  evening: { top: 0x2f3878, bot: 0xff8c42, hemi: 0.6, hemiC: 0xffc8a0, sun: 1.3, sunC: 0xffa060, env: 0.45 },
};
const KEYS = [[0, 'night'], [S.dawn[0], 'night'], [S.dawn[1], 'dawn'], [S.sunrise[0], 'dawn'], [S.sunrise[1], 'sunrise'], [S.plum[0], 'sunrise'], [S.plum[1], 'winter'],
  [S.sakura[0], 'winter'], [S.sakura[1], 'spring'], [S.summer[0], 'spring'], [S.summer[1], 'summer'], [S.evening[0], 'summer'], [S.evening[1], 'evening'], [T.winter, 'evening'], [T.winterEnd, 'night']];
const C1 = new THREE.Color(), C2 = new THREE.Color();
function seasonAt(t) {
  let i = 0; while (i + 1 < KEYS.length && t >= KEYS[i + 1][0]) i++;
  const a = ST[KEYS[i][1]], b = ST[(KEYS[i + 1] || KEYS[i])[1]], k = KEYS[i + 1] ? sstep(KEYS[i][0], KEYS[i + 1][0], t) : 0;
  const col = key => C1.setHex(a[key]).lerp(C2.setHex(b[key]), k).clone();
  return { top: col('top'), bot: col('bot'), hemiC: col('hemiC'), sunC: col('sunC'), hemi: lerp(a.hemi, b.hemi, k), sun: lerp(a.sun, b.sun, k), env: lerp(a.env, b.env, k) };
}
// 木の様子：雪の枝・梅・桜・緑の重み
function treeAt(t) {
  const plum = sstep(S.plum[0], S.plum[1], t) * (1 - sstep(S.sakura[0], S.sakura[0] + 0.3, t));
  const sakura = sstep(S.sakura[0], S.sakura[1], t) * (1 - sstep(S.summer[0], S.summer[1], t));
  const green = sstep(S.summer[0], S.summer[1], t) * (1 - sstep(T.winter, T.winter + 0.5, t));
  const snow = (1 - sstep(S.plum[0], S.plum[1], t)) + sstep(T.winter + 0.3, T.winterEnd, t);
  return { plum, sakura, green, snow };
}
const snowFall = t => (1 - sstep(S.dawn[0], S.dawn[0] + 0.8, t)) + sstep(T.winter, T.winter + 0.5, t);
const groundSnow = t => (1 - sstep(S.plum[0], S.plum[1], t)) + 0.8 * sstep(T.winter, T.winterEnd + 1.0, t);

// ============ 撞木の動き ============
// 撞木が鐘から離れている量（+x）。0 で鐘に当たる
function logOff(t) {
  for (const [hit, p0, p1, n] of STRIKES) {
    const pull = n === 108 ? 1.4 : 0.95;
    if (t >= p0 && t < p1) return pull * sstep(p0, p1, t);
    if (t >= p1 && t < hit) { const u = (t - p1) / (hit - p1); return pull * (1 - u * u); }
    if (t >= hit && t < hit + 0.6) return 0.3 * Math.sin(Math.PI * (t - hit) / 0.6);
  }
  for (const [a, b] of FF) if (t >= a && t < b) { const u = ((t - a) / FF_STEP) % 1; return 0.75 * Math.sin(Math.PI * u); }
  return 0;
}
const ALL_HITS = [...STRIKES.map(s => s[0]), ...TL.FF_HITS];
const lastHit = t => { let h = -9; for (const x of ALL_HITS) if (x <= t && x > h) h = x; return h; };

// ============ 絵柄 ============
const groundTex = () => canvasTex(512, 512, (g, w) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w); const r = rng(3);
  for (let i = 0; i < 2200; i++) { const v = 200 + r() * 55 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * w, 3 + r() * 5, 3 + r() * 5); }
}, [30, 30]);
const stoneTex = () => canvasTex(256, 256, (g, w) => {
  g.fillStyle = '#9a958c'; g.fillRect(0, 0, w, w); g.strokeStyle = '#6f6a62'; g.lineWidth = 5;
  for (let y = 0; y < w; y += 64) for (let x = (y / 64) % 2 * 32; x < w; x += 64) g.strokeRect(x + 2, y + 2, 60, 60);
}, [3, 3]);
const awningTex = () => canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#d8262e'; g.fillRect(i * w / 8, 0, w / 8, h); } });
const sakeTex = () => canvasTex(512, 200, (g, w, h) => {
  g.fillStyle = '#1f3a6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = 'bold 140px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('甘酒', w / 2, h / 2 + 6);
});
const calTex = text => canvasTex(360, 440, (g, w, h) => {
  g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d8262e'; g.fillRect(0, 0, w, 70);
  g.fillStyle = '#ffffff'; for (const x of [90, 270]) { g.beginPath(); g.arc(x, 35, 12, 0, TAU); g.fill(); }
  const m = text.match(/^(\d+)月(\d+)日$/);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1b1b1b';
  g.font = 'bold 74px "Noto Sans CJK JP"'; g.fillText(m[1] + '月', w / 2, 132);
  g.fillStyle = m[1] === '12' ? '#d8262e' : '#1b1b1b';
  g.font = 'bold 200px "Noto Sans CJK JP"'; g.fillText(m[2], w / 2 - 22, 300);
  g.font = 'bold 64px "Noto Sans CJK JP"'; g.fillText('日', w / 2 + (m[2].length > 1 ? 128 : 78), 330);
  g.strokeStyle = '#bdb6a6'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
});

// ============ 背景 ============
function makeSky(scene) {
  const u = { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 vP; void main(){ float h=normalize(vP).y; gl_FragColor=vec4(mix(bot,top,smoothstep(-0.02,0.45,h)),1.); }',
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), m));
  return u;
}

function makeBelfry(scene) {
  const wood = M(0x6b3e22, { roughness: 0.8 }), dark = M(0x3a2618, { roughness: 0.8 }), roofM = M(0x3b3f46, { roughness: 0.7 });
  const base = mesh(new THREE.BoxGeometry(6.2, 0.4, 6.2), M(0xffffff, { map: stoneTex(), roughness: 0.95 })); base.position.y = 0.2; scene.add(base);
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) { const p = cyl(0.2, 0.22, 6.0, wood, 16); p.position.set(x, 3.4, z); scene.add(p); }
  for (const z of [-2.5, 2.5]) { const b = box(5.6, 0.35, 0.35, dark); b.position.set(0, 6.25, z); scene.add(b); }
  for (const x of [-2.5, 2.5]) { const b = box(0.35, 0.35, 5.6, dark); b.position.set(x, 6.25, 0); scene.add(b); }
  const cross = box(7.6, 0.32, 0.32, dark); cross.position.set(1.2, 6.0, 0); scene.add(cross);
  // 屋根（四角い寄棟。ふちを反らせる代わりに薄い軒を重ねる）
  const roof = mesh(new THREE.ConeGeometry(5.6, 2.6, 4, 1), roofM); roof.rotation.y = Math.PI / 4; roof.position.y = 7.75; scene.add(roof);
  const eave = mesh(new THREE.CylinderGeometry(5.5, 5.75, 0.22, 4, 1), roofM); eave.rotation.y = Math.PI / 4; eave.position.y = 6.5; scene.add(eave);
  const top = mesh(new THREE.SphereGeometry(0.28, 16, 12), M(0xc9a040, { metalness: 0.7, roughness: 0.3 })); top.position.y = 9.1; scene.add(top);
  // 屋根の上の雪
  const snowM = M(0xf4f7fb, { roughness: 0.9 });
  const roofSnow = mesh(new THREE.ConeGeometry(5.0, 2.3, 4, 1), snowM, false); roofSnow.rotation.y = Math.PI / 4; roofSnow.position.y = 7.92; scene.add(roofSnow);
  return { roofSnow };
}

function makeBell(scene) {
  const pivot = new THREE.Group(); pivot.position.set(0, 5.85, 0); scene.add(pivot);
  const bronze = M(0x5d6b50, { metalness: 0.75, roughness: 0.45 }), band = M(0x4a5740, { metalness: 0.75, roughness: 0.5 });
  const prof = [[0.001, 4.0], [0.6, 3.95], [0.92, 3.75], [1.02, 3.4], [1.06, 2.4], [1.12, 1.2], [1.22, 0.4], [1.3, 0.1], [1.26, 0]].map(([r, y]) => new THREE.Vector2(r, y));
  const bell = mesh(new THREE.LatheGeometry(prof, 48), bronze); bell.position.y = -4.4; pivot.add(bell);
  const inside = new THREE.Mesh(new THREE.CircleGeometry(1.24, 48), M(0x161a14)); inside.rotation.x = Math.PI / 2; inside.position.y = -4.39; pivot.add(inside);
  for (const y of [0.9, 2.7, 3.45]) { const r = mesh(new THREE.TorusGeometry(y < 1 ? 1.15 : 1.05, 0.06, 8, 48), band); r.rotation.x = Math.PI / 2; r.position.y = -4.4 + y; pivot.add(r); }
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, s = box(0.1, 2.7, 0.06, band); s.position.set(1.1 * Math.cos(a), -4.4 + 2.2, 1.1 * Math.sin(a)); s.rotation.y = -a; s.rotation.z = -0.04; pivot.add(s); }
  // 乳（いぼ）
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const a = k * Math.PI / 2 + (i - 1) * 0.2, y = 3.0 + j * 0.15, n = mesh(new THREE.SphereGeometry(0.05, 8, 6), band, false); n.position.set(1.02 * Math.cos(a), -4.4 + y, 1.02 * Math.sin(a)); pivot.add(n);
  }
  // 撞座（撞木が当たる丸）
  const seat = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), band, false); seat.rotation.z = Math.PI / 2; seat.position.set(1.2, LOG_Y - 5.85, 0); pivot.add(seat);
  const hook = mesh(new THREE.TorusGeometry(0.25, 0.08, 8, 20), bronze); hook.position.y = -0.25; pivot.add(hook);
  return pivot;
}

function makeLog(scene) {
  const g = new THREE.Group(); scene.add(g);
  const log = mesh(new THREE.CylinderGeometry(0.24, 0.24, LOG_LEN, 20), M(0xc79a62, { roughness: 0.8 })); log.rotation.z = Math.PI / 2; log.position.x = LOG_LEN / 2; g.add(log);
  for (const x of [0, LOG_LEN]) { const c = mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.04, 20), M(0xe8cf9e)); c.rotation.z = Math.PI / 2; c.position.x = x; g.add(c); }
  for (const x of [0.25, LOG_LEN - 0.25]) { const r = mesh(new THREE.TorusGeometry(0.25, 0.03, 6, 20), M(0x2b2b2b)); r.rotation.y = Math.PI / 2; r.position.x = x; g.add(r); }
  const ropeM = M(0xe8dcc0, { roughness: 0.9 });
  const ropes = [0.6, LOG_LEN - 0.6].map(x => { const r = cyl(0.035, 0.035, 1, ropeM, 6); scene.add(r); return { r, x }; });
  // 撞木の手元から下がる引き綱
  const pull = cyl(0.04, 0.04, 1, M(0xd8c090), 6); scene.add(pull);
  return { g, ropes, pull };
}

function makeTree(scene, x, z, seed, s = 1) {
  const r = rng(seed), g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  const bark = M(0x4a3426, { roughness: 0.9 });
  const trunk = cyl(0.22, 0.38, 3.0, bark, 10); trunk.position.y = 1.5; g.add(trunk);
  const tips = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + r() * 0.5, up = 0.6 + r() * 0.5, L = 1.6 + r() * 1.2;
    const from = V3(0, 2.6 + r() * 0.6, 0), to = from.clone().add(V3(Math.cos(a) * L * 0.9, L * up, Math.sin(a) * L * 0.9));
    const b = cyl(0.06, 0.16, 1, bark, 8); between(b, from, to); g.add(b); tips.push(to);
  }
  const foliM = M(0x3d7d3a, { roughness: 0.85 });
  const foli = [];
  for (const p of tips) for (let k = 0; k < 2; k++) { const m = mesh(new THREE.SphereGeometry(0.85 + r() * 0.35, 16, 12), foliM); m.position.copy(p).add(V3((r() - 0.5) * 0.8, (r() - 0.3) * 0.6, (r() - 0.5) * 0.8)); g.add(m); foli.push(m); }
  // 梅の花：枝先のまわりに小さな花
  const NB = 160, bl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), M(0xffffff, { roughness: 0.6 }), NB); bl.castShadow = false; g.add(bl);
  const blPos = [], cc = new THREE.Color();
  for (let i = 0; i < NB; i++) { const p = tips[i % tips.length], f = r(); blPos.push(V3(0, 2.8, 0).lerp(p, 0.35 + 0.65 * f).add(V3((r() - 0.5) * 0.7, (r() - 0.5) * 0.5, (r() - 0.5) * 0.7))); bl.setColorAt(i, cc.setHex(r() < 0.6 ? 0xe0306a : 0xffb0c8)); }
  return { g, foli, foliM, bl, blPos };
}

function makeStall(scene) {
  const g = new THREE.Group(); g.position.set(-3.6, 0, -4.2); g.rotation.y = 0.45; scene.add(g);
  const wood = M(0x9a6a3a, { roughness: 0.8 });
  const counter = box(2.6, 1.1, 1.0, wood); counter.position.y = 0.55; g.add(counter);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.62), new THREE.MeshStandardMaterial({ map: sakeTex(), roughness: 0.8 })); sign.position.set(0, 0.6, 0.51); g.add(sign);
  const posts = []; for (const x of [-1.25, 1.25]) { const p = box(0.12, 2.6, 0.12, wood); p.position.set(x, 1.3, -0.4); g.add(p); posts.push(p); }
  const awning = new THREE.Group(); awning.position.set(0, 2.6, -0.4); g.add(awning);
  const cloth = mesh(new THREE.PlaneGeometry(2.9, 1.4), new THREE.MeshStandardMaterial({ map: awningTex(), side: THREE.DoubleSide, roughness: 0.8 })); cloth.rotation.x = -Math.PI / 2 + 0.35; cloth.position.set(0, -0.2, 0.62); awning.add(cloth);
  const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), glowM(0xff5030, 1.6)); lantern.scale.y = 1.3; lantern.position.set(1.0, 1.9, 0.55); g.add(lantern);
  const goods = []; for (let i = 0; i < 4; i++) { const c = cyl(0.12, 0.1, 0.2, M([0xffffff, 0xd8262e, 0xffffff, 0x2f7df6][i]), 12); c.position.set(-0.8 + i * 0.5, 1.2, 0.1); g.add(c); goods.push(c); }
  return { g, awning, lantern, goods };
}

function makeTemple(scene) {
  const g = new THREE.Group(); g.position.set(0, 0, -20); scene.add(g);
  const wall = box(16, 4.5, 6, M(0xe9e2d0)); wall.position.y = 2.25; g.add(wall);
  for (let i = 0; i < 9; i++) { const p = box(0.35, 4.5, 0.35, M(0x6b3e22)); p.position.set(-7.6 + i * 1.9, 2.25, 3.05); g.add(p); }
  const roof = mesh(new THREE.ConeGeometry(12.5, 4.5, 4, 1), M(0x3b3f46)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.55); roof.position.y = 6.6; g.add(roof);
  const rs = mesh(new THREE.ConeGeometry(11.5, 4.0, 4, 1), M(0xf4f7fb), false); rs.rotation.y = Math.PI / 4; rs.scale.set(1, 1, 0.55); rs.position.y = 6.9; g.add(rs);
  // 奥の山（森）
  const hill = mesh(new THREE.SphereGeometry(40, 32, 16, 0, TAU, 0, Math.PI / 2), M(0x2c4a32, { roughness: 1 }), false); hill.scale.set(2.2, 0.35, 0.6); hill.position.set(0, 0, -60); scene.add(hill);
  return { roofSnow: rs, hill };
}

function makeToro(scene, x, z) {
  const st = M(0x9c978e, { roughness: 0.9 }), g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  const a = cyl(0.35, 0.45, 0.3, st, 6); a.position.y = 0.15; const b = cyl(0.14, 0.14, 1.2, st, 12); b.position.y = 0.9;
  const c = box(0.7, 0.55, 0.7, st); c.position.y = 1.78; const d = mesh(new THREE.ConeGeometry(0.72, 0.5, 6), st); d.position.y = 2.3;
  const fire = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.72), glowM(0xffb050, 1.5)); fire.position.y = 1.78;
  g.add(a, b, c, d, fire);
  const light = new THREE.PointLight(0xffa040, 0, 7, 1.5); light.position.set(x, 1.9, z + 0.5); scene.add(light);
  return { fire, light };
}

// ============ 人と生き物 ============
function makeMonk() {
  const f = makeFigure({ shirt: 0x1c1c22, skin: 0xf0c8a0, standing: true });
  const robe = cyl(0.52, 0.85, 1.35, M(0x1c1c22, { roughness: 0.8 }), 24); robe.position.y = 0.68; f.inner.add(robe);
  const kesa = box(0.2, 1.35, 0.08, M(0xb07a2a, { roughness: 0.6 })); kesa.position.set(0.05, 1.6, 0.47); kesa.rotation.z = 0.6; f.inner.add(kesa);
  const kesa2 = box(1.02, 0.22, 1.02, M(0xb07a2a, { roughness: 0.6 })); kesa2.position.set(0, 1.08, 0); f.inner.add(kesa2);
  for (const x of [-0.54, 0.54]) { const e = mesh(new THREE.SphereGeometry(0.12, 12, 8), M(0xf0c8a0)); e.position.set(x, 0, 0); e.scale.set(0.5, 1, 0.8); f.head.add(e); }
  // 右手の指（数えるとき用）。腕の先に付く
  const fingers = [-0.09, -0.045, 0, 0.045, 0.09].map((x, i) => {
    const p = new THREE.Group(); p.position.set(x * 1.2, -0.95, 0.02); f.armR.add(p);
    const c = mesh(new THREE.CapsuleGeometry(0.04, i === 0 ? 0.12 : 0.18, 4, 8), M(0xf0c8a0)); c.position.y = -0.11; p.add(c);
    return p;
  });
  // 汗
  const sweatM = glowM(0x8fd8ff, 1.1, { transparent: true, opacity: 0.9 });
  const sweat = [0, 1, 2, 3, 4, 5].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), sweatM); m.scale.set(1, 1.5, 1); f.head.add(m); return m; });
  // 衣の中の電話（光る）
  const phone = new THREE.Group(); phone.position.set(0.5, 1.45, 0.1); phone.rotation.y = Math.PI / 2; f.inner.add(phone);
  const ph = box(0.26, 0.42, 0.05, M(0x1a1a1a)); phone.add(ph);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.34), glowM(0x9fe0ff, 2.0)); scr.position.z = 0.03; phone.add(scr);
  const waves = [0, 1].map(k => { const w = new THREE.Mesh(new THREE.TorusGeometry(0.3 + k * 0.15, 0.025, 6, 24, Math.PI * 0.6), glowM(0xffffff, 1.5)); w.rotation.z = Math.PI * 0.2; phone.add(w); return w; });
  return { ...f, fingers, sweat, phone, waves };
}

function makeVisitor(i) {
  const cols = [0xc0392b, 0x2e86c1, 0x7d5a3c, 0x27ae60, 0x8e44ad, 0xd35400, 0x34495e];
  const caps = [0xf1c40f, null, 0xecf0f1, 0xc0392b, null, 0x2c3e50, 0xe67e22];
  const f = makeFigure({ shirt: cols[i], cap: caps[i], standing: true });
  const scarf = mesh(new THREE.TorusGeometry(0.33, 0.12, 8, 20), M([0xecf0f1, 0xe74c3c, 0x16a085, 0xf39c12, 0xffffff, 0x2980b9, 0xc0392b][i])); scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.08; f.inner.add(scarf);
  return f;
}

function makeCat() {
  const g = new THREE.Group(), fur = M(0x3a3a3a, { roughness: 0.85 }), white = M(0xf2f2f2, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.3, 0.7, 8, 20), fur); body.rotation.z = Math.PI / 2; g.add(body);
  const head = new THREE.Group(); head.position.set(0.5, 0.22, 0); g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.28, 24, 16), fur); skull.position.set(0.15, 0.05, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.13, 16, 12), white); muzzle.position.set(0.36, -0.04, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  for (const z of [-0.13, 0.13]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 8), glowM(0xd8e040, 1.2)); e.position.set(0.38, 0.1, z); e.scale.set(0.6, 1.1, 1); head.add(e);
    const ear = mesh(new THREE.ConeGeometry(0.11, 0.24, 4), fur); ear.position.set(0.12, 0.33, z * 1.1); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
  }
  const tail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(-0.6, 0.05, 0), V3(-0.85, 0.2, 0), V3(-0.95, 0.5, 0), V3(-0.85, 0.75, 0)]), 20, 0.065, 8), fur); g.add(tail);
  const legs = [];
  for (const x of [-0.4, 0.35]) for (const z of [-0.16, 0.16]) { const p = new THREE.Group(); p.position.set(x, -0.1, z); g.add(p); const l = mesh(new THREE.CapsuleGeometry(0.08, 0.36, 6, 10), fur); l.position.y = -0.27; p.add(l); legs.push(p); }
  return { g, head, legs };
}

function makeBird() {
  const g = new THREE.Group(), gray = M(0x9aa0aa, { roughness: 0.7 });
  const body = mesh(new THREE.SphereGeometry(0.2, 16, 12), gray); body.scale.set(0.9, 0.85, 1.5); g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.12, 14, 10), M(0x6c7380)); head.position.set(0, 0.17, 0.26); g.add(head);
  const neck = mesh(new THREE.SphereGeometry(0.11, 12, 8), M(0x4f8a7a, { metalness: 0.4 })); neck.position.set(0, 0.08, 0.2); g.add(neck);
  const beak = mesh(new THREE.ConeGeometry(0.035, 0.1, 8), M(0xf0a060)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.16, 0.4); g.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), glowM(0xff7a30)); e.position.set(s * 0.08, 0.2, 0.33); g.add(e); }
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 0.12, 0.06, 0); const w = box(0.55, 0.03, 0.28, gray); w.position.x = s * 0.28; p.add(w); g.add(p); return p; });
  const tail = box(0.16, 0.03, 0.22, M(0x6c7380)); tail.position.set(0, 0.02, -0.35); g.add(tail);
  return { g, wings };
}

function makeParticles(scene, n, geo, cols, seed, box3) {
  const im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); im.frustumCulled = false; scene.add(im);
  const r = rng(seed), c = new THREE.Color(), list = [];
  for (let i = 0; i < n; i++) {
    im.setColorAt(i, c.setHex(cols[i % cols.length]));
    list.push({ x: lerp(box3[0], box3[1], r()), y: r(), z: lerp(box3[2], box3[3], r()), v: 0.6 + 0.6 * r(), ph: r() * TAU, w: 0.5 + r(), ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), k: r() });
  }
  return { im, list };
}

// ============ カメラ ============
const POSE = {
  main: [V3(1.7, 5.6, 22.5), V3(1.5, 3.0, 0)],
  close: [V3(4.3, 3.6, 9.2), V3(4.5, 2.5, 0)],
  pov: [V3(5.7, 3.5, -0.9), V3(0.6, 2.0, 6.2)],
  cat: [V3(4.4, 3.5, 10.5), V3(3.8, 1.7, 0.5)],
  mid: [V3(3.9, 3.9, 11.5), V3(4.0, 2.5, 0)],
  end: [V3(1.6, 5.0, 20.0), V3(1.6, 2.6, 2.0)],
};
// [開始, 終了, 姿勢, 切り替え（true は一瞬で切り替える）]
const SHOTS = [
  [2.85, 5.75, 'close', false],
  [T.pov, T.povEnd, 'pov', true],
  [T.cat, 11.4, 'cat', false],
  [T.phone, 14.25, 'mid', false],
  [15.75, 16.7, 'mid', false],
  [T.kneel - 0.1, T.winter + 0.6, 'cat', false],
  [T.winter + 0.6, TL.DUR + 1, 'end', false],
];
function camAt(t, cam) {
  const pos = POSE.main[0].clone(), look = POSE.main[1].clone();
  for (const [a, b, name, cut] of SHOTS) {
    const k = cut ? (t >= a && t < b ? 1 : 0) : win(t, a, b, 0.4);
    pos.lerp(POSE[name][0], k); look.lerp(POSE[name][1], k);
  }
  // 静かな場面ではゆっくり寄る
  const push = 0.14 * sstep(T.stop, T.slowPull + 0.8, t) * (1 - sstep(22.3, 22.7, t));
  pos.lerp(look, push);
  pos.x += 0.12 * Math.sin(t * 0.45); pos.y += 0.06 * Math.sin(t * 0.6);
  cam.position.copy(pos); cam.lookAt(look);
}

function buildMain(stage) {
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400); scene.add(cam);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [8, 14, 10], range: 14 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const sky = makeSky(scene);
  const groundM = M(0xffffff, { map: groundTex(), roughness: 1 });
  const ground = mesh(new THREE.PlaneGeometry(300, 300), groundM, false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const path = mesh(new THREE.PlaneGeometry(2.4, 20), M(0xffffff, { map: stoneTex(), roughness: 0.95 }), false); path.rotation.x = -Math.PI / 2; path.position.set(-1.8, 0.01, 10); scene.add(path);
  const belfry = makeBelfry(scene), bell = makeBell(scene), log = makeLog(scene), temple = makeTemple(scene);
  const trees = [makeTree(scene, -5.2, -4.5, 7, 1.15), makeTree(scene, 7.0, -3.5, 9, 1.2), makeTree(scene, -7.5, 3.0, 13, 1.0)];
  const stall = makeStall(scene);
  const toros = [makeToro(scene, -2.9, 3.3), makeToro(scene, 6.4, 2.6)];
  const sunDisk = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); scene.add(sunDisk);

  const monk = makeMonk(); scene.add(monk.g);
  const visitors = QUEUE.map((p, i) => { const f = makeVisitor(i); scene.add(f.g); return f; });
  const cat = makeCat(); scene.add(cat.g);
  const dove = makeBird(); scene.add(dove.g);
  // 鐘の音の輪
  const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 64), addM(0xfff0c0, 0.4)); m.rotation.x = Math.PI / 2; scene.add(m); return m; });
  // 雪・花びら・紙吹雪
  const snow = makeParticles(scene, 600, new THREE.SphereGeometry(0.06, 6, 4), [0xffffff], 31, [-7, 10, -8, 14]);
  const petals = makeParticles(scene, 260, new THREE.PlaneGeometry(0.16, 0.12), [0xffc0d4, 0xffd8e4, 0xff9fbe], 41, [-8, 10, -8, 12]);
  const conf = makeParticles(scene, 320, new THREE.PlaneGeometry(0.16, 0.24), [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff], 51, [-3, 7, -3, 5]);
  // 日めくり（カメラに付けて画面の左下に置く）
  const calTexs = TL.CAL.map(c => calTex(c[1]));
  const calG = new THREE.Group(); cam.add(calG); calG.position.set(0.47, -0.66, -3);
  const calBack = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.415), new THREE.MeshBasicMaterial({ color: 0x5a3a22, depthTest: false })); calBack.position.set(0.012, -0.012, -0.002); calBack.renderOrder = 10; calG.add(calBack);
  const calPage = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.405), new THREE.MeshBasicMaterial({ map: calTexs[0], depthTest: false })); calPage.renderOrder = 11; calG.add(calPage);
  const flipPivot = new THREE.Group(); flipPivot.position.y = 0.2025; calG.add(flipPivot);
  const flipPage = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.405), new THREE.MeshBasicMaterial({ map: calTexs[0], depthTest: false, side: THREE.DoubleSide, transparent: true })); flipPage.position.y = -0.2025; flipPage.renderOrder = 12; flipPivot.add(flipPage);

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), SC = V3();
  const monkHead = () => monk.head.getWorldPosition(V3());

  function update(t) {
    // ---- 季節 ----
    const se = seasonAt(t);
    sky.top.value.copy(se.top); sky.bot.value.copy(se.bot);
    hemi.intensity = se.hemi; hemi.color.copy(se.hemiC); sun.intensity = se.sun; sun.color.copy(se.sunC); scene.environmentIntensity = se.env;
    const gs = clamp(groundSnow(t));
    groundM.color.setHex(0x8b7a60).lerp(C1.setHex(0xeef2f8), gs);
    if (t > S.summer[0]) groundM.color.lerp(C1.setHex(0x7d8a52), sstep(S.summer[0], S.summer[1], t) * (1 - sstep(T.winter, T.winterEnd, t)));
    belfry.roofSnow.scale.setScalar(gs > 0.05 ? 1 : 0.0001); belfry.roofSnow.material.opacity = 1;
    belfry.roofSnow.scale.y = Math.max(0.0001, gs);
    temple.roofSnow.scale.y = Math.max(0.0001, gs * 1);
    temple.hill.material.color.setHex(0x2c4a32).lerp(C1.setHex(0xdfe6ee), 0.7 * gs);
    const night = 1 - sstep(S.dawn[0], S.dawn[1], t) + sstep(T.winter, T.winterEnd, t) + 0.6 * sstep(S.evening[0], S.evening[1], t) * (1 - sstep(T.winter, T.winterEnd, t));
    toros.forEach(o => { o.light.intensity = 6 * clamp(night); o.fire.material.color.setHex(0x3a3020).lerp(C1.setHex(0xffb050).multiplyScalar(1.5), clamp(night)); });
    // 太陽：初日の出と夏の夕方
    const rise = sstep(S.sunrise[0], S.sunrise[0] + 1.0, t), sunUp = t >= S.sunrise[0] && t < S.plum[1];
    const eve = t >= S.evening[0] && t < T.winterEnd;
    if (sunUp) { sunDisk.position.set(-12, lerp(14, 32, rise) - 30 * sstep(S.plum[0], S.plum[1], t), -110); sunDisk.material.color.setHex(0xffb040).multiplyScalar(2.4); sunDisk.scale.setScalar(1); sunDisk.lookAt(cam.position); }
    else if (eve) { sunDisk.position.set(-22, lerp(12, 3, sstep(S.evening[0], S.evening[1], t)) - 16 * sstep(T.winter, T.winterEnd, t), -110); sunDisk.material.color.setHex(0xffa050).multiplyScalar(1.8); sunDisk.scale.setScalar(1.1); sunDisk.lookAt(cam.position); }
    else hide(sunDisk);
    // 木
    const tr = treeAt(t);
    trees.forEach(tree => {
      const leafy = Math.max(tr.sakura, tr.green), snowy = clamp(tr.snow) * (1 - leafy);
      tree.foliM.color.setHex(0xf4f7fb).lerp(C1.setHex(0xffb6cc), tr.sakura).lerp(C2.setHex(0x3d8a3a), tr.green);
      tree.foli.forEach(m => m.scale.setScalar(Math.max(0.0001, lerp(0.3 * snowy, 1, leafy))));
      tree.bl.count = tr.plum > 0.01 ? tree.blPos.length : 0;
      tree.blPos.forEach((p, i) => { const s = tr.plum * (0.8 + 0.4 * ((i * 37) % 10) / 10); M4.compose(p, Q.identity(), SC.set(s, s, s)); tree.bl.setMatrixAt(i, M4); });
      tree.bl.instanceMatrix.needsUpdate = true;
    });
    // 屋台：初日の出で片づく
    {
      const pack = sstep(S.sunrise[0] + 0.3, S.sunrise[0] + 0.8, t), gone = sstep(S.sunrise[0] + 0.8, S.sunrise[1] - 0.1, t);
      const back = sstep(T.crowd - 0.2, T.crowd + 0.3, t);
      stall.awning.scale.set(1, Math.max(0.0001, 1 - pack), 1);
      stall.goods.forEach((g, i) => g.scale.setScalar(Math.max(0.0001, 1 - sstep(S.sunrise[0] + 0.1 * i, S.sunrise[0] + 0.1 * i + 0.3, t))));
      const s = Math.max(0.0001, Math.max(1 - gone, back)); stall.g.scale.setScalar(s);
      stall.lantern.material.color.setHex(0xff5030).multiplyScalar(lerp(0.4, 1.6, clamp(night)));
    }
    // ---- 撞木 ----
    const off = logOff(t);
    log.g.position.set(LOG_X0 + off, LOG_Y, 0);
    log.ropes.forEach(({ r, x }) => between(r, V3(x + LOG_X0, 5.85, 0), V3(x + LOG_X0 + off, LOG_Y + 0.2, 0)));
    // 鐘のゆれと音の輪
    let wob = 0;
    for (const h of ALL_HITS) { const u = t - h; if (u >= 0 && u < 3) wob += (h === 22.4 ? 0.05 : 0.025) * Math.exp(-2 * u) * Math.sin(TAU * 2.2 * u); }
    bell.rotation.z = wob;
    rings.forEach((m, i) => {
      const hits = STRIKES.map(s => s[0]); let best = null;
      for (const h of hits) { const u = t - h - i * 0.25; if (u >= 0 && u < (h === 22.4 ? 2.2 : 1.3)) best = { u, big: h === 22.4 }; }
      if (!best) { hide(m); return; }
      const L = best.big ? 2.2 : 1.3, k = best.u / L;
      m.scale.setScalar(1.4 + (best.big ? 9 : 5) * k); m.position.set(0, 3.4, 0); m.material.opacity = 0.7 * (1 - k);
    });
    // ---- 僧 ----
    const kneel = sstep(T.kneel, T.kneel + 0.3, t) * (1 - sstep(T.stand, T.standEnd, t));
    monk.g.position.set(MONK_X + off * (1 - kneel), 0, 0); monk.g.rotation.y = -Math.PI / 2;
    monk.inner.position.y = -0.75 * kneel; monk.inner.rotation.set(0, 0, 0);
    let aR = -1.5, aL = -1.5, zR = 0, zL = 0, hx = 0, hy = 0, eye = 1, eyeY = 1, mouth = [1, 0.5, 0.4];
    // 息を吸って、くしゃみ
    const inh = sstep(T.inhale, T.sneeze - 0.05, t) * (1 - sstep(T.sneeze, T.sneeze + 0.08, t));
    const snz = sstep(T.sneeze, T.sneeze + 0.07, t) * (1 - sstep(T.sneeze + 0.25, T.freeze + 0.3, t));
    hx += -0.45 * inh + 0.55 * snz; monk.inner.rotation.z = 0; monk.body.scale.set(1 + 0.08 * inh, 1 + 0.05 * inh, 1 + 0.08 * inh);
    monk.inner.rotation.x = 0.25 * snz - 0.08 * inh;
    if (inh > 0.1) { eyeY = 1 - 0.7 * inh; mouth = [1.3, 1 + 1.5 * inh, 0.4]; }
    if (snz > 0.1) { eyeY = 0.15; mouth = [1.6, 2.2, 0.5]; }
    // 固まる
    const frz = t >= T.freeze + 0.15 && t < T.glance + 1.9;
    if (frz) { eye = 1.5; eyeY = 1.5; mouth = [0.8, 0.4, 0.4]; }
    // 寄りの間は顔をカメラへ少し向ける
    hy += 0.7 * win(t, 2.85, 5.75, 0.4);
    // 指を折って数える（右手を顔の前に）
    const cnt = win(t, T.count, T.countEnd, 0.25);
    aR = lerp(aR, -2.4, cnt); zR = lerp(0, 0.5, cnt); hy += 0.5 * cnt; hx += 0.15 * cnt;
    monk.fingers.forEach((f, i) => { const fold = sstep(T.count + 0.25 + i * 0.22, T.count + 0.37 + i * 0.22, t) * cnt; f.rotation.x = 1.7 * fold; });
    // 参拝客をちらっと見る
    const gl = win(t, T.glance, T.povEnd, 0.2);
    hy = lerp(hy, 1.25, gl);
    // 猫を目で追う
    if (t >= T.cat - 0.2 && t < 11.15) {
      const cp = cat.g.position, dx = cp.x - monk.g.position.x, dz = cp.z;
      const ang = Math.atan2(dz, -dx); hy = lerp(hy, clamp(ang, -1.3, 1.3), win(t, T.cat, T.catEnd, 0.2)); hx = lerp(hx, 0.45, win(t, T.cat, T.catEnd, 0.2));
      if (t >= T.catEnd - 0.05) { eye = 1.5; eyeY = 1.5; }
    }
    // 電話：胸を見る
    const phn = win(t, T.phone, T.phoneEnd, 0.15);
    hx = lerp(hx, 0.5, phn);
    if (t >= T.phoneEnd - 0.1 && t < 14.0) { eye = 1.5; eyeY = 1.5; }
    // ハト：上目づかい
    if (t >= T.doveLand && t < 16.6) { hx -= 0.15; eye = 1.4; eyeY = 1.4; }
    // ? のあと、何事もなかったように前を向く（すまし顔）
    for (const q of TL.QMARK.slice(1)) if (t >= q + 0.25 && t < q + 0.5) eyeY = 0.3;
    // 夏：汗だく
    const hot = sstep(S.summer[0], S.summer[1], t) * (1 - sstep(T.stop + 2.5, T.stop + 3, t));
    // 止まる → 静か
    if (t >= T.stop && t < T.slowPull) { eye = 1.1; mouth = [0.8, 0.3, 0.4]; }
    // 108：ひざをついて両手を上げる
    if (kneel > 0) {
      aR = lerp(aR, -2.85 + 0.15 * Math.sin(t * 9), kneel); aL = lerp(aL, -2.85 - 0.15 * Math.sin(t * 9), kneel); zR = lerp(zR, 0.35, kneel); zL = lerp(zL, -0.35, kneel);
      hx = lerp(hx, -0.35, kneel); eyeY = lerp(eyeY, 0.2, kneel); mouth = [1.8, 2.4, 0.5];
    }
    // 立ち上がって綱を握りなおす（真顔）
    if (t >= T.stand) { const g = sstep(T.stand, T.grip, t); aR = lerp(aR, -1.5, g); aL = lerp(aL, -1.5, g); zR = lerp(zR, 0, g); zL = lerp(zL, 0, g); hy = lerp(hy, 0.35 * win(t, T.crowd, T.stand, 0.2), 1); eyeY = t >= T.stand ? 0.55 : eyeY; mouth = [1, 0.3, 0.4]; }
    monk.armR.rotation.set(aR, 0, zR); monk.armL.rotation.set(aL, 0, zL);
    monk.head.rotation.set(hx, hy, 0);
    monk.eyes.forEach(e => e.scale.set(eye, eye * eyeY, 1)); monk.mouth.scale.set(...mouth);
    // 汗
    monk.sweat.forEach((m, i) => {
      const nerv = win(t, T.sweat, T.sweatEnd, 0.1) * (i < 2 ? 1 : 0);
      const on = Math.max(nerv, hot);
      if (on < 0.05) { hide(m); return; }
      const per = 0.9, u = (((t - i * 0.31) % per) + per) % per / per, a = (i * 1.7) % TAU;
      const side = i % 2 ? 1 : -1;
      m.scale.set(on, 1.5 * on, on);
      m.position.set(side * (0.3 + 0.1 * Math.sin(a)), 0.3 - 0.75 * u, 0.42 - 0.1 * (i % 3));
    });
    // 電話
    if (phn < 0.02) hide(monk.phone);
    else {
      monk.phone.scale.setScalar(phn); monk.phone.position.set(0.52, 1.45, 0.1 + 0.02 * Math.sin(t * 80));
      monk.waves.forEach((w, k) => { w.scale.setScalar(1 + 0.25 * (((t * 3 + k * 0.5) % 1))); });
    }
    // ---- 参拝客 ----
    const campos = cam.position;
    visitors.forEach((f, i) => {
      const p = QUEUE[i].clone();
      const leave = sstep(S.sunrise[0] + i * 0.08, S.sunrise[0] + 0.5 + i * 0.08, t);
      const appear = sstep(T.crowd + i * 0.06, T.crowd + 0.25 + i * 0.06, t);
      if (appear <= 0 && leave >= 1) { hide(f.g); return; }
      if (appear <= 0) p.x -= 9 * leave;
      f.g.scale.setScalar(0.95 * (appear > 0 ? appear : 1)); f.g.position.copy(p);
      // ふだんは鐘のほうを向き、ちらっと見られたときと最後はこちらを見ている
      const toBell = Math.atan2(-p.x, -p.z);
      const tgt = t >= T.crowd ? campos : POSE.pov[0];
      const toCam = Math.atan2(tgt.x - p.x, tgt.z - p.z);
      const stare = win(t, T.glance - 0.3, 7.9, 0.15) + (t >= T.crowd ? 1 : 0);
      f.g.rotation.y = lerp(toBell, toCam, clamp(stare));
      if (appear <= 0 && leave > 0) f.g.rotation.y = lerp(toBell, -Math.PI / 2, sstep(0, 0.15, leave));
      f.head.rotation.x = 0.0;
      f.eyes.forEach(e => e.scale.set(1, clamp(stare) > 0.5 ? 0.45 : 1, 1));
      f.inner.position.y = 0.03 * Math.sin(t * 2 + i);
    });
    // ---- 猫 ----
    {
      const u = clamp((t - T.cat) / (T.catEnd - T.cat));
      if (t < T.cat || t > T.catEnd) hide(cat.g);
      else {
        cat.g.scale.setScalar(1); cat.g.position.set(3.7, 0.62 + 0.03 * Math.abs(Math.sin(t * 12)), lerp(-2.2, 3.6, u)); cat.g.rotation.y = -Math.PI / 2;
        cat.legs.forEach((l, k) => l.rotation.z = 0.5 * Math.sin(t * 12 + (k % 3 ? Math.PI : 0)));
        cat.head.rotation.y = 0.5 * sstep(0.3, 0.5, u);
      }
    }
    // ---- ハト ----
    {
      const tIn = T.dove, tL = T.doveLand, tOut = 16.95;
      if (t < tIn || t > tOut + 0.8) hide(dove.g);
      else {
        monk.g.updateMatrixWorld(true);
        const top = monkHead().add(V3(0, 0.6, 0)), start = V3(9, 8.5, 4), end = V3(12, 10, 6);
        dove.g.scale.setScalar(1.6);
        let fl = 0;
        if (t < tL) { const u = sstep(tIn, tL, t); dove.g.position.copy(start.clone().lerp(top, u)); dove.g.position.y += 0.6 * Math.sin(Math.PI * u); fl = 1; dove.g.rotation.set(0, Math.atan2(top.x - start.x, top.z - start.z), 0); }
        else if (t < tOut) { dove.g.position.copy(top); dove.g.rotation.set(0, Math.PI * 0.25 + 0.2 * Math.sin(t * 3), 0); }
        else { const u = (t - tOut) / 0.8; dove.g.position.copy(top.clone().lerp(end, u)); fl = 1; dove.g.rotation.set(-0.3, Math.atan2(end.x - top.x, end.z - top.z), 0); }
        const w = fl * 0.9 * Math.sin(TAU * 6 * t);
        dove.wings[0].rotation.z = -w + 0.1; dove.wings[1].rotation.z = w - 0.1;
      }
    }
    // ---- 雪・花びら・紙吹雪 ----
    const sf = clamp(snowFall(t));
    snow.list.forEach((p, i) => {
      if (p.k > sf) { snow.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); return; }
      const y = 12 - (((p.y * 12 + p.v * 1.6 * t) % 12) + 12) % 12;
      P.set(p.x + 0.3 * Math.sin(p.w * t + p.ph), y, p.z); M4.compose(P, Q.identity(), SC.set(1, 1, 1)); snow.im.setMatrixAt(i, M4);
    });
    snow.im.instanceMatrix.needsUpdate = true;
    const pf = win(t, S.sakura[0] + 0.1, S.summer[1] - 0.1, 0.25);
    petals.list.forEach((p, i) => {
      if (p.k > pf) { petals.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); return; }
      const y = 11 - (((p.y * 11 + p.v * 2.2 * t) % 11) + 11) % 11;
      P.set(p.x + 0.8 * Math.sin(p.w * 2 * t + p.ph), y, p.z); Q.setFromAxisAngle(p.ax, p.ph + 5 * t); M4.compose(P, Q, SC.set(1, 1, 1)); petals.im.setMatrixAt(i, M4);
    });
    petals.im.instanceMatrix.needsUpdate = true;
    conf.list.forEach((p, i) => {
      const tau = t - T.confetti - p.k * 0.6;
      if (tau < 0 || t > T.stand) { conf.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); return; }
      const y0 = 9.5 + p.y * 2, y = y0 + Math.max(0, 3 - 6 * tau) * tau - 1.6 * p.v * tau;
      P.set(p.x + 0.5 * Math.sin(p.w * 3 * tau + p.ph), y, p.z); Q.setFromAxisAngle(p.ax, p.ph + 7 * tau); M4.compose(P, Q, SC.set(1, 1, 1)); conf.im.setMatrixAt(i, M4);
    });
    conf.im.instanceMatrix.needsUpdate = true;
    // ---- 日めくり ----
    {
      let i = 0; TL.CAL.forEach((c, k) => { if (t >= c[0]) i = k; });
      calPage.material.map = calTexs[i];
      const ft = t - TL.CAL[i][0], big = i === TL.CAL.length - 1;
      if (i > 0 && ft < 0.45) { flipPage.material.map = calTexs[i - 1]; flipPivot.scale.setScalar(1); const k = sstep(0, 0.45, ft); flipPivot.rotation.x = -2.6 * k; flipPage.material.opacity = 1 - sstep(0.6, 1, k); }
      else hide(flipPivot);
      calG.scale.setScalar(big ? 1 + 0.35 * Math.exp(-3 * Math.max(0, ft)) * (ft >= 0 ? 1 : 0) : 1);
    }
    camAt(t, cam);
  }
  const samples = t => {
    if (FF.some(([a, b]) => t > a - 0.1 && t < b + 0.1)) return 24;
    if (STRIKES.some(s => t > s[2] - 0.1 && t < s[0] + 0.3)) return 12;
    return 8;
  };
  const bloom = t => 0.3;
  const anchors = { monk: () => monkHead().add(V3(0, 0.9, 0)) };
  return { scene, cam, update, samples, bloom, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>除夜の鐘</b>、いま何回目か<br>分からなくなった', { to: T.title });
    ui.header(t, '除夜の鐘、いま何回目か分からなくなった', { from: T.title - 0.25 });
    const c = TL.countAt(t), q = c.num === '？';
    ui.el.counter.style.top = t < T.title ? '330px' : '';
    ui.counter(t, { pill: '除夜の鐘', num: c.num, unit: q ? '' : '回目', color: q ? '#ff6b6b' : c.num === '108' ? '#7dff8a' : '#ffe033', popAt: c.at });
    if (FF.some(([a, b]) => t >= a + 0.1 && t < b)) ui.note(t, '▶▶', -1, 99);
    ui.bubble(t, [[T.sneeze, T.sneeze + 0.75, 'へくしっ！']], main.anchors.monk(), main.cam, 0);
    ui.bubble(t, [[T.phone, T.phoneEnd, 'プルルル']], main.anchors.monk(), main.cam, 1);
    ui.fade(t, TL.DUR, 0.25);
  }
  return { frame };
}
