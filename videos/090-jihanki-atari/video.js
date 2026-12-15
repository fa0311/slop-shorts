// 090 自販機の当たりが止まらない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '自販機の当たりが止まらない', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, SPINS, WIN, SLOW, EMIT, ARMS, ROLL } = TL;

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const CAN_COLS = [0xe5484d, 0x2f7df6, 0x22c55e, 0xffcc00, 0xff8a00, 0xa855f7, 0xff4fa3, 0x00c2d1];
const CAN_R = 0.065, CAN_L = 0.22;
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();
const AX_Y = V3(0, 1, 0), AX_Z = V3(0, 0, 1), AX_X = V3(1, 0, 0);
// 寝かせた缶の向き：yaw ψ で軸の向き、roll で軸まわりの回転、tilt で起き上がり
function canQuat(out, yaw, roll, tilt = 0) {
  out.setFromAxisAngle(AX_Y, yaw);
  qA.setFromAxisAngle(AX_Z, Math.PI / 2 + tilt); out.multiply(qA);
  qB.setFromAxisAngle(AX_Y, roll); return out.multiply(qB);
}

// 缶の胴の絵：白い帯と波。色は instance の色で塗る
const canTex = () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#9a9a9a'; g.fillRect(0, h * 0.08, w, h * 0.06); g.fillRect(0, h * 0.86, w, h * 0.06);
  g.fillStyle = '#e8e8e8'; g.beginPath(); g.moveTo(0, h * 0.62);
  for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.55 + Math.sin(x / w * TAU * 2) * h * 0.08);
  g.lineTo(w, h * 0.7); g.lineTo(0, h * 0.7); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w * 0.25, h * 0.36, h * 0.13, 0, TAU); g.arc(w * 0.75, h * 0.36, h * 0.13, 0, TAU); g.fill();
});
// 缶の群れ（胴は色、ふたは銀）。set(i, 位置, 向き, 拡大率) のあと flush()
function makeCans(n, seed, scale = 1) {
  const g = new THREE.Group(), tex = canTex();
  const body = new THREE.InstancedMesh(new THREE.CylinderGeometry(CAN_R * scale, CAN_R * scale, CAN_L * scale, 14, 1, true),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.28, metalness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.05 }), n);
  const lid = new THREE.InstancedMesh(new THREE.CylinderGeometry(CAN_R * scale * 0.93, CAN_R * scale * 0.93, CAN_L * scale * 1.04, 14), M(0xd6dbe2, { roughness: 0.25, metalness: 0.9 }), n);
  const r = rng(seed), c = new THREE.Color();
  const cols = [];
  for (let i = 0; i < n; i++) { const k = Math.floor(r() * CAN_COLS.length); cols.push(k); body.setColorAt(i, c.setHex(CAN_COLS[k])); }
  for (const m of [body, lid]) { m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; g.add(m); }
  const B = new THREE.Matrix4(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    g, body, cols,
    setColor(i, k) { body.setColorAt(i, c.setHex(CAN_COLS[k])); },
    set(i, pos, q, s = 1) { B.compose(pos, q, S.set(s, s, s)); body.setMatrixAt(i, B); lid.setMatrixAt(i, B); },
    hide(i) { body.setMatrixAt(i, Z); lid.setMatrixAt(i, Z); },
    flush() { body.instanceMatrix.needsUpdate = lid.instanceMatrix.needsUpdate = true; if (body.instanceColor) body.instanceColor.needsUpdate = true; },
  };
}

// リールの絵：0〜9 を縦に並べた帯
const reelCanvas = (() => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 1280; const g = c.getContext('2d');
  g.fillStyle = '#120a02'; g.fillRect(0, 0, 128, 1280);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 118px "Noto Sans CJK JP"'; g.fillStyle = '#ffd23f';
  for (let d = 0; d < 10; d++) g.fillText(String(d), 64, d * 128 + 70);
  return c;
})();
const REEL_REP = 0.12;
function reelTex() {
  const t = new THREE.CanvasTexture(reelCanvas); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, REEL_REP); return t;
}
// p は連続した数字（7.0 なら 7 がちょうど真ん中）
const setReel = (tex, p) => { tex.offset.y = 1 - (p + 0.5) / 10 - REEL_REP / 2; };

