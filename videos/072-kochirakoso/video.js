// 072 「いえいえ、こちらこそ」が止まらない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '「いえいえ、こちらこそ」が止まらない', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T, LINES, BOW, DIG_HEAD, DIG_DEPTH, pose, headBottom } = TL;

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const HIP = 1.1, X0 = 2.1;
const SUITS = [0x23305a, 0x5a5f6b], HAIR = [0x1b1b1b, 0x6b3f22];

// スーツの人。体（胴・頭・腕）を腰の高さで折れるよう torso にまとめ直す
function makeSuit(p, { swim = false } = {}) {
  const f = makeFigure({ shirt: SUITS[p], standing: true });
  const torso = new THREE.Group(); torso.position.y = HIP; f.inner.add(torso);
  for (const o of [f.body, f.head, f.armR, f.armL]) { f.inner.remove(o); o.position.y -= HIP; torso.add(o); }
  // 白いシャツの襟と赤いネクタイ
  const collar = mesh(new THREE.BoxGeometry(0.34, 0.42, 0.06), M(0xffffff)); collar.position.set(0, 0.72, 0.45); collar.rotation.x = -0.18; torso.add(collar);
  const tie = mesh(new THREE.BoxGeometry(0.11, 0.42, 0.07), M(p ? 0x2f7d4f : 0xc0283a)); tie.position.set(0, 0.62, 0.49); tie.rotation.x = -0.18; torso.add(tie);
  // 髪
  const hair = mesh(new THREE.SphereGeometry(0.575, 28, 16, 0, TAU, 0, Math.PI * 0.52), M(HAIR[p], { roughness: 0.6 }));
  hair.rotation.x = -0.45; hair.position.set(0, 0.03, -0.03); f.head.add(hair);
  // 靴
  for (const x of [-0.22, 0.22]) { const s = mesh(new THREE.BoxGeometry(0.3, 0.16, 0.5), M(0x111111)); s.position.set(x, 0.08, 0.1); f.inner.add(s); }
  f.torso = torso;
  return f;
}
// 姿勢をあてはめる：A は左で右向き、B は右で左向き
function applyPose(f, p, q) {
  f.g.position.set(p ? X0 : -X0, q.dy, 0); f.g.rotation.y = p ? -Math.PI / 2 : Math.PI / 2;
  f.torso.rotation.x = q.theta * Math.PI / 180;
}

