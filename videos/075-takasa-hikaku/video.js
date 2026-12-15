// 075 高さくらべ（038 重さくらべの作りを写して中身を入れ替えた）
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '高さくらべ', duration: TL.DUR, fps: TL.FPS };
const { FPS, ITEM_T, TOWER } = TL;
const LAST = ITEM_T.length - 1;     // 13（国際宇宙ステーション）

const RATIO = 1.6, GAP = 0.08;      // 物は前の物の 1.6倍。間は 0.08×今の物の大きさ
const FILL = 0.62, MAX_HPX = 700;   // 今の物は画面幅の 62%（ただし高さ 700px まで）
const CENTER_PX = 880, SHIFT = 0.05; // 物の中心を画面の高さ 880px、横は中央より 5% 右に
const LABEL_TOP = 1330;             // 名前と高さを出す位置（画面の下 1/3）
const COUNT_TOP = 330;              // 「n／14」の位置（題名の下）
const VFOV = 30, TANH = Math.tan(VFOV / 2 * Math.PI / 180) * (W / H);

// 名前と高さ（数字は brief のまま）
const ITEMS = [
  ['1円玉の厚さ', '1.5mm'], ['猫', '30cm'], ['人', '1.7m'], ['キリン', '5m'], ['信号機', '6m'], ['10階建てのビル', '30m'],
  ['自由の女神<span style="font-size:44px">（台座を含む）</span>', '93m'], ['東京タワー', '333m'], ['東京スカイツリー', '634m'],
  ['ブルジュ・ハリファ', '828m'], ['富士山', '3776m'], ['エベレスト', '8849m'], ['飛行機の飛ぶ高さ', '約1万m'], ['国際宇宙ステーション', '約400km'],
  ['積ん読', '測定不能'],
];

const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

