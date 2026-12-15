// 019 【緊急会見】プリンを食べたのは私です
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '【緊急会見】プリンを食べたのは私です', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const FATHER_Z = -1.9, TABLE_TOP = 1.05, HIP = 1.0;
const SUIT = 0x1f2a44;

// ============ 小道具 ============
// 奥の壁：市松の位置に紺の紋と「田中家」
const wallTex = () => canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#eef0f4'; g.fillRect(0, 0, w, h);
  const c = 256;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = i * c + c / 2, y = j * c + c / 2;
    if ((i + j) % 2) { g.fillStyle = '#e2e5ec'; g.fillRect(i * c, j * c, c, c); continue; }
    g.fillStyle = '#1f2a44'; g.beginPath(); g.arc(x, y - 34, 58, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); g.arc(x, y - 34, 38, 0, TAU); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(x - 6, y - 70, 12, 72); g.fillRect(x - 36, y - 40, 72, 12);
    g.fillStyle = '#1f2a44'; g.font = 'bold 52px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('田中家', x, y + 82);
  }
}, [2.4, 2.2]);
// 机の布：縦のひだ
const clothTex = () => canvasTex(512, 64, (g, w, h) => {
  for (let x = 0; x < w; x++) { const v = 236 + 16 * Math.sin(x / w * TAU * 14); g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(x, 0, 1, h); }
});

