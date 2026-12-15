// 110 【速報】靴下の片方が消える先、ついに判明
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { FPS, DUR, CUT, T } from './timeline.js';

export const meta = { title: '【速報】靴下の片方が消える先、ついに判明', duration: DUR, fps: FPS };

const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const span = (t, [a, b]) => sstep(a, b, t);

// ============ 靴下 ============
// 立てた向き：足の裏が y=0、つま先が +z。高さ約 0.43（はき口まで）
function sockGeos() {
  const leg = new THREE.CylinderGeometry(0.085, 0.085, 0.34, 20, 1, true); leg.translate(0, 0.25, 0);
  const foot = new THREE.CapsuleGeometry(0.08, 0.22, 6, 16); foot.rotateX(Math.PI / 2); foot.translate(0, 0.08, 0.12);
  const body = mergeGeometries([leg.toNonIndexed(), foot.toNonIndexed()]);
  const heel = new THREE.SphereGeometry(0.09, 16, 12); heel.translate(0, 0.085, -0.005);
  const toe = new THREE.SphereGeometry(0.087, 16, 12); toe.scale(1, 1, 1.15); toe.translate(0, 0.08, 0.235);
  const cuff = new THREE.CylinderGeometry(0.093, 0.093, 0.09, 20, 1, true); cuff.translate(0, 0.39, 0);
  const rim = new THREE.TorusGeometry(0.089, 0.012, 8, 20); rim.rotateX(Math.PI / 2); rim.translate(0, 0.435, 0);
  const accent = mergeGeometries([heel.toNonIndexed(), toe.toNonIndexed(), cuff.toNonIndexed(), rim.toNonIndexed()]);
  return { body, accent };
}
const GEO = sockGeos();
// 柄（白と灰の濃淡。色は材質の色で付ける）
const PATTERNS = [
  canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, w, h / 2); }, [1, 5]),
  canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillStyle = '#6a6a6a'; for (const [x, y] of [[16, 16], [48, 48]]) { g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); } }, [4, 4]),
  canvasTex(8, 8, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }),
];
const heroTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#3d8be0'; g.fillRect(0, 0, w, h / 2); }, [1, 5]);

// 主役のしま模様（水色と白、はき口とかかと・つま先は紺）
function makeSock(tex = heroTex, accent = 0x1d2f6b, color = 0xffffff) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  inner.add(mesh(GEO.body, M(color, { map: tex, roughness: 0.95, side: THREE.DoubleSide })));
  inner.add(mesh(GEO.accent, M(accent, { roughness: 0.9, side: THREE.DoubleSide })));
  return { g, inner };
}
// 小さな発信機（黒い箱と赤いランプ）。靴下のはき口の外側に付ける
function makeTag() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.11, 0.13, 0.05, 3, 0.015), M(0x22252b, { roughness: 0.4 })));
  const ant = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.12), M(0x22252b)); ant.position.set(0.035, 0.12, 0); g.add(ant);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), glowM(0xff2020, 1)); led.position.set(0, 0.03, 0.03); g.add(led);
  return { g, led };
}
const blink = (tag, t, on) => { const lit = on && (t * 2.5) % 1 < 0.45; tag.led.material.color.setHex(lit ? 0xff2020 : 0x401010).multiplyScalar(lit ? 6 : 1); };
const TAG_POS = V3(0, 0.37, 0.1); // 靴下の中での発信機の位置

