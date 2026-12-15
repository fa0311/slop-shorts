// 120 紙を42回折ると月に届くので折ってみた
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '紙を42回折ると月に届くので折ってみた', duration: TL.DUR, fps: TL.FPS };
const { FPS, F, D, CUT, Y, C, foldsAt, foldState, nSmooth, mm } = TL;
const DOWN = V3(0, -1, 0);
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const P = V3(), Q = V3();

// ============ 厚さの表示 ============
const num = v => (v < 10 ? v.toFixed(1).replace(/\.0$/, '') : String(Math.round(v)));
function thick(n) {
  const v = mm(n);
  if (v < 10) return [num(v), 'mm'];
  if (v < 1e3) return [num(v / 10), 'cm'];
  if (v < 1e6) return [num(v / 1e3), 'm'];
  const km = v / 1e6;
  if (km < 1e4) return [num(km), 'km'];
  return [num(km / 1e4), '万km'];
}

// ============ 紙の束（上面は白、側面は横線） ============
function lineTex(lines = 16) {
  return canvasTex(64, 512, (g, w, h) => {
    g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < lines; i++) { g.fillStyle = i % 2 ? '#c9c9c2' : '#b5b5ad'; g.fillRect(0, Math.round(i * h / lines), w, 3); }
  }, [1, 1]);
}
function makeStack({ lit = true, shift = [0, 0, 0] } = {}) {
  const tex = lineTex(), geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(shift[0], 0.5 + shift[1], shift[2]);
  const side = lit ? M(0xffffff, { map: tex, roughness: 0.85 }) : new THREE.MeshBasicMaterial({ map: tex, color: 0xf4f4f4 });
  const top = lit ? M(0xfbfbf7, { roughness: 0.85 }) : new THREE.MeshBasicMaterial({ color: 0xffffff });
  const m = mesh(geo, [side, side, top, top, side, side]);
  m.setSize = (w, h, d) => { m.scale.set(w, Math.max(h, 1e-4), d); tex.repeat.set(1, clamp(h / Math.max(w, d) * 0.25, 0.06, 400)); };
  return m;
}
// 折れる紙：止まっている半分（base）と、回って上に乗る半分（flap）
function makePaper(opt = {}) {
  const g = new THREE.Group();
  const base = makeStack(opt); g.add(base);
  const px = new THREE.Group(), pz = new THREE.Group(); g.add(px, pz);
  const fx = makeStack({ ...opt, shift: [0.5, -1, 0] }); px.add(fx);
  const fz = makeStack({ ...opt, shift: [0, -1, -0.5] }); pz.add(fz);
  const end = new THREE.Object3D(); g.add(end);
  return {
    g, base,
    rest(X, h, Z) { base.setSize(X, h, Z); base.position.set(0, 0, 0); px.visible = pz.visible = false; },
    // 左右に折る：base の幅 Xb、めくれる側の幅 wF（右側）
    foldX(Xb, h, Z, wF, p) {
      base.setSize(Xb, h, Z); px.visible = true; pz.visible = false;
      px.position.set(Xb / 2, h, 0); px.rotation.set(0, 0, Math.PI * p); fx.setSize(wF, h, Z);
      px.updateMatrix(); end.position.set(wF * 0.85, -h, 0).applyMatrix4(px.matrix);
    },
    // 奥から手前へ折る
    foldZ(X, h, Zb, wF, p) {
      base.setSize(X, h, Zb); pz.visible = true; px.visible = false;
      pz.position.set(0, h, -Zb / 2); pz.rotation.set(Math.PI * p, 0, 0); fz.setSize(X, h, wF);
      pz.updateMatrix(); end.position.set(0, -h, -wF * 0.9).applyMatrix4(pz.matrix);
    },
    // めくれる側の先（つかむ所）。ワールド座標
    endW(out) { g.updateMatrixWorld(true); return end.getWorldPosition(out); },
  };
}

// 腕を目標の位置へ向ける（腕は肩から -y 向き）
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const d = fig.inner.worldToLocal(target.clone()).sub(arm.position);
  arm.quaternion.setFromUnitVectors(DOWN, d.normalize());
}
function addHair(fig, color = 0x2a1d16) {
  const hair = mesh(new THREE.SphereGeometry(0.565, 24, 12, 0, TAU, 0, Math.PI * 0.42), M(color, { roughness: 0.8 })); hair.rotation.x = -0.35; fig.head.add(hair);
}
const skinOf = fig => fig.head.children[0].material;
// 時刻のキー列 [[t, [x,y,z], [lx,ly,lz]], ...] からカメラを決める
function camKeys(cam, keys, t) {
  let i = 0; while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [t0, p0, l0] = keys[i], [t1, p1, l1] = keys[i + 1], k = sstep(t0, t1, t);
  cam.position.set(lerp(p0[0], p1[0], k), lerp(p0[1], p1[1], k), lerp(p0[2], p1[2], k));
  cam.lookAt(lerp(l0[0], l1[0], k), lerp(l0[1], l1[1], k), lerp(l0[2], l1[2], k));
}

