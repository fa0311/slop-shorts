// 108 校長先生の話が長すぎて卒業した
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import { DUR, FPS, T, EE, SAIGO, SEASON, FAST } from './timeline.js';

export const meta = { title: '校長先生の話が長すぎて卒業した', duration: DUR, fps: FPS };

const COLS = [-2.1, -0.7, 0.7, 2.1], ROWS = [-2.0, -0.85, 0.3, 1.45, 2.6];
const FALL_I = 4 * 4 + 1; // 最後の列の左から2番目
const YELLOW = 0xffd21f, GAKU = 0x1c1f2a;
const C = new THREE.Color(), C2 = new THREE.Color();
const setCol = (m, a, b, k) => m.color.copy(C.setHex(a)).lerp(C2.setHex(b), k);

// ============ 季節（0 桜、1 緑、2 紅葉、3 雪、4 桜…） ============
function season(t) {
  let s = 0;
  for (const [a, b, to] of SEASON) if (t >= a) s = lerp(to - 1, to, sstep(a, b, t));
  if (t >= FAST.from) { const u = (t - FAST.from) / FAST.step, n = Math.floor(u); s = n >= FAST.n ? 4 + FAST.n : 4 + n + sstep(0.4, 1, u - n); }
  return s;
}
const TREE_C = [0xffb3cc, 0x3e9b3a, 0xd9531e, 0xf2f6fa];

// ============ 人物 ============
function figure(opts, scale, yawA = 0.6) {
  const f = makeFigure({ standing: true, ...opts });
  // 倒れる向きを斜めにするため、yaw で回した枠の中で fall を回し、unyaw で戻す
  const root = new THREE.Group(), yaw = new THREE.Group(), fall = new THREE.Group(), unyaw = new THREE.Group();
  root.add(yaw); yaw.add(fall); fall.add(unyaw); unyaw.add(f.g); yaw.rotation.y = yawA; unyaw.rotation.y = -yawA;
  f.g.scale.setScalar(scale);
  f.armMeshes = [f.armR.children[0], f.armL.children[0]];
  return { ...f, root, fall };
}
function makeKid(shirt, bagCol) {
  const k = figure({ shirt, cap: YELLOW }, 0.5);
  // ランドセル（背中。人物の +z が前）
  const ran = new THREE.Group(); ran.position.set(0, 1.62, -0.5); k.inner.add(ran);
  ran.add(mesh(new RoundedBoxGeometry(0.95, 1.05, 0.45, 3, 0.12), M(bagCol, { roughness: 0.35 })));
  const flap = mesh(new RoundedBoxGeometry(0.99, 0.75, 0.1, 3, 0.05), M(bagCol, { roughness: 0.3 })); flap.position.set(0, 0.17, -0.24); ran.add(flap);
  const lock = mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), M(0xd8d8d8, { metalness: 0.7, roughness: 0.3 })); lock.position.set(0, -0.15, -0.3); ran.add(lock);
  // 学生かばん（左手に下げる）
  const bag = new THREE.Group(); bag.position.set(0, -1.15, 0); k.armL.add(bag);
  bag.add(mesh(new RoundedBoxGeometry(0.22, 0.6, 0.85, 2, 0.05), M(0x15161b, { roughness: 0.4 })));
  // 卒業証書の筒（右手）
  const tube = new THREE.Group(); tube.position.set(0.05, -0.9, 0.1); k.armR.add(tube);
  const tb = mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.4, 16), M(0x1b2a6b, { roughness: 0.35 })); tube.add(tb);
  for (const y of [-0.7, 0.7]) { const c = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), M(0xd4a62a, { metalness: 0.7, roughness: 0.3 })); c.position.y = y; tube.add(c); }
  tube.rotation.x = 0.5;
  k.ran = ran; k.bag = bag; k.tube = tube; k.shirt = shirt; k.bagCol = bagCol;
  return k;
}
function addTie(f, col = 0xb3202a) {
  const collar = mesh(new THREE.BoxGeometry(0.34, 0.3, 0.06), M(0xf4f4f4)); collar.position.set(0, 1.98, 0.46); f.inner.add(collar);
  const tie = mesh(new THREE.BoxGeometry(0.13, 0.62, 0.05), M(col)); tie.position.set(0, 1.72, 0.5); f.inner.add(tie);
}