// たくさんの靴下（柄3種）。set(i, 位置, 回転, 拡大率) のあと flush()
const SOCK_COLS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xff8a00, 0xf2f2f2, 0x333842, 0xff7eb6, 0x6ad1e3, 0x8b5a2b];
function makeSockSwarm(n, seed) {
  const r = rng(seed), g = new THREE.Group(), c = new THREE.Color();
  const pat = Array.from({ length: n }, () => Math.floor(r() * 3)), slot = [];
  const counts = [0, 0, 0]; for (const p of pat) slot.push(counts[p]++);
  const bodies = counts.map((k, p) => new THREE.InstancedMesh(GEO.body, M(0xffffff, { map: PATTERNS[p], roughness: 0.95, side: THREE.DoubleSide }), Math.max(1, k)));
  const acc = new THREE.InstancedMesh(GEO.accent, M(0xffffff, { roughness: 0.9, side: THREE.DoubleSide }), n);
  for (let i = 0; i < n; i++) {
    const a = SOCK_COLS[Math.floor(r() * SOCK_COLS.length)], b = SOCK_COLS[Math.floor(r() * SOCK_COLS.length)];
    bodies[pat[i]].setColorAt(slot[i], c.setHex(a)); acc.setColorAt(i, c.setHex(b === a ? 0xffffff : b));
  }
  for (const m of [...bodies, acc]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  const X = new THREE.Matrix4(), S = V3();
  return {
    g, n,
    set(i, pos, quat, s) { X.compose(pos, quat, S.set(s, s, s)); bodies[pat[i]].setMatrixAt(slot[i], X); acc.setMatrixAt(i, X); },
    flush() { for (const m of [...bodies, acc]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } },
  };
}

// ============ 人物 ============
function addHandMarkers(f) {
  for (const a of [f.armR, f.armL]) { const h = new THREE.Object3D(); h.position.y = -0.86; a.add(h); a.hand = h; }
}
// 調査員：白衣・めがね
function makeResearcher() {
  const f = makeFigure({ shirt: 0xf4f6f8, standing: true }); addHandMarkers(f);
  const coat = mesh(new THREE.CylinderGeometry(0.52, 0.62, 0.7, 24, 1, true), M(0xf4f6f8, { side: THREE.DoubleSide })); coat.position.y = 0.95; f.inner.add(coat);
  const shirt = mesh(new THREE.ConeGeometry(0.16, 0.42, 3), M(0x3a6fd8)); shirt.rotation.x = Math.PI; shirt.position.set(0, 1.95, 0.46); shirt.scale.z = 0.3; f.inner.add(shirt);
  const hair = mesh(new THREE.SphereGeometry(0.565, 24, 12, 0, TAU, 0, 1.25), M(0x4a3426)); hair.rotation.x = -0.35; f.head.add(hair);
  const gm = M(0x222222, { roughness: 0.3 });
  for (const x of [-0.2, 0.2]) { const r = mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 24), gm); r.position.set(x, 0.07, 0.5); f.head.add(r); }
  const br = mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), gm); br.position.set(0, 0.09, 0.53); f.head.add(br);
  return f;
}
// 記者：スーツ・ネクタイ・マイク。足は片方だけ靴下（もう片方ははだし）
function makeReporter() {
  const f = makeFigure({ shirt: 0x1f2a44, standing: true }); addHandMarkers(f);
  const collar = mesh(new THREE.ConeGeometry(0.2, 0.5, 3), M(0xffffff)); collar.rotation.x = Math.PI; collar.position.set(0, 1.92, 0.44); collar.scale.z = 0.3; f.inner.add(collar);
  const tie = mesh(new THREE.BoxGeometry(0.1, 0.5, 0.04), M(0xc81e2a)); tie.position.set(0, 1.78, 0.5); tie.rotation.x = -0.18; f.inner.add(tie);
  const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, 1.2), M(0x1d1a18)); hair.rotation.x = -0.4; f.head.add(hair);
  // マイク（左手。持ち手の先が腕の向きにのびる）
  const mic = new THREE.Group(); mic.position.y = -0.86; f.armL.add(mic);
  const hdl = mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.42, 12), M(0x1b1b1b)); hdl.position.y = -0.2; mic.add(hdl);
  const flag = mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), M(0x2f7df6)); flag.position.y = -0.36; mic.add(flag);
  const ball = mesh(new THREE.SphereGeometry(0.1, 16, 12), M(0x555a60, { roughness: 0.5, metalness: 0.4 })); ball.position.y = -0.5; mic.add(ball);
  // 脚を短くして足首を見せる
  for (const c of f.inner.children) { const p = c.geometry && c.geometry.parameters; if (p && p.radius === 0.16 && p.length === 0.75) { c.position.y += 0.2; } }
  const skin = M(0xffd9b3, { roughness: 0.7 }), sockM = M(0x4b5262, { roughness: 0.95 }), sockA = M(0xb4bcc8, { roughness: 0.95 });
  // 左足：濃い灰色の靴下（かかととつま先は明るい灰）
  const L = new THREE.Group(); L.position.set(-0.22, 0, 0); f.g.add(L);
  const la = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.42, 16), sockM); la.position.y = 0.28; L.add(la);
  const lf = mesh(new RoundedBoxGeometry(0.27, 0.17, 0.5, 4, 0.08), sockM); lf.position.set(0, 0.085, 0.14); L.add(lf);
  const lt = mesh(new THREE.SphereGeometry(0.14, 16, 12), sockA); lt.scale.set(1, 0.62, 0.8); lt.position.set(0, 0.085, 0.33); L.add(lt);
  const lh = mesh(new THREE.SphereGeometry(0.13, 16, 12), sockA); lh.scale.set(1, 0.8, 0.7); lh.position.set(0, 0.1, -0.06); L.add(lh);
  // 右足：はだし（足首・甲・指5本）
  const R = new THREE.Group(); R.position.set(0.22, 0, 0); f.g.add(R);
  const ra = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 16), skin); ra.position.y = 0.28; R.add(ra);
  const rf = mesh(new RoundedBoxGeometry(0.25, 0.14, 0.44, 4, 0.06), skin); rf.position.set(0, 0.07, 0.12); R.add(rf);
  [[0.075, 0.055], [0.02, 0.042], [-0.03, 0.038], [-0.07, 0.034], [-0.1, 0.03]].forEach(([x, s], i) => {
    const toe = mesh(new THREE.SphereGeometry(s, 12, 10), skin); toe.position.set(-x, s * 0.9, 0.36 - i * 0.012); toe.scale.z = 1.3; R.add(toe);
  });
  return f;
}