// ---------- 物（どれも作ったあと norm() で大きさをそろえる） ----------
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
const latticeTex = () => canvasTex(128, 128, (c, w) => {
  c.fillStyle = '#eef3f8'; c.fillRect(0, 0, w, w); c.strokeStyle = '#8fa6bf'; c.lineWidth = 6;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.moveTo(0, w / 2); c.lineTo(w, w / 2); c.stroke();
}, [10, 40]);
function makeSkytree() {
  const g = new THREE.Group(), lat = M(0xffffff, { map: latticeTex(), roughness: 0.5 }), white = M(0xe6ecf2, { roughness: 0.4, metalness: 0.2 });
  const shaft = mesh(new THREE.CylinderGeometry(0.022, 0.07, 0.8, 24), lat); shaft.position.y = 0.4; g.add(shaft);
  for (const [y, r, h] of [[0.55, 0.06, 0.035], [0.71, 0.045, 0.03]]) { const d = mesh(new THREE.CylinderGeometry(r, r, h, 32), white); d.position.y = y; g.add(d); const w = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.4, 32), glowM(0x9fd2ff, 1.2)); w.position.y = y; g.add(w); }
  const top = mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.12, 16), white); top.position.y = 0.86; g.add(top);
  const ant = mesh(new THREE.CylinderGeometry(0.004, 0.01, 0.08, 8), white); ant.position.y = 0.96; g.add(ant);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), glowM(0xff4040, 2)); tip.position.y = 1.0; g.add(tip);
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
function makeCoin(texs) {
  // 寝かせた1円玉。少し手前に傾けて表を見せる
  const g = new THREE.Group(), t = coinTex(); texs.push([t, coinTex]);
  const face = M(0xffffff, { map: t, metalness: 0.7, roughness: 0.35 }), side = M(0xc9ced6, { metalness: 0.8, roughness: 0.3 });
  const m = mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 64), [side, face, face]); m.rotation.y = -Math.PI / 2; m.position.y = 0.035;
  const tilt = new THREE.Group(); tilt.rotation.x = 0.5; tilt.add(m); g.add(tilt);
  return g;
}
const giraffeTex = () => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#f2cc78'; c.fillRect(0, 0, w, h); const r = rng(75); c.fillStyle = '#a5622a';
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 18 + 16 * r(); c.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + r() * 0.4, rr = s * (0.8 + 0.4 * r()); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.fill(); }
});
function makeGiraffe() {
  const g = new THREE.Group(), skin = M(0xffffff, { map: giraffeTex(), roughness: 0.8 }), dark = M(0x4a2e16, { roughness: 0.8 });
  const body = mesh(new THREE.SphereGeometry(1, 32, 20), skin); body.scale.set(0.3, 0.16, 0.13); body.position.set(0, 0.56, 0); body.rotation.z = 0.12; g.add(body);
  for (const x of [-0.19, 0.19]) for (const z of [-0.07, 0.07]) {
    const l = mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.48, 10), skin); l.position.set(x, 0.24, z); g.add(l);
    const hf = mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.03, 10), dark); hf.position.set(x, 0.015, z); g.add(hf);
  }
  const neck = mesh(new THREE.CylinderGeometry(0.04, 0.075, 0.56, 16), skin); neck.rotation.z = -0.38; neck.position.set(0.3, 0.88, 0); g.add(neck);
  const mane = mesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), dark); mane.rotation.z = -0.38; mane.position.set(0.26, 0.9, 0); g.add(mane);
  const head = new THREE.Group(); head.position.set(0.42, 1.15, 0); g.add(head);
  const hd = mesh(new THREE.SphereGeometry(1, 24, 16), skin); hd.scale.set(0.11, 0.055, 0.055); hd.position.x = 0.04; hd.rotation.z = -0.3; head.add(hd);
  const snout = mesh(new THREE.SphereGeometry(0.04, 16, 12), M(0xd9a35a)); snout.position.set(0.13, -0.035, 0); head.add(snout);
  for (const s of [-1, 1]) {
    const os = mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.07, 8), skin); os.position.set(-0.02, 0.07, s * 0.025); head.add(os);
    const tip = mesh(new THREE.SphereGeometry(0.016, 8, 6), dark); tip.position.set(-0.02, 0.105, s * 0.025); head.add(tip);
    const ear = mesh(new THREE.ConeGeometry(0.018, 0.06, 8), skin); ear.position.set(-0.05, 0.03, s * 0.06); ear.rotation.x = s * 1.2; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); eye.position.set(0.04, 0.02, s * 0.05); head.add(eye);
  }
  const tail = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 6), skin); tail.position.set(-0.32, 0.47, 0); tail.rotation.z = -0.25; g.add(tail);
  const tuft = mesh(new THREE.SphereGeometry(0.025, 8, 6), dark); tuft.position.set(-0.35, 0.35, 0); g.add(tuft);
  return g;
}
function makeSignal() {
  // 日本の横型の信号機（青が点いている）
  const g = new THREE.Group(), gray = M(0x8a9099, { roughness: 0.5, metalness: 0.4 }), house = M(0x5d6670, { roughness: 0.5 });
  const pole = mesh(new THREE.CylinderGeometry(0.022, 0.028, 1, 16), gray); pole.position.y = 0.5; g.add(pole);
  const arm = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.32, 10), gray); arm.rotation.z = Math.PI / 2; arm.position.set(0.15, 0.9, 0); g.add(arm);
  const box = mesh(new RoundedBoxGeometry(0.52, 0.17, 0.08, 3, 0.02), house); box.position.set(0.5, 0.9, 0); g.add(box);
  [[0x14d6a8, 1.4], [0x5a4a10, 1], [0x4a1414, 1]].forEach(([c, k], i) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24), glowM(c, k)); l.rotation.x = Math.PI / 2; l.position.set(0.34 + 0.16 * i, 0.9, 0.045); g.add(l);
    const visor = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20, 1, true, -Math.PI / 2, Math.PI), house); visor.rotation.x = Math.PI / 2; visor.position.set(0.34 + 0.16 * i, 0.9, 0.07); g.add(visor);
  });
  return g;
}
const bldgTex = () => canvasTex(256, 512, (c, w, h) => {
  c.fillStyle = '#b9bec7'; c.fillRect(0, 0, w, h); const r = rng(10);
  for (let f = 0; f < 10; f++) for (let i = 0; i < 4; i++) { c.fillStyle = r() < 0.35 ? '#ffd97a' : '#26384f'; c.fillRect(18 + i * 58, 12 + f * 50, 46, 32); }
});
function makeBuilding() {
  const g = new THREE.Group(), t = bldgTex(), wall = M(0xffffff, { map: t, roughness: 0.6 }), roof = M(0x8d929a);
  const b = mesh(new THREE.BoxGeometry(0.5, 1, 0.4), [wall, wall, roof, roof, wall, wall]); b.position.y = 0.5; g.add(b);
  const eq = mesh(new THREE.BoxGeometry(0.16, 0.06, 0.12), roof); eq.position.set(-0.1, 1.03, 0); g.add(eq);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0x9fd2ff })); door.position.set(0, 0.03, 0.201); g.add(door);
  return g;
}
function makeLiberty() {
  const g = new THREE.Group(), stone = M(0xb9ad94, { roughness: 0.9 }), cu = M(0x6fae98, { roughness: 0.55, metalness: 0.2 });
  const add = (geo, mat, x, y, z = 0) => { const m = mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  add(new THREE.BoxGeometry(0.46, 0.08, 0.46), stone, 0, 0.04);
  add(new THREE.BoxGeometry(0.32, 0.4, 0.32), stone, 0, 0.28);
  add(new THREE.BoxGeometry(0.38, 0.04, 0.38), stone, 0, 0.5);
  add(new THREE.CylinderGeometry(0.05, 0.1, 0.34, 20), cu, 0, 0.69);
  add(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 16), cu, 0, 0.91);
  add(new THREE.SphereGeometry(0.042, 20, 14), cu, 0, 1.0);
  for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4, s = add(new THREE.ConeGeometry(0.008, 0.06, 6), cu, Math.sin(a) * 0.05, 1.02 + Math.cos(a) * 0.05, 0.01); s.rotation.z = -a; }
  const arm = add(new THREE.CylinderGeometry(0.014, 0.016, 0.2, 8), cu, 0.06, 1.05); arm.rotation.z = -0.15;
  add(new THREE.CylinderGeometry(0.022, 0.012, 0.04, 10), M(0xd8b04a, { metalness: 0.7, roughness: 0.3 }), 0.075, 1.16);
  const fl = add(new THREE.SphereGeometry(0.025, 12, 10), glowM(0xffc040, 1.8), 0.075, 1.2); fl.scale.y = 1.6;
  const tab = add(new THREE.BoxGeometry(0.05, 0.08, 0.02), cu, -0.06, 0.86, 0.05); tab.rotation.z = 0.3;
  return g;
}
const towerBandTex = (col) => canvasTex(128, 128, (c, w) => {
  c.fillStyle = col; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 7;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.stroke();
}, [4, 1]);
function makeTokyoTower() {
  const g = new THREE.Group(), red = M(0xffffff, { map: towerBandTex('#e8452c'), roughness: 0.5 }), white = M(0xffffff, { map: towerBandTex('#f2f2f2'), roughness: 0.5 });
  const R = y => 0.3 * (1 - y / 0.9) ** 1.8 + 0.012, N = 8, top = 0.86;
  for (let i = 0; i < N; i++) {
    const y0 = top * i / N, y1 = top * (i + 1) / N;
    const m = mesh(new THREE.CylinderGeometry(R(y1), R(y0), y1 - y0, 4, 1, true), i % 2 ? white : red); m.material.side = THREE.DoubleSide; m.rotation.y = Math.PI / 4; m.position.y = (y0 + y1) / 2; g.add(m);
  }
  for (const [y, s] of [[0.33, 0.13], [0.6, 0.06]]) { const d = mesh(new THREE.BoxGeometry(s * 1.4, 0.035, s * 1.4), M(0xeeeeee)); d.position.y = y; g.add(d); const w = new THREE.Mesh(new THREE.BoxGeometry(s * 1.42, 0.015, s * 1.42), glowM(0xffe7a0, 1.2)); w.position.y = y; g.add(w); }
  const ant = mesh(new THREE.CylinderGeometry(0.004, 0.012, 0.14, 8), red); ant.position.y = 0.93; g.add(ant);
  return g;
}
function makeBurj() {
  const g = new THREE.Group(), glass = M(0xc2d0de, { roughness: 0.2, metalness: 0.75 }), T = 0.085;
  const core = mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.8, 16), glass); core.position.y = 0.4; g.add(core);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 + j * 2; i++) {
    const r = 0.06 * (1 - i * 0.07), a = j * TAU / 3 + 0.3, d = r * 0.9 + 0.02;
    const b = mesh(new THREE.CylinderGeometry(r, r, T, 16), glass); b.position.set(Math.cos(a) * d, T * (i + 0.5), Math.sin(a) * d); g.add(b);
  }
  const sp = mesh(new THREE.ConeGeometry(0.035, 0.32, 12), glass); sp.position.y = 0.96; g.add(sp);
  return g;
}
function makeEverest() {
  const g = new THREE.Group();
  const peak = (h, r, seed, x) => {
    const geo = new THREE.ConeGeometry(r, h, 10, 8), pos = geo.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i), a = Math.atan2(pz, px), k = 1 + 0.22 * Math.sin(a * 3 + seed + py * 9) + 0.12 * Math.sin(a * 7 + py * 17 + seed);
      pos.setXYZ(i, px * k, py + 0.03 * h * Math.sin(a * 5 + seed), pz * k);
      const y = (py + h / 2) / h;
      col.push(...(y > 0.62 + 0.06 * Math.sin(a * 6 + seed) ? [0.92, 0.94, 0.98] : y > 0.4 ? [0.42, 0.4, 0.42] : [0.3, 0.27, 0.26]));
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true })); m.position.set(x, h / 2, 0); g.add(m);
  };
  peak(0.62, 0.34, 1, 0); peak(0.44, 0.3, 4, 0.3); peak(0.36, 0.28, 7, -0.32);
  return g;
}
// 地面から物までの点線（飛行機と宇宙ステーション）
function addDash(g, y1) { const mat = new THREE.MeshBasicMaterial({ color: 0x8fa6c8 }); for (let y = 0.01; y < y1; y += 0.06) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.012), mat); d.position.y = y + 0.015; g.add(d); } }
function makePlane() {
  const g = new THREE.Group(), white = M(0xf4f6f9, { roughness: 0.35 }), blue = M(0x1f4fbf, { roughness: 0.4 });
  const p = new THREE.Group(); p.position.y = 0.92; g.add(p);
  const body = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 20), white); body.rotation.z = Math.PI / 2; p.add(body);
  const nose = mesh(new THREE.SphereGeometry(0.045, 20, 12), white); nose.scale.x = 1.8; nose.position.x = 0.3; p.add(nose);
  const tailc = mesh(new THREE.ConeGeometry(0.045, 0.16, 20), white); tailc.rotation.z = Math.PI / 2; tailc.position.x = -0.38; p.add(tailc);
  const stripe = mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.6, 20, 1, true, 0, 0.6), blue); stripe.rotation.z = Math.PI / 2; p.add(stripe);
  const wing = mesh(new THREE.BoxGeometry(0.14, 0.012, 0.8), white); wing.position.set(0.02, -0.02, 0); wing.rotation.y = 0.25; p.add(wing);
  const stab = mesh(new THREE.BoxGeometry(0.07, 0.01, 0.26), white); stab.position.set(-0.38, 0, 0); p.add(stab);
  const fin = mesh(new THREE.BoxGeometry(0.1, 0.14, 0.01), blue); fin.position.set(-0.39, 0.08, 0); fin.rotation.z = 0.4; p.add(fin);
  for (let i = 0; i < 8; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0x223 })); w.position.set(0.2 - i * 0.05, 0.015, 0.045); p.add(w); }
  addDash(g, 0.86);
  return g;
}
const panelTex = () => canvasTex(128, 256, (c, w, h) => {
  c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); c.fillStyle = '#23407a';
  for (let y = 0; y < 16; y++) for (let x = 0; x < 2; x++) c.fillRect(8 + x * 60, 4 + y * 16, 52, 12);
});
function makeISS() {
  const g = new THREE.Group(), metal = M(0xd8dde4, { roughness: 0.4, metalness: 0.5 }), pt = panelTex(), panel = M(0xffffff, { map: pt, roughness: 0.4, metalness: 0.3 }), Y = 1.05;
  const truss = mesh(new THREE.BoxGeometry(1.0, 0.035, 0.035), metal); truss.position.y = Y; g.add(truss);
  for (const x of [-0.44, -0.32, 0.32, 0.44]) for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.1, 0.3, 0.006), panel); p.position.set(x, Y + s * 0.17, 0); g.add(p); }
  for (const [x, y, r, l] of [[0, Y - 0.09, 0.035, 0.18], [0, Y + 0.08, 0.03, 0.14]]) { const m = mesh(new THREE.CylinderGeometry(r, r, l, 16), metal); m.position.set(x, y, 0.03); g.add(m); }
  const mod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 16), metal); mod.rotation.z = Math.PI / 2; mod.position.set(0, Y - 0.16, 0.03); g.add(mod);
  for (const x of [-0.14, 0.14]) { const rd = mesh(new THREE.BoxGeometry(0.05, 0.12, 0.004), M(0xf4f4f4)); rd.position.set(x, Y - 0.08, -0.02); g.add(rd); }
  addDash(g, Y - 0.34);
  return g;
}