// ---------- 断面図の背景（床から下 42 まで） ----------
const PX = 110; // 1 単位あたりの px
// y（上が 0、下が負）→ canvas の行
function paintUpper(g, w, h) {
  const R = rng(7), Y = y => -y * PX, X = x => (x + 6) * PX;
  const soil = (y0, y1) => {
    g.fillStyle = '#7a5232'; g.fillRect(0, Y(y0), w, Y(y1) - Y(y0));
    for (let i = 0; i < 260; i++) { g.fillStyle = ['#5e3e25', '#8f6640', '#6b4a2e'][i % 3]; const r = 3 + R() * 9; g.beginPath(); g.ellipse(R() * w, Y(y0) + R() * (Y(y1) - Y(y0)), r * 1.4, r, 0, 0, TAU); g.fill(); }
  };
  soil(-0.7, -1.8); soil(-6.0, -7.2);
  // 地下駐車場：灰色の壁、柱、黄黒の帯、大きな P
  g.fillStyle = '#a5abb2'; g.fillRect(0, Y(-2.3), w, Y(-5.6) - Y(-2.3));
  for (const x of [-4.6, 4.6]) { g.fillStyle = '#8b9199'; g.fillRect(X(x) - 50, Y(-2.3), 100, Y(-5.6) - Y(-2.3)); }
  for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? '#111' : '#f5c400'; g.beginPath(); const x = i * 40; g.moveTo(x, Y(-5.0)); g.lineTo(x + 40, Y(-5.0)); g.lineTo(x + 20, Y(-5.6)); g.lineTo(x - 20, Y(-5.6)); g.fill(); }
  g.fillStyle = '#1f5fd1'; g.beginPath(); g.arc(X(3.1), Y(-3.3), 70, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 110px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', X(3.1), Y(-3.3) + 6);
  g.fillStyle = '#333'; g.font = 'bold 80px "Noto Sans CJK JP"'; g.fillText('B1', X(-3.2), Y(-3.2));
  // 地下鉄のトンネル：暗い壁、灯り、ケーブル
  g.fillStyle = '#3d434c'; g.fillRect(0, Y(-7.7), w, Y(-11.2) - Y(-7.7));
  g.strokeStyle = '#22262c'; g.lineWidth = 10; for (const y of [-8.3, -8.5]) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(w, Y(y)); g.stroke(); }
  for (let x = -6; x < 6; x += 1.5) { g.fillStyle = '#ffe9a8'; g.fillRect(X(x) - 30, Y(-8.0) - 12, 60, 24); }
  // 地層：波打つ帯
  const bands = ['#c99a62', '#a8744a', '#d8b47a', '#8a6242', '#b9875a', '#9c7050', '#cfa772', '#7d5a3c'];
  const y0 = -11.2, y1 = -19.6, bh = (y1 - y0) / bands.length;
  bands.forEach((c, i) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, Y(y0 + bh * i) - (i ? 0 : 0));
    for (let x = 0; x <= w; x += 20) g.lineTo(x, Y(y0 + bh * i) + (i ? 18 * Math.sin(x / 140 + i) : 0));
    g.lineTo(w, Y(y1)); g.lineTo(0, Y(y1)); g.fill();
  });
  // アンモナイト（渦巻き）と小さな骨
  const ammo = (x, y, r) => {
    g.fillStyle = '#e8d6b0'; g.beginPath(); g.arc(X(x), Y(y), r, 0, TAU); g.fill();
    g.strokeStyle = '#7a5a36'; g.lineWidth = 7; g.beginPath();
    for (let a = 0; a < TAU * 3.2; a += 0.1) { const rr = r * (1 - a / (TAU * 3.5)); g.lineTo(X(x) + rr * Math.cos(a), Y(y) + rr * Math.sin(a)); } g.stroke();
  };
  ammo(-3.6, -12.6, 62); ammo(-4.6, -17.6, 48); ammo(4.8, -12.4, 44); ammo(-2.8, -19.0, 38);
}
function paintLower(g, w, h) {
  const R = rng(11), Y = y => -(y + 19.6) * PX;
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#a3240f'); grd.addColorStop(0.22, '#e2501a'); grd.addColorStop(0.27, '#ffb02e');
  grd.addColorStop(0.42, '#fff1a0'); grd.addColorStop(0.55, '#ffb02e'); grd.addColorStop(0.62, '#e2501a'); grd.addColorStop(1, '#8a1d0c');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  // マントルの流れ（明るい筋）
  for (let i = 0; i < 160; i++) {
    const y = R() * h; if (y > Y(-26) && y < Y(-32.5)) continue;
    g.strokeStyle = `rgba(255,${120 + R() * 90 | 0},40,0.55)`; g.lineWidth = 8 + R() * 14; g.beginPath();
    const x = R() * w; g.moveTo(x, y); g.bezierCurveTo(x + 80, y - 60, x + 160, y + 60, x + 260, y); g.stroke();
  }
}