// ============ 場面1：洗面所と洗濯機 ============
const DRUM_C = V3(-0.5, 1.0, 0); // 洗濯機の窓の中心（x, y）。z は前面
function buildWash(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe6ea);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.55, sun: 1.4, pos: [5, 9, 7], range: 5 });
  // 床（白と灰の市松）と壁（白いタイル）
  const floorT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, w, w); g.fillStyle = '#c9c3b8'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); }, [8, 8]);
  const floor = mesh(new THREE.PlaneGeometry(14, 14), M(0xffffff, { map: floorT, roughness: 0.5 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#b9cfd8'; g.fillRect(0, 0, w, w); g.fillStyle = '#f4f8fa'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); }, [6, 4]);
  const wall = mesh(new THREE.PlaneGeometry(14, 8), M(0xffffff, { map: wallT, roughness: 0.4 }), false); wall.position.set(0, 4, -0.75); scene.add(wall);
  // タオル掛けとタオル
  const bar = mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2), M(0xc0c4c8, { metalness: 0.8, roughness: 0.3 })); bar.rotation.z = Math.PI / 2; bar.position.set(1.6, 3.2, -0.65); scene.add(bar);
  const towel = mesh(new RoundedBoxGeometry(0.8, 1.0, 0.06, 3, 0.03), M(0xf3b6c4, { roughness: 0.95 })); towel.position.set(1.6, 2.72, -0.65); scene.add(towel);
  // 洗濯機（白い箱。前面に丸い穴、中に銀の槽、丸い窓のふた）
  const wm = new THREE.Group(); wm.position.set(DRUM_C.x, 0, 0); scene.add(wm);
  const white = M(0xf4f4f2, { roughness: 0.35 });
  const box = (w, h, d, x, y, z, m = white) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); wm.add(b); return b; };
  box(0.06, 1.9, 1.3, -0.62, 0.95, 0); box(0.06, 1.9, 1.3, 0.62, 0.95, 0); box(1.3, 0.06, 1.3, 0, 1.9, 0); box(1.3, 0.1, 1.3, 0, 0.05, 0); box(1.3, 1.9, 0.06, 0, 0.95, -0.62);
  const front = new THREE.Shape(); front.moveTo(-0.62, 0); front.lineTo(0.62, 0); front.lineTo(0.62, 1.9); front.lineTo(-0.62, 1.9); front.lineTo(-0.62, 0);
  const hole = new THREE.Path(); hole.absarc(0, DRUM_C.y, 0.42, 0, TAU, true); front.holes.push(hole);
  const fp = mesh(new THREE.ExtrudeGeometry(front, { depth: 0.05, bevelEnabled: false, curveSegments: 48 }), white); fp.position.z = 0.6; wm.add(fp);
  // 操作盤
  box(1.24, 0.3, 0.04, 0, 1.68, 0.66, M(0xdfe3e6, { roughness: 0.3 }));
  const dial = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 24), M(0xb8bec4, { metalness: 0.6, roughness: 0.3 })); dial.rotation.x = Math.PI / 2; dial.position.set(0.35, 1.68, 0.7); wm.add(dial);
  const disp = mesh(new THREE.PlaneGeometry(0.4, 0.13), glowM(0x1d3a52)); disp.position.set(-0.2, 1.68, 0.685); wm.add(disp);
  // 槽（銀、穴あき）
  const perf = canvasTex(128, 128, (g, w) => { g.fillStyle = '#b4bac2'; g.fillRect(0, 0, w, w); g.fillStyle = '#5c636c'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * 32 + 16 + (j % 2) * 8, j * 32 + 16, 5, 0, TAU); g.fill(); } }, [10, 3]);
  const drum = new THREE.Group(); drum.position.set(0, DRUM_C.y, 0); wm.add(drum);
  const dc = mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.1, 40, 1, true), M(0xffffff, { map: perf, metalness: 0.5, roughness: 0.4, side: THREE.BackSide }), false); dc.rotation.x = Math.PI / 2; dc.position.z = 0.05; drum.add(dc);
  const back = mesh(new THREE.CircleGeometry(0.44, 40), M(0x8d949c, { metalness: 0.5, roughness: 0.4 }), false); back.position.z = -0.5; drum.add(back);
  for (let i = 0; i < 3; i++) { const lf = mesh(new THREE.BoxGeometry(0.08, 0.1, 0.9), M(0xc9ced4, { metalness: 0.4 })); const a = i / 3 * TAU; lf.position.set(Math.cos(a) * 0.39, Math.sin(a) * 0.39, 0.05); lf.rotation.z = a; drum.add(lf); }
  const drumLight = new THREE.PointLight(0xffffff, 1.2, 2.5); drumLight.position.set(0, DRUM_C.y + 0.2, 0.3); wm.add(drumLight);
  // ふた（左に蝶番）
  const hinge = new THREE.Group(); hinge.position.set(-0.5, DRUM_C.y, 0.68); wm.add(hinge);
  const door = new THREE.Group(); door.position.x = 0.5; hinge.add(door);
  const ring = mesh(new THREE.TorusGeometry(0.44, 0.08, 16, 48), M(0xe9ecee, { roughness: 0.3 })); door.add(ring);
  const ring2 = mesh(new THREE.TorusGeometry(0.37, 0.035, 12, 48), M(0x9aa1a8, { metalness: 0.7, roughness: 0.25 })); ring2.position.z = 0.03; door.add(ring2);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 12, 0, TAU, 0, 0.75), new THREE.MeshStandardMaterial({ color: 0xa8d0ea, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.1, depthWrite: false }));
  glass.rotation.x = Math.PI / 2; glass.position.z = -0.37; door.add(glass);
  const handle = mesh(new RoundedBoxGeometry(0.08, 0.3, 0.08, 3, 0.03), M(0xb8bec4, { metalness: 0.6 })); handle.position.set(0.46, 0, 0.06); door.add(handle);
  // 調査員と靴下2枚、発信機
  const man = makeResearcher(); man.g.position.set(1.55, 0, 1.35); man.g.rotation.y = -1.25; scene.add(man.g);
  const socks = [makeSock(), makeSock()]; for (const s of socks) { s.g.scale.setScalar(1.25); scene.add(s.g); }
  const tag = makeTag(); tag.g.scale.setScalar(1.25); scene.add(tag.g);
  const vA = V3(), vB = V3(), q = new THREE.Quaternion();
  const inDrum = i => V3(DRUM_C.x + (i ? 0.12 : -0.14), DRUM_C.y - 0.28, 0.15 - i * 0.25);

  function update(t) {
    // 腕：左手で靴下を持ち、右手で発信機を付ける→投げ入れる
    const att = span(t, T.attach), toss = Math.max(bumpK(t, T.toss0), bumpK(t, T.toss1));
    man.armL.rotation.set(-1.15 - 0.45 * toss, 0, 0.0);
    man.armR.rotation.set(-1.0 - 0.3 * Math.sin(Math.PI * att), 0, 0.5 * Math.sin(Math.PI * clamp(att * 1.2)));
    man.inner.rotation.x = 0.12 * toss;
    man.head.rotation.x = 0.25;
    man.g.updateMatrixWorld(true);
    const hL = man.armL.hand.getWorldPosition(V3()), hR = man.armR.hand.getWorldPosition(V3());
    // 靴下：手からぶら下がり、放物線で槽の中へ。回りだすと槽の中を回る
    socks.forEach((s, i) => {
      const hold = hL.clone().add(V3(i ? 0.17 : -0.17, -0.56, i ? 0.05 : -0.05));
      const k = span(t, i ? T.toss1 : T.toss0), dst = inDrum(i);
      const p = hold.clone().lerp(dst, k); p.y += 0.6 * Math.sin(Math.PI * k);
      s.g.rotation.set(0, -0.7 + 1.2 * k, i ? 0.25 : -0.25); s.inner.rotation.set(-1.4 * k, 0, 0);
      if (t >= T.spin) { const w = 6 * (t - T.spin) - 1.5 * Math.max(0, t - T.spin) ** 2 * 0 , a = -Math.PI / 2 + (i ? 2.6 : 0) + w;
        p.set(DRUM_C.x + Math.cos(a) * 0.22, DRUM_C.y + Math.sin(a) * 0.22 - 0.06, dst.z); s.inner.rotation.set(w * 0.7, w, 0); }
      s.g.position.copy(p);
    });
    // 発信機：右手から1枚目の靴下（i=1）のはき口へ
    socks[1].g.updateMatrixWorld(true);
    const onSock = socks[1].inner.localToWorld(TAG_POS.clone());
    tag.g.position.copy(hR.clone().lerp(onSock, sstep(0.25, 1, att)));
    if (att >= 1) { socks[1].inner.getWorldQuaternion(q); tag.g.quaternion.copy(q); } else tag.g.quaternion.identity();
    blink(tag, t, att >= 1);
    // ふた：開いている→閉まる
    hinge.rotation.y = -1.9 * (1 - span(t, T.door));
    drum.rotation.z = t > T.spin ? -6 * (t - T.spin) : 0;
    // カメラ：全体→少し寄る→窓へ
    const k1 = sstep(3.2, 4.6, t), k2 = sstep(T.spin, CUT.drum, t);
    const k0 = sstep(0, 3.6, t);
    const p = V3(0.6, 2.9, 10.2 - 1.0 * k0).lerp(V3(0.4, 2.3, 7.0), k1).lerp(V3(DRUM_C.x, DRUM_C.y + 0.1, 2.0), k2);
    const l = V3(0.45, 1.5, 0.4).lerp(V3(0.3, 1.35, 0.4), k1).lerp(V3(DRUM_C.x, DRUM_C.y, 0), k2);
    cam.position.copy(p); cam.lookAt(l);
  }
  return { scene, cam, update, samples: t => (t > T.spin || toss01(t) ? 12 : 4), bloom: () => 0.3 };
}
const bumpK = (t, [a, b]) => Math.sin(Math.PI * clamp((t - a + 0.15) / (b - a + 0.15)));
const toss01 = t => (t > T.toss0[0] && t < T.toss1[1]);

