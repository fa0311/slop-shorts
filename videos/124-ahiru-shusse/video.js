// 104 デバッグ用のアヒルが先に出世した
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import { DUR, FPS, CYCLES, T, BOSS_HZ } from './timeline.js';

export const meta = { title: 'デバッグ用のアヒルが先に出世した', duration: DUR, fps: FPS };
const SANS = '"Noto Sans CJK JP"';
const TALK = 'ここで null が来て…', AHA = 'あっ';

// ============ 小道具 ============
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const box = (w, h, d, mat, x, y, z, parent, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, shadow); m.position.set(x, y, z); parent.add(m); return m; };
const ball = (r, mat, x, y, z, parent, s = [1, 1, 1]) => { const m = mesh(new THREE.SphereGeometry(r, 32, 20), mat); m.position.set(x, y, z); m.scale.set(...s); parent.add(m); return m; };

// 机：天板の上面が y=top
function makeDesk(w, d, top, col, legCol = 0x6b6f78) {
  const g = new THREE.Group();
  box(w, 0.1, d, M(col, { roughness: 0.6 }), 0, top - 0.05, 0, g);
  const lm = M(legCol, { metalness: 0.5, roughness: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, top - 0.1, 0.08, lm, sx * (w / 2 - 0.1), (top - 0.1) / 2, sz * (d / 2 - 0.1), g);
  return g;
}
// 液晶モニター（025 と同じ作り）。画面は +z 向き
function makeMonitor(screenMat, w = 1.1, h = 0.7) {
  const g = new THREE.Group(), dark = M(0x1b1d22, { roughness: 0.4 });
  box(w + 0.08, h + 0.08, 0.06, dark, 0, 0.35 + h / 2, 0, g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat); scr.position.set(0, 0.35 + h / 2, 0.031); g.add(scr);
  box(0.08, 0.35, 0.06, dark, 0, 0.175, -0.04, g);
  box(0.5, 0.03, 0.35, dark, 0, 0.015, 0, g);
  return { g, scr };
}
// 画面のコード。bad=true で赤い行「Error」、false で緑の行「OK」
const codeTex = bad => canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = '#0d1420'; g.fillRect(0, 0, w, h);
  const r = rng(104);
  for (let i = 0; i < 11; i++) {
    const y = 18 + i * 27, ind = Math.floor(r() * 3) * 28, len = 90 + r() * 240;
    if (i === 6) { g.fillStyle = bad ? '#ff3030' : '#22c55e'; g.fillRect(0, y - 8, w, 34); g.fillStyle = '#fff'; g.font = `bold 28px ${SANS}`; g.textBaseline = 'middle'; g.fillText(bad ? '✖ Error: null' : '✔ OK', 24, y + 9); continue; }
    g.fillStyle = '#5b6270'; g.fillRect(24 + ind, y, len, 11);
    if (r() < 0.5) { g.fillStyle = '#8b93a3'; g.fillRect(36 + ind + len, y, 30 + r() * 70, 11); }
  }
});

// ゴムのアヒル。足元が原点、+z 向き。高さ約 0.47（DUCK_S 倍して使う）
const DUCK_S = 1.3;
function makeDuck(s = DUCK_S) {
  const g = new THREE.Group(), y = M(0xffd21f, { roughness: 0.35 }), yd = M(0xf2bf0a, { roughness: 0.4 });
  ball(0.2, y, 0, 0.15, 0, g, [0.95, 0.72, 1.25]);                       // 体
  ball(0.1, y, 0, 0.24, -0.2, g, [0.7, 1.0, 0.8]).rotation.x = -0.6;   // しっぽ
  ball(0.1, yd, 0.17, 0.17, -0.01, g, [0.35, 0.6, 1.1]);               // 羽
  ball(0.1, yd, -0.17, 0.17, -0.01, g, [0.35, 0.6, 1.1]);
  ball(0.135, y, 0, 0.38, 0.1, g);                                      // 頭
  ball(0.07, M(0xff8a1f, { roughness: 0.4 }), 0, 0.352, 0.235, g, [1.15, 0.42, 1.3]); // くちばし
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const x of [-0.072, 0.072]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), eyeM); e.position.set(x, 0.415, 0.212); g.add(e); }
  g.scale.setScalar(s);
  return g;
}

