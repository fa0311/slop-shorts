// 028 本番でWHEREを付け忘れた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 画面は上下に分割：上の体育館は別のカメラで描いて、主カメラの前の板に貼る。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '本番でWHEREを付け忘れた', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T, N, COLS } = TL;
const FONT = '"Noto Sans CJK JP"', MONO = '"DejaVu Sans Mono", "Noto Sans CJK JP"';
const SPLIT = 1000; // 上の板の下端（px）
const OFF = 440;    // 主カメラの絵を下へずらす量（px）

// ============ 体育館（上） ============
const SHIRTS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xff8a00, 0x14b8a6];
const SKIN = 0xf1c9a5, HALF = 1.15;
const SX = 0.9, SZ = 1.0;
const seatPos = i => { const c = i % COLS, r = Math.floor(i / COLS); return V3((c - 9.5) * SX, 0, (r - 5.5) * SZ); };

// 006 の群れを写した（胴・頭・目の InstancedMesh）
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.8, 4, 12); bodyGeo.translate(0, 0.75 - HALF, 0);
  const headGeo = new THREE.SphereGeometry(0.36, 16, 12); headGeo.translate(0, 1.94 - HALF, 0);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff), n);
  const head = new THREE.InstancedMesh(headGeo, M(SKIN, { roughness: 0.7 }), n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), 2 * n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) body.setColorAt(i, c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)]));
  for (const m of [body, head, eyes]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  eyes.castShadow = false;
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  const EL = new THREE.Matrix4().makeTranslation(-0.13, 1.94 - HALF + 0.05, 0.32), ER = new THREE.Matrix4().makeTranslation(0.13, 1.94 - HALF + 0.05, 0.32);
  return {
    g,
    set(i, pos, quat, s) {
      if (s <= 0) { body.setMatrixAt(i, Z); head.setMatrixAt(i, Z); eyes.setMatrixAt(2 * i, Z); eyes.setMatrixAt(2 * i + 1, Z); return; }
      B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      eyes.setMatrixAt(2 * i, X.multiplyMatrices(B, EL)); eyes.setMatrixAt(2 * i + 1, X.multiplyMatrices(B, ER));
    },
    flush() { for (const m of [body, head, eyes]) m.instanceMatrix.needsUpdate = true; },
  };
}

const gymFloorTex = () => canvasTex(2048, 1536, (g, w, h) => {
  g.fillStyle = '#d9a86c'; g.fillRect(0, 0, w, h);
  const r = rng(281);
  for (let y = 0; y < h; y += 32) {
    g.fillStyle = `rgba(120,70,30,${0.05 + 0.08 * r()})`; g.fillRect(0, y, w, 32);
    g.fillStyle = 'rgba(90,50,20,0.35)'; g.fillRect(0, y, w, 2);
    for (let x = r() * 300; x < w; x += 260 + r() * 200) g.fillRect(x, y, 2, 32);
  }
  // コートの線（床 30×22 を 2048×1536 に）
  const u = w / 30;
  g.strokeStyle = '#ffffff'; g.lineWidth = 10;
  g.strokeRect(2 * u, 2 * u, 26 * u, 18 * u);
  g.beginPath(); g.moveTo(15 * u, 2 * u); g.lineTo(15 * u, 20 * u); g.stroke();
  g.beginPath(); g.arc(15 * u, 11 * u, 2.2 * u, 0, TAU); g.stroke();
  g.strokeStyle = '#e8572a'; g.lineWidth = 10;
  g.strokeRect(0.8 * u, 0.8 * u, 28.4 * u, 20.4 * u);
});

function makeTagAtlas() {
  const cw = 102, ch = 68;
  const tex = canvasTex(2048, 1024, (g) => {
    g.clearRect(0, 0, 2048, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < N; i++) {
      const c = i % COLS, r = Math.floor(i / COLS), x = c * cw, y = r * ch;
      g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x + 3, y + 3, cw - 6, ch - 6, 10); g.fill();
      g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke();
      g.fillStyle = '#111'; g.font = `bold 40px ${FONT}`; g.fillText(String(i + 1), x + cw / 2, y + ch / 2 + 2);
    }
  });
  return { tex, uv(i) { const c = i % COLS, r = Math.floor(i / COLS); return [c * cw / 2048, (c + 1) * cw / 2048, 1 - r * ch / 1024, 1 - (r + 1) * ch / 1024]; } };
}