// ============ 場面2：洗濯槽の中 ============
const HOLE = V3(0, 0, -5.9);
function buildDrum(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x10161c);
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.05, 100);
  lights(scene, stage, { amb: 0.4, sun: 0.7, pos: [0, 2, 6], range: 6, env: 0.25 });
  const pl = new THREE.PointLight(0xdff2ff, 12, 20); pl.position.set(0, 1.5, 2); scene.add(pl);
  const perf = canvasTex(128, 128, (g, w) => { g.fillStyle = '#aab2bb'; g.fillRect(0, 0, w, w); g.fillStyle = '#3c434b'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(i * 32 + 16 + (j % 2) * 8, j * 32 + 16, 6, 0, TAU); g.fill(); } }, [14, 6]);
  const drum = new THREE.Group(); scene.add(drum);
  const dc = mesh(new THREE.CylinderGeometry(3, 3, 9, 48, 1, true), M(0xffffff, { map: perf, metalness: 0.55, roughness: 0.35, side: THREE.BackSide }), false); dc.rotation.x = Math.PI / 2; dc.position.z = -1.5; drum.add(dc);
  for (let i = 0; i < 3; i++) { const lf = mesh(new THREE.BoxGeometry(0.5, 0.6, 9), M(0xd0d5da, { metalness: 0.4, roughness: 0.3 })); const a = i / 3 * TAU; lf.position.set(Math.cos(a) * 2.75, Math.sin(a) * 2.75, -1.5); lf.rotation.z = a; drum.add(lf); }
  const backT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#7f8790'; g.fillRect(0, 0, w, w); g.strokeStyle = '#5a6068'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + Math.cos(i / 6 * TAU) * w, w / 2 + Math.sin(i / 6 * TAU) * w); g.stroke(); } });
  const back = mesh(new THREE.CircleGeometry(3, 48), M(0xffffff, { map: backT, metalness: 0.5, roughness: 0.4 }), false); back.position.z = -5.95; drum.add(back);
  // 光る小さな穴（白い中心、水色の輪）
  const holeG = new THREE.Group(); holeG.position.copy(HOLE); scene.add(holeG);
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.32, 32), glowM(0xffffff, 3)); holeG.add(core);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.6, 32), glowM(0x7fd8ff, 2, { transparent: true, opacity: 0.6 })); halo.position.z = 0.01; holeG.add(halo);
  const swirl = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.95, 6, 1), glowM(0x4fb8ff, 1.2, { transparent: true, opacity: 0.35 })); swirl.position.z = 0.01; holeG.add(swirl);
  // 水（下の方にたまっている）
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 9), new THREE.MeshStandardMaterial({ color: 0x5aa9e6, transparent: true, opacity: 0.45, roughness: 0.1, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -1.3, -1.5); scene.add(water);
  const deep = new THREE.Mesh(new THREE.CylinderGeometry(2.98, 2.98, 9, 48, 1, false, Math.PI / 2 + 0.75, TAU - 1.5), new THREE.MeshBasicMaterial({ color: 0x2f7ac0, transparent: true, opacity: 0.25, side: THREE.BackSide, depthWrite: false }));
  deep.rotation.x = Math.PI / 2; deep.position.z = -1.5; scene.add(deep);
  // 泡（白い玉。槽と一緒に回る）
  const N = 150, r = rng(7), bub = Array.from({ length: N }, () => ({ a: r() * TAU, rad: 1.2 + 1.7 * r(), z: -5.5 + 7 * r(), s: 0.04 + 0.12 * r() ** 2, sp: 0.6 + 0.8 * r() }));
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, transparent: true, opacity: 0.7 }), N); foam.frustumCulled = false; scene.add(foam);
  const socks = [makeSock(), makeSock()]; for (const s of socks) { s.g.scale.setScalar(2.1); scene.add(s.g); }
  const tag = makeTag(); socks[1].inner.add(tag.g); tag.g.position.copy(TAG_POS);
  const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3();
  function update(t) {
    const tau = t - CUT.drum, w = 1.6 * tau;
    drum.rotation.z = -w * 1.3;
    holeG.rotation.z = t * 2; swirl.rotation.z = -t * 3;
    const pulse = 1 + 0.12 * Math.sin(t * 6) + 0.6 * Math.exp(-(((t - T.suck[1]) / 0.25) ** 2));
    holeG.scale.setScalar(pulse);
    water.position.y = -1.3 + 0.12 * Math.sin(tau * 3); water.rotation.y = 0.06 * Math.sin(tau * 2.2);
    bub.forEach((b, i) => { const a = b.a - w * b.sp; const y = Math.sin(a) * b.rad; X.compose(V3(Math.cos(a) * b.rad, Math.max(y, -2.6), b.z), Q, S.setScalar(b.s * (y < -1.0 ? 1.3 : 0.6))); foam.setMatrixAt(i, X); });
    foam.instanceMatrix.needsUpdate = true;
    socks.forEach((s, i) => {
      const a = -Math.PI / 2 - 0.4 - w + (i ? 2.4 : 0.3), rad = 1.55, z = i ? -2.6 : -1.8;
      const p = V3(Math.cos(a) * rad * 0.55, Math.sin(a) * rad * 0.75 - 0.1, z);
      s.inner.rotation.set(w * 0.6 + i, w * 0.4 + i * 2, 0.3); s.g.scale.setScalar(2.1);
      if (i === 1) {
        const k = span(t, T.suck), kk = k * k;
        p.lerp(HOLE.clone().add(V3(0, 0, 0.3)), kk);
        s.g.scale.setScalar(2.1 * (1 - 0.97 * kk));
        s.inner.rotation.z += k * 14;
        if (t >= T.suck[1]) s.g.scale.setScalar(0);
      }
      s.g.position.copy(p);
    });
    blink(tag, t, true);
    cam.position.set(0.3 * Math.sin(tau * 0.8), 0.4, 2.4 - 0.4 * sstep(CUT.drum, T.suck[1], t)); cam.lookAt(0, -0.2, -5);
  }
  return { scene, cam, update, samples: t => (t > T.suck[0] - 0.1 && t < T.suck[1] + 0.2 ? 24 : 12), bloom: t => 0.35 + 0.5 * Math.exp(-(((t - T.suck[1]) / 0.25) ** 2)) };
}