// ひび（xy 面に放射状の黒い線）
function crackStar(seed, r) {
  const g = new THREE.Group(), R = rng(seed), m = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + R() * 0.5; let x = 0, y = 0;
    for (let j = 0; j < 2; j++) { const len = r * (0.25 + R() * 0.25), b = a + (R() - 0.5) * 0.8; const c = mesh(new THREE.PlaneGeometry(len, 0.045), m); c.position.set(x + Math.cos(b) * len / 2, y + Math.sin(b) * len / 2, 0); c.rotation.z = b; g.add(c); x += Math.cos(b) * len; y += Math.sin(b) * len; }
  }
  return g;
}
// 車：箱の車体と客室、タイヤ4つ。床が原点、長さは x 方向
function makeCar(color) {
  const g = new THREE.Group();
  const body = mesh(new THREE.BoxGeometry(3.4, 0.65, 1.6), M(color, { roughness: 0.35, metalness: 0.2 })); body.position.y = 0.6; g.add(body);
  const cab = mesh(new THREE.BoxGeometry(1.9, 0.6, 1.45), M(color, { roughness: 0.35, metalness: 0.2 })); cab.position.set(-0.15, 1.2, 0); g.add(cab);
  const glass = mesh(new THREE.BoxGeometry(1.7, 0.42, 1.47), M(0x2a3a4a, { roughness: 0.1 })); glass.position.set(-0.15, 1.2, 0); g.add(glass);
  for (const x of [-1.1, 1.1]) for (const z of [-0.7, 0.7]) { const w = mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.25, 18), M(0x1a1a1a)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.32, z); g.add(w); }
  return g;
}
// 電車：銀の車体に緑の帯、窓、前照灯。床が原点、先頭は -x
function makeTrain() {
  const g = new THREE.Group(), L = 16;
  const body = mesh(new THREE.BoxGeometry(L, 2.3, 1.7), M(0xd5dade, { roughness: 0.3, metalness: 0.5 })); body.position.y = 1.45; g.add(body);
  const band = mesh(new THREE.BoxGeometry(L + 0.02, 0.22, 1.72), M(0x1e9e4a)); band.position.y = 0.95; g.add(band);
  for (let x = -L / 2 + 1.2; x < L / 2 - 0.5; x += 1.5) { const w = mesh(new THREE.BoxGeometry(0.95, 0.75, 0.04), glowM(0xfff6d8, 0.9)); w.position.set(x, 1.75, 0.86); g.add(w); }
  for (const z of [-0.5, 0.5]) { const l = mesh(new THREE.SphereGeometry(0.13, 12, 8), glowM(0xfff2b0, 2)); l.position.set(-L / 2 - 0.02, 0.85, z); g.add(l); }
  for (let x = -L / 2 + 1; x < L / 2; x += 2.2) { const w = mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 14), M(0x222222)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.22, 0); g.add(w); }
  return g;
}
// 恐竜の骨（白っぽい骨を組み合わせる）。右向き、長さ約4
function makeDino() {
  const g = new THREE.Group(), bone = M(0xf1e6cc, { roughness: 0.8 });
  const sk = mesh(new THREE.BoxGeometry(0.9, 0.5, 0.4), bone); sk.position.set(1.95, 0.55, 0); sk.rotation.z = -0.15; g.add(sk);
  const jaw = mesh(new THREE.BoxGeometry(0.7, 0.14, 0.32), bone); jaw.position.set(2.0, 0.2, 0); jaw.rotation.z = -0.35; g.add(jaw);
  const eye = mesh(new THREE.SphereGeometry(0.1, 10, 8), M(0x4a3420)); eye.position.set(2.05, 0.65, 0.18); g.add(eye);
  for (let i = 0; i < 22; i++) { // 背骨：首から尾へ
    const k = i / 21, x = 1.45 - k * 4.4, y = 0.35 + 0.35 * Math.sin(k * Math.PI) - 0.25 * k * k;
    const v = mesh(new THREE.SphereGeometry(0.15 - 0.08 * k, 10, 8), bone); v.position.set(x, y, 0); g.add(v);
    if (i > 3 && i < 11) { const r = mesh(new THREE.TorusGeometry(0.42, 0.04, 6, 16, Math.PI), bone); r.position.set(x, y - 0.05, 0); r.rotation.z = Math.PI; g.add(r); }
  }
  for (const [x, a] of [[0.7, 0.2], [-1.0, -0.15]]) { const l = mesh(new THREE.CylinderGeometry(0.08, 0.06, 1.1, 8), bone); l.position.set(x, -0.35, 0); l.rotation.z = a; g.add(l); }
  return g;
}