// 見た目の面積をそろえる（幅×高さの平方根を 0.7。ただし幅 1.3・高さ 1.5 まで）。底の中心を原点にする。
// { g（外側。位置と拡大率を動かす）, inner（揺らす）, w, h }
function norm(obj) {
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(V3()), c = box.getCenter(V3());
  const s = Math.min(0.7 / Math.sqrt(size.x * size.y), 1.3 / size.x, 1.5 / size.y);
  const inner = new THREE.Group(); obj.position.sub(V3(c.x, box.min.y, c.z)); inner.add(obj); inner.scale.setScalar(s);
  const g = new THREE.Group(); g.add(inner);
  return { g, inner, w: size.x * s, h: size.y * s };
}

const backOut = k => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);

// 積ん読の塔：τ 秒後に積まれている冊数（だんだん速く）
const NB = 220, bookCount = tau => (tau <= 0 ? 0 : 10 * tau + 8 * tau * tau);
const BOOK_COLS = [0xc0392b, 0x2e6fd8, 0x27a35a, 0xe0a82e, 0x7b4bc4, 0x1f2b3d, 0xe46a9a, 0x2bb5b8, 0xf2efe6];

function buildMain(stage, texs) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07090f);
  const cam = new THREE.PerspectiveCamera(VFOV, W / H, 0.01, 1000);
  const sunL = lights(scene, stage, { amb: 0.55, sun: 1.7, pos: [5, 7, 10] }); sunL.castShadow = false;
  const stars = makeStars(1400, 7, 1); stars.material.color.setScalar(0.45); scene.add(stars);

  const objs = [makeCoin(texs), makeCat(), makePerson(), makeGiraffe(), makeSignal(), makeBuilding(), makeLiberty(), makeTokyoTower(), makeSkytree(),
    makeBurj(), makeFuji(), makeEverest(), makePlane(), makeISS()].map(norm);
  // 大きさと置き場所
  const S = objs.map((_, k) => RATIO ** k);
  const X = [0];
  for (let k = 1; k < objs.length; k++) X.push(X[k - 1] + (objs[k - 1].w * S[k - 1] + objs[k].w * S[k]) / 2 + GAP * S[k]);
  objs.forEach((o, k) => { o.g.position.x = X[k]; o.g.scale.setScalar(0); scene.add(o.g); });

  // 積ん読の塔（宇宙ステーションの右に積む）。冊ごとの厚さ・色・ずれは先に決めておく
  const U = S[LAST], bw = 0.24 * U, bd = 0.17 * U, wISS = objs[LAST].w * U, hISS = objs[LAST].h * U;
  const XT = X[LAST] + wISS / 2 + 0.1 * U + bw / 2;
  const r = rng(75), pages = M(0xcfc8b4, { roughness: 0.9 }), coverM = BOOK_COLS.map(c => M(c, { roughness: 0.6 }));
  const geo = new THREE.BoxGeometry(1, 1, 1), books = [], baseY = [];
  let y = 0;
  for (let i = 0; i < NB; i++) {
    const th = (0.026 + 0.018 * r()) * U, cm = coverM[Math.floor(r() * coverM.length)], spine = r() < 0.6;
    const m = mesh(geo, [pages, pages, cm, cm, spine ? cm : pages, spine ? pages : cm], false);
    m.userData = { th, w: bw * (0.85 + 0.25 * r()), dx: (r() - 0.5) * 0.08 * bw, ry: (r() - 0.5) * 0.3 };
    baseY.push(y + th / 2); y += th; m.scale.setScalar(0); scene.add(m); books.push(m);
  }
  const topY = t => { const n = Math.min(NB, bookCount(t - TOWER.from)), i = Math.floor(n); return i <= 0 ? 0 : baseY[Math.min(i, NB) - 1] + books[Math.min(i, NB) - 1].userData.th / 2; };

  // カメラの状態 { cx（画面中央の x）, F（見せる幅）, by（底が来る画面の高さ px） }
  const fit = (k, fill) => {
    const w = objs[k].w * S[k], h = objs[k].h * S[k], F = Math.max(w / fill, h * W / MAX_HPX);
    return { cx: X[k] - SHIFT * F, F, by: CENTER_PX + h / F * W / 2 };
  };
  const view = (k, t) => {
    const until = k < LAST ? ITEM_T[k + 1] - TL.CAM_PRE : TOWER.from;
    const drift = 1 + 0.03 * sstep(ITEM_T[k] + TL.CAM_POST, until, t), v = fit(k, FILL);
    return { cx: v.cx, F: v.F * drift, by: CENTER_PX + (v.by - CENTER_PX) / drift };
  };
  // 塔の場面：宇宙ステーションと塔の両方が入る引き
  const left = X[LAST] - wISS / 2, right = XT + bw / 2, FT = (right - left) / 0.8;
  const towerView = { cx: (left + right) / 2, F: FT, by: CENTER_PX + hISS / FT * W / 2 };
  const mix = (a, b, k) => ({ cx: lerp(a.cx, b.cx, k), F: Math.exp(lerp(Math.log(a.F), Math.log(b.F), k)), by: lerp(a.by, b.by, k) });
  function camAt(t) {
    if (t >= TOWER.from) {
      const v = mix(view(LAST, t), towerView, sstep(TOWER.from, TOWER.wide, t));
      // 塔の先が画面の上 380px に来るよう、カメラが上へついていく
      const Hh = v.F * H / W, need = H / 2 + (topY(t) - Hh * (0.5 - 380 / H)) / Hh * H;
      const fk = sstep(TOWER.follow - 0.3, TOWER.follow + 0.5, t);
      return { ...v, cx: lerp(v.cx, XT, 0.6 * fk), by: Math.max(v.by, lerp(v.by, need, sstep(TOWER.follow - 0.3, TOWER.follow + 0.3, t))) };
    }
    let k = 0; while (k < LAST && t >= ITEM_T[k + 1] - TL.CAM_PRE) k++;
    if (k === 0) return view(0, t);
    return mix(view(k - 1, t), view(k, t), sstep(ITEM_T[k] - TL.CAM_PRE, ITEM_T[k] + TL.CAM_POST, t));
  }

  function update(t) {
    objs.forEach((o, k) => {
      // 前の物は1つだけ残す（2つ前の物はカメラが次へ移り終えたら消す）
      const gone = k + 2 <= LAST && t >= ITEM_T[k + 2] + TL.CAM_POST;
      o.g.scale.setScalar(gone ? 0 : S[k] * backOut((t - ITEM_T[k]) / TL.POP));
      o.inner.rotation.y = 0.25 * Math.sin(0.7 * t + k * 1.3);
    });
    // 本が1冊ずつ上から落ちてきて積まれる
    const n = bookCount(t - TOWER.from);
    books.forEach((b, i) => {
      const d = n - i, u = b.userData;
      if (d <= 0) { b.scale.setScalar(0); return; }
      b.scale.set(u.w, u.th, bd);
      b.position.set(XT + u.dx, baseY[i] + (1 - Math.min(1, d / 4)) ** 2 * 6 * u.th, 0);
      b.rotation.y = u.ry;
    });

    const v = camAt(t);
    const dist = v.F / (2 * TANH), Hh = v.F * H / W;
    const cy = (v.by - H / 2) / H * Hh;
    cam.near = dist * 0.02; cam.far = dist * 200; cam.updateProjectionMatrix();
    cam.position.set(v.cx, cy, dist); cam.lookAt(v.cx, cy, 0);
    stars.position.copy(cam.position); stars.scale.setScalar(dist * 50);
  }
  return { scene, cam, update, X, S, objs, samples: t => (t > TOWER.follow ? 16 : 8), bloom: () => 0.25 };
}

