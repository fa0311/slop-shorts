// 115 もしもアイスが、なめるたびに2倍の段になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもアイスが、なめるたびに2倍の段になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, LICK, CUT, PAL, clamp, lerp, sstep, keyed } = TL;
const L = n => LICK[n - 1];
const D3 = new THREE.Object3D(), CC = new THREE.Color();

// 色の帯（8色）の絵柄。円柱に貼って、repeat で帯の細かさを決める
function bandTex() {
  return canvasTex(16, 256, (g, w, h) => { PAL.forEach((c, i) => { g.fillStyle = '#' + c.toString(16).padStart(6, '0'); g.fillRect(0, (7 - i) * h / 8, w, h / 8); }); }, [1, 1]);
}
// 帯つきの塔（円柱）。根元が y=0
function makeBandTower(parent) {
  const tex = bandTex(); tex.magFilter = THREE.NearestFilter;
  const geo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, false); geo.translate(0, 0.5, 0);
  const m = mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }), false); parent.add(m);
  const cap = mesh(new THREE.SphereGeometry(1, 24, 16), M(PAL[0], { roughness: 0.55 }), false); parent.add(cap);
  return {
    m, cap,
    set(r, len, band) { m.scale.set(r, Math.max(len, 1e-4), r); tex.repeat.set(1, len / (band * 8)); cap.scale.set(r * 1.15, r * 0.8, r * 1.15); cap.position.copy(m.position).y += len; },
  };
}
// 髪（母）
function addHair(f, color) {
  const hairM = M(color, { roughness: 0.9 });
  const dome = mesh(new THREE.SphereGeometry(0.585, 24, 12, 0, TAU, 0, 1.35), hairM); dome.rotation.x = -0.45; f.head.add(dome);
  const back = mesh(new THREE.SphereGeometry(0.56, 20, 14), hairM); back.scale.set(1.05, 1.1, 0.8); back.position.set(0, -0.15, -0.2); f.head.add(back);
}
// 飛行機（104 から写した形）
function makePlane() {
  const plane = new THREE.Group();
  const white = M(0xf4f6fa, { roughness: 0.4 }), blue = M(0x2a5bd7);
  const body = mesh(new THREE.CylinderGeometry(1.7, 1.7, 34, 32), white); body.rotation.z = Math.PI / 2; plane.add(body);
  const nose = mesh(new THREE.SphereGeometry(1.7, 24, 16), white); nose.scale.set(1.8, 1, 1); nose.position.x = -17; plane.add(nose);
  const tail = mesh(new THREE.ConeGeometry(1.7, 5, 24), white); tail.rotation.z = -Math.PI / 2; tail.position.x = 19.5; plane.add(tail);
  const fin = mesh(new THREE.BoxGeometry(3.5, 4, 0.3), blue); fin.position.set(19, 3, 0); fin.rotation.z = -0.4; plane.add(fin);
  for (const s of [-1, 1]) { const wing = mesh(new THREE.BoxGeometry(5, 0.3, 16), white); wing.position.set(3, -0.9, s * 8.5); wing.rotation.y = -s * 0.35; plane.add(wing); }
  const stripe = mesh(new THREE.BoxGeometry(34, 0.32, 3.45), blue); stripe.position.set(0, -0.25, 0); plane.add(stripe);
  const winM = M(0x223355, { roughness: 0.2, metalness: 0.3 });
  for (let x = -15; x <= 15; x += 1.4) for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(0.6, 0.78, 0.08), winM); w.position.set(x, 0.42, s * 1.66); plane.add(w); }
  return plane;
}
// 月の絵柄（splat=true でアイスの色つき）
function moonTex(splat) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h); const r = rng(8);
    for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, s = 6 + r() ** 2 * 44; g.fillStyle = `rgba(110,110,118,${0.2 + r() * 0.3})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(235,235,235,.45)'; g.lineWidth = 3; g.stroke(); }
    if (!splat) return;
    // 手前の面（u=0.25）の下寄りに、8色のアイスがべちゃっとついている
    const cx = w * 0.25, cy = h * 0.6, sr = rng(19);
    const blob = (x, y, rad, col) => { g.fillStyle = col; g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * TAU, rr = rad * (0.8 + 0.35 * sr()); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
    const hex = c => '#' + c.toString(16).padStart(6, '0');
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3; blob(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34, 34, hex(PAL[i])); }
    for (let i = 0; i < 16; i++) { const a = sr() * TAU, d = 50 + sr() * 30; blob(cx + Math.cos(a) * d * 1.1, cy + Math.sin(a) * d, 7 + sr() * 8, hex(PAL[i % 8])); }
    for (let i = 0; i < 5; i++) { const x = cx - 30 + i * 15, len = 30 + sr() * 40; g.fillStyle = hex(PAL[(i * 3) % 8]); g.fillRect(x - 4, cy + 20, 8, len); g.beginPath(); g.arc(x, cy + 20 + len, 6, 0, TAU); g.fill(); }
    blob(cx, cy, 20, hex(PAL[0]));
  });
}

// ============ 場面1: 店の前（はじめと落ち） ============
const NMAX = 1100, STEP = 0.2;
function buildStreet(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8ec9f5);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 3000);
  lights(scene, stage, { amb: 0.65, sun: 1.5, pos: [8, 20, 14], range: 16, env: 0.3 });
  // 地面と道路
  const tileT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#d9cfbf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#b9ae9c'; g.lineWidth = 4; g.strokeRect(0, 0, w, h); }, [160, 160]);
  const ground = mesh(new THREE.PlaneGeometry(400, 400), M(0xffffff, { map: tileT, roughness: 0.95 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(400, 12), M(0x4a4f58, { roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 11); scene.add(road);
  for (let x = -60; x <= 60; x += 6) { const d = mesh(new THREE.PlaneGeometry(3, 0.3), M(0xf2f2f2), false); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.02, 11); scene.add(d); }
  // 店（2階建て）
  const wallM = M(0xfbe3c8, { roughness: 0.9 });
  const body = mesh(new THREE.BoxGeometry(20, 24, 8), wallM); body.position.set(0, 12, -10); scene.add(body);
  const roof = mesh(new THREE.CylinderGeometry(3.34, 3.34, 22, 3, 1, false, Math.PI / 2), M(0xb5443a, { roughness: 0.7 })); roof.rotation.z = Math.PI / 2; roof.scale.z = 1.6; roof.position.set(0, 25.67, -10); scene.add(roof);
  const glass = M(0x2b3a4a, { roughness: 0.2, metalness: 0.3 });
  const win1 = mesh(new THREE.BoxGeometry(9, 5.2, 0.2), glass); win1.position.set(4, 4.4, -5.9); scene.add(win1);
  const ledge = mesh(new THREE.BoxGeometry(9.6, 0.4, 1.0), M(0xffffff)); ledge.position.set(4, 1.8, -5.6); scene.add(ledge);
  const door = mesh(new THREE.BoxGeometry(3.4, 7, 0.2), M(0x8a5a3a)); door.position.set(-5, 3.5, -5.9); scene.add(door);
  const awT = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff6f9c'; g.fillRect(i * w / 16, 0, w / 16, h); } });
  const awning = mesh(new THREE.BoxGeometry(20.5, 0.35, 3.2), M(0xffffff, { map: awT })); awning.position.set(0, 9.6, -4.5); awning.rotation.x = 0.28; scene.add(awning);
  const signT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#ff6f9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = 'bold 190px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('アイス', w / 2, h / 2 + 8); });
  const sign = mesh(new THREE.PlaneGeometry(12, 3), new THREE.MeshStandardMaterial({ map: signT, roughness: 0.8 }), false); sign.position.set(0, 12.6, -5.88); scene.add(sign);
  for (const x of [-6, 0, 6]) { const fr = mesh(new THREE.BoxGeometry(4.0, 4.4, 0.2), M(0xffffff)); fr.position.set(x, 18, -5.92); scene.add(fr); const w = mesh(new THREE.BoxGeometry(3.4, 3.8, 0.2), M(0x5b7da3, { roughness: 0.3 })); w.position.set(x, 18, -5.85); scene.add(w); }
  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#6d8db0'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(10 + x * 30, 10 + y * 30, 18, 20); });
  for (const [x, h, c] of [[-19, 18, 0xcfd8e3], [19, 32, 0xe8dcc8], [-33, 40, 0xdcd3f0], [33, 22, 0xb9d7c2]]) { const tx = winT.clone(); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(3, h / 4); tx.needsUpdate = true; const b = mesh(new THREE.BoxGeometry(14, h, 10), M(c, { map: tx, roughness: 0.85 })); b.position.set(x, h / 2, -11); scene.add(b); }

  // 人
  const kid = makeFigure({ shirt: 0xff7a45, cap: 0xffcf33, standing: true }); kid.g.scale.setScalar(1.3); scene.add(kid.g);
  const mom = makeFigure({ shirt: 0x8b5cf6, standing: true }); addHair(mom, 0x4a3020); mom.g.scale.setScalar(1.8); mom.g.position.set(-3.0, 0, -0.6); mom.g.rotation.y = 0.6; scene.add(mom.g);
  const worker = makeFigure({ shirt: 0xffffff, cap: 0xff8fb1, standing: true }); worker.g.scale.setScalar(1.9); worker.g.position.set(4.6, 0, -3.4); worker.g.rotation.y = -0.35; scene.add(worker.g);
  const apron = mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.9, 20, 1, true, -0.9, 1.8), M(0xff8fb1), false); apron.position.y = 1.35; worker.inner.add(apron);
  const handR = kid.armR.children[1], handL = kid.armL.children[1];

  // コーン（折れる所が原点。上の部分と先の部分）
  const waffle = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#e0a95e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a8722f'; g.lineWidth = 7; for (let i = -w; i < 2 * w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, h); g.stroke(); g.beginPath(); g.moveTo(i, h); g.lineTo(i + w, 0); g.stroke(); } }, [3, 1]);
  const coneM = M(0xffffff, { map: waffle, roughness: 0.8 });
  // 折れる所（手の0.22上）が coneTop の原点。下のかけら（coneTip）は手に残る
  const coneTop = new THREE.Group(); scene.add(coneTop);
  const upper = mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.18, 28), coneM); upper.position.y = 0.09; coneTop.add(upper);
  const rim = mesh(new THREE.TorusGeometry(0.26, 0.035, 8, 28), coneM); rim.rotation.x = Math.PI / 2; rim.position.y = 0.18; coneTop.add(rim);
  const coneTip = new THREE.Group(); scene.add(coneTip);
  const lower = mesh(new THREE.CylinderGeometry(0.2, 0.0, 0.62, 28), coneM); lower.position.y = -0.31; coneTip.add(lower);
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, tooth = mesh(new THREE.ConeGeometry(0.05, 0.08 + (k % 3) * 0.04, 4), coneM); tooth.position.set(Math.cos(a) * 0.17, 0.03, Math.sin(a) * 0.17); coneTip.add(tooth); }
  // アイスの段
  const scoops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 12), M(0xffffff, { roughness: 0.45 }), NMAX);
  scoops.castShadow = true; scoops.frustumCulled = false; scene.add(scoops);
  for (let i = 0; i < NMAX; i++) scoops.setColorAt(i, CC.setHex(PAL[i % 8]));
  // 鳥
  const bird = new THREE.Group(); scene.add(bird);
  const birdM = M(0x3a3f4a, { roughness: 0.7 });
  const bb = mesh(new THREE.SphereGeometry(0.32, 16, 12), birdM); bb.scale.set(1.5, 1, 1); bird.add(bb);
  const bh = mesh(new THREE.SphereGeometry(0.2, 14, 10), birdM); bh.position.set(0.42, 0.22, 0); bird.add(bh);
  const beak = mesh(new THREE.ConeGeometry(0.07, 0.22, 10), M(0xffb020)); beak.rotation.z = -Math.PI / 2; beak.position.set(0.68, 0.2, 0); bird.add(beak);
  for (const z of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(0.52, 0.28, z * 1.9); bird.add(e); }
  const wings = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(0, 0.15, s * 0.2); bird.add(p); const w = mesh(new THREE.BoxGeometry(0.45, 0.05, 0.7), birdM); w.position.z = s * 0.35; p.add(w); return { p, s }; });
  const BIRD_I = 18;

  const base = V3(), mid = V3(), tmp = V3();
  // 塔のしなり（高さ h の段が横にずれる量）
  function bendAmp(t) {
    if (t >= CUT.home) return 0.04 * Math.sin(1.2 * t);
    return Math.sin(1.7 * t - 1.5) * (0.05 * sstep(L(6), L(6) + 0.5, t) + 0.05 * sstep(L(7), L(7) + 0.5, t) + 0.05 * sstep(L(8), L(8) + 0.5, t) + 0.03 * sstep(L(9), L(9) + 0.5, t));
  }
  const stagePos = (i, H, amp, out) => { const h = STEP * (i + 0.5); return out.set(base.x + amp * h * h / Math.max(H, 1), base.y + 0.06 + STEP * i, base.z); };

  // 主人公・母・店の人の姿勢
  function poseKid(t) {
    const end = t >= CUT.home, two = end ? 0 : sstep(L(7) - 0.1, L(7) + 0.3, t);
    if (end) { kid.armR.rotation.set(-1.35, 0, 0.45); kid.armL.rotation.set(-0.15, 0, -0.15); }
    else { kid.armR.rotation.set(-1.25, 0, lerp(-0.2, -0.55, two)); kid.armL.rotation.set(lerp(-0.15, -1.25, two), 0, lerp(-0.15, 0.55, two)); }
    let lick = 0; for (let n = 1; n <= 10; n++) lick = Math.max(lick, bump(t, L(n) - 0.08, 0.12));
    const up = end ? 0 : sstep(L(4), L(4) + 0.4, t) * (1 - sstep(L(8), L(8) + 0.3, t)) + 0.6 * sstep(L(8), L(8) + 0.3, t);
    const nod = bump(t, CUT.nod + 0.12, 0.1), skyUp = sstep(CUT.look, CUT.look + 0.5, t);
    kid.head.rotation.set(0.32 * lick - 0.55 * up + 0.45 * nod - 0.75 * skyUp, 0, 0);
    kid.inner.rotation.set(0.08 * lick, 0, end ? 0 : 0.06 * sstep(L(9), L(9) + 0.3, t) * Math.sin(3.1 * t));
    const happy = end ? 1 - sstep(CUT.snap, CUT.snap + 0.1, t) : 1, wow = end ? 0 : sstep(L(2), L(2) + 0.2, t);
    const ey = 1 + 0.35 * wow; kid.eyes.forEach(e => e.scale.set(ey, ey, 1));
    kid.mouth.scale.set(lerp(0.9, 1.7, happy) + 0.4 * lick, lerp(0.35, 1.3, happy) + 0.8 * lick, 0.4);
    kid.g.updateMatrixWorld(true);
  }
  function poseMom(t) {
    const end = t >= CUT.home, look = end ? 0 : sstep(L(3), L(3) + 0.3, t), shock = end ? 0 : sstep(L(8), L(8) + 0.3, t);
    const talk = end ? bump(t, CUT.mom + 0.3, 0.25) + bump(t, CUT.mom + 0.8, 0.2) : 0;
    mom.head.rotation.set(0.25 * look - 0.6 * shock + (end ? 0.25 : 0), 0.15 * look, 0);
    mom.armR.rotation.set(-2.8 * shock, 0, 0.15 + 0.55 * shock); mom.armL.rotation.set(-2.8 * shock + (end ? -0.6 : 0), 0, -0.15 - 0.55 * shock);
    mom.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * shock));
    mom.mouth.scale.set(1 + 0.6 * shock, 0.5 + 1.8 * shock + 1.2 * talk, 0.4);
  }
  function poseWorker(t) {
    const end = t >= CUT.home, turn = end ? 0 : sstep(L(5), L(5) + 0.3, t), up = end ? 0 : sstep(L(8), L(8) + 0.3, t), gape = end ? 0 : sstep(L(10), L(10) + 0.25, t);
    worker.head.rotation.set(-0.35 * turn - 0.45 * up - 0.2 * gape, -0.3 * turn * (1 - gape), 0);
    worker.eyes.forEach(e => e.scale.setScalar(1 + 0.3 * up + 0.4 * gape));
    worker.mouth.scale.set(1 + 0.8 * gape, 0.5 + 0.8 * up + 2.6 * gape, 0.4);
    worker.armR.rotation.set(-0.2 * up, 0, 0.1); worker.armL.rotation.set(-0.2 * up, 0, -0.1);
  }

  // カメラの区間 [時刻, 位置xyz, 見る点xyz, 画角]
  const CAMS = [
    [0, 0.6, 3.0, 6.5, 0.6, 2.6, 0, 45],
    [L(2), 0.3, 3.4, 9.0, 0.1, 3.1, 0, 45],
    [L(3), -0.4, 4.0, 12.0, -0.6, 3.7, 0, 45],
    [L(4), -0.4, 4.8, 13.5, -0.6, 4.6, 0, 45],
    [L(5), 0, 6.5, 18.5, 0, 6.2, 0, 45],
    [L(6), 0, 9.5, 26, 0, 9.0, 0, 45],
    [L(7), 0, 19, 48, 0, 18.5, -2, 45],
    [L(8), 6.5, 1.3, 17, 0, 13, -2, 62],
    [L(10), 2.8, 1.5, 9.5, 2.6, 6.5, -2.5, 58],
  ];
  function update(t) {
    const end = t >= CUT.home;
    poseKid(t); poseMom(t); poseWorker(t);
    // コーンの位置（片手→両手の真ん中）
    const two = end ? 0 : sstep(L(7) - 0.1, L(7) + 0.3, t);
    handR.getWorldPosition(base); handL.getWorldPosition(mid); mid.add(base).multiplyScalar(0.5); base.lerp(mid, two);
    base.y += 0.42;
    coneTip.position.copy(base);
    const tau = t - CUT.snap, fly = tau > 0 ? 4 * tau + 80 * tau * tau : 0;
    coneTop.position.set(base.x, base.y + fly, base.z);
    const topY = base.y + fly + 0.18; base.y = topY;
    // 段
    const ph = end ? Math.log2(NMAX) : TL.lickPhase(t), Hh = STEP * 2 ** ph, cnt = Math.min(NMAX, Hh / STEP), amp = bendAmp(t);
    for (let i = 0; i < NMAX; i++) {
      const s = clamp(cnt - i); stagePos(i, Hh, amp, D3.position);
      D3.scale.set(0.24 * s, 0.16 * s, 0.24 * s); D3.rotation.set(0, i * 0.7, 0); D3.updateMatrix(); scoops.setMatrixAt(i, D3.matrix);
    }
    scoops.instanceMatrix.needsUpdate = true;
    // 鳥：右上から飛んできて、段にとまる
    if (t >= L(10) && !end) {
      const k = sstep(L(10) + 0.1, TL.BIRD_LAND, t);
      stagePos(BIRD_I, Hh, amp, tmp); tmp.add(V3(0.05, 0.02, 0.36));
      bird.position.set(lerp(18, tmp.x, k), lerp(30, tmp.y, k) + 3 * Math.sin(Math.PI * k), lerp(6, tmp.z, k));
      bird.scale.setScalar(1); bird.rotation.set(0, k < 1 ? 0.3 : 1.0, 0.15 * (1 - k));
      const flap = k < 1 ? 0.9 * Math.sin(t * 28) : 0.1;
      wings.forEach(w => { w.p.rotation.x = w.s * flap; });
    } else bird.scale.setScalar(0);
    // カメラ
    if (!end) {
      const c = keyed(t, CAMS, 0.4);
      cam.position.set(c[0], c[1], c[2]); cam.fov = c[6]; cam.lookAt(c[3], c[4], c[5]);
    } else if (t < CUT.still) {
      cam.fov = 45; cam.position.set(-0.6, 3.6, 14.5); cam.lookAt(-1.3, 4.6, 0);
    } else {
      cam.fov = 45; cam.position.set(1.2, 3.1, 5.6); cam.lookAt(0.65, 3.0, 0.4);
    }
    cam.updateProjectionMatrix();
  }
  const samples = t => (t >= CUT.still ? (t < CUT.look ? 1 : 6) : t >= CUT.home ? 10 : 8);
  const anchors = { hero: () => kid.head.getWorldPosition(V3()).add(V3(0, 1.0, 0)), mom: () => mom.head.getWorldPosition(V3()).add(V3(0, 1.3, 0)) };
  return { scene, cam, update, samples, bloom: () => 0.12, anchors };
}

// ============ 場面2: 空（1 = 10m） ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8ec9f5);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 1e6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 0.8));
  const sun = new THREE.DirectionalLight(0xfff2dd, 1.8); sun.position.set(0.5, 1, 0.8); scene.add(sun);
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  const groundM = M(0x7dab62, { roughness: 1 }), ground = mesh(new THREE.PlaneGeometry(4e5, 4e5), groundM, false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 街
  const NB = 500, br = rng(5), city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.85 }), NB); city.frustumCulled = false; scene.add(city);
  const bcol = [0xf4f1ea, 0xcfd8e3, 0xe8dcc8, 0xb9c4d3, 0xdcd3f0];
  for (let i = 0; i < NB; i++) {
    const a = br() * TAU, d = 3 + br() ** 0.7 * 160, h = 1 + br() ** 2 * 5 * Math.exp(-d / 120), s = 1.5 + br() * 2.5;
    D3.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d); D3.scale.set(s, h, s); D3.rotation.set(0, br() * 3, 0); D3.updateMatrix(); city.setMatrixAt(i, D3.matrix); city.setColorAt(i, CC.setHex(bcol[i % 5]));
  }
  // 雲の層（高さ 100〜130）。カメラと塔の間はあけておく
  const NC = 520, cr = rng(29), clouds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), M(0xffffff, { roughness: 1 }), NC); clouds.frustumCulled = false; scene.add(clouds);
  for (let i = 0; i < NC; i++) {
    let x, z; do { x = (cr() - 0.5) * 700; z = (cr() - 0.7) * 600; } while (Math.abs(x) < 26 + Math.max(0, z) * 0.5 && z > -6);
    const s = 7 + cr() * 14; D3.position.set(x, 103 + cr() * 22, z); D3.scale.set(s * 1.4, s * 0.55, s); D3.rotation.set(0, 0, 0); D3.updateMatrix(); clouds.setMatrixAt(i, D3.matrix);
  }
  const tower = makeBandTower(scene);
  // 雲の中で凍った帯
  const frostM = new THREE.MeshStandardMaterial({ color: 0xf2fbff, emissive: 0xbfe6ff, emissiveIntensity: 0.25, roughness: 0.25, transparent: true, opacity: 0 });
  const fgeo = new THREE.CylinderGeometry(1, 1, 1, 32); fgeo.translate(0, 0.5, 0);
  const frost = new THREE.Mesh(fgeo, frostM); frost.position.y = 100; scene.add(frost);
  const ice = new THREE.InstancedMesh(new THREE.ConeGeometry(0.25, 1, 6), frostM, 40); ice.frustumCulled = false; scene.add(ice);
  const plane = makePlane(); plane.rotation.order = 'YXZ'; scene.add(plane);
  const stars = makeStars(1500, 6, 1000); stars.material.transparent = true; scene.add(stars);
  const bgA = new THREE.Color(0x8ec9f5), bgB = new THREE.Color(0x1a3a7a), bgC = new THREE.Color(0x02030a);
  // カメラの区間 [時刻, 距離, 見る高さ, カメラの高さ（距離に対する割合）]
  const KEYS = [
    [L(11), 26, 8, 0.12], [L(12), 38, 14, 0.12], [L(13), 62, 26, 0.12], [L(14), 105, 55, 0.12],
    [L(15), 78, 118, 0.0], [L(16), 300, 200, 0.0], [L(17), 600, 380, 0.0], [L(18), 1150, 720, 0.0], [L(19), 2300, 1420, 0.0],
    [L(20), 70, 5236, -0.5], [L(21), 6500, 9500, 0.0], [L(22), 13000, 19000, 0.0], [L(23), 26000, 38000, 0.0], [L(24), 52000, 76000, 0.0],
  ];
  function update(t) {
    const top = TL.heightM(TL.lickPhase(t)) / 10;
    const [Dc, ly, off] = keyed(t, KEYS, 0.35, [1, 2]);
    cam.position.set(0.12 * Dc, ly + off * Dc, Dc); cam.lookAt(0, ly, 0);
    cam.near = Dc * 0.01; cam.far = Dc * 50 + 1e4; cam.updateProjectionMatrix();
    const r = 0.012 * Dc; tower.set(r, top, 0.035 * Dc);
    // 凍る：15回目に塔が雲を抜けてから0.4秒で白くなる
    const fk = sstep(L(15) + 0.12, L(15) + 0.5, t), fl = clamp(top - 100, 0, 30);
    frost.scale.set(r * 1.08, Math.max(fl, 1e-3), r * 1.08); frostM.opacity = fk;
    for (let i = 0; i < 40; i++) { const a = i * 2.4, y = 100 + ((i * 7.3) % 30); D3.position.set(Math.cos(a) * r * 1.08, y - 0.6 * r, Math.sin(a) * r * 1.08); D3.rotation.set(Math.PI, 0, 0); D3.scale.setScalar(fk * r * (0.8 + (i % 3) * 0.4) * (fl > y - 100 ? 1 : 0)); D3.updateMatrix(); ice.setMatrixAt(i, D3.matrix); }
    ice.instanceMatrix.needsUpdate = true;
    // 空の色：雲の上から紺、そして黒へ
    const dk = sstep(L(16), L(20), t), bk = sstep(L(21) - 0.2, L(24), t);
    scene.background.copy(bgA).lerp(bgB, dk).lerp(bgC, bk); groundM.color.setHex(0x7dab62).lerp(CC.setHex(0x6f9fd0), sstep(L(16), L(18), t)).lerp(CC.copy(scene.background).lerp(new THREE.Color(0xffffff), 0.12), sstep(L(18), L(20), t));
    stars.position.copy(cam.position); stars.scale.setScalar(Dc * 0.02); stars.material.opacity = sstep(L(20) + 0.5, L(22), t);
    // 飛行機：右から来て、塔の手前で奥へ曲がってよける
    const u = (t - L(20)) / (L(21) - L(20) - 0.05);
    if (u > -0.1 && u < 1.1) {
      const sc = Dc / 70, s = Dc * 0.008;
      const path = uu => { const x = 30 - 60 * uu, g = Math.exp(-(((x - 3) / 10) ** 2)); return [x * sc, (-7 + 5 * g) * sc, (6 - 32 * g) * sc]; };
      const [x, y, z] = path(u), [x2, , z2] = path(u + 0.01);
      plane.position.set(x, top + y, z); plane.scale.setScalar(s);
      const yaw = Math.atan2(z2 - z, -(x2 - x)); plane.rotation.set(-yaw * 0.6, yaw, 0);
    } else plane.scale.setScalar(0);
  }
  return { scene, cam, update, samples: () => 12, bloom: () => 0.15 };
}

// ============ 場面3: 宇宙ステーション ============
function buildStation(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 3000);
  scene.add(makeStars(2000, 12, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.35;
  scene.add(new THREE.AmbientLight(0x9aa8ff, 0.55)); const sun = new THREE.DirectionalLight(0xfff4e0, 2.4); sun.position.set(6, 8, 10); scene.add(sun);
  const earth = makeEarth(V3(0.3, 0.7, 0.6).normalize()); earth.g.scale.setScalar(6); earth.g.position.set(0, -70, -32); scene.add(earth.g);
  // 塔（段を積んだ形）
  const NS = 220, TX = -1.45, SS = 0.42;
  const stack = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 12), M(0xffffff, { roughness: 0.45 }), NS); stack.frustumCulled = false; scene.add(stack);
  for (let i = 0; i < NS; i++) stack.setColorAt(i, CC.setHex(PAL[i % 8]));
  // ステーション
  const st = new THREE.Group(); st.position.set(6.2, -0.2, -2.4); scene.add(st);
  const hull = mesh(new THREE.CylinderGeometry(1.7, 1.7, 11, 32), M(0xe8ebf0, { roughness: 0.4, metalness: 0.3 })); hull.rotation.z = Math.PI / 2; st.add(hull);
  for (const x of [-5.2, -2, 1.5]) { const rg = mesh(new THREE.TorusGeometry(1.72, 0.08, 8, 32), M(0x9aa3b0)); rg.rotation.y = Math.PI / 2; rg.position.x = x; st.add(rg); }
  const cap = mesh(new THREE.SphereGeometry(1.7, 24, 16, 0, TAU, 0, Math.PI / 2), M(0xe8ebf0, { roughness: 0.4, metalness: 0.3 })); cap.rotation.z = Math.PI / 2; cap.position.x = -5.5; st.add(cap);
  const panelT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#1d3a8a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fb3ff'; g.lineWidth = 2; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(3, 0.08, 7), M(0xffffff, { map: panelT, metalness: 0.4, roughness: 0.3 })); p.position.set(0.5, s * 3.2, 0); p.rotation.x = Math.PI / 2; st.add(p); const arm = mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6), M(0x9aa3b0)); arm.position.set(0.5, s * 2.2, 0); st.add(arm); }
  // 窓と宇宙飛行士
  const AX = 0.55, AY = -1.55;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ color: 0x0b0f1a })); hole.position.set(AX, -0.35, -0.68); scene.add(hole);
  const astro = makeFigure({ shirt: 0xf4f4f4 }); astro.stool.visible = false; astro.g.scale.setScalar(0.75); astro.g.position.set(AX, AY, -0.45); scene.add(astro.g);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.72, 24, 16), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2 })); astro.head.add(helmet);
  const frame = mesh(new THREE.TorusGeometry(0.98, 0.12, 10, 32), M(0x9aa3b0, { metalness: 0.5, roughness: 0.3 })); frame.position.set(AX, -0.35, -0.1); scene.add(frame);
  const handL = astro.armL.children[1];
  const grabbed = mesh(new THREE.SphereGeometry(1, 20, 12), M(0xffffff, { roughness: 0.45 })); scene.add(grabbed);
  const SCROLL = 30, scroll = t => SCROLL * sstep(CUT.station, CUT.station + TL.GROW + 0.1, t);
  // すくう段：流れが止まったとき手の高さにある段
  const y0 = -SCROLL - 12, KI = Math.round((0.0 - y0 - SCROLL) / SS);
  grabbed.material.color.setHex(PAL[KI % 8]);
  const hp = V3();
  function update(t) {
    const sc = scroll(t);
    for (let i = 0; i < NS; i++) {
      D3.position.set(TX, y0 + i * SS + sc, 0); D3.rotation.set(0, i, 0);
      D3.scale.set(0.58, 0.3, 0.58); if (i === KI) D3.scale.setScalar(0); D3.updateMatrix(); stack.setMatrixAt(i, D3.matrix);
    }
    stack.instanceMatrix.needsUpdate = true;
    const reach = sstep(15.55, TL.GRAB, t) * (1 - sstep(TL.GRAB + 0.1, TL.GRAB + 0.4, t));
    astro.armL.rotation.set(-0.3 * reach, 0, -0.2 - 1.35 * reach); astro.armR.rotation.set(-0.2, 0, 0.25);
    astro.head.rotation.set(0, -0.5 * sstep(15.45, 15.7, t), 0);
    astro.eyes.forEach(e => e.scale.setScalar(1 + 0.3 * reach)); astro.mouth.scale.set(1.2, 0.6 + 0.8 * sstep(TL.GRAB, TL.GRAB + 0.2, t), 0.4);
    astro.g.updateMatrixWorld(true); handL.getWorldPosition(hp);
    if (t < TL.GRAB) grabbed.position.set(TX, y0 + KI * SS + sc, 0); else grabbed.position.copy(hp).add(V3(-0.1, 0.12, 0.1));
    grabbed.scale.set(0.58, 0.3, 0.58);
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.03;
    cam.position.set(0.4, 0.4, 10.5 - 0.4 * sstep(CUT.station, CUT.wide, t)); cam.lookAt(0.4, 0.2, 0);
  }
  return { scene, cam, update, samples: t => (t < CUT.station + 0.45 ? 24 : 8), bloom: () => 0.2 };
}

// ============ 場面4: 地球と月 ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 1e5);
  const stars = makeStars(2400, 4, 2500); scene.add(stars);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35)); const sunL = new THREE.DirectionalLight(0xffffff, 2.6); sunL.position.set(1, 0.4, 0.9); scene.add(sunL);
  const earth = makeEarth(V3(1, 0.4, 0.9).normalize()); scene.add(earth.g);
  const tower = makeBandTower(scene);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshStandardMaterial({ map: moonTex(false), roughness: 1 })); scene.add(moon);
  // べちゃっとついたアイス
  const splat = new THREE.Group(); moon.add(splat);
  const sr = rng(77);
  const blobs = Array.from({ length: 26 }, (_, i) => {
    const m = mesh(new THREE.SphereGeometry(1, 16, 10), M(PAL[i % 8], { roughness: 0.4 }), false);
    const pol = i < 8 ? 0.12 + sr() * 0.15 : 0.25 + sr() * 0.45, az = sr() * TAU;
    const n = V3(Math.sin(pol) * Math.cos(az), -Math.cos(pol), Math.sin(pol) * Math.sin(az));
    m.position.copy(n); m.quaternion.setFromUnitVectors(V3(0, 1, 0), n);
    const s = i < 8 ? 0.28 : 0.08 + sr() * 0.1; m.userData = { s, pol }; splat.add(m); return m;
  });
  const KEYS = [
    [L(26), 9, 48], [L(27), 12, 60], [L(28), 18, 86], [L(29), 30, 135], [L(30), 55, 230], [L(31), 100, 420], [L(32), 388, 1300], [L(33) + 0.05, 607, 44],
  ];
  function update(t) {
    const [cy, Dc] = keyed(t, KEYS, 0.35, [2]);
    const es = Math.max(1, Dc / 450);
    earth.g.scale.setScalar(es); earth.u.ct.value = t * 0.02; earth.g.rotation.y = 0.6 + t * 0.03;
    const base = 10 * es, moonC = TL.MOON_C, mr = TL.MOON_R * es, moonBottom = moonC - mr;
    moon.position.set(0, moonC, 0); moon.scale.setScalar(mr); moon.rotation.set(0, 1.2, 0);
    const len = Math.min(TL.unitsOf(TL.heightM(TL.lickPhase(t))), moonBottom - base + 0.3 * es);
    tower.m.position.set(0, base - 0.2, 0); tower.set(Math.max(0.006 * Dc, 0.12), len + 0.2, 0.03 * Dc);
    tower.cap.visible = t < TL.MOON_HIT;
    const sk = t - TL.MOON_HIT;
    blobs.forEach((b, i) => { const k = sk <= 0 ? 0 : clamp(sk / (0.08 + b.userData.pol * 0.25)); const s = b.userData.s * k; b.scale.set(s, s * 0.35, s); b.position.setLength(1 + 0.02); });
    cam.position.set(0, cy - (t > L(33) ? 12 * sstep(L(33), L(33) + 0.4, t) : 0), Dc); cam.lookAt(0, cy, 0);
    cam.near = Dc * 0.01; cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.25 };
}

// ============ 場面5: 昼の月 ============
function buildMoon(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x86c3f0);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9)); const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 2, 6); scene.add(sun);
  const tex = moonTex(true);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(2.3, 64, 32), new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, roughness: 1 })); scene.add(moon);
  moon.position.set(0, 0.4, 0);
  const cloudM = M(0xffffff, { roughness: 1, transparent: true, opacity: 0.85 });
  for (const [x, y, s] of [[-2.2, -3.2, 1.3], [-1.2, -3.5, 1.0], [1.9, -3.7, 1.2], [2.8, -3.3, 0.9], [-3.0, 3.4, 0.8]]) { const c = mesh(new THREE.SphereGeometry(1, 20, 12), cloudM, false); c.scale.set(s * 1.6, s * 0.5, s * 0.6); c.position.set(x, y, -3); scene.add(c); }
  function update(t) {
    moon.rotation.set(0, 0, 0);
    cam.position.set(0, 0, 14); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.08 };
}

const HEADER = 'もしもアイスが なめるたびに2倍';
const STAMPS = TL.STAMPS.map(([n, text]) => [n === 33 ? TL.MOON_HIT : L(n), text, n === 33 ? 0.6 : 1.15]);

export default function ({ ui }) {
  const stage = createStage();
  const street = buildStreet(stage), sky = buildSky(stage), station = buildStation(stage), space = buildSpace(stage), moon = buildMoon(stage);
  const pick = t => (t < CUT.sky ? street : t < CUT.station ? sky : t < CUT.wide ? station : t < CUT.home ? space : t < CUT.moon ? street : moon);
  ui.el.title.style.top = '1290px';

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしもアイスが<br><b>なめるたびに2倍</b><br>の段になったら');
    ui.header(t, HEADER);
    const n = TL.lickCount(t), [num, unit] = TL.fmtHeight(n);
    ui.counter(t, { pill: n ? `${n}なめ` : 'なめる前', label: n <= 7 ? `${TL.stages(n)}段 高さ` : '高さ', num, unit, color: n >= 25 ? '#ffffff' : n >= 10 ? '#ff5a3c' : '#ffe033', popAt: TL.lickAt(t) });
    ui.stamp(t, STAMPS);
    if (sc === street) {
      ui.bubble(t, [[L(1), L(1) + 1.0, 'ふえた！']], sc.anchors.hero(), sc.cam, 0);
      ui.bubble(t, [[CUT.mom, CUT.momTo, '落とさないでよ']], sc.anchors.mom(), sc.cam, 1);
    }
    ui.flash(t, CUT.sky, { pre: 0.08, post: 0.35 }); ui.flash(t, CUT.station, { pre: 0.12, post: 0.4 }); ui.flash(t, CUT.wide, { pre: 0.08, post: 0.3 });
    ui.fade(t, CUT.home, 0.22); ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