function buildUnder(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2a1a10);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.75, sun: 1.5, pos: [4, 8, 12], range: 8 });
  const ZB = -2.2;
  // ロビーの奥の壁：ベージュの壁、ガラスの入口、受付の看板
  const lobbyTex = canvasTex(1320, 1100, (g, w, h) => {
    g.fillStyle = '#efe7da'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8ccb8'; for (let x = 0; x < w; x += 220) g.fillRect(x, 0, 6, h);
    g.fillStyle = '#9fc3d6'; g.fillRect(40, 380, 360, h - 380); g.strokeStyle = '#6f7a80'; g.lineWidth = 16; g.strokeRect(40, 380, 360, h - 380); g.beginPath(); g.moveTo(220, 380); g.lineTo(220, h); g.stroke();
    g.fillStyle = '#3a3f4a'; g.fillRect(760, 600, 420, 150); g.fillStyle = '#fff'; g.font = 'bold 100px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('受付', 970, 680);
  });
  const wall = mesh(new THREE.PlaneGeometry(12, 10), new THREE.MeshStandardMaterial({ map: lobbyTex, roughness: 0.9 })); wall.position.set(0, 5, ZB); scene.add(wall);
  const desk = mesh(new THREE.BoxGeometry(3.2, 1.2, 0.8), M(0x8a6a4a)); desk.position.set(3.2, 0.6, -1.6); scene.add(desk);
  const deskTop = mesh(new THREE.BoxGeometry(3.4, 0.08, 0.95), M(0xe8e2d8)); deskTop.position.set(3.2, 1.24, -1.6); scene.add(deskTop);
  // 観葉植物
  const pot = mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.7, 18), M(0xffffff)); pot.position.set(-4.0, 0.35, -1.4); scene.add(pot);
  for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(0.45, 14, 10), M(0x2f8a3a)); l.position.set(-4.0 + Math.cos(i * 1.9) * 0.35, 1.1 + i * 0.18, -1.4 + Math.sin(i * 1.9) * 0.25); l.scale.set(1, 1.3, 0.8); scene.add(l); }

  // 断面図の背景
  const up = mesh(new THREE.PlaneGeometry(12, 19.6), new THREE.MeshStandardMaterial({ map: canvasTex(12 * PX, Math.round(19.6 * PX), paintUpper), roughness: 0.95 }));
  up.position.set(0, -9.8, ZB); scene.add(up);
  const low = mesh(new THREE.PlaneGeometry(12, 24.4), new THREE.MeshBasicMaterial({ map: canvasTex(12 * PX, Math.round(24.4 * PX), paintLower) }));
  low.position.set(0, -19.6 - 12.2, ZB); scene.add(low);
  // 地球の中心の光る玉
  const core = mesh(new THREE.SphereGeometry(1.6, 32, 20), glowM(0xfff4b8, 1.1)); core.position.set(0, -29.2, ZB - 0.3); scene.add(core);

  // 床と天井の板（手前 z=1.2 まで）。頭が抜けたところに黒い穴
  const slabs = [[0, 0.7, 0xe2ddd4], [-1.8, 0.5, 0x8c9096], [-5.6, 0.4, 0x8c9096], [-7.2, 0.5, 0x6e737a], [-11.2, 0.35, 0x6e737a]];
  const holes = [];
  for (const [top, th, col] of slabs) {
    const s = mesh(new THREE.BoxGeometry(12, th, 1.2 - ZB), M(col, { roughness: 0.6 })); s.position.set(0, top - th / 2, (1.2 + ZB) / 2); scene.add(s);
    for (const p of [0, 1]) {
      const h = crackStar(17 + holes.length, 0.5); h.position.set(0, top - th / 2, 1.215); h.scale.setScalar(0.001); scene.add(h);
      holes.push({ h, p, top });
    }
  }
  // 床のひび（B の頭のところ）
  const cracks = new THREE.Group(); scene.add(cracks);
  { const R = rng(3); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * 0.4, len = 0.7 + R() * 0.8; const c = mesh(new THREE.BoxGeometry(len, 0.02, 0.06), new THREE.MeshBasicMaterial({ color: 0x222222 })); c.position.set(Math.cos(a) * len / 2, 0.012, Math.sin(a) * len / 2); c.rotation.y = -a; cracks.add(c); } }
  // 穴の跡（暗い縦の帯）
  const trails = [0, 1].map(() => { const m = mesh(new THREE.PlaneGeometry(1.8, 1), new THREE.MeshBasicMaterial({ color: 0x120a05, transparent: true, opacity: 0.6 })); m.position.z = ZB + 0.02; scene.add(m); return m; });

  const car1 = makeCar(0xd23a3a); car1.position.set(-1.3, -5.6, -0.95); scene.add(car1);
  const car2 = makeCar(0xf2f2f2); car2.position.set(4.2, -5.6, -0.95); scene.add(car2);
  const train = makeTrain(); train.position.set(30, -11.2, -0.95); scene.add(train);
  for (const z of [-1.5, -0.4]) { const r = mesh(new THREE.BoxGeometry(12, 0.08, 0.1), M(0x888888, { metalness: 0.8, roughness: 0.3 })); r.position.set(0, -11.16, z); scene.add(r); }
  const dino = makeDino(); dino.position.set(2.3, -15.8, -1.5); dino.scale.setScalar(0.95); scene.add(dino);

  const people = [makeSuit(0), makeSuit(1)]; for (const f of people) scene.add(f.g);
  const hb = [0, 0];
  const trainStop = LINES[7][0] + 0.9;

  function update(t) {
    for (const p of [0, 1]) { const q = pose(p, t); applyPose(people[p], p, q); hb[p] = headBottom(q.theta, q.dy); }
    // 頭が抜けた板に穴
    for (const o of holes) {
      const x = (o.p ? X0 : -X0) + (o.p ? -1 : 1) * 1.25;
      o.h.position.x = x; o.h.scale.setScalar(hb[o.p] < o.top - 0.25 ? 1 : 0.001);
    }
    // ひびは B が床にめりこんだ瞬間に広がる
    const kc = sstep(LINES[5][0] + 0.25, LINES[5][0] + 0.45, t);
    cracks.position.set(X0 - 1.45, 0, 0); cracks.scale.setScalar(Math.max(0.001, kc));
    // 穴の跡：床の下から体の上端まで
    for (const p of [0, 1]) {
      const top = -0.7, bot = Math.min(top - 0.001, hb[p] + 2.2);
      trails[p].position.set((p ? X0 : -X0) + (p ? -1 : 1) * 1.1, (top + bot) / 2, trails[p].position.z); trails[p].scale.y = top - bot;
      trails[p].visible = bot < top - 0.05;
    }
    // 電車：右から来て、B の頭の下で止まる
    const kt = clamp((t - (trainStop - 2.0)) / 2.0); train.position.x = 2.0 + 30 * (1 - kt) ** 2;
    // カメラ：2人の体の上端〜下端が画面の 30〜85% に入るように寄せ引きする
    let top = -1e9, bot = 1e9;
    for (const p of [0, 1]) { const q = pose(p, t), c = Math.cos(q.theta * Math.PI / 180); top = Math.max(top, q.dy + HIP + Math.max(1.99 * c, 0.75)); bot = Math.min(bot, q.dy, hb[p]); }
    const hi = top + 0.4, lo = bot - 1.7, hView = Math.max((hi - lo) / 0.62, 11.6), dist = hView * 1.207;
    const lookY = hi - 0.2 * hView;
    cam.position.set(0.6, lookY + 1.6, dist); cam.lookAt(0, lookY, 0);
  }
  const anchors = people.map((f, p) => () => {
    const h = f.head.getWorldPosition(V3()), hip = f.torso.getWorldPosition(V3());
    return V3(h.x * 0.55, Math.max(h.y + 0.6, hip.y + 0.4) + 0.55, 0);
  });
  const digging = t => LINES.slice(6, 12).some(L => t > L[0] && t < L[0] + 1.1);
  return { scene, cam, update, samples: t => (digging(t) ? 12 : 4), bloom: t => (t > LINES[9][0] ? 0.45 : 0.22), anchors };
}

