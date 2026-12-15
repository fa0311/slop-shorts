// 067 ロボット掃除機 vs 靴下
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 長さの単位は 1 = 10cm（017 と同じ決め）。部屋は1つで、カメラだけを動かす。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, canvasTex, lights, makeFigure } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

export const meta = { title: 'ロボット掃除機 vs 靴下', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const setGlow = (mat, hex, k) => mat.color.set(hex).multiplyScalar(k);
// [時刻, 値] の列を直線でつなぐ
const piece = (list, t) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) { const [a, va] = list[i - 1], [b, vb] = list[i]; return lerp(va, vb, (t - a) / (b - a)); }
  return list[list.length - 1][1];
};

// ============ ロボット掃除機（017 から写した） ============
// 足元が原点、+z が前。半径 1.76
function makeRoomba() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.45; g.add(body);
  const add = (m, x, y, z) => { m.position.set(x, y, z); body.add(m); return m; };
  add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 48), M(0x2a2d33, { roughness: 0.35 })), 0, 0.05, 0);
  add(mesh(new THREE.CylinderGeometry(1.62, 1.66, 0.05, 48), M(0x3a3f48, { roughness: 0.2, metalness: 0.4 }), false), 0, 0.37, 0);
  const ring = add(mesh(new THREE.TorusGeometry(1.15, 0.045, 8, 64), M(0xb8bcc4, { metalness: 0.8, roughness: 0.25 }), false), 0, 0.4, 0); ring.rotation.x = Math.PI / 2;
  add(mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.09, 32), M(0xd8dce2, { roughness: 0.3 }), false), 0, 0.42, -0.1);
  const bRing = add(mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 32), M(0x8a8f98, { metalness: 0.6 }), false), 0, 0.43, -0.1); bRing.rotation.x = Math.PI / 2;
  const ledM = glowM(0x3dff6a, 1.5);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 8, 0, TAU, 0, Math.PI / 2), ledM), 0, 0.39, 0.7);
  add(mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.4, 48, 1, true, -Math.PI / 2 * 0.95, Math.PI * 0.95), M(0x141619, { roughness: 0.5, side: THREE.DoubleSide })), 0, -0.02, 0);
  add(mesh(new THREE.CylinderGeometry(1.77, 1.77, 0.12, 24, 1, true, -0.35, 0.7), M(0x050608, { roughness: 0.1, metalness: 0.5, side: THREE.DoubleSide }), false), 0, 0.1, 0);
  add(mesh(new THREE.CylinderGeometry(1.64, 1.64, 0.03, 48), M(0x55585e)), 0, -0.26, 0);
  const wheels = [-1.05, 1.05].map(x => {
    const w = new THREE.Group(); add(w, x, -0.2, 0);
    const tire = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 20), M(0x111111, { roughness: 0.9 })); tire.rotation.z = Math.PI / 2; w.add(tire);
    w.add(mesh(new THREE.BoxGeometry(0.24, 0.36, 0.08), M(0x9aa0a8, { metalness: 0.5 }), false));
    return w;
  });
  add(mesh(new THREE.SphereGeometry(0.14, 12, 8), M(0xcccccc)), 0, -0.3, 1.25);
  const brush = new THREE.Group(); add(brush, 1.05, -0.23, 1.05);
  brush.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), M(0x222222), false));
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * TAU / 3; brush.add(arm);
    const b = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.85), M(0xe5484d, { roughness: 0.6 }), false); b.position.set(0, -0.02, 0.45); b.rotation.x = 0.1; arm.add(b);
  }
  return { g, body, ledM, wheels, brush };
}

