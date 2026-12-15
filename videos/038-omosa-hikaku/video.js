// 038 重さくらべ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '重さくらべ', duration: TL.DUR, fps: TL.FPS };
const { FPS, ITEM_T, BOX, SUCK, SHAKE, NEXT } = TL;

const RATIO = 1.6, GAP = 0.08;      // 物は前の物の 1.6倍。間は 0.08×今の物の大きさ
const FILL = 0.62, MAX_HPX = 700;   // 今の物は画面幅の 62%（ただし高さ 700px まで）
const CENTER_PX = 880, SHIFT = 0.05; // 物の中心を画面の高さ 880px、横は中央より 5% 右に
const LABEL_TOP = 1330;             // 名前と重さを出す位置（画面の下 1/3）
const VFOV = 30, TANH = Math.tan(VFOV / 2 * Math.PI / 180) * (W / H);
const BOX_K = 4.5;                  // 箱は太陽の 4.5倍
const BOX_FILL = 0.68;

// 名前と重さ（数字は brief のまま）
const ITEMS = [
  ['米粒', '0.02g'], ['1円玉', '1g'], ['スマホ', '200g'], ['猫', '4kg'], ['人', '60kg'], ['軽自動車', '900kg'],
  ['シロナガスクジラ', '150t'], ['東京スカイツリー', '3万6000t'], ['ピラミッド', '600万t'],
  ['富士山', '約1兆t<span style="font-size:40px">（推定）</span>'], ['月', '7300京t'], ['地球', '60垓t'], ['太陽', '地球の33万倍'],
  ['node_modules', '測定不能'],
];

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