// 名札：台と、後ろへ少し傾けた板。足元が原点、字は +z 向き
const PLATE = {
  hira: { bg: '#ffffff', fg: '#222222', edge: '#9aa3ad' },
  shunin: { bg: '#ffffff', fg: '#111111', edge: '#2f7df6' },
  kacho: { bg: '#d9a86c', fg: '#2a1606', edge: '#7a4a1e' },
  bucho: { bg: '#ffd75a', fg: '#3a2600', edge: '#b8860b' },
  cto: { bg: '#141414', fg: '#ffd36b', edge: '#d4a530' },
};
function makePlate(text, kind, w = 0.8, h = 0.24) {
  const st = PLATE[kind], g = new THREE.Group();
  const tex = canvasTex(1024, Math.round(1024 * h / w), (c, cw, ch) => {
    c.fillStyle = st.edge; c.fillRect(0, 0, cw, ch);
    c.fillStyle = st.bg; c.fillRect(14, 14, cw - 28, ch - 28);
    c.fillStyle = st.fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    let fs = ch * 0.66; c.font = `bold ${fs}px ${SANS}`;
    const mw = c.measureText(text).width; if (mw > cw * 0.88) { fs *= cw * 0.88 / mw; c.font = `bold ${fs}px ${SANS}`; }
    c.fillText(text, cw / 2, ch / 2 + fs * 0.04);
  });
  box(w + 0.04, 0.04, 0.18, M(kind === 'cto' ? 0x222222 : 0x3a3f47, { roughness: 0.4, metalness: 0.3 }), 0, 0.02, 0, g);
  const face = new THREE.Group(); face.position.set(0, 0.04, 0); face.rotation.x = -0.28; g.add(face);
  box(w, h, 0.03, M(st.edge, { roughness: 0.4 }), 0, h / 2, 0, face);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.95, 0.95, 0.95) }));
  front.position.set(0, h / 2, 0.017); face.add(front);
  return g;
}

// 立った人の腰を折れるようにする（body・head・腕を腰の組へ移す）
function addWaist(f) {
  const waist = new THREE.Group(); waist.position.y = 1.0; f.inner.add(waist);
  for (const o of [f.body, f.head, f.armR, f.armL]) { f.inner.remove(o); o.position.y -= 1.0; waist.add(o); }
  f.waist = waist; return waist;
}
// 歩く脚（009 と同じ作り）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
function addHair(f, col) {
  const h = mesh(new THREE.SphereGeometry(0.57, 28, 14, 0, TAU, 0, Math.PI * 0.42), M(col, { roughness: 0.8 }));
  h.rotation.x = -0.45; h.position.y = 0.02; f.head.add(h); return h;
}
function walkPose(p, legs, ph, amp = 0.55) {
  const s = Math.sin(ph); legs[0].rotation.x = amp * s; legs[1].rotation.x = -amp * s;
  p.inner.position.y = 0.05 * Math.abs(Math.sin(ph));
}
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
const easeIO = k => k * k * (3 - 2 * k);

// 人
function makeEngineer() {
  const f = makeFigure({ shirt: 0x6b7280 });
  addHair(f, 0x1f1a17);
  const hood = mesh(new THREE.TorusGeometry(0.4, 0.13, 10, 24), M(0x5d6470)); hood.position.set(0, 2.05, -0.15); hood.rotation.x = Math.PI / 2 + 0.35; f.inner.add(hood);
  for (const x of [-0.13, 0.13]) { const s = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.38, 6), M(0xffffff)); s.position.set(x, 1.82, 0.5); f.inner.add(s); }
  return f;
}
function makeBoss() {
  const f = makeFigure({ shirt: 0x1f2a44, standing: true });
  const legs = legPivots(f); addWaist(f);
  addHair(f, 0x9a9a9a);
  const c = mesh(new THREE.BoxGeometry(0.34, 0.32, 0.05), M(0xffffff)); c.position.set(0, 0.95, 0.46); c.rotation.x = -0.25; f.waist.add(c);
  const tie = mesh(new THREE.BoxGeometry(0.13, 0.62, 0.05), M(0xc81e2c)); tie.position.set(0, 0.6, 0.51); f.waist.add(tie);
  const knot = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), M(0xa3141f)); knot.position.set(0, 0.95, 0.5); knot.rotation.x = -0.25; f.waist.add(knot);
  return { f, legs };
}
function makeWorker(shirt, hair, skin) {
  const f = makeFigure({ shirt, skin, standing: true });
  const legs = legPivots(f); addWaist(f); addHair(f, hair);
  // 閉じたノートパソコンを胸に抱える
  const pc = new THREE.Group(); pc.position.set(0, 0.5, 0.58); pc.rotation.x = -0.25; f.waist.add(pc);
  box(0.64, 0.46, 0.05, M(0xb8bec7, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0, pc);
  box(0.12, 0.12, 0.01, glowM(0xffffff, 0.8), 0, 0.02, 0.028, pc, false);
  f.armR.rotation.set(-0.55, 0, -0.45); f.armL.rotation.set(-0.55, 0, 0.45);
  return { f, legs };
}

// 電球
function makeBulb() {
  const g = new THREE.Group();
  ball(0.22, glowM(0xffe680, 2.2), 0, 0, 0, g);
  const b = mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.16, 16), M(0x9aa0a6, { metalness: 0.7, roughness: 0.3 })); b.position.y = -0.25; g.add(b);
  return g;
}