// ============ 乗り物・機械 ============
function makeCar() {
  const g = new THREE.Group(), paint = M(0xe5484d, { roughness: 0.35, metalness: 0.2 }), glass = M(0x1d2a38, { roughness: 0.1, metalness: 0.5 });
  const body = mesh(new RoundedBoxGeometry(1, 0.3, 0.44, 4, 0.06), paint); body.position.y = 0.24; g.add(body);
  const cab = mesh(new RoundedBoxGeometry(0.74, 0.3, 0.42, 4, 0.06), paint); cab.position.set(-0.08, 0.5, 0); g.add(cab);
  const win = mesh(new RoundedBoxGeometry(0.66, 0.2, 0.43, 3, 0.03), glass); win.position.set(-0.08, 0.52, 0); g.add(win);
  const ws = mesh(new THREE.BoxGeometry(0.02, 0.2, 0.36), glass); ws.position.set(0.29, 0.52, 0); g.add(ws);
  const pillar = mesh(new THREE.BoxGeometry(0.04, 0.22, 0.435), paint); pillar.position.set(-0.08, 0.52, 0); g.add(pillar);
  for (const x of [-0.32, 0.32]) for (const z of [-0.2, 0.2]) {
    const wh = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 24), M(0x1b1b1b, { roughness: 0.9 })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.12, z); g.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.085, 16), M(0xcfd3da, { metalness: 0.8, roughness: 0.3 })); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.12, z); g.add(hub);
  }
  for (const z of [-0.14, 0.14]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glowM(0xfff6d0, 1.5)); l.position.set(0.49, 0.3, z); g.add(l); }
  return g;
}
// ブルドーザー（-x 向き。長さ約6m）
function makeDozer() {
  const g = new THREE.Group(), yel = M(0xf5b301, { roughness: 0.45 }), dark = M(0x2a2d33, { roughness: 0.8 }), glass = M(0x1d2a38, { roughness: 0.1, metalness: 0.5 });
  const body = mesh(new THREE.BoxGeometry(3.4, 1.5, 2.2), yel); body.position.set(0.3, 1.45, 0); g.add(body);
  const cab = mesh(new THREE.BoxGeometry(1.5, 1.5, 1.8), yel); cab.position.set(0.9, 2.95, 0); g.add(cab);
  const win = mesh(new THREE.BoxGeometry(1.52, 1.0, 1.6), glass); win.position.set(0.9, 3.05, 0); g.add(win);
  const roof = mesh(new THREE.BoxGeometry(1.7, 0.15, 2.0), yel); roof.position.set(0.9, 3.75, 0); g.add(roof);
  for (const z of [-1.15, 1.15]) { const tr = mesh(new RoundedBoxGeometry(3.8, 0.9, 0.6, 4, 0.3), dark); tr.position.set(0.3, 0.45, z); g.add(tr); }
  const blade = mesh(new THREE.BoxGeometry(0.3, 1.6, 3.2), yel); blade.position.set(-1.95, 0.85, 0); g.add(blade);
  for (const z of [-0.8, 0.8]) { const arm = mesh(new THREE.BoxGeometry(1.4, 0.2, 0.2), dark); arm.position.set(-1.2, 0.9, z); g.add(arm); }
  const stack = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 10), dark); stack.position.set(1.6, 2.6, 0.6); g.add(stack);
  return g;
}
// 塔のクレーン（足元が原点、腕は +x）
function makeCrane(hgt, armL, back) {
  const g = new THREE.Group(), red = M(0xe5484d, { roughness: 0.5 }), yel = M(0xf5b301, { roughness: 0.5 }), grey = M(0x9aa0a8);
  const latT = canvasTex(64, 256, (c, w, h) => { c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, w, h); c.strokeStyle = '#f5b301'; c.lineWidth = 7; c.strokeRect(3, 3, w - 6, h - 6); c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(0, i * 64); c.lineTo(w, i * 64 + 64); } c.stroke(); }, [1, hgt / 4]);
  const latM = new THREE.MeshStandardMaterial({ map: latT, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6 });
  const mast = mesh(new THREE.BoxGeometry(3, hgt, 3), latM); mast.position.y = hgt / 2; g.add(mast);
  const core = mesh(new THREE.BoxGeometry(0.6, hgt, 0.6), yel); core.position.y = hgt / 2; g.add(core);
  const cab = mesh(new THREE.BoxGeometry(4, 3, 3.4), red); cab.position.set(1.5, hgt + 1.5, 2.6); g.add(cab);
  const jib = mesh(new THREE.BoxGeometry(armL + back, 2.2, 2.2), yel); jib.position.set((armL - back) / 2, hgt + 4, 0); g.add(jib);
  const top = mesh(new THREE.ConeGeometry(1.8, 10, 4), yel); top.position.y = hgt + 10; g.add(top);
  const cw = mesh(new THREE.BoxGeometry(6, 4, 3), grey); cw.position.set(-back + 4, hgt + 1.5, 0); g.add(cw);
  return { g, y: hgt + 3 };
}
function makeHeli() {
  const g = new THREE.Group(), white = M(0xf4f6f8, { roughness: 0.35 }), blue = M(0x1f5fbf, { roughness: 0.4 }), dark = M(0x23262b);
  const body = mesh(new THREE.SphereGeometry(1, 24, 16), white); body.scale.set(3.4, 1.9, 1.8); g.add(body);
  const stripe = mesh(new THREE.SphereGeometry(1.01, 24, 16, 0, TAU, 1.45, 0.35), blue); stripe.scale.set(3.4, 1.9, 1.8); g.add(stripe);
  const glass = mesh(new THREE.SphereGeometry(1, 24, 16, -0.9, 1.8, 0.4, 1.2), M(0x1a2d4a, { roughness: 0.1, metalness: 0.5 })); glass.scale.set(3.45, 1.95, 1.85); glass.rotation.y = Math.PI / 2; g.add(glass);
  const boom = mesh(new THREE.CylinderGeometry(0.35, 0.6, 7, 12), white); boom.rotation.z = Math.PI / 2; boom.position.set(-5.8, 0.4, 0); g.add(boom);
  const fin = mesh(new THREE.BoxGeometry(1.4, 2.2, 0.2), blue); fin.position.set(-9.1, 1.2, 0); fin.rotation.z = -0.3; g.add(fin);
  for (const z of [-1.4, 1.4]) { const sk = mesh(new THREE.CylinderGeometry(0.12, 0.12, 5, 8), dark); sk.rotation.z = Math.PI / 2; sk.position.set(0.2, -2.4, z); g.add(sk); }
  const mast = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.8, 8), dark); mast.position.y = 2.1; g.add(mast);
  const rotor = new THREE.Group(); rotor.position.y = 2.5; g.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(8.5, 32), new THREE.MeshBasicMaterial({ color: 0x23262b, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })); disc.rotation.x = -Math.PI / 2; rotor.add(disc);
  for (let k = 0; k < 4; k++) { const b = mesh(new THREE.BoxGeometry(8.5, 0.08, 0.5), dark); b.position.x = 4.25; const p = new THREE.Group(); p.rotation.y = k * Math.PI / 2; p.add(b); rotor.add(p); }
  return { g, rotor };
}
// 旅客機（+x 向き。長さ約1）
function makePlane() {
  const g = new THREE.Group(), white = M(0xf4f6f9, { roughness: 0.35 }), blue = M(0x1f4fbf, { roughness: 0.4 });
  const body = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 20), white); body.rotation.z = Math.PI / 2; g.add(body);
  const nose = mesh(new THREE.SphereGeometry(0.06, 20, 12), white); nose.scale.x = 1.8; nose.position.x = 0.4; g.add(nose);
  const tailc = mesh(new THREE.ConeGeometry(0.06, 0.2, 20), white); tailc.rotation.z = Math.PI / 2; tailc.position.x = -0.5; g.add(tailc);
  const wing = mesh(new THREE.BoxGeometry(0.18, 0.015, 1.0), white); wing.position.set(0.03, -0.03, 0); g.add(wing);
  const stab = mesh(new THREE.BoxGeometry(0.09, 0.012, 0.34), white); stab.position.set(-0.5, 0, 0); g.add(stab);
  const fin = mesh(new THREE.BoxGeometry(0.13, 0.2, 0.012), blue); fin.position.set(-0.5, 0.11, 0); fin.rotation.z = 0.4; g.add(fin);
  const stripe = mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.8, 20, 1, true, 1.3, 0.5), blue); stripe.rotation.z = Math.PI / 2; g.add(stripe);
  for (const z of [-0.25, 0.25]) { const e = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), M(0x9aa0a8)); e.rotation.z = Math.PI / 2; e.position.set(0.08, -0.07, z); g.add(e); }
  return g;
}
// ロケット（+y 向き。長さ約1）。先に「手」の爪がある
function makeRocket() {
  const g = new THREE.Group(), white = M(0xf4f6f9, { roughness: 0.35 }), red = M(0xe5484d, { roughness: 0.4 });
  const body = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 24), white); body.position.y = -0.4; g.add(body);
  const nose = mesh(new THREE.ConeGeometry(0.09, 0.22, 24), red); nose.position.y = -0.04; g.add(nose);
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.BoxGeometry(0.012, 0.16, 0.12), red); const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2; f.position.set(0, -0.64, 0.12); p.add(f); g.add(p); }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 16), glowM(0xffa040, 2.5)); flame.rotation.x = Math.PI; flame.position.y = -0.92; g.add(flame);
  // つかむ爪
  for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(0.03, 0.18, 0.05), M(0x9aa0a8, { metalness: 0.6, roughness: 0.3 })); c.position.set(s * 0.1, 0.02, 0); c.rotation.z = -s * 0.35; g.add(c); }
  g.flame = flame; return g;
}
function moonTex() {
  return canvasTex(1024, 512, (g, w, h) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, s = 4 + r() ** 2 * 40; g.fillStyle = `rgba(90,90,95,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(230,230,230,.5)'; g.lineWidth = 2; g.stroke(); } });
}

// ============ 場面1: 家の前（1単位 = 0.4m） ============
const H1 = [0.012, 0.03, 0.05, 0.08, 0.11, 0.15, 0.2, 0.26, 0.33, 0.4, 0.48, 0.75, 1.2, 2.048];
const FF = 0.74, XS = [3.2], ZS = [2.2];
for (let k = 1; k <= 6; k++) { XS[k] = k % 2 ? XS[k - 1] * FF : XS[k - 1]; ZS[k] = k % 2 ? ZS[k - 1] : ZS[k - 1] * FF; }
const X1 = n => XS[Math.min(n, 6)], Z1 = n => ZS[Math.min(n, 6)];
const KNEEL = V3(0, -0.62, -1.55);

function buildYard(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 300);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [6, 14, 9], range: 16, env: 0.35 });
  const drive = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9b4aa'; g.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(80,70,60,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 3, 3); } g.fillStyle = '#9b968c'; g.fillRect(0, 0, w, 3); }, [8, 8]);
  const ground = mesh(new THREE.PlaneGeometry(70, 70), M(0xffffff, { map: drive, roughness: 0.95 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const lawn = mesh(new THREE.PlaneGeometry(400, 400), M(0x7dbb68, { roughness: 1 }), false); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.02; scene.add(lawn);
  // 家
  const wall = mesh(new THREE.BoxGeometry(34, 12, 0.6), M(0xf2e6d0, { roughness: 0.9 })); wall.position.set(0, 6, -7); scene.add(wall);
  const roof = mesh(new THREE.BoxGeometry(36, 1.2, 5), M(0x8c3b2a)); roof.position.set(0, 12.3, -6); roof.rotation.x = 0.35; scene.add(roof);
  const door = mesh(new THREE.BoxGeometry(2.6, 5.4, 0.2), M(0x7a4f2c)); door.position.set(7, 2.7, -6.65); scene.add(door);
  for (const x of [-5, -11, 13]) { const w = mesh(new THREE.BoxGeometry(3.6, 3, 0.2), M(0x8fc8f5, { roughness: 0.1, metalness: 0.3 })); w.position.set(x, 5.2, -6.65); scene.add(w); const fr = mesh(new THREE.BoxGeometry(3.9, 0.25, 0.35), M(0xffffff)); fr.position.set(x, 3.6, -6.6); scene.add(fr); }
  const plant = (x, z) => { const p = mesh(new THREE.CylinderGeometry(0.5, 0.4, 0.9, 16), M(0xb4673a)); p.position.set(x, 0.45, z); scene.add(p); const b = mesh(new THREE.SphereGeometry(0.9, 16, 12), M(0x3f8f3a)); b.position.set(x, 1.5, z); scene.add(b); };
  plant(-4.5, -5.8); plant(10, -5.8); plant(-9, -5.8);

  const paper = makePaper(); scene.add(paper.g);
  const titleT = canvasTex(1024, 640, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#1b3fa0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.fillText('夏休みの', w / 2, h * 0.3); g.font = 'bold 190px "Noto Sans CJK JP"'; g.fillText('自由研究', w / 2, h * 0.65); });
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.44), new THREE.MeshStandardMaterial({ map: titleT, roughness: 0.9 })); label.rotation.x = -Math.PI / 2; scene.add(label);

  const kid = makeFigure({ shirt: 0xff8a1f, standing: true }); addHair(kid); scene.add(kid.g);
  const kSkin = skinOf(kid), kSkinC = kSkin.color.clone(), red = new THREE.Color(0xff4a3a);
  const dad = makeFigure({ shirt: 0x3d7a4a, standing: true }); addHair(dad, 0x3a2a20); dad.g.scale.setScalar(1.3); scene.add(dad.g);
  const car = makeCar(); car.scale.setScalar(8); scene.add(car);
  const CARX = [[7.2, -22], [7.65, 0], [7.82, 9], [8.0, 0], [8.17, -9], [8.35, 0], [8.7, 22]];
  const carX = t => { if (t <= CARX[0][0]) return CARX[0][1]; for (let i = 0; i < CARX.length - 1; i++) { const [a, x0] = CARX[i], [b, x1] = CARX[i + 1]; if (t < b) { const k = (t - a) / (b - a); return lerp(x0, x1, i === 0 ? 1 - (1 - k) ** 2 : k); } } return CARX[CARX.length - 1][1]; };
  const KEYS = [[0, [0, 3.0, 5.8], [0, 1.0, -0.7]], [3.85, [0, 2.9, 5.5], [0, 1.0, -0.7]], [4.5, [0, 2.9, 5.5], [0, 1.0, -0.7]],
    [5.0, [0, 3.4, 8.8], [0, 2.1, -0.3]], [6.0, [0, 3.4, 8.8], [0, 2.1, -0.3]], [6.6, [1.0, 4.4, 12.5], [1.0, 2.4, -0.5]],
    [7.15, [1.0, 4.4, 12.5], [1.0, 2.4, -0.5]], [7.45, [0, 11.5, 17.5], [0, 1.2, 0]], [8.7, [0, 11.8, 18.3], [0, 1.2, 0]]];
  const tA = V3(), tB = V3(), e = V3();
  const hop = (t, a, b, h) => { const u = clamp((t - a) / (b - a)); return { u, y: h * Math.sin(Math.PI * u) }; };

  function update(t) {
    const st = foldState(t), n = st.n;
    // 紙
    if (st.k >= 1 && st.k <= 6) {
      const k = st.k, h = H1[k - 1];
      if (k % 2) paper.foldX(XS[k], h, ZS[k - 1], lerp(XS[k - 1] - XS[k], XS[k], st.p), st.p);
      else paper.foldZ(XS[k - 1], h, ZS[k], lerp(ZS[k - 1] - ZS[k], ZS[k], st.p), st.p);
    } else if (st.k >= 7 && st.k <= 13) paper.foldX(X1(6), H1[st.k - 1], Z1(6), X1(6), st.p);
    else paper.rest(X1(n), H1[Math.min(n, 13)], Z1(n));
    const top = st.k ? H1[st.k - 1] : H1[Math.min(n, 13)];
    label.visible = n === 0; label.position.set(0, top + 0.003, 0);
    // 子ども
    const strain = sstep(Y.strain, Y.strain + 0.2, t) * (1 - sstep(Y.jump, Y.jump + 0.1, t));
    const redK = sstep(Y.strain, Y.strain + 0.4, t) * (1 - sstep(5.6, 6.2, t));
    kSkin.color.copy(kSkinC).lerp(red, 0.85 * redK);
    kid.eyes.forEach(x => x.scale.set(1, 1 - 0.75 * strain, 1)); kid.mouth.scale.set(1 + 0.8 * strain, 0.5 + 0.4 * strain, 0.4);
    kid.head.rotation.set(0, 0, 0); kid.inner.rotation.set(0, 0, 0); kid.g.rotation.set(0, 0, 0);
    if (t < Y.jump) {
      const shake = 0.03 * strain * Math.sin(t * TAU * 12);
      kid.g.position.set(KNEEL.x + shake, KNEEL.y, KNEEL.z); kid.inner.rotation.x = 0.38 + 0.1 * strain; kid.head.rotation.x = -0.25;
      // 手：めくれる側の先へ
      const hTop = top + 0.12;
      tA.set(0.55, hTop, -Z1(n) / 2 + 0.2); tB.set(-0.55, hTop, -Z1(n) / 2 + 0.2);
      const k = st.k || (n < 6 && t > F[n + 1] - D[n + 1] - 0.25 ? n + 1 : 0);
      if (k >= 1 && k <= 6) {
        paper.endW(e); const w = sstep(F[k] - D[k] - 0.22, F[k] - D[k], t) * (1 - sstep(F[k], F[k] + 0.12, t));
        if (k % 2) { tA.lerp(e.clone().add(V3(0.05, 0.1, 0.25)), w); tB.lerp(e.clone().add(V3(0.05, 0.1, -0.25)), w * 0.6); }
        else { tA.lerp(e.clone().add(V3(0.3, 0.1, -0.05)), w); tB.lerp(e.clone().add(V3(-0.3, 0.1, -0.05)), w); }
      }
      if (strain > 0) { tA.lerp(V3(0.3, H1[6] + 0.05, 0), strain); tB.lerp(V3(-0.3, H1[6] + 0.05, 0), strain); }
      aim(kid, kid.armR, tA); aim(kid, kid.armL, tB);
    } else {
      kid.armR.quaternion.identity(); kid.armL.quaternion.identity();
      let x = 0, y = 0, z = 0, up = 0;
      if (t < F[7]) { const h = hop(t, Y.jump, F[7], 1.4); x = 0; z = lerp(KNEEL.z, 0, h.u); y = lerp(KNEEL.y, H1[7], h.u) + h.y; up = 1; }
      else if (t < F[9]) { const k = t < F[8] ? 8 : 9, h = hop(t, F[k - 1] + 0.05, F[k], 0.5); y = (h.u <= 0 ? H1[k - 1] : lerp(H1[k - 1], H1[k], h.u)) + h.y; up = h.u > 0 && h.u < 1 ? 1 : 0; }
      else if (t < Y.dadHop) { y = H1[9]; }
      else if (t < Y.off[0]) { const h = hop(t, Y.dadHop, F[10], 1.0); x = lerp(0, -0.42, h.u); y = lerp(H1[9], H1[10], h.u) + h.y; up = h.u < 1 ? 1 : 0; }
      else { const h = hop(t, Y.off[0], Y.off[1], 1.2); x = lerp(-0.42, -3.4, h.u); z = lerp(0, 3.4, h.u); y = lerp(H1[10], 0, h.u) + h.y; }
      kid.g.position.set(x, y, z);
      kid.armR.rotation.set(-2.6 * up, 0, 0.3 * up); kid.armL.rotation.set(-2.6 * up, 0, -0.3 * up);
      // 父を呼ぶ
      const call = sstep(Y.call[0] - 0.1, Y.call[0], t) * (1 - sstep(Y.call[1], Y.call[1] + 0.1, t));
      if (call > 0) { kid.g.rotation.y = 0.6 * call; kid.armR.rotation.set(-2.4 * call, 0, 0.5 * call); kid.mouth.scale.set(1.4, 1.6, 0.4); }
      if (t > Y.off[1]) { kid.g.rotation.y = 0.5; kid.head.rotation.x = -0.15; kid.eyes.forEach(x => x.scale.setScalar(1.5)); kid.mouth.scale.set(1.2, 1.8, 0.4); }
    }
    // 父
    if (t < Y.dadWalk[0]) dad.g.position.set(30, 0, 0);
    else {
      dad.armR.quaternion.identity(); dad.armL.quaternion.identity(); dad.g.rotation.set(0, 0, 0); dad.inner.rotation.set(0, 0, 0);
      let x, y = 0, z, up = 0;
      if (t < Y.dadHop) { const k = sstep(Y.dadWalk[0], Y.dadWalk[1], t); x = lerp(8, 1.9, k); z = lerp(-4.2, 0, k); y = 0.15 * Math.abs(Math.sin(t * 14)) * (k < 1 ? 1 : 0); dad.g.rotation.y = k < 1 ? -1.1 : -0.4; }
      else if (t < Y.off[0]) { const h = hop(t, Y.dadHop, F[10], 1.0); x = lerp(1.9, 0.5, h.u); z = 0; y = lerp(0, H1[10], h.u) + h.y; up = h.u < 1 ? 1 : 0; }
      else { const h = hop(t, Y.off[0], Y.off[1], 1.2); x = lerp(0.5, 3.6, h.u); z = lerp(0, 3.2, h.u); y = lerp(H1[10], 0, h.u) + h.y; dad.g.rotation.y = -0.5; dad.eyes.forEach(x => x.scale.setScalar(1.5)); }
      dad.g.position.set(x, y, z);
      dad.armR.rotation.set(-2.6 * up, 0, 0.3 * up); dad.armL.rotation.set(-2.6 * up, 0, -0.3 * up);
    }
    // 車：紙の上で持ち上がる
    const cx = carX(t), over = clamp(1 - (Math.abs(cx) - 2.6) / 1.6), hs = H1[Math.min(foldsAt(t), 13)];
    car.position.set(cx, over * hs, -0.2); car.rotation.z = 0.05 * Math.sin(t * 40) * over;
    camKeys(cam, KEYS, t);
  }
  const anchors = { kid: () => kid.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)) };
  return { scene, cam, update, samples: t => (t > Y.car[0] ? 16 : 8), bloom: () => 0.12, anchors };
}

// ============ 場面2: 工事現場（1単位 = 1m） ============
const Hm = n => mm(n) / 1000;
function buildSite(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  scene.fog = new THREE.Fog(0x9fd4ff, 300, 2000);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 5000);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [40, 90, 60], range: 140, env: 0.3, size: 4096 });
  const dirt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b08a5e'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(70,45,20,${r() * 0.25})`; g.fillRect(r() * w, r() * h, 4, 4); } }, [30, 30]);
  const ground = mesh(new THREE.PlaneGeometry(300, 300), M(0xffffff, { map: dirt, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const far = mesh(new THREE.PlaneGeometry(8000, 8000), M(0x86a875, { roughness: 1 }), false); far.rotation.x = -Math.PI / 2; far.position.y = -0.05; scene.add(far);
  // 30階のビル（105m）
  const winT = canvasTex(128, 512, (g, w, h) => { g.fillStyle = '#c9d3df'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d5878'; for (let y = 0; y < 30; y++) for (let x = 0; x < 5; x++) g.fillRect(6 + x * 24, 4 + y * 17, 18, 11); });
  const bld = mesh(new THREE.BoxGeometry(18, 105, 18), M(0xffffff, { map: winT, roughness: 0.6 })); bld.position.set(-26, 52.5, -14); scene.add(bld);
  // 低い建物
  const r = rng(4), lowT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 18); });
  const pal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2];
  for (let i = 0; i < 70; i++) { const a = r() * TAU, d = 45 + r() * 160, h = 6 + r() * 22, w = 10 + r() * 12; const b = mesh(new THREE.BoxGeometry(w, h, w), M(pal[i % 5], { map: lowT, roughness: 0.8 })); b.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d - 30); scene.add(b); }
  // 囲い
  for (let i = -1; i <= 1; i += 2) { const fc = mesh(new THREE.BoxGeometry(60, 2.2, 0.2), M(0xf2f2f2)); fc.position.set(0, 1.1, i * 22 - 8); scene.add(fc); }

  const paper = makePaper(); scene.add(paper.g);
  const kid = makeFigure({ shirt: 0xff8a1f, standing: true }); addHair(kid); kid.g.scale.setScalar(0.4); kid.g.position.set(-0.85, 0, 0.35); kid.g.rotation.y = 0.35; scene.add(kid.g);
  const dozer = makeDozer(); scene.add(dozer);
  const crane = makeCrane(128, 62, 22); crane.g.position.set(-52, 0, -8); scene.add(crane.g);
  const trolley = mesh(new THREE.BoxGeometry(3, 1.2, 2.4), M(0x2a2d33)); scene.add(trolley);
  const cable = mesh(new THREE.CylinderGeometry(0.25, 0.25, 1, 6), M(0x222222)); scene.add(cable);
  const hook = mesh(new THREE.TorusGeometry(1.4, 0.45, 8, 16, Math.PI * 1.4), M(0xe5484d)); scene.add(hook);
  const e = V3(), look = V3(), dir = V3(0.22, 0.24, 1).normalize();
  function update(t) {
    const st = foldState(t), nS = nSmooth(t), hh = Hm(nS);
    const Dc = Math.max(6.8, 2.6 * hh), s = Math.max(1, Dc * 0.03 / 0.52), w = 0.52 * s, d = 0.36 * s;
    if (st.k) paper.foldX(w, Hm(st.k - 1), d, w, st.p); else paper.rest(w, Hm(st.n), d);
    paper.endW(e);
    // ブルドーザー：めくれる側を押す（14〜19回）
    let dx = 1.5 * w + 2.15 + 1.2;
    if (st.k >= 14 && st.k <= 19) dx = 1.5 * w + 2.15 + 1.2 * (1 - sstep(0, 0.6, st.p)) + 1.2 * sstep(0.7, 1, st.p);
    if (t > F[19] + 0.1) dx = 1.5 * w + 2.15 + 1.2 + 30 * sstep(F[19], F[19] + 1, t);
    dozer.position.set(dx, 0, -1.6); dozer.rotation.z = 0;
    // 子ども：見上げる
    kid.head.rotation.x = -0.25 - 0.6 * sstep(F[13], F[14] + 0.3, t);
    kid.eyes.forEach(x => x.scale.setScalar(1 + 0.5 * sstep(F[14] - 0.2, F[14], t)));
    kid.mouth.scale.set(1.2, 0.5 + 1.3 * sstep(F[14] - 0.2, F[14], t), 0.4);
    kid.armR.rotation.set(0, 0, 0.3); kid.armL.rotation.set(0, 0, -0.3);
    // クレーン：20回目でめくれる側の先をつかむ
    const jy = crane.y, fold20 = st.k === 20;
    const hk = fold20 ? e.clone() : V3(30, lerp(110, 60, sstep(F[19], F[20] - D[20], t)), 0);
    if (t > F[20]) hk.set(lerp(0, 30, sstep(F[20], F[20] + 0.6, t)), lerp(2 * Hm(19) + 6, jy - 25, sstep(F[20], F[20] + 0.6, t)), 0);
    trolley.position.set(hk.x, jy - 1, 0); hook.position.copy(hk).add(V3(0, 0.5, 0));
    const cl = jy - 1 - hk.y; cable.position.set(hk.x, hk.y + cl / 2, 0); cable.scale.set(1, Math.max(0.01, cl), 1);
    // カメラ
    look.set(Math.max(0.45, 0.28 * hh), Math.max(1.1, 0.5 * hh), 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
    cam.near = Dc * 0.01; cam.updateProjectionMatrix();
  }
  const anchors = { kid: () => kid.head.getWorldPosition(V3()).add(V3(0, 0.4, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.12, anchors };
}

// ============ 場面3: 空（1単位 = 1m） ============
function buildSky(stage) {
  const scene = new THREE.Scene(); const skyC = new THREE.Color(0x8fc8f5); scene.background = skyC.clone();
  scene.fog = new THREE.Fog(0x8fc8f5, 1000, 8000);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 400000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556644, 0.8)); const sun = new THREE.DirectionalLight(0xfff2dd, 1.6); sun.position.set(0.5, 1, 0.7); scene.add(sun);
  const townT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#7f9b70'; g.fillRect(0, 0, w, h); const r = rng(6); for (let i = 0; i < 60; i++) { g.fillStyle = r() < 0.5 ? '#b8b4ac' : '#9aa0a8'; g.fillRect(r() * w, r() * h, 10 + r() * 30, 10 + r() * 30); } g.fillStyle = '#5f6670'; g.fillRect(0, 120, w, 6); g.fillRect(120, 0, 6, h); }, [300, 300]);
  const ground = mesh(new THREE.PlaneGeometry(600000, 600000), M(0xffffff, { map: townT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 雲（高さ約2km）
  const NCL = 160, cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), M(0xffffff, { roughness: 1 }), NCL), cr = rng(14), Dm = new THREE.Object3D();
  for (let i = 0; i < NCL; i++) { const a = cr() * TAU, dd = 900 + cr() ** 0.6 * 26000; Dm.position.set(Math.cos(a) * dd, 1800 + cr() * 600, Math.sin(a) * dd - 4000); const s = 300 + cr() * 700; Dm.scale.set(s * 1.8, s * 0.5, s); Dm.updateMatrix(); cloud.setMatrixAt(i, Dm.matrix); }
  scene.add(cloud);
  const paper = makePaper({ lit: true }); scene.add(paper.g);
  const helis = Array.from({ length: 5 }, () => { const h = makeHeli(); scene.add(h.g); return h; });
  const rope = mesh(new THREE.CylinderGeometry(1, 1, 1, 6), M(0x222222)); scene.add(rope);
  const plane = makePlane(); scene.add(plane);
  const e = V3(), look = V3(), dir = V3(0.22, 0.2, 1).normalize(), tan = V3(), pv = V3();
  function update(t) {
    const st = foldState(t), nS = nSmooth(t), hh = Hm(nS);
    const Dc = 2.6 * hh, w = Dc * 0.03, d = w * 0.7;
    // 折っていない間は、次に折る形（p=0）でヘリが待つ
    const k = st.k || Math.min(27, st.n + 1), p = st.k ? st.p : 0;
    if (st.k) paper.foldX(w, Hm(k - 1), d, w, p); else paper.rest(w, Hm(st.n), d);
    if (st.k) paper.endW(e); else { e.set(w / 2 + w * 0.85, 0, 0); if (st.n >= 27) e.set(w * 0.35, Hm(27), 0); }
    // ヘリの列は塔の右上で引っぱり、綱を紙の先へ張る
    const hs = Dc * 0.0055, gap = Dc * 0.08;
    helis.forEach((h, i) => {
      h.g.position.set(0.5 * hh + i * gap * 0.5, 0.78 * hh + i * gap * 0.25 + 0.01 * Dc * Math.sin(t * 3 + i), (i % 2 ? 1 : -1) * gap * 0.2);
      h.g.scale.setScalar(hs); h.g.rotation.set(0, Math.PI, -0.25); h.rotor.rotation.y = t * 60 + i;
    });
    pv.copy(helis[0].g.position).add(V3(0, -hs * 2.5, 0));
    const L = pv.distanceTo(e); rope.position.lerpVectors(e, pv, 0.5); rope.scale.set(hs * 0.5, L, hs * 0.5);
    rope.quaternion.setFromUnitVectors(V3(0, 1, 0), tan.subVectors(pv, e).normalize());
    // 飛行機（高さ10km）
    const pk = clamp((t - 12.4) / 2.15);
    plane.position.set(lerp(16000, 1500, pk), 10000, 1500); plane.scale.setScalar(Math.max(1800, Dc * 0.07)); plane.rotation.set(0, Math.PI, 0);
    // カメラ
    look.set(0.42 * hh, 0.55 * hh, 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
    cam.near = Dc * 0.005; cam.far = Dc * 60; cam.updateProjectionMatrix();
    scene.fog.near = Dc * 2; scene.fog.far = Dc * 14;
    const hi = sstep(800, 14000, hh); scene.background.copy(skyC).lerp(new THREE.Color(0x3f7fd0), hi); scene.fog.color.copy(scene.background);
  }
  return { scene, cam, update, samples: () => 4, bloom: () => 0.12 };
}

// ============ 場面4: 宇宙（地球の半径 = 10） ============
const Vk = km => 60 * Math.sqrt(km / 384400);
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.01, 6000);
  const sunDir = V3(1, 0.5, 0.7).normalize();
  scene.add(makeStars(2600, 4, 3000));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35)); const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); earth.g.rotation.set(1.15, 0.6, 0.3); scene.add(earth.g);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 48, 24), new THREE.MeshStandardMaterial({ map: moonTex(), roughness: 1 })); moon.position.set(0, 74, 0); scene.add(moon);
  const col = makeStack({ lit: false }); scene.add(col);
  const rocket = makeRocket(); scene.add(rocket);
  const look = V3(), dir = V3(1, 0.05, 0.75).normalize();
  function update(t) {
    earth.u.ct.value = t * 0.02;
    const V = Vk(mm(nSmooth(t)) / 1e6), Dc = Math.max(2.4, 1.9 * V + 1.2), w = Math.max(0.03, Dc * 0.02);
    earth.atmo.visible = Dc > 8;
    col.setSize(w, V + 0.05, w); col.position.set(0, 9.97, 0);
    // ロケット：横から来て先をつかむ
    const L = Dc * 0.2, tip = V3(0, 10 + V, 0), come = sstep(CUT.space, CUT.space + 0.3, t);
    rocket.position.copy(tip).add(V3(L * 3 * (1 - come), -L * 2 * (1 - come), 0)); rocket.scale.setScalar(L);
    rocket.rotation.set(0, 0, -0.6 * (1 - come) + 0.05 * Math.sin(t * 30));
    rocket.flame.scale.set(1, 1 + 0.3 * Math.sin(t * 70), 1);
    look.set(0, 10 + 0.62 * V, 0);
    cam.position.copy(look).addScaledVector(dir, Dc); cam.lookAt(look);
    cam.near = Dc * 0.005; cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.3 };
}