// ---------- 物（どれも作ったあと norm() で「長い辺 1、底の中心が原点」にそろえる） ----------
function makeRice() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(1, 40, 24), M(0xd9d3c4, { roughness: 0.7 })); b.scale.set(0.5, 0.27, 0.25); b.position.y = 0.27; g.add(b);
  const germ = mesh(new THREE.SphereGeometry(1, 16, 12), M(0xe2d3a8, { roughness: 0.5 })); germ.scale.set(0.06, 0.08, 0.07); germ.position.set(0.45, 0.25, 0.08); g.add(germ);
  g.rotation.z = 0.06; return g;
}
const coinTex = () => canvasTex(512, 512, (c, w) => {
  const gr = c.createRadialGradient(w * 0.4, w * 0.35, 10, w / 2, w / 2, w / 2); gr.addColorStop(0, '#f4f6f9'); gr.addColorStop(1, '#a9afb8');
  c.fillStyle = gr; c.fillRect(0, 0, w, w);
  c.strokeStyle = '#8d939c'; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 22, 0, TAU); c.stroke();
  // 若木
  c.strokeStyle = '#8d939c'; c.lineWidth = 12; c.beginPath(); c.moveTo(w / 2, 380); c.lineTo(w / 2, 200); c.stroke();
  c.fillStyle = '#8d939c';
  for (const [x, y, r] of [[-1, 250, 0.6], [1, 230, -0.6], [-1, 300, 0.5], [1, 320, -0.5]]) { c.save(); c.translate(w / 2 + x * 45, y); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 50, 22, 0, 0, TAU); c.fill(); c.restore(); }
  c.font = 'bold 120px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#7d838c';
  c.fillText('1', w / 2, 140);
});
function makeCoin(texs) {
  const g = new THREE.Group(), t = coinTex(); t.center.set(0.5, 0.5); t.rotation = -Math.PI / 2; texs.push(t);
  const face = M(0xffffff, { map: t, metalness: 0.7, roughness: 0.35 }), side = M(0xc9ced6, { metalness: 0.8, roughness: 0.3 });
  const m = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 64), [side, face, face]); m.rotation.x = Math.PI / 2; m.rotation.y = Math.PI; m.position.y = 0.5; g.add(m);
  return g;
}
const phoneTex = () => canvasTex(440, 900, (c, w, h) => {
  const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#3b5bdb'); gr.addColorStop(1, '#b23ad6'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff'; c.font = 'bold 64px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.fillText('12:00', w / 2, 150);
  const cols = ['#ff5a5f', '#ffb400', '#34c759', '#0a84ff', '#ff9f0a', '#5e5ce6', '#30d158', '#ff375f', '#64d2ff', '#ffd60a', '#bf5af2', '#ff453a', '#32ade6', '#ffcc00', '#66d4cf', '#ac8e68', '#8e8e93', '#ff2d55', '#34c759', '#007aff'];
  for (let i = 0; i < 20; i++) { const x = 40 + (i % 4) * 95, y = 240 + Math.floor(i / 4) * 115; c.fillStyle = cols[i]; c.beginPath(); c.roundRect(x, y, 75, 75, 18); c.fill(); }
});
function makePhone(texs) {
  const g = new THREE.Group(), t = phoneTex(); texs.push(t);
  const b = mesh(new RoundedBoxGeometry(0.5, 1, 0.06, 4, 0.03), M(0x15171c, { roughness: 0.3, metalness: 0.4 })); b.position.y = 0.5; g.add(b);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.9), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, 0.5, 0.031); g.add(s);
  return g;
}
function makeCat() {
  const g = new THREE.Group(), fur = M(0xe39a4b, { roughness: 0.8 }), white = M(0xfff4e6, { roughness: 0.8 }), dark = new THREE.MeshBasicMaterial({ color: 0x1a1a1a });
  const body = mesh(new THREE.SphereGeometry(1, 32, 24), fur); body.scale.set(0.3, 0.36, 0.28); body.position.y = 0.34; g.add(body);
  const chest = mesh(new THREE.SphereGeometry(1, 24, 16), white); chest.scale.set(0.17, 0.22, 0.1); chest.position.set(0, 0.38, 0.2); g.add(chest);
  const head = new THREE.Group(); head.position.y = 0.76; g.add(head);
  const hd = mesh(new THREE.SphereGeometry(0.22, 32, 24), fur); hd.scale.set(1.1, 0.95, 1); head.add(hd);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.085, 0.17, 4), fur); ear.position.set(s * 0.13, 0.2, 0); ear.rotation.z = -s * 0.3; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3a8a3a })); eye.position.set(s * 0.085, 0.03, 0.19); head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 8), dark); pupil.scale.set(0.5, 1.2, 1); pupil.position.set(s * 0.085, 0.03, 0.222); head.add(pupil);
    const paw = mesh(new THREE.SphereGeometry(0.075, 16, 12), white); paw.scale.set(1, 0.7, 1.3); paw.position.set(s * 0.1, 0.05, 0.24); g.add(paw);
    for (const k of [0, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.006, 0.006), dark); w.position.set(s * 0.15, -0.05 - k * 0.025, 0.17); w.rotation.z = s * (k ? -0.15 : 0.1); head.add(w); }
  }
  const muzzle = mesh(new THREE.SphereGeometry(0.08, 16, 12), white); muzzle.scale.set(1.2, 0.8, 0.8); muzzle.position.set(0, -0.06, 0.17); head.add(muzzle);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff7d93 })); nose.position.set(0, -0.025, 0.225); head.add(nose);
  // 縞
  for (const y of [0.18, 0.32, 0.46]) { const st = mesh(new THREE.TorusGeometry(1, 0.03, 6, 24, Math.PI * 0.7), M(0xb8692a, { roughness: 0.8 })); st.scale.set(0.302, 0.3, 0.282); st.rotation.set(Math.PI / 2, 0, Math.PI * 0.15 + Math.PI); st.position.y = y; st.rotation.x = Math.PI / 2; g.add(st); }
  const tail = mesh(new THREE.TorusGeometry(0.26, 0.05, 10, 32, Math.PI * 1.1), fur); tail.rotation.x = Math.PI / 2; tail.rotation.z = -0.2; tail.position.set(0.05, 0.05, 0.02); g.add(tail);
  return g;
}
function makePerson() { const f = makeFigure({ shirt: 0x2f7df6, standing: true }); return f.g; }
function makeCar() {
  const g = new THREE.Group(), paint = M(0xf2c230, { roughness: 0.35, metalness: 0.2 }), glass = M(0x1d2a38, { roughness: 0.1, metalness: 0.5 });
  const body = mesh(new RoundedBoxGeometry(1, 0.3, 0.44, 4, 0.06), paint); body.position.y = 0.24; g.add(body);
  const cab = mesh(new RoundedBoxGeometry(0.74, 0.3, 0.42, 4, 0.06), paint); cab.position.set(-0.08, 0.5, 0); g.add(cab);
  const win = mesh(new RoundedBoxGeometry(0.66, 0.2, 0.43, 3, 0.03), glass); win.position.set(-0.08, 0.52, 0); g.add(win);
  const ws = mesh(new THREE.BoxGeometry(0.02, 0.2, 0.36), glass); ws.position.set(0.29, 0.52, 0); g.add(ws);
  const pillar = mesh(new THREE.BoxGeometry(0.04, 0.22, 0.435), paint); pillar.position.set(-0.08, 0.52, 0); g.add(pillar);
  for (const x of [-0.32, 0.32]) for (const z of [-0.2, 0.2]) {
    const wh = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 24), M(0x1b1b1b, { roughness: 0.9 })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.12, z); g.add(wh);
    const hub = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.085, 16), M(0xcfd3da, { metalness: 0.8, roughness: 0.3 })); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.12, z); g.add(hub);
  }
  for (const z of [-0.14, 0.14]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glowM(0xfff6d0, 1.5)); l.position.set(0.49, 0.3, z); g.add(l); const r = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.06), glowM(0xff3030, 1.2)); r.position.set(-0.5, 0.3, z); g.add(r); }
  return g;
}
function makeWhale() {
  const g = new THREE.Group(), skin = M(0x4f6f8f, { roughness: 0.5 }), belly = M(0xa9bccb, { roughness: 0.6 });
  const body = mesh(new THREE.SphereGeometry(1, 48, 24), skin); body.scale.set(0.4, 0.1, 0.11); body.position.set(0.08, 0.13, 0); g.add(body);
  const bel = mesh(new THREE.SphereGeometry(1, 48, 24), belly); bel.scale.set(0.34, 0.07, 0.1); bel.position.set(0.12, 0.095, 0); g.add(bel);
  const stock = mesh(new THREE.ConeGeometry(0.075, 0.3, 24), skin); stock.rotation.z = Math.PI / 2; stock.position.set(-0.4, 0.15, 0); stock.scale.z = 0.8; g.add(stock);
  // 尾びれ（上へ反らせる）
  const fluke = new THREE.Shape(); fluke.moveTo(0, 0); fluke.quadraticCurveTo(-0.06, 0.1, -0.02, 0.2); fluke.quadraticCurveTo(-0.08, 0.12, -0.14, 0.13); fluke.quadraticCurveTo(-0.07, 0.07, 0, 0);
  for (const s of [-1, 1]) {
    const f = mesh(new THREE.ExtrudeGeometry(fluke, { depth: 0.012, bevelEnabled: false }), skin); f.position.set(-0.53, 0.15, s * 0.006); f.rotation.x = s * 0.6; f.rotation.z = 0.25; g.add(f);
  }
  const fin = mesh(new THREE.SphereGeometry(1, 16, 12), skin); fin.scale.set(0.1, 0.02, 0.035); fin.position.set(0.16, 0.06, 0.1); fin.rotation.set(0.3, 0.4, -0.5); g.add(fin);
  const dfin = mesh(new THREE.ConeGeometry(0.02, 0.05, 8), skin); dfin.position.set(-0.22, 0.225, 0); dfin.rotation.z = 0.6; g.add(dfin);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0d0d0d })); eye.position.set(0.35, 0.12, 0.075); g.add(eye);
  for (let i = 0; i < 5; i++) { const gr = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.004, 0.004), new THREE.MeshBasicMaterial({ color: 0x7f93a6 })); gr.position.set(0.25, 0.06 + i * 0.012, 0.085); g.add(gr); }
  return g;
}
const latticeTex = () => canvasTex(128, 128, (c, w) => {
  c.fillStyle = '#eef3f8'; c.fillRect(0, 0, w, w); c.strokeStyle = '#8fa6bf'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.moveTo(0, w / 2); c.lineTo(w, w / 2); c.stroke();
}, [10, 40]);
function makeTower() {
  const g = new THREE.Group(), lat = M(0xffffff, { map: latticeTex(), roughness: 0.5 }), white = M(0xe6ecf2, { roughness: 0.4, metalness: 0.2 });
  const shaft = mesh(new THREE.CylinderGeometry(0.022, 0.07, 0.8, 24), lat); shaft.position.y = 0.4; g.add(shaft);
  for (const [y, r, h] of [[0.55, 0.06, 0.035], [0.71, 0.045, 0.03]]) { const d = mesh(new THREE.CylinderGeometry(r, r, h, 32), white); d.position.y = y; g.add(d); const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.4, 32), glowM(0x9fd2ff, 1.2)); w.position.y = y; g.add(w); }
  const top = mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.12, 16), white); top.position.y = 0.86; g.add(top);
  const ant = mesh(new THREE.CylinderGeometry(0.004, 0.01, 0.08, 8), white); ant.position.y = 0.96; g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), glowM(0xff4040, 2)); tip.position.y = 1.0; g.add(tip);
  return g;
}
function makePyramid() {
  const g = new THREE.Group();
  const p = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 0.64, 4, 1), M(0xd2b071, { roughness: 0.9, flatShading: true })); p.rotation.y = Math.PI / 4; p.position.y = 0.32; g.add(p);
  // 石の段（横線）
  for (let i = 1; i < 12; i++) { const y = 0.64 * i / 12, r = Math.SQRT1_2 * (1 - i / 12) + 0.002; const ring = new THREE.Mesh(new THREE.ConeGeometry(r, 0.004, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0x9c7d45 })); ring.rotation.y = Math.PI / 4; ring.position.y = y; g.add(ring); }
  return g;
}
function makeFuji() {
  const H0 = 0.36, pts = [];
  for (let i = 0; i <= 24; i++) { const y = H0 * i / 24; pts.push(new THREE.Vector2(0.035 + 0.465 * Math.max(0, 1 - i / 24) ** 1.7, y)); }
  pts.push(new THREE.Vector2(0.001, H0 * 0.97));
  const geo = new THREE.LatheGeometry(pts, 96), pos = geo.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const line = 0.22 + 0.025 * Math.sin(a * 9) + 0.012 * Math.sin(a * 23);
    const c = y > line ? [0.62, 0.64, 0.72] : y > line - 0.02 ? [0.25, 0.28, 0.4] : [0.05, 0.08, 0.19];
    col.push(...c);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const g = new THREE.Group(); g.add(mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })));
  return g;
}
const moonTex = () => canvasTex(1024, 512, (c, w, h) => {
  c.fillStyle = '#b8b8b8'; c.fillRect(0, 0, w, h); const r = rng(38);
  for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(90,90,96,${0.35 + 0.3 * r()})`; c.beginPath(); c.ellipse(r() * w, h * (0.25 + 0.5 * r()), 40 + 90 * r(), 30 + 60 * r(), 0, 0, TAU); c.fill(); }
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 3 + 18 * r() ** 2; c.fillStyle = 'rgba(70,70,75,0.55)'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.strokeStyle = 'rgba(235,235,235,0.6)'; c.lineWidth = 2; c.beginPath(); c.arc(x + 1, y + 1, s, 0, TAU); c.stroke(); }
});
function makeMoon() { const g = new THREE.Group(); const m = mesh(new THREE.SphereGeometry(0.5, 64, 32), M(0xffffff, { map: moonTex(), roughness: 0.95 })); m.position.y = 0.5; g.add(m); return g; }
function makeEarthItem() { const e = makeEarth(V3(0.5, 0.4, 1).normalize()); e.g.position.y = 10.9; const g = new THREE.Group(); g.add(e.g); return g; }
const sunTex = () => canvasTex(1024, 512, (c, w, h) => {
  c.fillStyle = '#ffb22e'; c.fillRect(0, 0, w, h); const r = rng(12);
  for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? 'rgba(255,240,150,0.5)' : 'rgba(230,110,20,0.45)'; c.beginPath(); c.arc(r() * w, r() * h, 4 + 14 * r(), 0, TAU); c.fill(); }
});
function makeSun() { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 32), new THREE.MeshBasicMaterial({ map: sunTex(), color: new THREE.Color(1.6, 1.35, 1.1) })); m.position.y = 0.5; g.add(m); return g; }
const coronaTex = () => canvasTex(256, 256, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,200,90,1)'); gr.addColorStop(0.45, 'rgba(255,170,60,0.55)'); gr.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
const folderTex = () => canvasTex(1024, 640, (c, w, h) => {
  c.fillStyle = '#464b55'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff'; c.font = 'bold 132px "Noto Sans CJK JP"'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText('node_modules', w / 2, h * 0.55);
});
function makeFolder(texs) {
  const g = new THREE.Group(), back = M(0x3a3e46, { roughness: 0.6 }), t = folderTex(); texs.push(t);
  const b = mesh(new RoundedBoxGeometry(1, 0.74, 0.06, 4, 0.02), back); b.position.set(0, 0.37, -0.05); g.add(b);
  const tab = mesh(new RoundedBoxGeometry(0.38, 0.12, 0.06, 4, 0.02), back); tab.position.set(-0.29, 0.76, -0.05); g.add(tab);
  const front = mesh(new RoundedBoxGeometry(1, 0.64, 0.06, 4, 0.02), M(0x464b55, { roughness: 0.55 })); front.position.set(0, 0.32, 0.03); g.add(front);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.6), new THREE.MeshBasicMaterial({ map: t, color: 0xc8c8c8 })); face.position.set(0, 0.32, 0.061); g.add(face);
  return g;
}

// 見た目の面積をそろえる（幅×高さの平方根を 0.7。ただし幅 1.3・高さ 1.5 まで）。底の中心を原点にする。
// 箱（fit=false）は長い辺を 1 にする。{ g（外側。位置と拡大率を動かす）, inner（揺らす）, w, h }
function norm(obj, i) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(V3()), c = box.getCenter(V3());
  const s = i === 13 ? 1 / Math.max(size.x, size.y) : Math.min(0.7 / Math.sqrt(size.x * size.y), 1.3 / size.x, 1.5 / size.y);
  const inner = new THREE.Group(); obj.position.sub(V3(c.x, box.min.y, c.z)); inner.add(obj); inner.scale.setScalar(s);
  const g = new THREE.Group(); g.add(inner);
  return { g, inner, w: size.x * s, h: size.y * s };
}

const backOut = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);

function buildMain(stage, texs) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090f);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 0.01, 1000);
  const sunL = lights(scene, stage, { amb: 0.55, sun: 1.7, pos: [5, 7, 10] }); sunL.castShadow = false;
  const stars = makeStars(1400, 7, 1); stars.material.color.setScalar(0.45); scene.add(stars);

  const objs = [makeRice(), makeCoin(texs), makePhone(texs), makeCat(), makePerson(), makeCar(), makeWhale(), makeTower(), makePyramid(), makeFuji(), makeMoon(), makeEarthItem(), makeSun(), makeFolder(texs)].map(norm);
  // 大きさと置き場所
  const S = objs.map((_, k) => RATIO ** k); S[13] = S[12] * BOX_K;
  const X = [0];
  for (let k = 1; k < objs.length; k++) X.push(X[k - 1] + (objs[k - 1].w * S[k - 1] + objs[k].w * S[k]) / 2 + GAP * (k === 13 ? S[12] : S[k]));
  objs.forEach((o, k) => { o.g.position.x = X[k]; o.g.scale.setScalar(0); scene.add(o.g); });
  // 太陽のにじみ
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  corona.position.y = 0.5; corona.scale.setScalar(1.9); objs[12].inner.add(corona);

  // カメラの状態 { cx（画面中央の x）, F（見せる幅）, by（底が来る画面の高さ px） }
  // 今の物が画面幅の FILL を占め、中心が CENTER_PX に来る。止まっている間は F をゆっくり 1.03倍まで広げる
  const fit = (k, fill) => {
    const w = objs[k].w * S[k], h = objs[k].h * S[k], F = Math.max(w / fill, h * W / MAX_HPX);
    return { cx: X[k] - SHIFT * F, F, by: CENTER_PX + h / F * W / 2 };
  };
  const view = (k, t) => {
    const until = k < 12 ? ITEM_T[k + 1] - TL.CAM_PRE : BOX.from;
    const drift = 1 + 0.03 * sstep(ITEM_T[k] + TL.CAM_POST, until, t), v = fit(k, FILL);
    return { cx: v.cx, F: v.F * drift, by: CENTER_PX + (v.by - CENTER_PX) / drift };
  };
  const boxView = { ...fit(13, BOX_FILL), cx: X[13] };
  const mix = (a, b, k) => ({ cx: lerp(a.cx, b.cx, k), F: Math.exp(lerp(Math.log(a.F), Math.log(b.F), k)), by: lerp(a.by, b.by, k) });
  function camAt(t) {
    if (t >= BOX.from) {
      let v = mix(view(12, t), boxView, sstep(BOX.from, BOX.full, t));
      v = { ...v, cx: v.cx + NEXT.pan * v.F * sstep(NEXT.at, NEXT.at + 0.3, t) };
      return v;
    }
    let k = 0; while (k < 12 && t >= ITEM_T[k + 1] - TL.CAM_PRE) k++;
    if (k === 0) return view(0, t);
    return mix(view(k - 1, t), view(k, t), sstep(ITEM_T[k] - TL.CAM_PRE, ITEM_T[k] + TL.CAM_POST, t));
  }

  const sunHome = V3();
  function update(t) {
    objs.forEach((o, k) => {
      if (k === 13) return;
      // 前の物は1つだけ残す（2つ前の物はカメラが次へ移り終えたら消す）
      const gone = k + 2 <= 12 && t >= ITEM_T[k + 2] + TL.CAM_POST;
      o.g.scale.setScalar(gone ? 0 : S[k] * backOut((t - ITEM_T[k]) / TL.POP));
      o.inner.rotation.y = 0.25 * Math.sin(0.7 * t + k * 1.3);
    });
    // 箱：底を軸にゆっくり大きくなる
    const bk = sstep(BOX.from, BOX.full, t);
    objs[13].g.scale.setScalar(S[13] * bk); objs[13].inner.rotation.y = -0.12 * (1 - bk) + 0.04 * Math.sin(0.5 * t);
    // 太陽が箱へ吸い込まれる
    const sun = objs[12], sk = clamp((t - SUCK.from) / (SUCK.to - SUCK.from)) ** 1.6;
    sunHome.set(X[12], 0, 0);
    if (t >= SUCK.from) {
      const target = V3(X[13], 0.32 * S[13] - 0.5 * S[12], 0.2 * S[13]);
      sun.g.position.lerpVectors(sunHome, target, sk);
      const g = S[12] * (1 - sk);
      sun.g.scale.set(g * (1 + 1.2 * Math.sin(Math.PI * Math.min(1, sk * 1.4)) + sk), g * (1 - 0.5 * sk), g * (1 - 0.5 * sk));
      sun.inner.rotation.y = 0;
    } else sun.g.position.copy(sunHome);

    const v = camAt(t);
    const d = v.F / (2 * TANH), Hh = v.F * H / W;
    let sx = 0, sy = 0;
    if (t >= SHAKE.from && t < SHAKE.to) { const a = 0.012 * v.F * (1 - sstep(SHAKE.from, SHAKE.to, t)); sx = a * Math.sin(TAU * 12 * t); sy = a * Math.cos(TAU * 11 * t + 1); }
    const cy = (v.by - H / 2) / H * Hh;
    cam.near = d * 0.02; cam.far = d * 200; cam.updateProjectionMatrix();
    cam.position.set(v.cx + sx, cy + sy, d); cam.lookAt(v.cx + sx, cy + sy, 0);
    stars.position.copy(cam.position); stars.scale.setScalar(d * 50);
  }
  return { scene, cam, update, X, S, objs, samples: () => 8, bloom: t => (t > ITEM_T[12] - 0.4 ? 0.55 : 0.25) };
}

// ---------- 自前の文字（画面の下 1/3 に今の物の名前と重さ、地面の線） ----------
function createLabels() {
  const root = document.getElementById('ui'), bg = document.getElementById('stage2d');
  const line = document.createElement('div');
  line.style.cssText = 'position:absolute;left:0;width:1080px;height:3px;background:linear-gradient(90deg,rgba(120,140,190,0) 0%,rgba(120,140,190,0.55) 30%,rgba(120,140,190,0.55) 70%,rgba(120,140,190,0) 100%)';
  bg.appendChild(line);
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const box = mk(`left:540px;top:${LABEL_TOP}px;transform-origin:50% 30%;line-height:1.12`);
  const q = mk('font-size:110px;-webkit-text-stroke:16px #000;transform-origin:50% 50%');
  const html = k => `<div style="font-size:68px;color:#fff;-webkit-text-stroke:12px #000">${ITEMS[k][0]}</div><div style="font-size:${ITEMS[k][1].length > 7 && k !== 9 ? 96 : 104}px;color:#ffe033;-webkit-text-stroke:18px #000">${ITEMS[k][1].replace('40px', '56px')}</div>`;
  const pop = tau => 1 + 0.45 * Math.exp(-tau * 14);
  return function draw(t, sc) {
    const g = V3(sc.cam.position.x, 0, 0).project(sc.cam); line.style.top = ((1 - g.y) / 2 * H) + 'px';
    let cur = -1; for (let k = 0; k < 13; k++) if (t >= ITEM_T[k]) cur = k;
    let it = null;
    if (t >= SUCK.from) it = [13, SUCK.from];
    else if (t < BOX.from + 0.6 && cur >= 0) it = [cur, ITEM_T[cur]];
    if (it) { box.innerHTML = html(it[0]); box.style.opacity = 1; box.style.transform = `translateX(-50%) scale(${pop(t - it[1])})`; }
    else box.style.opacity = 0;
    if (t >= NEXT.at) {
      const p = V3(sc.X[13] + 0.75 * sc.S[13], 0.4 * sc.S[13], 0).project(sc.cam);
      q.textContent = '？？？'; q.style.left = ((p.x + 1) / 2 * W) + 'px'; q.style.top = ((1 - p.y) / 2 * H) + 'px'; q.style.opacity = 1;
      q.style.transform = `translate(-50%,-50%) scale(${pop(t - NEXT.at)})`;
    } else q.style.opacity = 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), texs = [], main = buildMain(stage, texs), labels = createLabels();
  // 文字入りの絵柄は書体の読み込みが終わってから描き直す
  const redraw = [coinTex, phoneTex, folderTex];
  let fresh = false;
  function frame(t) {
    if (!fresh) { texs.forEach((tx, i) => { const n = redraw[i](); tx.image = n.image; tx.needsUpdate = true; }); fresh = true; }
    stage.draw(main, t, FPS);
    labels(t, main);
    ui.title(t, '<b>重さくらべ</b>', TL.TITLE);
    ui.header(t, '重さくらべ', TL.HEADER);
  }
  return { frame };
}