// ============ 机の場面（主任・課長・部長） ============
const ENG = V3(-1.0, 0, -0.95), ENG_HEAD = V3(-1.0, 2.55, -0.95);
const SPOT = {   // アヒルの位置・向き、名札の位置、上司が立つ所
  shunin: { duck: V3(-0.1, 1.35, 0.0), yaw: -0.45, plate: V3(-0.1, 1.35, 0.45), stand: V3(1.15, 0, 0.6) },
  kacho: { duck: V3(1.3, 1.0, 0.2), yaw: -0.6, plate: V3(1.3, 1.0, 0.53), stand: V3(2.45, 0, 0.45) },
  bucho: { duck: V3(2.4, 1.25, -2.25), yaw: -0.4, plate: V3(2.4, 1.25, -1.82), stand: V3(4.3, 0, -1.4) },
};
const RANKS = ['shunin', 'kacho', 'bucho'];
const LABEL = { shunin: '主任　アヒル', kacho: '課長　アヒル', bucho: '部長　アヒル' };
const BOSS_START = V3(-6.5, 0, 1.6), BOSS_END = V3(7.5, 0, 1.6);

function buildOffice(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe6ee);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [5, 12, 9], range: 8, env: 0.35 });
  // 床・奥の壁・窓・奥の机
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x8e96a3, { roughness: 0.95 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 12), M(0xece7de, { roughness: 0.9 }), false); wall.position.set(0, 6, -6); scene.add(wall);
  for (const x of [-4.5, -1.5, 1.5, 4.5]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), glowM(0xbfe0ff, 1.05)); w.position.set(x, 4.2, -5.98); scene.add(w);
    box(2.5, 0.1, 0.06, M(0xffffff), x, 3.1, -5.95, scene, false); box(0.08, 2.2, 0.06, M(0xffffff), x, 4.2, -5.95, scene, false);
  }
  for (const x of [-3.6, -1.0]) {
    const d = makeDesk(2.2, 1.0, 1.35, 0xc9a27a); d.position.set(x, 0, -4.6); scene.add(d);
    const m = makeMonitor(M(0x1b1d22)); m.g.position.set(x, 1.35, -4.8); m.g.rotation.y = Math.PI; scene.add(m.g);
  }
  // エンジニアの机
  const desk = makeDesk(2.6, 1.2, 1.35, 0xc9a27a); desk.position.set(-1.0, 0, 0); scene.add(desk);
  const redM = new THREE.MeshBasicMaterial({ map: codeTex(true), color: new THREE.Color(1.1, 1.1, 1.1) });
  const greenM = new THREE.MeshBasicMaterial({ map: codeTex(false), color: new THREE.Color(1.1, 1.1, 1.1) });
  const mon = makeMonitor(redM); mon.g.position.set(-1.75, 1.35, -0.25); mon.g.rotation.y = 0.5; scene.add(mon.g);
  box(0.9, 0.04, 0.3, M(0x2a2d33), -1.0, 1.37, 0.05, scene); // キーボード
  const hira = makePlate('平社員', 'hira'); hira.position.set(-1.0, 1.35, 0.45); scene.add(hira);
  const eng = makeEngineer(); eng.g.position.copy(ENG); scene.add(eng.g);
  // 課長の机と椅子
  const kachoG = new THREE.Group(); kachoG.position.set(1.3, 0, 0.3); scene.add(kachoG);
  kachoG.add(makeDesk(1.1, 0.7, 1.0, 0xa8794a));
  const chairM = M(0x2b2f36, { roughness: 0.5 });
  box(0.5, 0.08, 0.45, chairM, 0, 0.6, -0.6, kachoG); box(0.5, 0.5, 0.06, chairM, 0, 0.9, -0.83, kachoG);
  box(0.06, 0.56, 0.06, M(0x777777, { metalness: 0.6 }), 0, 0.28, -0.6, kachoG);
  // 部長の個室（床からせり上がる）
  const roomG = new THREE.Group(); scene.add(roomG);
  const RC = V3(2.4, 0, -2.2), RW = 3.2, RD = 2.4, RH = 3.6;
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const frameM = M(0x40454d, { metalness: 0.6, roughness: 0.35 });
  const glass = (w, x, z, ry) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, RH), glassM); p.position.set(x, RH / 2, z); p.rotation.y = ry; roomG.add(p); };
  glass(RW, RC.x, RC.z + RD / 2, 0); glass(RW, RC.x, RC.z - RD / 2, 0); glass(RD, RC.x - RW / 2, RC.z, Math.PI / 2); glass(RD, RC.x + RW / 2, RC.z, Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, RH, 0.08, frameM, RC.x + sx * RW / 2, RH / 2, RC.z + sz * RD / 2, roomG);
  for (const sz of [-1, 1]) box(RW, 0.08, 0.08, frameM, RC.x, RH, RC.z + sz * RD / 2, roomG);
  for (const sx of [-1, 1]) box(0.08, 0.08, RD, frameM, RC.x + sx * RW / 2, RH, RC.z, roomG);
  box(RW, 0.02, RD, M(0x6b4a3a, { roughness: 0.9 }), RC.x, 0.01, RC.z, roomG, false); // じゅうたん
  const bigDesk = makeDesk(2.2, 1.0, 1.25, 0x5a3a26, 0x3a2a20); bigDesk.position.set(RC.x, 0, RC.z); roomG.add(bigDesk);
  const leather = M(0x161616, { roughness: 0.4 });
  box(0.8, 0.15, 0.7, leather, RC.x, 0.75, RC.z - 0.95, roomG); box(0.8, 1.2, 0.15, leather, RC.x, 1.4, RC.z - 1.3, roomG);
  const plant = new THREE.Group(); plant.position.set(RC.x + 1.2, 0, RC.z - 0.8); roomG.add(plant);
  box(0.4, 0.5, 0.4, M(0xeeeeee), 0, 0.25, 0, plant); ball(0.45, M(0x2f8f46, { roughness: 0.8 }), 0, 0.95, 0, plant, [1, 1.2, 1]);
  // アヒル・名札・電球・上司
  const duck = makeDuck(); scene.add(duck);
  const plates = {};
  for (const k of RANKS) { const p = makePlate(LABEL[k], k); p.position.copy(SPOT[k].plate); if (k === 'bucho') roomG.add(p); else scene.add(p); plates[k] = p; }
  const bulb = makeBulb(); scene.add(bulb);
  const boss = makeBoss(); scene.add(boss.f.g);

  // 今の段階（名札が何枚置かれたか）
  const level = t => CYCLES.filter(c => t >= c.place).length;
  function bossAt(t) {
    // 上司の位置・向き・歩いているか。どの回にも当たらなければ画面外
    for (let i = 0; i < CYCLES.length; i++) {
      const c = CYCLES[i], sp = SPOT[c.rank].stand, hz = BOSS_HZ[i];
      if (t >= c.walk[0] && t < c.walk[1]) { const k = (t - c.walk[0]) / (c.walk[1] - c.walk[0]); const p = BOSS_START.clone().lerp(sp, k); return { p, yaw: yawTo(BOSS_START, sp), ph: TAU * hz * (t - c.walk[0]), i, c }; }
      if (t >= c.walk[1] && t < c.leave[0]) return { p: sp.clone(), yaw: yawTo(sp, SPOT[c.rank].plate), ph: 0, i, c, stay: true };
      if (t >= c.leave[0] && t < c.leave[1]) { const k = (t - c.leave[0]) / (c.leave[1] - c.leave[0]); return { p: sp.clone().lerp(BOSS_END, k), yaw: yawTo(sp, BOSS_END), ph: TAU * hz * 1.3 * (t - c.leave[0]), i, c }; }
    }
    return { p: V3(-20, 0, 0), yaw: 0, ph: 0 };
  }

  function update(t) {
    const L = level(t);
    // 段階ごとの物：課長の机はポッと出る、部長室はせり上がる
    const kp = CYCLES[1].place, bp = CYCLES[2].place;
    kachoG.scale.setScalar(t < kp ? 0.0001 : Math.min(pop(t - kp) * sstep(kp, kp + 0.12, t), 1.3));
    roomG.position.y = t < bp - 0.05 ? -RH - 1 : -(RH + 1) * (1 - easeIO(sstep(bp - 0.05, bp + 0.35, t)));
    // アヒル：段階の場所にいる。置かれた瞬間に跳ねる
    const rk = RANKS[Math.max(0, L - 1)], sp = SPOT[rk];
    duck.position.copy(sp.duck); if (rk === 'bucho') duck.position.y += roomG.position.y;
    duck.rotation.y = sp.yaw;
    const lastPlace = L > 0 ? CYCLES[L - 1].place : -9;
    duck.scale.setScalar(DUCK_S * (L > 0 ? pop(t - lastPlace) : 1));
    RANKS.forEach((k, i) => { const on = L === i + 1; plates[k].scale.setScalar(on ? pop(t - CYCLES[i].place) : 0.0001); });
    // モニター
    const green = CYCLES.some(c => t >= c.green && t < c.red);
    mon.scr.material = green ? greenM : redM;

    // 今の回
    let ci = 0; CYCLES.forEach((c, i) => { if (t >= c.talk[0]) ci = i; });
    const c = CYCLES[ci];
    const duckNow = duck.position.clone(); duckNow.y += 0.4;
    const b = bossAt(t);
    boss.f.g.position.copy(b.p); boss.f.g.rotation.y = b.yaw; walkPose(boss.f, boss.legs, b.ph, b.stay ? 0 : 0.6);
    // 上司の腕：名札を置く→拍手
    const putK = b.c ? sstep(b.c.place - 0.3, b.c.place - 0.05, t) * (1 - sstep(b.c.place + 0.05, b.c.place + 0.2, t)) : 0;
    const clapOn = b.c && b.stay && t > b.c.place + 0.12;
    if (clapOn) {
      const k = 0.5 + 0.5 * Math.sin(TAU * 5 * (t - b.c.place));
      boss.f.armR.rotation.set(-1.25, 0, -0.25 - 0.3 * k); boss.f.armL.rotation.set(-1.25, 0, 0.25 + 0.3 * k);
    } else {
      const sw = b.stay ? 0 : 0.4 * Math.sin(b.ph);
      boss.f.armR.rotation.set(-sw - 1.3 * putK, 0, -0.08); boss.f.armL.rotation.set(sw, 0, 0.08);
    }
    boss.f.waist.rotation.x = 0.35 * putK;
    boss.f.mouth.scale.set(clapOn ? 1.6 : 1.2, clapOn ? 1.2 : 0.5, 0.4);

    // エンジニア：説明中はアヒルを向く。上司が来たら目で追い、置いたあとは見くらべる
    let look = yawTo(ENG_HEAD, duckNow);
    const bossVisible = b.c && t >= b.c.walk[0] && t < b.c.leave[0];
    if (bossVisible && t < b.c.place) look = yawTo(ENG_HEAD, b.p);
    if (b.c && t >= b.c.back && t < b.c.leave[1]) {
      const a = yawTo(ENG_HEAD, b.p), d = yawTo(ENG_HEAD, duckNow);
      look = lerp(a, d, 0.5 - 0.5 * Math.cos(TAU * 2.4 * (t - b.c.back)));
    }
    look = clamp(look, -1.4, 1.5);
    eng.inner.rotation.y = 0.35 * look; eng.head.rotation.y = 0.65 * look;
    const talking = t >= c.talk[0] && t < c.talk[1], aha = t >= c.aha[0] && t < c.place;
    if (talking) {
      const tau = t - c.talk[0];
      eng.armR.rotation.set(-1.0 - 0.35 * Math.sin(TAU * 2.6 * tau), 0, 0.1); eng.armL.rotation.set(-0.7 - 0.3 * Math.sin(TAU * 2.6 * tau + 2), 0, -0.1);
      eng.mouth.scale.set(1.1, 0.5 + 0.9 * Math.abs(Math.sin(TAU * 3.5 * tau)), 0.4);
    } else if (t >= c.aha[0] && t < c.aha[0] + 0.7) {
      eng.armR.rotation.set(-2.6, 0, 0.15); eng.armL.rotation.set(-0.4, 0, -0.15);
      eng.mouth.scale.set(1.2, 1.8, 0.4);
    } else { eng.armR.rotation.set(-0.45, 0, 0.1); eng.armL.rotation.set(-0.45, 0, -0.1); eng.mouth.scale.set(1, 0.5, 0.4); }
    const sur = aha && t < c.aha[0] + 0.7 ? 1.6 : 1;
    eng.eyes.forEach(e => e.scale.setScalar(sur));
    // 電球
    const head = eng.head.getWorldPosition(V3());
    bulb.position.copy(head).add(V3(-0.75, 0.75, 0));
    bulb.scale.setScalar(aha ? pop(t - c.aha[0]) * (1 - sstep(c.place - 0.15, c.place, t)) + 0.0001 : 0.0001);

    // カメラ
    const shift = sstep(10.2, 10.6, t);
    const base = V3(lerp(0.3, 0.75, shift), lerp(4.0, 4.4, shift), lerp(9.7, 12.6, shift) - 0.6 * sstep(c.talk[0], c.walk[1], t));
    const baseLook = V3(lerp(-0.05, 0.6, shift), 1.95, lerp(-0.5, -1.2, shift));
    const pc = CYCLES.find(x => t >= x.place - 0.1 && t < x.back + 0.4);
    let pos = base, lk = baseLook;
    if (pc) {
      const k = easeIO(sstep(pc.place, pc.place + 0.45, t)) * (1 - easeIO(sstep(pc.back, pc.back + 0.35, t)));
      const pp = SPOT[pc.rank].plate.clone(); if (pc.rank === 'bucho') pp.y += roomG.position.y;
      pos = base.clone().lerp(pp.clone().add(V3(0.05, 0.6, 2.5)), k); lk = baseLook.clone().lerp(pp.clone().add(V3(0, 0.2, 0)), k);
    }
    cam.position.copy(pos); cam.lookAt(lk);
  }
  const anchors = { eng: () => eng.head.getWorldPosition(V3()).add(V3(0.35, 0.85, 0)) };
  return { scene, cam, update, samples: () => 6, bloom: () => 0.25, anchors };
}