// ============ 場面5: 月の地面 ============
function buildMoon(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 3000);
  scene.add(makeStars(2000, 6, 1500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.3)); const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(6, 5, 4); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 0.5, far: 60 }); sun.shadow.mapSize.set(2048, 2048); scene.add(sun);
  const gT = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#a9a9a9'; g.fillRect(0, 0, w, h); const r = rng(21); for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, s = 3 + r() ** 3 * 60; g.fillStyle = `rgba(80,80,85,${0.2 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(220,220,220,.45)'; g.lineWidth = 2; g.stroke(); } }, [6, 6]);
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0xffffff, { map: gT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const cr = rng(5);
  for (let i = 0; i < 14; i++) { const c = mesh(new THREE.TorusGeometry(0.8 + cr() * 2.5, 0.18 + cr() * 0.2, 8, 32), M(0xb5b5b5, { roughness: 1 })); c.rotation.x = -Math.PI / 2; c.scale.z = 0.5; c.position.set((cr() - 0.5) * 30, 0, -cr() * 30 + 4); scene.add(c); }
  const earth = makeEarth(V3(1, 0.5, 0.7).normalize()); const EP = V3(-13, 32, -80); earth.g.position.copy(EP); scene.add(earth.g);
  const axis = EP.clone().normalize();
  const col = makeStack(); scene.add(col);
  const NDU = 26, dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), M(0xc9c9c9, { roughness: 1 }), NDU), dr = rng(31), Dm = new THREE.Object3D();
  const dd = Array.from({ length: NDU }, () => [dr() * TAU, 1.5 + dr() * 2.5, 0.6 + dr() * 1.4, 0.15 + dr() * 0.25]); scene.add(dust);
  function update(t) {
    earth.u.ct.value = t * 0.02;
    // 先が降りてきて、地面にこつんと当たる
    const a = F[42] - D[42], u = clamp((t - a) / D[42]);
    let s = t < a ? 60 : 60 * (1 - u) ** 2;
    if (t > F[42]) { const tau = t - F[42]; s = 0.35 * Math.abs(Math.sin(tau * 9)) * Math.exp(-tau * 7); }
    const len = 200;
    col.setSize(1.5, len, 1.1); col.position.copy(axis).multiplyScalar(s); col.quaternion.setFromUnitVectors(V3(0, 1, 0), axis);
    const tau = t - F[42];
    dd.forEach(([ang, v, up, sz], i) => {
      if (tau < 0) { Dm.position.set(0, -5, 0); Dm.scale.setScalar(0); }
      else { const k = 1 - Math.exp(-tau * 3); Dm.position.set(Math.cos(ang) * (0.8 + v * k), up * k * (1 - 0.5 * k) + 0.1, Math.sin(ang) * (0.8 + v * k)); Dm.scale.setScalar(sz * (1 - sstep(0.3, 1.4, tau))); }
      Dm.updateMatrix(); dust.setMatrixAt(i, Dm.matrix);
    });
    dust.instanceMatrix.needsUpdate = true;
    const push = sstep(CUT.moon, TL.CUT.cls, t);
    cam.position.set(2.6 - 0.3 * push, 1.3, 8.2 - 0.5 * push); cam.lookAt(-1.0, 4.0, -4);
  }
  return { scene, cam, update, samples: t => (t < F[42] + 0.6 ? 8 : 2), bloom: () => 0.2 };
}

