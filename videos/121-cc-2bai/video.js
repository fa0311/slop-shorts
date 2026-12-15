// 121 もしもメールのCCが返信のたびに2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもメールのCCが返信のたびに2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, R, CUT, clamp, lerp, sstep, nAt, ccText } = TL;
const FONT = '"Noto Sans CJK JP", sans-serif';
const SKIN = 0xffd9b3;
const SHIRTS = [0x2b3340, 0x5a6270, 0xd8dde3, 0x1f2a44, 0x7a6a58, 0xe5484d, 0x22b573, 0x8b5cf6, 0xf5b301, 0x4b5a6e];
const NAMES = ['大森', '小川', '石田', '森', '岡本', '原', '松井', '中野', '藤田', '吉田', '上野', '平野', '北村', '内田', '杉山'];
const AVA = ['#e5484d', '#2f7df6', '#22b573', '#f5b301', '#8b5cf6', '#ff7a45', '#14b8a6', '#ec4899'];
const nameOf = k => (k === 10 ? '社長' : NAMES[(k - 1) % NAMES.length]);
// ping の届く時刻（段のあと何秒で光るか、の計算用）
const PINGS = R.slice(1);
const lastPing = (t, from = 0) => { let p = -99; for (const x of PINGS) if (x <= t && x >= from) p = x; return p; };