// ============ CTO 室（昼・夜） ============
const cityTex = night => canvasTex(2048, 1024, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  if (night) { gr.addColorStop(0, '#060b1e'); gr.addColorStop(1, '#1c2547'); } else { gr.addColorStop(0, '#5aa9f0'); gr.addColorStop(1, '#cfe9ff'); }
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  if (night) { g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(w * 0.78, h * 0.16, 46, 0, TAU); g.fill(); }
  const r = rng(77);
  for (const [far, base, top] of [[true, 0.42, 0.3], [false, 0.62, 0.45]]) {
    for (let x = -20; x < w;) {
      const bw = (far ? 70 : 110) + r() * (far ? 90 : 150), bh = h * (top + r() * (1 - base));
      g.fillStyle = night ? (far ? '#121a33' : '#0a0f22') : (far ? '#9fb3c8' : '#6f8399');
      g.fillRect(x, h - bh, bw - 8, bh);
      for (let yy = h - bh + 16; yy < h - 10; yy += 26) for (let xx = x + 10; xx < x + bw - 24; xx += 22) {
        const on = r() < (night ? 0.45 : 0.9);
        if (on) { g.fillStyle = night ? '#ffd877' : (far ? '#c3d3e3' : '#a9bdd2'); g.fillRect(xx, yy, 12, 14); }
      }
      x += bw;
    }
  }
});