function buildGym(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9b4c4);
  const cam = new THREE.PerspectiveCamera(40, W / SPLIT, 0.1, 200);
  lights(scene, stage, { amb: 0.65, sun: 1.4, pos: [5, 16, 10], range: 14 });
  const floor = mesh(new THREE.PlaneGeometry(30, 22), M(0xffffff, { map: gymFloorTex(), roughness: 0.45 }), false);
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 壁：腰板・上の壁・高い窓
  const wallLow = M(0xb98d5e, { roughness: 0.7 }), wallUp = M(0xe8e2d6, { roughness: 0.9 });
  const box = (w, h, d, m, x, y, z) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, false); b.position.set(x, y, z); scene.add(b); return b; };
  box(30, 2.5, 0.3, wallLow, 0, 1.25, -9); box(30, 8, 0.3, wallUp, 0, 6.5, -9);
  for (const sx of [-1, 1]) { box(0.3, 2.5, 22, wallLow, sx * 15, 1.25, 0); box(0.3, 8, 22, wallUp, sx * 15, 6.5, 0); }
  const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfe8ff).multiplyScalar(1.1) });
  for (let k = 0; k < 6; k++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.6), winM); w.position.set(-11.5 + k * 4.6, 8.2, -8.84); scene.add(w); }
  // ゴール
  const bb = box(3.0, 1.9, 0.1, M(0xffffff, { roughness: 0.3 }), 0, 5.6, -8.4);
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), new THREE.MeshBasicMaterial({ color: 0xe8572a, wireframe: false })); inner.position.set(0, 5.35, -8.34); scene.add(inner);
  const inner2 = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.65), new THREE.MeshBasicMaterial({ color: 0xffffff })); inner2.position.set(0, 5.35, -8.33); scene.add(inner2);
  const ring = mesh(new THREE.TorusGeometry(0.45, 0.04, 8, 32), M(0xe8572a)); ring.rotation.x = Math.PI / 2; ring.position.set(0, 4.9, -7.85); scene.add(ring);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.3, 0.6, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })); net.position.set(0, 4.6, -7.85); scene.add(net);

  // 顧客
  const crowd = makeCrowd(N, 28); scene.add(crowd.g);
  const atlas = makeTagAtlas(), tagM = new THREE.MeshBasicMaterial({ map: atlas.tex, transparent: true });
  const tags = [];
  for (let i = 0; i < N - 1; i++) {
    const geo = new THREE.PlaneGeometry(0.6, 0.4), [u0, u1, v0, v1] = atlas.uv(i);
    geo.attributes.uv.array.set([u0, v0, u1, v0, u0, v1, u1, v1]);
    const m = new THREE.Mesh(geo, tagM); scene.add(m); tags.push(m);
  }
  // test_user
  const tu = makeFigure({ shirt: 0x8a8f98, standing: true }); tu.g.scale.setScalar(0.74); tu.g.position.copy(seatPos(N - 1)); scene.add(tu.g);
  const tuTag = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.57), new THREE.MeshBasicMaterial({ map: canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 22); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#111'; g.font = `bold 78px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('test_user', w / 2, h / 2 + 4);
  }), transparent: true }));
  scene.add(tuTag);
  // 白い煙
  const PUFF = 3, smoke = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), M(0xffffff, { roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.3 }), N * PUFF);
  smoke.frustumCulled = false; scene.add(smoke);
  const sr = rng(77), puffs = [];
  for (let i = 0; i < N * PUFF; i++) puffs.push({ x: (sr() - 0.5) * 0.6, z: (sr() - 0.5) * 0.6, y: 0.8 + sr() * 0.9, s: 0.25 + sr() * 0.15, d: sr() * 0.08 });

  const Q = new THREE.Quaternion(), P = V3(), Mx = new THREE.Matrix4(), S1 = V3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const CAM0 = V3(0, 26, 20.5), LOOK0 = V3(0, 0, -1.6), CAM1 = seatPos(N - 1).add(V3(0, 3.4, 9.6)), LOOK1 = seatPos(N - 1).add(V3(0, 3.2, 0));
  function update(t) {
    // カメラ
    const near = sstep(T.del0, T.stop, t), zk = sstep(T.zoom0, T.zoom1, t);
    const c0 = CAM0.clone().lerp(LOOK0, 0.05 * sstep(0, T.del0, t) + 0.06 * near);
    cam.position.copy(c0).lerp(CAM1, zk); cam.lookAt(LOOK0.clone().lerp(LOOK1, zk)); cam.updateMatrixWorld();
    // 顧客
    for (let i = 0; i < N; i++) {
      const base = seatPos(i), tau = t - TL.delTime(i);
      let s = 1, hop = 0;
      if (i === N - 1) s = 0;
      else if (tau >= 0) { const u = tau / 0.25; s = u >= 1 ? 0 : 1 - u * u; hop = 0.5 * Math.sin(Math.PI * Math.min(u, 1)); }
      P.set(base.x, HALF + hop, base.z); crowd.set(i, P, Q, s);
      if (i < N - 1) { const tg = tags[i]; tg.position.set(base.x, 2.75 + hop, base.z); tg.quaternion.copy(cam.quaternion); tg.scale.setScalar(Math.max(0.0001, s)); }
      for (let k = 0; k < PUFF; k++) {
        const p = puffs[i * PUFF + k], u = (tau - p.d) / 0.5;
        if (i === N - 1 || u < 0 || u >= 1) { smoke.setMatrixAt(i * PUFF + k, ZERO); continue; }
        const r = p.s * Math.sin(Math.PI * u) * (0.6 + 0.6 * u);
        Mx.compose(P.set(base.x + p.x * (1 + u), p.y + 0.6 * u, base.z + p.z * (1 + u)), Q, S1.set(r, r, r)); smoke.setMatrixAt(i * PUFF + k, Mx);
      }
    }
    crowd.flush(); smoke.instanceMatrix.needsUpdate = true;
    // test_user
    tuTag.position.copy(seatPos(N - 1)).setY(2.95); tuTag.quaternion.copy(cam.quaternion);
    const wave = t >= T.zoom1 && t < T.wave1 ? sstep(T.zoom1, T.zoom1 + 0.2, t) * (1 - sstep(T.wave1 - 0.2, T.wave1, t)) : 0;
    tu.armR.rotation.z = lerp(0, 2.6 + 0.35 * Math.sin(TAU * 2 * t), wave);
    tu.mouth.scale.set(1.8, 0.6, 0.4);
  }
  return { scene, cam, update };
}

