// 011 この皿タワー、何枚目で倒れる？
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makePlate, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'この皿タワー、何枚目で倒れる？', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, PLACE, N0, NMAX, STEP, countAt, theta } = TL;

// 見た目の曲がりの倍率（θ そのものは台本の式。絵だけ大きく曲げる。NOTES.md 参照）
const GAIN = n => 1.8 * Math.sqrt(12 / n);
// 店内のカメラの距離（台本は 12。主人公と電灯を画面に入れるため引いた）
const CAM_Z = 15;
const RIMS = [0xf5b301, 0xe5484d, 0x2f7df6, 0x22b573, 0xffffff];
const TABLE_X = 0.5, TABLE_TOP = 1.65;
const placeOf = i => (i < N0 ? -1 : PLACE[i - N0]);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// 下端を軸に回る壁の付け根
function hinge(scene, x, z) { const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); return g; }

function makeFly() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), M(0x111111, { roughness: 0.4 })));
  const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, 0.03, 0); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), wm); w.position.set(s * 0.05, 0, 0); w.rotation.x = -Math.PI / 2; p.add(w); g.add(p); return { p, s }; });
  g.scale.setScalar(2);
  return { g, wings };
}

function buildShop(stage) {
  const scene = new THREE.Scene(); const bgIn = new THREE.Color(0x2a1d14), bgOut = new THREE.Color(0xcfe3f2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [4, 12, 8], range: 10 });
  const lampLight = new THREE.PointLight(0xffd9a0, 6, 14); scene.add(lampLight);

  // 外の地面と遠くのビル（18.4秒から見える）
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0x9a9a9a, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; scene.add(ground);
  const br = rng(31), buildings = [];
  for (let i = 0; i < 8; i++) {
    const h = 6 + br() * 8, w = 4 + br() * 4;
    const b = mesh(new THREE.BoxGeometry(w, h, 4 + br() * 3), M([0xb8bec8, 0xd6d0c4, 0xa9b4c2][i % 3], { roughness: 0.9 }), false);
    b.position.set(-28 + i * 8 + (br() - 0.5) * 3, h / 2, -40 - br() * 15); scene.add(b); buildings.push(b);
  }

  // 床（木目）
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#b98552'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ad7a48' : '#c48e5c'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(70,40,15,.45)'; g.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [4, 4]);
  const floor = mesh(new THREE.PlaneGeometry(10, 11), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 2.5); scene.add(floor);

  // 壁（下端を軸に外へ倒れる）と天井
  const wallM = M(0xf6f1e7, { roughness: 0.9 });
  const back = hinge(scene, 0, -3); { const m = mesh(new THREE.BoxGeometry(10, 7, 0.2), wallM); m.position.set(0, 3.5, -0.1); back.add(m); }
  const norenT = canvasTex(1024, 300, (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 200px "Noto Sans CJK JP"';
    ['寿', '司', '屋'].forEach((c, i) => { const x = 170 + i * 342; g.fillStyle = '#1d2a4d'; g.fillRect(x - 140, 10, 280, 280); g.fillStyle = '#ffffff'; g.fillText(c, x, 158); });
  });
  const noren = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 1.32), new THREE.MeshStandardMaterial({ map: norenT, transparent: true, roughness: 0.9 })); noren.position.set(0.3, 5.7, 0.02); back.add(noren);
  const sides = [-1, 1].map(s => { const g = hinge(scene, s * 5, 1.5); const m = mesh(new THREE.BoxGeometry(0.2, 7, 9), wallM); m.position.set(s * 0.1, 3.5, 0); g.add(m); return { g, s }; });
  const ceil = mesh(new THREE.BoxGeometry(10, 0.2, 11), M(0xe9e2d4, { roughness: 0.9 }), false); ceil.position.set(0, 7.1, 2.5); scene.add(ceil);

  // 電灯（天井からつり下げ、地震でゆれ、崩れで床へ落ちる）
  const lamp = new THREE.Group(); scene.add(lamp);
  const cord = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8), M(0x222222), false); cord.position.y = -0.55; lamp.add(cord);
  const shade = mesh(new THREE.ConeGeometry(0.45, 0.3, 24, 1, true), M(0x333333, { side: THREE.DoubleSide }), false); shade.position.y = -1.15; lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), glowM(0xfff0c0, 2.2)); bulb.position.y = -1.4; lamp.add(bulb);

  // 机
  const top = mesh(new THREE.BoxGeometry(2.4, 0.15, 1.6), M(0xd9a05b, { roughness: 0.6 })); scene.add(top);
  const legs = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const p = new THREE.Group(); p.position.set(TABLE_X + sx * 1.08, 0, sz * 0.68); scene.add(p);
    const l = mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), M(0xa8743c)); l.position.y = 0.75; p.add(l); legs.push({ p, sx });
  }

  // 皿
  const plates = Array.from({ length: NMAX }, (_, i) => { const p = makePlate(RIMS[i % RIMS.length]); p.scale.setScalar(1.5); scene.add(p); return p; });
  // 手元の皿の山（小さい台の上）
  const side = mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), M(0x8a6a4a)); side.position.set(-2.6, 0.45, 0.6); scene.add(side);
  for (let i = 0; i < 10; i++) { const p = makePlate(RIMS[(i + 3) % RIMS.length]); p.scale.setScalar(1.5); p.position.set(-2.6, 0.9 + i * 0.1, 0.6); scene.add(p); }

  // 主人公と踏み台
  const stool = mesh(new THREE.BoxGeometry(1, 0.9, 1), M(0x8a6a4a)); stool.position.set(-1.7, 0.45, 0.3); scene.add(stool);
  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xf5b301, standing: true }); hero.g.scale.setScalar(1.3); hero.g.rotation.y = Math.PI / 2; scene.add(hero.g);
  const hand = hero.armR.children[1];

  const fly = makeFly(); scene.add(fly.g);

  // ひび
  const cracks = Array.from({ length: 8 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.07), new THREE.MeshBasicMaterial({ color: 0x111111 })); scene.add(m); return { m, a: i / 8 * TAU + 0.3, L: 3 + (i * 37 % 5) * 0.5 }; });
  // 煙
  const sr = rng(17), smoke = Array.from({ length: 20 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); scene.add(m); return { m, a: sr() * TAU, d: 4 + sr() * 5, s: 0.8 + sr() * 0.8, y: 0.5 + sr() * 2 }; });
  // がれき
  const rr = rng(23), rubble = [];
  const rubM = [M(0x8e8e8e, { roughness: 1 }), M(0xd8c8a8, { roughness: 1 })];
  while (rubble.length < 60) {
    const a = rr() * TAU, d = 2 + rr() * 7, s = 0.4 + rr() * 1.2, x = TABLE_X + Math.cos(a) * d, z = Math.sin(a) * d;
    const rx = rr() * TAU, ry = rr() * TAU, rz = rr() * TAU;
    if (Math.abs(x - TABLE_X) < 1.8 && z > 0) continue; // タワーの手前は空ける
    if (Math.hypot(x + 1.7, z - 0.3) < 1.4) continue; // 主人公の場所も空ける
    const m = mesh(new THREE.BoxGeometry(s, s * (0.4 + rr() * 0.6), s * (0.6 + rr() * 0.6)), rubM[rubble.length % 2]); m.position.set(x, s * 0.25, z); m.rotation.set(rx * 0.3, ry, rz * 0.3); scene.add(m); rubble.push(m);
  }

  const P = V3(), tgt = V3(), look = V3(), cpos = V3();
  // i 枚目（0から）の皿の位置と傾き（n 枚のタワーとして）
  function platePose(i, n, th, base, out) {
    const h = STEP * i, kk = i / n;
    out.set(TABLE_X + GAIN(n) * th * h * kk, base + h, 0);
    return -GAIN(n) * th * kk;
  }
  let topPlate = 0;
  function update(t) {
    const th = theta(t), n = countAt(t);
    // 机が折れる
    const br = clamp((t - T.table) / 0.3);
    const base = TABLE_TOP - 1.5 * br * br;
    top.position.set(TABLE_X, base - 0.075, 0);
    legs.forEach(l => { l.p.rotation.z = -l.sx * (70 * Math.PI / 180) * sstep(0, 1, br); });
    // 皿
    plates.forEach((p, i) => {
      const pt = placeOf(i);
      if (i < n) { const rz = platePose(i, n, th, base, p.position); p.rotation.set(0, 0, rz); p.scale.setScalar(1.5); return; }
      if (t < pt - 0.3) { p.scale.setScalar(0); p.position.set(0, -10, 0); return; }
      // 飛んでいる皿：右手から弧を描いてタワーの上へ
      const k = (t - (pt - 0.3)) / 0.3;
      hero.g.updateMatrixWorld(true); hand.getWorldPosition(P);
      const rz = platePose(i, i + 1, th, base, tgt);
      p.position.lerpVectors(P, tgt, k); p.position.y += 0.5 * 4 * k * (1 - k);
      p.rotation.set(0, 0, rz * k); p.scale.setScalar(1.5);
    });
    topPlate = n - 1;
    // 主人公
    const down = sstep(T.table, T.table + 0.3, t);
    hero.g.position.set(-1.7, 0.9 * (1 - down), 0.3);
    stool.scale.setScalar(t < T.table ? 1 : 0);
    let arm = 0;
    for (const p of PLACE) { const k = (t - (p - 0.5)) / 0.4; if (k > 0 && k < 1) arm = Math.max(arm, Math.sin(Math.PI * k)); }
    const freeze = Math.max(sstep(T.freeze1, T.freeze1 + 0.15, t) * (1 - sstep(T.freeze1End - 0.3, T.freeze1End, t)), sstep(T.fly2, T.fly2 + 0.15, t));
    hero.armR.rotation.x = lerp(-0.3 - 1.9 * arm, -1.5, freeze);
    hero.armL.rotation.x = lerp(-0.3, -1.5, freeze); hero.armR.rotation.z = 0.1; hero.armL.rotation.z = -0.1;
    const st = t - T.sneeze, sneeze = st > 0 && st < 0.3 ? Math.sin(Math.PI * st / 0.3) : 0;
    hero.head.rotation.x = 0.5 * sneeze;
    const scared = Math.max(freeze, sstep(T.table, T.table + 0.1, t) * (1 - sstep(16.8, 16.9, t)));
    hero.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * scared));
    hero.mouth.scale.set(1 + 0.3 * sneeze, 0.5 + 1.0 * scared + 1.2 * sneeze, 0.4);

    // ハエ：右上から来て、いちばん上の皿に止まる
    const topP = plates[topPlate];
    tgt.copy(topP.position).add(V3(0.1, 0.18, 0.15));
    const flyIn = (t0) => clamp((t - (t0 - 0.6)) / 0.6);
    let fk = -1, away = 0;
    if (t < T.fly1Leave + 0.8) { fk = flyIn(T.fly1); away = clamp((t - T.fly1Leave) / 0.8); }
    else fk = flyIn(T.fly2);
    const flying = fk < 1 || away > 0;
    if (fk <= 0) fly.g.position.set(0, -20, 0);
    else {
      const e = 1 - (1 - fk) ** 2, f = away;
      P.set(3, 3, 0.5).multiplyScalar(1 - e + f * f);
      fly.g.position.copy(tgt).add(P).add(V3(0.15 * Math.sin(t * 9) * (1 - e), 0.1 * Math.sin(t * 13) * (1 - e), 0));
    }
    fly.wings.forEach(w => { w.p.rotation.z = w.s * (flying ? 0.6 * Math.sin(TAU * 12 * t) : 0.15); });

    // 電灯：地震でゆれ、崩れで床へ落ちる
    const qe = sstep(T.quake, T.quake + 0.2, t) * (1 - sstep(T.quakeEnd - 0.2, T.quakeEnd, t));
    lamp.rotation.z = (35 * Math.PI / 180) * qe * Math.sin(TAU * 0.8 * (t - T.quake));
    const ld = t > T.collapse ? Math.min(5.3, 14.7 * (t - T.collapse) ** 2) : 0;
    lamp.position.set(2.2, 7 - ld, -1);
    lamp.updateMatrixWorld(true); bulb.getWorldPosition(lampLight.position);

    // 店が崩れる
    const cf = sstep(T.collapse, T.collapse + 1.0, t), fall = cf * Math.PI / 2;
    back.rotation.x = -fall;
    sides[0].g.rotation.z = fall; sides[1].g.rotation.z = -fall;
    ceil.visible = t < T.collapse;
    const ck = sstep(T.collapse, T.collapse + 0.6, t);
    cracks.forEach(c => { c.m.scale.set(ck * c.L, 1, ck > 0 ? 1 : 0); c.m.position.set(TABLE_X + Math.cos(c.a) * c.L * ck / 2, 0.012, Math.sin(c.a) * c.L * ck / 2); c.m.rotation.y = -c.a; });
    const sk = clamp((t - T.collapse) / 1.6);
    smoke.forEach(s => {
      if (sk <= 0 || sk >= 1) { s.m.scale.setScalar(0); return; }
      const d = 0.8 + s.d * Math.sqrt(sk); s.m.position.set(TABLE_X + Math.cos(s.a) * d, s.y + sk, Math.sin(s.a) * d);
      s.m.scale.setScalar(s.s * (0.6 + 1.4 * sk)); s.m.material.opacity = 0.7 * (1 - sk);
    });
    const out = t >= T.outside;
    scene.background = out ? bgOut : bgIn;
    rubble.forEach(r => { r.visible = out; }); buildings.forEach(b => { b.visible = out; });

    // カメラ
    const pull = sstep(T.collapse, T.outside, t);
    cpos.set(0.3, lerp(4.2, 6, pull), lerp(CAM_Z - 0.6 * clamp(t / T.table), 19, pull));
    look.set(0.3, lerp(3.6, 2.4, pull), 0);
    if (out) cpos.lerp(look, 0.04 * sstep(T.outside, TL.DUR, t));
    let sh = 0;
    if (t > T.quake && t < T.quakeEnd) sh = 0.12; else if (t > T.collapse && t < T.outside) sh = 0.15 * (1 - sstep(T.outside - 0.3, T.outside, t));
    cpos.x += sh * Math.sin(TAU * 10 * t); cpos.y += sh * 0.6 * Math.sin(TAU * 10 * t + 1.3);
    cam.position.copy(cpos); cam.lookAt(look);
  }
  const samples = t => ((t > T.quake && t < T.quakeEnd) || (t > T.collapse && t < T.outside) ? 16 : 8);
  // 吹き出しは画面の中央寄りに出す
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(1.3, 1.0, 0)) };
  return { scene, cam, update, samples, bloom: () => 0.3, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildShop(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'この皿タワー<br><b>何枚目で倒れる？</b>', { to: T.title });
    ui.header(t, '何枚目で倒れる？', { from: T.header, to: T.end });
    if (t >= T.counter && t < T.end) {
      const n = countAt(t);
      ui.counter(t, { pill: '皿', num: String(n), unit: '枚', color: n >= 19 ? '#ff5a3c' : '#ffe033', popAt: placeOf(n - 1) });
    }
    ui.bubble(t, TL.BUBBLES, main.anchors.hero(), main.cam, 0);
    ui.stamp(t, TL.STAMPS);
    for (const [text, a, b] of TL.NOTES) ui.note(t, text, a, b);
    ui.fade(t, TL.DUR, TL.DUR - T.end);
  }
  return { frame };
}