// ============ 画面の絵（独自の単純なメール画面） ============
const SW = 768, SH = 1024, PX = 480; // 画面の canvas と、1単位あたりの px
const BAR = '#2e5e4e', BAR2 = '#e9f2ee';
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function topBar(g, title) {
  g.fillStyle = BAR; g.fillRect(0, 0, SW, 100);
  // 封筒の絵
  g.fillStyle = '#fff'; roundRect(g, 26, 26, 66, 48, 6); g.fill();
  g.strokeStyle = BAR; g.lineWidth = 5; g.beginPath(); g.moveTo(30, 32); g.lineTo(59, 56); g.lineTo(88, 32); g.stroke();
  g.fillStyle = '#fff'; g.font = `bold 50px ${FONT}`; g.textBaseline = 'middle'; g.fillText(title, 112, 52);
}
function avatar(g, x, y, r, col, ch) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = `bold ${Math.round(r * 1.05)}px ${FONT}`; g.textAlign = 'center'; g.fillText(ch, x, y + 2); g.textAlign = 'left';
}
function row(g, y, h, name, text, { col = '#888', gold = false, bold = false, size = 60 } = {}) {
  g.fillStyle = gold ? '#ffe9a8' : '#fff'; g.fillRect(0, y, SW, h);
  g.fillStyle = '#d6dde2'; g.fillRect(0, y + h - 3, SW, 3);
  avatar(g, 62, y + h / 2, 40, gold ? '#c99a00' : col, name[0]);
  g.textBaseline = 'middle';
  g.fillStyle = gold ? '#7a5a00' : '#6b7480'; g.font = `bold 34px ${FONT}`; g.fillText(name, 122, y + 34);
  g.fillStyle = '#1b2026'; g.font = `bold ${size}px ${FONT}`; g.fillText(text, 122, y + h / 2 + 22);
  if (bold) { g.fillStyle = '#e5484d'; g.beginPath(); g.arc(SW - 40, y + h / 2, 14, 0, TAU); g.fill(); }
}
// 状態 s に応じて主人公の画面を描く
function drawScreen(g, s) {
  g.fillStyle = '#f3f6f8'; g.fillRect(0, 0, SW, SH);
  if (s.mode === 'compose' || s.mode === 'thread') {
    topBar(g, s.mode === 'compose' ? '新しいメール' : '受信箱');
    // 件名の行（件名の文字は別の板で、画面の外まで伸びる）
    g.fillStyle = '#fff'; g.fillRect(0, 100, SW, 96); g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.textBaseline = 'middle'; g.fillText('件名', 22, 148);
    // 宛先と CC
    g.fillStyle = BAR2; g.fillRect(0, 196, SW, 80);
    g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.fillText('宛先', 22, 236); g.fillStyle = '#1b2026'; g.font = `bold 44px ${FONT}`; g.fillText('部長', 112, 237);
    g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.fillText('CC', 300, 236);
    g.fillStyle = '#d12f2f'; g.font = `bold 48px ${FONT}`; g.fillText(ccText(Math.max(0, s.n)) + '人', 360, 238);
    if (s.mode === 'compose') {
      g.fillStyle = '#fff'; g.fillRect(0, 276, SW, SH - 276);
      const msg = '会議室、14時で\nいいですか'.slice(0, s.typed);
      g.fillStyle = '#1b2026'; g.font = `bold 70px ${FONT}`; msg.split('\n').forEach((l, i) => g.fillText(l, 40, 360 + i * 96));
      // 送信ボタン
      g.fillStyle = s.press ? '#1d4a3c' : '#3aa37a'; roundRect(g, SW - 290, SH - 170, 250, 110, 22); g.fill();
      g.fillStyle = '#fff'; g.font = `bold 58px ${FONT}`; g.textAlign = 'center'; g.fillText('送信', SW - 165, SH - 113); g.textAlign = 'left';
      return;
    }
    // 届いた返信（新しい順）。いちばん下に自分の送ったメール
    const list = [];
    for (let k = s.n; k >= 1 && list.length < 6; k--) list.push(k);
    let y = 276; const h = 148;
    for (const k of list) { row(g, y, h, nameOf(k), '承知しました', { col: AVA[k % AVA.length], gold: k === 10 }); y += h; }
    if (y < SH) row(g, y, h, '自分', '会議室、14時でいいですか', { col: '#2f7df6', size: 44 });
    return;
  }
  if (s.mode === 'inbox') {
    const h = 150; let y = 220 - h + h * s.slide; // 部長の行が上から入る
    row(g, y, h, '部長', 'すみません、見落…', { gold: true, bold: true }); y += h;
    for (let k = 0; y < SH; k++, y += h) row(g, y, h, NAMES[(k * 7 + 3) % NAMES.length], '承知しました', { col: AVA[k % AVA.length] });
    g.fillStyle = '#fff'; g.fillRect(0, 100, SW, 120);
    g.textBaseline = 'middle';
    g.fillStyle = '#1b2026'; g.font = `bold 46px ${FONT}`; g.fillText('受信', 24, 162);
    g.fillStyle = '#d12f2f'; g.font = `bold 72px ${FONT}`; g.fillText('85億通', 140, 164);
    g.fillStyle = '#d6dde2'; g.fillRect(0, 217, SW, 3);
    topBar(g, '受信箱');
    return;
  }
  // open：部長からの1通を開いた画面
  topBar(g, '受信箱');
  g.fillStyle = '#fff'; g.fillRect(0, 100, SW, SH - 100);
  g.textBaseline = 'middle';
  g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.fillText('差出人', 22, 160);
  avatar(g, 190, 160, 34, '#c99a00', '部'); g.fillStyle = '#1b2026'; g.font = `bold 52px ${FONT}`; g.fillText('部長', 240, 162);
  g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.fillText('宛先', 22, 262);
  g.fillStyle = '#d12f2f'; roundRect(g, 120, 214, 360, 96, 18); g.fill();
  g.fillStyle = '#fff'; g.font = `bold 58px ${FONT}`; g.fillText('全員に返信', 152, 264);
  g.fillStyle = '#6b7480'; g.font = `bold 36px ${FONT}`; g.fillText('件名', 22, 364);
  g.fillStyle = '#1b2026'; g.font = `bold 40px ${FONT}`; g.fillText('Re:'.repeat(12) + '…', 112, 366);
  g.fillStyle = '#d6dde2'; g.fillRect(0, 412, SW, 4);
  g.fillStyle = '#1b2026'; g.font = `bold 66px ${FONT}`;
  ['すみません、', '見落としていました。', '何の件でしたっけ'].forEach((l, i) => g.fillText(l, 40, 520 + i * 110));
}
function screenState(t) {
  if (t >= CUT.end) {
    if (t < CUT.open) return { mode: 'inbox', slide: Math.round(sstep(CUT.bucho, CUT.bucho + 0.3, t) * 20) / 20 };
    return { mode: 'open' };
  }
  const n = nAt(t);
  if (n < 0) return { mode: 'compose', n: 0, typed: Math.floor(clamp((t - 0.15) / 0.75) * 14), press: t > R[0] - 0.12 };
  return { mode: 'thread', n };
}

// 返信を受けた画面（ほかの人の机に置く）
const ackTex = () => canvasTex(256, 340, (g, w, h) => {
  g.fillStyle = '#f3f6f8'; g.fillRect(0, 0, w, h); g.fillStyle = BAR; g.fillRect(0, 0, w, 40);
  g.fillStyle = '#fff'; g.fillRect(14, 10, 26, 20);
  for (let i = 0; i < 3; i++) { g.fillStyle = '#fff'; g.fillRect(0, 50 + i * 96, w, 90); g.fillStyle = AVA[i]; g.beginPath(); g.arc(30, 95 + i * 96, 18, 0, TAU); g.fill(); g.fillStyle = '#1b2026'; g.font = `bold 30px ${FONT}`; g.textBaseline = 'middle'; g.fillText('承知しました', 56, 97 + i * 96); }
});