// ============ 場面6: 教室（1単位 = 0.4m） ============
const PITCH = 0.293, FACE = V3(0, 2.6, 0.9);
function buildClass(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fc8f5);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 2000);
  lights(scene, stage, { amb: 0.7, sun: 1.3, pos: [4, 12, 10], range: 12, env: 0.4 });
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ad7f4b' : '#c4955f'; g.fillRect(0, i * 64, w, 62); } }, [6, 6]);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0xf1ece0, { roughness: 0.95 });
  // 奥の壁（窓の穴あき）：窓は x -1.9〜1.9、y 2.4〜6.0
  for (const [w, h, x, y] of [[8, 9, -5.9, 4.5], [8, 9, 5.9, 4.5], [3.8, 2.4, 0, 1.2], [3.8, 3.0, 0, 7.5]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.3), wallM); b.position.set(x, y, -4); scene.add(b); }
  const frM = M(0xdfe3e8, { metalness: 0.4, roughness: 0.4 });
  for (const [w, h, x, y] of [[4, 0.15, 0, 6.0], [4, 0.15, 0, 2.4], [0.15, 3.7, -1.95, 4.2], [0.15, 3.7, 1.95, 4.2]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.4), frM); b.position.set(x, y, -4); scene.add(b); }
  const board = mesh(new THREE.BoxGeometry(5.2, 2.8, 0.12), M(0x2f5a3c, { roughness: 0.9 })); board.position.set(-5.2, 4.1, -3.8); scene.add(board);
  const bframe = mesh(new THREE.BoxGeometry(5.5, 3.1, 0.08), M(0x8a5a2b)); bframe.position.set(-5.2, 4.1, -3.86); scene.add(bframe);
  // 外の空
  const skyT = canvasTex(1024, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fa8f0'); gr.addColorStop(1, '#cfe9ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(r() * w, h * (0.4 + r() * 0.5), 40 + r() * 80, 14 + r() * 20, 0, 0, TAU); g.fill(); } });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), new THREE.MeshBasicMaterial({ map: skyT, fog: false })); sky.position.set(0, 60, -200); scene.add(sky);
  // 教卓
  const deskM = M(0x9c6a3c, { roughness: 0.6 });
  const top = mesh(new THREE.BoxGeometry(3.6, 0.15, 2.0), deskM); top.position.set(0, 2.0, 0.1); scene.add(top);
  const front = mesh(new THREE.BoxGeometry(3.6, 1.95, 0.12), deskM); front.position.set(0, 0.98, 1.05); scene.add(front);
  // 月まで届く紙の束（窓から外へ）
  const beam = new THREE.Group(); beam.position.copy(FACE); beam.rotation.x = PITCH; scene.add(beam);
  const sideT = canvasTex(512, 64, (g, w, h) => { g.fillStyle = '#fbfbf7'; g.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { g.fillStyle = i % 2 ? '#c9c9c2' : '#b5b5ad'; g.fillRect(i * 16, 0, 2, h); } }, [400, 1]);
  const sideM = M(0xffffff, { map: sideT, roughness: 0.85 }), pageM = M(0xfdfdfa, { roughness: 0.85 });
  const LEN = 900, bg = new THREE.BoxGeometry(1.3, 0.9, LEN); bg.translate(0, 0, -LEN / 2);
  // 側面の線は「ページの重なり」に見えるよう、uv を長さ方向へ
  const bm = mesh(bg, [sideM, sideM, sideM, sideM, pageM, pageM]); beam.add(bm);
  // 先生の書き込み（1行ずつ左から現れる）
  const LINES = ['よくできました。', 'ただし、', 'ひらいて出すこと'];
  const lines = LINES.map((s, i) => {
    const tex = canvasTex(1024, 200, (g, w, h) => { g.fillStyle = '#e0201c'; g.font = 'bold 118px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.fillText(s, 20, h / 2 + 4); });
    const geo = new THREE.PlaneGeometry(1.2, 0.234); geo.translate(0.6, 0, 0);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.position.set(-0.6, 0.27 - i * 0.27, 0.004); beam.add(m);
    return { m, tex, len: s.length };
  });
  const total = lines.reduce((a, l) => a + l.len, 0);
  // 人
  const teacher = makeFigure({ shirt: 0x6a5acd, standing: true }); addHair(teacher, 0x6b6b6b); teacher.g.scale.setScalar(1.3); teacher.g.position.set(1.95, 0, 1.75); teacher.g.rotation.y = -2.2; scene.add(teacher.g);
  const pen = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 10), M(0xe0201c)); pen.position.set(0, -1.05, 0.05); teacher.armR.add(pen);
  const kid = makeFigure({ shirt: 0xff8a1f, standing: true }); addHair(kid); kid.g.position.set(-2.1, 0, 1.4); scene.add(kid.g);
  const penW = V3();
  const KEYS = [[CUT.cls, [-0.3, 5.0, 13.6], [0, 3.6, -1]], [CUT.close, [-0.3, 4.9, 12.6], [0, 3.6, -1]]];
  const nrm = V3(0, -Math.sin(PITCH), Math.cos(PITCH)), closeP = FACE.clone().addScaledVector(nrm, 4.5);
  function update(t) {
    // 書く：文字数に合わせて時間を配る
    const k = clamp((t - C.write[0]) / (C.write[1] - C.write[0])) * total;
    let acc = 0, cur = null;
    lines.forEach((l, i) => {
      const r = clamp((k - acc) / l.len); acc += l.len;
      l.m.scale.x = Math.max(r, 1e-4); l.tex.repeat.x = Math.max(r, 1e-4); l.tex.offset.x = 0;
      if (r > 0 && r < 1) cur = [i, r];
    });
    beam.updateMatrixWorld(true);
    const writing = t >= C.write[0] - 0.3 && t < C.write[1] + 0.2;
    if (writing) {
      const [i, r] = cur || (t < C.write[0] ? [0, 0] : [2, 1]);
      penW.set(-0.6 + 1.2 * r * (LINES[i].length / 8) + 0.05 * Math.sin(t * 50), 0.27 - i * 0.27 - 0.05, 0.25); beam.localToWorld(penW);
      aim(teacher, teacher.armR, penW);
    } else { teacher.armR.quaternion.identity(); teacher.armR.rotation.set(-0.3, 0, 0.1); }
    teacher.head.rotation.x = 0.25;
    // 子ども：最後に見上げる
    const lk = sstep(CUT.look, CUT.look + 0.5, t);
    kid.g.rotation.y = lerp(0.5, 0.35, lk); kid.head.rotation.x = lerp(0.1, -0.75, lk);
    kid.eyes.forEach(e => e.scale.setScalar(1 + 0.3 * lk));
    if (t < CUT.close) camKeys(cam, KEYS, t);
    else if (t < CUT.look) { cam.fov = 30; cam.position.copy(closeP); cam.lookAt(FACE); }
    else { cam.fov = 50; const z = sstep(CUT.look, TL.DUR, t); cam.position.set(-4.6 + 0.2 * z, 1.3, 8.8 - 0.35 * z); cam.lookAt(-1.0, 4.0, -2.5); }
    if (t < CUT.close) cam.fov = 50;
    cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t >= CUT.close && t < CUT.look ? 1 : 6), bloom: () => 0.1 };
}