function makeTable() {
  const g = new THREE.Group();
  const cloth = M(0xffffff, { map: clothTex(), roughness: 0.95 });
  const b = box(4.4, TABLE_TOP, 0.8, cloth); b.position.y = TABLE_TOP / 2; g.add(b);
  const top = box(4.46, 0.03, 0.86, M(0xf4f4f6, { roughness: 0.9 })); top.position.y = TABLE_TOP; g.add(top);
  return g;
}
// マイクの束：机の中央手前から父へ向ける
function makeMics() {
  const g = new THREE.Group(), black = M(0x151515, { roughness: 0.4 });
  const cols = [0xd62828, 0x1d4ed8, 0xf5b301, 0x16a34a, 0xffffff, 0xd62828, 0x1d4ed8];
  cols.forEach((c, i) => {
    const k = i / (cols.length - 1) - 0.5;
    const a = V3(k * 0.5, TABLE_TOP + 0.02, 0.05), b = V3(k * 0.45, 1.5 + 0.22 * Math.sin(i * 2.3) ** 2, -0.22);
    const d = b.clone().sub(a);
    const st = mesh(new THREE.CylinderGeometry(0.018, 0.018, d.length(), 8), black);
    st.position.copy(a).add(b).multiplyScalar(0.5); st.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()); g.add(st);
    const hd = mesh(new THREE.CapsuleGeometry(0.06, 0.12, 6, 12), M(0x2a2a2a, { roughness: 0.6 }));
    hd.position.copy(b); hd.quaternion.copy(st.quaternion); g.add(hd);
    const fl = box(0.15, 0.15, 0.15, M(c, { roughness: 0.5 })); fl.position.copy(a).lerp(b, 0.72); fl.quaternion.copy(st.quaternion); g.add(fl);
    const base = mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 16), black); base.position.copy(a); g.add(base);
  });
  return g;
}
// プリンの空容器：台形のカップ、底にカラメルの跡、横に黄色いふた
function makeCup(i) {
  const g = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: 0xf8f3e6, roughness: 0.15, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.26, 40, 1, true), plastic); wall.position.y = 0.13; g.add(wall);
  const caramel = M(0x6e3510, { roughness: 0.3 });
  const bottom = mesh(new THREE.CircleGeometry(0.14, 32), caramel, false); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.004; g.add(bottom);
  const ring = mesh(new THREE.CylinderGeometry(0.152, 0.141, 0.035, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x7a3d12, roughness: 0.3, side: THREE.DoubleSide }), false); ring.position.y = 0.02; g.add(ring);
  // 内側に残ったプリンのうすい跡
  const smear = mesh(new THREE.CylinderGeometry(0.183, 0.153, 0.16, 32, 1, true, 0.3 + i, 2.0), new THREE.MeshStandardMaterial({ color: 0xf2d98a, roughness: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), false); smear.position.y = 0.1; g.add(smear);
  const rim = mesh(new THREE.TorusGeometry(0.2, 0.01, 8, 40), M(0xffffff, { roughness: 0.3 }), false); rim.rotation.x = Math.PI / 2; rim.position.y = 0.26; g.add(rim);
  const lid = mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.01, 32), M(0xf2c94c, { roughness: 0.5 })); lid.position.set(0.1, 0.01, -0.26); lid.rotation.set(0.05, 0.4 * i, 0.04); g.add(lid);
  const tab = box(0.08, 0.01, 0.07, M(0xf2c94c)); tab.position.set(0.1 + 0.21, 0.012, -0.26); g.add(tab);
  return g;
}
function makeSpoon() {
  const g = new THREE.Group(), s = M(0xd0d4da, { metalness: 0.8, roughness: 0.25 });
  const h = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 8), s); h.rotation.z = Math.PI / 2; h.position.x = 0.2; g.add(h);
  const b = mesh(new THREE.SphereGeometry(0.06, 16, 8), s); b.scale.set(1.3, 0.25, 0.9); g.add(b);
  return g;
}
// 父：スーツ、白い V の襟、赤いネクタイ、灰色の髪。上体を腰で回せるように組み直す
function makeFather() {
  const f = makeFigure({ shirt: SUIT, standing: true });
  const upper = new THREE.Group(); upper.position.y = HIP;
  const legs = [];
  for (const c of [...f.inner.children]) {
    if (c.isMesh && c.geometry.type === 'CapsuleGeometry' && Math.abs(c.position.y - 0.54) < 0.01) { legs.push(c); continue; }
    c.position.y -= HIP; upper.add(c);
  }
  f.inner.add(upper);
  const legPiv = legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, HIP, 0); l.position.set(0, 0.54 - HIP, 0); p.add(l); f.inner.add(p); return p; });
  const tri = new THREE.Shape(); tri.moveTo(-0.24, 0.98); tri.lineTo(0.24, 0.98); tri.lineTo(0, 0.42); tri.closePath();
  const v = mesh(new THREE.ShapeGeometry(tri), M(0xffffff, { roughness: 0.7 }), false); v.position.z = 0.505; upper.add(v);
  const red = M(0xc81e2b, { roughness: 0.5 });
  const knot = box(0.13, 0.1, 0.06, red, false); knot.position.set(0, 0.9, 0.52); upper.add(knot);
  const tie = box(0.13, 0.46, 0.03, red, false); tie.position.set(0, 0.62, 0.52); upper.add(tie);
  const hair = mesh(new THREE.SphereGeometry(0.565, 32, 16, 0, TAU, 0, Math.PI * 0.45), M(0x4a4a4e, { roughness: 0.8 }), false); hair.rotation.x = -0.45; f.head.add(hair);
  return { ...f, upper, legPiv };
}
// 記者：座った人物 0.85倍、カメラに背を向ける。後ろ頭に髪
function makeReporter(shirt, hairC, withCam) {
  const f = makeFigure({ shirt });
  f.g.rotation.y = Math.PI; f.g.scale.setScalar(0.85); f.stool.visible = false;
  const hair = mesh(new THREE.SphereGeometry(0.57, 32, 16, 0, TAU, 0, Math.PI * 0.6), M(hairC, { roughness: 0.85 }), false); hair.rotation.x = -0.75; f.head.add(hair);
  let flash = null;
  if (withCam) {
    const cam = new THREE.Group(); cam.position.set(0, 2.45, 0.85); f.inner.add(cam);
    const blk = M(0x161616, { roughness: 0.4 });
    cam.add(box(0.46, 0.32, 0.26, blk));
    const lens = mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.3, 20), blk); lens.rotation.x = Math.PI / 2; lens.position.z = 0.25; cam.add(lens);
    const st = box(0.2, 0.14, 0.12, blk); st.position.set(0, 0.25, 0.04); cam.add(st);
    flash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), glowM(0xffffff, 2.2)); flash.position.set(0, 0.26, 0.14); cam.add(flash);
    f.armR.rotation.set(-1.45, 0, 0.12); f.armL.rotation.set(-1.45, 0, -0.12);
  }
  return { ...f, flash };
}
// 三脚のテレビカメラ
function makeTVCam() {
  const g = new THREE.Group(), blk = M(0x1b1b1d, { roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU, l = mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.0, 8), blk);
    l.position.set(Math.cos(a) * 0.35, 0.95, Math.sin(a) * 0.35); l.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(l);
  }
  const body = box(0.45, 0.5, 1.0, blk); body.position.y = 2.15; g.add(body);
  const lens = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.4, 20), blk); lens.rotation.x = Math.PI / 2; lens.position.set(0, 2.15, -0.65); g.add(lens);
  const tally = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), glowM(0xff2020, 2.5)); tally.position.set(0, 2.44, -0.3); g.add(tally);
  return g;
}