// ===== リールの位置（時刻 t だけで決まる） =====
const after = (x) => 0.2 * Math.exp(-x * 14) * Math.sin(x * 38);   // 止まったあとの小さな揺れ
function spinTo(p0, target, s, stop, t, ease) {
  if (t < s) return p0;
  if (t >= stop) return target + after(t - stop);
  const dist = ((target - p0) % 10 + 10) % 10 + 10 * Math.max(1, Math.round(16 * (stop - s) / 10));
  const x = (t - s) / (stop - s);
  return p0 + dist * (ease ? 1 - (1 - x) ** 3 : x);
}
function reelPos(d, t) {
  let p = 0;
  if (t < T.back) {
    for (const sp of SPINS) {
      if (t < sp.s) return p;
      const st = TL.reelStop(sp, d);
      if (t < st) return spinTo(p, 7, sp.s, st, t, false);
      p = 7; if (t < sp.e + 0.25 && t >= st) return 7 + after(t - st);
    }
    return 7;
  }
  // 戻った場面：ゆっくり回って 7・7・7・6
  const target = d === 3 ? 6 : 7, st = SLOW.stops[d];
  if (t < T.respin) {
    if (t < SLOW.s) return 7;
    if (t < st) return 7 + TL.slowAdv(d, (t - SLOW.s) / (st - SLOW.s));
    return target + after(t - st);
  }
  const u = t - T.respin - d * 0.06; if (u < 0) return target;
  return target + 14 * u * clamp(u / 0.5) ** 1;
}
const spinning = t => {
  if (t >= T.respin) return true;
  if (t >= SLOW.s && t < SLOW.stops[3]) return true;
  if (t >= T.back) return false;
  return SPINS.some(sp => t >= sp.s && t < sp.e);
};
// そろった直後の光（0〜1）。当たり20回から上空の場面までは光りっぱなし
const winGlow = t => {
  if (t >= T.hold && t < T.back) return 1;
  let g = 0; for (const w of WIN) { const x = t - w; if (x >= 0 && x < 0.45) g = Math.max(g, 1 - x / 0.45); }
  return g;
};

