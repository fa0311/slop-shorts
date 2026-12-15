// 061 インデントが1個ずれた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import { FPS, DUR, T, CUTS } from './timeline.js';

export const meta = { title: 'インデントが1個ずれた', duration: DUR, fps: FPS };
const FONT = '"Noto Sans CJK JP"', MONO = '"DejaVu Sans Mono", "Noto Sans CJK JP"';

// ============ 共通 ============
const add = (scene, o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); scene.add(o); return o; };
const boxM = (w, h, d, m, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), m, sh);
const ghostM = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });
// ずれの動き：t0 から 0.25秒で 0→1、少し行きすぎて戻る
const snap = (t, t0) => sstep(t0, t0 + 0.25, t) + 0.12 * bump(t, t0 + 0.22, 0.07);
function liveTex(w, h) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { g: cv.getContext('2d'), tex };
}
const labelTex = (txt, col = '#1b1f27', size = 170, w = 256, h = 256, bg = null) => canvasTex(w, h, (g) => {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  g.fillStyle = col; g.font = `bold ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + size * 0.06);
});
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#c99a68'; g.fillRect(0, 0, w, h);
  const r = rng(16);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(110,70,35,${0.08 + 0.15 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
}, [3, 1]);
function addHair(fig, col = 0x2a2a2a) {
  const hair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.55), M(col, { roughness: 0.8 }));
  hair.rotation.x = -0.45; hair.position.y = 0.02; fig.head.add(hair);
}
function makeCamPath(cam, keys) {
  return t => {
    let k = 0; while (k < keys.length - 2 && t >= keys[k + 1][0]) k++;
    const [ta, pa, la, fa] = keys[k], [tb, pb, lb, fb] = keys[k + 1];
    const u = sstep(ta, tb, t);
    cam.position.copy(pa).lerp(pb, u); cam.lookAt(la.clone().lerp(lb, u)); cam.fov = lerp(fa, fb, u); cam.updateProjectionMatrix();
  };
}

// ============ 1. モニター（設定ファイル） ============
const EW = 1000, EH = 920, X0 = 120, LY = [205, 355, 505, 655, 805];
const LINES = [['server', ''], ['port', '80'], ['name', 'web'], ['host', 'city'], ['mode', 'live']];
function drawEditor(g, t) {
  const second = t >= T.mon2;
  g.clearRect(0, 0, EW, EH);
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, EW, EH);
  g.fillStyle = '#21262d'; g.fillRect(0, 0, EW, 92);
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(42 + i * 44, 46, 14, 0, TAU); g.fill(); });
  g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = `bold 46px ${MONO}`; g.fillStyle = '#e6edf3'; g.fillText('config.yaml', 190, 48);
  const dirty = (t >= T.space && t < T.save) || (second && t >= T.del && t < T.del + 0.45);
  const saved = (!second && t >= T.save) || (second && t >= T.del + 0.45);
  if (dirty) { g.fillStyle = '#e6edf3'; g.beginPath(); g.arc(530, 48, 13, 0, TAU); g.fill(); }
  if (saved) { g.fillStyle = '#3fb950'; g.fillText('✓ saved', 760, 48); }
  g.font = `bold 92px ${MONO}`;
  const cw = g.measureText('M').width;
  // 字下げの量
  const lead4 = second ? 3 : 2 + sstep(T.space, T.space + 0.12, t);
  const lead2 = second ? 2 - sstep(T.del, T.del + 0.12, t) : 2;
  LINES.forEach(([k, v], i) => {
    const y = LY[i];
    g.font = `bold 54px ${MONO}`; g.fillStyle = '#6e7681'; g.textAlign = 'right'; g.fillText(String(i + 1), 78, y); g.textAlign = 'left';
    g.font = `bold 92px ${MONO}`;
    const lead = i === 0 ? 0 : i === 3 ? lead4 : i === 1 ? lead2 : 2;
    // スペースをうすい点で見せる
    g.fillStyle = '#3b4452';
    for (let s = 0; s < Math.round(lead); s++) { g.beginPath(); g.arc(X0 + (s + 0.5) * cw, y + 4, 7, 0, TAU); g.fill(); }
    let x = X0 + lead * cw;
    g.fillStyle = '#7ee787'; g.fillText(k, x, y); x += g.measureText(k).width;
    g.fillStyle = '#e6edf3'; g.fillText(':', x, y); x += cw * 2;
    if (v) { g.fillStyle = '#79c0ff'; g.fillText(v, x, y); }
  });
  // 4行目の余分なスペース（赤く光る）
  if (t >= T.space) {
    const tau = t - T.space, s = 1 + 0.6 * Math.exp(-tau * 9);
    const a = 0.75 + 0.25 * Math.sin(TAU * 1.6 * tau);
    g.save(); g.translate(X0 + 2.5 * cw, LY[3] + 2); g.scale(s, s);
    g.shadowColor = '#ff2a2a'; g.shadowBlur = 40;
    g.fillStyle = `rgba(255,50,50,${0.55 * a})`; g.fillRect(-cw / 2, -58, cw, 116);
    g.strokeStyle = '#ff3b3b'; g.lineWidth = 9; g.strokeRect(-cw / 2, -58, cw, 116);
    g.restore();
  }
  // 2行目で消したところ（赤い点線の枠）
  if (second && t >= T.del) {
    const tau = t - T.del, s = 1 + 0.6 * Math.exp(-tau * 9);
    g.save(); g.translate(X0 + 1.5 * cw, LY[1] + 2); g.scale(s, s);
    g.setLineDash([16, 10]); g.strokeStyle = '#ff6b6b'; g.lineWidth = 7; g.strokeRect(-cw / 2, -58, cw, 116);
    g.restore();
  }
  // カーソル
  if (Math.floor(t * 2.5) % 2 === 0) {
    g.fillStyle = '#e6edf3';
    if (!second) g.fillRect(X0 + lead4 * cw - 4, LY[3] - 52, 8, 104);
    else g.fillRect(X0 + lead2 * cw - 4, LY[1] - 52, 8, 104);
  }
}

function buildDesk(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2f3850);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.7, sun: 1.4, pos: [5, 10, 9], range: 8 });
  const lamp = new THREE.PointLight(0xffd9a0, 18, 12); lamp.position.set(-3, 5.5, 2.5); scene.add(lamp);
  const DESK = 1.5;
  // 壁・棚・ポスター
  add(scene, boxM(30, 16, 0.3, M(0x3a4560, { roughness: 0.9 }), false), 0, 7, -1.2);
  add(scene, boxM(2.6, 3.4, 0.1, M(0xffffff, { map: canvasTex(256, 336, (g, w, h) => {
    g.fillStyle = '#f2c14e'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4572e'; g.beginPath(); g.arc(w / 2, h * 0.42, 80, 0, TAU); g.fill();
    g.fillStyle = '#1b1f27'; g.fillRect(30, h - 70, w - 60, 18); g.fillRect(30, h - 40, w - 110, 14);
  }) }), false), -3.6, 6.6, -1.0);
  add(scene, boxM(3.0, 0.15, 0.9, M(0x8a6a4a)), 3.6, 6.2, -0.7);
  for (let i = 0; i < 6; i++) add(scene, boxM(0.32, 0.9 + 0.2 * (i % 3), 0.7, M([0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xff6fa8][i])), 2.6 + i * 0.38, 6.75 + 0.1 * (i % 3), -0.7);
  // 机
  add(scene, boxM(12, 0.14, 4.5, M(0xffffff, { map: woodTex(), roughness: 0.55 })), 0, DESK - 0.07, 1.0);
  add(scene, boxM(12, DESK, 0.1, M(0x5a4636)), 0, DESK / 2, 3.2);
  add(scene, new THREE.Mesh(new THREE.PlaneGeometry(40, 30), M(0x3b3f4a)), 0, 0, 0).rotation.x = -Math.PI / 2;
  // モニター
  const SCY = 3.45;
  const ed = liveTex(EW, EH);
  const dark = M(0x15171c, { roughness: 0.35, metalness: 0.2 });
  add(scene, mesh(new RoundedBoxGeometry(3.22, 2.98, 0.14, 3, 0.05), dark), 0, SCY, 0);
  add(scene, new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.76), new THREE.MeshBasicMaterial({ map: ed.tex })), 0, SCY, 0.075);
  const metal = M(0x2a2d33, { metalness: 0.6, roughness: 0.3 });
  add(scene, boxM(0.28, 0.6, 0.12, metal), 0, DESK + 0.3, -0.15);
  add(scene, mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.05, 32), metal), 0, DESK + 0.03, -0.15);
  // キーボード・マグ
  add(scene, mesh(new RoundedBoxGeometry(2.0, 0.08, 0.7, 2, 0.03), M(0x2a2d33)), 0.2, DESK + 0.04, 1.4);
  add(scene, mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.42, 24), M(0xf4f4f4)), -2.4, DESK + 0.21, 1.3);
  // エンジニア
  const eng = makeFigure({ shirt: 0x2f7df6 }); eng.stool.children[0].material = M(0x333a44); addHair(eng);
  eng.g.position.set(1.25, 0, 4.0); scene.add(eng.g);
  const camPath = makeCamPath(cam, [
    [0, V3(0.35, 3.55, 8.6), V3(0, 3.5, 0), 40],
    [T.kb, V3(0.3, 3.5, 8.2), V3(0, 3.5, 0), 40],
    [T.mon2, V3(0.35, 3.55, 8.6), V3(0, 3.5, 0), 40],
    [T.turn0, V3(0.35, 3.55, 8.6), V3(0, 3.5, 0), 40],
    [T.turn0 + 0.5, V3(1.2, 3.3, 8.4), V3(0.6, 3.1, 0), 40],
    [T.city2, V3(1.2, 3.3, 8.0), V3(0.6, 3.1, 0), 40],
  ]);
  let key = '';
  function update(t) {
    camPath(t);
    const k = String(Math.round(t * FPS * 2)); if (k !== key) { key = k; drawEditor(ed.g, t); ed.tex.needsUpdate = true; }
    const second = t >= T.mon2;
    const typeAt = second ? T.del : T.space;
    // 打つ手
    const tap = bump(t, typeAt, 0.08) + (second ? 0 : bump(t, T.save, 0.08));
    const typing = Math.abs(t - typeAt) < 0.6 || (!second && Math.abs(t - T.save) < 0.4);
    eng.armR.rotation.x = typing ? -1.15 + 0.25 * tap : -0.3; eng.armL.rotation.x = typing ? -1.0 : -0.3;
    // 振り向き（2回目だけ）
    const turn = second ? sstep(T.turn0, T.turn0 + 0.35, t) : 0;
    eng.g.rotation.y = Math.PI - 2.5 * turn;
    eng.head.rotation.y = second && t >= T.shock ? -0.35 * sstep(T.shock, T.shock + 0.2, t) : 0;
    if (second && t >= T.shock) { eng.eyes.forEach(e => e.scale.set(1.7, 1.7, 1)); eng.mouth.scale.set(1.3, 2.2, 0.4); }
    else if (turn > 0) { eng.eyes.forEach(e => e.scale.set(1.2, 0.25, 1)); eng.mouth.scale.set(2.6, 0.9, 0.4); }
    else { eng.eyes.forEach(e => e.scale.set(1, 1, 1)); eng.mouth.scale.set(1, 0.5, 0.4); }
    eng.inner.position.y = second && t >= T.shock ? 0.12 * sstep(T.shock, T.shock + 0.15, t) : 0;
  }
  return { scene, cam, update, samples: t => (Math.abs(t - T.turn0 - 0.2) < 0.3 ? 8 : 4), bloom: () => 0.35 };
}

// ============ 2. キーボード ============
const ROWS = ['QWERTY', 'ASDFGH', 'ZXCVBN'], ROWOFF = [0, 0.3, 0.65], KS = 1.0;
const keyPos = (r, c) => V3(c * KS + ROWOFF[r] - 2.8, 0, (r - 1) * KS);
const PRESS = [[0, 1], [0, 2], [2, 4]]; // 狙う字 W E B（行・列）。実際に沈むのは右隣
function buildKeyboard(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a4560);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [3, 12, 7], range: 9 });
  add(scene, new THREE.Mesh(new THREE.PlaneGeometry(40, 30), M(0xffffff, { map: woodTex(), roughness: 0.6 })), 0, -0.3, 0).rotation.x = -Math.PI / 2;
  // ケース
  add(scene, mesh(new RoundedBoxGeometry(6.9, 0.45, 3.7, 3, 0.15), M(0x2a2d33, { roughness: 0.5 })), 0.05, -0.1, 0);
  const keyG = new RoundedBoxGeometry(0.88, 0.34, 0.88, 3, 0.1);
  const keys = [], labels = [], ghosts = [];
  ROWS.forEach((row, r) => [...row].forEach((ch, c) => {
    const p = keyPos(r, c);
    const k = add(scene, mesh(keyG, M(0xeef0f3, { roughness: 0.45, emissive: 0xffd02a, emissiveIntensity: 0 })), p.x, 0.3, p.z);
    keys.push({ r, c, k });
    const tex = labelTex(ch);
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    lb.rotation.x = -Math.PI / 2; lb.renderOrder = 3; scene.add(lb); labels.push({ r, c, lb, p });
    const gh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
    gh.rotation.x = -Math.PI / 2; gh.position.set(p.x, 0.475, p.z); gh.renderOrder = 2; scene.add(gh); ghosts.push(gh);
  }));
  // 指
  const finger = add(scene, mesh(new THREE.CapsuleGeometry(0.2, 2.6, 8, 16), M(0xffd9b3, { roughness: 0.7 })), 0, 3, 0);
  // 上の画面（打った字）
  const scr = liveTex(1000, 420);
  add(scene, mesh(new RoundedBoxGeometry(7.0, 3.1, 0.2, 3, 0.08), M(0x15171c, { roughness: 0.35 })), 0.1, 2.2, -3.6);
  add(scene, new THREE.Mesh(new THREE.PlaneGeometry(6.7, 2.81), new THREE.MeshBasicMaterial({ map: scr.tex })), 0.1, 2.2, -3.49);
  const OUT = PRESS.map(([r, c]) => ROWS[r][c + 1]);
  let key = '';
  function drawScreen(t) {
    const g = scr.g; g.fillStyle = '#0d1117'; g.fillRect(0, 0, 1000, 420);
    const n = T.keys.filter(k => t >= k + 0.12).length;
    g.font = `bold 230px ${MONO}`; g.textBaseline = 'middle'; g.textAlign = 'left';
    const cw = g.measureText('M').width, x0 = 500 - 1.5 * cw;
    g.fillStyle = '#e6edf3'; g.fillText(OUT.slice(0, n).join(''), x0, 225);
    if (Math.floor(t * 2.5) % 2 === 0) g.fillRect(x0 + n * cw + 6, 110, 18, 230);
  }
  const camPath = makeCamPath(cam, [
    [T.kb, V3(0.3, 12.5, 10.5), V3(0.3, 1.0, -2.0), 42],
    [T.elev, V3(0.3, 12.0, 10.0), V3(0.3, 1.0, -2.0), 42],
  ]);
  function update(t) {
    camPath(t);
    const k = String(Math.round(t * FPS)); if (k !== key) { key = k; drawScreen(t); scr.tex.needsUpdate = true; }
    const s = snap(t, T.kbShift);
    labels.forEach(({ lb, p }, i) => { lb.position.set(p.x + s * KS, 0.48 + 0.6 * bump(t, T.kbShift + 0.12, 0.12), p.z); });
    ghosts.forEach(gh => { gh.material.opacity = 0.22 * sstep(T.kbShift, T.kbShift + 0.3, t); });
    keys.forEach(o => { o.k.position.y = 0.3; o.k.material.emissiveIntensity = 0; });
    // 指：狙った字の上（＝右隣のキー）へ動いて押す
    let fx = 3.6, fz = 2.4, fy = 4.0;
    T.keys.forEach((tk, i) => {
      const [r, c] = PRESS[i], p = keyPos(r, c + 1);
      const d = bump(t, tk, 0.1);
      const kk = keys.find(o => o.r === r && o.c === c + 1);
      kk.k.position.y -= 0.14 * d; kk.k.material.emissiveIntensity = 0.7 * Math.exp(-Math.max(0, t - tk) * 4) * (t >= tk - 0.05 ? 1 : 0);
    });
    // 指の位置は押す予定のキーの間をなめらかに移る
    const tgt = T.keys.map((tk, i) => { const [r, c] = PRESS[i]; return [tk, keyPos(r, c + 1)]; });
    if (t >= T.kbShift + 0.3) {
      let a = tgt[0][1], b = tgt[0][1], u = 0;
      for (let i = 0; i < tgt.length - 1; i++) if (t >= tgt[i][0]) { a = tgt[i][1]; b = tgt[i + 1][1]; u = sstep(tgt[i][0] + 0.15, tgt[i + 1][0] - 0.1, t); }
      const p = a.clone().lerp(b, u);
      const enter = sstep(T.kbShift + 0.3, T.keys[0] - 0.2, t);
      fx = lerp(3.6, p.x, enter); fz = lerp(2.4, p.z + 0.25, enter);
      fy = 0.48 + 1.4 + 0.9 * (1 - Math.max(...T.keys.map(tk => bump(t, tk, 0.1)))) + 2.0 * (1 - enter);
    }
    finger.position.set(fx, fy, fz); finger.rotation.x = 0.35;
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.3 };
}

// ============ 3. エレベーター ============
const FH = 4.2;
const floorY = i => i * FH;
function buildElevator(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fb6e0);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  const sun = lights(scene, stage, { amb: 0.75, sun: 1.3, pos: [4, 30, 14], range: 16 }); sun.target.position.set(0, 10, 0); scene.add(sun.target);
  const wallCols = [0xf1e3c8, 0xd6e6f2, 0xf3d6d6, 0xdcefd8, 0xe9ddf3];
  for (let i = 0; i < 5; i++) {
    const y = floorY(i);
    add(scene, boxM(14, 0.35, 4.4, M(0x9aa1ab)), 0, y - 0.175, 0);
    add(scene, boxM(14, FH, 0.2, M(wallCols[i], { roughness: 0.9 }), false), 0, y + FH / 2, -2.1);
    // 階の札
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.2), new THREE.MeshBasicMaterial({ map: labelTex(`${i + 1}F`, '#ffffff', 150, 340, 240, '#1f2937') }));
    add(scene, lb, -3.0, y + 2.6, -1.95);
  }
  add(scene, boxM(14, 0.35, 4.4, M(0x9aa1ab)), 0, floorY(5) - 0.175, 0);
  add(scene, boxM(40, 2, 10, M(0x6b7280)), 0, -1.35, 0);
  // 昇降路の壁（左右の柱）
  for (const x of [-1.85, 1.85]) add(scene, boxM(0.2, FH * 5, 0.4, M(0x6b7280)), x, FH * 2.5, -1.6);
  add(scene, boxM(3.5, FH * 5, 0.15, M(0x4b5563), false), 0, FH * 2.5, -1.95);
  // 右の乗り場の扉の枠
  for (let i = 0; i < 5; i++) add(scene, boxM(0.25, 3.9, 2.0, M(0xb8bec7)), 1.95, floorY(i) + 1.95, 0);
  // かご
  const car = new THREE.Group(); scene.add(car);
  const cw = M(0xf2f2f2, { roughness: 0.4 }), cm = M(0xc6ccd4, { metalness: 0.5, roughness: 0.3 });
  add(car, boxM(3.3, 0.2, 3.2, cm), 0, 0.1, 0);
  add(car, boxM(3.3, 0.2, 3.2, cm), 0, 3.9, 0);
  add(car, boxM(3.3, 3.8, 0.12, cw), 0, 2.0, -1.55);
  add(car, boxM(0.12, 3.8, 3.2, cw), -1.6, 2.0, 0);
  const doors = [add(car, boxM(0.1, 3.6, 1.5, cm), 1.6, 1.95, -0.75), add(car, boxM(0.1, 3.6, 1.5, cm), 1.6, 1.95, 0.75)];
  // ボタン盤
  add(car, boxM(0.7, 1.9, 0.06, M(0x2b2f3a)), -1.05, 2.1, -1.47);
  const btns = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ map: labelTex(String(i + 1), '#1b1f27', 190, 256, 256, '#e5e7eb') }));
    add(car, b, -1.05, 1.38 + i * 0.36, -1.43); btns.push(b);
  }
  const lit = new THREE.Mesh(new THREE.CircleGeometry(0.2, 24), new THREE.MeshBasicMaterial({ map: labelTex('3', '#ffffff', 190, 256, 256, '#ff8a00'), transparent: true, opacity: 0 }));
  add(car, lit, -1.05, 1.38 + 2 * 0.36, -1.42);
  // 乗っている人
  const people = [0x2f7df6, 0xe5484d, 0x22b573].map((c, i) => {
    const f = makeFigure({ shirt: c, standing: true }); f.g.scale.setScalar(0.85); addHair(f, i === 1 ? 0x6b3b1e : 0x2a2a2a);
    scene.add(f.g); return f;
  });
  const START = [[-0.25, 0.3], [0.45, -0.5], [0.85, 0.7]];
  // 3階のうすい影
  const ghost = new THREE.Group(); scene.add(ghost); ghost.position.set(0, floorY(2), 0);
  const gm = ghostM(0xffffff, 0.0);
  add(ghost, new THREE.Mesh(new THREE.BoxGeometry(3.3, 4.0, 3.2), gm), 0, 2.0, 0);
  const ge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.3, 4.0, 3.2)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  add(ghost, ge, 0, 2.0, 0);
  const carY = t => floorY(3) * sstep(T.rise0, T.rise1, t) - 0.12 * Math.sin(TAU * 2.5 * Math.max(0, t - T.rise1)) * Math.exp(-Math.max(0, t - T.rise1) * 6) * (t > T.rise1 ? 1 : 0);
  function update(t) {
    const y = carY(t);
    car.position.y = y;
    const cy = Math.max(4.6, y + 0.6) + 0.15 * (t - T.elev);
    cam.position.set(1.2, cy + 0.8, 18.5); cam.lookAt(0.3, cy, 0); cam.updateProjectionMatrix();
    const pressed = t >= T.press;
    lit.material.opacity = pressed ? 1 : 0;
    const op = sstep(T.rise0 + 0.55, T.rise0 + 0.9, t);
    gm.opacity = 0.3 * op; ge.material.opacity = 0.9 * op;
    const dk = sstep(T.door, T.door + 0.4, t);
    doors[0].position.z = -0.75 - 1.4 * dk; doors[1].position.z = 0.75 + 1.4 * dk;
    doors.forEach(d => { d.scale.y = 1; });
    people.forEach((f, i) => {
      const [sx, sz] = START[i];
      const w0 = T.walk0 + 0.2 * i, w = sstep(w0, w0 + 0.7, t);
      const x = lerp(sx, 3.2 + 1.0 * i, w), z = lerp(sz, 0.6 - 0.5 * i, w * 0.5);
      const walking = t > w0 && t < w0 + 0.7;
      f.g.position.set(x, y + 0.2 + (walking ? 0.1 * Math.abs(Math.sin(TAU * 2 * t)) : 0), z);
      f.g.rotation.y = walking || w >= 1 ? Math.PI / 2 : (i === 0 ? -0.3 : 0.2);
      if (i === 0) { const reach = bump(t, T.press, 0.25); f.g.rotation.y = walking || w >= 1 ? Math.PI / 2 : lerp(0.2, -0.9, sstep(T.press - 0.4, T.press - 0.15, t) * (1 - sstep(T.press + 0.3, T.press + 0.6, t))); f.armL.rotation.x = -1.3 * reach; }
      const surprised = t >= T.rise1 + 0.2;
      f.eyes.forEach(e => e.scale.setScalar(surprised ? 1.5 : 1)); f.mouth.scale.set(1, surprised ? 1.8 : 0.5, 0.4);
    });
  }
  return { scene, cam, update, samples: t => (t > T.rise0 && t < T.rise1 + 0.3 ? 10 : 4), bloom: () => 0.2 };
}

// ============ 4. 駅 ============
const DOORX = [-7.5, -2.5, 2.5, 7.5], OFF = 1.6;
function buildStation(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa9c9ea);
  const cam = new THREE.PerspectiveCamera(48, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [8, 18, 12], range: 16 }); scene.add(sun.target);
  // ホーム
  add(scene, boxM(70, 1.4, 9, M(0x8d9096, { roughness: 0.9 })), 0, -0.7, 4.5);
  add(scene, boxM(70, 0.02, 0.5, M(0xf2c230)), 0, 0.01, 0.9);
  add(scene, boxM(70, 0.03, 0.15, M(0xffffff)), 0, 0.01, 0.15);
  // 線路
  add(scene, boxM(70, 0.4, 6, M(0x5b5048)), 0, -1.6, -2.4);
  for (const z of [-1.2, -3.6]) add(scene, boxM(70, 0.16, 0.14, M(0x9ca3af, { metalness: 0.7, roughness: 0.3 })), 0, -1.32, z);
  // 向こうの壁と屋根の柱
  add(scene, boxM(70, 8, 0.4, M(0xd7cfc2)), 0, 2.5, -6);
  // 乗車位置の印
  const markTex = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#16a34a'; g.beginPath(); g.moveTo(w / 2, 40); g.lineTo(w - 50, 150); g.lineTo(50, 150); g.closePath(); g.fill(); g.fillRect(w / 2 - 30, 140, 60, 80); });
  DOORX.forEach(x => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.4), new THREE.MeshStandardMaterial({ map: markTex })); m.rotation.x = -Math.PI / 2; add(scene, m, x, 0.02, 1.9); });
  // 電車
  const train = new THREE.Group(); scene.add(train);
  const body = M(0xd9dde2, { metalness: 0.5, roughness: 0.35 });
  const doorsL = [], doorsR = [];
  for (let car = 0; car < 3; car++) {
    const cx = car * 22.4;
    add(train, mesh(new RoundedBoxGeometry(22, 3.9, 3.0, 3, 0.25), body), cx, 0.95, -2.4);
    add(train, boxM(22.02, 0.35, 3.02, M(0x2fa84f)), cx, 0.2, -2.4);
    add(train, boxM(22.02, 0.9, 3.02, M(0x1f2a36, { roughness: 0.2 })), cx, 1.95, -2.4);
    if (car === 0) add(train, boxM(0.2, 3.0, 2.6, M(0x1f2a36)), cx - 11.05, 1.6, -2.4);
    DOORX.forEach(x => {
      add(train, boxM(1.7, 3.1, 0.08, M(0x2b2f3a)), cx + x, 0.75, -0.88);
      const a = add(train, boxM(0.8, 3.0, 0.1, M(0xc3c8cf, { metalness: 0.5, roughness: 0.3 })), cx + x - 0.4, 0.75, -0.82);
      const b = add(train, boxM(0.8, 3.0, 0.1, M(0xc3c8cf, { metalness: 0.5, roughness: 0.3 })), cx + x + 0.4, 0.75, -0.82);
      for (const d of [a, b]) add(d, boxM(0.5, 0.9, 0.04, M(0x1f2a36, { roughness: 0.2 })), 0, 0.7, 0.05);
      doorsL.push([a, x - 0.4]); doorsR.push([b, x + 0.4]);
    });
  }
  // 本当なら止まるはずのドアの影
  const gdm = ghostM(0x10141c, 0), gfm = ghostM(0xffd400, 0);
  DOORX.forEach(x => {
    add(scene, new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.0), gdm), x, 0.75, -0.74);
    for (const [w, h, dx, dy] of [[1.7, 0.1, 0, 1.5], [1.7, 0.1, 0, -1.5], [0.1, 3.1, -0.8, 0], [0.1, 3.1, 0.8, 0]]) add(scene, new THREE.Mesh(new THREE.PlaneGeometry(w, h), gfm), x + dx, 0.75 + dy, -0.72);
  });
  // 並ぶ人
  const shirts = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0x14b8a6, 0xff6fa8, 0x64748b, 0xf97316, 0x0ea5e9, 0x84cc16, 0xef4444];
  const crowd = [], feet = [];
  const fm = ghostM(0x000000, 0);
  DOORX.forEach((x, q) => [0, 1, 2].forEach(j => {
    const f = makeFigure({ shirt: shirts[q * 3 + j], standing: true }); addHair(f, (q + j) % 2 ? 0x2a2a2a : 0x5a3a22);
    f.g.scale.setScalar(0.62); f.g.rotation.y = Math.PI; scene.add(f.g);
    crowd.push({ f, x, z: 2.0 + j * 1.15, i: q * 3 + j });
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), fm); c.rotation.x = -Math.PI / 2; add(scene, c, x, 0.03, 2.0 + j * 1.15);
  }));
  const trainX = t => OFF + 46 * (1 - sstep(T.station, T.arrive1, t)) ** 1.6;
  function update(t) {
    const tx = trainX(t);
    train.position.x = tx;
    const dk = sstep(T.trainDoor, T.trainDoor + 0.4, t);
    doorsL.forEach(([d, x]) => { d.position.x = x - 0.8 * dk; });
    doorsR.forEach(([d, x]) => { d.position.x = x + 0.8 * dk; });
    gdm.opacity = 0.3 * sstep(T.arrive1, T.arrive1 + 0.3, t); gfm.opacity = 0.8 * sstep(T.arrive1, T.arrive1 + 0.3, t);
    fm.opacity = 0.3 * sstep(T.step0, T.step0 + 0.3, t);
    crowd.forEach(({ f, x, z, i }) => {
      const s0 = T.step0 + 0.025 * i, k = sstep(s0, s0 + 0.35, t);
      const moving = t > s0 && t < s0 + 0.35;
      f.g.position.set(x + OFF * k, moving ? 0.12 * Math.sin(Math.PI * (t - s0) / 0.35) : 0, z);
      f.g.rotation.y = Math.PI + (moving ? -0.5 : 0);
      const lookTrain = t > T.arrive1 + 0.2;
      f.head.rotation.y = 0.15 * Math.sin(0.8 * t + i);
      f.eyes.forEach(e => e.scale.setScalar(lookTrain && t < T.step0 ? 1.4 : 1));
    });
    const u = sstep(T.station, T.city, t);
    cam.position.set(3.3, 5.6, lerp(9.8, 9.3, u)); cam.lookAt(3.3, 0.6, -1.2); cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t < T.arrive1 ? 16 : 6), bloom: () => 0.2 };
}

// ============ 5. 街 ============
const LAMPX = [-1.0, 0.0, 1.0], STRIPE = 1.4, WINC = 2.0;
// 街のずれ s(t)：1回目は 0→1（右）、最後は 1→0→-1
function cityShift(t, which) {
  if (t >= T.city2) return 1 - snap(t, T.back) - snap(t, T.left);
  return snap(t, which === 0 ? T.lamp : which === 1 ? T.cross : T.win);
}
function buildCity(stage) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f9ee6'); gr.addColorStop(1, '#cfe5fb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const cam = new THREE.PerspectiveCamera(52, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.75, sun: 1.5, pos: [6, 20, 14], range: 18 }); scene.add(sun.target);
  // 道路と歩道
  add(scene, boxM(80, 0.2, 9, M(0x3d4249, { roughness: 0.95 })), 0, -0.1, -1.5);
  add(scene, boxM(80, 0.4, 8, M(0xb7b0a6)), 0, 0, 7);
  add(scene, boxM(80, 0.4, 8, M(0xb7b0a6)), 0, 0, -10);
  for (let k = -8; k <= 8; k++) add(scene, boxM(2.2, 0.02, 0.18, M(0xf2f2f2)), k * 5 + 8, 0.01, -1.5);
  // 横断歩道（本物と、元の位置のうすい影）
  const stripes = new THREE.Group(); scene.add(stripes);
  const gst = new THREE.Group(); scene.add(gst);
  const sgm = ghostM(0xffffff, 0);
  for (let k = -4; k <= 3; k++) {
    add(stripes, boxM(0.7, 0.03, 8.4, M(0xf5f5f5, { roughness: 0.7 }), false), k * STRIPE + STRIPE / 2, 0.02, -1.5);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 8.4), sgm); gm.rotation.x = -Math.PI / 2; add(gst, gm, k * STRIPE + STRIPE / 2, 0.045, -1.5);
  }
  // 向こうのビル
  const BZ = -12;
  add(scene, boxM(8.4, 26, 4, M(0xe7d6b8, { roughness: 0.85 })), 0, 13, BZ);
  add(scene, boxM(7, 18, 4, M(0x9fb3c8)), -11.5, 9, BZ - 1);
  add(scene, boxM(7, 22, 4, M(0xc8a99a)), 11.5, 11, BZ - 1);
  for (const [bx, bw, bh] of [[-11.5, 7, 18], [11.5, 7, 22]]) for (let r = 0; r < 7; r++) for (let c = 0; c < 3; c++) add(scene, boxM(1.2, 1.4, 0.1, M(0x3b4f66, { roughness: 0.2 }), false), bx - 2 + c * 2, 2.5 + r * 2.6, BZ + 1.05);
  const wins = new THREE.Group(); scene.add(wins);
  const wgm = ghostM(0x6b5a40, 0);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) {
    const x = -3 + c * WINC, y = 3 + r * 2.8;
    const w = add(wins, boxM(1.3, 1.8, 0.25, M(0x2d4a6b, { roughness: 0.15, metalness: 0.3, emissive: 0x18324f, emissiveIntensity: 0.4 })), x, y, BZ + 2.1);
    add(w, boxM(1.5, 0.15, 0.3, M(0xffffff)), 0, -0.95, 0);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.8), wgm); add(scene, g, x, y, BZ + 2.02);
  }
  // 信号機
  const poleM = M(0x9aa3ad, { metalness: 0.5, roughness: 0.4 });
  add(scene, mesh(new THREE.CylinderGeometry(0.16, 0.18, 7.6, 16), poleM), -3.8, 3.8, 3.4);
  const arm = add(scene, mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.6, 12), poleM), -2.1, 7.0, 3.4); arm.rotation.z = Math.PI / 2;
  const SIG = V3(0.0, 7.0, 3.4);
  add(scene, mesh(new RoundedBoxGeometry(3.4, 1.2, 0.6, 3, 0.15), M(0x8a929c, { metalness: 0.4, roughness: 0.4 })), SIG.x, SIG.y, SIG.z);
  // 穴（いつも同じ位置）
  LAMPX.forEach(x => add(scene, new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ color: 0x1a1d22 })), SIG.x + x, SIG.y, SIG.z + 0.31));
  // 灯（ずれる）：青・黄・赤
  const lamps = new THREE.Group(); scene.add(lamps); lamps.position.copy(SIG); lamps.position.z += 0.33;
  const lampCols = [0x00d9a0, 0xffc21a, 0xff3030];
  const lens = lampCols.map((c, i) => add(lamps, new THREE.Mesh(new THREE.CircleGeometry(0.36, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i === 0 ? 1.25 : 0.28) })), LAMPX[i], 0, 0));
  add(lamps, new THREE.Mesh(new THREE.CircleGeometry(0.75, 32), new THREE.MeshBasicMaterial({ color: 0x00ffb0, transparent: true, opacity: 0.25, depthWrite: false })), LAMPX[0], 0, -0.01);
  // 元の青の位置のうすい青
  const lgm = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 32), ghostM(0x00d9a0, 0)); add(scene, lgm, SIG.x + LAMPX[0], SIG.y, SIG.z + 0.35);
  // 歩道で待つ人
  const ped = [[0xe5484d, -3.6, 4.6], [0x22b573, 3.8, 4.8]].map(([c, x, z]) => { const f = makeFigure({ shirt: c, standing: true }); addHair(f); f.g.position.set(x, 0.2, z); f.g.rotation.y = Math.PI; scene.add(f.g); return f; });
  function update(t) {
    const second = t >= T.city2;
    const sl = cityShift(t, 0), sc = cityShift(t, 1), sw = cityShift(t, 2);
    lamps.position.x = SIG.x + sl * 1.0;
    stripes.position.x = sc * STRIPE / 2;
    wins.position.x = sw * WINC;
    lgm.material.opacity = 0.8 * clamp(Math.abs(sl) * 2);
    sgm.opacity = 0.22 * clamp(Math.abs(sc) * 2);
    wgm.opacity = 0.5 * clamp(Math.abs(sw) * 2);
    ped.forEach((f, i) => { const k = (t >= T.lamp && !second) || (second && t >= T.left) ? 1 : 0; f.eyes.forEach(e => e.scale.setScalar(1 + 0.5 * k)); f.mouth.scale.set(1, 0.5 + 1.3 * k, 0.4); f.head.rotation.x = -0.25; });
    const t0 = second ? T.city2 : T.city, t1 = second ? DUR : T.sky;
    const u = sstep(t0, t1, t);
    cam.position.set(0.6, 6.5, lerp(17.0, 16.2, u)); cam.lookAt(0.2, 4.6, -2); cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 6, bloom: t => 0.55 };
}

// ============ 6. 空 ============
function buildSky(stage) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(64, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b4a8a'); gr.addColorStop(0.55, '#e88a5a'); gr.addColorStop(1, '#ffd08a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.5, sun: 1.0, pos: [10, 10, 20], range: 20 });
  // 見上げたビル（下の方）
  const r = rng(61);
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 4 + r() * 1.5, h = 6 + r() * 10, z = -6 - r() * 6;
    add(scene, boxM(3.4, h, 3.4, M(0x2a2f45, { roughness: 0.8 })), x, h / 2 - 2, z);
    for (let k = 0; k < Math.floor(h / 1.6); k++) for (let c = 0; c < 2; c++) if (r() < 0.6) add(scene, new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ color: 0xffd98a })), x - 0.75 + c * 1.5, 0 + k * 1.6 - 1.2, z + 1.72);
  }
  const SKYZ = -60;
  const sun = add(scene, new THREE.Mesh(new THREE.SphereGeometry(5.5, 48, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc060).multiplyScalar(1.6) })), 7, 40, SKYZ);
  add(scene, new THREE.Mesh(new THREE.CircleGeometry(11, 48), new THREE.MeshBasicMaterial({ color: 0xffb050, transparent: true, opacity: 0.3, depthWrite: false })), 7, 40, SKYZ - 6);
  const moonTex = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#e8e6dc'; g.fillRect(0, 0, w, h); const rr = rng(7);
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(120,115,105,${0.25 + 0.3 * rr()})`; g.beginPath(); g.arc(rr() * w, rr() * h, 6 + rr() * 26, 0, TAU); g.fill(); }
  });
  const MOON0 = V3(-12, 50, SKYZ), MOON1 = V3(-6.5, 40, SKYZ + 2);
  const moon = add(scene, new THREE.Mesh(new THREE.SphereGeometry(5.2, 48, 32), new THREE.MeshBasicMaterial({ map: moonTex })), 0, 0, 0);
  const ghost = add(scene, new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), ghostM(0xffffff, 0)), MOON0.x, MOON0.y, MOON0.z - 1);
  const gring = add(scene, new THREE.Mesh(new THREE.RingGeometry(5.0, 5.4, 48), ghostM(0xffffff, 0)), MOON0.x, MOON0.y, MOON0.z - 1);
  function update(t) {
    const k = sstep(T.moon0, T.moon1, t);
    moon.position.copy(MOON0).lerp(MOON1, k); moon.rotation.y = 0.3 * k;
    ghost.material.opacity = 0.18 * sstep(T.moon0, T.moon0 + 0.4, t); gring.material.opacity = 0.6 * sstep(T.moon0, T.moon0 + 0.4, t);
    sun.scale.setScalar(1 + 0.03 * Math.sin(TAU * 0.8 * t));
    const u = sstep(T.sky, T.mon2, t);
    cam.position.set(0, 1, lerp(20, 17, u)); cam.lookAt(0, 30, SKYZ); cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t > T.moon0 && t < T.moon1 ? 8 : 3), bloom: () => 0.6 };
}

export default function ({ ui }) {
  const stage = createStage();
  const desk = buildDesk(stage), kb = buildKeyboard(stage), elev = buildElevator(stage), st = buildStation(stage), city = buildCity(stage), sky = buildSky(stage);
  const pick = t => t < T.kb ? desk : t < T.elev ? kb : t < T.station ? elev : t < T.city ? st : t < T.sky ? city : t < T.mon2 ? sky : t < T.city2 ? desk : city;
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, '<b>インデント</b>が<br>1個ずれた', { to: T.title });
    ui.header(t, 'インデントが1個ずれた');
    if (t >= T.title) ui.counter(t, { pill: 'ずれ', label: 'スペース', num: '1', unit: '個', popAt: T.title });
    for (const c of CUTS) ui.flash(t, c, { pre: 0.06, post: 0.25 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