// ============ 場面1: 職場（主人公の机と、部の全員） ============
function buildOffice(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe6ee);
  scene.fog = new THREE.Fog(0xdfe6ee, 40, 90);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.75, sun: 1.3, pos: [6, 16, 10], range: 24, env: 0.35 });
  const carpet = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7f8aa0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#737e94'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, [30, 30]);
  const floor = mesh(new THREE.PlaneGeometry(120, 120), M(0xffffff, { map: carpet, roughness: 0.95 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = -20; scene.add(floor);

  const deskM = M(0xd9c3a0, { roughness: 0.6 }), legM = M(0x5b6170, { metalness: 0.4, roughness: 0.4 }), frameM = M(0x22262e, { roughness: 0.4 });
  const ACK = ackTex();
  // 机1つ（モニターは +z 向き）。dir = 1 なら +z、-1 なら -z を向く
  function desk(x, z, dir, big) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g);
    const top = mesh(new THREE.BoxGeometry(2.8, 0.1, 1.5), deskM); top.position.set(0, 1.2, 0.2); g.add(top);
    for (const lx of [-1.3, 1.3]) { const l = mesh(new THREE.BoxGeometry(0.08, 1.2, 1.3), legM); l.position.set(lx, 0.6, 0.2); g.add(l); }
    const stand = mesh(new THREE.BoxGeometry(0.16, 0.5, 0.12), frameM); stand.position.set(0, 1.45, -0.2); g.add(stand);
    const fr = mesh(new THREE.BoxGeometry(1.74, 2.27, 0.1), frameM); fr.position.set(0, 2.6, -0.26); g.add(fr);
    const scrM = new THREE.MeshBasicMaterial({ color: 0x404850, map: big ? null : ACK, toneMapped: false });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.13), scrM); scr.position.set(0, 2.6, -0.205); g.add(scr);
    const kb = mesh(new THREE.BoxGeometry(1.1, 0.05, 0.36), M(0xe8eaee)); kb.position.set(0, 1.28, 0.45); g.add(kb);
    return { g, scr, scrM };
  }
  // 主人公の机（原点）
  const heroDesk = desk(0, 0, 1, true);
  const scrCanvas = document.createElement('canvas'); scrCanvas.width = SW; scrCanvas.height = SH;
  const scrTex = new THREE.CanvasTexture(scrCanvas); scrTex.colorSpace = THREE.SRGBColorSpace; scrTex.anisotropy = 8;
  heroDesk.scrM.map = scrTex; heroDesk.scrM.color.setScalar(1); heroDesk.scrM.needsUpdate = true;
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(-1.0, 0, 1.9); hero.g.rotation.y = Math.PI; scene.add(hero.g);

  // 件名の板（画面の外まで伸びる）
  const subC = document.createElement('canvas'); subC.width = 4096; subC.height = 96;
  const subTex = new THREE.CanvasTexture(subC); subTex.colorSpace = THREE.SRGBColorSpace; subTex.anisotropy = 8;
  const subGeo = new THREE.PlaneGeometry(1, 96 / PX); subGeo.translate(0.5, 0, 0);
  const sub = new THREE.Mesh(subGeo, new THREE.MeshBasicMaterial({ map: subTex, toneMapped: false })); scene.add(sub);
  sub.position.set(-0.8 + 112 / PX, 2.6 + (SH / 2 - 148) / PX, 0.12 - 0.26 + 0.06);
  let subKey = '';
  function setSubject(n) {
    const key = String(n); if (key === subKey) return; subKey = key;
    const g = subC.getContext('2d'), text = 'Re:'.repeat(Math.max(0, n)) + '会議室の件';
    g.font = `bold 60px ${FONT}`; const w = Math.ceil(g.measureText(text).width) + 30;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 4096, 96); g.fillStyle = '#1b2026'; g.textBaseline = 'middle'; g.fillText(text, 6, 50);
    subTex.repeat.set(w / 4096, 1); subTex.offset.set(0, 0); subTex.needsUpdate = true; sub.scale.x = w / PX;
  }
  let scrKey = '';
  function setScreen(t) {
    const s = screenState(t), key = JSON.stringify(s); if (key === scrKey) return; scrKey = key;
    drawScreen(scrCanvas.getContext('2d'), s); scrTex.needsUpdate = true;
  }

  // 部の人たち（主人公の机を囲む島）
  const r = rng(5), staff = [];
  const COLS = [-9.6, -6.4, -3.2, 0, 3.2, 6.4, 9.6], ROWS = [[0, 1], [-1.95, -1], [-7, 1], [-8.95, -1], [-14, 1], [-15.95, -1]];
  for (const [z, dir] of ROWS) for (const x of COLS) {
    if (x === 0 && z === 0) continue;
    const d = desk(x, z, dir, false);
    const f = makeFigure({ shirt: SHIRTS[Math.floor(r() * SHIRTS.length)] });
    f.g.position.set(x, 0, z + dir * 1.75); f.g.rotation.y = dir > 0 ? Math.PI : 0; scene.add(f.g);
    const dist = Math.hypot(x, z * 0.8);
    staff.push({ d, f, look: (r() - 0.5) * 2.2, lean: 0.1 + r() * 0.25, delay: 0.05 + dist * 0.025 + r() * 0.08 });
  }

  const look = V3();
  function update(t) {
    const ochi = t >= CUT.end;
    setScreen(t);
    const n = Math.max(0, nAt(t)); setSubject(ochi ? 0 : n); sub.visible = !ochi;
    // 主人公：画面を見ている。1通目で振り返って「だれ？」
    const who = sstep(R[1] + 0.1, R[1] + 0.3, t) * (1 - sstep(3.8, 4.1, t));
    hero.g.rotation.y = Math.PI + 1.4 * who; hero.head.rotation.set(-0.1 + 0.15 * who, 0.9 * who, 0);
    hero.armR.rotation.x = -0.9 - (t < R[0] ? 0.08 * Math.sin(t * 28) : 0) - 0.15 * bump(t, R[0] - 0.05, 0.08); hero.armL.rotation.x = -0.8;
    hero.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * who));
    // 部の人：5通目で全員がいっせいに自分の画面を見る
    for (const s of staff) {
      const k = t >= CUT.close && !ochi ? 1 : sstep(R[5] + s.delay, R[5] + s.delay + 0.18, t);
      s.f.head.rotation.set(-0.15 * k, s.look * (1 - k), 0); s.f.inner.rotation.x = -s.lean * (1 - k) + 0.15 * k;
      s.f.eyes.forEach(e => e.scale.setScalar(1 + 0.5 * k));
      const p = lastPing(t, R[5]); const fl = p > 0 ? Math.exp(-(t - p - s.delay) * 4) * (t > p + s.delay ? 1 : 0) : 0;
      s.d.scrM.color.setScalar(lerp(0.35, 1.0, k) + 1.2 * fl);
    }
    // カメラ
    if (ochi) {
      const z = sstep(CUT.zoom, CUT.cc, t);
      cam.position.set(lerp(0, -0.12, z), lerp(2.86, 3.05, z), lerp(4.95, 2.8, z)); look.set(lerp(0, -0.12, z), lerp(2.78, 3.0, z), 0);
    } else if (t < CUT.close) {
      const push = sstep(0, CUT.pull, t) * 0.2, pull = sstep(CUT.pull, R[5] + 0.1, t), far = sstep(R[5], CUT.close, t);
      const side = sstep(R[1] + 0.05, R[1] + 0.35, t) * (1 - sstep(3.85, 4.25, t));
      cam.position.set(lerp(0.3, -2.7, side), lerp(2.95, 3.5, side), lerp(4.95 - push, 4.9, side));
      look.set(lerp(0.05, -0.2, side), lerp(2.78, 2.6, side), lerp(0, 0.7, side));
      cam.position.lerp(V3(0, 16 + 3 * far, 13 + 3 * far), pull); look.lerp(V3(0, 0, -9), pull);
    } else {
      const k = sstep(CUT.close + 0.6, CUT.city, t);
      cam.position.set(lerp(0.4, 1.8, k), lerp(3.0, 7.5, k), lerp(6.0, 10.5, k)); look.set(lerp(0.4, 1.8, k), lerp(2.8, 2.6, k), 0);
    }
    cam.lookAt(look);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.75, 0)) };
  return { scene, cam, update, samples: t => (t >= CUT.cc - 0.05 ? 1 : 6), bloom: () => 0.25, anchors };
}