// ============ 場面3：地図 ============
const MAP_W = 8, MAP_D = 14, CW = 512, CH = 896;
const mapXZ = (u, v) => V3((u / CW - 0.5) * MAP_W, 0, (v / CH - 0.5) * MAP_D);
const HOME = [170, 205], ISLE = [360, 760], CTRL = [520, 430];
const bez = k => [(1 - k) ** 2 * HOME[0] + 2 * (1 - k) * k * CTRL[0] + k * k * ISLE[0], (1 - k) ** 2 * HOME[1] + 2 * (1 - k) * k * CTRL[1] + k * k * ISLE[1]];
function buildMap(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d2747);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.8, sun: 1.2, pos: [3, 10, 6], range: 8 });
  const tex = canvasTex(CW, CH, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f86c8'); gr.addColorStop(1, '#1a5d9e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // 陸（上）
    g.fillStyle = '#7fbf6a'; g.strokeStyle = '#f2e4b0'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(512, 0); g.lineTo(512, 120); g.bezierCurveTo(430, 180, 380, 150, 330, 230); g.bezierCurveTo(290, 290, 220, 260, 160, 320); g.bezierCurveTo(100, 370, 40, 330, 0, 380); g.closePath(); g.stroke(); g.fill();
    // 南の小さな島
    g.beginPath(); g.ellipse(ISLE[0], ISLE[1], 34, 24, 0.3, 0, TAU); g.fillStyle = '#f2e4b0'; g.fill(); g.beginPath(); g.ellipse(ISLE[0], ISLE[1], 20, 13, 0.3, 0, TAU); g.fillStyle = '#7fbf6a'; g.fill();
  });
  const plane = mesh(new THREE.PlaneGeometry(MAP_W, MAP_D), M(0xffffff, { map: tex, roughness: 0.8 }), false); plane.rotation.x = -Math.PI / 2; scene.add(plane);
  // 家（小さな3D）
  const house = new THREE.Group(); house.position.copy(mapXZ(...HOME)); scene.add(house);
  const hb = mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), M(0xfff4e0)); hb.position.y = 0.2; house.add(hb);
  const roof = mesh(new THREE.ConeGeometry(0.46, 0.3, 4), M(0xc8452f)); roof.position.y = 0.55; roof.rotation.y = Math.PI / 4; house.add(roof);
  // 島のヤシ
  const palm = makePalm(0.5, 0.2, 3); palm.position.copy(mapXZ(...ISLE)); scene.add(palm);
  // 赤い点と、通った跡
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), glowM(0xff2a2a, 3)); scene.add(dot);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), glowM(0xff3030, 1.5, { transparent: true, opacity: 0.35, depthWrite: false })); scene.add(glow);
  const NT = 50, trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), glowM(0xff7070, 1.5), NT); trail.frustumCulled = false; scene.add(trail);
  const rings = T.beeps.map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 48), glowM(0xff3030, 2, { transparent: true })); m.rotation.x = Math.PI / 2; scene.add(m); return m; });
  const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3();
  function update(t) {
    const k = span(t, T.dot), [u, v] = bez(k), p = mapXZ(u, v).add(V3(0, 0.25, 0));
    dot.position.copy(p); glow.position.copy(p);
    const on = t < T.dot[1] || (t * 2.5) % 1 < 0.6; glow.scale.setScalar(on ? 1 + 0.2 * Math.sin(t * 8) : 0.6);
    for (let i = 0; i < NT; i++) { const kk = i / NT; const [a, b] = bez(kk); X.compose(mapXZ(a, b).add(V3(0, 0.08, 0)), Q, S.setScalar(kk < k && i % 2 === 0 ? 1 : 0)); trail.setMatrixAt(i, X); }
    trail.instanceMatrix.needsUpdate = true;
    rings.forEach((m, i) => { const tau = t - T.beeps[i]; const vis = tau >= 0 && tau < 0.8; m.position.copy(mapXZ(...ISLE)).add(V3(0, 0.1, 0)); m.scale.setScalar(vis ? 0.2 + 1.4 * tau : 0); m.material.opacity = vis ? 1 - tau / 0.8 : 0; });
    // カメラ：全体を斜めから。点の動きに少しついていく
    const tau = t - CUT.map;
    cam.position.set(0.2 * Math.sin(tau * 0.5), 15.5 - 1.0 * sstep(CUT.map, CUT.island, t), 10.5 + p.z * 0.15); cam.lookAt(0, 0, 2.6 + p.z * 0.15);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.6 };
}

// ============ ヤシの木 ============
function makePalm(h, lean, seed) {
  const g = new THREE.Group(), r = rng(seed), seg = 9, trunkM = M(0x9a7148, { roughness: 0.9 }), leafM = M(0x2f9e44, { roughness: 0.7, side: THREE.DoubleSide });
  let top = V3();
  for (let i = 0; i < seg; i++) {
    const k = i / seg, y = k * h, x = lean * h * k * k;
    const s = mesh(new THREE.CylinderGeometry(h * 0.035, h * 0.045, h / seg * 1.05, 10), trunkM); s.position.set(x, y + h / seg / 2, 0); s.rotation.z = -2 * lean * k * 0.9; g.add(s);
    top = V3(lean * h, h, 0);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + r() * 0.3, leaf = new THREE.Group(); leaf.position.copy(top); leaf.rotation.y = a; g.add(leaf);
    const l = mesh(new THREE.SphereGeometry(1, 16, 8), leafM); l.scale.set(h * 0.34, h * 0.015, h * 0.07); l.position.x = h * 0.3; l.rotation.z = -0.35 - 0.2 * r(); leaf.add(l);
  }
  for (let i = 0; i < 3; i++) { const c = mesh(new THREE.SphereGeometry(h * 0.05, 10, 8), M(0x6b4423)); c.position.copy(top).add(V3(Math.cos(i * 2.1) * h * 0.06, -h * 0.05, Math.sin(i * 2.1) * h * 0.06)); g.add(c); }
  return g;
}