// ============ 舞台 ============
function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8ec9f2);
  scene.fog = new THREE.Fog(0x8ec9f2, 30, 70);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [7, 16, 12], range: 14 });

  // 校庭
  const groundM = M(0xcdb48a, { roughness: 0.95 });
  const ground = mesh(new THREE.PlaneGeometry(120, 120), groundM, false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 校舎
  const schoolT = canvasTex(1600, 420, (g, w, h) => {
    g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h);
    for (let fl = 0; fl < 3; fl++) for (let i = 0; i < 16; i++) { g.fillStyle = '#7fb6d8'; g.fillRect(30 + i * 98, 40 + fl * 128, 70, 82); g.fillStyle = '#d9cfb8'; g.fillRect(30 + i * 98, 126 + fl * 128, 76, 8); }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, 26, 0, 0, TAU); g.fill();
  });
  const school = new THREE.Mesh(new THREE.PlaneGeometry(40, 10.5), new THREE.MeshStandardMaterial({ map: schoolT, roughness: 0.9 })); school.position.set(0, 5.25, -20); scene.add(school);
  const roof = mesh(new THREE.BoxGeometry(40.5, 0.5, 1.2), M(0x8a8f99), false); roof.position.set(0, 10.6, -20); scene.add(roof);

  // 朝礼台（中心 z=-4.9、上面 y=1.3、前の面 z=-4.2）
  const podM = M(0x5f7d57, { roughness: 0.6 }), podTop = M(0x9aa39a, { roughness: 0.5, metalness: 0.3 });
  const pod = new THREE.Group(); pod.position.set(0, 0, -4.9); scene.add(pod);
  const top = mesh(new THREE.BoxGeometry(2.6, 0.14, 1.4), podTop); top.position.y = 1.23; pod.add(top);
  for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) { const l = mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), podM); l.position.set(x, 0.6, z); pod.add(l); }
  const front = mesh(new THREE.BoxGeometry(2.5, 0.9, 0.05), podM); front.position.set(0, 0.7, 0.68); pod.add(front);
  for (let i = 0; i < 3; i++) { const st = mesh(new THREE.BoxGeometry(0.8, 0.08, 0.35), podTop); st.position.set(1.75, 0.33 + i * 0.33, -0.3 + i * 0.0); st.position.x = 2.0 - i * 0.25; pod.add(st); }
  // マイク
  const micM = M(0x2a2a2a, { metalness: 0.6, roughness: 0.3 });
  const pole = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.55, 8), micM); pole.position.set(0.55, 1.3 + 0.78, -4.0); scene.add(pole);
  const neck = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), micM); neck.position.set(0.42, 2.98, -4.0); neck.rotation.z = 1.0; scene.add(neck);
  const mic = mesh(new THREE.SphereGeometry(0.09, 16, 12), M(0x111111, { roughness: 0.5 })); mic.position.set(0.26, 3.07, -4.0); scene.add(mic);

  // 木（x=-3.4、z=-8）
  const tree = new THREE.Group(); tree.position.set(-3.4, 0, -8); scene.add(tree);
  const trunkM = M(0x6b4a30, { roughness: 0.9 });
  const trunk = mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.2, 12), trunkM); trunk.position.y = 2.1; tree.add(trunk);
  for (const r of [-0.7, 0.7]) { const br = mesh(new THREE.CylinderGeometry(0.1, 0.16, 1.6, 8), trunkM); br.position.set(r * 0.6, 3.8, 0); br.rotation.z = -r; tree.add(br); }
  const leafM = M(TREE_C[0], { roughness: 0.8, flatShading: true }), snowM = M(0xffffff, { roughness: 0.8 });
  const blobs = [], caps = [], br = rng(8);
  for (const [x, y, z, s] of [[0, 5.3, 0, 1.6], [-1.3, 4.6, 0.3, 1.2], [1.3, 4.7, 0.2, 1.25], [0, 4.4, 1.0, 1.2], [-0.7, 6.0, -0.2, 1.1], [0.8, 6.0, 0.1, 1.1], [0, 4.5, -1.0, 1.2]]) {
    const b = mesh(new THREE.IcosahedronGeometry(s, 1), leafM); b.position.set(x, y, z); b.rotation.set(br() * 3, br() * 3, 0); tree.add(b); blobs.push(b);
    const c = mesh(new THREE.SphereGeometry(s * 0.85, 16, 8, 0, TAU, 0, Math.PI / 2), snowM, false); c.position.set(x, y + s * 0.25, z); c.scale.y = 0.6; tree.add(c); caps.push(c);
  }
  // 降る雪
  const NS = 220, snow = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), NS); snow.frustumCulled = false; scene.add(snow);
  const sr = rng(31), flakes = Array.from({ length: NS }, () => ({ x: sr() * 16 - 8, z: sr() * 22 - 12, y: sr() * 11, v: 1.0 + sr() * 0.8, ph: sr() * TAU }));

  // 校長（朝礼台の上、x=0、z=-4.6、+z 向き）
  const P = figure({ shirt: 0x2e3340, skin: 0xf2cfae }, 0.72);
  P.root.position.set(0, 1.3, -4.6); scene.add(P.root);
  addTie(P, 0x2b5bb3);
  const hairM = M(0x8e8e8e, { roughness: 0.9 });
  const hair = mesh(new THREE.SphereGeometry(0.565, 24, 12, Math.PI - 0.5, Math.PI + 1.0, Math.PI * 0.3, Math.PI * 0.32), hairM); P.head.add(hair);
  const glM = M(0x111111, { roughness: 0.4 });
  for (const x of [-0.2, 0.2]) { const r = mesh(new THREE.TorusGeometry(0.14, 0.028, 8, 24), glM, false); r.position.set(x, 0.08, 0.53); P.head.add(r); }
  const bridge = mesh(new THREE.BoxGeometry(0.14, 0.03, 0.03), glM, false); bridge.position.set(0, 0.1, 0.56); P.head.add(bridge);
  P.mouth.position.z = 0.52;
  const beardM = M(0x3a3330, { roughness: 0.95 });
  const beardG = new THREE.Group(); beardG.position.set(0, -0.3, 0.36); beardG.rotation.x = -0.16; P.head.add(beardG);
  const bgeo = new RoundedBoxGeometry(0.66, 1, 0.24, 2, 0.1); bgeo.translate(0, -0.5, 0);
  const beard = mesh(bgeo, beardM); beardG.add(beard);
  const must = mesh(new RoundedBoxGeometry(0.5, 0.12, 0.12, 2, 0.05), beardM); must.position.set(0, -0.08, 0.5); P.head.add(must);
  const pile = mesh(new THREE.SphereGeometry(0.6, 20, 10, 0, TAU, 0, Math.PI / 2), beardM); pile.position.set(0, 0, -3.65); pile.scale.set(1, 0.4, 0.8); scene.add(pile);

  // 看板「卒業式」と作業の人
  const signT = canvasTex(256, 768, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.lineWidth = 18; g.strokeStyle = '#c0242c'; g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = '#111'; g.font = 'bold 190px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ['卒', '業', '式'].forEach((c, i) => g.fillText(c, w / 2, 150 + i * 230));
  });
  const sign = new THREE.Group(); scene.add(sign);
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.0, 0.06), [M(0xeeeeee), M(0xeeeeee), M(0xeeeeee), M(0xeeeeee), new THREE.MeshStandardMaterial({ map: signT, roughness: 0.8 }), M(0xeeeeee)]);
  board.castShadow = true; board.position.y = 2.1; sign.add(board);
  for (const x of [-0.45, 0.45]) { const p = mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), M(0x8a6a48)); p.position.set(x, 0.35, -0.04); sign.add(p); }
  const worker = figure({ shirt: 0x5d7590 }, 0.66); scene.add(worker.root);
  const helmet = mesh(new THREE.SphereGeometry(0.6, 24, 12, 0, TAU, 0, Math.PI / 2), M(0xffd400, { roughness: 0.4 })); helmet.position.y = 0.08; worker.head.add(helmet);
  const hbrim = mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.05, 24), M(0xffd400, { roughness: 0.4 })); hbrim.position.y = 0.1; worker.head.add(hbrim);

  // 生徒（はじめの学年）と新1年生
  const SH = [0xffffff, 0x9fd3ff, 0xffb3c1, 0xbfe8a8, 0xf5e08a, 0xc9b8ff];
  const kr = rng(5);
  const kidsA = [], kidsB = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) {
    const a = makeKid(SH[Math.floor(kr() * SH.length)], kr() < 0.5 ? 0xc8202c : 0x1a1a1a); a.row = r; a.col = c; scene.add(a.root); kidsA.push(a);
    const b = makeKid(SH[Math.floor(kr() * SH.length)], kr() < 0.5 ? 0xd8263a : 0x24242a); b.row = r; b.col = c; b.g.scale.setScalar(0.45); scene.add(b.root); kidsB.push(b);
    b.bag.visible = false; b.tube.visible = false;
  }
  // 保護者（列の後ろ、z=6.4）
  const parents = [[-2.0, 0x9c5a7a, 0.3], [-0.7, 0x3a4050, 0.1], [0.7, 0xb07a4a, -0.1], [2.0, 0x6a5a8a, -0.3]].map(([x, sh, ry], i) => {
    const p = figure({ shirt: sh, skin: 0xf0c8a0 }, 0.64); p.x = x; p.ry = ry; p.i = i; scene.add(p.root);
    const hk = mesh(new THREE.BoxGeometry(0.42, 0.42, 0.05), M(0xffffff, { roughness: 0.9 })); hk.position.set(0, -0.95, 0.12); p.armR.add(hk);
    const tearM = new THREE.MeshBasicMaterial({ color: 0x5fb4ff });
    for (const ex of [-0.2]) { const tr = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 8), tearM); tr.position.set(ex, -0.18, 0.5); p.head.add(tr); }
    if (i % 2 === 1) addTie(p, 0x444444);
    return p;
  });
  // スーツの大人（もとの生徒）
  const adult = figure({ shirt: 0x2a2e38 }, 0.64, 1.35); addTie(adult, 0x8a1f2a); scene.add(adult.root);

  // 人物を「足元の位置・向き・大きさ」で置く。walk は歩きの上下
  const place = (o, x, z, ry, walk = 0, t = 0) => { o.root.position.set(x, walk ? 0.06 * Math.abs(Math.sin(TAU * 2.2 * t + o.col)) : 0, z); o.g.rotation.y = ry; };

  function update(t) {
    // 季節
    const s = season(t), si = Math.floor(s), k = s - si, a = si % 4, b = (si + 1) % 4;
    leafM.color.copy(C.setHex(TREE_C[a])).lerp(C2.setHex(TREE_C[b]), k);
    const winter = (a === 3 ? 1 - k : 0) + (b === 3 ? k : 0);
    for (const c of caps) c.scale.set(winter, 0.6 * winter + 0.001, winter);
    groundM.color.copy(C.setHex(0xcdb48a)).lerp(C2.setHex(0xe9eef3), 0.75 * winter);
    const D = new THREE.Object3D();
    for (let i = 0; i < NS; i++) {
      const f = flakes[i], y = ((f.y - f.v * t) % 11 + 11) % 11;
      D.position.set(f.x + 0.3 * Math.sin(t * 1.3 + f.ph), y, f.z); D.scale.setScalar(winter > 0.05 ? winter : 0); D.updateMatrix(); snow.setMatrixAt(i, D.matrix);
    }
    snow.instanceMatrix.needsUpdate = true;

    // 校長：同じ姿勢で話し続ける。口はずっと動く
    P.mouth.scale.set(1.3, 0.35 + 1.1 * Math.abs(Math.sin(TAU * 2.4 * t)), 0.4);
    P.inner.rotation.z = 0.03 * Math.sin(TAU * 0.4 * t);
    P.armL.rotation.x = -0.25; P.armR.rotation.x = -0.25;
    const ck = bump(t, T.cough + 0.05, 0.08) + bump(t, T.cough + 0.35, 0.08);
    const handUp = sstep(T.cough - 0.3, T.cough, t) * (1 - sstep(T.cough + 0.6, T.cough + 0.9, t));
    P.inner.rotation.x = 0.28 * ck; P.armL.rotation.x = lerp(-0.25, -2.0, handUp); P.armL.rotation.z = lerp(0, 0.5, handUp);
    // ひげ：白くなり、朝礼台の下まで伸びる
    const bk = sstep(T.beard0, T.beard1, t), L = lerp(0.42, 4.45, bk);
    beard.scale.y = L; setCol(beardM, 0x3a3330, 0xf4f4f4, sstep(T.beard0, T.beard0 + 1.0, t));
    pile.scale.set(clamp((L - 3.9) / 0.55), 0.4 * clamp((L - 3.9) / 0.55) + 0.001, 0.8 * clamp((L - 3.9) / 0.55));

    // 看板と作業の人（z=-6.3 を歩く）
    const wIn = sstep(T.worker0, T.workerSet, t), wOut = clamp((t - T.worker1) / 1.0);
    const wx = t < T.worker1 ? lerp(7, 2.7, wIn) : lerp(2.7, 7.5, wOut);
    const wv = (t > T.worker0 && t < T.workerSet) || (t > T.worker1 && t < T.worker1 + 1.0);
    place(worker, wx, -6.4, t < T.worker1 ? -Math.PI / 2 : Math.PI / 2, wv ? 1 : 0, t);
    worker.root.visible = t > T.worker0 - 0.1 && wOut < 1;
    worker.armL.rotation.x = t < T.workerSet + 0.4 ? -1.2 : -0.1;
    const setK = sstep(T.workerSet, T.workerSet + 0.5, t);
    if (t < T.workerSet) sign.position.set(wx - 1.05, 0.25, -6.2); else sign.position.set(lerp(2.7 - 1.05, 1.55, setK), lerp(0.25, 0, setK), -6.0);
    sign.rotation.set(-0.14 * setK, 0, 0);
    sign.visible = t > T.worker0 - 0.1;

    // 生徒（はじめの学年）
    const grow = 0.5 + 0.17 * sstep(T.grow0, T.grow1, t);
    const relief = sstep(T.relief, T.relief + 0.5, t);
    kidsA.forEach((kd, i) => {
      const x0 = COLS[kd.col], z0 = ROWS[kd.row];
      kd.g.scale.setScalar(grow);
      // 服とかばん
      const ui0 = T.uniform + 0.04 * i, uni = t >= ui0;
      const bp = uni ? 1 + 0.25 * bump(t, ui0 + 0.05, 0.08) : 1;
      kd.g.scale.multiplyScalar(bp);
      for (const m of [kd.body, ...kd.armMeshes]) m.material.color.setHex(uni ? GAKU : kd.shirt);
      kd.cap.children.forEach(m => m.material.color.setHex(uni ? GAKU : YELLOW));
      kd.ran.visible = !uni; kd.bag.visible = uni;
      // ほっ（肩が下がる）
      kd.inner.position.y = -0.1 * relief; kd.head.rotation.x = 0.22 * relief;
      kd.armR.position.y = kd.armL.position.y = 1.98 - 0.14 * relief;
      // 筒
      const tk = sstep(T.tubes + 0.03 * i, T.tubes + 0.03 * i + 0.25, t);
      kd.tube.scale.setScalar(tk); kd.tube.visible = tk > 0;
      kd.armR.rotation.z = 0.35 * tk; kd.armR.rotation.x = -0.4 * tk;
      // 倒れる
      if (i === FALL_I) {
        const fk = clamp((t - T.fall) / 0.35) ** 2 * (1 - sstep(T.getUp, T.getUp + 0.5, t));
        kd.fall.rotation.x = (Math.PI / 2 - 0.08) * fk;
      }
      // 退場（右へ）
      const ei = T.exit + 0.08 * (3 - kd.col) + 0.12 * kd.row, turn = sstep(ei, ei + 0.3, t);
      const x = x0 + 5 * Math.max(0, t - ei - 0.3);
      place(kd, x, z0, lerp(Math.PI, Math.PI / 2, turn), t > ei + 0.3 ? 1 : 0, t);
      kd.root.visible = x < 9.5;
    });
    // 新1年生（左から入る）
    kidsB.forEach(kd => {
      const x0 = COLS[kd.col], z0 = ROWS[kd.row], ai = T.enter + 0.12 * kd.col + 0.2 * kd.row;
      const x = x0 - 5 * Math.max(0, ai - t), turn = sstep(ai, ai + 0.25, t);
      place(kd, x, z0, lerp(Math.PI / 2, Math.PI, turn), t < ai ? 1 : 0, t);
      kd.root.visible = x > -9.5;
    });
    // 保護者：入って泣く、生徒と一緒に出る
    parents.forEach(p => {
      const inK = sstep(T.parentsIn + 0.1 * p.i, T.parentsIn + 0.1 * p.i + 0.6, t), out = Math.max(0, t - (T.exit + 0.9));
      const side = p.x < 0.1 ? -1 : 1;
      const x = lerp(p.x + side * 4.5, p.x, inK) + side * 5 * out;
      p.root.position.set(x, 0.03 * Math.abs(Math.sin(TAU * 1.8 * t + p.i)), 3.8);
      p.g.rotation.y = out > 0 ? side * Math.PI / 2 : p.ry;
      const cry = sstep(T.parentsIn + 0.6, T.parentsIn + 1.0, t) * (out > 0 ? 0 : 1);
      p.armR.rotation.set(-2.55 * cry, 0, -0.35 * cry); p.head.rotation.x = 0.15 * cry;
      p.root.visible = inK > 0.01 && Math.abs(x) < 9.5;
    });
    // スーツの大人：右から入って、倒れた子と同じ列で倒れる
    const ak = sstep(T.adultIn, T.adultIn + 0.9, t), ax = lerp(6.5, COLS[FALL_I % 4], ak);
    place(adult, ax, 3.8, ak < 1 ? -Math.PI / 2 : lerp(-Math.PI / 2, -Math.PI, sstep(T.adultIn + 0.9, T.adultIn + 1.2, t)), ak > 0 && ak < 1 ? 1 : 0, t);
    adult.root.visible = t > T.adultIn;
    adult.fall.rotation.x = (Math.PI / 2 - 0.06) * clamp((t - T.adultFall) / 0.4) ** 2;

    // カメラ：生徒の後ろの高い所から朝礼台を見る。全体で4%寄る
    const zoom = 1 - 0.04 * sstep(0, DUR, t);
    cam.position.set(0, 7.0 * zoom + 0.3, 15.0 * zoom); cam.lookAt(0, 2.1, -1.0);
  }
  const anchors = { boss: () => P.head.getWorldPosition(V3()).add(V3(0, 0.75, 0)) };
  const moving = t => (t > T.exit && t < 18.6) || (t > T.worker0 && t < T.worker1 + 1) || Math.abs(t - T.fall - 0.2) < 0.3 || Math.abs(t - T.adultFall - 0.2) < 0.3;
  return { scene, cam, update, samples: t => (moving(t) ? 8 : 4), bloom: () => 0.15, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  const bubbles = [...EE.map(([a, b]) => [a, b, 'えー']), ...SAIGO.map(([a]) => [a, a + 1.0, '最後に、']), [T.last, DUR + 1, '前置きは、\nこのくらいにして']];
  ui.el.bubbles[0].style.whiteSpace = 'pre';
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<span style="font-size:80px"><b style="font-size:98px">校長先生</b>の話が長すぎて<br>卒業した</span>', { to: T.titleTo });
    ui.header(t, '校長先生の話が長すぎて卒業した');
    let cur = null; for (const s of SAIGO) if (t >= s[0]) cur = s;
    if (cur) ui.counter(t, { label: '「最後に」', num: String(cur[1]), unit: '回目', popAt: cur[0] });
    ui.el.bubbles[0].style.fontSize = t >= T.last ? '68px' : '';
    ui.bubble(t, bubbles, main.anchors.boss(), main.cam);
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