// ===== 自販機 =====
function makeMachine() {
  const g = new THREE.Group();
  const red = M(0xd7263d, { roughness: 0.4, metalness: 0.15 }), dark = M(0x1c1d22, { roughness: 0.5 }), grey = M(0x9aa0a8, { roughness: 0.4, metalness: 0.5 });
  const box = (w, h, d, x, y, z, m) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  box(2.2, 3.4, 1.1, 0, 1.7, 0, red);
  box(2.24, 0.12, 1.14, 0, 0.06, 0, dark);
  // 上の光る帯
  const band = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.2), glowM(0x7fd6ff, 1.5)); band.position.set(0, 3.25, 0.551); g.add(band);
  // 小窓（黒い板とリール4つ、すき間に黒い仕切り）
  box(2.02, 0.64, 0.05, 0, 2.83, 0.56, dark);
  const reels = [-0.69, -0.23, 0.23, 0.69].map(x => {
    const tex = reelTex(), m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.4, 1.4, 1.4) }));
    m.position.set(x, 2.83, 0.588); g.add(m); return { tex, m };
  });
  // リールの上下を暗くして筒に見せる
  const shadeT = canvasTex(8, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.25, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.9)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  for (const r of reels) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), new THREE.MeshBasicMaterial({ map: shadeT, transparent: true, depthWrite: false })); s.position.copy(r.m.position).add(V3(0, 0, 0.002)); g.add(s); }
  // まわりの電球 22個（上8・下8・左右3）
  const bulbs = [], bulbGeo = new THREE.SphereGeometry(0.04, 12, 8);
  const addBulb = (x, y) => { const m = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(x, y, 0.6); g.add(m); bulbs.push(m); };
  for (let i = 0; i < 8; i++) addBulb(-0.91 + i * 0.26, 3.12);
  for (let i = 0; i < 3; i++) addBulb(0.97, 2.98 - i * 0.15);
  for (let i = 0; i < 8; i++) addBulb(0.91 - i * 0.26, 2.54);
  for (let i = 0; i < 3; i++) addBulb(-0.97, 2.68 + i * 0.15);
  // 見本の窓：白く光る奥板、見本の缶 2段×5、ボタン
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.1), glowM(0xf4f8ff, 0.85)); back.position.set(0, 1.9, 0.552); g.add(back);
  const sampTex = canTex();
  [2.2, 1.62].forEach((y, row) => {
    for (let i = 0; i < 5; i++) {
      const col = CAN_COLS[(i + row * 3) % CAN_COLS.length];
      const c = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 20), new THREE.MeshStandardMaterial({ color: col, map: sampTex, roughness: 0.3, metalness: 0.3 }), false);
      c.position.set(-0.8 + i * 0.4, y, 0.65); g.add(c);
      const bt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), glowM(row ? 0x3dff6a : 0x5ab0ff, 1.5)); bt.position.set(-0.8 + i * 0.4, y - 0.29, 0.6); g.add(bt);
    }
  });
  // 窓の枠
  box(2.04, 0.05, 0.08, 0, 2.46, 0.57, grey); box(2.04, 0.05, 0.08, 0, 1.34, 0.57, grey); box(2.04, 0.05, 0.08, 0, 1.9, 0.57, grey);
  // 硬貨の口とお札の口
  box(0.42, 0.5, 0.04, 0.76, 0.86, 0.57, grey);
  box(0.06, 0.16, 0.05, 0.68, 1.0, 0.58, dark); box(0.26, 0.05, 0.05, 0.78, 0.78, 0.58, dark);
  const coinLamp = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.07), glowM(0xff3b30, 1.6)); coinLamp.position.set(0.8, 1.04, 0.595); g.add(coinLamp);
  // 取り出し口：灰の枠、黒い穴、半透明のふた
  box(1.22, 0.52, 0.06, -0.27, 0.82, 0.56, grey);
  box(1.1, 0.42, 0.07, -0.27, 0.82, 0.565, M(0x050506, { roughness: 0.9 }));
  const flap = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.42), new THREE.MeshStandardMaterial({ color: 0x444a55, transparent: true, opacity: 0.55, roughness: 0.2 }));
  flap.position.set(-0.27, 0.82, 0.61); g.add(flap);
  return { g, reels, bulbs, flap };
}
const BULB_COLS = [0xff3b30, 0xffcc00, 0x34c759, 0x00c7ff, 0xaf52de, 0xff2d92].map(c => new THREE.Color(c));
const cTmp = new THREE.Color();
function updMachine(mc, t) {
  mc.reels.forEach((r, d) => setReel(r.tex, reelPos(d, t)));
  const wg = winGlow(t), sp = spinning(t), lost = t >= T.lose && t < T.respin;
  const hold = t >= T.hold && t < T.back;
  mc.reels.forEach(r => r.m.material.color.setScalar(lost ? 1.0 : 1.3 + 1.6 * wg));
  mc.bulbs.forEach((b, i) => {
    let k = 0.22, col = BULB_COLS[i % 6];
    if (hold) { col = BULB_COLS[(i + Math.floor(t * 14)) % 6]; k = (i + Math.floor(t * 14)) % 3 ? 2.2 : 0.5; }
    else if (wg > 0) k = Math.floor(t * 10) % 2 ? 2.6 : 0.8;
    else if (sp || t < SPINS[0].s) k = (i + Math.floor(t * 18)) % 4 === 0 ? 2.4 : 0.3;
    if (lost) k = 0.12;
    b.material.color.copy(col).multiplyScalar(k);
  });
  // ふたは缶が出るたびに開く
  let open = 0; for (const e of EMIT) { const x = t - e; if (x > -0.05 && x < 0.25) { open = 1; break; } }
  if (t >= T.last - 0.05 && t < T.last + 0.3) open = 1;
  mc.flap.rotation.x = -0.9 * open; mc.flap.position.y = 0.82 + 0.17 * open; mc.flap.position.z = 0.61 + 0.18 * open;
}