// ============ 場面4：南の島 ============
const R_ISLE = 15, H_ISLE = 1.1;
const hAt = (x, z) => H_ISLE * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (R_ISLE * R_ISLE)));
const REP = V3(-2.7, 0, 9.4), ROCK = V3(-1.45, 0, 9.4), FIRE = V3(3.2, 0, 4.2), LINE = [V3(5.5, 0, 0.5), V3(10, 0, 4.5)];
const ITEMS_C = V3(-8.4, 0, 7.6); // ほかの物の群れのあたり
for (const v of [REP, ROCK, FIRE, ...LINE, ITEMS_C]) v.y = hAt(v.x, v.z);

function buildIsland(stage) {
  const scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f8fe0'); gr.addColorStop(0.6, '#8fd0f5'); gr.addColorStop(1, '#d8f1fb'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [8, 16, 10], range: 18, size: 4096 });
  sun.target.position.set(-2, 0, 5); scene.add(sun.target);
  // 海と砂浜
  const sea = mesh(new THREE.PlaneGeometry(400, 400), M(0x22b5c9, { roughness: 0.25, metalness: 0.1 }), false); sea.rotation.x = -Math.PI / 2; sea.position.y = 0.0; scene.add(sea);
  const shallow = mesh(new THREE.CircleGeometry(R_ISLE + 4, 64), M(0x6fe0d8, { roughness: 0.3, transparent: true, opacity: 0.8 }), false); shallow.rotation.x = -Math.PI / 2; shallow.position.y = 0.02; scene.add(shallow);
  const sand = mesh(new THREE.SphereGeometry(1, 96, 32, 0, TAU, 0, Math.PI / 2), M(0xf3e2b3, { roughness: 0.95 }), false); sand.scale.set(R_ISLE, H_ISLE, R_ISLE); scene.add(sand);
  // ヤシの木
  const palms = [[-4, -6, 5.5, 0.25], [1, -9, 6.5, -0.2], [7, -4, 6, 0.2], [LINE[0].x, LINE[0].z, 5, -0.12], [LINE[1].x, LINE[1].z, 5.2, 0.12], [-10, 1, 5.5, -0.25], [-6, 3, 4.8, 0.3], [9.5, -8, 6, 0.1], [-12, -5, 6, -0.2]];
  palms.forEach(([x, z, h, l], i) => { const p = makePalm(h, l, 20 + i); p.position.set(x, hAt(x, z) - 0.1, z); p.rotation.y = i * 1.3; scene.add(p); });
  // 物干しロープ（2本のヤシの間）と干された靴下
  const a = LINE[0].clone().add(V3(0, 3.0, 0)), b = LINE[1].clone().add(V3(0, 3.0, 0)), len = a.distanceTo(b);
  const rope = mesh(new THREE.CylinderGeometry(0.025, 0.025, len), M(0xf5f5f0)); rope.position.copy(a).lerp(b, 0.5); rope.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize()); scene.add(rope);
  const hung = [], rr = rng(31);
  for (let i = 0; i < 10; i++) {
    const s = makeSock(PATTERNS[i % 3], SOCK_COLS[(i * 3) % SOCK_COLS.length], SOCK_COLS[(i * 5 + 2) % SOCK_COLS.length]);
    const p = a.clone().lerp(b, (i + 0.7) / 10.4); p.y -= 0.12 * Math.sin(Math.PI * (i + 0.7) / 10.4) + 0.72; s.g.position.copy(p); s.g.scale.setScalar(1.6); s.g.rotation.y = -0.6 + rr();
    const pin = mesh(new THREE.BoxGeometry(0.05, 0.16, 0.08), M(0xffd23f)); pin.position.set(0, 0.45, 0); s.inner.add(pin);
    scene.add(s.g); hung.push(s);
  }
  // たき火と、囲む靴下
  const fire = new THREE.Group(); fire.position.copy(FIRE); scene.add(fire);
  for (let i = 0; i < 3; i++) { const lg = mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 10), M(0x6b4423)); lg.rotation.z = Math.PI / 2; lg.rotation.y = i * Math.PI / 3; lg.position.y = 0.1; fire.add(lg); }
  const flames = [[0xff7a1a, 0.35, 0.9], [0xffb21a, 0.25, 0.7], [0xfff0a0, 0.12, 0.45]].map(([c, r, h]) => { const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12), glowM(c, 2.2)); f.position.y = 0.15 + h / 2; fire.add(f); return f; });
  const fl = new THREE.PointLight(0xff9a40, 6, 6); fl.position.y = 0.8; fire.add(fl);
  // 浮き輪の靴下
  const tubes = [], tubeCols = [0xff4d6d, 0xffd23f, 0x2fd17a, 0xff8a00, 0x3d8be0, 0xff7eb6];
  for (let i = 0; i < 9; i++) {
    const ang = 0.35 + i * 0.27, rad = R_ISLE + 1.8 + (i % 3) * 1.4;
    const g = new THREE.Group(); g.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad); scene.add(g);
    const tor = mesh(new THREE.TorusGeometry(0.5, 0.2, 12, 32), M(tubeCols[i % tubeCols.length], { roughness: 0.35 })); tor.rotation.x = Math.PI / 2; g.add(tor);
    const s = makeSock(PATTERNS[i % 3], SOCK_COLS[(i * 7 + 1) % SOCK_COLS.length], SOCK_COLS[(i * 2 + 4) % SOCK_COLS.length]); s.g.scale.setScalar(1.6); s.g.position.y = -0.3; s.inner.rotation.x = -0.9; s.g.rotation.y = i; g.add(s.g);
    tubes.push({ g, ph: i * 1.7 });
  }
  // 何千枚もの靴下（寝そべる・立つ。たき火のまわりは輪になって立つ）
  const N = 2400, sw = makeSockSwarm(N, 11), r = rng(12), q = new THREE.Quaternion(), e = new THREE.Euler();
  const keepOut = [[REP, 2.4], [ROCK, 1.4], [ITEMS_C, 5.2], [FIRE, 1.9]];
  let idx = 0;
  for (let i = 0; i < 12; i++) { const a2 = i / 12 * TAU, p = FIRE.clone().add(V3(Math.cos(a2) * 1.35, 0, Math.sin(a2) * 1.35)); p.y = hAt(p.x, p.z); e.set(0, Math.atan2(FIRE.x - p.x, FIRE.z - p.z), 0); sw.set(idx++, p, q.setFromEuler(e), 1.7); }
  while (idx < N) {
    const ang = r() * TAU, rad = 1 + (R_ISLE - 1.6) * Math.sqrt(r()), p = V3(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    if (keepOut.some(([c, d]) => Math.hypot(p.x - c.x, p.z - c.z) < d)) continue;
    p.y = hAt(p.x, p.z);
    const lying = r() < 0.92, yaw = r() * TAU;
    if (lying) { e.set(0, yaw, Math.PI / 2 * (r() < 0.5 ? 1 : -1), 'YXZ'); p.y += 0.13; } else e.set(0, yaw, 0);
    sw.set(idx++, p, q.setFromEuler(e), 1.3 + 0.4 * r());
  }
  sw.flush(); scene.add(sw.g);
  // 寝そべり用のタオル（数枚）
  for (let i = 0; i < 14; i++) { const ang = 0.6 + i * 0.45, rad = 6 + (i % 4) * 2; const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad; if (Math.hypot(x - REP.x, z - REP.z) < 3 || Math.hypot(x - ITEMS_C.x, z - ITEMS_C.z) < 4.5) continue; const tw = mesh(new THREE.BoxGeometry(1.0, 0.03, 1.6), M(tubeCols[i % 6], { roughness: 0.95 }), false); tw.position.set(x, hAt(x, z) + 0.02, z); tw.rotation.y = ang; scene.add(tw); }
  // 取材される靴下（岩の上。発信機つき）
  const rock = mesh(new THREE.DodecahedronGeometry(0.6, 1), M(0x8b8378, { roughness: 0.9 })); rock.scale.set(1.15, 2.0, 1.1); rock.position.copy(ROCK).add(V3(0, 0.85, 0)); scene.add(rock);
  const star = makeSock(); star.g.scale.setScalar(1.7); star.g.position.copy(ROCK).add(V3(0, 1.97, 0)); scene.add(star.g);
  const tag = makeTag(); star.inner.add(tag.g); tag.g.position.copy(TAG_POS);
  // 記者
  const rep = makeReporter(); rep.g.position.copy(REP); scene.add(rep.g);
  const mat = mesh(new THREE.BoxGeometry(1.8, 0.03, 1.6), M(0x2fa3b3, { roughness: 0.95 }), false); mat.position.copy(REP).add(V3(0, 0.02, 0.2)); scene.add(mat);
  // ほかの物：ビニール傘の群れ、ペンのキャップ、保存容器のふた、リモコン
  buildItems(scene);

  function update(t) {
    // 浮き輪がゆれる・干した靴下が風でゆれる・火がゆらぐ
    tubes.forEach(o => { o.g.position.y = 0.05 + 0.07 * Math.sin(t * 1.6 + o.ph); o.g.rotation.z = 0.06 * Math.sin(t * 1.2 + o.ph); });
    hung.forEach((s, i) => { s.g.rotation.z = 0.12 * Math.sin(t * 2 + i); });
    flames.forEach((f, i) => { f.scale.set(1, 1 + 0.15 * Math.sin(t * 9 + i * 2), 1); });
    fl.intensity = 6 + 1.2 * Math.sin(t * 7);
    // 取材：靴下がくるっと背を向ける
    star.g.rotation.y = -Math.PI / 2 + Math.PI * span(t, T.turn);
    star.inner.position.y = 0.06 * Math.sin(Math.PI * span(t, T.turn));
    blink(tag, t, true);
    // 記者：マイクを向ける→カメラへ向き直る→下を見る
    const ask = sstep(T.glide[0], T.ask[0], t), face = span(t, T.face), look = span(t, T.look);
    rep.g.rotation.y = lerp(Math.PI / 2, 0.15, face);
    rep.inner.rotation.x = 0.08 * ask * (1 - face);
    rep.armL.rotation.set(lerp(-0.25, -1.8, ask) * (1 - face) + -1.0 * face, 0, lerp(0, 0.4, face));
    rep.armR.rotation.set(0, 0, 0);
    rep.head.rotation.x = 0.15 * ask * (1 - face) + 0.55 * look;
    for (const ey of rep.eyes) ey.scale.setScalar(1 + 0.6 * look);
    rep.mouth.scale.set(1, 0.5 + 1.2 * look, 0.4);
    // カメラ
    const camAt = shotCam(t); cam.position.copy(camAt.p); cam.lookAt(camAt.l); cam.fov = camAt.fov; cam.updateProjectionMatrix();
  }
  const anchors = { star: () => star.g.position.clone().add(V3(0, 1.0, 0)) };
  return { scene, cam, update, samples: t => (t > T.turn[0] && t < T.turn[1] + 0.1 ? 16 : 8), bloom: () => 0.25, anchors };
}
// カメラの経路（島）
function shotCam(t) {
  const wide = { p: V3(1.5, 22, 30), l: V3(0, 0, 1), fov: 45 };
  const wide2 = { p: V3(1.0, 15, 22), l: V3(0, 0, 2), fov: 45 };
  const ask = { p: V3(REP.x + 0.72, REP.y + 3.1, REP.z + 6.2), l: V3(REP.x + 0.72, REP.y + 2.6, REP.z), fov: 36 };
  const pan = { p: V3(REP.x + 0.3, REP.y + 4.2, REP.z + 8.0), l: V3(ITEMS_C.x + 0.3, ITEMS_C.y + 1.0, ITEMS_C.z + 2.6), fov: 34 };
  const feet = { p: V3(REP.x + 0.15, REP.y + 0.9, REP.z + 3.0), l: V3(REP.x, REP.y + 0.3, REP.z), fov: 50 };
  const mix = (A, B, k) => ({ p: A.p.clone().lerp(B.p, k), l: A.l.clone().lerp(B.l, k), fov: lerp(A.fov, B.fov, k) });
  let c = mix(wide, wide2, sstep(CUT.island, T.glide[0], t));
  c = mix(c, ask, span(t, T.glide));
  // 横へ動くときは、先に横へ、あとから下を向く（記者の足を画面に入れない）
  const kx = sstep(T.pan[0], T.pan[1] - 0.6, t), ky = sstep(T.pan[0] + 0.6, T.pan[1], t);
  if (kx > 0) { const m = mix(c, pan, kx), n = mix(c, pan, ky); m.p.y = n.p.y; m.l.y = n.l.y; c = m; }
  c = mix(c, feet, span(t, T.down));
  return c;
}