const FACE = [-1.2, 1.2], HX = 1.25, LEAN = -0.4;
function buildBeach(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x7cc8f2);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.8, sun: 1.7, pos: [5, 12, 8], range: 8 });
  // 海と水平線
  const sea = mesh(new THREE.PlaneGeometry(200, 80), M(0x1f8fd0, { roughness: 0.2 })); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -0.02, -44); scene.add(sea);
  const foam = mesh(new THREE.PlaneGeometry(200, 0.5), M(0xffffff)); foam.rotation.x = -Math.PI / 2; foam.position.set(0, 0.0, -4.2); scene.add(foam);
  // 砂の上面（手前の縁 z=1.6）と断面
  const sand = mesh(new THREE.BoxGeometry(30, 0.12, 5.0), M(0xf1d9a0, { roughness: 1 })); sand.position.set(0, -0.06, -1.9); scene.add(sand);
  const cut = mesh(new THREE.PlaneGeometry(30, 12), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(600, 240, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#d9b97c'); grd.addColorStop(1, '#a9824e'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    const R = rng(5); for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.5 ? '#c4a066' : '#e5c98f'; g.fillRect(R() * w, R() * h, 3, 3); }
  }) })); cut.position.set(0, -6.3, -1.2); scene.add(cut);
  // パラソル：赤白8枚の笠と柱
  const para = new THREE.Group(); para.position.set(-2.8, 0, -3.4); scene.add(para);
  const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 10), M(0xeeeeee)); pole.position.y = 1.7; para.add(pole);
  for (let i = 0; i < 8; i++) { const c = mesh(new THREE.ConeGeometry(2.0, 0.8, 4, 1, true, i * TAU / 8, TAU / 8), M(i % 2 ? 0xffffff : 0xe5484d, { side: THREE.DoubleSide })); c.position.y = 3.4; para.add(c); }
  para.rotation.z = -0.12;
  // 現地の人（水着）
  const local = makeFigure({ shirt: 0x9a5b32, skin: 0x9a5b32, standing: true });
  local.inner.traverse(o => { if (o.isMesh && Math.abs(o.position.y - 0.54) < 1e-6) o.material = M(0x9a5b32); });
  const trunks = mesh(new THREE.CylinderGeometry(0.52, 0.5, 0.45, 20), M(0xff8a00)); trunks.position.y = 1.0; local.inner.add(trunks);
  local.g.position.set(1.9, 0, -3.8); local.g.rotation.y = -0.9; local.head.rotation.x = 0.45; scene.add(local.g);
  local.eyes.forEach(e => e.scale.set(1.5, 1.5, 1.5));
  // カニ
  const crab = new THREE.Group(); scene.add(crab);
  const red = M(0xd83a22, { roughness: 0.5 });
  const shell = mesh(new THREE.SphereGeometry(0.38, 20, 12), red); shell.scale.set(1.25, 0.55, 0.9); shell.position.y = 0.32; crab.add(shell);
  for (const s of [-1, 1]) {
    const st = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 6), red); st.position.set(s * 0.13, 0.55, 0.18); crab.add(st);
    const e = mesh(new THREE.SphereGeometry(0.07, 10, 8), M(0x111111)); e.position.set(s * 0.13, 0.69, 0.18); crab.add(e);
    const claw = mesh(new THREE.SphereGeometry(0.16, 12, 10), red); claw.scale.set(1.3, 0.8, 0.9); claw.position.set(s * 0.62, 0.38, 0.28); crab.add(claw);
    for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.45, 6), red); l.position.set(s * 0.45, 0.17, -0.15 + i * 0.15); l.rotation.z = s * 0.9; crab.add(l); crab.userData['leg' + s + i] = l; }
  }
  // 砂から出た2人：腰で折れたお辞儀のまま、頭から胴が真上を向くよう傾ける（足は砂の中）
  const people = [0, 1].map(p => {
    const f = makeSuit(p); const box = new THREE.Group(); box.add(f.g); scene.add(box);
    applyPose(f, p, { theta: TL.DIG_THETA, dy: 0 }); f.g.position.x = 0;
    box.rotation.z = (p ? -1 : 1) * (Math.PI - TL.DIG_THETA * Math.PI / 180 + Math.PI / 2 + LEAN);
    f.head.rotation.y = FACE[p]; // 顔をカメラへ向ける
    box.updateMatrixWorld(true);
    const h = f.head.getWorldPosition(V3());
    // 穴の跡（砂の断面に暗い帯）
    const tr = mesh(new THREE.PlaneGeometry(1.4, 8), new THREE.MeshBasicMaterial({ color: 0x5a3e1e, transparent: true, opacity: 0.55 })); tr.position.set((p ? 1 : -1) * HX, -5.2, -1.15); scene.add(tr);
    return { f, box, h };
  });
  function update(t) {
    people.forEach(({ box }, p) => {
      const t0 = p ? T.pop1 : T.pop0, k = clamp((t - t0) / 0.3), tau = t - t0;
      const over = tau > 0.3 ? 0.18 * Math.exp(-(tau - 0.3) * 9) * Math.cos((tau - 0.3) * 25) : 0;
      box.position.x = (p ? 1 : -1) * HX - people[p].h.x;
      box.position.y = lerp(-2.0, 0.3, Math.sin(k * Math.PI / 2)) + over - people[p].h.y;
    });
    // カニ：右から左へ横歩き
    const kc = clamp((t - T.crab0) / (T.crab1 - T.crab0));
    crab.position.set(lerp(4.2, -3.4, kc), 0, -1.0); crab.position.y = 0.02 * Math.abs(Math.sin(t * 18));
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) crab.userData['leg' + s + i].rotation.z = s * (0.9 + 0.3 * Math.sin(t * 18 + i * 2));
    const tb = t - T.beach;
    cam.position.set(0.4, 2.0, 8.9 - 0.4 * sstep(0, DUR - T.beach, tb)); cam.lookAt(0, -0.1, 0);
  }
  const anchors = people.map(({ f }, p) => () => { const h = f.head.getWorldPosition(V3()); return V3(h.x * 0.45, h.y + 0.85, 0); });
  return { scene, cam, update, samples: () => 4, bloom: () => 0.2, anchors };
}

