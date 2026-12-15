// 110 うそをつくたびに鼻が2倍のびる面接
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { clamp, lerp, sstep, bump, rng, TAU } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'うそをつくたびに鼻が2倍のびる面接', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, STEPS, CM, GROW } = TL;
const SKIN = 0xffd9b3, NOSE = 0xf2b48c;

// ぴょこ：少し行き過ぎて戻る
const back = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2; };
const stepAt = t => { let i = 0; for (let j = 0; j < STEPS.length; j++) if (t >= STEPS[j][0]) i = j; return i; };
function noseCm(t) {
  const i = stepAt(t); if (i === 0) return STEPS[0][1];
  const k = clamp((t - STEPS[i][0]) / GROW);
  return lerp(STEPS[i - 1][1], STEPS[i][1], back(k));
}
const radiusOf = L => 0.085 * Math.max(1, L / 0.15) ** 0.15;

// 鼻：根元が原点、+z へのびる
function makeNose() {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.65, 1, 1, 24, 1, true); geo.translate(0, 0.5, 0); geo.rotateX(Math.PI / 2);
  const mat = M(NOSE, { roughness: 0.6 });
  const body = mesh(geo, mat); g.add(body);
  const tip = mesh(new THREE.SphereGeometry(1, 20, 14), mat); g.add(tip);
  return {
    g, set(L) { const r = radiusOf(L); body.scale.set(r, r, L); tip.scale.setScalar(0.65 * r); tip.position.z = L; },
  };
}

