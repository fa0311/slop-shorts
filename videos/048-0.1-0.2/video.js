// 048 0.1 + 0.2 = ?
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 教室ひとつの中でカメラを切り替える。黒板の字は canvas に自分で書き、黒板の外（壁）まではみ出せるように
// 黒板より横に長い透明な板に描く。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makePlate, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '0.1 + 0.2 = ?', duration: TL.DUR, fps: TL.FPS };
const { FPS, SHOT } = TL;
const SANS = '"Noto Sans CJK JP"', MONO = '"Liberation Mono"';
const box = (w, h, d, mat, x, y, z, parent, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, shadow); m.position.set(x, y, z); parent.add(m); return m; };
const dirOf = a => V3(Math.cos(a), 0, -Math.sin(a));   // 扇の角度 a の向き（水平面）
const DEG = Math.PI / 180;
const talking = (t, who) => TL.VOICE.some(v => v[3] === who && t >= v[0] && t < v[0] + v[4]);
const SENSEI = TL.VOICE[0][3], PCV = TL.VOICE[1][3];

// ============ 配置（three の単位。人物の身長が約3.1） ============
const BOARD = { x0: -3.6, x1: 5.6, y0: 2.6, y1: 6.2, z: -3.9 };    // 黒板
const STRIP = { x0: -3.6, x1: 16.4 };                              // 字を書く透明な板（黒板の右へはみ出す）
const DESK_TOP = 1.6;
const CAKE = V3(-0.1, DESK_TOP + 0.03, 0.15), CAKE_R = 0.85;
const PLATE1 = V3(1.35, DESK_TOP, 0.4), PLATE2 = V3(2.68, DESK_TOP, 0.4);
const PC_POS = V3(2.35, DESK_TOP, -0.62), PC_ROT = -0.2;
const TEACHER = V3(-1.65, 0, -1.35);

// ============ ケーキ ============
// 扇形の層（スポンジ・ジャム・スポンジ・クリーム）。角度 0 から len まで。原点が扇の要
function sectorGeo(len, r, y0, y1) {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(r, 0); s.absarc(0, 0, r, 0, len, false); s.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: Math.max(2, Math.ceil(len / (2 * DEG))) });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g;
}
const LAYERS = [[0, 0.2, 0xf2d49b], [0.2, 0.26, 0xe0485f], [0.26, 0.46, 0xf2d49b], [0.46, 0.55, 0xfffaf2]].map(([a, b, c]) => [a, b, M(c, { roughness: 0.75 })]);
const berryM = M(0xe0283c, { roughness: 0.35 }), leafM = M(0x3aa04a);
function makeSlice(len, r = CAKE_R) {
  const g = new THREE.Group();
  for (const [a, b, m] of LAYERS) g.add(mesh(sectorGeo(len, r, a, b), m));
  if (len >= 20 * DEG) { // いちごを1つ乗せる
    const p = dirOf(len / 2).multiplyScalar(r * 0.62);
    const b = mesh(new THREE.SphereGeometry(0.11, 16, 12), berryM); b.scale.set(1, 1.25, 1); b.position.set(p.x, 0.66, p.z); g.add(b);
    const l = mesh(new THREE.ConeGeometry(0.07, 0.06, 6), leafM); l.position.set(p.x, 0.8, p.z); g.add(l);
  }
  return g;
}
// 扇の要の位置と向きを決める
const place = (g, apex, start) => { g.position.copy(apex); g.rotation.y = start; };
// 皿の上で、扇の真ん中が皿の中心に来るような要の位置
const apexOn = (plate, start, len) => plate.clone().add(V3(0, 0.07, 0)).addScaledVector(dirOf(start + len / 2), -0.45);
const ghostM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
const ghostEdgeM = new THREE.LineBasicMaterial({ color: 0xffffff });
function makeGhost(len) {
  const g = new THREE.Group(), geo = sectorGeo(len, CAKE_R, 0, 0.55);
  g.add(new THREE.Mesh(geo, ghostM));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), ghostEdgeM));
  return g;
}