// 数字の札：角度 → 頭が床の下何 m → 反対側まで あと何 km
function counterOf(t) {
  if (t >= T.beach) return { pill: '反対側まで', label: 'あと', num: '0', unit: 'km', popAt: T.beach };
  const L11 = LINES[11];
  // 最後（B）は中心を越えたら「あと◯km」へ。B の頭の高さ -29→-40 を 6400→0 km に
  const q = pose(1, t), hbB = headBottom(q.theta, q.dy);
  if (t > L11[0] && hbB < DIG_HEAD[4]) {
    const km = Math.max(0, Math.round(6400 * (1 - (DIG_HEAD[4] - hbB) / (DIG_HEAD[4] - DIG_HEAD[5])) / 100) * 100);
    return { pill: '反対側まで', label: 'あと', num: fmtJP(km), unit: 'km', popAt: -9 };
  }
  let idx = 0;
  for (let i = 0; i < 11; i++) { const at = i < 6 ? LINES[i][0] + 0.25 : LINES[i][0] + TL.DIG_DELAY + TL.DIG_LEN * 0.8; if (t >= at) idx = i; }
  const popAt = idx < 6 ? LINES[idx][0] + 0.25 : LINES[idx][0] + TL.DIG_DELAY + TL.DIG_LEN * 0.8;
  const pt = Math.max(popAt, T.counter);
  if (idx < 4) return { pill: 'お辞儀の深さ', num: String(BOW[idx]), unit: '度', popAt: pt };
  if (idx === 4) return { pill: 'お辞儀の深さ', label: '頭が床の下', num: '0', unit: 'm', popAt: pt };
  if (idx === 5) return { pill: 'お辞儀の深さ', label: '頭が床の下', num: '0.5', unit: 'm', popAt: pt };
  const m = DIG_DEPTH[idx - 6];
  return m >= 1000 ? { pill: 'お辞儀の深さ', label: '頭が床の下', num: fmtJP(m / 1000), unit: 'km', popAt: pt }
    : { pill: 'お辞儀の深さ', label: '頭が床の下', num: String(m), unit: 'm', popAt: pt };
}

export default function ({ ui }) {
  const stage = createStage(), under = buildUnder(stage), beach = buildBeach(stage);
  for (const b of ui.el.bubbles) b.style.fontSize = '52px';
  ui.el.title.style.top = '150px';
  function frame(t) {
    const sc = t < T.beach ? under : beach;
    stage.draw(sc, t, FPS);
    ui.title(t, '<b style="font-size:96px">いえいえ、こちらこそ</b><br>が止まらない', { to: T.title });
    ui.header(t, '「いえいえ、こちらこそ」が止まらない', { from: T.title - 0.25 });
    if (t >= T.counter) ui.counter(t, counterOf(t));
    // 声と同じ時刻に吹き出し（A は枠0、B は枠1）
    for (const p of [0, 1]) {
      const list = LINES.filter(L => L[1] === p && (t < T.beach) === (L[0] < T.beach)).map((L, i, a) => [L[0], L === LINES[LINES.length - 1] ? DUR : L[0] + Math.max(L[3] + 0.15, 0.75), L[2]]);
      ui.bubble(t, list, sc.anchors[p](), sc.cam, p);
    }
    ui.flash(t, T.beach, { pre: 0.15, post: 0.4 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
