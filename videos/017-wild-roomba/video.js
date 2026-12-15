// 017 野生のロボット掃除機
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 長さの単位は 1 = 10cm（この動画だけの決め）。部屋は1つで、場面ごとに掃除機・カメラ・光を置き直す。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '野生のロボット掃除機', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
const setGlow = (mat, hex, k) => mat.color.set(hex).multiplyScalar(k);

// 場面の番号（0: 題名 … 7: 戻れない者）
const STARTS = [0, CUT.s2, CUT.s3, CUT.s4, CUT.s5, CUT.s6, CUT.s7, CUT.s8];
const secOf = t => { let i = 0; STARTS.forEach((s, k) => { if (t >= s) i = k; }); return i; };

// ============ ロボット掃除機 ============
// 足元が原点、+z が前。body は高さ 0.45 の中心で回す（裏返し用）
function makeRoomba() {
  const g = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.45; g.add(body);
  const add = (m, x, y, z) => { m.position.set(x, y, z); body.add(m); return m; };
  add(mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.6, 48), M(0x2a2d33, { roughness: 0.35 })), 0, 0.05, 0);
  add(mesh(new THREE.CylinderGeometry(1.62, 1.66, 0.05, 48), M(0x3a3f48, { roughness: 0.2, metalness: 0.4 }), false), 0, 0.37, 0);
  const ring = add(mesh(new THREE.TorusGeometry(1.15, 0.045, 8, 64), M(0xb8bcc4, { metalness: 0.8, roughness: 0.25 }), false), 0, 0.4, 0); ring.rotation.x = Math.PI / 2;
  add(mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.09, 32), M(0xd8dce2, { roughness: 0.3 }), false), 0, 0.42, -0.1);
  const bRing = add(mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 32), M(0x8a8f98, { metalness: 0.6 }), false), 0, 0.43, -0.1); bRing.rotation.x = Math.PI / 2;
  // ランプ（ボタンの前）
  const ledM = glowM(0x3dff6a, 1.5);
  const led = add(new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 8, 0, TAU, 0, Math.PI / 2), ledM), 0, 0.39, 0.62);
  // 前半分のバンパー
  const bump_ = add(mesh(new THREE.CylinderGeometry(1.76, 1.76, 0.4, 48, 1, true, -Math.PI / 2 * 0.95, Math.PI * 0.95), M(0x141619, { roughness: 0.5, side: THREE.DoubleSide })), 0, -0.02, 0);
  // 前の窓（センサー）
  const win = add(mesh(new THREE.CylinderGeometry(1.77, 1.77, 0.12, 24, 1, true, -0.35, 0.7), M(0x050608, { roughness: 0.1, metalness: 0.5, side: THREE.DoubleSide }), false), 0, 0.1, 0);
  // 裏：底板・車輪2つ・回転ブラシ・前の小さい車
  add(mesh(new THREE.CylinderGeometry(1.64, 1.64, 0.03, 48), M(0x55585e)), 0, -0.26, 0);
  const wheels = [-1.05, 1.05].map(x => {
    const w = new THREE.Group(); add(w, x, -0.2, 0);
    const tire = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.22, 20), M(0x111111, { roughness: 0.9 })); tire.rotation.z = Math.PI / 2; w.add(tire);
    const hub = mesh(new THREE.BoxGeometry(0.24, 0.36, 0.08), M(0x9aa0a8, { metalness: 0.5 }), false); w.add(hub);
    return w;
  });
  const roller = new THREE.Group(); add(roller, 0, -0.28, 0.5);
  const rol = mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 16), M(0x2f9b5a, { roughness: 0.7 })); rol.rotation.z = Math.PI / 2; roller.add(rol);
  for (let i = 0; i < 4; i++) { const f = mesh(new THREE.BoxGeometry(1.5, 0.05, 0.36), M(0xffd23f), false); f.rotation.x = i * Math.PI / 4; roller.add(f); }
  add(mesh(new THREE.SphereGeometry(0.14, 12, 8), M(0xcccccc)), 0, -0.3, 1.25);
  // 右前の回るブラシ（3本毛）
  const brush = new THREE.Group(); add(brush, 1.05, -0.23, 1.05);
  brush.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12), M(0x222222), false));
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(); arm.rotation.y = i * TAU / 3; brush.add(arm);
    const b = mesh(new THREE.BoxGeometry(0.05, 0.03, 0.85), M(0xe5484d, { roughness: 0.6 }), false); b.position.set(0, -0.02, 0.45); b.rotation.x = 0.1; arm.add(b);
  }
  return { g, body, ledM, led, wheels, roller, brush };
}

