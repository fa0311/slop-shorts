// 021 【緊迫】USBを挿す手術
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '【緊迫】USBを挿す手術', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const TABLE_TOP = 1.3, LAP_X = 0.2, PORT_X = LAP_X - 0.8, PORT_Z = 0.2, PY = TABLE_TOP + 0.05;
const GOWN = 0x2a9d8f, GLOVE = 0xa8d8f0;
const SURGEON = V3(-2.0, 0, 0.8);   // 執刀医（+x 向き。右腕の付け根が z=PORT_Z に来る）
const ASSIST = V3(-1.55, 0, -0.6);  // 助手（台の左端の奥）

const shotAt = t => TL.SHOTS.find(s => t >= s[0] && t < s[1]) || TL.SHOTS[TL.SHOTS.length - 1];
// [時刻, 値] の表を sstep でつなぐ
function keyed(list, t) {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return lerp(list[i - 1][1], list[i][1], sstep(list[i - 1][0], list[i][0], t));
  return list[list.length - 1][1];
}

// ============ 心電図（画面上の表示と、3D のモニターで同じ絵を使う） ============
const ECG_W = 900, ECG_H = 300, WIN = 3;
function pqrst(d) {
  const g = (c, w, a) => a * Math.exp(-(((d - c) / w) ** 2));
  return g(-0.2, 0.025, 0.12) + g(-0.04, 0.01, -0.12) + g(0, 0.012, 1) + g(0.03, 0.012, -0.28) + g(0.22, 0.045, 0.3);
}
function ecgValue(s) {
  if (s >= T.flat) return 0;
  let v = 0;
  for (const [b, a] of TL.BEATS) if (Math.abs(s - b) < 0.4) v += a * pqrst(s - b);
  const irr = TL.ecgAt(Math.max(0, s))[2];
  return v + irr * 0.5 * Math.sin(TAU * 1.7 * s + 2 * Math.sin(TAU * 0.6 * s));
}
function makeECG() {
  const c = document.createElement('canvas'); c.width = ECG_W; c.height = ECG_H;
  const g = c.getContext('2d');
  return {
    canvas: c,
    draw(t) {
      g.fillStyle = '#04110d'; g.fillRect(0, 0, ECG_W, ECG_H);
      g.strokeStyle = 'rgba(60,255,120,0.12)'; g.lineWidth = 2;
      for (let x = 0; x < 640; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ECG_H); g.stroke(); }
      for (let y = 0; y < ECG_H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(640, y); g.stroke(); }
      const flat = t >= T.flat, alarm = (t >= TL.ALARM[0] && t < TL.ALARM[1]) || flat;
      const col = flat ? '#ff4a3a' : '#3dff78';
      g.strokeStyle = col; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath();
      const PW = 640, base = 175;
      for (let x = 0; x <= PW; x += 2) { const y = base - 105 * ecgValue(t - (PW - x) / PW * WIN); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(PW, base - 105 * ecgValue(t), 8, 0, TAU); g.fill();
      // 右側の数字
      g.fillStyle = '#0b2a20'; g.fillRect(650, 0, 250, ECG_H);
      g.fillStyle = col; g.textAlign = 'center';
      g.font = 'bold 44px "Noto Sans CJK JP"'; g.fillText('♥ HR', 775, 70);
      g.font = 'bold 130px "Noto Sans CJK JP"'; g.fillText(String(TL.ecgAt(t)[1]), 775, 200);
      // 警告：赤い枠が 1秒に3回点滅
      if (alarm && (flat || Math.sin(TAU * 3 * t) > 0)) { g.strokeStyle = '#ff2a2a'; g.lineWidth = 16; g.strokeRect(8, 8, ECG_W - 16, ECG_H - 16); }
    },
  };
}