// ===== 背景（夜道） =====
function nightSet(scene, { w = 40, d = 30 } = {}) {
  scene.background = new THREE.Color(0x0a1030);
  scene.add(makeStars(500, 3, 120));
  const road = mesh(new THREE.PlaneGeometry(w, d), M(0x2a2d33, { roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.z = d / 2 - 3; road.receiveShadow = true; scene.add(road);
  // 歩道の縁と白線
  const walk = mesh(new THREE.BoxGeometry(w, 0.12, 2.2), M(0x6a6e78, { roughness: 0.9 }), false); walk.position.set(0, 0.06, -0.4); walk.receiveShadow = true; scene.add(walk);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.12), new THREE.MeshBasicMaterial({ color: 0xbfc4cc })); line.rotation.x = -Math.PI / 2; line.position.set(0, 0.01, 1.1); scene.add(line);
  // ブロック塀と奥の家
  const blockT = canvasTex(128, 64, (g, W2, H2) => { g.fillStyle = '#7d7f86'; g.fillRect(0, 0, W2, H2); g.strokeStyle = '#5c5e64'; g.lineWidth = 3; for (let y = 0; y <= H2; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W2, y); g.stroke(); } for (let y = 0; y < H2; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < W2; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }, [16, 3]);
  const wall = mesh(new THREE.BoxGeometry(w, 2.0, 0.3), M(0xffffff, { map: blockT, roughness: 0.95 })); wall.position.set(0, 1.0, -1.6); scene.add(wall);
  const winT = canvasTex(256, 128, (g, W2, H2) => { g.fillStyle = '#2a2f3d'; g.fillRect(0, 0, W2, H2); [[30, 30, '#ffd98a'], [150, 30, '#3a4050'], [30, 80, '#3a4050'], [150, 80, '#ffe9b0']].forEach(([x, y, c]) => { g.fillStyle = c; g.fillRect(x, y, 70, 36); }); }, [2, 3]);
  for (const [x, h] of [[-6, 6], [1.5, 7.5], [8, 6.5]]) {
    const hs = mesh(new THREE.BoxGeometry(6, h, 4), new THREE.MeshStandardMaterial({ color: 0xffffff, map: winT, emissive: 0xffffff, emissiveMap: winT, emissiveIntensity: 0.22, roughness: 0.9 }), false);
    hs.position.set(x, h / 2, -5); scene.add(hs);
    const roof = mesh(new THREE.ConeGeometry(4.4, 1.8, 4), M(0x22252e), false); roof.rotation.y = Math.PI / 4; roof.position.set(x, h + 0.9, -5); roof.scale.z = 0.7; scene.add(roof);
  }
  // 街灯
  const pole = mesh(new THREE.CylinderGeometry(0.07, 0.09, 5.5, 12), M(0x555a66, { metalness: 0.6, roughness: 0.4 })); pole.position.set(-2.6, 2.75, -0.6); scene.add(pole);
  const arm = mesh(new THREE.BoxGeometry(1.0, 0.07, 0.07), M(0x555a66)); arm.position.set(-2.15, 5.45, -0.6); scene.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.25), glowM(0xffe2a8, 2.2)); head.position.set(-1.75, 5.38, -0.6); scene.add(head);
  const spot = new THREE.SpotLight(0xffd9a0, 35, 16, 0.75, 0.6, 1.6); spot.position.set(-1.75, 5.3, -0.6); spot.target.position.set(-0.3, 0, 1.6); scene.add(spot, spot.target);
}

// 缶の山の形：m 本目までで、中心 (MC) から半径 R・高さ H の円すい
const MC = V3(-0.15, 0, 2.15);
const moundSize = f => ({ R: 0.7 + 2.6 * Math.cbrt(f), H: 0.12 + 1.08 * Math.cbrt(f) });
const moundH = (f, x, z) => { const { R, H } = moundSize(f); return H * Math.max(0, 1 - Math.hypot(x - MC.x, z - MC.z) / R); };