// ============ 靴下（青と白のしま） ============
// 太さは半径 0.5、縦に FY 倍につぶす（くたっとさせる）。点の y は「見えてほしい高さ」で渡す
const FY = 0.6, SOCK_R = 0.5;
const stripeTex = () => canvasTex(512, 64, (g, w, h) => {
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#f4f6fa' : '#2f6fe0'; g.fillRect(i * w / 12, 0, w / 12 + 1, h); }
  g.fillStyle = '#1d3f8f'; g.fillRect(w - 26, 0, 26, h); // 履き口のゴム
});
function makeSock() {
  const g = new THREE.Group(); g.scale.y = FY;
  const tex = stripeTex(); tex.wrapS = THREE.RepeatWrapping;
  const mat = M(0xffffff, { map: tex, roughness: 0.95, side: THREE.DoubleSide });
  const tube = mesh(new THREE.BufferGeometry(), mat); g.add(tube);
  const toe = mesh(new THREE.SphereGeometry(SOCK_R, 14, 10), M(0x2f6fe0, { roughness: 0.95 })); g.add(toe);
  const cuff = mesh(new THREE.TorusGeometry(SOCK_R * 0.92, 0.1, 8, 20), M(0x1d3f8f, { roughness: 0.9 })); g.add(cuff);
  const hole = mesh(new THREE.CircleGeometry(SOCK_R * 0.9, 16), M(0x0d1a3a, { roughness: 1, side: THREE.DoubleSide }), false); g.add(hole);
  // pts：素材の先(つま先)→履き口の順の点。m0：見えている先頭の素材位置（0〜1）
  function set(pts, m0 = 0, toeVisible = true) {
    const q = pts.map(p => V3(p.x, p.y / FY, p.z));
    tube.geometry.dispose();
    tube.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q), 64, SOCK_R, 10, false);
    tex.repeat.set(1 - m0, 1); tex.offset.set(m0, 0);
    toe.position.copy(q[0]); toe.scale.setScalar(toeVisible ? 1 : 0);
    const n = q.length, end = q[n - 1], dir = end.clone().sub(q[n - 2]).normalize();
    cuff.position.copy(end); hole.position.copy(end).addScaledVector(dir, 0.02);
    const look = end.clone().add(dir); cuff.lookAt(look); hole.lookAt(look);
  }
  return { g, set };
}

// 靴下の休んだ形（つま先から履き口まで）。床の上、押される前の位置
const REST = new THREE.CatmullRomCurve3([
  V3(0.3, 0.4, -1.0), V3(0.38, 0.44, 0.2), V3(0.4, 0.42, 1.3), V3(0.7, 0.5, 1.95),
  V3(1.4, 0.46, 2.15), V3(2.5, 0.5, 2.1), V3(3.5, 0.44, 2.2), V3(4.3, 0.42, 2.15),
], false, 'centripetal');
const SOCK_L = REST.getLength();
const SUCKED = 3.0; // 半分のみこまれた長さ
const NP = 40;
// 道のり u の点。u<0 はつま先から掃除機の中（-z）へ伸びる
const restAt = u => (u >= 0 ? REST.getPointAt(Math.min(1, u / SOCK_L)) : REST.getPointAt(0).add(V3(0, 0, u)));