// ============ 小道具 ============
// ノートパソコン：台の上に横たわる。左側面に USB の差し込み口（中の青い板は下半分）
function screenTex(on) {
  return canvasTex(1024, 640, (g, w, h) => {
    if (!on) { g.fillStyle = '#0c0f14'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, 'rgba(255,255,255,0.08)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); return; }
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1e6fd9'); gr.addColorStop(1, '#73c2ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.arc(w * 0.62, h * 0.45, 160, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#ffd23f', '#ffffff', '#7ee081', '#ff8a8a'][i]; g.fillRect(40, 40 + i * 110, 70, 70); }
    g.fillStyle = 'rgba(10,20,40,0.85)'; g.fillRect(0, h - 56, w, 56);
  });
}
const toastTex = () => canvasTex(1024, 300, (g, w, h) => {
  g.fillStyle = '#26292f'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#555b66'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#ffcc00'; g.beginPath(); g.moveTo(90, 70); g.lineTo(150, 180); g.lineTo(30, 180); g.closePath(); g.fill();
  g.fillStyle = '#111'; g.font = 'bold 80px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('!', 90, 172);
  g.textAlign = 'left'; g.fillStyle = '#aab0bb'; g.font = 'bold 44px "Noto Sans CJK JP"'; g.fillText('USB デバイス', 190, 95);
  g.fillStyle = '#ffffff'; g.font = 'bold 58px "Noto Sans CJK JP"'; g.fillText(TL.NOTICE, 190, 185);
  g.fillStyle = '#8e95a1'; g.font = 'bold 36px "Noto Sans CJK JP"'; g.fillText('閉じる', 820, 260);
});
const keysTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#2a2d33'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0f1114';
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) g.fillRect(8 + c * 35.5, 10 + r * 48, 30, 40);
});
function makeLaptop() {
  const g = new THREE.Group();
  const alu = M(0xb4b8bf, { metalness: 0.3, roughness: 0.5 });
  const base = box(1.6, 0.1, 1.1, alu); base.position.y = 0.05; g.add(base);
  const keys = mesh(new THREE.PlaneGeometry(1.4, 0.55), M(0xffffff, { map: keysTex(), roughness: 0.6 }), false); keys.rotation.x = -Math.PI / 2; keys.position.set(0, 0.101, -0.2); g.add(keys);
  const pad = mesh(new THREE.PlaneGeometry(0.5, 0.3), M(0xb4b8bf, { roughness: 0.3, metalness: 0.4 }), false); pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.101, 0.3); g.add(pad);
  // 差し込み口（左側面）：灰の縁、黒い穴、下半分に青い板
  const sx = -0.8;
  const rim = box(0.004, 0.068, 0.15, M(0x55585e, { roughness: 0.4 }), false); rim.position.set(sx - 0.001, 0.05, PORT_Z); g.add(rim);
  const hole = box(0.004, 0.05, 0.13, glowM(0x020202), false); hole.position.set(sx - 0.003, 0.05, PORT_Z); g.add(hole);
  const tongue = box(0.004, 0.018, 0.11, glowM(0x2a6cf0, 0.9), false); tongue.position.set(sx - 0.005, 0.05 - 0.012, PORT_Z); g.add(tongue);
  // ほかの穴（HDMI 風と丸い穴）
  const hdmi = box(0.004, 0.035, 0.12, glowM(0x020202), false); hdmi.position.set(sx - 0.003, 0.05, PORT_Z - 0.3); g.add(hdmi);
  const jack = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.004, 16), glowM(0x020202), false); jack.rotation.z = Math.PI / 2; jack.position.set(sx - 0.003, 0.05, PORT_Z + 0.22); g.add(jack);
  // ふた
  const lid = new THREE.Group(); lid.position.set(0, 0.1, -0.55); lid.rotation.x = -0.25; g.add(lid);
  const shell = box(1.6, 1.0, 0.05, alu); shell.position.set(0, 0.5, -0.025); lid.add(shell);
  const scrM = new THREE.MeshBasicMaterial({ map: screenTex(false) });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.9), scrM); scr.position.set(0, 0.52, 0.002); lid.add(scr);
  const toast = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.28), new THREE.MeshBasicMaterial({ map: toastTex() })); toast.position.set(0.22, 0.27, 0.006); lid.add(toast);
  return { g, lid, scr, scrM, toast, texOff: scrM.map, texOn: screenTex(true) };
}
// USB メモリ：銀の端子（中に白い板）＋黒い持ち手。先端が原点、+x 向き。手袋の指つき
function makeUSB() {
  const g = new THREE.Group(), roll = new THREE.Group(); g.add(roll);
  const steel = M(0xdfe3e8, { metalness: 0.9, roughness: 0.22 });
  const L = 0.2, Wd = 0.12, Hh = 0.045, th = 0.005;
  const wall = (w, h, d, x, y, z) => { const m = box(w, h, d, steel, false); m.position.set(x, y, z); roll.add(m); };
  wall(L, th, Wd, -L / 2, Hh / 2 - th / 2, 0); wall(L, th, Wd, -L / 2, -Hh / 2 + th / 2, 0);
  wall(L, Hh, th, -L / 2, 0, Wd / 2 - th / 2); wall(L, Hh, th, -L / 2, 0, -Wd / 2 + th / 2);
  // 上面の四角い穴（黒）
  for (const z of [-0.03, 0.03]) { const hl = box(0.025, 0.002, 0.022, glowM(0x111111), false); hl.position.set(-0.06, Hh / 2 + 0.0005, z); roll.add(hl); }
  const back = box(0.004, Hh, Wd, M(0x222222), false); back.position.set(-L + 0.002, 0, 0); roll.add(back);
  const inside = box(L - 0.01, Hh - 2 * th, Wd - 2 * th, new THREE.MeshBasicMaterial({ color: 0x0a0a0a, side: THREE.BackSide }), false); inside.position.set(-L / 2 - 0.004, 0, 0); roll.add(inside);
  // 白い板（上半分）と金の接点
  const plate = box(L - 0.012, 0.016, Wd - 2 * th - 0.002, M(0xf4f4f0, { roughness: 0.5 }), false); plate.position.set(-L / 2 - 0.004, Hh / 2 - th - 0.008, 0); roll.add(plate);
  for (let i = 0; i < 4; i++) { const c = box(0.05, 0.002, 0.014, M(0xd9a520, { metalness: 0.8, roughness: 0.3 }), false); c.position.set(-0.04, Hh / 2 - th - 0.017, -0.036 + i * 0.024); roll.add(c); }
  // 持ち手
  const body = mesh(new RoundedBoxGeometry(0.3, 0.075, 0.16, 4, 0.025), M(0x18181b, { roughness: 0.45 })); body.position.set(-L - 0.15, 0, 0); roll.add(body);
  const stripe = box(0.12, 0.002, 0.07, M(0x3d7bff, { roughness: 0.4 }), false); stripe.position.set(-L - 0.13, 0.038, 0); roll.add(stripe);
  // 手袋の指（親指が上、人さし指が下）
  const glove = M(GLOVE, { roughness: 0.55 });
  for (const s of [1, -1]) { const f = mesh(new THREE.CapsuleGeometry(0.03, 0.14, 4, 10), glove); f.rotation.z = Math.PI / 2; f.position.set(-0.4, s * 0.055, 0.02 * s); roll.add(f); }
  return { g, roll };
}
// 無影灯：発光する円盤に小さい丸いライト7個
function makeLamp() {
  const g = new THREE.Group();
  const housing = mesh(new THREE.CylinderGeometry(1.0, 1.12, 0.28, 48), M(0xe9edf0, { roughness: 0.4, metalness: 0.2 })); g.add(housing);
  const discM = glowM(0xfff6e0, 0.9);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), discM); disc.rotation.x = Math.PI / 2; disc.position.y = -0.141; g.add(disc);
  const bulbM = glowM(0xffffff, 1.6), bulbs = [];
  for (let i = 0; i < 7; i++) {
    const a = (i - 1) / 6 * TAU, r = i ? 0.6 : 0;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 12), bulbM); b.scale.y = 0.4; b.position.set(r * Math.cos(a), -0.15, r * Math.sin(a)); g.add(b); bulbs.push(b);
    const ring = mesh(new THREE.TorusGeometry(0.19, 0.025, 8, 24), M(0xb7bcc2, { metalness: 0.6, roughness: 0.3 }), false); ring.rotation.x = Math.PI / 2; ring.position.set(r * Math.cos(a), -0.15, r * Math.sin(a)); g.add(ring);
  }
  const handle = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 16), M(0x8a9096)); handle.position.y = -0.3; g.add(handle);
  const arm = mesh(new THREE.CylinderGeometry(0.08, 0.08, 3, 12), M(0xd0d5da)); arm.position.y = 1.6; g.add(arm);
  return { g, discM, bulbM };
}
// 医師：手術着（青緑）・帽子・マスク・手袋
function makeDoctor() {
  const f = makeFigure({ shirt: GOWN, standing: true });
  const capM = M(GOWN, { roughness: 0.85 });
  const cap = mesh(new THREE.SphereGeometry(0.585, 32, 12, 0, TAU, 0, 1.22), capM, false); cap.rotation.x = -0.12; f.head.add(cap);
  const mask = mesh(new THREE.SphereGeometry(0.56, 32, 12, Math.PI / 2 - 1.05, 2.1, 1.62, 0.95), M(0xcfe6f2, { roughness: 0.8, side: THREE.DoubleSide }), false); f.head.add(mask);
  for (const s of [1, -1]) { const st = mesh(new THREE.TorusGeometry(0.56, 0.012, 6, 32, 1.4), M(0xcfe6f2), false); st.rotation.set(0, s > 0 ? -0.5 : Math.PI + 0.5, 0.1 * s); f.head.add(st); }
  f.head.children.filter(c => c.geometry?.type === 'CircleGeometry').forEach(c => { c.visible = false; });
  for (const a of [f.armR, f.armL]) a.children[1].material = M(GLOVE, { roughness: 0.55 });
  // 首元の V（手術着らしく）
  const tri = new THREE.Shape(); tri.moveTo(-0.18, 2.12); tri.lineTo(0.18, 2.12); tri.lineTo(0, 1.88); tri.closePath();
  const v = mesh(new THREE.ShapeGeometry(tri), M(0x1d7a6f), false); v.position.z = 0.505; f.inner.add(v);
  return f;
}
// 腕を目標の点へ向け、届くように長さを合わせる（0.8〜1.35倍）
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion();
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const p = arm.getWorldPosition(V3()), d = target.clone().sub(p), len = d.length();
  Q1.setFromUnitVectors(V3(0, -1, 0), d.normalize());
  arm.parent.getWorldQuaternion(Q0);
  arm.quaternion.copy(Q0.invert().multiply(Q1));
  arm.scale.set(1, clamp(len / 0.86, 0.8, 1.35), 1);
}
const rest = (arm, s) => { arm.rotation.set(0, 0, 0.06 * s); arm.scale.set(1, 1, 1); };