// ============ 場面2: 上空から見た街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2440);
  scene.fog = new THREE.Fog(0x1b2440, 120, 320);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 2000);
  lights(scene, stage, { amb: 0.35, sun: 0.6, pos: [60, 120, 40], range: 120, env: 0.15, size: 2048 });
  const ground = mesh(new THREE.PlaneGeometry(2000, 2000), M(0x2a3142, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const winT = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) g.fillRect(5 + x * 20, 6 + y * 15, 13, 9); });
  const NG = 13, SP = 7, r = rng(15), bs = [];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) {
    if (r() < 0.08) continue; const x = ix * SP, z = iz * SP, d = Math.hypot(x, z);
    const h = ix === 0 && iz === 0 ? 30 : 5 + r() ** 1.5 * 22; bs.push({ x, z, d, h, w: 4 + r() * 1.5 });
  }
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const body = new THREE.InstancedMesh(geo, M(0x4a5568, { roughness: 0.8 }), bs.length);
  const glowM = new THREE.MeshBasicMaterial({ map: winT, color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const glow = new THREE.InstancedMesh(geo, glowM, bs.length);
  const D = new THREE.Object3D(), c = new THREE.Color();
  bs.forEach((b, i) => {
    D.position.set(b.x, 0, b.z); D.scale.set(b.w, b.h, b.w); D.updateMatrix(); body.setMatrixAt(i, D.matrix);
    D.scale.set(b.w + 0.06, b.h, b.w + 0.06); D.updateMatrix(); glow.setMatrixAt(i, D.matrix);
    body.setColorAt(i, c.setHSL(0.6, 0.12, 0.28 + r() * 0.12));
  });
  winT.repeat.set(1, 1);
  body.castShadow = body.receiveShadow = true; scene.add(body, glow);
  glow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(bs.length * 3), 3);
  const WAVE = 45; // 光の波の速さ（単位/秒）
  function update(t) {
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i]; let k = 0.04;
      for (const p of PINGS) { if (p < CUT.city - 0.01 || p > t) continue; const tau = t - p - b.d / WAVE; if (tau > 0) k = Math.max(k, 1.8 * Math.exp(-tau * 7)); }
      glow.instanceColor.setXYZ(i, k, k * 0.85, k * 0.45);
    }
    glow.instanceColor.needsUpdate = true;
    const k = sstep(CUT.city, CUT.server, t);
    cam.position.set(0, lerp(80, 130, k), lerp(70, 105, k)); cam.lookAt(0, 0, lerp(-8, -12, k));
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.7 };
}