// 窓ガラスの破片
function makeShards(scene, n, seed, cx, cy, cz, dir) {
  const r = rng(seed), geo = new THREE.BoxGeometry(0.32, 0.26, 0.03);
  const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 }), n);
  m.frustumCulled = false; scene.add(m);
  const list = Array.from({ length: n }, () => ({ p: V3(cx + (r() - 0.5) * 3, cy + (r() - 0.5) * 2.4, cz), v: V3((r() - 0.5) * 5, 1 + r() * 4, dir * (3 + r() * 9)), s: [r() * 12, r() * 12, r() * 12], k: 0.6 + r() * 0.9 }));
  const D = new THREE.Object3D();
  return function (t, at) {
    const tau = t - at;
    list.forEach((s, i) => {
      if (tau < 0) D.scale.setScalar(0);
      else { D.position.copy(s.p).addScaledVector(s.v, tau); D.position.y -= 5 * tau * tau; D.rotation.set(s.s[0] * tau, s.s[1] * tau, s.s[2] * tau); D.scale.setScalar(s.k); }
      D.updateMatrix(); m.setMatrixAt(i, D.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

// 面接室つきのビル。front は窓の壁の z、dir は部屋の奥の向き（−1 は −z 側が奥）、fy は部屋の床の高さ
function makeBuilding(scene, { front, dir, depth, fy, col, backWindow }) {
  const zc = front + dir * depth / 2, wallM = M(0xe9e4da, { roughness: 0.9 }), outM = M(0xffffff, { map: facadeTex(col), roughness: 0.85 });
  const add = (w, h, d, x, y, z, m, cast = false) => { const o = mesh(new THREE.BoxGeometry(w, h, d), m, cast); o.position.set(x, y, z); o.receiveShadow = true; scene.add(o); return o; };
  const floorT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c8b89a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); } }, [4, 4]);
  add(8, 0.2, depth, 0, fy - 0.1, zc, M(0xffffff, { map: floorT, roughness: 0.8 }));
  add(8, 0.2, depth, 0, fy + 4.3, zc, wallM);
  add(0.2, 4.2, depth, 4, fy + 2.1, zc, wallM);
  // 下と上の階（外から見える箱）
  add(8.4, fy + 15 - 0.2, depth + 0.4, 0, (fy - 0.2 - 15) / 2, zc, outM);
  add(8.4, 12, depth + 0.4, 0, fy + 4.4 + 6, zc, outM);
  // 窓の壁（穴あき）
  const holeWall = z => {
    add(2.5, 4.2, 0.3, -2.75, fy + 2.1, z, wallM); add(2.5, 4.2, 0.3, 2.75, fy + 2.1, z, wallM);
    add(3, 1.2, 0.3, 0, fy + 0.6, z, wallM); add(3, 0.6, 0.3, 0, fy + 3.9, z, wallM);
    const fr = M(0x5b6270, { metalness: 0.4, roughness: 0.4 });
    add(3.1, 0.12, 0.36, 0, fy + 1.2, z, fr); add(3.1, 0.12, 0.36, 0, fy + 3.6, z, fr); add(0.12, 2.5, 0.36, -1.5, fy + 2.4, z, fr); add(0.12, 2.5, 0.36, 1.5, fy + 2.4, z, fr);
  };
  holeWall(front);
  const backZ = front + dir * depth;
  if (backWindow) holeWall(backZ); else add(8, 4.2, 0.2, 0, fy + 2.1, backZ, wallM);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.4), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide }));
  pane.position.set(0, fy + 2.4, front); scene.add(pane);
  return { pane };
}
function facadeTex(col) {
  return canvasTex(256, 256, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#4f6f92'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(10 + x * 62, 12 + y * 62, 42, 36); }, [3, 4]);
}

function buildWorld(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0x9fd4ff, 160, 520);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 2000);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [-9, 12, 7], range: 9, env: 0.35 });
  const fill = new THREE.PointLight(0xfff1dd, 10, 14); fill.position.set(-2.5, 3.9, 2); scene.add(fill);

  // 街
  const ground = mesh(new THREE.PlaneGeometry(1200, 1200), M(0x7c8590, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -15; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(1200, 40), M(0x3d4249, { roughness: 1 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, -14.95, 33); scene.add(road);
  const lineT = canvasTex(256, 16, (g, w, h) => { g.fillStyle = '#f2f2f2'; g.fillRect(0, 4, 140, 8); }, [60, 1]);
  const line = mesh(new THREE.PlaneGeometry(1200, 0.8), new THREE.MeshBasicMaterial({ map: lineT, transparent: true }), false); line.rotation.x = -Math.PI / 2; line.position.set(0, -14.9, 33); scene.add(line);
  const r = rng(5), cols = ['#cfd6df', '#e6d8c0', '#c9d9cc', '#dccfe8', '#f0e0c6', '#bfc8d6'];
  const texes = cols.map(c => facadeTex(c));
  for (const zRow of [[-40, 6], [60, 118]]) for (let x = -120; x <= 120; x += 13) {
    for (let z = zRow[0]; z < zRow[1]; z += 14) {
      if (Math.abs(x) < 18 && ((z < 10 && z > -26) || (z > 46 && z < 90))) continue;
      const h = 10 + r() ** 1.5 * 40, w = 9 + r() * 3, d = 10 + r() * 3;
      const b = mesh(new THREE.BoxGeometry(w, h, d), M(0xffffff, { map: texes[Math.floor(r() * texes.length)], roughness: 0.85 }), false); b.position.set(x, -15 + h / 2, z + d / 2); scene.add(b);
    }
  }

  // 自分のビルと向かいのビル
  const mine = makeBuilding(scene, { front: 6.3, dir: -1, depth: 9.3, fy: 0, col: '#b9c2cf' });
  const theirs = makeBuilding(scene, { front: 60, dir: 1, depth: 12, fy: 1.0, col: '#d8c7a8', backWindow: true });
  const shards1 = makeShards(scene, 60, 3, 0, 2.4, 6.4, 1), shards2 = makeShards(scene, 60, 4, 0, 3.4, 59.9, -1);

  // 机・ペン立て
  const desk = new THREE.Group(); scene.add(desk);
  const top = mesh(new THREE.BoxGeometry(3.2, 0.12, 1.2), M(0x8a5a2b, { roughness: 0.5 })); top.position.set(0, 1.49, 2.5); desk.add(top);
  const front = mesh(new THREE.BoxGeometry(3.2, 1.3, 0.08), M(0x6e4521)); front.position.set(0, 0.8, 1.94); desk.add(front);
  const pen = new THREE.Group(); pen.position.set(0, 1.55, 2.45); scene.add(pen);
  { const cup = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.4, 20), M(0x2f7df6)); cup.position.y = 0.2; pen.add(cup); }
  [[-0.05, 0xe5484d, 0.1], [0.05, 0x111111, -0.12], [0, 0x22b573, 0]].forEach(([x, c, rz]) => { const p = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 8), M(c)); p.position.set(x, 0.45, 0); p.rotation.z = rz; pen.add(p); });
  const paperT = canvasTex(256, 360, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; g.font = 'bold 36px "Noto Sans CJK JP"'; g.fillText('履歴書', 74, 56); g.fillStyle = '#999'; for (let i = 0; i < 9; i++) g.fillRect(24, 90 + i * 28, 200 - (i % 3) * 30, 8); });

  // 学生と面接官
  const stu = makeFigure({ shirt: 0x2b3a67, skin: SKIN }); scene.add(stu.g);
  const boss = makeFigure({ shirt: 0x4a4f5a, skin: SKIN }); boss.g.position.set(0, 0, 4.3); boss.g.rotation.y = Math.PI; scene.add(boss.g);
  const papers = mesh(new THREE.PlaneGeometry(0.62, 0.86), new THREE.MeshStandardMaterial({ map: paperT, side: THREE.DoubleSide, roughness: 0.9 }), false);
  papers.position.set(0, 1.95, 0.78); papers.rotation.x = -0.9; boss.inner.add(papers);
  const other = makeFigure({ shirt: 0x6b2f3a, skin: SKIN }); other.g.position.set(1.0, 1.0, 66); other.g.rotation.y = Math.PI; scene.add(other.g);
  const nose = makeNose(), bossNose = makeNose(), otherNose = makeNose();
  scene.add(nose.g, bossNose.g, otherNose.g); bossNose.g.rotation.y = Math.PI; otherNose.g.rotation.y = Math.PI;
  // 汗
  const sweat = [0, 1, 2, 3].map(i => { const s = mesh(new THREE.SphereGeometry(0.08, 12, 8), new THREE.MeshStandardMaterial({ color: 0x7cc8ff, roughness: 0.1 }), false); s.scale.set(1, 1.4, 1); scene.add(s); return { s, a: -0.9 + i * 0.6 }; });

  const hp = V3(), look = V3(), from = V3(), to = V3(), lf = V3(), lt = V3();
  function camera(t) {
    let i = 0; for (let j = 0; j < TL.CAMS.length; j++) if (t >= TL.CAMS[j][0]) i = j;
    const c = TL.CAMS[i], p = TL.CAMS[Math.max(0, i - 1)];
    const k = c[5] || c[1] === 0 ? 1 : sstep(0, c[1], t - c[0]);
    from.fromArray(p[2]); to.fromArray(c[2]); lf.fromArray(p[3]); lt.fromArray(c[3]);
    cam.position.lerpVectors(from, to, k); look.lerpVectors(lf, lt, k);
    cam.fov = lerp(p[4], c[4], k);
    // 止まって見えないよう、ゆっくり4%寄る
    const next = TL.CAMS[i + 1] ? TL.CAMS[i + 1][0] : TL.DUR;
    if (t < T.close) cam.position.lerp(look, 0.04 * sstep(c[0], next, t));
    cam.lookAt(look); cam.updateProjectionMatrix();
  }

  function update(t) {
    // 学生
    const touch = sstep(T.touch, T.touch + 0.2, t) * (1 - sstep(3.45, 3.75, t));
    const lean = sstep(T.lean, T.lean + 0.25, t) * (1 - sstep(T.leanBack, T.leanBack + 0.3, t));
    stu.inner.rotation.x = 0.25 * lean;
    stu.head.rotation.x = 0.15 * lean;
    stu.armL.rotation.set(-2.5 * touch - 0.4 * lean, 0, 0.55 * touch);
    stu.armR.rotation.set(-0.4 * lean, 0, 0);
    const surprise = sstep(T.sweat, T.sweat + 0.15, t);
    stu.eyes.forEach(e => e.scale.setScalar(1 + 0.5 * surprise));
    stu.mouth.scale.set(1, 0.5, 0.4);
    stu.g.updateMatrixWorld(true); stu.head.getWorldPosition(hp);
    nose.g.position.set(hp.x, hp.y - 0.03, hp.z + 0.48);
    nose.set(noseCm(t) * CM);
    sweat.forEach(({ s, a }, i) => {
      const tau = t - T.sweat - i * 0.05;
      if (tau < 0 || tau > 1.0) { s.visible = false; return; }
      s.visible = true; s.position.set(hp.x + Math.sin(a) * (0.5 + 1.6 * tau), hp.y + 0.5 + 2.2 * tau - 4.5 * tau * tau, hp.z - 0.1 + Math.cos(a) * 0.2 * tau);
    });
    // 面接官（真顔）
    const up = sstep(T.penFrom - 0.3, T.penFrom, t);
    boss.head.rotation.x = 0.35 * (1 - up);
    const reach = sstep(T.penFrom, T.penFrom + 0.15, t) * (1 - sstep(T.penTo, T.penTo + 0.2, t));
    boss.armR.rotation.set(-1.0 - 0.3 * reach, 0, -0.25 * reach);
    boss.armL.rotation.set(-1.0 * (1 - up) - 0.3 * up, 0, 0);
    papers.visible = t < T.penFrom;
    const dodge = sstep(T.dodgeFrom, T.dodgeTo, t);
    boss.inner.rotation.z = -0.6 * dodge; boss.head.rotation.z = 0.2 * dodge;
    boss.g.updateMatrixWorld(true); boss.head.getWorldPosition(hp);
    const dir = V3(0, 0, 0.48).applyQuaternion(boss.head.getWorldQuaternion(new THREE.Quaternion()));
    bossNose.g.position.set(hp.x + dir.x, hp.y - 0.03, hp.z + dir.z);
    const bk = clamp((t - T.boss) / 0.25);
    bossNose.set(lerp(TL.BOSS_NOSE[0], TL.BOSS_NOSE[1], back(bk)));
    // ペン立て
    pen.position.x = 1.0 * sstep(T.penFrom, T.penTo, t);
    // 窓
    mine.pane.visible = t < T.glass; shards1(t, T.glass);
    theirs.pane.visible = t < T.glass2; shards2(t, T.glass2);
    // 別の学生
    other.g.updateMatrixWorld(true); other.head.getWorldPosition(hp);
    otherNose.g.position.set(hp.x, hp.y - 0.03, hp.z - 0.48);
    const ok = sstep(T.otherFrom, T.otherTo, t);
    otherNose.set(lerp(0.15, 55, ok));
    other.eyes.forEach(e => e.scale.setScalar(1));
    camera(t);
  }
  const anchors = {
    stu: () => stu.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)),
    boss: () => boss.head.getWorldPosition(V3()).add(V3(0, 0.8, 0)),
  };
  const samples = t => (t >= T.close ? 1 : Math.abs(t - T.glass) < 0.6 || Math.abs(t - T.glass2) < 0.6 ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.15, anchors };
}