function buildItems(scene) {
  const r = rng(77), C = ITEMS_C;
  const place = (o, dx, dz, lift = 0) => { o.position.set(C.x + dx, hAt(C.x + dx, C.z + dz) + lift, C.z + dz); scene.add(o); return o; };
  // ビニール傘（透明な傘、白い柄）。開いて砂に立つ
  const canopyM = new THREE.MeshStandardMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.45, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false });
  const whiteM = M(0xf7f7f7, { roughness: 0.4 });
  for (let i = 0; i < 9; i++) {
    const u = new THREE.Group();
    const shaft = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2), whiteM); shaft.position.y = 1.4; u.add(shaft);
    const can = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.5, 8, 1, true), canopyM); can.position.y = 2.3; u.add(can);
    for (let k = 0; k < 8; k++) { const rib = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.22), whiteM); const a = k / 8 * TAU; rib.position.set(Math.cos(a) * 0.55, 2.3, Math.sin(a) * 0.55); rib.rotation.set(0, 0, 0); rib.lookAt(V3(0, 2.55, 0)); rib.rotateX(Math.PI / 2); rib.position.set(Math.cos(a) * 0.55, 2.3, Math.sin(a) * 0.55); u.add(rib); }
    const hdl = mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 16, Math.PI), whiteM); hdl.position.set(0.12, 0.3, 0); hdl.rotation.z = Math.PI; u.add(hdl);
    u.rotation.set(0.15 * (r() - 0.5), r() * TAU, 0.15 * (r() - 0.5)); u.scale.setScalar(0.85 + 0.2 * r());
    place(u, -2.6 + (i % 3) * 1.4 + 0.4 * r(), -3.0 + Math.floor(i / 3) * 1.3, -0.1);
  }
  // ペンのキャップ（タオルの上にずらり）
  const towel = mesh(new THREE.BoxGeometry(2.4, 0.03, 1.6), M(0x3fc1c9, { roughness: 0.95 }), false); place(towel, 1.6, 1.0, 0.02); towel.rotation.y = 0.2;
  const capCols = [0x1b1b1b, 0x2f5fd8, 0xd7263d, 0x22b573];
  for (let i = 0; i < 24; i++) {
    const cp = new THREE.Group(), m = M(capCols[i % 4], { roughness: 0.35 });
    const body = mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.42, 12), m); cp.add(body);
    const clip = mesh(new THREE.BoxGeometry(0.04, 0.32, 0.05), m); clip.position.set(0, 0.02, 0.11); cp.add(clip);
    cp.rotation.set(Math.PI / 2, 0, 0.2 + (r() - 0.5) * 0.3);
    place(cp, 0.75 + (i % 6) * 0.34, 0.5 + Math.floor(i / 6) * 0.33, 0.13);
  }
  // 保存容器のふた（色つきの半透明。寄りかかって日光浴）
  const lidCols = [0x6fc3ff, 0xff9ac1, 0x8ee07a, 0xffd23f, 0xb99cff];
  for (let i = 0; i < 6; i++) {
    const lid = new THREE.Group(), m = M(lidCols[i % 5], { roughness: 0.3, transparent: true, opacity: 0.85 });
    const top = mesh(new RoundedBoxGeometry(1.1, 0.07, 0.8, 3, 0.03), m); lid.add(top);
    const rim = mesh(new RoundedBoxGeometry(1.14, 0.14, 0.84, 3, 0.05), m); rim.position.y = -0.05; rim.scale.set(1, 1, 1); lid.add(rim);
    lid.rotation.set(-0.9, (i - 2.5) * 0.25, 0);
    place(lid, -1.0 + i * 0.75, 2.6 + 0.1 * (i % 2), 0.4);
  }
  // リモコン（黒、ボタンつき）。タオルの上で寝そべる
  const towel2 = mesh(new THREE.BoxGeometry(2.6, 0.03, 1.5), M(0xff9a3c, { roughness: 0.95 }), false); place(towel2, -0.4, 4.1, 0.02); towel2.rotation.y = -0.15;
  for (let i = 0; i < 4; i++) {
    const rc = new THREE.Group();
    rc.add(mesh(new RoundedBoxGeometry(0.42, 0.12, 1.2, 3, 0.05), M(0x23262c, { roughness: 0.5 })));
    const pw = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), M(0xe03030)); pw.position.set(0.1, 0.07, -0.45); rc.add(pw);
    for (let k = 0; k < 9; k++) { const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), M(0x9aa0a8)); bt.position.set(-0.1 + (k % 3) * 0.1, 0.07, -0.15 + Math.floor(k / 3) * 0.17); rc.add(bt); }
    rc.rotation.y = 0.15 * (i - 1.5);
    place(rc, -1.3 + i * 0.6, 4.1, 0.08);
  }
}