// ============ 場面3: 機械室 ============
function buildServer(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x10141c);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.0, pos: [4, 14, 8], range: 16, env: 0.3 });
  const blue = new THREE.PointLight(0x6fa8ff, 20, 30); blue.position.set(0, 7, -6); scene.add(blue);
  const tile = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9aa3b0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a8390'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, [40, 40]);
  const floor = mesh(new THREE.PlaneGeometry(80, 80), M(0xffffff, { map: tile, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rackT = canvasTex(128, 384, (g, w, h) => { g.fillStyle = '#1d222b'; g.fillRect(0, 0, w, h); for (let y = 0; y < 12; y++) { g.fillStyle = '#2c333f'; g.fillRect(8, 8 + y * 31, w - 16, 26); } });
  const ledT = canvasTex(128, 384, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const rr = rng(3); for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) if (rr() < 0.7) { g.fillStyle = rr() < 0.3 ? '#ff5a3c' : '#3cff8a'; g.fillRect(16 + x * 18, 16 + y * 31, 9, 9); } });
  const racks = [], puffs = [], r = rng(9);
  const ledM = new THREE.MeshBasicMaterial({ map: ledT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const puffGeo = new THREE.SphereGeometry(1, 16, 12);
  for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
    const x = side * 2.4, z = 4 - i * 1.7;
    const rk = mesh(new THREE.BoxGeometry(1.3, 4.2, 1.5), [M(0x1d222b), M(0x1d222b), M(0x2a303a), M(0x1d222b), M(0xffffff, { map: rackT }), M(0x1d222b)]);
    rk.position.set(x, 2.1, z); rk.rotation.y = -side * Math.PI / 2; scene.add(rk);
    const led = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.2), ledM); led.position.set(x - side * 0.76, 2.1, z); led.rotation.y = -side * Math.PI / 2; scene.add(led);
    racks.push({ x, z });
    for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 1, transparent: true, opacity: 0, depthWrite: false })); scene.add(m); puffs.push({ m, x: x + (r() - 0.5) * 0.6, z: z + (r() - 0.5) * 0.8, ph: r(), sp: 0.7 + r() * 0.5 }); }
  }
  // 係の人（うちわであおぐ）
  const man = makeFigure({ shirt: 0x5b7a99, standing: true }); man.g.position.set(-0.4, 0, 3.2); man.g.rotation.y = -0.6; scene.add(man.g);
  const fan = new THREE.Group(); fan.position.set(0, -0.95, 0); man.armR.add(fan);
  const stick = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), M(0x8a5a2b)); stick.position.y = -0.2; fan.add(stick);
  const face = mesh(new THREE.CircleGeometry(0.42, 32), M(0xff8fa3, { side: THREE.DoubleSide })); face.position.y = -0.75; fan.add(face);
  function update(t) {
    const tau = t - CUT.server, smoke = 0.35 + 0.65 * sstep(CUT.server, CUT.street, t);
    const p = lastPing(t, CUT.server - 0.01); ledM.color.setScalar(0.6 + 1.6 * Math.exp(-(t - p) * 5));
    for (const q of puffs) {
      const ph = (q.ph + tau * q.sp) % 1;
      q.m.position.set(q.x + 0.3 * Math.sin(ph * 5 + q.x), 4.3 + 2.8 * ph, q.z); q.m.scale.setScalar(0.35 + 0.9 * ph * smoke);
      q.m.material.opacity = 0.85 * smoke * Math.sin(Math.PI * ph);
    }
    const w = Math.sin(TAU * 4 * tau);
    man.armR.rotation.set(-1.6 + 0.45 * w, 0, 0.5); fan.rotation.set(0.6 * w, 0, 0);
    man.armL.rotation.set(-0.3, 0, -0.3); man.head.rotation.set(0.05, 0.3, 0); man.eyes.forEach(e => e.scale.set(1.3, 1.3, 1)); man.mouth.scale.set(1.5, 1.6, 0.4);
    man.inner.rotation.z = 0.04 * w;
    const k = sstep(CUT.server, CUT.street, t);
    cam.position.set(lerp(1.2, 1.4, k), lerp(3.4, 5.6, k), lerp(8.5, 13.5, k)); cam.lookAt(-0.3, lerp(2.4, 2.6, k), lerp(1.5, -2, k));
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.45 };
}

