// 031 電気を消すためだけの装置
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 長さの単位は m（人物は 0.55倍で身長約1.7m）。床 y=0、奥の壁 z=-1.0、天井 y=2.4。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, T, BOOK, NB, CAR_V, CAR_X0, DESK_END, FALL } = TL;
export const meta = { title: '電気を消すためだけの装置', duration: DUR, fps: FPS };
const DEG = Math.PI / 180, G = 4.9;
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// ---- 寸法 ----
const CAB = { x0: 0.0, x1: 0.55, top: 0.95 };                 // 低い棚
const DESK = { x0: 0.9, x1: DESK_END, top: 0.72 };            // 机
const MR = 0.03, MARBLE_X0 = 0.12;                            // ビー玉
const RAMP_A = V3(0.55, 0.95, 0), RAMP_B = V3(0.98, 0.735, 0); // 定規の坂
const BK = { h: 0.15, th: 0.022, d: 0.105, x0: 1.10, dx: 0.075 }; // 文庫本
const SEE = { x: 3.1, half: 0.2, py: 0.035 };                 // シーソー（消しゴムの上の定規）
const BR = 0.022;                                             // ピンポン玉
const CUP = { x: 3.75, base: 0.45, h: 0.1, r: 0.042 };        // コップ（段ボール箱の上）
const PEN = { x: 4.42, y: 2.4, z: -0.75, L: 1.28, a0: 50 * DEG }; // 振り子
const SW = { l: 4.22, r: 4.42, y: 1.13, z: -1.0 };            // スイッチ
const FAN = { x: 4.95, z: -0.7 };                             // 扇風機
const LIE = { x: -1.7, y: 0.40 };                             // 寝ている人物の足元
const STAND = V3(-0.5, 0, 0.75), CORNER = V3(3.92, 0, 0.75), PRESS_AT = V3(3.92, 0, -0.51);
const WALK_V = 1.6, SEG1 = CORNER.x - STAND.x, SEG2 = CORNER.z - PRESS_AT.z;
const WALK1 = T.walk0 + (SEG1 + SEG2) / WALK_V;

// 振り子の角度（+ は手前に引いた向き）
const OMEGA = Math.sqrt(9.8 / PEN.L), A_HIT = Math.asin((SW.z + 0.07 - PEN.z) / PEN.L);
function penAngle(t) {
  if (t < T.release) return PEN.a0;
  if (t < T.hit) return PEN.a0 * Math.cos(OMEGA * (t - T.release));
  const tau = t - T.hit;
  return Math.max(A_HIT, A_HIT + 0.15 * Math.sin(OMEGA * tau) * Math.exp(-0.7 * tau));
}