// ============ 顔のあるパソコン ============
function drawFace(g, w, h, face, mouthOpen) {
  const num = face === 'num';
  g.fillStyle = num ? '#0e1a2b' : '#d8f0ff'; g.fillRect(0, 0, w, h);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ink = num ? '#7fe7ff' : '#1b1b1b';
  const eyeY = num ? 110 : 300, ex = num ? 90 : 170, sc = num ? 0.45 : 1;
  g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 34 * sc;
  for (const s of [-1, 1]) {
    const x = w / 2 + s * ex * (num ? 1 : 1.0);
    if (face === 'idle') { g.beginPath(); g.ellipse(x, eyeY, 48, 72, 0, 0, TAU); g.fill(); }
    else if (face === 'proud' || num) { g.beginPath(); g.arc(x, eyeY + 30 * sc, 62 * sc, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (face === 'effort') { g.beginPath(); g.moveTo(x - s * 50, eyeY - 50); g.lineTo(x + s * 40, eyeY); g.lineTo(x - s * 50, eyeY + 50); g.stroke(); }
    else if (face === 'smug') { g.beginPath(); g.ellipse(x, eyeY + 10, 52, 40, 0, 0, Math.PI); g.fill(); g.fillRect(x - 70, eyeY + 4, 140, 16); }
  }
  if (num) {
    g.fillStyle = '#8dffb0'; g.font = `bold 158px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('0.300000000', w / 2, 360); g.fillText('00000004', w / 2, 560);
    return;
  }
  // 口
  g.fillStyle = '#7a2b2b'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 22;
  const my = 540, o = mouthOpen ? 1 : 0;
  if (face === 'proud') { g.beginPath(); g.moveTo(w / 2 - 150, my - 40); g.quadraticCurveTo(w / 2, my + 150 + 40 * o, w / 2 + 150, my - 40); g.closePath(); g.fill(); g.stroke(); }
  else if (face === 'effort') { g.beginPath(); g.ellipse(w / 2, my, 50, 40 + 30 * o, 0, 0, TAU); g.fill(); g.stroke(); }
  else if (face === 'smug') { g.beginPath(); g.moveTo(w / 2 - 140, my - 10); g.quadraticCurveTo(w / 2 + 40, my + 90 + 60 * o, w / 2 + 160, my - 50); g.stroke(); }
  else { g.beginPath(); g.ellipse(w / 2, my, 80, 20 + 50 * o, 0, 0, TAU); g.fill(); g.stroke(); }
}
function pcFace(t) {
  if (t >= TL.ANSWER && t < SHOT.teach) return 'num';
  if (t >= TL.FLY01[0] && t < TL.FLY01[5] + TL.FLY_DUR) return 'effort';
  if (t >= TL.VOICE[3][0] && t < TL.SNAP1) return 'effort';
  if (t >= TL.FLY02[0] && t < TL.SNAP2) return 'effort';
  if (t >= TL.SNAP1 && t < SHOT.third) return 'proud';
  if (t >= TL.VOICE[5][0]) return 'smug';
  return 'idle';
}
function makePC() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const silver = M(0xc9ccd3, { metalness: 0.5, roughness: 0.35 });
  box(0.9, 0.05, 0.55, silver, 0, 0.025, 0, g);
  box(0.2, 0.45, 0.12, silver, 0, 0.25, -0.05, g);
  const MON_Y = 1.12;
  const frame = mesh(new RoundedBoxGeometry(1.85, 1.42, 0.16, 4, 0.06), M(0xf2f3f7, { roughness: 0.4 })); frame.position.set(0, MON_Y, 0); body.add(frame);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 1.23), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.05, 1.05, 1.05) }));
  scr.position.set(0, MON_Y, 0.081); body.add(scr);
  // 腕（モニターの横から生える）。肩を軸に回る
  const armM = M(0x9aa1ad, { roughness: 0.5 }), handM = M(0xffffff, { roughness: 0.5 });
  const arms = [1, -1].map(s => {
    const p = new THREE.Group(); p.position.set(s * 0.95, MON_Y - 0.1, 0); body.add(p);
    const a = mesh(new THREE.CapsuleGeometry(0.075, 0.55, 6, 10), armM); a.position.y = -0.36; p.add(a);
    const h = mesh(new THREE.SphereGeometry(0.15, 16, 12), handM); h.position.y = -0.72; p.add(h);
    return p;
  });
  let key = '';
  function face(t) {
    const f = pcFace(t), mo = talking(t, PCV) && Math.floor(t * 9) % 2 === 0, k = f + mo;
    if (k !== key) { drawFace(cv.getContext('2d'), cv.width, cv.height, f, mo); tex.needsUpdate = true; key = k; }
    return f;
  }
  return { g, body, arms, face, screenPos: () => scr.getWorldPosition(V3()) };
}

// ============ 黒板の字（チョーク） ============
const BIN01 = '0' + '0011'.repeat(20);     // 0.1 の2進数の小数部 0.000110011…
const THIRDS = '3'.repeat(60);
function boardState(t) {
  const nC = Math.floor(clamp(t - TL.STREAM[0], 0, 99) * TL.STREAM_RATE);
  const nD = Math.floor(clamp(t - TL.THIRD[0], 0, 99) * TL.STREAM_RATE);
  return {
    title: t < SHOT.human, split: t >= SHOT.human,
    leftB: t >= TL.SLICE, rightA: t >= SHOT.half,
    c: t >= TL.STREAM[0] && t < SHOT.third ? nC : -1, d: t >= TL.THIRD[0] ? nD : -1,
  };
}
const SW = 4096, SPU = SW / (STRIP.x1 - STRIP.x0), SH = Math.round((BOARD.y1 - BOARD.y0) * SPU);
const sx = x => (x - STRIP.x0) * SPU, sy = y => (BOARD.y1 - y) * SPU;
const STREAM_PX = 0.62 * SPU, ADV = 0.6 * STREAM_PX / SPU;   // 流れる数字の大きさと1文字の幅（単位）
const ROW = { a: 5.6, b: 4.75, c: 3.85, d: 3.0 };
const C_X0 = 1.25, D_X0 = -3.35;
const C_PRE = '0.1 = 0.', D_PRE = '1/3 = 0.';
// 書いている先の x（カメラが追う）
const headC = t => C_X0 + ADV * (C_PRE.length + clamp(t - TL.STREAM[0], 0, 99) * TL.STREAM_RATE);
const headD = t => D_X0 + ADV * (D_PRE.length + clamp(t - TL.THIRD[0], 0, 99) * TL.STREAM_RATE);
function drawBoard(g, s) {
  g.clearRect(0, 0, SW, SH);
  g.fillStyle = '#f6f3e8'; g.strokeStyle = '#f6f3e8'; g.shadowColor = 'rgba(255,255,255,.35)'; g.shadowBlur = 6;
  g.textBaseline = 'middle';
  const txt = (str, x, y, px, font = SANS, align = 'left') => { g.font = `bold ${px}px ${font}`; g.textAlign = align; g.fillText(str, sx(x), sy(y)); };
  const cut = (str, x, y, n) => { g.font = `bold ${STREAM_PX}px ${MONO}`; g.textAlign = 'left'; const full = str.slice(0, n); g.save(); g.shadowBlur = 0; g.lineWidth = 22; g.strokeStyle = '#173b2c'; g.lineJoin = 'round'; g.strokeText(full, sx(x), sy(y)); g.restore(); g.fillText(full, sx(x), sy(y)); };
  if (s.title) txt('0.1 + 0.2 = ?', 1.0, 4.4, 1.15 * SPU, SANS, 'center');
  if (s.split) {
    g.lineWidth = 10; g.beginPath(); g.moveTo(sx(1.0), sy(6.0)); g.lineTo(sx(1.0), sy(4.3)); g.stroke();
    txt('人間：10に分ける', -3.35, ROW.a, 0.5 * SPU);
    if (s.leftB) txt('0.1 ＝ 1切れ', -3.35, ROW.b, 0.55 * SPU);
  }
  if (s.rightA) { txt('パソコン：', 1.25, ROW.a, 0.5 * SPU); txt('半分に分ける', 1.25, ROW.b, 0.55 * SPU); }
  if (s.c >= 0) cut(C_PRE + BIN01, C_X0, ROW.c, C_PRE.length + s.c);
  if (s.d >= 0) cut(D_PRE + THIRDS, D_X0, ROW.c, D_PRE.length + s.d);
}

// ============ 教室 ============
function buildClass(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9dcc2);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [3, 11, 9], range: 9, env: 0.35 });
  // 床（板張り）、壁
  const floorTex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b98a5a'; g.fillRect(0, 0, w, h); g.fillStyle = '#a77a4c'; for (let i = 0; i < 8; i++) g.fillRect(0, i * 64, w, 4); }, [8, 8]);
  const floor = mesh(new THREE.PlaneGeometry(60, 40), M(0xffffff, { map: floorTex, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(60, 20), M(0xeadfc8, { roughness: 0.95 }), false); wall.position.set(4, 8, -4.05); scene.add(wall);
  box(60, 0.9, 0.06, M(0x9b7653), 4, 0.45, -4.0, scene, false); // 腰板
  // 黒板（木の枠、チョーク置き）
  const bw = BOARD.x1 - BOARD.x0, bh = BOARD.y1 - BOARD.y0, bcx = (BOARD.x0 + BOARD.x1) / 2, bcy = (BOARD.y0 + BOARD.y1) / 2;
  const boardTex = canvasTex(1024, 400, (g, w, h) => {
    g.fillStyle = '#1f4d3a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(120 + i * 170, 120 + (i % 3) * 80, 140, 40, 0.2, 0, TAU); g.fill(); }
  });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), M(0xffffff, { map: boardTex, roughness: 0.9 })); board.position.set(bcx, bcy, BOARD.z); scene.add(board);
  const wood = M(0x8a5a32, { roughness: 0.6 });
  box(bw + 0.3, 0.15, 0.12, wood, bcx, BOARD.y1 + 0.07, BOARD.z, scene); box(bw + 0.3, 0.15, 0.12, wood, bcx, BOARD.y0 - 0.07, BOARD.z, scene);
  for (const x of [BOARD.x0 - 0.08, BOARD.x1 + 0.08]) box(0.15, bh + 0.3, 0.12, wood, x, bcy, BOARD.z, scene);
  box(bw, 0.06, 0.25, wood, bcx, BOARD.y0 - 0.12, BOARD.z + 0.12, scene);
  // 黒板の右の壁：窓と時計
  const sky = canvasTex(512, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc4ff'); gr.addColorStop(1, '#d8f0ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; for (const [x, y, r] of [[120, 150, 60], [190, 140, 70], [260, 160, 50], [380, 330, 55], [440, 320, 45]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.fillStyle = '#5aa05a'; g.fillRect(0, h - 90, w, 90); });
  for (const wx of [8.6, 12.4]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.6), new THREE.MeshBasicMaterial({ map: sky })); win.position.set(wx, 4.4, -4.02); scene.add(win);
    const fm = M(0xf4f4f4, { roughness: 0.5 });
    for (const dy of [-1.8, 1.8]) box(3.4, 0.15, 0.1, fm, wx, 4.4 + dy, -3.98, scene, false);
    for (const dx of [-1.6, 0, 1.6]) box(0.15, 3.75, 0.1, fm, wx + dx, 4.4, -3.98, scene, false);
  }
  const clock = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, w / 2, 120, 0, TAU); g.fill(); g.lineWidth = 12; g.strokeStyle = '#333'; g.stroke(); g.lineWidth = 10; g.beginPath(); g.moveTo(128, 128); g.lineTo(128, 50); g.moveTo(128, 128); g.lineTo(180, 150); g.stroke(); });
  const clk = new THREE.Mesh(new THREE.CircleGeometry(0.55, 32), new THREE.MeshBasicMaterial({ map: clock })); clk.position.set(6.6, 6.9, -4.0); scene.add(clk);
  // 字を書く透明な板
  const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH;
  const btex = new THREE.CanvasTexture(cv); btex.colorSpace = THREE.SRGBColorSpace; btex.anisotropy = 8;
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(STRIP.x1 - STRIP.x0, bh), new THREE.MeshBasicMaterial({ map: btex, transparent: true, depthWrite: false }));
  strip.position.set((STRIP.x0 + STRIP.x1) / 2, bcy, BOARD.z + 0.02); scene.add(strip);
  let bkey = '';
  // 教卓
  const desk = new THREE.Group(); scene.add(desk);
  box(5.0, 0.1, 2.0, M(0xa0703f, { roughness: 0.5 }), 1.1, DESK_TOP - 0.05, 0, desk);
  box(4.8, DESK_TOP - 0.1, 1.8, M(0x8a5e34, { roughness: 0.6 }), 1.1, (DESK_TOP - 0.1) / 2, -0.05, desk);
  // 人間のケーキ（10等分）
  const human = new THREE.Group(); human.position.copy(CAKE); scene.add(human);
  const hs = Array.from({ length: 10 }, (_, i) => { const s = makeSlice(TAU / 10); s.rotation.y = i * TAU / 10; human.add(s); return s; });
  const plateH = makePlate(0x6fa8dc); plateH.scale.setScalar(2.6); plateH.position.set(CAKE.x, DESK_TOP, CAKE.z); scene.add(plateH);
  // パソコンのケーキ（半分、また半分…）。かけら j は 1/2^j
  const NB = 13;
  const bstart = j => TAU * (1 - 2 ** -(j - 1)), blen = j => TAU * 2 ** -j;
  const bs = [null]; for (let j = 1; j <= NB; j++) { const s = makeSlice(blen(j)); scene.add(s); bs.push(s); }
  // 皿2枚と、目標の形（うすい白）
  for (const p of [PLATE1, PLATE2]) { const pl = makePlate(0xf5b301); pl.scale.setScalar(1.6); pl.position.copy(p); scene.add(pl); }
  const A1 = 72 * DEG, L1 = 36 * DEG, A2 = 54 * DEG, L2 = 72 * DEG, A2S = 72 * DEG, A1S = 36 * DEG;
  const ap1 = apexOn(PLATE1, A1, L1), ap2 = apexOn(PLATE2, A2, L2), apS = apexOn(PLATE1, A1S, L1 + L2);
  const ghost1 = makeGhost(L1); place(ghost1, ap1, A1); scene.add(ghost1);
  const ghost2 = makeGhost(L2); place(ghost2, ap2, A2); scene.add(ghost2);
  const fill1 = makeSlice(L1); scene.add(fill1); const fill2 = makeSlice(L2); scene.add(fill2);
  const dup = TL.BITS02.map(j => { const s = makeSlice(blen(j)); scene.add(s); return s; });
  // 余りの粒
  const grainM = M(0xff3d8b, { roughness: 0.3, emissive: 0xff3d8b, emissiveIntensity: 0.35 });
  const grains = [0, 1].map(() => { const m = mesh(new THREE.SphereGeometry(0.09, 20, 14), grainM); scene.add(m); return m; });
  const G1 = V3(0.62, DESK_TOP + 0.09, 0.8), G2 = V3(3.45, DESK_TOP + 0.09, 0.8), GS = V3(2.1, DESK_TOP + 0.09, 0.85);
  // パソコン
  const pc = makePC(); pc.g.position.copy(PC_POS); pc.g.rotation.y = PC_ROT; scene.add(pc.g);
  // 先生（髪とスカート）
  const tch = makeFigure({ shirt: 0xd9485f, standing: true }); tch.g.position.copy(TEACHER); tch.g.rotation.y = 0.35; scene.add(tch.g);
  const hairM = M(0x3a2418, { roughness: 0.7 });
  const hair = mesh(new THREE.SphereGeometry(0.585, 32, 16, 0, TAU, 0, Math.PI / 2), hairM); hair.rotation.x = -0.5; hair.position.y = 0.02; tch.head.add(hair);
  const bob = mesh(new THREE.CapsuleGeometry(0.5, 0.35, 6, 16), hairM); bob.position.set(0, -0.12, -0.2); bob.scale.set(1.08, 1, 0.75); tch.head.add(bob);
  const skirt = mesh(new THREE.CylinderGeometry(0.42, 0.6, 0.6, 24), M(0x2b3150)); skirt.position.y = 0.95; tch.inner.add(skirt);
  const sweat = mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshStandardMaterial({ color: 0x7cc6ff, roughness: 0.1, emissive: 0x2a6fb0, emissiveIntensity: 0.3 }));
  sweat.scale.set(1, 1.5, 1); tch.head.add(sweat);

  const tmp = V3();
  function update(t) {
    // 黒板
    const st = boardState(t), k = JSON.stringify(st);
    if (k !== bkey) { drawBoard(cv.getContext('2d'), st); btex.needsUpdate = true; bkey = k; }
    // 人間のケーキ：切れ目が入り、1切れが前へ
    const humanOn = t < SHOT.half;
    human.scale.setScalar(humanOn ? 1 : 0);
    const gap = 0.07 * sstep(TL.CUT10, TL.CUT10 + 0.3, t), out = sstep(TL.SLICE, TL.SLICE + 0.4, t);
    hs.forEach((s, i) => {
      const mid = (i + 0.5) * TAU / 10; s.position.copy(dirOf(mid).multiplyScalar(gap + (i === 7 ? 0.75 * out : 0)));
      s.position.y = i === 7 ? 0.12 * out : 0;
    });
    // パソコンのケーキ
    const binOn = t >= SHOT.half;
    for (let j = 1; j <= NB; j++) {
      const s = bs[j], a = bstart(j), cut = j <= 4 ? sstep(TL.HALVES[j - 1], TL.HALVES[j - 1] + 0.2, t) : 0;
      const rest = CAKE.clone().addScaledVector(dirOf(a + blen(j) / 2), 0.13 * cut);
      const i = TL.BITS01.indexOf(j);
      if (i < 0) { place(s, rest, a); s.scale.setScalar(binOn ? 1 : 0); continue; }
      // 0.1 のかけら：皿へ飛ぶ
      const b = A1 + TL.BITS01.slice(0, i).reduce((acc, q) => acc + blen(q), 0);
      const f = TL.FLY01[i], kk = sstep(f, f + TL.FLY_DUR, t);
      tmp.copy(rest).lerp(ap1, kk); tmp.y += 0.9 * Math.sin(Math.PI * kk);
      s.position.copy(tmp); s.rotation.y = lerp(a, b, kk);
      s.scale.setScalar(binOn && t < TL.SNAP1 ? 1 : 0);
    }
    // 0.2 のかけら（ケーキから飛び出す）
    let acc2 = A2;
    TL.BITS02.forEach((j, i) => {
      const s = dup[i], a = bstart(j), f = TL.FLY02[i], kk = sstep(f, f + TL.FLY02_DUR, t);
      const rest = CAKE.clone().addScaledVector(dirOf(a + blen(j) / 2), 0.13);
      tmp.copy(rest).lerp(ap2, kk); tmp.y += 0.9 * Math.sin(Math.PI * kk);
      s.position.copy(tmp); s.rotation.y = lerp(a, acc2, kk); acc2 += blen(j);
      s.scale.setScalar(t >= f && t < TL.SNAP2 ? 1 : 0);
    });
    // 切り上げ：かけらが1切れにまとまる（ぽんと跳ねる）。足すと 0.3 の1切れに寄る
    const sum = sstep(TL.SUM[0], TL.SUM[1], t);
    place(fill1, tmp.copy(ap1).lerp(apS, sum), lerp(A1, A1S, sum));
    fill1.scale.setScalar(t >= TL.SNAP1 ? 1 + 0.25 * bump(t, TL.SNAP1 + 0.08, 0.16) : 0);
    place(fill2, tmp.copy(ap2).lerp(apS, sum), lerp(A2, A2S, sum)); fill2.position.y += 0.5 * Math.sin(Math.PI * sum);
    fill2.scale.setScalar(t >= TL.SNAP2 ? 1 + 0.25 * bump(t, TL.SNAP2 + 0.08, 0.16) : 0);
    ghost1.scale.setScalar(t >= TL.FLY01[0] - 0.3 && t < TL.SNAP1 ? 1 : 0);
    ghost2.scale.setScalar(t >= TL.FLY02[0] - 0.3 && t < TL.SNAP2 ? 1 : 0);
    // 粒：切り上げた瞬間に扇の縁から跳ね出る。足すと1つにまとまる
    const hop = (m, from, to, t0, d) => { const q = sstep(t0, t0 + d, t); m.position.copy(from).lerp(to, q); m.position.y += 0.7 * Math.sin(Math.PI * q); };
    const e1 = ap1.clone().addScaledVector(dirOf(A1 + L1), 0.7).add(V3(0, 0.6, 0)), e2 = ap2.clone().addScaledVector(dirOf(A2), 0.7).add(V3(0, 0.6, 0));
    hop(grains[0], e1, G1, TL.SNAP1, 0.45); hop(grains[1], e2, G2, TL.SNAP2, 0.45);
    if (t >= TL.SUM[0]) { hop(grains[0], G1, GS, TL.SUM[0], TL.SUM[1] - TL.SUM[0]); hop(grains[1], G2, GS, TL.SUM[0], TL.SUM[1] - TL.SUM[0]); }
    const g1 = t >= TL.SNAP1 ? 1 + 0.6 * bump(t, TL.SNAP1 + 0.5, 0.2) : 0;
    grains[0].scale.setScalar(t >= TL.SUM[1] ? 1.35 + 0.5 * bump(t, TL.SUM[1] + 0.05, 0.15) : g1);
    grains[1].scale.setScalar(t >= TL.SNAP2 && t < TL.SUM[1] ? 1 + 0.6 * bump(t, TL.SNAP2 + 0.5, 0.2) : 0);

    // パソコン
    const face = pc.face(t);
    const proud = face === 'num' || face === 'proud' ? 1 : 0, smug = face === 'smug' ? 1 : 0;
    const pr = sstep(TL.ANSWER - 0.2, TL.ANSWER + 0.2, t) * (1 - sstep(SHOT.teach, SHOT.teach + 0.1, t));
    pc.body.rotation.x = -0.2 * pr; pc.body.scale.setScalar(1 + 0.06 * pr);
    pc.body.position.y = 0.05 * pr * Math.abs(Math.sin(t * 5));
    const [aR, aL] = pc.arms;
    if (face === 'effort') { // 一生けんめい運ぶ
      const w = Math.sin(TAU * 3 * t);
      aR.rotation.set(-1.3 + 0.5 * w, 0, 0.3); aL.rotation.set(-1.3 - 0.5 * w, 0, -0.3);
    } else if (proud) { // 胸を張る：両手を上へ
      aR.rotation.set(0, 0, 2.4 + 0.1 * Math.sin(t * 8)); aL.rotation.set(0, 0, -2.4 - 0.1 * Math.sin(t * 8));
    } else if (smug) { aR.rotation.set(-0.3, 0, 0.9); aL.rotation.set(-0.3, 0, -0.9); }
    else { aR.rotation.set(0, 0, 0.25); aL.rotation.set(0, 0, -0.25); }
    // 先生
    const talk = talking(t, SENSEI) ? 0.5 + 0.5 * Math.abs(Math.sin(t * 22)) : 0;
    const flat = t >= TL.BUU && t < SHOT.human ? 1 : 0, worry = t >= TL.SWEAT ? 1 : 0;
    tch.eyes.forEach(e => e.scale.set(flat ? 2.2 : 1, flat ? 0.16 : worry ? 0.55 : 1, 1));
    tch.mouth.scale.set(flat ? 1.8 : worry ? 1.6 : 1, flat ? 0.25 : 0.5 + 1.3 * talk, 0.4);
    tch.armR.rotation.set(t < SHOT.pc ? -1.2 * sstep(TL.ASK, TL.ASK + 0.3, t) : -0.1, 0, t < SHOT.pc ? 0.3 : 0.1);
    tch.armL.rotation.set(-0.1, 0, -0.1);
    if (worry) { const w = sstep(TL.SWEAT, TL.SWEAT + 0.3, t); tch.armR.rotation.set(-2.7 * w, 0, -0.5 * w); tch.armL.rotation.set(-2.7 * w, 0, 0.5 * w); }
    const sw = clamp((t - TL.SWEAT) / 1.2, 0, 1);
    sweat.position.set(0.5, 0.25 - 0.35 * sw, 0.25); sweat.scale.set(1, 1.5, 1).multiplyScalar(worry ? 1 : 0);
    tch.head.rotation.z = worry ? 0.12 * Math.sin(t * 3) : 0;
    // カメラ
    camAt(t);
  }
  // ショットごとのカメラ。[位置, 注視点]
  const pcFront = (d, up) => { const c = PC_POS.clone().add(V3(0, 1.15, 0)); return [c.clone().addScaledVector(V3(Math.sin(PC_ROT), 0, Math.cos(PC_ROT)), d).add(V3(0, up, 0)), c]; };
  function camAt(t) {
    let p, l, fov = 45;
    if (t < SHOT.pc) { const k = 0.04 * t / SHOT.pc; p = V3(0.55, 4.0, 12.6 * (1 - k)); l = V3(0.55, 3.0, 0); }
    else if (t < SHOT.teach) { const k = sstep(SHOT.pc, SHOT.teach, t); [p, l] = pcFront(lerp(5.4, 4.5, k), 0.35); }
    else if (t < SHOT.human) {
      const hd = tch.head.getWorldPosition(V3()); const k = sstep(SHOT.teach, SHOT.human, t);
      p = hd.clone().add(V3(0.9, 0.2, lerp(3.2, 2.9, k))); l = hd.clone().add(V3(0, -0.15, 0));
    }
    else if (t < SHOT.half) { const k = 0.3 * sstep(SHOT.human, SHOT.half, t); p = V3(-1.15, 4.9, 8.2 - k); l = V3(-1.15, 3.35, -1.0); }
    else if (t < SHOT.stream) { const k = 0.3 * sstep(SHOT.half, SHOT.stream, t); p = V3(1.0, 4.3, 8.6 - k); l = V3(1.0, 2.9, -1.0); fov = 50; }
    else if (t < SHOT.plate) { const x = lerp(3.0, 6.0, sstep(SHOT.stream + 0.6, SHOT.plate, t)); p = V3(x, 4.7, 9.6); l = V3(x, 3.7, BOARD.z); }
    else if (t < SHOT.third) { const k = 0.4 * sstep(SHOT.plate, SHOT.third, t); p = V3(1.8, 4.9, 7.3 - k); l = V3(1.8, 2.0, 0.3); }
    else if (t < SHOT.wide) { const x = lerp(-0.6, 3.6, sstep(SHOT.third + 0.3, SHOT.wide, t)); p = V3(x, 4.7, 9.6); l = V3(x, 3.7, BOARD.z); }
    else { const k = 0.4 * sstep(SHOT.wide, TL.DUR, t); p = V3(0.6, 3.9, 11.2 - k); l = V3(0.6, 3.0, 0); }
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.position.copy(p); cam.lookAt(l);
  }
  const moving = t => (t >= TL.FLY01[0] && t < TL.SNAP1 + 0.6) || (t >= TL.FLY02[0] && t < TL.SUM[1] + 0.3) || (t >= TL.HALVES[0] && t < TL.HALVES[3] + 0.3) || (t >= TL.SLICE && t < TL.SLICE + 0.5);
  const anchors = {
    grain: () => grains[0].getWorldPosition(V3()),
    frac: j => bs[j].getWorldPosition(V3()).addScaledVector(dirOf(bs[j].rotation.y + blen(j) / 2), [0.45, 0.75, 1.05, 1.25][j - 1] * CAKE_R).add(V3(0, [0.75, 0.6, 0.6, 0.6][j - 1], 0)),
    w1: () => fill1.getWorldPosition(V3()).addScaledVector(dirOf(fill1.rotation.y + L1 / 2), 0.45).add(V3(0, 1.0, 0)),
    w2: () => fill2.getWorldPosition(V3()).addScaledVector(dirOf(fill2.rotation.y + L2 / 2), 0.45).add(V3(0, 1.0, 0)),
    w3: () => apS.clone().addScaledVector(dirOf(A1S + (L1 + L2) / 2), 0.45).add(V3(0, 1.0, 0)),
  };
  return { scene, cam, update, samples: t => (moving(t) ? 10 : 3), bloom: () => 0.22, anchors };
}

// ============ 自分で出す文字（せりふの字幕、皿の数字、粒への矢印） ============
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = 'opacity:0;will-change:transform;' + css; root.appendChild(e); return e; };
  const sub = mk('left:540px;top:1470px;font-size:62px;-webkit-text-stroke:12px #000;transform:translate(-50%,-50%);');
  const fracs = ['1/2', '1/4', '1/8', '1/16'].map(f => { const e = mk('font-size:62px;color:#ffe033;-webkit-text-stroke:14px #000;font-family:"Liberation Mono",monospace;font-weight:700;'); e.textContent = f; return e; });
  const labels = [0, 1, 2].map(() => mk('font-size:96px;color:#ffe033;-webkit-text-stroke:16px #000;font-family:"Liberation Mono",monospace;font-weight:700;'));
  const arrowTxt = mk('font-size:66px;color:#ff6fa8;-webkit-text-stroke:12px #000;font-family:"Liberation Mono",monospace;font-weight:700;');
  const shaft = document.createElement('div'); shaft.style.cssText = 'position:absolute;opacity:0;width:22px;background:#ff6fa8;border:6px solid #000;border-top:0;'; root.appendChild(shaft);
  const head = document.createElement('div'); head.style.cssText = 'position:absolute;opacity:0;width:0;height:0;border-left:40px solid transparent;border-right:40px solid transparent;border-bottom:56px solid #ff6fa8;filter:drop-shadow(0 -6px 0 #000);'; root.appendChild(head);
  const proj = (v, cam) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
  return function draw(t, sc) {
    const v = TL.VOICE.find(x => t >= x[0] && t < x[0] + Math.max(x[4], 1.2) + 0.25);
    sub.style.opacity = v ? 1 : 0;
    if (v) { sub.innerHTML = v[1]; sub.style.color = v[3] === SENSEI ? '#ffd2e1' : '#c8ffc0'; }
    // 半分ずつのかけらの分数
    fracs.forEach((e, i) => {
      const t0 = TL.HALVES[i], on = t >= t0 && t < SHOT.stream; e.style.opacity = on ? 1 : 0; if (!on) return;
      const [x, y] = proj(sc.anchors.frac(i + 1), sc.cam); e.style.left = x + 'px'; e.style.top = y + 'px';
      e.style.transform = `translate(-50%,-50%) scale(${1 + 0.5 * Math.exp(-(t - t0) * 14)})`;
    });
    // 皿の数字
    const show = [
      [t >= TL.SNAP1 && t < TL.SUM[0] && t < SHOT.third, '0.1', sc.anchors.w1, TL.SNAP1],
      [t >= TL.SNAP2 && t < TL.SUM[0] && t < SHOT.third, '0.2', sc.anchors.w2, TL.SNAP2],
      [t >= TL.SUM[1] && t < SHOT.third, '0.3', sc.anchors.w3, TL.SUM[1]],
    ];
    show.forEach(([on, s, a, t0], i) => {
      const e = labels[i]; e.style.opacity = on ? 1 : 0; if (!on) return;
      const [x, y] = proj(a(), sc.cam); e.textContent = s; e.style.left = x + 'px'; e.style.top = y + 'px';
      e.style.transform = `translate(-50%,-100%) scale(${1 + 0.5 * Math.exp(-(t - t0) * 14)})`;
    });
    // 粒への矢印
    const on = t >= TL.ARROW[0] && t < TL.ARROW[1];
    for (const e of [arrowTxt, shaft, head]) e.style.opacity = on ? 1 : 0;
    if (on) {
      const [gx, gy] = proj(sc.anchors.grain(), sc.cam), top = gy + 330, tipY = gy + 60;
      arrowTxt.textContent = '0.00000000000000004';
      arrowTxt.style.left = clamp(gx, 380, 700) + 'px'; arrowTxt.style.top = top + 'px';
      arrowTxt.style.transform = `translate(-50%,0) scale(${1 + 0.4 * Math.exp(-(t - TL.ARROW[0]) * 14)})`;
      shaft.style.left = (gx - 17) + 'px'; shaft.style.top = (tipY + 50) + 'px'; shaft.style.height = (top - 10 - tipY - 50) + 'px';
      head.style.left = (gx - 40) + 'px'; head.style.top = tipY + 'px';
    }
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildClass(stage);
  const text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>0.1 + 0.2 =</b> ?', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '0.1 + 0.2 = ?', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t, room);
    ui.fade(t, TL.END, 0.2);
  }
  return { frame };
}