// ---------- 自前の文字（画面の下 1/3 に今の物の名前と高さ、上に「n／14」、地面の線） ----------
function createLabels() {
  const root = document.getElementById('ui'), bg = document.getElementById('stage2d');
  const line = document.createElement('div');
  line.style.cssText = 'position:absolute;left:0;width:1080px;height:3px;background:linear-gradient(90deg,rgba(120,140,190,0) 0%,rgba(120,140,190,0.55) 30%,rgba(120,140,190,0.55) 70%,rgba(120,140,190,0) 100%)';
  bg.appendChild(line);
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const box = mk(`left:540px;top:${LABEL_TOP}px;transform-origin:50% 30%;line-height:1.12`);
  const count = mk(`left:540px;top:${COUNT_TOP}px;font-size:80px;color:#fff;-webkit-text-stroke:14px #000;transform-origin:50% 50%`);
  const html = k => `<div style="font-size:68px;color:#fff;-webkit-text-stroke:12px #000">${ITEMS[k][0]}</div><div style="font-size:104px;color:#ffe033;-webkit-text-stroke:18px #000">${ITEMS[k][1]}</div>`;
  const pop = tau => 1 + 0.45 * Math.exp(-tau * 14);
  return function draw(t, sc) {
    const g = V3(sc.cam.position.x, 0, 0).project(sc.cam); line.style.top = clamp((1 - g.y) / 2 * H, -10, H + 10) + 'px';
    let cur = -1; for (let k = 0; k <= LAST; k++) if (t >= ITEM_T[k]) cur = k;
    let it = null;
    if (t >= TOWER.label) it = [LAST + 1, TOWER.label];
    else if (cur >= 0) it = [cur, ITEM_T[cur]];
    if (it) { box.innerHTML = html(it[0]); box.style.opacity = 1; box.style.transform = `translateX(-50%) scale(${pop(t - it[1])})`; }
    else box.style.opacity = 0;
    if (cur >= 0) {
      count.innerHTML = `<span style="color:#ffe033">${cur + 1}</span>／${ITEM_T.length}`; count.style.opacity = 1;
      count.style.transform = `translateX(-50%) scale(${pop(t - ITEM_T[cur])})`;
    } else count.style.opacity = 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), texs = [], main = buildMain(stage, texs), labels = createLabels();
  // 文字入りの絵柄は書体の読み込みが終わってから描き直す
  let fresh = false;
  function frame(t) {
    if (!fresh) { texs.forEach(([tx, fn]) => { const n = fn(); tx.image = n.image; tx.needsUpdate = true; }); fresh = true; }
    stage.draw(main, t, FPS);
    labels(t, main);
    ui.title(t, '<b>高さくらべ</b><br><span style="font-size:58px">最後は宇宙ステーションより高い？</span>', TL.TITLE);
    ui.header(t, '高さくらべ', TL.HEADER);
  }
  return { frame };
}