// ===== 場面1・3: 自販機の前 =====
function buildMain(stage) {
  const scene = new THREE.Scene();
  lights(scene, stage, { amb: 0.32, sun: 0.45, pos: [-4, 10, 6], range: 7, env: 0.55 });
  nightSet(scene);
  const mc = makeMachine(); scene.add(mc.g);
  const glow = new THREE.PointLight(0xe6f2ff, 5, 9, 1.6); glow.position.set(0, 2.0, 1.6); scene.add(glow);
  const winL = new THREE.PointLight(0xffd23f, 0, 6, 1.6); winL.position.set(0, 2.9, 1.4); scene.add(winL);
  // 人物
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(1.3, 0, 1.3); scene.add(hero.g);
  // 山の下地（すき間から下が見えないように）
  const under = mesh(new THREE.ConeGeometry(1, 1, 48, 1, true), M(0x2b1f33, { roughness: 0.8 }), false); under.position.copy(MC); scene.add(under);

  // 缶の表
  const N = EMIT.length + 1, cans = makeCans(N, 90); scene.add(cans.g);
  const r = rng(901), Mtot = N - 1 - ARMS - ROLL, list = [];
  for (let i = 0; i < N; i++) {
    const e = i < EMIT.length ? EMIT[i] : T.last;
    const mouth = V3(-0.27 + (r() - 0.5) * 0.85, 0.85, 0.62);
    const c = { i, e, mouth, yaw: r() * TAU, w1: (r() - 0.5) * 18, w2: (r() - 0.5) * 30, roll0: r() * TAU };
    if (i < ARMS) { c.kind = 'arm'; c.fly = 0.34; }
    else if (i === N - 1) {
      c.kind = 'last'; c.mouth = V3(-0.2, 0.86, 0.6); c.fly = 0.32;
      c.L = V3(-0.2, 0, 1.05); c.L.y = moundH(1, c.L.x, c.L.z) + CAN_R; c.L2 = V3(-0.05, 0, 1.25); c.L2.y = moundH(1, c.L2.x, c.L2.z) + CAN_R; c.yaw = 0.2;
    } else if (i < ARMS + ROLL) {
      c.kind = 'roll';
      const th = (r() - 0.5) * 2.7, dir = V3(Math.sin(th), 0, Math.cos(th));
      c.L = c.mouth.clone().add(dir.clone().multiplyScalar(0.7 + 0.3 * r())); c.L.y = CAN_R;
      c.L2 = V3(-0.2, CAN_R, 0.7).add(dir.clone().multiplyScalar(1.3 + 2.6 * r()));
      c.fly = 0.3; c.rollDur = 0.7 + 0.4 * r(); c.yaw = th;
    } else {
      c.kind = 'mound';
      const m = i - ARMS - ROLL, f = (m + 1) / Mtot, { R } = moundSize(f);
      const th = r() * TAU, rho = R * Math.sqrt(r());
      let x = MC.x + rho * Math.sin(th), z = MC.z + rho * Math.cos(th);
      if (z < 0.66) z = 0.66 + (0.66 - z) * 0.4;
      c.L = V3(x, moundH(f, x, z) + CAN_R * (0.6 + 0.8 * r()), z); c.tilt = (r() - 0.5) * 0.9;
      c.fly = 0.22 + 0.11 * Math.hypot(x - c.mouth.x, z - c.mouth.z); c.f = f;
    }
    list.push(c);
  }
  const moundCans = list.filter(c => c.kind === 'mound');
  // 腕の中の位置（人物の内側の座標）
  const slot = k => V3(k % 2 ? 0.12 : -0.12, 1.2 + Math.floor(k / 2) * 0.135, 0.66);
  const P = V3(), WP = V3(), q = new THREE.Quaternion(), hq = new THREE.Quaternion();
  const fall = (c, t, to, arc) => { const k = clamp((t - c.e) / c.fly); P.lerpVectors(c.mouth, to, k); P.y += 4 * arc * k * (1 - k); return k; };

  function update(t) {
    updMachine(mc, t);
    const wg = winGlow(t);
    winL.intensity = 4 * wg;
    glow.intensity = t >= T.lose && t < T.respin ? 3.5 : 5;
    // 人物：向き、腕、表情
    const turn = sstep(T.turn, T.turn + 0.3, t);
    hero.g.rotation.y = lerp(Math.PI - 0.25, TAU - 0.5, turn);
    const press = Math.max(bump(t, T.coin, 0.12), bump(t, T.press, 0.12));
    const hug = sstep(0.5, 0.8, t);
    hero.armR.rotation.x = lerp(-1.25 * press, -1.1, hug); hero.armL.rotation.x = -1.1 * hug;
    hero.armR.rotation.z = -0.35 * hug; hero.armL.rotation.z = 0.35 * hug;
    const n = TL.winsAt(t), lost = t >= T.lose;
    const sup = lost ? 0 : sstep(WIN[1], WIN[2], t);
    hero.eyes.forEach(e => e.scale.set(1 + 0.6 * sup, lost ? 0.25 : 1 + 0.6 * sup, 1));
    hero.mouth.scale.set(1 + 0.4 * sup, 0.5 + 1.6 * sup + 0.3 * Math.sin(t * 9) * sup, 0.4);
    hero.head.rotation.x = n >= 6 && !lost ? -0.12 : 0;
    // 跳ねる（当たりのたびに少し）
    let hop = 0; for (const w of WIN.slice(0, 6)) { const x = t - w; if (x >= 0 && x < 0.3) hop = Math.max(hop, Math.sin(Math.PI * x / 0.3)); }
    hero.g.position.y = 0.12 * hop;
    hero.g.updateMatrixWorld(true); hero.inner.getWorldQuaternion(hq);
    // 山の大きさ
    let landed = 0; for (const c of moundCans) if (t >= c.e + c.fly) landed = c.f;
    const { R, H } = moundSize(landed);
    under.scale.set(R * 0.93, H * 0.93, R * 0.93); under.position.y = H * 0.93 / 2; under.visible = landed > 0.02;
    // 缶
    for (const c of list) {
      if (t < c.e) { cans.hide(c.i); continue; }
      const tau = t - c.e;
      if (c.kind === 'arm') {
        hero.inner.localToWorld(WP.copy(slot(c.i)));
        const k = fall(c, t, WP, 0.55);
        if (k < 1) { canQuat(q, c.yaw + c.w1 * (1 - k), c.w2 * (1 - k)); } else { q.copy(hq).multiply(qC.setFromAxisAngle(AX_Z, Math.PI / 2)); }
        cans.set(c.i, P, q); continue;
      }
      if (c.kind === 'roll' || c.kind === 'last') {
        const arc = c.kind === 'last' ? 0.06 : 0.3;
        const k = fall(c, t, c.L, arc);
        if (k < 1) canQuat(q, c.yaw, c.roll0 + c.w2 * (1 - k), c.w1 * 0.1 * (1 - k));
        else {
          const rd = c.kind === 'last' ? 0.5 : c.rollDur, x = clamp((tau - c.fly) / rd), e = 1 - (1 - x) ** 2;
          P.lerpVectors(c.L, c.L2, e);
          canQuat(q, c.yaw, c.roll0 + e * c.L.distanceTo(c.L2) / CAN_R);
        }
        cans.set(c.i, P, q); continue;
      }
      const k = fall(c, t, c.L, 0.45);
      canQuat(q, c.yaw + c.w1 * 0.1 * (1 - k), c.roll0 + c.w2 * (1 - k), c.tilt * k);
      cans.set(c.i, P, q);
    }
    cans.flush();
    // カメラ
    const wide = [V3(0.5, 2.0, 8.2), V3(0.45, 1.85, 0)];
    const close = [V3(0, 2.7, 6.2), V3(0, 2.55, 0)];
    const far = [V3(0.6, 4.2, 12.6), V3(0.4, 1.5, 1.4)];
    let c = 0;
    if (t >= SPINS[0].s && t < WIN[0] + 0.2) c = 1;
    for (const k of [1, 2]) c = Math.max(c, sstep(SPINS[k].s - 0.05, SPINS[k].s + 0.25, t) * (1 - sstep(WIN[k] + 0.12, WIN[k] + 0.45, t)));
    if (t >= T.back) c = t < 18.95 ? 1 : 1 - sstep(18.95, 19.35, t);
    const pf = t >= T.back ? 0 : sstep(5.3, 11.6, t);
    const pos = V3().lerpVectors(wide[0], close[0], c).lerp(far[0], pf), look = V3().lerpVectors(wide[1], close[1], c).lerp(far[1], pf);
    pos.z -= t < SPINS[0].s ? 0.5 * t / SPINS[0].s : 0;
    if (t >= T.hold && t < T.back) pos.x += 1.2 * sstep(T.hold, T.aerial, t);
    if (t >= T.back && t < 18.95) pos.z -= 0.4 * sstep(T.back, 18.9, t);
    if (t >= 19.35) pos.z -= 0.25 * sstep(19.35, TL.DUR, t);
    // 当たりのたびの小さな揺れ（12回/秒）
    const sh = 0.04 * wg * (t < T.back ? 1 : 0);
    cam.position.copy(pos).add(V3(sh * Math.sin(TAU * 12 * t), sh * Math.cos(TAU * 12 * t + 1), 0)); cam.lookAt(look);
  }
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 300);
  return { scene, cam, update, samples: t => (t > 6 && t < T.back ? 12 : 8), bloom: t => 0.22 + 0.18 * winGlow(t), anchors: {} };
}