// ============ 自前の吹き出し ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = 'opacity:0;will-change:transform;' + css; root.appendChild(e); return e; };
  const bub = 'white-space:normal;width:max-content;max-width:900px;font-size:66px;line-height:1.25;color:#111;-webkit-text-stroke:0;padding:14px 38px 18px;border-radius:44px;border:8px solid #111;top:1330px;left:0;transform-origin:50% 0%;';
  const b = mk(bub + 'background:#fff;');
  const tail = document.createElement('div'); tail.style.cssText = 'position:absolute;top:-34px;margin-left:-18px;border:18px solid transparent;border-bottom:28px solid #111;border-top:0;';
  b.appendChild(tail); b.txt = document.createElement('span'); b.appendChild(b.txt);
  return function draw(t, sc) {
    const l = pick(TL.LINES, t);
    b.style.opacity = l ? 1 : 0; if (!l) return;
    b.txt.textContent = l[2];
    b.style.background = l[3] === 'b' ? '#fff3b0' : '#fff';
    const p = sc.anchors[l[3] === 'b' ? 'boss' : 'stu']().project(sc.cam);
    const px = (p.x + 1) / 2 * W, bw = b.offsetWidth;
    const left = clamp(px, bw / 2 + 30, W - bw / 2 - 30);
    b.style.left = '0px';
    tail.style.left = clamp(px - left + bw / 2, 60, bw - 60) + 'px';
    b.style.transform = `translateX(${left - bw / 2}px) scale(${1 + 0.25 * Math.exp(-(t - l[0]) * 16)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), world = buildWorld(stage), text = createText();
  ui.el.title.style.top = '1290px';
  function frame(t) {
    stage.draw(world, t, FPS);
    ui.title(t, 'うそをつくたびに<br><b>鼻が2倍</b><br>のびる面接', { to: T.title });
    ui.header(t, 'うそをつくたびに鼻が2倍のびる面接', { from: T.header });
    const i = stepAt(t), s = STEPS[i];
    if (t >= T.close && t < T.two) ui.counter(t, { pill: '面接官の鼻', num: t < T.boss ? '2' : '4', unit: 'cm', color: '#ffe033', popAt: t < T.boss ? T.close : T.boss });
    else ui.counter(t, { pill: '鼻', num: s[2], unit: s[3], color: s[1] >= 130 ? '#ff5a3c' : '#ffe033', popAt: i ? s[0] : -9 });
    text(t, world);
    ui.flash(t, T.outside, { pre: 0.05, post: 0.25 });
    ui.flash(t, T.far, { pre: 0.05, post: 0.3 });
    ui.fade(t, T.end, 0.15);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