// 立ち姿の人物の脚を、腰を軸に振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// 2点を結ぶ細い棒（ひも）
function makeString(scene, color = 0xf2f2f2, r = 0.004) {
  const m = mesh(new THREE.CylinderGeometry(r, r, 1, 6), M(color, { roughness: 0.9 }), false); scene.add(m);
  const up = V3(0, 1, 0), d = V3();
  return (a, b) => { d.subVectors(b, a); const len = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, Math.max(1e-4, len), 1); m.quaternion.setFromUnitVectors(up, d.normalize()); };
}
// 札（スイッチの下の名前、本の背）
const labelTex = (text, bg, fg, w = 256, h = 96) => canvasTex(w, h, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${Math.round(h * 0.62)}px "Noto Sans CJK JP"`; g.fillText(text, w / 2, h / 2 + 2);
});

function makeCar() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const red = M(0xe5484d, { roughness: 0.35, metalness: 0.1 });
  const b = mesh(new RoundedBoxGeometry(0.12, 0.03, 0.06, 3, 0.008), red); b.position.y = 0.03; body.add(b);
  const cab = mesh(new RoundedBoxGeometry(0.06, 0.025, 0.05, 3, 0.008), red); cab.position.set(-0.008, 0.055, 0); body.add(cab);
  const glass = mesh(new THREE.BoxGeometry(0.062, 0.017, 0.044), M(0x9fd3ff, { roughness: 0.1 }), false); glass.position.set(-0.008, 0.056, 0); body.add(glass);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.008, 0.04), glowM(0xfff2a8, 1.2)); lamp.position.set(0.061, 0.032, 0); body.add(lamp);
  const wheels = [];
  for (const x of [-0.038, 0.038]) for (const z of [-0.031, 0.031]) {
    const w = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 16), M(0x1b1b1b)); w.rotation.x = Math.PI / 2; w.position.set(x, 0.014, z); body.add(w);
    const hub = mesh(new THREE.BoxGeometry(0.016, 0.004, 0.013), M(0xcccccc), false); w.add(hub); wheels.push(w);
  }
  return { g, wheels };
}
function makeSock() {
  const g = new THREE.Group();
  const stripe = canvasTex(64, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2f7df6' : '#f5f0e6'; c.fillRect(0, i * h / 8, w, h / 8); } });
  const m = M(0xffffff, { map: stripe, roughness: 0.95 });
  const leg = mesh(new THREE.CapsuleGeometry(0.05, 0.16, 6, 16), m); leg.position.y = -0.1; g.add(leg);
  const foot = mesh(new THREE.CapsuleGeometry(0.058, 0.08, 6, 16), M(0x2f7df6, { roughness: 0.95 })); foot.rotation.z = Math.PI / 2; foot.position.set(0.05, -0.2, 0); g.add(foot);
  const cuff = mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 20), M(0xf5f0e6), false); cuff.rotation.x = Math.PI / 2; cuff.position.y = -0.0; g.add(cuff);
  return g;
}
function makeFan() {
  const g = new THREE.Group(), white = M(0xf2f2f2, { roughness: 0.4 }), grey = M(0x9aa3ad, { roughness: 0.4 });
  const base = mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 32), white); base.position.y = 0.02; g.add(base);
  const pole = mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.85, 12), white); pole.position.y = 0.45; g.add(pole);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), glowM(0x4fd1ff, 2.5)); led.position.set(0.12, 0.045, 0.08); g.add(led);
  const head = new THREE.Group(); head.position.y = 0.95; g.add(head);
  const motor = mesh(new THREE.CapsuleGeometry(0.06, 0.1, 6, 16), white); motor.rotation.x = Math.PI / 2; motor.position.z = -0.08; head.add(motor);
  const blades = new THREE.Group(); blades.position.z = 0.03; head.add(blades);
  const hub = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16), white); hub.rotation.x = Math.PI / 2; blades.add(hub);
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group(); p.rotation.z = i * TAU / 3; blades.add(p);
    const b = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 20), M(0x8ecae6, { roughness: 0.3, transparent: true, opacity: 0.9 })); b.rotation.x = Math.PI / 2; b.scale.set(1, 1, 1.5); b.position.y = 0.11; b.rotation.y = 0.3; p.add(b);
  }
  // 前後の網（輪と放射の線）
  for (const z of [-0.02, 0.07]) {
    const ring = mesh(new THREE.TorusGeometry(0.21, 0.006, 6, 40), grey, false); ring.position.z = z; head.add(ring);
    for (let i = 0; i < 12; i++) { const s = mesh(new THREE.BoxGeometry(0.003, 0.42, 0.003), grey, false); s.rotation.z = i * Math.PI / 12; s.position.z = z; head.add(s); }
  }
  return { g, head, blades };
}

function buildRoom(stage) {
  const scene = new THREE.Scene(); const bg = new THREE.Color(0xd9cdb8); scene.background = bg;
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.02, 60);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [2, 6, 5], range: 6 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const moon = new THREE.DirectionalLight(0x6f8cff, 0); moon.position.set(1.8, 2, -3); scene.add(moon);

  // 床（木目）・壁・天井
  const floorT = canvasTex(512, 512, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#b98552' : '#c4915c'; c.fillRect(0, i * 64, w, 62); c.fillStyle = 'rgba(90,50,20,.35)'; c.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [3, 3]);
  const floor = mesh(new THREE.PlaneGeometry(12, 12), M(0xffffff, { map: floorT, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(1.5, 0, 3); scene.add(floor);
  const wallT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#eee6d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e6dcc8'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 12, h); }, [12, 3]);
  const wallM = M(0xffffff, { map: wallT, roughness: 0.95 });
  const wall = mesh(new THREE.PlaneGeometry(12, 2.4), wallM, false); wall.position.set(1.5, 1.2, -1.0); scene.add(wall);
  const side = mesh(new THREE.PlaneGeometry(4, 2.4), wallM, false); side.rotation.y = -Math.PI / 2; side.position.set(5.35, 1.2, 1); scene.add(side);
  const ceil = mesh(new THREE.PlaneGeometry(12, 8), M(0xf4f1ea, { roughness: 0.95 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(1.5, 2.4, 1); scene.add(ceil);
  const skirt = mesh(new THREE.BoxGeometry(12, 0.06, 0.015), M(0x7a5634), false); skirt.position.set(1.5, 0.03, -0.99); scene.add(skirt);
  // 窓（夜）
  const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), glowM(0x1d2b5c, 1)); win.position.set(1.8, 1.65, -0.995); scene.add(win);
  const moonDisc = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), glowM(0xfff3c4, 1.6)); moonDisc.position.set(2.05, 1.82, -0.99); scene.add(moonDisc);
  const frameM = M(0xf8f8f8);
  for (const [w, h, x, y] of [[0.96, 0.04, 1.8, 2.0], [0.96, 0.04, 1.8, 1.3], [0.04, 0.7, 1.33, 1.65], [0.04, 0.7, 2.27, 1.65], [0.03, 0.7, 1.8, 1.65]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.03), frameM, false); f.position.set(x, y, -0.985); scene.add(f); }
  // 天井の照明
  const lampM = glowM(0xfff6e0, 1.5);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.06, 40), lampM); lamp.position.set(1.6, 2.37, 0); scene.add(lamp);

  // 布団と人物
  const mat = mesh(new RoundedBoxGeometry(1.95, 0.12, 0.9, 3, 0.04), M(0xf3f3f8, { roughness: 0.9 })); mat.position.set(-0.98, 0.06, 0); scene.add(mat);
  const pillow = mesh(new RoundedBoxGeometry(0.32, 0.1, 0.5, 4, 0.045), M(0xe9f1ff, { roughness: 0.9 })); pillow.position.set(-0.2, 0.17, 0); scene.add(pillow);
  const blanketT = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#e07a5f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2cc8f'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) { c.beginPath(); c.arc(i * 32 + 16, j * 32 + 16, 7, 0, TAU); c.fill(); } }, [2, 2]);
  const blanket = mesh(new RoundedBoxGeometry(1.25, 0.6, 0.95, 4, 0.14), M(0xffffff, { map: blanketT, roughness: 0.95 })); scene.add(blanket);
  const hero = makeFigure({ shirt: 0x7fb3e6, standing: true }); hero.g.scale.setScalar(0.55); scene.add(hero.g);
  const legs = legPivots(hero);
  const qLie = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)));
  const qY = a => new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a);
  const qWalkX = qY(Math.PI / 2), qWall = qY(Math.PI);

  // 低い棚・ビー玉・止め板・ひも
  const wood = M(0xa8743f, { roughness: 0.6 });
  const cab = mesh(new THREE.BoxGeometry(CAB.x1 - CAB.x0, CAB.top, 0.5), wood); cab.position.set((CAB.x0 + CAB.x1) / 2, CAB.top / 2, -0.1); scene.add(cab);
  for (const y of [0.3, 0.62]) { const d = mesh(new THREE.BoxGeometry(0.5, 0.012, 0.01), M(0x7a5634), false); d.position.set(0.275, y, 0.152); scene.add(d); }
  const marble = mesh(new THREE.SphereGeometry(MR, 24, 16), M(0x2f7df6, { roughness: 0.1, metalness: 0.1, emissive: 0x0a2a66, emissiveIntensity: 0.4 })); scene.add(marble);
  const stopper = new THREE.Group(); stopper.position.set(MARBLE_X0 + 0.045, CAB.top, 0); scene.add(stopper);
  const stopM = mesh(new THREE.BoxGeometry(0.006, 0.08, 0.07), M(0xffd23f)); stopM.position.y = 0.04; stopper.add(stopM);
  const pullStr = makeString(scene, 0xfafafa, 0.004);
  // 定規の坂
  const rulerT = canvasTex(512, 32, (c, w, h) => { c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#333'; for (let i = 0; i <= 50; i++) c.fillRect(i * w / 50, 0, 2, i % 5 ? h * 0.3 : h * 0.6); });
  const rulerM = M(0xffffff, { map: rulerT, roughness: 0.4 });
  const rampLen = RAMP_A.distanceTo(RAMP_B), rampAng = Math.atan2(RAMP_B.y - RAMP_A.y, RAMP_B.x - RAMP_A.x);
  const ramp = new THREE.Group(); scene.add(ramp);
  const rampM = mesh(new THREE.BoxGeometry(rampLen, 0.006, 0.05), rulerM); ramp.add(rampM);
  ramp.position.copy(RAMP_A).add(RAMP_B).multiplyScalar(0.5).add(V3(0, -0.003, 0)); ramp.rotation.z = rampAng;
  const rampRest = ramp.position.clone();

  // 机
  const desk = new THREE.Group(); scene.add(desk);
  const top = mesh(new THREE.BoxGeometry(DESK.x1 - DESK.x0, 0.03, 0.7), M(0x8a5a2b, { roughness: 0.5 })); top.position.set((DESK.x0 + DESK.x1) / 2, DESK.top - 0.015, 0); desk.add(top);
  for (const x of [DESK.x0 + 0.04, DESK.x1 - 0.04]) for (const z of [-0.3, 0.3]) { const l = mesh(new THREE.BoxGeometry(0.04, DESK.top - 0.03, 0.04), M(0x5d3b1c)); l.position.set(x, (DESK.top - 0.03) / 2, z); desk.add(l); }

  // 文庫本8冊（背を手前に。色違い）
  const BOOK_COLS = ['#d7263d', '#2f7df6', '#22b573', '#f5b301', '#9b59b6', '#ff8a00', '#14b8a6', '#e5484d'];
  const pageM = M(0xf6f0dc, { roughness: 0.9 });
  const books = BOOK_COLS.map((col, i) => {
    const p = new THREE.Group(); p.position.set(BK.x0 + BK.dx * i + BK.th / 2, DESK.top, 0); scene.add(p);
    const spine = canvasTex(64, 256, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(8, 40, w - 16, 6); c.fillRect(8, 200, w - 16, 6); c.fillRect(22, 70, w - 44, 100); });
    const coverM = M(new THREE.Color(col).getHex(), { roughness: 0.7 });
    const mats = [coverM, coverM, pageM, pageM, M(0xffffff, { map: spine, roughness: 0.7 }), coverM];
    const b = mesh(new THREE.BoxGeometry(BK.th, BK.h, BK.d), mats); b.position.set(-BK.th / 2, BK.h / 2, 0); p.add(b);
    return p;
  });
  const car = makeCar(); scene.add(car.g);

  // シーソー（消しゴム＋定規）とピンポン玉
  const eraser = new THREE.Group(); eraser.position.set(SEE.x, 0, 0); scene.add(eraser);
  const er = mesh(new THREE.BoxGeometry(0.06, 0.03, 0.025), M(0xffffff, { roughness: 0.8 })); er.rotation.y = Math.PI / 2; er.position.y = 0.015; eraser.add(er);
  const sleeve = mesh(new THREE.BoxGeometry(0.035, 0.032, 0.027), M(0x1e5bd6)); sleeve.rotation.y = Math.PI / 2; sleeve.position.y = 0.015; eraser.add(sleeve);
  const see = new THREE.Group(); see.position.set(SEE.x, SEE.py, 0); scene.add(see);
  const seeM = mesh(new THREE.BoxGeometry(SEE.half * 2, 0.006, 0.035), rulerM); seeM.position.y = 0.003; see.add(seeM);
  const ball = mesh(new THREE.SphereGeometry(BR, 20, 14), M(0xff8a00, { roughness: 0.35 })); scene.add(ball);
  const seeTilt = t => (t < T.land ? -1 : t < T.land + 0.08 ? lerp(-1, 1, (t - T.land) / 0.08) : 1) * Math.asin(SEE.py / SEE.half);

  // 段ボール箱とコップ
  const boxT = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#c89b63'; c.fillRect(0, 0, w, h); c.fillStyle = '#a77d48'; c.fillRect(0, h * 0.45, w, 10); });
  const box = mesh(new THREE.BoxGeometry(0.26, CUP.base, 0.26), M(0xffffff, { map: boxT, roughness: 0.9 })); box.position.set(CUP.x, CUP.base / 2, 0); scene.add(box);
  const cupP = new THREE.Group(); cupP.position.set(CUP.x + 0.035, CUP.base, 0); scene.add(cupP);
  const cupM = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: 0.05, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(CUP.r, 0.035, CUP.h, 28, 1, true), cupM); cup.position.set(-0.035, CUP.h / 2, 0); cupP.add(cup);
  const cupB = new THREE.Mesh(new THREE.CircleGeometry(0.035, 28), cupM); cupB.rotation.x = -Math.PI / 2; cupB.position.set(-0.035, 0.002, 0); cupP.add(cupB);
  const cupRim = mesh(new THREE.TorusGeometry(CUP.r, 0.003, 6, 28), M(0xdff4ff, { roughness: 0.1 }), false); cupRim.rotation.x = Math.PI / 2; cupRim.position.set(-0.035, CUP.h, 0); cupP.add(cupRim);
  const cupStr = makeString(scene, 0xfafafa, 0.003);
  const cupHook = new THREE.Object3D(); cupHook.position.set(0.005, CUP.h, 0); cupP.add(cupHook);

  // 振り子（天井のフック・ひも・靴下）
  const hook = mesh(new THREE.TorusGeometry(0.02, 0.005, 6, 16), M(0x888888, { metalness: 0.6 }), false); hook.position.set(PEN.x, PEN.y - 0.02, PEN.z); scene.add(hook);
  const pen = new THREE.Group(); pen.position.set(PEN.x, PEN.y, PEN.z); scene.add(pen);
  const rope = mesh(new THREE.CylinderGeometry(0.004, 0.004, PEN.L - 0.25, 6), M(0xfafafa), false); rope.position.y = -(PEN.L - 0.25) / 2; pen.add(rope);
  const sock = makeSock(); sock.position.y = -(PEN.L - 0.25); pen.add(sock);
  const sockBottom = new THREE.Object3D(); sockBottom.position.y = -PEN.L + 0.04; pen.add(sockBottom);

  // スイッチ2つと札
  const swParts = [SW.l, SW.r].map((x, i) => {
    const plate = mesh(new RoundedBoxGeometry(0.08, 0.12, 0.012, 2, 0.004), M(0xf8f8f8, { roughness: 0.4 })); plate.position.set(x, SW.y, SW.z + 0.006); scene.add(plate);
    const rocker = new THREE.Group(); rocker.position.set(x, SW.y, SW.z + 0.012); scene.add(rocker);
    const rk = mesh(new THREE.BoxGeometry(0.04, 0.07, 0.012), M(0xffffff, { roughness: 0.3 })); rk.position.z = 0.006; rocker.add(rk);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.005, 12), glowM(i ? 0x22b573 : 0xff8a00, 1.3)); dot.position.set(0, 0.025, 0.0125); rocker.add(dot);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(i ? 0.1 : 0.08, 0.035), new THREE.MeshBasicMaterial({ map: labelTex(i ? '扇風機' : '電気', '#ffffff', '#111111', i ? 288 : 224, 96) }));
    tag.position.set(x, SW.y - 0.09, SW.z + 0.003); scene.add(tag);
    return rocker;
  });
  const fan = makeFan(); fan.g.position.set(FAN.x, 0, FAN.z); scene.add(fan.g);

  // 風の白い線
  const r = rng(31), streaks = [];
  const streakM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 26; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.008), streakM); scene.add(s); streaks.push({ s, y: 0.15 + r() * 1.3, z: -0.6 + r() * 1.2, ph: r(), sp: 3 + 2 * r() }); }

  // 風で飛ぶ物：本・坂の定規・シーソーの定規・消しゴム・コップ・箱・ビー玉・車・玉。飛び始めは扇風機から遠いほど遅い
  const fly = (obj, i) => { const rr = rng(100 + i); return { obj, spin: V3(rr() - 0.5, rr() - 0.5, rr() - 0.5).multiplyScalar(14), up: 0.6 + 0.8 * rr(), k: 0.8 + 0.6 * rr() }; };
  const flyers = [...books, ramp, see, eraser, cupP, box, marble, car.g, ball].map(fly);
  const flyStart = x => T.wind + (FAN.x - x) * 0.09;
  const baseQ = new THREE.Quaternion(), e = new THREE.Euler();
  function blow(f, t) {
    const x0 = f.obj.position.x, tau = t - flyStart(x0); if (tau <= 0) return;
    f.obj.position.x = x0 - f.k * (0.8 * tau + 2.5 * tau * tau);
    f.obj.position.y += Math.max(0, f.up * tau * 2.2 - 1.6 * tau * tau);
    f.obj.position.z += 0.3 * f.k * tau;
    baseQ.setFromEuler(e.set(f.spin.x * tau, f.spin.y * tau, f.spin.z * tau)); f.obj.quaternion.premultiply(baseQ);
  }

  const lightTarget = V3(), tmp = V3(), tmp2 = V3();
  function update(t) {
    // ---- 人物 ----
    const up = sstep(T.up, T.up + 0.9, t);
    hero.armL.rotation.set(0, 0, 0); hero.armR.rotation.set(0, 0, 0); legs.forEach(l => l.rotation.set(0, 0, 0));
    hero.head.rotation.set(0, 0, 0); hero.inner.position.y = 0;
    if (t < T.walk0) {
      hero.g.quaternion.copy(qLie).slerp(qWalkX, up);
      hero.g.position.set(lerp(LIE.x, STAND.x, up), lerp(LIE.y, 0, up), lerp(0, STAND.z, up));
      hero.head.rotation.y = 0.7 * (1 - up);
      // ひもを引く：腕を上げてから足のほうへ引く
      const reach = sstep(0.6, 1.5, t), pull = sstep(T.pull - 0.15, T.pull + 0.2, t);
      hero.armR.rotation.x = lerp(0, -Math.PI / 2 - 0.25 + 0.7 * pull, reach) * (1 - up);
    } else {
      // 歩く：+x へ SEG1、曲がって -z へ SEG2
      const s = Math.min(SEG1 + SEG2, (t - T.walk0) * WALK_V), walking = t < WALK1;
      if (s < SEG1) hero.g.position.set(STAND.x + s, 0, STAND.z); else hero.g.position.set(CORNER.x, 0, CORNER.z - (s - SEG1));
      hero.g.quaternion.copy(qWalkX).slerp(qWall, sstep(SEG1 - 0.25, SEG1 + 0.25, s));
      const ph = TAU * 1.8 * (t - T.walk0), sw = walking ? 0.55 : 0;
      legs[0].rotation.x = sw * Math.sin(ph); legs[1].rotation.x = -sw * Math.sin(ph);
      hero.armR.rotation.x = -0.45 * sw * Math.sin(ph);
      hero.inner.position.y = walking ? 0.05 * Math.abs(Math.sin(ph)) : 0;
      // 左手でスイッチを押す
      const raise = sstep(WALK1, T.press - 0.05, t), back = sstep(T.press + 0.5, T.press + 1.1, t);
      hero.armL.rotation.x = walking ? 0.45 * sw * Math.sin(ph) : -(Math.PI / 2 + 0.06) * raise * (1 - back);
      hero.armL.rotation.z = -0.12 * raise * (1 - back);
    }
    // 布団：起きると足のほうへめくれる
    blanket.position.set(-1.2 - 0.45 * up, 0.42 - 0.15 * up, 0); blanket.rotation.z = 0.25 * up; blanket.scale.set(1, 1 - 0.4 * up, 1);

    // ---- 手順1：ひもと止め板 ----
    const pulled = sstep(T.pull, T.pull + 0.2, t);
    stopper.rotation.z = -1.45 * pulled;
    hero.armR.updateMatrixWorld(true);
    const hand = up < 0.05 ? hero.armR.localToWorld(tmp.set(0, -0.86, 0)) : tmp.set(-0.4, 0.6, 0.3);
    const sTop = stopper.localToWorld(tmp2.set(0, 0.075, 0));
    if (t < T.up) pullStr(hand, sTop); else pullStr(tmp.set(-0.1, 0.2, 0.2), sTop);

    ramp.position.copy(rampRest); ramp.quaternion.identity(); ramp.rotation.z = rampAng;
    // ---- ビー玉 ----
    let mx, my, dist;
    const RL = rampLen;
    if (t < T.marble) { mx = MARBLE_X0; my = CAB.top + MR; dist = 0; }
    else if (t < T.ramp) { const k = (t - T.marble) / (T.ramp - T.marble); mx = MARBLE_X0 + (CAB.x1 - MARBLE_X0) * k ** 1.6; my = CAB.top + MR; dist = mx - MARBLE_X0; }
    else if (t < T.rampEnd) { const k = (t - T.ramp) / (T.rampEnd - T.ramp), s = RL * (0.6 * k + 0.4 * k * k); mx = RAMP_A.x + Math.cos(rampAng) * s; my = RAMP_A.y + Math.sin(rampAng) * s + MR; dist = CAB.x1 - MARBLE_X0 + s; }
    else { const k = clamp((t - T.rampEnd) / (T.book0 - T.rampEnd)), xb = BK.x0 - MR - 0.002; mx = lerp(RAMP_B.x, xb, k); my = DESK.top + MR; dist = CAB.x1 - MARBLE_X0 + RL + (mx - RAMP_B.x); }
    if (t > T.book0) { const tau = t - T.book0; mx -= 0.04 * (1 - Math.exp(-tau * 6)); }
    marble.position.set(mx, my, 0); marble.rotation.set(0, 0, -dist / MR);

    // ---- 本 ----
    const thC = Math.asin((BK.dx - BK.th) / BK.h);
    books.forEach((b, i) => {
      b.position.set(BK.x0 + BK.dx * i + BK.th, DESK.top, 0); b.quaternion.identity();
      const h0 = BOOK[i], h1 = i < NB - 1 ? BOOK[i + 1] : T.car;
      let phi = 0;
      if (t >= h0) phi = t < h1 ? thC * ((t - h0) / (h1 - h0)) ** 2 : lerp(thC, i < NB - 2 ? 68 * DEG : i === NB - 2 ? 80 * DEG : 90 * DEG, sstep(h1, h1 + (i === NB - 1 ? 0.3 : 0.45), t));
      b.rotation.z = -phi;
    });

    // ---- 車 ----
    car.g.quaternion.identity();
    let cx = CAR_X0, cy = DESK.top, pitch = 0;
    if (t >= T.car) {
      const tau = t - T.car; cx = CAR_X0 + CAR_V * tau;
      if (t >= T.edge) { const f = Math.min(t, T.land) - T.edge; cy = DESK.top - G * f * f; pitch = -0.6 * (f / FALL); }
      if (t >= T.land) { cx = CAR_X0 + CAR_V * (T.land - T.car) + 0.05 * (1 - Math.exp(-(t - T.land) * 8)); cy = 0.0; pitch = seeTilt(t) * 0.8; }
    }
    car.g.position.set(cx, cy, 0); car.g.rotation.z = pitch;
    const roll = (Math.min(t, T.land) > T.car ? CAR_V * (Math.min(t, T.land) - T.car) : 0) / 0.014;
    car.wheels.forEach(w => { w.rotation.y = roll; });

    // ---- シーソーと玉 ----
    const tilt = seeTilt(t); see.position.set(SEE.x, SEE.py, 0); see.rotation.set(0, 0, tilt); eraser.position.set(SEE.x, 0, 0); eraser.quaternion.identity();
    const bx0 = SEE.x + (SEE.half - 0.03) * Math.cos(-Math.asin(SEE.py / SEE.half)), by0 = 0.01 + BR;
    const rimX = CUP.x - CUP.r - BR * 0.4, rimY = CUP.base + CUP.h + BR;
    let bx = bx0, by = by0;
    if (t >= T.land && t < T.rim) { const tau = t - T.land, D = T.rim - T.land, vy = (rimY - by0 + G * D * D) / D; bx = lerp(bx0, rimX, tau / D); by = by0 + vy * tau - G * tau * tau; }
    else if (t >= T.rim && t < T.in) { const k = (t - T.rim) / (T.in - T.rim); bx = lerp(rimX, CUP.x, k); by = lerp(rimY, CUP.base + 0.01 + BR, k * k) + 0.12 * Math.sin(Math.PI * Math.min(1, k * 1.3)); }
    else if (t >= T.in) { bx = CUP.x; by = CUP.base + 0.005 + BR; }
    ball.position.set(bx, by, 0); ball.quaternion.identity();

    // ---- コップ（玉が入ると +x 側へ傾く）・箱 ----
    box.position.set(CUP.x, CUP.base / 2, 0); box.quaternion.identity();
    cupP.position.set(CUP.x + 0.035, CUP.base, 0); cupP.quaternion.identity();
    const cupTilt = sstep(T.in, T.release, t) * 35 * DEG;
    cupP.rotation.z = -cupTilt;
    if (t >= T.in) { cupP.updateMatrixWorld(true); const lp = cupP.worldToLocal(ball.position.clone()); ball.position.copy(cupP.localToWorld(lp.set(-0.035 + 0.01, 0.005 + BR, 0))); }

    // ---- 振り子 ----
    const a = penAngle(t), windA = sstep(T.wind - 0.1, T.wind + 0.6, t) * (22 * DEG + 5 * DEG * Math.sin(TAU * 2.3 * t)) * (1 - sstep(T.dark, T.dark + 2, t) * 0.4);
    pen.rotation.set(-a, 0, -windA, 'ZXY');
    pen.updateMatrixWorld(true);
    // コップのひも：振れ始めるまで靴下とつながる。そのあとはコップから垂れる
    const ch = cupHook.getWorldPosition(V3());
    if (t < T.release) cupStr(ch, sockBottom.getWorldPosition(V3()));
    else cupStr(ch, sockBottom.getWorldPosition(V3()).lerp(ch.clone().add(V3(0.02, -0.15, 0.02)), sstep(T.release, T.release + 0.3, t)));

    // ---- スイッチ ----
    swParts[1].rotation.x = t < T.hit ? 0.32 : -0.32;
    swParts[0].rotation.x = t < T.press ? 0.32 : -0.32;

    // ---- 扇風機 ----
    const fo = Math.max(0, t - T.fan), WMAX = 26, RAMPUP = 1.2;
    fan.blades.rotation.z = -(fo < RAMPUP ? WMAX * fo * fo / (2 * RAMPUP) : WMAX * (RAMPUP / 2 + fo - RAMPUP));
    fan.head.rotation.y = -Math.PI / 2 + (fo > 0 ? 0.55 * Math.sin(0.9 * fo) : 0);

    // ---- 風 ----
    const wOn = sstep(T.wind - 0.3, T.wind + 0.2, t) * (1 - sstep(T.zero + 1.0, T.zero + 1.8, t));
    streaks.forEach(st => {
      const k = ((t * st.sp / 5 + st.ph) % 1);
      st.s.position.set(FAN.x - 0.3 - k * 5.5, st.y, st.z); st.s.scale.set(wOn, 1, 1); st.s.material.opacity = 0.7;
    });
    flyers.forEach(f => blow(f, t));

    // ---- 明かり ----
    const dk = sstep(T.dark, T.dark + 0.05, t);
    hemi.intensity = lerp(0.55, 0.03, dk); sun.intensity = lerp(1.3, 0.0, dk); moon.intensity = lerp(0, 0.4, dk);
    scene.environmentIntensity = lerp(0.5, 0.06, dk);
    lampM.color.setHex(0xfff6e0).multiplyScalar(lerp(1.5, 0.25, dk));
    bg.setHex(0xd9cdb8).lerp(new THREE.Color(0x05070d), dk);

    camAt(t);
  }

  // ---- カメラ：鍵の時刻のあいだを sstep でつなぐ ----
  const K = [
    [0.0, [-2.6, 2.1, 2.5], [0.0, 0.45, -0.2]],
    [1.7, [-2.3, 1.95, 2.3], [0.0, 0.5, -0.2]],
    [2.15, [0.0, 1.6, 1.45], [0.2, 0.9, -0.1]],
    [2.6, [0.25, 1.55, 1.45], [0.4, 0.9, -0.1]],
    [3.4, [0.95, 1.15, 1.2], [0.95, 0.8, 0]],
    [4.4, [1.4, 1.05, 1.0], [1.4, 0.78, 0]],
    [5.3, [1.85, 1.05, 1.05], [1.9, 0.76, 0]],
    [6.3, [2.55, 0.95, 1.15], [2.6, 0.6, 0]],
    [6.8, [2.95, 0.7, 1.2], [3.0, 0.35, 0]],
    [7.25, [3.45, 0.75, 2.6], [3.45, 0.55, 0]],
    [T.rim + 0.05, [3.65, 0.82, 0.95], [3.72, 0.55, 0]],
    [T.in + 0.15, [3.7, 0.85, 0.85], [3.75, 0.55, 0]],
    [T.release - 0.05, [3.72, 0.88, 0.95], [3.8, 0.58, 0]],
    [T.release + 0.3, [3.0, 1.55, 1.9], [4.15, 1.2, -0.45]],
    [T.hit - 0.1, [3.1, 1.45, 1.6], [4.3, 1.15, -0.7]],
    [T.hit + 0.35, [4.05, 1.05, -0.2], [4.32, 1.1, -1.0]],
    [T.fan, [4.07, 1.05, -0.12], [4.33, 1.08, -1.0]],
    [T.fan + 0.35, [0.7, 1.35, 1.7], [4.9, 0.75, -0.55]],
    [12.9, [0.4, 1.3, 1.9], [4.9, 0.75, -0.55]],
    [13.6, [-0.2, 1.6, 3.6], [-0.5, 0.7, 0]],
  ];
  const K2 = [ // 押す〜終わり
    [WALK1 - 0.3, [5.15, 2.15, 1.6], [4.15, 1.0, -0.8]],
    [T.press + 0.4, [5.1, 2.1, 1.55], [4.15, 1.0, -0.8]],
    [T.dark + 1.6, [2.7, 1.5, 2.5], [4.4, 0.8, -0.6]],
    [DUR, [2.5, 1.5, 2.9], [4.4, 0.8, -0.6]],
  ];
  function keyed(list, t, p, l) {
    let i = 0; while (i < list.length - 1 && t >= list[i + 1][0]) i++;
    const a = list[i], b = list[Math.min(i + 1, list.length - 1)];
    const k = b === a ? 0 : sstep(a[0], b[0], t);
    p.set(...a[1]).lerp(tmp.set(...b[1]), k); l.set(...a[2]).lerp(tmp.set(...b[2]), k);
  }
  const cp = V3(), cl = V3();
  function camAt(t) {
    if (t < T.walk0) keyed(K, t, cp, cl);
    else {
      // 歩く人物を横から追う
      const hp = hero.g.position;
      cp.set(hp.x + 0.3, 1.5, 5.8); cl.set(hp.x + 0.6, 0.8, 0);
      const k = sstep(WALK1 - 0.9, WALK1 - 0.1, t);
      if (k > 0) { keyed(K2, t, tmp2, lightTarget); cp.lerp(tmp2, k); cl.lerp(lightTarget, k); }
      if (t < T.walk0 + 0.5) { const p0 = V3(), l0 = V3(); keyed(K, t, p0, l0); const kk = sstep(T.walk0 - 0.1, T.walk0 + 0.5, t); cp.copy(p0.lerp(cp, kk)); cl.copy(l0.lerp(cl, kk)); }
    }
    cam.position.copy(cp); cam.lookAt(cl);
  }

  const fast = t => (t > T.fan && t < T.zero + 2) || (t > T.dark) ? 24 : 8;
  const bloom = t => (t > T.dark ? 0.5 : 0.2);
  return { scene, cam, update, samples: fast, bloom, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage);
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>電気を消す</b><br>ためだけの装置');
    ui.header(t, '電気を消すためだけの装置');
    const s = TL.stepAt(t);
    if (s) ui.counter(t, { pill: '手順', num: String(s[1]), color: s[1] === 0 ? '#ffffff' : '#ffe033', popAt: s[0] });
    ui.fade(t, DUR, 0.4);
  }
  return { frame };
}