// ============ 猫（香箱座り） ============
// 足元が原点、+z が前
function makeCat() {
  const g = new THREE.Group();
  const fur = M(0xe39a4c, { roughness: 0.85 }), dark = M(0xb8692b, { roughness: 0.85 }), white = M(0xfff4e6, { roughness: 0.85 }), pink = M(0xf2a0a8);
  const torso = mesh(new THREE.CapsuleGeometry(1.25, 2.4, 8, 20), fur); torso.rotation.x = Math.PI / 2; torso.scale.set(1, 1, 0.85); torso.position.set(0, 1.05, -0.3); g.add(torso);
  // 背中の縞
  for (let i = 0; i < 3; i++) { const s = mesh(new THREE.TorusGeometry(1.2, 0.12, 6, 24, Math.PI * 0.8), dark, false); s.rotation.set(0, Math.PI / 2, Math.PI * 0.1); s.position.set(0, 1.1, -1.5 + i * 0.9); s.scale.set(1, 0.88, 1); g.add(s); }
  // 前足
  for (const x of [-0.55, 0.55]) { const p = mesh(new THREE.SphereGeometry(0.38, 12, 10), white); p.scale.set(1, 0.7, 1.3); p.position.set(x, 0.28, 1.7); g.add(p); }
  const head = new THREE.Group(); head.position.set(0, 2.1, 1.65); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(1.0, 24, 18), fur));
  const muz = mesh(new THREE.SphereGeometry(0.45, 16, 12), white, false); muz.scale.set(1.2, 0.8, 0.8); muz.position.set(0, -0.3, 0.75); head.add(muz);
  const nose = mesh(new THREE.SphereGeometry(0.09, 8, 6), pink, false); nose.position.set(0, -0.12, 1.0); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.4, 0.75, 4), fur); ear.position.set(0.5 * s, 0.85, 0); ear.rotation.set(0, Math.PI / 4, -0.35 * s); head.add(ear);
    const inner = mesh(new THREE.ConeGeometry(0.22, 0.45, 4), pink, false); inner.position.set(0.5 * s, 0.82, 0.12); inner.rotation.set(0, Math.PI / 4, -0.35 * s); head.add(inner);
    const eye = mesh(new THREE.SphereGeometry(0.15, 12, 8), M(0x1a1a1a, { roughness: 0.2 }), false); eye.scale.set(1, 1.2, 0.6); eye.position.set(0.37 * s, 0.12, 0.87); head.add(eye);
  }
  // しっぽ（根元を軸に揺らす）
  const tail = new THREE.Group(); tail.position.set(0, 0.7, -2.6); g.add(tail);
  const curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0.6, -0.2, -0.8), V3(1.6, -0.3, -0.6), V3(2.0, -0.3, 0.6), V3(1.8, -0.2, 1.6)]);
  tail.add(mesh(new THREE.TubeGeometry(curve, 40, 0.26, 10), fur));
  return { g, head, tail };
}