const QN = 9;
const qSlot = i => (i === 0 ? { p: V3(0, 0, 0.55), yaw: Math.PI } : { p: V3(0.4 + 1.35 * i, 0, 1.6), yaw: -Math.PI / 2 });
function buildCTO(stage, night) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(night ? 0x060912 : 0xcfe9ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, night ? { amb: 0.12, sun: 0.25, pos: [-2, 10, -12], range: 8, env: 0.08 } : { amb: 0.6, sun: 1.4, pos: [-3, 12, 8], range: 10, env: 0.35 });
  if (night) {
    const moon = new THREE.PointLight(0x9fb8ff, 14, 14); moon.position.set(0.5, 4.0, -3.2); scene.add(moon);
    const fill = new THREE.PointLight(0xffd9a0, 3.5, 6); fill.position.set(0.5, 2.6, 1.6); scene.add(fill);
  }
  const floor = mesh(new THREE.PlaneGeometry(60, 40), M(night ? 0x3a2c22 : 0x6b4f3a, { roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rug = mesh(new THREE.PlaneGeometry(9, 5), M(0x7a1f2b, { roughness: 0.95 }), false); rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.01, -0.6); scene.add(rug);
  const woodM = M(0x3b2a20, { roughness: 0.7 });
  box(17.4, 10, 0.2, woodM, -1.5, 5, -5.1, scene, false);   // 奥の壁
  const win = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 7.2), new THREE.MeshBasicMaterial({ map: cityTex(night), color: new THREE.Color(night ? 0.9 : 1.05, night ? 0.9 : 1.05, night ? 0.9 : 1.05) }));
  win.position.set(-1.6, 4.2, -4.98); scene.add(win);
  const mull = M(0x1d1d1f, { metalness: 0.5, roughness: 0.4 });
  for (let x = -9.35; x <= 6.2; x += 2.58) box(0.1, 7.2, 0.08, mull, x, 4.2, -4.94, scene, false);
  box(15.6, 0.12, 0.08, mull, -1.6, 0.6, -4.94, scene, false); box(15.6, 0.12, 0.08, mull, -1.6, 7.8, -4.94, scene, false);
  box(0.2, 10, 12, woodM, -10.2, 5, 0.9, scene, false);     // 左の壁
  // 右の壁：ガラス、z 0.6〜2.6 がドア
  const glassM = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: night ? 0.1 : 0.18, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const gp = (z0, z1) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 4.2), glassM); p.rotation.y = Math.PI / 2; p.position.set(7, 2.1, (z0 + z1) / 2); scene.add(p); };
  gp(-5, 0.6); gp(2.6, 7);
  for (const z of [-5, -2.2, 0.6, 2.6, 5]) box(0.1, 4.2, 0.1, mull, 7, 2.1, z, scene, false);
  box(0.12, 0.12, 12, mull, 7, 4.2, 1, scene, false);
  // 廊下
  const corF = mesh(new THREE.PlaneGeometry(18, 5), M(0xb9bec6, { roughness: 0.8 }), false); corF.rotation.x = -Math.PI / 2; corF.position.set(16, 0.02, 1.7); scene.add(corF);
  box(18, 4.2, 0.1, M(night ? 0x3a3f48 : 0xe3e5e8), 16, 2.1, -0.75, scene, false);
  // 長い机・大きい椅子・観葉植物
  const deskM = M(0x3a2418, { roughness: 0.35 });
  box(6.0, 0.12, 1.4, deskM, 0, 1.24, -0.9, scene);
  for (const x of [-2.8, 2.8]) box(0.18, 1.18, 1.25, deskM, x, 0.59, -0.9, scene);
  box(5.5, 0.8, 0.06, deskM, 0, 0.75, -0.3, scene);
  const leather = M(0x111111, { roughness: 0.35 });
  box(1.0, 0.2, 0.9, leather, 0, 0.85, -2.3, scene); box(1.05, 2.0, 0.22, leather, 0, 1.9, -2.8, scene);
  for (const x of [-8.8, 5.8]) { box(0.6, 0.7, 0.6, M(0xdddddd), x, 0.35, -4.2, scene); ball(0.75, M(0x2f8f46, { roughness: 0.8 }), x, 1.6, -4.2, scene, [1, 1.4, 1]); }
  const duck = makeDuck(); duck.position.set(0, 1.3, -0.85); scene.add(duck);
  const plate = makePlate('CTO　アヒル', 'cto', 1.1, 0.3); plate.position.set(0, 1.3, -0.32); scene.add(plate);
  let small = null;
  if (night) {
    small = makeDuck(DUCK_S * 0.45); small.position.set(0.9, 1.3, -0.55); scene.add(small);
    duck.rotation.y = yawTo(duck.position, small.position); small.rotation.y = yawTo(small.position, duck.position);
  }
  // 社員の列
  const cols = [0x2f7df6, 0x22b573, 0xff8a00, 0xe5484d, 0x8b5cf6, 0x14b8a6, 0xf59e0b, 0x64748b, 0xec4899];
  const hairs = [0x1f1a17, 0x3b2a1a, 0x1f1a17, 0x6b4a2a, 0x111111, 0x1f1a17, 0x4a3020, 0x222222, 0x2a1d14];
  const r = rng(1040);
  const workers = night ? [] : cols.map((c, i) => { const w = makeWorker(c, hairs[i], i % 3 === 1 ? 0xf1c9a0 : 0xffd9b3); w.ph0 = r() * TAU; scene.add(w.f.g); return w; });

  function update(t) {
    const q = t >= T.queue;
    workers.forEach((w, i) => {
      const f = w.f; f.g.visible = q;
      let p, yaw, ph = 0;
      if (i === 0) {
        const s = qSlot(0); p = s.p.clone(); yaw = s.yaw;
        const [l0, l1] = T.qLeave;
        if (t >= l0) { const k = clamp((t - l0) / (l1 - l0)); const to = V3(-3.0, 0, 7.5); yaw = yawTo(s.p, to); p.lerp(to, k); ph = TAU * 1.8 * (t - l0); }
      } else {
        const [s0, s1] = T.qShift, k = easeIO(sstep(s0, s1, t)), a = qSlot(i), b = qSlot(i - 1);
        p = a.p.clone().lerp(b.p, k); yaw = i === 1 ? lerp(a.yaw, -Math.PI, sstep(s0 + 0.3, s1, t)) : a.yaw;
        if (t > s0 && t < s1) ph = TAU * 1.6 * (t - s0);
      }
      f.g.position.copy(p); f.g.rotation.y = yaw; walkPose(f, w.legs, ph, ph ? 0.5 : 0);
      f.waist.rotation.x = 0; f.head.rotation.y = 0;
      if (i === 0) {
        const [a0, a1] = T.qTalk;
        if (t >= a0 && t < a1) { const tau = t - a0; f.armR.rotation.set(-1.0 - 0.35 * Math.sin(TAU * 2.6 * tau), 0, 0.1); f.mouth.scale.set(1.1, 0.5 + 0.9 * Math.abs(Math.sin(TAU * 3.5 * tau)), 0.4); }
        else f.armR.rotation.set(-0.55, 0, -0.45);
        const sur = t >= T.qAha[0] && t < T.qAha[1] ? 1.6 : 1; f.eyes.forEach(e => e.scale.setScalar(sur));
        if (t >= T.qAha[0] && t < T.qAha[1]) f.mouth.scale.set(1.2, 1.8, 0.4);
        f.waist.rotation.x = 0.9 * sstep(T.qBow[0], T.qBow[0] + 0.2, t) * (1 - sstep(T.qBow[1] - 0.15, T.qBow[1], t));
      } else {
        f.head.rotation.y = 0.15 * Math.sin(0.9 * t + w.ph0);
      }
    });
    if (night) {
      const k = sstep(T.night, DUR, t);
      cam.position.set(0.25, lerp(3.6, 3.5, k), lerp(2.95, 2.7, k)); cam.lookAt(0.25, 1.4, -0.6);
    } else if (!q) {
      const k = easeIO(sstep(T.cto, T.cto + 1.9, t)), k2 = sstep(T.cto + 1.9, T.queue, t);
      cam.position.set(0, lerp(4.6, 1.95, k), lerp(14, 2.75, k) - 0.2 * k2); cam.lookAt(0, lerp(3.4, 1.5, k), lerp(-3, -0.32, k));
    } else {
      const k = sstep(T.queue, T.night, t);
      cam.position.set(lerp(-9.2, -8.7, k), lerp(5.0, 4.8, k), 3.6); cam.lookAt(3.2, 1.3, 0.3);
    }
  }
  const anchors = {
    front: () => (workers[0] ? workers[0].f.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)) : null),
    duck: () => duck.localToWorld(V3(0, 0.6, 0.1)),
  };
  return { scene, cam, update, samples: () => 6, bloom: () => (night ? 0.35 : 0.2), anchors };
}