// ============ モニターの画面 ============
const CW = 1280, CH = 800;
function screenLines(t) {
  const L = [];
  for (const c of TL.CMDS) {
    const n = TL.typed(c, t); if (n < 0) break;
    const segs = [{ s: '> ', col: '#7ee787' }];
    [...c.text].slice(0, n).forEach((ch, k) => segs.push({ s: ch, col: c.bad.includes(k) ? '#ff4d4f' : '#ffffff', bad: c.bad.includes(k) }));
    const active = t < c.enter;
    L.push({ segs, cursor: active });
    if (!active) L.push({ segs: [{ s: c.res, col: c.col }], cursor: false, res: true });
  }
  if (!L.length) L.push({ segs: [{ s: '> ', col: '#7ee787' }], cursor: true });
  return L.slice(-4);
}
function drawScreen(g, t) {
  g.textBaseline = 'middle';
  if (t >= T.backup) {
    g.fillStyle = '#0d1117'; g.fillRect(0, 0, CW, CH);
    g.fillStyle = '#c62828'; g.fillRect(0, 0, CW, 96);
    g.fillStyle = '#ffffff'; g.font = `bold 58px ${FONT}`; g.textAlign = 'left'; g.fillText('本番DB', 36, 50);
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = `bold 100px ${FONT}`; g.fillText('最後のバックアップ：', CW / 2, 300);
    g.fillStyle = '#ff4d4f'; g.font = `bold 250px ${FONT}`; g.fillText('3年前', CW / 2, 560);
    return;
  }
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, CW, CH);
  g.fillStyle = '#c62828'; g.fillRect(0, 0, CW, 96);
  g.fillStyle = '#ffffff'; g.font = `bold 58px ${FONT}`; g.textAlign = 'left'; g.fillText('本番DB', 36, 50);
  const lines = screenLines(t);
  let y = 190;
  for (const ln of lines) {
    let x = 40;
    const big = ln.res ? 100 : 96;
    for (const sg of ln.segs) {
      g.font = `bold ${big}px ${MONO}`; const w = g.measureText(sg.s).width;
      if (sg.bad) { g.fillStyle = 'rgba(255,77,79,0.25)'; g.fillRect(x - 2, y - 56, w + 4, 112); g.fillStyle = '#ff4d4f'; g.fillRect(x, y + 52, w, 8); }
      g.fillStyle = sg.col; g.fillText(sg.s, x, y); x += w;
    }
    if (ln.cursor && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = '#e6edf3'; g.fillRect(x + 4, y - 50, 54, 100); }
    y += 158;
  }
}