// ============ 場面4: 町（立ち止まってスマホを見る） ============
const phoneTex = () => canvasTex(256, 448, (g, w, h) => {
  g.fillStyle = '#111'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3f6f8'; roundRect(g, 12, 12, w - 24, h - 24, 18); g.fill();
  g.fillStyle = BAR; g.fillRect(12, 30, w - 24, 50);
  g.fillStyle = '#1b2026'; g.font = `bold 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('承知', w / 2, 200); g.fillText('しました', w / 2, 290);
});
function makePhone(tex) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.74, 0.05), M(0x15171b), false));
  const scrM = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.7), scrM); s.position.z = -0.03; s.rotation.y = Math.PI; g.add(s);
  return { g, scrM };
}
function buildStreet(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fc8ee);
  scene.fog = new THREE.Fog(0x9fc8ee, 50, 140);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.7, sun: 1.5, pos: [10, 20, 14], range: 30, env: 0.3 });
  const road = mesh(new THREE.PlaneGeometry(26, 200), M(0x6c7079, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.z = -60; scene.add(road);
  for (const x of [-16, 16]) { const sw = mesh(new THREE.BoxGeometry(6, 0.2, 200), M(0xbfb8aa)); sw.position.set(x, 0.1, -60); scene.add(sw); }
  for (let i = -2; i < 14; i++) { const l = mesh(new THREE.PlaneGeometry(0.4, 3), M(0xf2f2f2), false); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.02, 6 - i * 7); scene.add(l); }
  const r = rng(21), pal = [0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0, 0xf0e2a8];
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 20); }, [2, 3]);
  for (const side of [-1, 1]) for (let i = 0; i < 16; i++) { const h = 8 + r() * 16; const b = mesh(new THREE.BoxGeometry(8, h, 7.5), M(pal[Math.floor(r() * pal.length)], { map: winT })); b.position.set(side * 23, h / 2, 4 - i * 8); scene.add(b); }
  const PT = phoneTex(), people = [];
  const N = 64;
  for (let i = 0; i < N; i++) {
    const f = makeFigure({ shirt: SHIRTS[Math.floor(r() * SHIRTS.length)], standing: true });
    const x = i === 0 ? 0.9 : (r() - 0.5) * 34, z = i === 0 ? 4.6 : 2 - r() * 46;
    const yaw = i === 0 ? Math.PI * 0.92 : (r() < 0.6 ? (r() - 0.5) * 1.4 : Math.PI + (r() - 0.5) * 1.4);
    f.g.position.set(x, 0, z); f.g.rotation.y = yaw; scene.add(f.g);
    const ph = makePhone(PT); ph.g.position.set(i === 0 ? -0.5 : -0.32, 2.0, i === 0 ? 0.9 : 0.7); ph.g.rotation.set(0.6, -0.35, 0); f.inner.add(ph.g);
    people.push({ f, ph, big: i === 0 ? 2.2 : 1, x, z, yaw, speed: 1.2 + r() * 0.8, delay: i === 0 ? 0 : r() * 0.3, step: r() * TAU });
  }
  function update(t) {
    const tau = t - CUT.street;
    for (const p of people) {
      const stop = sstep(0.15 + p.delay, 0.45 + p.delay, tau);
      const walk = p === people[0] ? 0 : Math.min(tau, 0.15 + p.delay) * p.speed;
      p.f.g.position.set(p.x + Math.sin(p.yaw) * walk, 0.08 * Math.abs(Math.sin(tau * 9 + p.step)) * (1 - stop), p.z + Math.cos(p.yaw) * walk);
      p.f.armR.rotation.set(-1.25 * stop + 0.4 * Math.sin(tau * 9 + p.step) * (1 - stop), 0, 0.25 * stop);
      p.f.armL.rotation.set(-1.25 * stop - 0.4 * Math.sin(tau * 9 + p.step) * (1 - stop), 0, -0.25 * stop);
      p.f.head.rotation.x = 0.4 * stop; p.ph.g.scale.setScalar(stop < 0.05 ? 0.001 : stop * p.big);
      const q = lastPing(t, CUT.street - 0.01); p.ph.scrM.color.setScalar(0.9 + 0.8 * Math.exp(-(t - q - p.delay * 0.5) * 5) * (t > q + p.delay * 0.5 ? 1 : 0));
    }
    // 1人目の肩ごしにスマホを見てから、引いて町を見せる
    const k = sstep(CUT.street + 0.7, CUT.space, t);
    cam.position.set(lerp(2.6, 3, k), lerp(4.0, 16, k), lerp(6.6, 22, k)); cam.lookAt(lerp(1.35, 0, k), lerp(2.0, 1, k), lerp(3.7, -10, k));
  }
  return { scene, cam, update, samples: () => 6, bloom: () => 0.3 };
}

// ============ 場面5: 宇宙から（地球の夜の側が光る） ============
function makeISS() {
  const g = new THREE.Group(), w = M(0xdfe3e8, { roughness: 0.4, metalness: 0.3 }), pnl = M(0x2a3d7a, { roughness: 0.3, metalness: 0.5, emissive: 0x0a1230 });
  const truss = mesh(new THREE.BoxGeometry(7, 0.22, 0.22), w); g.add(truss);
  for (const x of [-3, -2, 2, 3]) for (const y of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.8, 0.03, 1.6), pnl); p.position.set(x, 0, y * 1.0); g.add(p); }
  for (let i = 0; i < 3; i++) { const c = mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.2, 16), w); c.rotation.x = Math.PI / 2; c.position.set(0, -0.3, -0.4 + i * 1.1); g.add(c); }
  return g;
}
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.5, 6000);
  const sunDir = V3(-0.85, 0.25, -0.45).normalize();
  scene.add(makeStars(2200, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.3)); const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  // 夜の側の明かり
  const r = rng(77), N = 5000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), dl = new Float32Array(N), base = [];
  const start = V3(0.2, 0.3, 1).normalize();
  for (let i = 0; i < N; i++) {
    let v; do { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); v = V3(s * Math.cos(a), u, s * Math.sin(a)); } while (v.dot(sunDir) > 0.05);
    v.multiplyScalar(10.06); pos.set([v.x, v.y, v.z], i * 3); dl[i] = Math.acos(clamp(v.clone().normalize().dot(start), -1, 1)) * 0.35 + r() * 0.12; base.push(0.6 + r() * 0.8);
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 3.5, sizeAttenuation: false, vertexColors: true, toneMapped: false })); pts.frustumCulled = false; scene.add(pts);
  const iss = makeISS(); iss.position.set(2.9, -3.0, 30); iss.scale.setScalar(0.35); iss.rotation.set(0.5, -0.4, 0.2); scene.add(iss);
  function update(t) {
    const tau = t - CUT.space;
    for (let i = 0; i < N; i++) { const k = sstep(dl[i], dl[i] + 0.15, tau); const v = k * base[i] * 2.2; col[i * 3] = v; col[i * 3 + 1] = v * 0.85; col[i * 3 + 2] = v * 0.5; }
    pg.attributes.color.needsUpdate = true;
    earth.g.rotation.y = 0.2 + tau * 0.03;
    iss.rotation.y = -0.4 + tau * 0.08;
    const k = sstep(CUT.space, CUT.iss, t);
    cam.position.set(lerp(2, 3, k), lerp(-1.5, -1, k), lerp(40, 50, k)); cam.lookAt(0, -2.5, 0);
  }
  return { scene, cam, update, samples: () => 2, bloom: () => 0.8 };
}

// ============ 場面6: 宇宙ステーションの中 ============
function buildISS(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0b0e14);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 200);
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 0.45));
  const l = new THREE.PointLight(0xffffff, 6, 20); l.position.set(0, 1.2, 1); scene.add(l);
  const wallT = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#d9dde2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#aab1ba'; g.lineWidth = 4;
    for (let x = 0; x < w; x += 64) { g.strokeRect(x + 3, 3, 58, h - 6); }
    const rr = rng(4); for (let i = 0; i < 14; i++) { g.fillStyle = ['#3d5a80', '#e5484d', '#f5b301', '#22b573', '#8892a0'][Math.floor(rr() * 5)]; g.fillRect(rr() * w, rr() * h, 18 + rr() * 30, 10 + rr() * 26); }
  }, [3, 4]);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 20, 32, 1, true), new THREE.MeshStandardMaterial({ map: wallT, side: THREE.BackSide, roughness: 0.8 }));
  tube.rotation.x = Math.PI / 2; tube.position.z = -4; scene.add(tube);
  // 奥の丸窓から見える夜の地球
  const winT = canvasTex(512, 512, (g, w) => {
    g.fillStyle = '#02030a'; g.fillRect(0, 0, w, w); g.fillStyle = '#0a1a3a'; g.beginPath(); g.arc(w / 2, w * 1.25, w * 0.9, 0, TAU); g.fill();
    const rr = rng(6); for (let i = 0; i < 700; i++) { const a = -Math.PI / 2 + (rr() - 0.5) * 1.6, d = rr() * w * 0.88; const x = w / 2 + Math.cos(a) * d, y = w * 1.25 + Math.sin(a) * d; if (y < w) { g.fillStyle = `rgba(255,220,140,${0.5 + rr() * 0.5})`; g.fillRect(x, y, 3, 3); } }
  });
  const win = new THREE.Mesh(new THREE.CircleGeometry(1.5, 48), new THREE.MeshBasicMaterial({ map: winT, toneMapped: false })); win.position.set(0, 0, -13.9); scene.add(win);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshStandardMaterial({ map: wallT })); cap.position.z = -13.95; scene.add(cap);
  const ring = mesh(new THREE.TorusGeometry(1.5, 0.12, 12, 48), M(0x8892a0, { metalness: 0.5 })); ring.position.z = -13.85; scene.add(ring);
  for (let i = 0; i < 6; i++) { const h = mesh(new THREE.BoxGeometry(0.08, 0.08, 1.4), M(0xf5b301)); const a = i % 2 ? 0.9 : -0.9; h.position.set(Math.sin(a) * 2.1, Math.cos(a) * 2.1, 2 - Math.floor(i / 2) * 4); scene.add(h); }
  const astro = makeFigure({ shirt: 0xc9ced6, standing: true }); astro.g.rotation.order = 'YXZ'; astro.stool.visible = false; scene.add(astro.g);
  const ph = makePhone(phoneTex()); ph.g.position.set(-0.5, 2.0, 0.9); ph.g.rotation.set(0.6, -0.35, 0); ph.g.scale.setScalar(2.2); astro.inner.add(ph.g);
  function update(t) {
    const tau = t - CUT.iss, ring = sstep(CUT.issPing, CUT.issPing + 0.25, t);
    astro.g.position.set(0.1 * Math.sin(tau * 0.8), -1.6 + 0.12 * Math.sin(tau * 1.1), -1.2);
    astro.g.rotation.set(0.12 * Math.sin(tau * 0.6), Math.PI - 0.35 + 0.1 * Math.sin(tau * 0.5), 0.2 + 0.08 * Math.sin(tau * 0.7));
    astro.armR.rotation.set(-0.6 - 0.65 * ring, 0, 0.3 * ring); astro.armL.rotation.set(-0.6 - 0.65 * ring, 0, -0.3 * ring);
    astro.head.rotation.x = 0.35 * ring; astro.eyes.forEach(e => e.scale.setScalar(1 + 0.4 * ring));
    ph.scrM.color.setScalar(0.85 + 1.2 * (t > CUT.issPing ? Math.exp(-(t - CUT.issPing) * 3) : 0));
    const k = sstep(CUT.iss, CUT.end, t);
    cam.position.set(lerp(1.5, 1.6, k), lerp(1.35, 1.5, k), lerp(1.4, 2.6, k)); cam.lookAt(0.4, 0.3, -2.6);
  }
  return { scene, cam, update, samples: () => 2, bloom: () => 0.2 };
}

const HEADER = 'もしもCCが返信のたびに2倍になったら';
const STAMPS = TL.STAMPS.map(([n, text]) => [R[n] + 0.05, text, 1.4]);
export default function ({ ui }) {
  const stage = createStage();
  const office = buildOffice(stage), city = buildCity(stage), server = buildServer(stage), street = buildStreet(stage), space = buildSpace(stage), iss = buildISS(stage);
  const pick = t => (t >= CUT.end ? office : t >= CUT.iss ? iss : t >= CUT.space ? space : t >= CUT.street ? street : t >= CUT.server ? server : t >= CUT.city ? city : office);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもメールのCCが<br><b>返信のたびに2倍</b><br>になったら', { to: CUT.title });
    ui.header(t, HEADER, { from: CUT.title - 0.2 });
    if (t >= CUT.title) {
      if (t >= CUT.cc) ui.counter(t, { pill: '返信 34通目', label: 'CC', num: '170億', unit: '人', color: '#ff5a3c', popAt: CUT.cc });
      else { const n = Math.max(0, nAt(t)); ui.counter(t, { pill: `返信 ${n}通目`, label: 'CC', num: ccText(n), unit: '人', color: n >= 20 ? '#ff5a3c' : '#ffe033', popAt: n > 0 ? R[n] : -9 }); }
    }
    ui.stamp(t, STAMPS);
    if (sc === office) ui.bubble(t, [[R[1] + 0.25, R[1] + 1.15, 'だれ？']], office.anchors.hero(), office.cam, 0);
    ui.flash(t, CUT.close, { pre: 0.05, post: 0.25 }); ui.flash(t, CUT.city, { pre: 0.05, post: 0.25 }); ui.flash(t, CUT.server, { pre: 0.05, post: 0.25 });
    ui.flash(t, CUT.street, { pre: 0.05, post: 0.25 }); ui.flash(t, CUT.space, { pre: 0.05, post: 0.3 });
    ui.fade(t, CUT.iss, 0.12); ui.fade(t, CUT.end, 0.3); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