// ============ 文字（ニュースの赤い帯・取材の字幕） ============
function createNews() {
  const root = document.getElementById('ui');
  const bandS = 'position:absolute;left:0;top:1560px;width:1080px;height:124px;background:linear-gradient(#e0262b,#b5141a);border-top:6px solid #ffd23f;box-shadow:0 6px 0 rgba(0,0,0,.35);display:flex;align-items:center;opacity:0;font-family:"Noto Sans CJK JP",sans-serif;font-weight:700;white-space:nowrap;';
  const band = document.createElement('div'); band.style.cssText = bandS; root.appendChild(band);
  band.innerHTML = '<span style="margin-left:34px;background:#fff;color:#c8141a;font-size:56px;padding:2px 20px 6px;border-radius:8px;line-height:1.15">速報</span><span style="margin-left:24px;color:#fff;font-size:62px;line-height:1.15">靴下の片方が消える先、判明</span>';
  const cap = document.createElement('div'); cap.className = 't'; cap.style.cssText = 'left:540px;top:1330px;font-size:84px;-webkit-text-stroke:14px #000;opacity:0;'; root.appendChild(cap);
  return t => {
    band.style.opacity = 1;
    const on = t >= T.ask[0] && t < T.ask[1];
    cap.style.opacity = on ? 1 : 0; cap.textContent = '「帰る気はありますか」';
    if (on) cap.style.transform = `translateX(-50%) scale(${1 + 0.4 * Math.exp(-(t - T.ask[0]) * 16)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const wash = buildWash(stage), drum = buildDrum(stage), map = buildMap(stage), isle = buildIsland(stage);
  const pick = t => (t < CUT.drum ? wash : t < CUT.map ? drum : t < CUT.island ? map : isle);
  const news = createNews();
  ui.el.title.style.willChange = 'transform';
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, '【速報】<b>靴下の片方</b>が<br>消える先、ついに判明', { from: T.title[0], to: T.title[1] });
    news(t);
    ui.flash(t, CUT.drum, { pre: 0.08, post: 0.3 });
    ui.fade(t, CUT.map, 0.2);
    ui.flash(t, CUT.island, { pre: 0.08, post: 0.35 });
    ui.fade(t, T.end, 0.3);
  }
  return { frame };
}