const HEADER = '紙を42回折ると月に届くので折ってみた';
const STAMPS = TL.STAMPS.map(([n, text, dur]) => [F[n], text, dur]);

export default function ({ ui }) {
  const stage = createStage();
  const yard = buildYard(stage), site = buildSite(stage), sky = buildSky(stage), space = buildSpace(stage), moon = buildMoon(stage), cls = buildClass(stage);
  const pick = t => (t < CUT.site ? yard : t < CUT.sky ? site : t < CUT.space ? sky : t < CUT.moon ? space : t < CUT.cls ? moon : cls);

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, '紙を42回折ると<br><b>月に届く</b>ので<br>折ってみた', { to: 1.5 });
    ui.header(t, HEADER, { from: 1.3 });
    if (t >= 1.5) {
      const n = foldsAt(t), [v, u] = thick(n);
      ui.counter(t, { pill: n + '回', label: '厚さ', num: v, unit: u, color: n >= 30 ? '#fff' : n >= 7 ? '#ff5a3c' : '#ffe033', popAt: n ? F[n] : 1.5 });
    }
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[Y.call[0], Y.call[1], 'お父さーん！']], sc.anchors?.kid?.(), sc.cam, 0);
    ui.flash(t, CUT.site); ui.flash(t, CUT.sky); ui.flash(t, CUT.space); ui.flash(t, CUT.moon, { pre: 0.08, post: 0.3 });
    ui.fade(t, CUT.cls, 0.3); ui.fade(t, CUT.close, 0.12); ui.fade(t, CUT.look, 0.12);
    ui.fade(t, TL.DUR, 0.25);
  }
  return { frame };
}