// 吹き出しが画面の横からはみ出さないように寄せる
function keepIn(e) {
  if (+e.style.opacity < 0.01) return;
  const w = e.offsetWidth, x = parseFloat(e.style.left);
  e.style.left = clamp(x, w / 2 + 24, 1080 - w / 2 - 24) + 'px';
}

export default function ({ ui }) {
  const stage = createStage();
  const office = buildOffice(stage), cto = buildCTO(stage, false), night = buildCTO(stage, true);
  const pick = t => (t < T.cto ? office : t < T.night ? cto : night);
  ui.el.bubbles[0].style.fontSize = '50px';
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  const engLines = CYCLES.flatMap(c => [[c.talk[0], c.talk[1], TALK], [c.aha[0], c.aha[1], AHA]]);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'デバッグ用の<br><b>アヒル</b>が<br>先に出世した', { from: 0, to: T.title });
    ui.header(t, 'デバッグ用のアヒルが先に出世');
    if (sc === office) ui.bubble(t, engLines, office.anchors.eng(), office.cam);
    if (sc === cto && t >= T.queue) ui.bubble(t, [[T.qTalk[0], T.qTalk[1], TALK], [T.qAha[0], T.qAha[1], AHA]], cto.anchors.front(), cto.cam);
    if (sc === night) ui.bubble(t, [[T.nightBubble[0], T.nightBubble[1], 'ここで null が…']], night.anchors.duck(), night.cam);
    keepIn(ui.el.bubbles[0]);
    ui.flash(t, T.cto, { pre: 0.06, post: 0.3 });
    ui.flash(t, T.queue, { pre: 0.06, post: 0.3 });
    ui.fade(t, T.night, 0.3);
    ui.fade(t, DUR, 0.2);
  }
  return { frame };
}