// ============ 手術室 ============
function buildOR(stage, ecg) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x14211f);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.01, 100);
  lights(scene, stage, { amb: 0.45, sun: 1.0, pos: [2, 9, 6], range: 5, env: 0.35 });
  // 床と壁
  const tile = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9fb7b0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#86a098'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, [20, 20]);
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M(0xffffff, { map: tile, roughness: 0.4 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wtile = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#4f8079'; g.fillRect(0, 0, w, h); g.strokeStyle = '#43706a'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, [16, 8]);
  const wall = mesh(new THREE.PlaneGeometry(16, 8), M(0xffffff, { map: wtile, roughness: 0.8 }), false); wall.position.set(0, 4, -3.4); scene.add(wall);
  // 壁の「手術中」の赤いランプ
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), new THREE.MeshBasicMaterial({ map: canvasTex(512, 160, (g, w, h) => { g.fillStyle = '#b3121b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 110px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('手術中', w / 2, 122); }) }));
  sign.material.color.multiplyScalar(1.4); sign.position.set(-1.2, 5.0, -3.38); scene.add(sign);
  // 手術台（緑の布）
  const green = M(0x3d8c6a, { roughness: 0.95 });
  const top = mesh(new RoundedBoxGeometry(2.85, 0.14, 1.6, 3, 0.05), green); top.position.set(0.37, TABLE_TOP - 0.07, 0); scene.add(top);
  const fold = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 0.85 + 0.15 * Math.sin(x / w * TAU * 9); g.fillStyle = `rgb(${61 * v | 0},${140 * v | 0},${106 * v | 0})`; g.fillRect(x, 0, 1, h); } });
  const skirt = box(2.95, 0.7, 1.7, M(0xffffff, { map: fold, roughness: 0.95 })); skirt.position.set(0.37, TABLE_TOP - 0.45, 0); scene.add(skirt);
  const ped = mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.9, 20), M(0x9aa1a8, { metalness: 0.5, roughness: 0.4 })); ped.position.set(0.37, 0.45, 0); scene.add(ped);
  // ノートパソコン
  const lap = makeLaptop(); lap.g.position.set(LAP_X, TABLE_TOP, 0); scene.add(lap.g);
  // 無影灯
  const lamp = makeLamp(); lamp.g.position.set(LAP_X - 0.2, 4.75, 0.3); lamp.g.rotation.x = -0.35; scene.add(lamp.g);
  const spot = new THREE.SpotLight(0xfff6e0, 12, 8, 0.55, 0.5, 1.2); spot.position.set(LAP_X - 0.2, 4.5, 0.4); spot.target.position.set(LAP_X - 0.2, TABLE_TOP, 0); scene.add(spot, spot.target);
  // 心電図のモニター（支柱つき）
  const mon = new THREE.Group(); mon.position.set(1.75, 0, -1.35); mon.rotation.y = -0.25; scene.add(mon);
  const dark = M(0x2b2f35, { roughness: 0.5 });
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 12), M(0xb0b6bc, { metalness: 0.6, roughness: 0.3 })); pole.position.y = 1.2; mon.add(pole);
  const foot = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 20), dark); foot.position.y = 0.03; mon.add(foot);
  const mbox = box(1.5, 0.66, 0.25, dark); mbox.position.y = 2.7; mon.add(mbox);
  const ecgTex = new THREE.CanvasTexture(ecg.canvas); ecgTex.colorSpace = THREE.SRGBColorSpace;
  const mscr = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.46), new THREE.MeshBasicMaterial({ map: ecgTex })); mscr.position.set(0, 2.7, 0.13); mon.add(mscr);
  // 器具台（銀の盆にメスと鉗子）
  const tray = new THREE.Group(); tray.position.set(2.0, 0, 1.2); scene.add(tray);
  const steel = M(0xd5dade, { metalness: 0.8, roughness: 0.25 });
  const tleg = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 10), steel); tleg.position.y = 0.65; tray.add(tleg);
  const pan = box(0.9, 0.04, 0.55, steel); pan.position.y = 1.32; tray.add(pan);
  for (let i = 0; i < 4; i++) { const k = box(0.5, 0.015, 0.035, steel); k.position.set(0, 1.35, -0.18 + i * 0.12); k.rotation.y = 0.1 * (i - 1.5); tray.add(k); }
  // 医師2人
  const doc = makeDoctor(); doc.g.rotation.y = Math.PI / 2; scene.add(doc.g);
  const ast = makeDoctor(); scene.add(ast.g);
  // 汗の粒、ガーゼ
  const sweatM = M(0xbfe8ff, { roughness: 0.1, metalness: 0.1 });
  const sweat = [[0.25, 0.25, 0.42], [-0.15, 0.3, 0.45], [0.05, 0.18, 0.5]].map(p => { const s = mesh(new THREE.SphereGeometry(0.05, 12, 8), sweatM, false); s.scale.y = 1.4; s.position.set(...p); doc.head.add(s); return s; });
  const gauze = mesh(new RoundedBoxGeometry(0.3, 0.06, 0.24, 2, 0.02), M(0xffffff, { roughness: 0.9 })); gauze.position.y = -0.98; ast.armR.add(gauze);
  const usb = makeUSB(); scene.add(usb.g);
  const docHandBall = doc.armR.children[1];

  function people(t, kind) {
    // 執刀医
    const tip = keyed(TL.TIP, t), roll = keyed(TL.ROLL, t);
    const closeup = t >= TL.TIP[0][0] && t < T.up - 0.4;
    doc.g.position.copy(SURGEON); ast.g.position.copy(ASSIST); ast.g.rotation.y = -0.25;
    rest(doc.armL, -1); rest(ast.armL, -1); rest(ast.armR, 1);
    doc.head.rotation.set(0.12, 0, 0); ast.head.rotation.set(0.05, -0.2, 0);
    for (const f of [doc, ast]) f.eyes.forEach(e => e.scale.set(1.1, 0.75, 1));
    usb.roll.rotation.x = roll; gauze.scale.setScalar(0); docHandBall.scale.setScalar(1);
    if (closeup) {
      // 先端の位置から、手が届くように執刀医を立たせる
      usb.g.position.set(PORT_X - tip, PY, PORT_Z); usb.g.rotation.set(0, 0, 0);
      const grip = V3(PORT_X - tip - 0.47, PY, PORT_Z);
      doc.g.position.x = grip.x - 0.64;
      aim(doc, doc.armR, grip);
      doc.head.rotation.set(0.42, 0, 0); docHandBall.scale.setScalar(0.5);
      doc.eyes.forEach(e => e.scale.set(1.15, 0.5, 1));
    } else {
      // 手渡し：執刀医は手を前に出し、助手の手から執刀医の手へ USB が移る
      const reach = sstep(T.hand - 0.4, T.hand, t) * (1 - sstep(T.handEnd + 0.4, T.handEnd + 0.8, t));
      const meet = V3(-1.45, 1.62, -0.05);
      const docRest = V3(SURGEON.x + 0.7, 1.45, SURGEON.z - 0.6);
      aim(doc, doc.armR, docRest.clone().lerp(meet, reach));
      const docHand = doc.armR.getWorldPosition(V3()).add(V3(0, -0.86 * doc.armR.scale.y, 0).applyQuaternion(doc.armR.getWorldQuaternion(Q1)));
      const astReach = sstep(T.hand - 0.2, T.hand + 0.3, t) * (1 - sstep(T.handEnd, T.handEnd + 0.4, t));
      const astRest = V3(ASSIST.x + 0.75, 1.2, ASSIST.z + 0.35);
      aim(ast, ast.armR, astRest.clone().lerp(docHand, astReach));
      const astHand = ast.armR.getWorldPosition(V3()).add(V3(0, -0.86 * ast.armR.scale.y, 0).applyQuaternion(ast.armR.getWorldQuaternion(Q1)));
      const k = sstep(T.hand + 0.3, T.handEnd, t);
      const hold = astHand.clone().lerp(docHand, k);
      usb.g.position.copy(hold).add(V3(0.47, 0, 0)); usb.g.rotation.set(0, 0, 0);
      // 汗をふく：助手が執刀医のそばへ寄り、額をガーゼで左右に3往復
      const w = sstep(T.wipe - 0.3, T.wipe, t) * (1 - sstep(T.wipeEnd, T.wipeEnd + 0.3, t));
      if (w > 0) {
        ast.g.position.lerp(V3(-1.5, 0, -0.1), w); ast.g.rotation.y = lerp(-0.25, -0.5, w);
        doc.head.rotation.set(-0.15 * w, 0.35 * w, 0);
        const fore = doc.head.localToWorld(V3(0.08, 0.3, 0.55));
        fore.z += 0.12 * Math.sin(TAU * 2.5 * (t - T.wipe)) * w;
        aim(ast, ast.armR, fore.clone().lerp(astRest, 1 - w));
      }
      gauze.scale.setScalar(w > 0.05 ? 1 : 0);
      // 上を向いて目を閉じる（目を横線に）
      const u = sstep(T.up, T.upEnd, t);
      if (u > 0) {
        for (const f of [doc, ast]) { f.head.rotation.x = lerp(f.head.rotation.x, -0.55, u); f.eyes.forEach(e => e.scale.set(lerp(1.1, 1.5, u), lerp(0.75, 0.12, u), 1)); }
        ast.head.rotation.y = lerp(-0.2, 0, u);
      }
    }
    // ひっくり返し中は執刀医の目が大きく
    if (kind === 'flip' || kind === 'face') doc.eyes.forEach(e => e.scale.set(1.3, kind === 'face' ? 0.35 : 1.2, 1));
    if (kind === 'pair2') { doc.eyes.forEach(e => e.scale.set(1.6, 1.6, 1)); ast.eyes.forEach(e => e.scale.set(1.5, 1.5, 1)); }
    sweat.forEach(s => s.scale.setScalar(t >= 2.2 && t < T.wipe + 0.6 ? 1 : 0));
    // 3回目に入った後、USB は差したまま（上を向く場面も）
    if (!closeup && t >= T.inserted) { usb.g.position.set(PORT_X + 0.15, PY, PORT_Z); usb.g.rotation.set(0, 0, 0); usb.roll.rotation.x = 0; }
  }
  function camera(t) {
    const [a, b, kind] = shotAt(t), k = sstep(a, b, t);
    const set = (p, look, push, fov = 42) => { cam.fov = fov; cam.updateProjectionMatrix(); const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    // 当たった直後と警告中の揺れ（1秒に12回）
    const hitSh = Math.max(Math.exp(-(t - T.hit1) * 6) * (t >= T.hit1 ? 1 : 0), Math.exp(-(t - T.hit2) * 6) * (t >= T.hit2 ? 1 : 0));
    const sh = V3(Math.sin(TAU * 12 * t), Math.sin(TAU * 12 * t + 1.7), 0);
    if (kind === 'title') set(V3(-0.6, 3.7, 12.0), V3(-0.55, 2.4, 0), 0.8);
    else if (kind === 'wide') set(V3(0.6, 3.4, 10.2), V3(-0.3, 2.3, 0), 0.6);
    else if (kind === 'pair') set(V3(0.6, 3.0, 6.6), V3(-1.4, 2.0, 0.1), 0.4);
    else if (kind === 'insert') { set(V3(PORT_X - 0.6, PY + 0.55, PORT_Z + 1.2), V3(PORT_X - 0.15, PY + 0.02, PORT_Z), 0.1, 36); cam.position.addScaledVector(sh, 0.012 * hitSh); }
    else if (kind === 'face') set(V3(0.2, 2.9, 4.3), V3(-1.7, 2.3, 0.5), 0.25);
    else if (kind === 'flip') set(V3(PORT_X - 0.04, PY + 0.025, PORT_Z + 0.13), V3(PORT_X - 0.4, PY, PORT_Z), 0.03, 40);
    else if (kind === 'pair2') { set(V3(0.9, 3.1, 7.0), V3(-1.3, 2.1, 0), 0.5); cam.position.addScaledVector(sh, 0.03); }
    else if (kind === 'up') set(V3(0.2, 1.8, 7.2), V3(-0.7, 3.5, 0), 0.4, 56);
    else set(V3(LAP_X + 0.2, PY + 0.75, 2.3), V3(LAP_X + 0.2, PY + 0.45, -0.6), 0.6, 40);
  }
  function update(t) {
    const kind = shotAt(t)[2];
    people(t, kind);
    // パソコンの画面：差さったら光る。通知が出る
    const on = t >= T.inserted;
    lap.scrM.map = on ? lap.texOn : lap.texOff;
    lap.scrM.color.setScalar(on ? lerp(2.2, 1.15, sstep(T.inserted, T.inserted + 0.5, t)) : 1);
    const nt = t - T.notify;
    lap.toast.scale.setScalar(nt < 0 ? 0 : Math.min(1, nt / 0.12) * (1 + 0.15 * Math.exp(-nt * 10)));
    // 無影灯：上を向くと明るくなる
    const br = sstep(T.up, T.upEnd + 0.2, t);
    lamp.discM.color.setHex(0xfff6e0).multiplyScalar(lerp(0.9, 1.35, br));
    lamp.bulbM.color.setScalar(lerp(1.6, 2.3, br));
    spot.intensity = lerp(12, 22, br);
    ecgTexNeedsUpdate();
    camera(t);
  }
  const ecgTexNeedsUpdate = () => { ecgTex.needsUpdate = true; };
  const anchors = {
    doc: () => doc.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)),
    ast: () => ast.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)),
  };
  const samples = t => { const k = shotAt(t)[2]; return k === 'insert' || k === 'flip' ? 8 : k === 'pair' || k === 'pair2' ? 8 : 4; };
  const bloom = t => lerp(0.3, 0.5, sstep(T.up, T.upEnd, t) * (t < T.notify - 0.3 ? 1 : 0));
  return { scene, cam, update, samples, bloom, anchors };
}