// ============ 部屋 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xd8cfc0);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  const sun = lights(scene, stage, { amb: 0.5, sun: 1.5, range: 14, env: 0.35 }); scene.add(sun.target);
  const hemi = scene.children.find(o => o.isHemisphereLight);
  // 床：フローリング（板 8枚で 9.6）
  const woodT = canvasTex(512, 512, (g, w, h) => {
    const r = rng(17);
    for (let i = 0; i < 8; i++) {
      const c = 150 + Math.floor(r() * 30); g.fillStyle = `rgb(${c + 26},${Math.floor(c * 0.72)},${Math.floor(c * 0.42)})`; g.fillRect(0, i * 64, w, 64);
      for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(90,50,20,.12)'; g.fillRect(0, i * 64 + 6 + r() * 52, w, 2); }
      g.fillStyle = 'rgba(50,25,8,.7)'; g.fillRect(0, i * 64, w, 2); g.fillRect(Math.floor(r() * w), i * 64, 3, 64);
    }
  }, [9.4, 5.7]);
  const floor = mesh(new THREE.PlaneGeometry(90, 55), M(0xffffff, { map: woodT, roughness: 0.45 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = -2.5; scene.add(floor);
  // 玄関：上がり框と土間（段差 2.0）
  const frame = mesh(new THREE.BoxGeometry(90, 2.0, 0.8), M(0x6b4426, { roughness: 0.5 })); frame.position.set(0, -1.0, 24.6); scene.add(frame);
  const tileT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#8d8f93'; g.fillRect(0, 0, w, h); g.fillStyle = '#6f7175'; g.fillRect(0, 0, w, 4); g.fillRect(0, 0, 4, h); }, [30, 8]);
  const genkan = mesh(new THREE.PlaneGeometry(90, 25), M(0xffffff, { map: tileT, roughness: 0.8 }), false); genkan.rotation.x = -Math.PI / 2; genkan.position.set(0, -2.0, 37.5); scene.add(genkan);
  // 靴（土間に1足）
  for (const x of [-3.2, -1.6]) { const sh = mesh(new RoundedBoxGeometry(1.1, 0.9, 2.8, 3, 0.3), M(0x2b3a55, { roughness: 0.6 })); sh.position.set(x, -1.55, 31); scene.add(sh); }
  // 壁と幅木
  const wallM = M(0xeee6d8, { roughness: 0.95 });
  const back = mesh(new THREE.PlaneGeometry(90, 40), wallM, false); back.position.set(0, 20, -30); scene.add(back);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(55, 40), wallM, false); w.rotation.y = -s * Math.PI / 2; w.position.set(45 * s, 20, -2.5); scene.add(w); }
  const base = mesh(new THREE.BoxGeometry(90, 0.8, 0.2), M(0xffffff), false); base.position.set(0, 0.4, -29.9); scene.add(base);
  // 窓（光る板＋枠）
  const winM = glowM(0xbfe6ff, 1.3);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), winM); win.position.set(-8, 12, -29.8); scene.add(win);
  const frM = M(0xffffff, { roughness: 0.4 });
  for (const [w, h, x, y] of [[16.6, 0.5, -8, 18], [16.6, 0.5, -8, 6], [0.5, 12.4, -16, 12], [0.5, 12.4, 0, 12], [0.3, 12, -8, 12]]) { const f = mesh(new THREE.BoxGeometry(w, h, 0.4), frM, false); f.position.set(x, y, -29.6); scene.add(f); }
  // ソファ（座面高 4.2、脚 1.3）
  const sofaM = M(0x56708f, { roughness: 0.9 }), legM = M(0x3a2414, { roughness: 0.5 });
  const sofa = new THREE.Group(); sofa.position.set(0, 0, -22); scene.add(sofa);
  const sb = (w, h, d, x, y, z, r = 0.5) => { const m = mesh(new RoundedBoxGeometry(w, h, d, 3, r), sofaM); m.position.set(x, y, z); sofa.add(m); };
  sb(22, 1.6, 9, 0, 2.1, 0, 0.3); sb(10.2, 1.2, 7, -5.3, 3.4, 0.8); sb(10.2, 1.2, 7, 5.3, 3.4, 0.8); sb(20, 5.5, 2.2, 0, 4.9, -3.4); sb(2, 3.6, 9, -10.5, 4.0, 0); sb(2, 3.6, 9, 10.5, 4.0, 0);
  for (const x of [-10, 10]) for (const z of [-3.8, 3.8]) { const l = mesh(new THREE.CylinderGeometry(0.3, 0.2, 1.3, 10), legM); l.position.set(x, 0.65, z); sofa.add(l); }
  const pillow = mesh(new RoundedBoxGeometry(4, 3.6, 1.2, 3, 0.5), M(0xf0c75e, { roughness: 0.9 })); pillow.position.set(7, 5.6, -1.6); pillow.rotation.set(-0.2, -0.2, 0.1); sofa.add(pillow);
  // ローテーブル（高さ 4）
  const tblM = M(0x8a5a34, { roughness: 0.45 });
  const top = mesh(new THREE.BoxGeometry(12, 0.6, 6), tblM); top.position.set(0, 3.7, -6); scene.add(top);
  for (const x of [-5.4, 5.4]) for (const z of [-3.6, -8.4]) { const l = mesh(new THREE.BoxGeometry(0.6, 3.4, 0.6), tblM); l.position.set(x, 1.7, z); scene.add(l); }
  const mug = mesh(new THREE.CylinderGeometry(0.5, 0.45, 1.0, 16), M(0xffffff, { roughness: 0.3 })); mug.position.set(2, 4.5, -5); scene.add(mug);
  // ラグ
  const rugT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d9c9a8'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8a27a'; for (let i = 0; i < 8; i++) g.fillRect(0, i * 32 + 12, w, 6); g.strokeStyle = '#8a6f4a'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); });
  const rug = mesh(new THREE.BoxGeometry(24, 0.1, 14), M(0xffffff, { map: rugT, roughness: 1 }), false); rug.position.set(0, 0.05, -6); scene.add(rug);
  // 観葉植物
  const pot = mesh(new THREE.CylinderGeometry(1.6, 1.2, 3, 20), M(0xc8643c, { roughness: 0.7 })); pot.position.set(15, 1.5, -24); scene.add(pot);
  const leafM = M(0x2f7d3a, { roughness: 0.6, side: THREE.DoubleSide }), lr = rng(23);
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * TAU + lr(), tilt = 0.3 + 0.5 * lr(), len = 5 + 3 * lr();
    const st = new THREE.Group(); st.position.set(15, 3, -24); st.rotation.set(0, a, tilt); scene.add(st);
    const lf = mesh(new THREE.SphereGeometry(1, 12, 8), leafM); lf.scale.set(0.35, len / 2, 0.9); lf.position.y = len / 2; st.add(lf);
  }
  // 電源コード（右の壁のコンセントから床へ）
  const cordM = M(0x0c0c0e, { roughness: 0.45 });
  const cordPts = [V3(44.8, 1.5, 4), V3(43, 0.2, 4.5), V3(37, 0.2, 8), V3(31, 0.2, 5), V3(25.5, 0.2, 8.5), V3(21, 0.2, 6), V3(16, 0.2, 10), V3(8, 0.2, 9)];
  scene.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 160, 0.22, 8), cordM));
  const outlet = mesh(new THREE.BoxGeometry(0.2, 2.2, 1.4), M(0xf4f4f4), false); outlet.position.set(44.9, 1.8, 4); scene.add(outlet);
  // 巻きついたコード（④でだけ出す）
  const wrap = new THREE.Group(); scene.add(wrap);
  for (let i = 0; i < 2; i++) { const w = mesh(new THREE.TorusGeometry(1.85 - i * 0.05, 0.2, 8, 48), cordM); w.rotation.set(Math.PI / 2 + 0.18 * (i ? -1 : 1), 0, 0); w.position.y = 0.35 + i * 0.35; wrap.add(w); }
  // ほこりの玉（③）
  const dustM = M(0x9a9a9a, { roughness: 1 }), dr = rng(31);
  const dust = TL.DUST.xs.map(x => {
    const d = new THREE.Group(); scene.add(d);
    for (let k = 0; k < 7; k++) { const s = mesh(new THREE.SphereGeometry(0.22 + 0.16 * dr(), 10, 8), dustM); s.position.set((dr() - 0.5) * 0.6, (dr() - 0.5) * 0.4, (dr() - 0.5) * 0.6); d.add(s); }
    return { d, x };
  });
  // 充電台（背板の前面に緑のランプ）
  const dock = new THREE.Group(); dock.position.set(-18, 0, -27); scene.add(dock);
  const dkM = M(0x24262b, { roughness: 0.35 });
  const plate = mesh(new THREE.BoxGeometry(4, 0.15, 2.4), dkM); plate.position.set(0, 0.075, 0.2); dock.add(plate);
  const backP = mesh(new RoundedBoxGeometry(4, 2.6, 1.2, 3, 0.3), dkM); backP.position.set(0, 1.3, -1.3); dock.add(backP);
  const dockLedM = glowM(0x3dff6a, 1.5); const dLed = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12), dockLedM); dLed.rotation.x = Math.PI / 2; dLed.position.set(0, 2.1, -0.68); dock.add(dLed);
  // 掃除機（主役と迷子）、猫
  const hero = makeRoomba(); scene.add(hero.g);
  const lost = makeRoomba(); lost.g.position.set(-4, 0, -21); lost.g.rotation.y = 0.5; scene.add(lost.g);
  const cat = makeCat(); cat.g.position.y = 0.42; hero.body.add(cat.g);
  // ランプの照り返し
  const redL = new THREE.PointLight(0xff2a2a, 0, 4, 2); scene.add(redL);
  // 場面ごとの光：[太陽の色, 太陽, 空の色, 空, 窓の色, 窓の明るさ, 背景]
  const LIGHT = {
    day: [0xfff2dd, 1.5, 0xffffff, 0.55, 0xbfe6ff, 1.3, 0xd8cfc0, 0.35],
    dusk: [0xff7a2a, 2.6, 0xff8a4a, 0.22, 0xff8a3a, 1.8, 0x6b4a3a, 0.15],
    night: [0x8aa6ff, 0.12, 0x5a6a9a, 0.06, 0x1c2a55, 0.8, 0x10141f, 0.04],
  };
  const setLight = (k, focus, off) => {
    const L = LIGHT[k]; sun.color.set(L[0]); sun.intensity = L[1]; hemi.color.set(L[2]); hemi.groundColor.set(0x554433); hemi.intensity = L[3];
    setGlow(winM, L[4], L[5]); scene.background.set(L[6]); scene.environmentIntensity = L[7];
    sun.target.position.copy(focus); sun.position.copy(focus).add(off);
  };
  const place = (r, x, z, h) => { r.g.position.set(x, 0, z); r.g.rotation.y = h; };
  const spin = (r, t, run = 1) => { r.brush.rotation.y = -TAU * 4 * t * run; r.roller.rotation.x = TAU * 3 * t * run; r.wheels.forEach(w => { w.rotation.x = TAU * 1.2 * t * run; }); };
  // 経路 (x, z) の向き（+z が 0）
  const head = (f, t) => { const a = f(t), b = f(t + 0.02); return Math.atan2(b[0] - a[0], b[1] - a[1]); };

  function update(t) {
    const sec = secOf(t);
    // 既定の状態
    hero.body.rotation.set(0, 0, 0); hero.body.position.set(0, 0.45, 0); hero.g.visible = true;
    cat.g.scale.setScalar(0); wrap.scale.setScalar(0); dust.forEach(o => o.d.scale.setScalar(0));
    setGlow(hero.ledM, 0x3dff6a, 1.5); setGlow(lost.ledM, 0x000000, 0); setGlow(dockLedM, 0x3dff6a, 0.25); redL.intensity = 0;
    lost.g.rotation.y = 0.5;
    cam.fov = 50;
    if (sec === 0) {
      // 題名：こちらへ進む
      const z = 1 + 2 * t; place(hero, 6, z, 0); spin(hero, t);
      setLight('day', V3(6, 0, 3), V3(-10, 18, -14));
      cam.fov = 45; cam.position.set(6.5, 1.4, 13 + 0.6 * t); cam.lookAt(5.6, 1.6, z);
    } else if (sec === 1) {
      // 平原：横から。奥にテーブルとソファの脚
      const k = (t - CUT.s2) / (CUT.s3 - CUT.s2), x = lerp(-14, -2, k); place(hero, x, 3, Math.PI / 2); spin(hero, t);
      setLight('day', V3(x, 0, -4), V3(-10, 18, -14));
      const cx = lerp(-11, -4, k); cam.position.set(cx, 1.1, 15); cam.lookAt(cx, 2.6, -2);
    } else if (sec === 2) {
      // ほこり：正面寄りから
      const D = TL.DUST, k = (t - CUT.s3) / (CUT.s4 - CUT.s3), x = lerp(D.from, D.to, k); place(hero, x, D.z, Math.PI / 2); spin(hero, t);
      dust.forEach((o, i) => {
        const a = clamp((x + 1.5 - o.x) / 0.9); // 前の縁が届いてから縮む
        o.d.scale.setScalar(1 - a); o.d.position.set(o.x - 0.6 * a, 0.35 - 0.2 * a, D.z + 0.6 * Math.sin(i * 2.3) + 0.4 * a * Math.sin(i * 2.3));
        o.d.rotation.y = 6 * a;
      });
      setLight('day', V3(x, 0, D.z), V3(-10, 18, -14));
      cam.fov = 48; cam.position.set(x + 8, 1.6, D.z + 9); cam.lookAt(x + 0.8, 0.8, D.z);
    } else if (sec === 3) {
      // コード：近づいてからまる
      const C = TL.CORD, P = [25.5, 8.3];
      const path = tt => { const k = sstep(CUT.s4, C.reach, tt); return [lerp(18, P[0], k), lerp(3.5, P[1], k)]; };
      const [x, z] = path(t), stuck = t >= C.reach;
      const wig = stuck ? 0.6 * Math.sin(TAU * 2.5 * (t - C.reach)) * sstep(C.reach, C.reach + 0.3, t) : 0;
      const h0 = head(path, Math.min(t, C.reach - 0.05));
      place(hero, x + (stuck ? 0.12 * Math.sin(TAU * 5 * t) : 0), z, h0 + wig); spin(hero, t, stuck ? 1.8 : 1);
      hero.body.rotation.z = stuck ? 0.05 * Math.sin(TAU * 3.7 * t) : 0;
      wrap.scale.setScalar(sstep(C.reach, C.reach + 0.4, t)); wrap.position.set(x, 0, z); wrap.rotation.y = 0.7 * wig;
      if (t >= C.red) { const on = Math.sin(TAU * 3 * (t - C.red)) > 0 ? 1 : 0.15; setGlow(hero.ledM, 0xff2a2a, 2.2 * on); redL.intensity = 6 * on; redL.position.set(x, 1.4, z); }
      setLight('day', V3(x, 0, z), V3(-10, 18, -14));
      cam.fov = 48; cam.position.set(x + 4.5, 3.6, z + 10); cam.lookAt(x - 0.3, 0.4, z);
    } else if (sec === 4) {
      // 段差：縁を越えて裏返しに落ちる
      const S = TL.STEP, X = -10, tau = t - S.edge;
      if (tau < 0) { place(hero, X, 25 - 3.4 * (S.edge - t), 0); spin(hero, t); }
      else {
        place(hero, X, 25, 0);
        const f = sstep(0, S.land - S.edge, tau), fall = clamp(tau / (S.land - S.edge));
        hero.body.rotation.x = Math.PI * f;
        hero.body.position.set(0, lerp(0.45, -2 + 0.45, fall * fall) + 0.35 * bump(tau, 0.75, 0.15), 1.7 + 0.8 * f);
        spin(hero, t, t > S.spin ? 3 : 1.5);
        if (t > S.spin) hero.wheels.forEach((w, i) => { w.rotation.x = TAU * 3 * (t - S.spin) * (i ? 1 : -1); });
      }
      setLight('day', V3(X, -2, 25), V3(-10, 18, -14));
      const z = hero.g.position.z + hero.body.position.z;
      const back = sstep(S.edge, S.land + 0.4, t);
      cam.fov = 55; cam.position.set(X - 9 + 1.5 * back, 1.0 - 1.4 * back, z + 2 + 1.5 * back); cam.lookAt(X, -0.6 - 0.8 * back, z);
    } else if (sec === 5) {
      // 猫：上に乗って運ばれる
      const k = (t - CUT.s6) / (CUT.s7 - CUT.s6), x = lerp(12, -6, k); place(hero, x, 6, -Math.PI / 2); spin(hero, t);
      cat.g.scale.setScalar(1); cat.head.rotation.set(0.15 * Math.sin(TAU * 0.3 * t), 0.7 * Math.sin(TAU * 0.25 * (t - CUT.s6)) - 0.3, 0); cat.tail.rotation.y = 0.35 * Math.sin(TAU * 0.6 * t);
      setLight('day', V3(x, 0, 6), V3(-10, 18, -14));
      cam.fov = 45; const cx = lerp(10, -4, k); cam.position.set(cx, 3.0, 25); cam.lookAt(cx, 2.4, 4);
    } else if (sec === 6) {
      // 巣：夕方、充電台へ
      const D = TL.DOCK;
      const path = tt => { const a = sstep(CUT.s7, D.in - 0.6, tt), b = sstep(D.in - 0.8, D.in, tt); return [lerp(-10, -18, a), lerp(lerp(-11, -21.5, a), -26.0, b)]; };
      const [x, z] = path(t); place(hero, x, z, t < D.in - 0.05 ? head(path, t) : Math.PI); spin(hero, t, t < D.in ? 1 : 0);
      const blink = t < D.in ? 1.5 : 0.25 + 1.4 * (0.5 - 0.5 * Math.cos(TAU * (t - D.in) / 2));
      setGlow(hero.ledM, 0x3dff6a, blink); setGlow(dockLedM, 0x3dff6a, 1.2);
      setLight('dusk', V3(-16, 0, -22), V3(16, 6, 9));
      const push = sstep(CUT.s7, CUT.s8, t);
      cam.fov = 50; cam.position.set(-16.5, 4.0 - 0.5 * push, -9 - 3 * push); cam.lookAt(-17, 3.0, -26);
    } else {
      // 戻れない者：夜、ソファの下
      place(hero, -18, -26.0, Math.PI); spin(hero, 0, 0);
      lost.g.rotation.y = 0.5 + 0.07 * bump(t, 22.7, 0.12) - 0.07 * bump(t, 23.3, 0.12);
      const on = t < CUT.off ? 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(TAU * (t - CUT.s8))) : 0;
      setGlow(lost.ledM, 0xff2a2a, 1.6 * on); redL.intensity = 8 * on; redL.position.set(-3.8, 1.1, -19.8);
      setGlow(dockLedM, 0x3dff6a, 0.6);
      setLight('night', V3(-4, 0, -18), V3(4, 10, -16));
      const k = sstep(CUT.s8, CUT.end, t);
      cam.fov = 40; cam.position.set(-4, 1.15, -9 - 3 * k); cam.lookAt(-4, 0.7, -21);
    }
    cam.updateProjectionMatrix();
  }
  const samples = t => { const s = secOf(t); return s === 3 || s === 4 ? 16 : 8; };
  return { scene, cam, update, samples, bloom: () => 0.35 };
}

// ============ 語りの字幕（自前の文字） ============
function createSub() {
  const e = document.createElement('div'); e.className = 't';
  e.style.cssText = 'opacity:0;left:540px;top:1440px;font-size:64px;line-height:1.25;-webkit-text-stroke:12px #000;will-change:transform;';
  document.getElementById('ui').appendChild(e);
  return t => {
    const l = TL.LINES.find(x => t >= x[0] && t < x[1]);
    e.style.opacity = l ? clamp((t - l[0]) / 0.15) : 0;
    if (l) { e.innerHTML = l[2]; e.style.transform = 'translate(-50%,0)'; }
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), sub = createSub();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '野生の<br><b>ロボット掃除機</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '野生のロボット掃除機', { from: TL.HEADER[0], to: TL.HEADER[1] });
    sub(t);
    ui.stamp(t, [[TL.CORD.stamp, 'エラー 2', TL.CORD.stampLen]]);
    for (const c of STARTS.slice(1)) ui.fade(t, c, TL.FADE);
    ui.fade(t, CUT.end, TL.END_FADE);
  }
  return { frame };
}