// ============ 会見場 ============
const REPS = [[-0.75, 2.6], [0.75, 2.6], [-1.95, 2.6], [1.95, 2.6], [-1.35, 3.9], [1.35, 3.9], [-2.55, 3.9], [2.55, 3.9]];
const REP_SHIRTS = [0x2b2f3a, 0x3a3328, 0x23324a, 0x3b3b3b, 0x2d3a2f, 0x332a3a, 0x40362c, 0x263040];
const REP_HAIR = [0x1a1410, 0x2a1d14, 0x111111, 0x3b2a1c, 0x1a1a1a, 0x2a2018, 0x121212, 0x302418];
// 質問の場面：[手を上げる記者, カメラを置く側]
const Q = [[0, 1], [1, -1], [0, -1], [1, 1], [0, 1]];
const shotAt = t => TL.SHOTS.find(s => t >= s[0] && t < s[1]) || TL.SHOTS[TL.SHOTS.length - 1];
export const flashOn = t => TL.FLASHES.filter(([a]) => t >= a && t < a + TL.FLASH_LEN);

function buildHall(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x15171c);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.25, pos: [1.5, 9, 9], range: 7, env: 0.35 });
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x3a2f2a, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(12, 7), M(0xffffff, { map: wallTex(), roughness: 0.85 }), false); wall.position.set(0, 3.5, -3.2); scene.add(wall);
  const table = makeTable(); scene.add(table);
  scene.add(makeMics());
  const cups = [[0.95, 0.12], [1.42, 0.2], [1.88, 0.08]].map(([x, z], i) => { const c = makeCup(i); c.position.set(x, TABLE_TOP + 0.015, z); scene.add(c); return c; });
  const spoon = makeSpoon(); spoon.position.set(1.3, TABLE_TOP + 0.02, 0.32); spoon.rotation.y = 0.3; scene.add(spoon);
  const dad = makeFather(); dad.g.position.set(0, 0, FATHER_Z); scene.add(dad.g);
  const reps = REPS.map(([x, z], i) => { const r = makeReporter(REP_SHIRTS[i], REP_HAIR[i], i >= 2); r.g.position.set(x, -0.85, z); scene.add(r.g); return r; });
  const flashers = reps.filter(r => r.flash);
  for (const x of [-3.2, 3.2]) { const c = makeTVCam(); c.position.set(x, 0, 3.4); c.rotation.y = -Math.sign(x) * 0.3; scene.add(c); }
  // フラッシュの光
  const fl = new THREE.PointLight(0xffffff, 0, 16, 1.6); scene.add(fl);

  function father(t) {
    const u = dad.upper;
    dad.g.rotation.y = 0; dad.g.position.x = 0; u.rotation.set(0, 0, 0);
    dad.legPiv.forEach(p => p.rotation.set(0, 0, 0));
    dad.armR.rotation.set(0, 0, 0.05); dad.armL.rotation.set(0, 0, -0.05);
    dad.head.rotation.set(0.12, 0, 0);
    dad.eyes.forEach(e => e.scale.set(1, 0.35, 1)); dad.mouth.scale.set(0.8, 0.35, 0.4);
    // 礼：80度
    const bow = sstep(T.bow, T.bowDown, t) * (1 - sstep(T.bowHold, T.bowUp, t));
    u.rotation.x = TL.BOW_DEG * Math.PI / 180 * bow;
    // 退場：右を向いて走る
    if (t >= T.turn) {
      dad.g.rotation.y = Math.PI / 2 * sstep(T.turn, T.runFrom, t);
      const k = clamp((t - T.runFrom) / (T.runTo - T.runFrom));
      dad.g.position.x = TL.RUN_X * k ** 1.4;
      const tau = Math.max(0, t - T.runFrom * 0.98), sw = Math.sin(TAU * 3 * tau) * sstep(T.turn, T.runFrom, t);
      dad.legPiv[0].rotation.x = 0.9 * sw; dad.legPiv[1].rotation.x = -0.9 * sw;
      dad.armR.rotation.x = -0.9 * sw; dad.armL.rotation.x = 0.9 * sw;
      u.rotation.x = 0.25 * sstep(T.turn, T.runFrom, t);
      dad.eyes.forEach(e => e.scale.setScalar(1.4)); dad.mouth.scale.set(1, 1.2, 0.5);
    }
  }
  function camera(t) {
    const [a, b, kind, arg] = shotAt(t), k = sstep(a, b, t);
    const set = (p, look, push) => { const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    if (kind === 'title') set(V3(0, 3.6, 10.5), V3(0, 1.7, -1.5), 0.6);
    else if (kind === 'wide' || kind === 'run') set(V3(0, 3.3, 8.2), V3(0, 1.75, -1.5), kind === 'wide' ? 1.0 : 0.3);
    else if (kind === 'bow') set(V3(4.8, 3.0, 2.6), V3(0, 1.55, -1.6), 0.6);
    else if (kind === 'q') { const [ri, side] = Q[arg], [x, z] = REPS[ri]; set(V3(x + side * 0.85, 2.3, z + 2.2), V3(0, 2.0, FATHER_Z), 0.3); }
    else if (kind === 'a') set(V3(0, 2.45, arg), V3(0, 2.25, FATHER_Z), 0.2);
    else { const kk = sstep(T.cups, T.end - 0.4, t); cam.position.copy(V3(1.4, 2.6, 3.4)).lerp(V3(1.4, 1.75, 1.35), kk); cam.lookAt(1.4, 1.15, 0.12); }
  }
  function update(t) {
    father(t);
    // 質問する記者が右手を上げる
    reps[0].armR.rotation.set(0, 0, 0); reps[1].armR.rotation.set(0, 0, 0);
    reps.forEach(r => { r.head.rotation.set(0, 0, 0); });
    const [a, , kind, arg] = shotAt(t);
    if (kind === 'q') reps[Q[arg][0]].armR.rotation.set(-2.7 * sstep(a, a + 0.2, t), 0, 0.15);
    // フラッシュ
    const on = flashOn(t);
    flashers.forEach(r => r.flash.scale.setScalar(0));
    for (const [, ci] of on) flashers[ci].flash.scale.setScalar(1);
    if (on.length) { flashers[on[0][1]].flash.getWorldPosition(fl.position); fl.intensity = 9; } else fl.intensity = 0;
    camera(t);
  }
  const anchors = { dad: () => V3(dad.g.position.x, 3.5, FATHER_Z) };
  const samples = t => { const k = shotAt(t)[2]; return k === 'run' ? 16 : k === 'bow' || k === 'wide' ? 8 : 4; };
  return { scene, cam, update, samples, bloom: t => (flashOn(t).length ? 0.45 : 0.3), anchors };
}