// ============ 部屋（下） ============
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#b07a4a'; g.fillRect(0, 0, w, h);
  const r = rng(16);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,55,25,${0.1 + 0.2 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
});

function makeMonitor() {
  const g = new THREE.Group();
  const dark = M(0x15171c, { roughness: 0.35, metalness: 0.2 });
  g.add(mesh(new RoundedBoxGeometry(3.9, 2.5, 0.16, 3, 0.05), dark));
  const back = mesh(new RoundedBoxGeometry(2.2, 1.4, 0.3, 3, 0.1), dark); back.position.z = -0.15; g.add(back);
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.66, 2.29), new THREE.MeshBasicMaterial({ map: tex })); scr.position.z = 0.081; g.add(scr);
  const metal = M(0x2a2d33, { metalness: 0.6, roughness: 0.3 });
  const neck = mesh(new THREE.BoxGeometry(0.3, 0.6, 0.14), metal); neck.position.set(0, -1.45, -0.25); g.add(neck);
  const base = mesh(new THREE.CylinderGeometry(0.6, 0.66, 0.06, 40), metal); base.position.set(0, -1.72, -0.25); g.add(base);
  const lamp = new THREE.PointLight(0x9cc4ff, 3, 6, 2); lamp.position.set(0, 0, 1.2); g.add(lamp);
  let key = '';
  return { g, lamp, draw(t) { const k = String(Math.round(t * FPS * 2)); if (k === key) return; key = k; drawScreen(cv.getContext('2d'), t); tex.needsUpdate = true; } };
}

function addHair(fig) {
  const hair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.55), M(0x2a2a2a, { roughness: 0.8 }));
  hair.rotation.x = -0.45; hair.position.y = 0.02; fig.head.add(hair);
}