// ============ 部屋 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xeee6d8);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [-14, 34, 22], range: 24, env: 0.35 });
  sun.target.position.set(0, 0, -6); scene.add(sun.target);
  // 床：フローリング
  const woodT = canvasTex(512, 512, (g, w) => {
    const r = rng(17);
    for (let i = 0; i < 8; i++) {
      const c = 150 + Math.floor(r() * 30); g.fillStyle = `rgb(${c + 26},${Math.floor(c * 0.72)},${Math.floor(c * 0.42)})`; g.fillRect(0, i * 64, w, 64);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,50,20,.12)'; g.fillRect(0, i * 64 + 6 + r() * 52, w, 2); }
      g.fillStyle = 'rgba(50,25,8,.7)'; g.fillRect(0, i * 64, w, 2); g.fillRect(Math.floor(r() * w), i * 64, 3, 64);
    }
  }, [9.4, 5.7]);
  const floor = mesh(new THREE.PlaneGeometry(90, 70), M(0xffffff, { map: woodT, roughness: 0.45 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 5; scene.add(floor);
  // 壁・幅木・窓
  const wallM = M(0xeee6d8, { roughness: 0.95 });
  const back = mesh(new THREE.PlaneGeometry(90, 50), wallM, false); back.position.set(0, 25, -30); scene.add(back);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(70, 50), wallM, false); w.rotation.y = -s * Math.PI / 2; w.position.set(30 * s, 25, 5); scene.add(w); }
  const base = mesh(new THREE.BoxGeometry(90, 0.8, 0.2), M(0xffffff), false); base.position.set(0, 0.4, -29.9); scene.add(base);
  const winM = glowM(0xbfe6ff, 1.2);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), winM); win.position.set(10, 14, -29.8); scene.add(win);
  const frM = M(0xffffff, { roughness: 0.4 });
  for (const [w, h, x, y] of [[14.6, 0.5, 10, 20], [14.6, 0.5, 10, 8], [0.5, 12.4, 3, 14], [0.5, 12.4, 17, 14], [0.3, 12, 10, 14]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.4), frM, false); f.position.set(x, y, -29.6); scene.add(f); }
  // ソファ
  const sofaM = M(0x56708f, { roughness: 0.9 }), legM = M(0x3a2414, { roughness: 0.5 });
  const sofa = new THREE.Group(); sofa.position.set(-6, 0, -25); scene.add(sofa);
  const sb = (w, h, d, x, y, z, r = 0.5) => { const m = mesh(new RoundedBoxGeometry(w, h, d, 3, r), sofaM); m.position.set(x, y, z); sofa.add(m); };
  sb(22, 1.6, 9, 0, 2.1, 0, 0.3); sb(10.2, 1.2, 7, -5.3, 3.4, 0.8); sb(10.2, 1.2, 7, 5.3, 3.4, 0.8); sb(20, 5.5, 2.2, 0, 4.9, -3.4); sb(2, 3.6, 9, -10.5, 4.0, 0); sb(2, 3.6, 9, 10.5, 4.0, 0);
  for (const x of [-10, 10]) for (const z of [-3.8, 3.8]) { const l = mesh(new THREE.CylinderGeometry(0.3, 0.2, 1.3, 10), legM); l.position.set(x, 0.65, z); sofa.add(l); }
  const pillow = mesh(new RoundedBoxGeometry(4, 3.6, 1.2, 3, 0.5), M(0xf0c75e, { roughness: 0.9 })); pillow.position.set(7, 5.6, -1.6); pillow.rotation.set(-0.2, -0.2, 0.1); sofa.add(pillow);
  // 観葉植物
  const pot = mesh(new THREE.CylinderGeometry(1.6, 1.2, 3, 20), M(0xc8643c, { roughness: 0.7 })); pot.position.set(14, 1.5, -24); scene.add(pot);
  const leafM = M(0x2f7d3a, { roughness: 0.6, side: THREE.DoubleSide }), lr = rng(23);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + lr(), tilt = 0.3 + 0.5 * lr(), len = 5 + 3 * lr();
    const st = new THREE.Group(); st.position.set(14, 3, -24); st.rotation.set(0, a, tilt); scene.add(st);
    const lf = mesh(new THREE.SphereGeometry(1, 12, 8), leafM); lf.scale.set(0.35, len / 2, 0.9); lf.position.y = len / 2; st.add(lf);
  }
  // 充電台
  const DOCK = V3(-4.5, 0, -14.5);
  const dock = new THREE.Group(); dock.position.copy(DOCK); scene.add(dock);
  const dkM = M(0x24262b, { roughness: 0.35 });
  const plate = mesh(new THREE.BoxGeometry(4, 0.15, 2.4), dkM); plate.position.set(0, 0.075, 0.2); dock.add(plate);
  const backP = mesh(new RoundedBoxGeometry(4, 2.6, 1.2, 3, 0.3), dkM); backP.position.set(0, 1.3, -1.3); dock.add(backP);
  const dockLedM = glowM(0x3dff6a, 1.2); const dLed = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12), dockLedM); dLed.rotation.x = Math.PI / 2; dLed.position.set(0, 2.1, -0.68); dock.add(dLed);
  // 洗濯かご（編み目、中に服）
  const BASKET = V3(5, 0, -12);
  const weaveT = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#c9a26b'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#a87c45' : '#dcb983'; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14); }
  }, [4, 2]);
  const basket = new THREE.Group(); basket.position.copy(BASKET); scene.add(basket);
  const wall = mesh(new THREE.CylinderGeometry(2.6, 2.2, 4.2, 40, 1, true), M(0xffffff, { map: weaveT, roughness: 0.85, side: THREE.DoubleSide })); wall.position.y = 2.1; basket.add(wall);
  const bottom = mesh(new THREE.CircleGeometry(2.2, 32), M(0xa87c45)); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.05; basket.add(bottom);
  const rim = mesh(new THREE.TorusGeometry(2.6, 0.15, 8, 40), M(0x8a6234, { roughness: 0.6 })); rim.rotation.x = Math.PI / 2; rim.position.y = 4.2; basket.add(rim);
  const cr = rng(41);
  for (const c of [0xe5484d, 0xffffff, 0x22b573, 0xf5b301, 0x9b59b6]) {
    const cl = mesh(new RoundedBoxGeometry(1.8, 0.9, 1.4, 3, 0.4), M(c, { roughness: 0.95 }));
    cl.position.set((cr() - 0.5) * 2.2, 3.7 + cr() * 0.4, (cr() - 0.5) * 2.2); cl.rotation.set(cr() - 0.5, cr() * 3, cr() - 0.5); basket.add(cl);
  }

  // 主役たち
  const robo = makeRoomba(); scene.add(robo.g);
  const sock = makeSock(); scene.add(sock.g);
  const sock2 = makeSock(); scene.add(sock2.g);
  const S2 = new THREE.CatmullRomCurve3([V3(-1.6, 0, -0.6), V3(-0.4, 0.1, -0.9), V3(0.6, 0, -0.2), V3(0.9, 0.1, 1.0), V3(1.8, 0, 1.4)]);
  const s2pts = S2.getSpacedPoints(NP - 1);
  const ref = makeFigure({ shirt: 0x202020, standing: true }); ref.g.scale.setScalar(5); scene.add(ref.g);
  // 審判らしく白い縦じま
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.CapsuleGeometry(0.505, 0.6, 6, 16, 1), M(0xf4f4f4), false); s.scale.set(1, 1, 1); s.position.y = 1.55; s.rotation.y = i * Math.PI / 4; s.scale.set(0.3, 1, 1.002); ref.inner.add(s); }
  const redL = new THREE.PointLight(0xff2a2a, 0, 8, 2); scene.add(redL);

  // ---- 掃除機の動き（時刻だけで決まる） ----
  const HOLD = V3(0.3, 7.1, -3.9), FLOOR = V3(0.3, 0, -2.0), DOCK_IN = V3(DOCK.x, 0, DOCK.z + 2.2);
  const spinAng = t => TAU * 3 * sstep(T.spin0, T.spin1, t);
  function roboPose(t) {
    const p = V3(0.3, 0, -14); let h = 0, tilt = 0;
    if (t >= T.go && t < T.hit) { const u = (t - T.go) / (T.hit - T.go); p.z = lerp(-14, -2.76, u ** 1.4); }
    else if (t >= T.hit) p.z = lerp(-2.76, -2.0, sstep(T.hit, T.pushEnd, t));
    if (t >= T.jam && t < T.spin0) { p.x += 0.07 * Math.sin(TAU * 12 * t); tilt = 0.04 * Math.sin(TAU * 9 * t); }
    if (t >= T.spin0) h = spinAng(t);
    if (t >= T.grab) {
      const up = sstep(T.grab, T.up1, t), down = sstep(T.down0, T.down1, t);
      p.lerpVectors(FLOOR, HOLD, up * (1 - down)); tilt = 0.7 * up * (1 - down);
      if (t >= T.pull0 && t < T.pull1 + 0.2) tilt += 0.08 * Math.sin(TAU * 7 * t);
      if (t >= T.down1) p.copy(FLOOR);
      h = 0;
    }
    if (t >= T.dock0) {
      const ang = Math.atan2(DOCK_IN.x - FLOOR.x, DOCK_IN.z - FLOOR.z);
      const turn = sstep(T.dock0, T.dock0 + 0.3, t), move = sstep(T.dock0 + 0.2, T.dock1 - 0.15, t), fin = sstep(T.dock1 - 0.3, T.dock1, t);
      p.lerpVectors(FLOOR, DOCK_IN, move);
      h = lerp(lerp(0, ang, turn), -Math.PI, fin);
    }
    return { p, h, tilt };
  }
  const placeRobo = t => { const { p, h, tilt } = roboPose(t); robo.g.position.copy(p); robo.g.rotation.set(tilt, h, 0); robo.g.updateMatrixWorld(true); };
  // 吸いこまれている長さ
  const suckedAt = t => SUCKED * sstep(T.suck0, T.suck1, t) * (1 - sstep(T.pull0, T.pull1, t));
  const pushAt = t => (t < T.hit ? 0 : 2.76 - 2.0) * sstep(T.hit, T.pushEnd, t);
  // 回る前（床の上）の形：素材 m の点
  const floorShape = (t, a) => { const push = pushAt(t); const out = []; for (let i = 0; i < NP; i++) { const m = a + (SOCK_L - a) * i / (NP - 1); out.push(restAt(m - a).add(V3(0, 0, push))); } return out; };
  // 掃除機にくわえられて回るときの形（掃除機の向き h、角速度 w）
  const BASE = floorShape(T.spin0, SUCKED).map(p => p.sub(V3(0.3, 0, -2.0)));
  const spinShape = (t) => {
    const h = spinAng(t), w = (spinAng(t + 0.01) - spinAng(t - 0.01)) / 0.02;
    const out = [BASE[0].clone()];
    for (let i = 1; i < NP; i++) {
      const d = BASE[i].clone().sub(BASE[i - 1]);
      d.applyAxisAngle(V3(0, 1, 0), -clamp(0.11 * w * i / NP, 0, 1.4) + 0.25 * Math.sin(TAU * 1.3 * t + i * 0.3) * clamp(w / 8, 0, 1));
      out.push(out[i - 1].clone().add(d));
    }
    const y = V3(0, 1, 0);
    return out.map(p => { const q = p.clone().applyAxisAngle(y, h).add(V3(0.3, 0, -2.0)); q.y = Math.max(0.35, q.y + 0.25 * clamp(w / 10, 0, 1) * Math.sin(TAU * 3 * t + p.z)); return q; });
  };
  // 持ち上げられてぶら下がる形
  const hangShape = (t) => {
    placeRobo(t);
    const a = suckedAt(t), Lr = SOCK_L - a, top = robo.g.localToWorld(V3(0, 0.25, 1.4));
    const out = [];
    for (let i = 0; i < NP; i++) {
      const s = Lr * i / (NP - 1), sway = 0.4 * Math.sin(TAU * 1.1 * t + s * 0.5) * s / SOCK_L;
      const q = V3(top.x + sway, top.y - s, top.z + 0.15 * s);
      if (q.y < 0.35) { q.z += 0.35 - q.y; q.y = 0.35; }
      out.push(q);
    }
    return out; // 素材の順（口が先頭）
  };
  const TOSS_FROM = hangShape(T.pull1 + 0.1);
  const TOSS_C = TOSS_FROM.reduce((a, p) => a.add(p), V3()).multiplyScalar(1 / NP);
  const LAND = V3(BASKET.x, 3.6, BASKET.z);

  const sockPts = t => {
    const a = suckedAt(t);
    if (t < T.spin0) return { pts: floorShape(t, a), m0: a / SOCK_L };
    if (t < T.grab) {
      const blend = sstep(T.spin0, T.spin0 + 0.3, t), f = floorShape(T.spin0, a), s = spinShape(t);
      return { pts: f.map((p, i) => p.lerp(s[i], blend)), m0: a / SOCK_L };
    }
    if (t < T.toss0) {
      const blend = sstep(T.grab, T.grab + 0.4, t), s = spinShape(T.spin1 + 1), hg = hangShape(t);
      return { pts: s.map((p, i) => p.lerp(hg[i], blend)), m0: a / SOCK_L };
    }
    // 投げる：形を保ったまま放物線でかごへ、そのあと沈む
    const k = clamp((t - T.toss0) / (T.toss1 - T.toss0)), sink = sstep(T.toss1, T.toss1 + 0.3, t);
    const c = V3().lerpVectors(TOSS_C, LAND, k); c.y += 7 * 4 * k * (1 - k) - 2.6 * sink;
    const rot = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0.3).normalize(), -TAU * 0.9 * k);
    const pts = TOSS_FROM.map(p => p.clone().sub(TOSS_C).multiplyScalar(lerp(1, 0.8, k)).applyQuaternion(rot).add(c));
    return { pts, m0: 0 };
  };

  function update(t) {
    // 掃除機
    placeRobo(t);
    const moving = (t >= T.go && t < T.pushEnd) || (t >= T.dock0 && t < T.dock1);
    robo.brush.rotation.y = -TAU * 4 * t; robo.wheels.forEach(w => { w.rotation.x = moving ? TAU * 1.5 * t : 0; });
    // ランプ：つまってからダウンまで赤の点滅、ダウン後は赤のまま、置かれたら緑
    let led = [0x3dff6a, 1.5], red = 0;
    if (t >= T.jam && t < T.down1) {
      const on = t < T.ko1 + 1.4 ? (Math.sin(TAU * 4 * (t - T.jam)) > 0 ? 1 : 0.12) : 0.8;
      led = [0xff2a2a, 2.4 * on]; red = 7 * on;
    }
    setGlow(robo.ledM, ...led);
    redL.intensity = red; redL.position.copy(robo.g.localToWorld(V3(0, 1.4, 1.2)));
    // 靴下
    const s = sockPts(t); sock.set(s.pts, s.m0, suckedAt(t) < 0.1);
    // もう片方：かごの中から縁を越えて床へ
    {
      const k = clamp((t - T.drop2a) / (T.drop2b - T.drop2a));
      const from = V3(BASKET.x - 0.6, 3.2, BASKET.z + 1.2), rimP = V3(BASKET.x - 0.4, 4.9, BASKET.z + 2.6), to = V3(BASKET.x - 0.8, 0, BASKET.z + 5.6);
      const up = sstep(0, 0.3, k), fall = clamp((k - 0.3) / 0.7);
      const c = k < 0.3 ? V3().lerpVectors(from, rimP, up) : V3().lerpVectors(rimP, to, fall);
      if (k >= 0.3) c.y = lerp(rimP.y, 0, fall * fall) + 0.6 * Math.max(0, Math.sin(Math.PI * clamp((t - T.drop2b) / 0.25)));
      const rot = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.9 * (1 - sstep(0.3, 1, k)), 0.6, 0));
      sock2.set(s2pts.map(p => p.clone().applyQuaternion(rot).add(c).add(V3(0, 0.35, 0))));
    }
    // レフェリー
    {
      const walkIn = sstep(T.ref0, T.ref1, t), walkOut = sstep(T.out0, T.out1, t);
      const x = lerp(lerp(20, 0.3, walkIn), 22, walkOut), z = -10.4;
      const walking = (t > T.ref0 && t < T.ref1) || (t > T.out0 && t < T.out1);
      ref.g.position.set(x, walking ? 0.35 * Math.abs(Math.sin(TAU * 1.6 * t)) : 0, z);
      ref.g.rotation.y = t < T.ref1 - 0.15 ? -Math.PI / 2 : t < T.out0 ? lerp(-Math.PI / 2, 0, sstep(T.ref1 - 0.15, T.ref1 + 0.1, t)) : lerp(0, Math.PI / 2, sstep(T.out0, T.out0 + 0.2, t));
      const reach1 = sstep(T.lean0, T.grab, t), rise = sstep(T.grab, T.up1, t);
      const dn = sstep(T.down0, T.down0 + 0.35, t), back = sstep(T.down0 + 0.35, T.down1 + 0.1, t);
      let lean, fwd;
      if (t < T.down0) { lean = lerp(lerp(0, 1.0, reach1), 0.25, rise); fwd = t < T.grab ? 0.1 * reach1 : lerp(0.1, 1.2, rise); }
      else { lean = lerp(lerp(0.25, 1.0, dn), 0, back); fwd = lerp(lerp(1.2, 0.1, dn), 0, back); }
      ref.inner.rotation.x = lean;
      const swing = walking ? 0.35 * Math.sin(TAU * 1.6 * t) : 0;
      ref.armR.rotation.x = -(lean + fwd + swing); ref.armL.rotation.x = -(lean + fwd - swing);
      ref.armR.rotation.z = 0.12; ref.armL.rotation.z = -0.12;
    }
    // カメラ
    const c = camAt(t), jam = t >= T.jam && t < T.spin0 ? 0.05 : 0;
    cam.position.copy(c.pos).add(V3(jam * Math.sin(TAU * 11 * t), jam * Math.cos(TAU * 13 * t), 0)); cam.lookAt(c.look);
  }
  const samples = t => (t >= T.spin0 && t < T.spin1 ? 32 : 8);
  return { scene, cam, update, samples, bloom: () => 0.35, sockMid: t => { const p = sockPts(t).pts; return p[Math.floor(NP * 0.6)].clone(); } };
}