// ============ 自前の文字（吹き出し、LIVE、テロップ、フラッシュの白） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = 'opacity:0;will-change:transform;' + css; root.appendChild(e); return e; };
  const bub = 'white-space:normal;width:max-content;max-width:840px;font-size:58px;line-height:1.25;background:#fff;color:#111;-webkit-text-stroke:0;padding:12px 34px 16px;border-radius:40px;border:7px solid #111;';
  const dadB = mk(bub + 'transform-origin:50% 100%;');
  const pressB = mk(bub + 'left:540px;top:1340px;transform-origin:50% 100%;background:#fff7d6;');
  for (const e of [dadB, pressB]) { const tail = document.createElement('div'); tail.style.cssText = 'position:absolute;left:50%;bottom:-30px;margin-left:-18px;border:18px solid transparent;border-top:26px solid #111;'; e.appendChild(tail); e.tail = tail; e.txt = document.createElement('span'); e.insertBefore(e.txt, tail); }
  const live = mk('left:40px;top:168px;font-size:46px;background:#e11d2a;-webkit-text-stroke:0;padding:4px 22px 8px;border-radius:12px;letter-spacing:2px;');
  live.textContent = '● LIVE';
  const band = mk('left:0;top:1560px;width:1080px;height:124px;background:rgba(18,28,64,0.94);border-top:8px solid #e11d2a;-webkit-text-stroke:0;display:flex;align-items:center;justify-content:center;');
  const flash = mk('left:0;top:0;width:1080px;height:1920px;background:#fff;');
  return function draw(t, hall) {
    const pop = tau => 1 + 0.3 * Math.exp(-tau * 16);
    const d = pick(TL.FATHER, t);
    dadB.style.opacity = d ? 1 : 0;
    if (d) {
      dadB.txt.textContent = d[2];
      const p = hall.anchors.dad().project(hall.cam);
      const h = dadB.offsetHeight + 30;
      dadB.style.left = clamp((p.x + 1) / 2 * W, 460, 620) + 'px';
      dadB.style.top = clamp((1 - p.y) / 2 * H, 440 + h, 1250) + 'px';
      dadB.style.transform = `translate(-50%,-100%) scale(${pop(t - d[0])})`;
    }
    const q = pick(TL.PRESS, t);
    pressB.style.opacity = q ? 1 : 0;
    if (q) { pressB.txt.textContent = q[2]; pressB.style.transform = `translate(-50%,-100%) scale(${pop(t - q[0])})`; }
    live.style.opacity = t >= T.open && t < T.headerEnd ? 0.75 + 0.25 * Math.cos(TAU * t) : 0;
    const done = t >= T.telop;
    band.style.opacity = t >= T.open && t < T.headerEnd ? 1 : 0;
    band.innerHTML = done ? `<span style="color:#ffe033;font-size:84px">${TL.TELOP[1]}</span>` : `<span style="font-size:58px">${TL.TELOP[0]}</span>`;
    band.style.transform = done ? `scale(${pop(t - T.telop)})` : 'none';
    flash.style.opacity = flashOn(t).length ? 0.13 : 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), hall = buildHall(stage), text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(hall, t, FPS);
    ui.title(t, '【緊急会見】<br><b>プリンを食べたのは</b><br>私です', { to: T.title });
    ui.header(t, '【緊急会見】プリンを食べたのは私です', { from: T.header, to: T.headerEnd });
    text(t, hall);
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, T.open, { pre: 0.05, post: 0.15 });
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
