// 065 危険な配線4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '危険な配線4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
const WHITE = 0xeeece6;

// ============ 部屋 ============
const wallTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e8dfcc'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(160,140,110,.10)'; g.fillRect(x, 0, 12, h); }
  const r = rng(5); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(120,100,70,${0.05 * r()})`; g.fillRect(r() * w, r() * h, 2, 2); }
}, [12, 6]);
const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); }
}, [10, 10]);
function addRoom(scene) {
  scene.background = new THREE.Color(0xe8dfcc);
  const wall = mesh(new THREE.PlaneGeometry(40, 20), M(0xffffff, { map: wallTex(), roughness: 0.95 }), false); wall.position.set(0, 10, 0); scene.add(wall);
  const base = mesh(new THREE.BoxGeometry(40, 0.3, 0.08), M(0x8a5a30, { roughness: 0.6 })); base.position.set(0, 0.15, 0.04); scene.add(base);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xffffff, { map: floorTex(), roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 20; scene.add(floor);
}

// ============ 電気の小物 ============
const slotM = M(0x151515, { roughness: 0.8 });
// 壁のコンセント：差し込み口2つ。sockets は板の表面の位置（ローカル）
function makeWallOutlet() {
  const g = new THREE.Group();
  const plate = mesh(RB(0.6, 0.9, 0.06, 0.025), M(0xf3f1ea, { roughness: 0.4 })); plate.position.z = 0.03; g.add(plate);
  const sockets = [];
  for (const y of [0.2, -0.2]) {
    const face = mesh(RB(0.36, 0.28, 0.03, 0.012), M(0xfaf9f4, { roughness: 0.35 })); face.position.set(0, y, 0.065); g.add(face);
    for (const x of [-0.065, 0.065]) { const s = mesh(new THREE.BoxGeometry(0.03, 0.13, 0.01), slotM, false); s.position.set(x, y, 0.078); g.add(s); }
    sockets.push(V3(0, y, 0.08));
  }
  return { g, sockets };
}
// 電源タップ：n 口。長い向きが x、上面 y=0.22。コードは -x の端から出る
function makeTap(n, color = WHITE) {
  const g = new THREE.Group(), L = 0.34 * n + 0.45;
  const mat = M(color, { roughness: 0.35 });
  const body = mesh(RB(L, 0.22, 0.46, 0.06), mat); body.position.y = 0.11; g.add(body);
  const faceM = M(0xdedbd2, { roughness: 0.5 }), sockets = [];
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.29 + 0.34 * i;
    const f = mesh(RB(0.28, 0.02, 0.34, 0.008), faceM, false); f.position.set(x, 0.222, 0); g.add(f);
    for (const dx of [-0.06, 0.06]) { const s = mesh(new THREE.BoxGeometry(0.03, 0.01, 0.12), slotM, false); s.position.set(x + dx, 0.232, 0); g.add(s); }
    sockets.push(V3(x, 0.22, 0));
  }
  const sw = mesh(RB(0.15, 0.07, 0.24, 0.02), M(0xe0362c, { roughness: 0.4 })); sw.position.set(L / 2 - 0.15, 0.235, 0); sw.rotation.z = 0.12; g.add(sw);
  const bush = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 12), M(color, { roughness: 0.5 })); bush.rotation.z = Math.PI / 2; bush.position.set(-L / 2 - 0.03, 0.11, 0); g.add(bush);
  return { g, mat, sockets, cordStart: V3(-L / 2 - 0.08, 0.11, 0), L };
}
// プラグ：刃の付け根が原点、本体は +y。コードは上から出る
function makePlug(color = 0xf3f1ea) {
  const g = new THREE.Group();
  const b = mesh(RB(0.22, 0.28, 0.13, 0.04), M(color, { roughness: 0.45 })); b.position.y = 0.14; g.add(b);
  const metal = M(0xd0d0d0, { metalness: 0.9, roughness: 0.3 });
  for (const x of [-0.065, 0.065]) { const p = mesh(new THREE.BoxGeometry(0.015, 0.16, 0.07), metal); p.position.set(x, -0.08, 0); g.add(p); }
  const bush = mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.08, 12), M(color, { roughness: 0.5 })); bush.position.y = 0.3; g.add(bush);
  return g;
}
function makeCord(points, color, r = 0.035) {
  const c = new THREE.CatmullRomCurve3(points);
  return mesh(new THREE.TubeGeometry(c, Math.max(40, points.length * 24), r, 10), M(color, { roughness: 0.5 }));
}
// 上向きの差し込み口 s（ワールド）にプラグを立てて挿し、コードを path へ伸ばす
function plugUp(parent, s, path, color, plugColor = color === 0x2a2a2a ? 0x3a3a3a : 0xf3f1ea) {
  const p = makePlug(plugColor); p.position.copy(s); parent.add(p);
  const top = s.clone().add(V3(0, 0.33, 0));
  const first = path[0], d = V3(first.x - s.x, 0, first.z - s.z).normalize();
  const cord = makeCord([top, top.clone().add(V3(0, 0.18, 0)).addScaledVector(d, 0.08), top.clone().add(V3(0, 0.08, 0)).addScaledVector(d, 0.32), ...path], color);
  parent.add(cord); return { plug: p, cord };
}
const sock = (tap, i) => { tap.g.updateMatrixWorld(true); return tap.g.localToWorld(tap.sockets[i].clone()); };
const cordOut = tap => { tap.g.updateMatrixWorld(true); return tap.g.localToWorld(tap.cordStart.clone()); };

// ============ 家電 ============
const plaidTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(255,200,80,.35)'; g.fillRect(i * 32, 0, 10, h); g.fillRect(0, i * 32, w, 10); g.fillStyle = 'rgba(60,10,10,.35)'; g.fillRect(i * 32 + 18, 0, 5, h); g.fillRect(0, i * 32 + 18, w, 5); }
}, [2, 2]);
function makeKotatsu() {
  const g = new THREE.Group();
  const futon = mesh(RB(3.2, 1.1, 3.2, 0.3), M(0xffffff, { map: plaidTex(), roughness: 0.95 })); futon.position.y = 0.55; g.add(futon);
  const top = mesh(RB(2.5, 0.12, 2.5, 0.04), M(0xb98552, { roughness: 0.5 })); top.position.y = 1.16; g.add(top);
  const mikan = M(0xf28c1c, { roughness: 0.6 });
  for (const [x, z] of [[0.3, 0.2], [0.55, -0.1], [0.15, -0.2]]) { const m = mesh(new THREE.SphereGeometry(0.17, 16, 12), mikan); m.scale.y = 0.85; m.position.set(x, 1.36, z); g.add(m); }
  return g;
}
function makeMicrowave() {
  const g = new THREE.Group();
  const b = mesh(RB(1.9, 1.15, 1.3, 0.08), M(0xf2f0ea, { roughness: 0.4 })); b.position.y = 0.6; g.add(b);
  const win = mesh(new THREE.BoxGeometry(1.15, 0.75, 0.02), M(0x1a2026, { roughness: 0.15, metalness: 0.3 })); win.position.set(-0.28, 0.6, 0.655); g.add(win);
  const pan = mesh(new THREE.BoxGeometry(0.45, 0.95, 0.02), M(0x2c2f33, { roughness: 0.4 })); pan.position.set(0.67, 0.6, 0.655); g.add(pan);
  const btnM = M(0x9fd3ff, { emissive: 0x3aa0ff, emissiveIntensity: 0.4 });
  const disp = mesh(new THREE.BoxGeometry(0.33, 0.14, 0.02), btnM); disp.position.set(0.67, 0.92, 0.668); g.add(disp);
  for (let i = 0; i < 3; i++) { const k = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 16), M(0xcfcfcf, { metalness: 0.5, roughness: 0.3 })); k.rotation.x = Math.PI / 2; k.position.set(0.67, 0.65 - i * 0.2, 0.68); g.add(k); }
  return g;
}
function makeDryer() {
  const g = new THREE.Group(), m = M(0xe8679a, { roughness: 0.35 });
  const barrel = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.85, 24), m); barrel.rotation.z = Math.PI / 2; barrel.position.y = 0.26; g.add(barrel);
  const noz = mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.28, 24), M(0x333333)); noz.rotation.z = -Math.PI / 2; noz.position.set(0.55, 0.26, 0); g.add(noz);
  const back = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 24), M(0x444444)); back.rotation.z = Math.PI / 2; back.position.set(-0.44, 0.26, 0); g.add(back);
  const hd = mesh(new THREE.CapsuleGeometry(0.1, 0.6, 6, 12), m); hd.rotation.x = Math.PI / 2; hd.position.set(-0.05, 0.12, 0.5); g.add(hd);
  return g;
}
function makeKettle() {
  const g = new THREE.Group(), m = M(0xf7f6f2, { roughness: 0.25 });
  const base = mesh(new THREE.CylinderGeometry(0.48, 0.5, 0.12, 32), M(0x2a2a2a)); base.position.y = 0.06; g.add(base);
  const body = mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.8, 32), m); body.position.y = 0.52; g.add(body);
  const lid = mesh(new THREE.SphereGeometry(0.34, 24, 12, 0, TAU, 0, Math.PI / 2), m); lid.scale.y = 0.4; lid.position.y = 0.92; g.add(lid);
  const knob = mesh(new THREE.SphereGeometry(0.07, 12, 8), M(0x2a2a2a)); knob.position.y = 1.06; g.add(knob);
  const hdl = mesh(new THREE.TorusGeometry(0.28, 0.06, 10, 20, Math.PI), M(0x2a2a2a)); hdl.rotation.z = -Math.PI / 2; hdl.position.set(-0.38, 0.55, 0); g.add(hdl);
  const sp = mesh(new THREE.CylinderGeometry(0.04, 0.1, 0.35, 12), m); sp.rotation.z = -1.0; sp.position.set(0.46, 0.75, 0); g.add(sp);
  return g;
}
function makeFan() {
  const g = new THREE.Group(), gray = M(0xe9e9e9, { roughness: 0.4 });
  const base = mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.14, 40), gray); base.position.y = 0.07; g.add(base);
  const pole = mesh(new THREE.CylinderGeometry(0.07, 0.08, 2.4, 16), gray); pole.position.y = 1.3; g.add(pole);
  const btn = mesh(RB(0.3, 0.05, 0.2, 0.02), M(0x3a8dde)); btn.position.set(0, 0.16, 0.45); g.add(btn);
  const head = new THREE.Group(); head.position.y = 2.65; g.add(head);
  const motor = mesh(new THREE.CapsuleGeometry(0.22, 0.35, 8, 16), gray); motor.rotation.x = Math.PI / 2; motor.position.z = -0.38; head.add(motor);
  const wire = M(0xd8d8d8, { metalness: 0.6, roughness: 0.3 });
  for (const z of [0.12, -0.12]) { const r = mesh(new THREE.TorusGeometry(0.95, 0.025, 8, 64), wire); r.position.z = z; head.add(r); }
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; const s = mesh(new THREE.BoxGeometry(0.012, 0.92, 0.012), wire, false); s.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.12); s.rotation.z = a - Math.PI / 2; head.add(s); }
  const badge = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 24), M(0x3a8dde)); badge.rotation.x = Math.PI / 2; badge.position.z = 0.14; head.add(badge);
  const blades = new THREE.Group(); blades.position.z = -0.02; head.add(blades);
  const hub = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 20), M(0x7fb8e6)); hub.rotation.x = Math.PI / 2; blades.add(hub);
  const bm = M(0x8fd0f5, { roughness: 0.2, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Group(); p.rotation.z = i / 3 * TAU; blades.add(p);
    const b = mesh(new THREE.SphereGeometry(1, 24, 12), bm); b.scale.set(0.3, 0.42, 0.025); b.position.y = 0.5; b.rotation.y = 0.35; p.add(b);
  }
  return { g, blades, head };
}

// 柔らかい白い丸（湯気・ほこり・光）
let softC = null;
const softTex = () => softC || (softC = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));

// ============ ①タコ足配線（題名も同じ部屋） ============
function buildOcto(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  addRoom(scene);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [4, 12, 9], range: 7, env: 0.4 });
  const rig = new THREE.Group(); scene.add(rig);
  const out = makeWallOutlet(); out.g.position.set(0.4, 0.95, 0); scene.add(out.g);
  const t1 = makeTap(4), t2 = makeTap(3), t3 = makeTap(3);
  t1.g.position.set(0.5, 0, 1.0); t2.g.position.set(-0.3, 0, 2.15); t2.g.rotation.y = 0.15; t3.g.position.set(0.55, 0, 3.3); t3.g.rotation.y = -0.1;
  rig.add(t1.g, t2.g, t3.g);
  // タップ1 → 壁のコンセント（下の口）。プラグは壁に向けて寝かせる
  const wp = makePlug(); wp.rotation.x = Math.PI / 2; wp.position.copy(out.g.localToWorld(out.sockets[1].clone())); scene.add(wp);
  const wTop = wp.position.clone().add(V3(0, 0, 0.33)), c1 = cordOut(t1);
  rig.add(makeCord([wTop, wTop.clone().add(V3(0, -0.15, 0.2)), V3(-0.3, 0.04, 0.6), V3(-0.6, 0.04, 0.95), c1.clone().add(V3(-0.25, -0.06, 0)), c1], WHITE));
  // タップ2 → タップ1 の0番、タップ3 → タップ2 の1番
  const c2 = cordOut(t2), c3 = cordOut(t3);
  plugUp(rig, sock(t1, 0), [V3(-0.75, 0.04, 1.5), V3(-1.25, 0.04, 2.0), c2.clone().add(V3(-0.25, -0.06, 0)), c2], WHITE);
  plugUp(rig, sock(t2, 1), [V3(-0.6, 0.04, 2.8), V3(-0.4, 0.04, 3.3), c3.clone().add(V3(-0.25, -0.06, 0)), c3], WHITE);
  // 家電
  const kot = makeKotatsu(); kot.position.set(-2.55, 0, 2.6); scene.add(kot);
  const mw = makeMicrowave(); mw.position.set(2.35, 0, 1.3); mw.rotation.y = -0.35; scene.add(mw);
  const dr = makeDryer(); dr.position.set(1.85, 0, 4.2); dr.rotation.y = 0.5; scene.add(dr);
  const ke = makeKettle(); ke.position.set(-1.35, 0, 4.4); scene.add(ke);
  plugUp(rig, sock(t1, 2), [V3(0.5, 0.04, 0.45), V3(-0.4, 0.04, 0.35), V3(-1.1, 0.04, 1.2), V3(-1.2, 0.3, 1.5)], 0x2a2a2a);
  plugUp(rig, sock(t1, 3), [V3(1.35, 0.04, 1.05), V3(1.5, 0.04, 1.4), V3(1.55, 0.3, 1.6)], 0x2a2a2a);
  plugUp(rig, sock(t3, 0), [V3(0.6, 0.04, 3.9), V3(1.2, 0.04, 4.3), V3(1.5, 0.12, 4.45)], 0x2a2a2a);
  plugUp(rig, sock(t2, 2), [V3(0.2, 0.04, 2.8), V3(-0.3, 0.04, 3.9), V3(-0.9, 0.04, 4.4), V3(-1.4, 0.08, 4.45)], 0x2a2a2a);
  plugUp(rig, sock(t3, 2), [V3(1.25, 0.04, 2.9), V3(1.6, 0.04, 2.3), V3(1.7, 0.2, 2.0)], WHITE);
  // 赤い光
  const glow = new THREE.PointLight(0xff3018, 0, 6, 1.5); glow.position.set(0.3, 0.9, 2.2); scene.add(glow);
  const taps = [t1, t2, t3], cw = new THREE.Color(WHITE), cr = new THREE.Color(0xff2a1a);
  function update(t) {
    const k = sstep(TL.HOT.from, TL.HOT.to, t);
    for (const tp of taps) { tp.mat.color.copy(cw).lerp(cr, k); tp.mat.emissive.setHex(0xff1a00); tp.mat.emissiveIntensity = 0.9 * k; }
    glow.intensity = 6 * k;
    const j = 0.012 * k; rig.position.set(j * Math.sin(TAU * 9 * t), 0, j * Math.sin(TAU * 7 * t + 1));
    const c = sstep(0, CUT.s2, t);
    cam.position.set(0, lerp(7.8, 6.2, c), lerp(9.2, 7.0, c)); cam.lookAt(0, 0, lerp(1.8, 2.0, c));
  }
  return { scene, cam, update, samples: () => 8, bloom: t => 0.2 + 0.5 * sstep(TL.HOT.from, TL.HOT.to, t) };
}

// ============ ②束ねたコード ============
function buildBundle(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  addRoom(scene);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [5, 12, 8], range: 6, env: 0.4 });
  const tap = makeTap(4); tap.g.position.set(0, 0, 0.55); scene.add(tap.g);
  const out = makeWallOutlet(); out.g.position.set(-1.2, 0.95, 0); scene.add(out.g);
  const cols = [0x2a2a2a, WHITE, 0x8a8a8a, 0x2a2a2a, WHITE, 0x555555, 0xd9cdb0];
  const hex = [V3(0, 0, 0), ...Array.from({ length: 6 }, (_, i) => V3(Math.cos(i / 6 * TAU) * 0.073, Math.sin(i / 6 * TAU) * 0.073, 0))];
  const BY = 0.13, mats = [];
  hex.forEach((o, i) => {
    const pts = [];
    for (const z of [1.4, 1.9, 2.4, 2.9, 3.4, 3.9]) pts.push(V3(o.x, BY + o.y, z));
    const front = [V3((i - 3) * 0.3, 0.04, 4.8), V3((i - 3) * 0.6, 0.04, 6.5)];
    const m = M(cols[i], { roughness: 0.5 }); mats.push(m);
    let all;
    if (i < 4) {
      const s = sock(tap, i), p = makePlug(cols[i] === 0x2a2a2a || cols[i] === 0x555555 ? 0x3a3a3a : 0xf3f1ea); p.position.copy(s); scene.add(p);
      const top = s.clone().add(V3(0, 0.33, 0));
      all = [top, top.clone().add(V3(0, 0.15, 0.12)), V3(o.x * 2 + (i - 1.5) * 0.1, BY + 0.15, 1.0), ...pts, ...front];
    } else {
      const sx = i === 4 ? -1 : 1;
      all = [V3(sx * 3.0, 0.04, 0.4 + (i - 4) * 0.2), V3(sx * 1.2, 0.04, 0.8), V3(o.x, BY + o.y, 1.1), ...pts, ...front];
    }
    const c = new THREE.CatmullRomCurve3(all);
    scene.add(mesh(new THREE.TubeGeometry(c, 160, 0.035, 10), m));
  });
  // 結束バンド
  const tieM = M(0x111111, { roughness: 0.4 });
  for (const z of [1.9, 2.65, 3.4]) {
    const r = mesh(new THREE.TorusGeometry(0.112, 0.02, 8, 32), tieM); r.position.set(0, BY, z); scene.add(r);
    const hd = mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), tieM); hd.position.set(0, BY + 0.13, z); scene.add(hd);
    const tail = mesh(new THREE.BoxGeometry(0.035, 0.012, 0.3), tieM); tail.position.set(0.05, BY + 0.16, z + 0.12); tail.rotation.x = -0.4; scene.add(tail);
  }
  // 湯気
  const r = rng(65), steam = [];
  const sm = () => new THREE.SpriteMaterial({ map: softTex(), color: 0xffffff, transparent: true, depthWrite: false, opacity: 0 });
  for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(sm()); scene.add(s); steam.push({ s, z: lerp(1.6, 3.7, r()), x: (r() - 0.5) * 0.25, ph: r(), L: 1.3 + 0.7 * r(), w: r() * TAU }); }
  const hot = new THREE.PointLight(0xff5020, 0, 3, 1.5); hot.position.set(0, 0.5, 2.6); scene.add(hot);
  function update(t) {
    const on = sstep(TL.STEAM, TL.STEAM + 0.6, t), heat = sstep(TL.STEAM, CUT.s3, t);
    for (const p of steam) {
      const u = (((t - TL.STEAM) / p.L + p.ph) % 1 + 1) % 1;
      p.s.position.set(p.x + 0.12 * Math.sin(p.w + 3 * u), 0.25 + 1.5 * u, p.z);
      p.s.scale.setScalar(0.15 + 0.45 * u);
      p.s.material.opacity = t < TL.STEAM ? 0 : 0.55 * on * Math.sin(Math.PI * u);
    }
    for (const m of mats) { m.emissive.setHex(0xff2a00); m.emissiveIntensity = 0.35 * heat; }
    hot.intensity = 2.5 * heat;
    const p = V3(1.3, 2.6, 6.4), look = V3(0, 0.25, 2.2);
    cam.position.copy(p).lerp(look, 0.06 * sstep(CUT.s2, CUT.s3, t)); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35 };
}

// ============ ③ほこりのコンセント ============
function buildDust(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 200);
  addRoom(scene);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [4, 8, 9], range: 3, env: 0.4 });
  const out = makeWallOutlet(); out.g.position.set(0, 1.0, 0); scene.add(out.g);
  const s = out.g.localToWorld(out.sockets[0].clone()), GAP = 0.07;
  const p = makePlug(); p.rotation.x = Math.PI / 2; p.position.copy(s).add(V3(0, 0, GAP)); scene.add(p);
  const top = p.position.clone().add(V3(0, 0, 0.33));
  scene.add(makeCord([top, top.clone().add(V3(0.02, -0.12, 0.15)), V3(0.1, 0.5, 0.55), V3(0.15, 0.04, 0.7), V3(0.4, 0.04, 1.6), V3(0.9, 0.04, 3.0)], WHITE));
  // ほこり：灰色の玉（だんだん現れる）
  const N = 520, r = rng(11), dust = [];
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M(0xffffff, { roughness: 1 }), N); im.castShadow = true; im.frustumCulled = false; scene.add(im);
  const cc = new THREE.Color();
  const pz = p.position.z;
  for (let i = 0; i < N; i++) {
    let pos;
    const k = r();
    if (k < 0.45) pos = V3((r() - 0.5) * 0.22, s.y + 0.07 + 0.012 * r(), s.z + r() * (GAP + 0.22));          // プラグの上と根元
    else if (k < 0.75) pos = V3((r() - 0.5) * 0.34, s.y + (r() - 0.5) * 0.22, s.z + 0.01 + r() * GAP * 0.9); // 刃のすき間
    else pos = V3((r() - 0.5) * 0.58, s.y + 0.255 + 0.008 * r(), s.z - 0.03 + r() * 0.06);                  // 板の上の縁
    dust.push({ pos, rad: 0.008 + 0.016 * r(), at: lerp(TL.DUST.from - 1.5, TL.DUST.to, r() ** 1.5) });
    const g = 0.25 + 0.15 * r(); im.setColorAt(i, cc.setRGB(g, g * 0.93, g * 0.85));
  }
  // ふわふわ（大きな灰色の板）
  const fluff = [];
  for (let i = 0; i < 14; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), color: 0x6b6458, transparent: true, depthWrite: false, opacity: 0 })); sp.position.set((r() - 0.5) * 0.32, s.y + (r() - 0.3) * 0.2, s.z + 0.03 + r() * 0.1); scene.add(sp); fluff.push({ sp, at: lerp(TL.DUST.from, TL.DUST.to, r()), sc: 0.08 + 0.08 * r() }); }
  // 火花
  const sparkM = () => new THREE.SpriteMaterial({ map: softTex(), color: new THREE.Color(1.0, 0.7, 0.2).multiplyScalar(2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, depthTest: false });
  const starTex = canvasTex(256, 256, (g, w, h) => {
    g.translate(128, 128); g.fillStyle = '#fff';
    for (let i = 0; i < 8; i++) { const L = i % 2 ? 70 : 126; g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, -L); g.lineTo(7, 0); g.closePath(); g.fill(); g.restore(); }
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 40); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-40, -40, 80, 80);
  });
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, color: new THREE.Color(1.0, 0.55, 0.1).multiplyScalar(2.0), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 })); core.position.set(0.12, s.y - 0.03, s.z + GAP * 0.6 + 0.05); core.renderOrder = 5; scene.add(core);
  const bits = [];
  for (let i = 0; i < 18; i++) { const b = new THREE.Sprite(sparkM()); scene.add(b); const a = r() * TAU, e = (r() - 0.2) * 1.2; bits.push({ b, d: V3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.abs(Math.sin(a)) * 0.8 + 0.2).normalize(), v: 1.2 + 1.4 * r() }); }
  const flash = new THREE.PointLight(0xffd070, 0, 3, 1.5); flash.position.copy(core.position).add(V3(0, 0, 0.1)); scene.add(flash);
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3();
  function update(t) {
    dust.forEach((d, i) => { const k = sstep(d.at, d.at + 0.5, t) * d.rad; Mx.compose(d.pos, Q, S.set(k, k * 0.7, k)); im.setMatrixAt(i, Mx); });
    im.instanceMatrix.needsUpdate = true;
    for (const f of fluff) { const k = sstep(f.at, f.at + 0.6, t); f.sp.scale.setScalar(f.sc * k); f.sp.material.opacity = 0.6 * k; }
    // 一番近い火花
    let ts = -9; for (const x of TL.SPARKS) if (t >= x - 0.02) ts = x;
    const tau = t - ts, live = tau >= 0 && tau < 0.25;
    const f = live ? Math.exp(-tau * 12) : 0;
    core.scale.setScalar(0.75 * Math.min(1, tau / 0.03 + 0.3) * (live ? 1 : 0) + 0.001); core.material.opacity = f; core.material.rotation = ts * 3;
    flash.intensity = 0.5 * f;
    for (const b of bits) { if (!live) { b.b.material.opacity = 0; continue; } const q = core.position.clone().addScaledVector(b.d, b.v * tau * 1.1); q.y -= 2 * tau * tau; b.b.position.copy(q); b.b.scale.setScalar(0.06); b.b.renderOrder = 5; b.b.material.opacity = Math.max(0, 1 - tau / 0.25); }
    const p0 = V3(0.95, 1.55, 2.0), look = V3(0, 1.08, 0.1);
    cam.position.copy(p0).lerp(look, 0.06 * sstep(CUT.s3, CUT.s4, t)); cam.lookAt(look);
  }
  const near = t => TL.SPARKS.some(x => t > x - 0.1 && t < x + 0.3);
  return { scene, cam, update, samples: t => (near(t) ? 24 : 4), bloom: t => (near(t) ? 0.3 : 0.2) };
}

// ============ ④自分に挿した延長コード ＋ 最後 ============
function buildLoop(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  addRoom(scene);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [4, 12, 9], range: 7, env: 0.4 });
  const out = makeWallOutlet(); out.g.position.set(1.0, 0.95, 0); scene.add(out.g);
  const tap = makeTap(4); tap.g.position.set(0, 0, 2.3); scene.add(tap.g);
  // 自分のコードが手前で輪になり、自分の0番に挿さる
  const c0 = cordOut(tap);
  const loopPts = [V3(-1.3, 0.04, 2.35), V3(-1.25, 0.04, 3.1), V3(-0.7, 0.04, 3.65), V3(0.1, 0.04, 3.7), V3(0.6, 0.04, 3.25), V3(0.3, 0.04, 2.8), V3(-0.25, 0.06, 2.75)];
  const s0 = sock(tap, 0);
  const pl = makePlug(); pl.position.copy(s0); scene.add(pl);
  const top = s0.clone().add(V3(0, 0.33, 0));
  scene.add(makeCord([c0, c0.clone().add(V3(-0.15, -0.06, 0)), ...loopPts, top.clone().add(V3(0.05, 0.12, 0.35)), top.clone().add(V3(0, 0.17, 0.08)), top], WHITE));
  // 扇風機は3番へ
  const fan = makeFan(); fan.g.position.set(1.45, 0, 1.1); fan.g.rotation.y = -0.3; scene.add(fan.g);
  plugUp(scene, sock(tap, 3), [V3(0.8, 0.04, 2.0), V3(1.1, 0.04, 1.8), V3(1.35, 0.1, 1.55)], 0x2a2a2a);
  // 人物
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.scale.setScalar(1.25); scene.add(hero.g);
  const P = TL.LOOP, ft = TL.DUR - P.fan;
  function update(t) {
    // 扇風機：回り始めて、だんだん速くなる
    const tau = Math.max(0, t - P.fan);
    fan.blades.rotation.z = -Math.PI * TL.FAN_REV * tau * tau / ft;
    // 人物：首をかしげる→後ずさる
    const b = sstep(P.back0, P.back1, t);
    hero.g.position.set(lerp(-1.0, -2.1, b), 0.05 * Math.abs(Math.sin(TAU * 1.25 * Math.max(0, t - P.back0))) * (b > 0 && b < 1 ? 1 : 0), lerp(1.0, 0.75, b));
    hero.g.rotation.y = 0.6;
    const tilt = sstep(P.tilt - 0.6, P.tilt + 0.4, t) * (1 - sstep(P.fan + 0.6, P.back0, t));
    hero.head.rotation.set(0.35 * (1 - b) - 0.1 * b, 0.0, 0.35 * tilt);
    const sp = sstep(P.fan + 0.6, P.back0, t);
    hero.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * sp)); hero.mouth.scale.set(1, 0.5 + 1.6 * sp, 0.4);
    hero.armR.rotation.x = lerp(0, -1.3, sp); hero.armL.rotation.x = lerp(0, -1.1, sp);
    hero.armR.rotation.z = 0.1; hero.armL.rotation.z = -0.1;
    hero.inner.rotation.x = -0.12 * sp;
    // カメラ：真上寄りの寄り → 引いて扇風機と人物 → ゆっくり寄る
    const c = sstep(P.pull0, P.pull1, t), push = 0.04 * sstep(P.pull1, TL.DUR, t);
    const p = V3(lerp(0.0, 0.3, c), lerp(5.6, 5.0, c), lerp(4.7, 10.6, c)), look = V3(lerp(-0.3, 0, c), lerp(0, 1.3, c), lerp(2.85, 1.6, c));
    cam.position.copy(p).lerp(look, push); cam.lookAt(look);
    cam.fov = lerp(45, 52, c); cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: t => (t > P.fan ? 24 : t > P.pull0 && t < P.pull1 ? 8 : 4), bloom: () => 0.2 };
}

// ============ 自分で出す文字（番号・名前・説明文） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const base = 'opacity:0;left:540px;will-change:transform;text-align:center;';
  const num = mk(base + 'top:205px;font-size:64px;background:#e5484d;padding:2px 34px 8px;border-radius:999px;border:8px solid #000;-webkit-text-stroke:0;');
  const name = mk(base + 'top:340px;-webkit-text-stroke:10px #000;white-space:nowrap;line-height:1.1;');
  const desc = mk(base + 'top:1450px;font-size:62px;-webkit-text-stroke:8px #000;white-space:nowrap;line-height:1.3;');
  return function draw(t) {
    const n = pick(TL.NUMS, t);
    num.style.opacity = n ? 1 : 0; if (n) { num.textContent = n[2]; num.style.transform = 'translate(-50%,-50%)'; }
    const nm = pick(TL.NAMES, t);
    name.style.opacity = nm ? 1 : 0;
    if (nm) { name.innerHTML = nm[2]; name.style.fontSize = (nm[3] === 2 ? 80 : 96) + 'px'; name.style.top = (nm[3] === 2 ? 370 : 340) + 'px'; name.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - nm[0]) / 0.15))})`; }
    const d = pick(TL.DESCS, t);
    desc.style.opacity = d ? 1 : 0; if (d) { desc.innerHTML = d[2]; desc.style.top = (t >= CUT.s4 ? 1560 : 1450) + 'px'; desc.style.fontSize = (d[2].length > 24 ? 54 : 62) + 'px'; desc.style.transform = 'translate(-50%,-50%)'; }
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const octo = buildOcto(stage), bundle = buildBundle(stage), dust = buildDust(stage), loop = buildLoop(stage);
  const scenes = t => (t < CUT.s2 ? octo : t < CUT.s3 ? bundle : t < CUT.s4 ? dust : loop);
  const text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(scenes(t), t, FPS);
    ui.title(t, '危険な<b>配線</b><br>4選', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '危険な配線4選', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.18 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