// カメラの通り道：[時刻, 位置, 注視点]。区間ごとにゆっくり動く
const CAM = [
  [0, [4.5, 2.0, 11], [0.3, 1.4, -5]],
  [1.9, [4.2, 1.9, 10.5], [0.3, 1.2, -4.5]],
  [3.4, [3.6, 1.9, 9], [0.3, 1.0, -2]],
  [4.6, [3.4, 2.2, 8.5], [0.3, 0.8, -1.2]],
  [6.4, [2.6, 2.4, 7], [0.3, 0.7, -1.0]],
  [7.0, [2.4, 2.2, 6.3], [0.3, 0.9, -1.6]],
  [9.5, [2.0, 2.2, 5.6], [0.3, 0.9, -1.6]],
  [9.9, [4.5, 6.5, 9], [0.3, 0.5, -1.5]],
  [12.3, [4.0, 6.0, 8.2], [0.3, 0.5, -1.5]],
  [12.8, [7.0, 4.0, 7.2], [0.4, 0.4, -0.3]],
  [15.0, [6.5, 3.7, 6.7], [0.4, 0.4, -0.3]],
  [15.8, [9, 6.5, 19], [0.5, 5, -5]],
  [17.8, [8.5, 6.8, 18], [0.5, 5, -5]],
  [18.4, [0.5, 7.5, 16], [0.5, 2.5, -10]],
  [20.1, [0.8, 7.2, 15], [0.5, 2.5, -10]],
  [20.6, [3.0, 4.2, 3.0], [4, 1.8, -8]],
  [22.4, [3.4, 3.0, 0.8], [4.2, 1.6, -8]],
];
function camAt(t) {
  let i = 0; while (i < CAM.length - 2 && t >= CAM[i + 1][0]) i++;
  const [a, pa, la] = CAM[i], [b, pb, lb] = CAM[i + 1], k = sstep(a, b, t);
  return { pos: V3(...pa).lerp(V3(...pb), k), look: V3(...la).lerp(V3(...lb), k) };
}