// ===== 場面2: 上空から見た坂道と缶の川 =====
const hz = z => -0.18 * clamp(z - 4, 0, 52);
const LS = 62, LP = 100;
function buildAerial(stage) {
  const scene = new THREE.Scene();
  lights(scene, stage, { amb: 0.38, sun: 0.5, pos: [-20, 40, 30], range: 50, env: 0.6 });
  scene.background = new THREE.Color(0x0a1030); scene.add(makeStars(800, 5, 300));
  // 地面（坂）：z に沿って曲げた板
  const bend = (geo) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + hz(p.getZ(i))); geo.computeVertexNormals(); return geo; };
  const flat = (w, d, x, z, segZ = 80) => { const g = new THREE.PlaneGeometry(w, d, 1, segZ); g.rotateX(-Math.PI / 2); g.translate(x, 0, z); return bend(g); };
  const ground = mesh(flat(80, 110, 0, 35, 110), M(0x1b2a22, { roughness: 1 }), false); ground.receiveShadow = true; scene.add(ground);
  const road = mesh(flat(6.4, 66, 0, 30, 90), M(0x34373f, { roughness: 0.9 }), false); road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  const cross = mesh(flat(80, 7, 0, LS), M(0x34373f, { roughness: 0.9 }), false); cross.position.y = 0.025; scene.add(cross);
  // 白線（横断歩道）
  for (let i = 0; i < 7; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2), new THREE.MeshBasicMaterial({ color: 0xd8dce4 })); s.rotation.x = -Math.PI / 2; s.position.set(-2.4 + i * 0.8, hz(57.5) + 0.04, 57.5); scene.add(s); }
  // 家と街灯
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#2a2f3d'; g.fillRect(0, 0, w, h); const rr = rng(5); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = rr() < 0.5 ? '#ffd98a' : '#394052'; g.fillRect(8 + i * 30, 8 + j * 30, 20, 18); } });
  const houseM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: winT, emissive: 0xffffff, emissiveMap: winT, emissiveIntensity: 0.8, roughness: 0.9 });
  const roofCols = [0x8a2d2d, 0x2d4a8a, 0x3a3a42, 0x5a3b26].map(c => M(c, { roughness: 0.8 }));
  const r = rng(31);
  for (let z = 4; z < 100; z += 6.5) for (const sd of [-1, 1]) {
    if (Math.abs(z - LS) < 6) continue;
    const w = 4 + r() * 1.5, h = 3 + r() * 3, x = sd * (6 + r() * 1.5 + w / 2), y0 = hz(z);
    const b = mesh(new THREE.BoxGeometry(w, h, 4.5), houseM); b.position.set(x, y0 + h / 2, z); scene.add(b);
    const rf = mesh(new THREE.ConeGeometry(w * 0.75, 1.6, 4), roofCols[Math.floor(r() * 4)]); rf.rotation.y = Math.PI / 4; rf.position.set(x, y0 + h + 0.8, z); scene.add(rf);
  }
  // 交差点の向こう側の家並み
  for (let x = -38; x < 40; x += 7) { if (Math.abs(x) < 5) continue; const h = 3 + r() * 3, y0 = hz(70); const b = mesh(new THREE.BoxGeometry(5, h, 5), houseM); b.position.set(x, y0 + h / 2, 70); scene.add(b); }
  for (let z = 6; z < 60; z += 9) {
    const sd = (Math.round(z / 9) % 2) ? 1 : -1, y0 = hz(z);
    const pole = mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 8), M(0x555a66)); pole.position.set(sd * 3.7, y0 + 2.5, z); scene.add(pole);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.3), glowM(0xffe2a8, 2.4)); hd.position.set(sd * 3.2, y0 + 5, z); scene.add(hd);
    const pl = new THREE.PointLight(0xffd9a0, 40, 12, 1.5); pl.position.set(sd * 3.0, y0 + 4.6, z); scene.add(pl);
  }
  // 自販機と缶の山と人物（坂の上）
  const mc = makeMachine(); scene.add(mc.g);
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.set(1.05, 0, 1.25); hero.g.rotation.y = -0.5; hero.armR.rotation.x = hero.armL.rotation.x = -1.1; scene.add(hero.g);
  const NM = 2500, mound = makeCans(NM, 77), rm = rng(78), q = new THREE.Quaternion();
  for (let i = 0; i < NM; i++) {
    const f = 0.6 + 0.4 * (i + 1) / NM, { R } = moundSize(f), th = rm() * TAU, rho = R * Math.sqrt(rm());
    let x = MC.x + rho * Math.sin(th), z = MC.z + rho * Math.cos(th); if (z < 0.66) z = 0.66 + (0.66 - z) * 0.4;
    mound.set(i, V3(x, moundH(f, x, z) + CAN_R, z), canQuat(q, rm() * TAU, rm() * TAU, (rm() - 0.5) * 0.9));
  }
  mound.flush(); scene.add(mound.g);
  const under = mesh(new THREE.ConeGeometry(1, 1, 48, 1, true), M(0x2b1f33)); const ms = moundSize(1); under.scale.set(ms.R * 0.93, ms.H * 0.93, ms.R * 0.93); under.position.set(MC.x, ms.H * 0.93 / 2, MC.z); scene.add(under);
  // 缶の川（缶は 1.7倍で描く）
  const NR = 18000, SC = 1.7, river = makeCans(NR, 55, SC), rr = rng(56), cs = [];
  for (let j = 0; j < NR; j++) {
    const u = rr() * 2 - 1, band = Math.min(5, Math.floor((u + 1) / 2 * 6));
    const col = rr() < 0.75 ? [0, 4, 3, 2, 1, 5][band] : Math.floor(rr() * 8);
    river.setColor(j, col);
    cs.push({ u, ph: rr() * LP, v: 15 + 6 * rr(), lay: rr() * 0.32, side: rr() < 0.5 ? -1 : 1, roll: rr() * TAU, tilt: (rr() - 0.5) * 0.5 });
  }
  river.flush(); scene.add(river.g);
  const P = V3();
  function update(t) {
    updMachine(mc, t);
    const tau = t - T.aerial, front = 6 + 27 * tau;
    for (let j = 0; j < NR; j++) {
      const c = cs[j], s = (c.ph + c.v * tau) % LP;
      if (s > front) { river.hide(j); continue; }
      let x, z, yaw;
      if (s < LS) { x = c.u * 2.7; z = Math.max(2.5, s); yaw = 0; }
      else { const qd = s - LS, k = Math.min(1, qd / 4); x = c.side * qd + c.u * 2.7 * (1 - k); z = LS + c.u * 3.0 * k; yaw = Math.PI / 2 * k; }
      P.set(x, hz(z) + CAN_R * SC + c.lay, z);
      river.set(j, P, canQuat(q, yaw, c.roll + s / (CAN_R * SC), c.tilt));
    }
    river.flush();
    const k = sstep(T.aerial, T.back, t);
    const lz = lerp(2, 58, k);
    cam.position.set(lerp(-1.0, 1.0, k), hz(lz) + lerp(13, 17, k), lz - lerp(8, 11, k)); cam.lookAt(0, hz(lz + 5), lz + 5);
  }
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 400);
  return { scene, cam, update, samples: () => 12, bloom: () => 0.4, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), air = buildAerial(stage);
  function frame(t) {
    stage.draw(t >= T.aerial && t < T.back ? air : main, t, FPS);
    ui.title(t, '自販機の<b>当たり</b>が<br>止まらない');
    ui.header(t, '自販機の当たりが止まらない', { from: 1.7 });
    const n = TL.winsAt(t);
    if (n > 0) ui.counter(t, { label: '当たり', num: String(n), unit: '回', popAt: WIN[n - 1] });
    ui.big(t, [[T.lose + 0.1, TL.DUR, 'はずれ', 'plain']]);
    ui.flash(t, T.aerial); ui.flash(t, T.back);
    ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