function buildRoom(stage, gym) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2233);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 200);
  cam.setViewOffset(W, H, 0, -OFF, W, H);
  scene.add(cam);
  lights(scene, stage, { amb: 0.5, sun: 1.3, pos: [4, 10, 8], range: 7 });
  const floor = mesh(new THREE.PlaneGeometry(40, 30), M(0x3a3f4a), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(40, 20), M(0x2a3350), false); wall.position.set(0, 10, -3.5); scene.add(wall);
  // 机
  const deskM = M(0xffffff, { map: woodTex(), roughness: 0.5 });
  const top = mesh(new THREE.BoxGeometry(5.6, 0.12, 2.2), deskM); top.position.y = 1.44; scene.add(top);
  for (const x of [-2.65, 2.65]) for (const z of [-0.95, 0.95]) { const l = mesh(new THREE.BoxGeometry(0.12, 1.38, 0.12), M(0x3a3d42)); l.position.set(x, 0.69, z); scene.add(l); }
  const front = mesh(new THREE.BoxGeometry(5.4, 0.9, 0.06), M(0x8a5a35)); front.position.set(0, 0.95, 1.05); scene.add(front);
  // モニター
  const mon = makeMonitor(); mon.g.position.set(-1.45, 3.2, -0.1); mon.g.rotation.y = 0.3; scene.add(mon.g);
  // キーボード
  const kb = mesh(new RoundedBoxGeometry(1.7, 0.06, 0.55, 2, 0.02), M(0x2a2d33)); kb.position.set(1.5, 1.53, -0.35); scene.add(kb);
  const keyM = M(0xd8dbe0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) { const k = mesh(new THREE.BoxGeometry(0.1, 0.04, 0.1), keyM, false); k.position.set(1.5 - 0.72 + c * 0.13, 1.575, -0.35 - 0.2 + r * 0.13); scene.add(k); }
  // 大きな Enter キー
  const enter = new THREE.Group(); enter.position.set(2.65, 1.5, -0.2); scene.add(enter);
  const ek = mesh(new RoundedBoxGeometry(0.75, 0.24, 0.55, 3, 0.05), M(0xe8e8e8, { roughness: 0.4 })); ek.position.y = 0.12; enter.add(ek);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.46), new THREE.MeshBasicMaterial({ map: canvasTex(256, 180, (g, w, h) => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = `bold 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Enter', w / 2, h / 2);
  }) })); lab.rotation.x = -Math.PI / 2; lab.position.y = 0.245; enter.add(lab);
  const ebase = mesh(new THREE.BoxGeometry(0.85, 0.08, 0.65), M(0x2a2d33)); ebase.position.y = 0.04; enter.add(ebase);
  // コーヒー
  const cup = mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.32, 24), M(0xf4f4f4)); cup.position.set(-2.3, 1.66, 0.5); scene.add(cup);

  // エンジニア（座り）：倒れるときの軸は椅子の後ろ
  const EX = 1.6, EZ = -1.55;
  const pivot = new THREE.Group(); pivot.position.set(EX, 0, EZ - 0.45); scene.add(pivot);
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(0, 0, 0.45); pivot.add(hero.g); addHair(hero);
  hero.stool.children[0].material.color.setHex(0x333333);
  // 立ったエンジニア（電話）
  const st = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(st.g); addHair(st);
  const phone = mesh(new RoundedBoxGeometry(0.14, 0.32, 0.06, 2, 0.02), M(0x111111)); phone.position.set(0, -0.95, 0.08); st.armR.add(phone);
  // 汗
  const NS = 60, sweat = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshStandardMaterial({ color: 0x7fd3ff, emissive: 0x2a7fb0, emissiveIntensity: 0.6, roughness: 0.2 }), NS);
  sweat.frustumCulled = false; scene.add(sweat);
  const wr = rng(5), drops = [];
  for (let i = 0; i < NS; i++) drops.push({ te: T.sweat0 + Math.floor(i / 2) * 0.3 + wr() * 0.08, side: i % 2 ? 1 : -1, vx: 1.0 + 0.6 * wr(), vy: 1.6 + 0.8 * wr(), vz: 0.4 * wr() });

  // 上の板（体育館の絵）
  const rt = new THREE.WebGLRenderTarget(W, SPLIT, { samples: 4, type: THREE.HalfFloatType });
  const D = 1, hh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * D, hw = hh * W / H;
  const yAt = px => hh * (1 - 2 * (px - OFF) / H);
  const yt = yAt(0), yb = yAt(SPLIT);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw * 1.01, yt - yb), new THREE.MeshBasicMaterial({ map: rt.texture, depthTest: false, depthWrite: false }));
  panel.position.set(0, (yt + yb) / 2, -D); panel.renderOrder = 10; cam.add(panel);
  const lineH = 2 * hh * 8 / H;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw * 1.01, lineH), new THREE.MeshBasicMaterial({ color: 0x000000, depthTest: false, depthWrite: false }));
  bar.position.set(0, yb, -D + 0.001); bar.renderOrder = 11; cam.add(bar);

  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S1 = V3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const typing = t => TL.CMDS.some(c => t >= c.t0 && t < c.t1 + 0.05);
  const pressK = t => Math.max(...TL.ENTERS.map(e => bump(t, e, 0.06)));
  function update(t) {
    // 体育館を描いて板に貼る
    gym.update(t);
    const r = stage.renderer, prev = r.getRenderTarget(), ac = r.autoClear;
    r.autoClear = true; r.setRenderTarget(rt); r.render(gym.scene, gym.cam); r.setRenderTarget(prev); r.autoClear = ac;

    mon.draw(t);
    const press = pressK(t);
    ek.position.y = 0.12 - 0.1 * press; lab.position.y = 0.245 - 0.1 * press;
    const panic = t >= T.shock && t < T.stop, despair = t >= T.backup;
    // 立つ・座る・倒れる
    const standing = t >= T.stand && t < T.sit;
    hero.inner.scale.setScalar(standing ? 0.0001 : 1);
    st.g.scale.setScalar(standing ? 1 : 0.0001);
    const sk = sstep(T.stand, T.stand + 0.35, t);
    st.g.position.set(EX, 0.55 * sk, EZ + 0.2); st.g.rotation.y = -0.3 * sk;
    const fu = clamp((t - T.fall0) / (T.fall1 - T.fall0));
    let fall = 1.35 * fu * fu;
    if (t > T.fall1) fall = 1.35 - 0.12 * Math.abs(Math.sin(TAU * 1.5 * (t - T.fall1))) * Math.exp(-(t - T.fall1) * 5);
    const psi = -0.6 * sstep(T.sit, T.fall0, t);
    pivot.rotation.order = 'YXZ'; pivot.rotation.y = psi; pivot.rotation.x = -fall;
    pivot.position.set(EX - 0.45 * Math.sin(psi), 0, EZ - 0.45 * Math.cos(psi));
    // 腕
    let ar = -0.2, al = -0.2;
    if (typing(t)) { ar = -1.05 + 0.15 * Math.sin(TAU * 7 * t); al = -1.05 - 0.15 * Math.sin(TAU * 7 * t); }
    else if (t >= TL.CMDS[0].t1 && t < T.stop + 0.3) { ar = -1.0 + 0.25 * press; al = -0.9; }
    if (t >= T.sit) { ar = lerp(-0.2, -2.6, sstep(T.fall0, T.fall1, t)); al = ar; }
    hero.armR.rotation.x = ar; hero.armL.rotation.x = al;
    hero.inner.position.y = t >= T.stop && t < T.stop + 0.8 ? 0.12 * Math.abs(Math.sin(TAU * 2.5 * (t - T.stop))) : 0;
    // 顔
    hero.head.rotation.y = t < T.shock || t >= T.stop ? -0.35 : -0.15 + 0.08 * Math.sin(TAU * 3 * t);
    const eye = despair ? [1.2, 0.2] : panic ? [1.8, 1.8] : [1, 1];
    hero.eyes.forEach(e => e.scale.set(eye[0], eye[1], 1));
    if (despair) hero.mouth.scale.set(1.6, 0.25, 0.4);
    else if (panic) hero.mouth.scale.set(1.2, 2.0, 0.4);
    else hero.mouth.scale.set(2.4, 0.9, 0.4);
    st.eyes.forEach(e => e.scale.set(t >= T.backup ? 1.2 : 1, t >= T.backup ? 0.2 : 1, 1));
    st.mouth.scale.set(1.2, t >= T.backup ? 0.25 : 1.2, 0.4);
    // 電話：右手を耳へ
    st.armR.rotation.set(-2.5, 0, 0.06); st.armL.rotation.x = -0.1;
    // 汗
    for (let i = 0; i < NS; i++) {
      const d = drops[i], tau = t - d.te;
      if (tau < 0 || tau > 0.6 || d.te > T.stop) { sweat.setMatrixAt(i, ZERO); continue; }
      P.set(EX + d.side * (0.45 + d.vx * tau), 2.85 + d.vy * tau - 5 * tau * tau, EZ + 0.3 + d.vz * tau);
      Mx.compose(P, Q, S1); sweat.setMatrixAt(i, Mx);
    }
    sweat.instanceMatrix.needsUpdate = true;
    // カメラ
    const ck = sstep(T.sit, T.fall0, t);
    const push = 1.6 * sstep(0, T.del0, t);
    cam.position.set(0.3, lerp(5.2, 10.5, ck), lerp(20.5 - push, 18.5, ck)); cam.lookAt(0.3, lerp(2.1, 0.9, ck), lerp(0, -1.2, ck));
  }
  const anchors = { hero: () => st.head.getWorldPosition(V3()).add(V3(-0.6, 0.95, 0)) };
  const samples = t => (t >= T.del0 && t < T.stop + 0.5 ? 6 : t >= T.zoom0 && t < T.zoom1 ? 6 : t >= T.fall0 && t < T.fall1 + 0.5 ? 12 : 3);
  return { scene, cam, update, samples, bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), gym = buildGym(stage), room = buildRoom(stage, gym);
  const pops = [3.8, ...TL.ERRORS, T.stop];
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '本番で<br><b>WHEREを付け忘れた</b>', { to: T.title });
    ui.header(t, '本番でWHEREを付け忘れた');
    if (t >= T.title) {
      let pa = -9; for (const p of pops) if (t >= p) pa = p;
      ui.counter(t, { pill: '残りの顧客', num: String(TL.remaining(t)), unit: '人', popAt: pa });
    }
    ui.bubble(t, [[T.bub0, T.bub1, 'バックアップは？']], room.anchors.hero(), room.cam);
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