// ============ 体力バー・実況の字幕・WIN（自前の文字） ============
function createHUD() {
  const root = document.getElementById('ui');
  const mk = (css, html = '') => { const e = document.createElement('div'); e.style.cssText = css; e.innerHTML = html; root.appendChild(e); return e; };
  const font = 'font-family:"Noto Sans CJK JP",sans-serif;font-weight:900;';
  const hud = mk('position:absolute;left:0;top:0;width:1080px;height:420px;opacity:0;');
  const side = (left, name, color, dir) => {
    const lab = mk(`position:absolute;top:322px;${left ? 'left:44px' : 'right:44px'};${font}font-size:58px;color:#fff;-webkit-text-stroke:12px #000;paint-order:stroke fill;`, name);
    const frame = mk(`position:absolute;top:404px;${left ? 'left:36px' : 'right:36px'};width:452px;height:58px;background:#2a2a2a;border:7px solid #000;border-radius:10px;overflow:hidden;box-shadow:6px 7px 0 #000;`);
    const trail = document.createElement('div'); trail.style.cssText = `position:absolute;top:0;bottom:0;${dir}:0;background:#ff3b3b;`; frame.appendChild(trail);
    const fill = document.createElement('div'); fill.style.cssText = `position:absolute;top:0;bottom:0;${dir}:0;background:linear-gradient(${color[0]},${color[1]});`; frame.appendChild(fill);
    const shine = document.createElement('div'); shine.style.cssText = 'position:absolute;left:0;right:0;top:6px;height:10px;background:rgba(255,255,255,.35);'; frame.appendChild(shine);
    hud.append(lab, frame);
    return { fill, trail, frame };
  };
  const L = side(true, '掃除機', ['#7dff8a', '#1fae3a'], 'left'), R = side(false, '靴下', ['#8cc4ff', '#2463d6'], 'right');
  const vs = mk(`position:absolute;top:388px;left:540px;transform:translateX(-50%);${font}font-size:64px;color:#ffe033;-webkit-text-stroke:12px #000;paint-order:stroke fill;font-style:italic;`, 'VS');
  hud.append(vs);
  const sub = mk(`position:absolute;left:540px;top:1430px;${font}font-size:72px;line-height:1.2;color:#fff;-webkit-text-stroke:14px #000;paint-order:stroke fill;text-align:center;white-space:nowrap;opacity:0;`);
  const win = mk(`position:absolute;${font}font-size:190px;color:#ffe033;-webkit-text-stroke:22px #000;paint-order:stroke fill;font-style:italic;opacity:0;`, 'WIN');
  return function draw(t, cam, sockMid) {
    hud.style.opacity = 1;
    for (const [bar, list] of [[L, TL.HP_ROBOT], [R, TL.HP_SOCK]]) {
      const hp = piece(list, t), lag = piece(list, t - 0.45);
      bar.fill.style.width = (hp * 4.52) + 'px'; bar.trail.style.width = (Math.max(hp, lag) * 4.52) + 'px';
      // 減っている間は枠が震える
      const shake = hp < lag ? 6 * Math.sin(TAU * 13 * t) : 0;
      bar.frame.style.transform = `translate(${shake}px,0)`;
    }
    const v = TL.VOICE.find(([a, , , d]) => t >= a && t < a + d + 0.35);
    sub.style.opacity = v ? 1 : 0;
    if (v) { sub.innerHTML = v[1]; sub.style.transform = `translate(-50%,0) scale(${1 + 0.15 * Math.exp(-(t - v[0]) * 14)})`; }
    if (t >= T.win && t < T.winEnd) {
      const p = sockMid(t).add(V3(0, 2.2, 0)).project(cam);
      const x = (p.x + 1) / 2 * 1080, y = (1 - p.y) / 2 * 1920;
      win.style.opacity = 1 - sstep(T.winEnd - 0.15, T.winEnd, t);
      win.style.left = clamp(x, 330, 750) + 'px'; win.style.top = clamp(y, 860, 1250) + 'px';
      win.style.transform = `translate(-50%,-100%) rotate(-6deg) scale(${pop(t - T.win)})`;
    } else win.style.opacity = 0;
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), hud = createHUD();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, 'ロボット掃除機<br><b>vs 靴下</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, 'ロボット掃除機 vs 靴下', { from: TL.HEADER[0], to: TL.HEADER[1] });
    room.update(t);
    hud(t, room.cam, room.sockMid);
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