// ============ 自前の文字（吹き出し、心電図の表示、最後のぶつ切り） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText(ecg) {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = 'opacity:0;will-change:transform;' + css; root.appendChild(e); return e; };
  const bub = 'white-space:normal;width:max-content;max-width:840px;font-size:64px;line-height:1.25;background:#fff;color:#111;-webkit-text-stroke:0;padding:12px 36px 16px;border-radius:40px;border:7px solid #111;transform-origin:50% 100%;';
  const docB = mk(bub), astB = mk(bub + 'background:#ffe9f2;');
  for (const e of [docB, astB]) { const tail = document.createElement('div'); tail.style.cssText = 'position:absolute;left:50%;bottom:-30px;margin-left:-18px;border:18px solid transparent;border-top:26px solid #111;'; e.appendChild(tail); e.txt = document.createElement('span'); e.insertBefore(e.txt, tail); }
  // 心電図：題名のあと、上部に置く
  const hud = mk('left:90px;top:168px;width:900px;height:300px;border:6px solid #111;border-radius:14px;overflow:hidden;padding:0;');
  hud.appendChild(ecg.canvas); ecg.canvas.style.display = 'block';
  const black = mk('left:0;top:0;width:1080px;height:1920px;background:#000;');
  return function draw(t, sc) {
    const pop = tau => 1 + 0.3 * Math.exp(-tau * 16);
    const place = (el, list, anchor) => {
      const d = pick(list, t); el.style.opacity = d ? 1 : 0; if (!d) return;
      el.txt.textContent = d[2];
      const p = anchor().project(sc.cam), h = el.offsetHeight + 30;
      el.style.left = clamp((p.x + 1) / 2 * W, 330, 750) + 'px';
      el.style.top = clamp((1 - p.y) / 2 * H, 500 + h, 1250) + 'px';
      el.style.transform = `translate(-50%,-100%) scale(${pop(t - d[0])})`;
    };
    place(docB, TL.DOC, sc.anchors.doc); place(astB, TL.AST, sc.anchors.ast);
    hud.style.opacity = t >= T.open && t < T.cut ? 1 : 0;
    black.style.opacity = t >= T.cut ? 1 : 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), ecg = makeECG(), or = buildOR(stage, ecg), text = createText(ecg);
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    ecg.draw(t);
    stage.draw(or, t, FPS);
    ui.title(t, '【緊迫】<br><b>USBを挿す</b><br>手術', { to: T.title });
    ui.header(t, '【緊迫】USBを挿す手術', { from: T.header, to: T.headerEnd });
    text(t, or);
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, T.open, { pre: 0.05, post: 0.15 });
  }
  return { frame };
}
