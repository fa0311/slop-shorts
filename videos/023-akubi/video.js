// 023 もしもあくびが100%うつったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしもあくびが100%うつったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, CUT, T, yawnK } = TL;
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const SHIRTS = [0x2f7df6, 0xe5484d, 0x22b573, 0xf5b301, 0x9b59b6, 0x444b57];
const P = V3(), Q = new THREE.Quaternion(), E = new THREE.Euler();

// ============ 「ふぁ〜」の吹き出し ============
const fuaTex = canvasTex(256, 140, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.strokeStyle = '#111111'; g.lineWidth = 9;
  g.beginPath(); g.roundRect(8, 8, w - 16, h - 40, 40); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(50, h - 34); g.lineTo(34, h - 6); g.lineTo(84, h - 34); g.closePath(); g.fill(); g.stroke();
  g.fillRect(48, h - 40, 34, 8);
  g.fillStyle = '#111111'; g.font = 'bold 74px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ふぁ〜', w / 2, (h - 32) / 2 + 6);
});
function makeFua(size = 1.3) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fuaTex, toneMapped: false, depthTest: false }));
  s.renderOrder = 10; s.userData.size = size; s.scale.set(0, 0, 1); return s;
}
// 吹き出しの大きさ：出た瞬間に少し跳ねる
function setFua(s, k, pos) {
  const sz = s.userData.size * (k > 0 ? Math.min(1, k * 2.2) : 0);
  s.scale.set(sz, sz * 140 / 256, 1); if (pos) s.position.copy(pos);
}

// ============ 人物のあくび ============
// 右手が口元へ行く向き（体の座標で、肩 (0.6,1.98,0) → 口の右下）
const TO_MOUTH = new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), V3(0.3 - 0.6, 2.28 - 1.98, 0.62).normalize());
function rig(f) {
  f.mouth.material.color.setHex(0x3a0d12);
  f.armRest = { r: new THREE.Quaternion(), l: new THREE.Quaternion() };
  return f;
}
// o: lean（前傾）, yawn（0〜1）, eyes（目の開き 0〜1）, headX/headY, armX（腕の前への上げ）
function pose(f, { lean = 0, yawn = 0, eyes = 1, headX = 0, headY = 0, armX = -0.5, armLX = null } = {}) {
  f.inner.rotation.set(lean - 0.25 * yawn, 0, 0);
  f.head.rotation.set(headX - 0.35 * yawn, headY, 0);
  f.mouth.scale.set(1 + yawn, 0.5 + 1.5 * yawn, 0.4 + 0.2 * yawn); f.mouth.position.y = -0.17 - 0.07 * yawn;
  const e = Math.min(eyes, 1 - 0.88 * yawn);
  for (const ey of f.eyes) ey.scale.set(1 + 0.5 * (1 - e), e, 1);
  f.armR.quaternion.setFromEuler(E.set(armX, 0, 0.1)).slerp(TO_MOUTH, yawn);
  f.armL.rotation.set(armLX ?? armX, 0, -0.1);
}
const headTop = f => f.head.getWorldPosition(V3()).add(V3(0.75, 0.95, 0));

// ============ 猫（015 の茶トラを写し、口と牙を足した） ============
const FUR = 0xe8913a, STRIPE = '#b8611f';
function stripeTex(vertical) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = STRIPE;
    for (let i = 0; i < 7; i++) { const p = (i + 0.3) / 7; if (vertical) g.fillRect(p * w, 0, w * 0.055, h); else g.fillRect(0, p * h, w, h * 0.055); }
  });
}
function makeCat() {
  const g = new THREE.Group();
  const furM = M(0xffffff, { map: stripeTex(false), roughness: 0.85 });
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), furM); body.rotation.z = Math.PI / 2; body.scale.set(0.95, 1, 1); g.add(body);
  const head = new THREE.Group(); head.position.set(0.5, 0.18, 0); g.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 28, 20), plainM); skull.position.set(0.18, 0.08, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), whiteM); muzzle.position.set(0.4, -0.02, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.5, 0.04, 0); head.add(nose);
  const eyeM = M(0x1a1a12, { roughness: 0.2 }), shineM = glowM(0xffffff, 1), eyes = [];
  for (const z of [-0.15, 0.15]) {
    const e = new THREE.Group(); e.position.set(0.42, 0.14, z); head.add(e); eyes.push(e);
    const ball = mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM, false); ball.scale.set(0.6, 1.2, 1); e.add(ball);
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), shineM); s.position.set(0.035, 0.03, z * 0.08); e.add(s);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), plainM); ear.position.set(0.14, 0.38, z * 1.05); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.2, 0.36, z * 1.05); inn.rotation.set(z * -2, 0, -0.15); head.add(inn);
    for (const dy of [-0.02, 0.03]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), glowM(0xffffff, 0.9)); w.position.set(0.47, dy, z * 1.6); w.rotation.set(Math.PI / 2, 0, dy * 3); head.add(w); }
  }
  // 口（開くと赤い中と牙2本が見える）。jaw の拡大率で開け閉めする
  const jaw = new THREE.Group(); jaw.position.set(0.47, -0.07, 0); head.add(jaw);
  const inside = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5a0f18 })); inside.scale.set(0.35, 1, 1); jaw.add(inside);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe8667a })); tongue.position.set(0.02, -0.05, 0); tongue.scale.set(0.5, 0.5, 1); jaw.add(tongue);
  const fangs = new THREE.Group(); jaw.add(fangs);
  for (const z of [-0.055, 0.055]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.07, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); f.rotation.z = Math.PI; f.position.set(0.04, 0.055, z); fangs.add(f); }
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.12, 0), V3(-0.98, 0.35, 0), V3(-0.92, 0.6, 0)]);
  const tail = mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), M(0xffffff, { map: stripeTex(true), roughness: 0.85 })); g.add(tail);
  const tip = mesh(new THREE.SphereGeometry(0.07, 12, 8), plainM); tip.position.copy(curve.getPoint(1)); g.add(tip);
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), plainM); l.position.set(x, -0.38, z); g.add(l);
    const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), whiteM); p.position.set(x + 0.03, -0.6, z); p.scale.set(1.2, 0.8, 1); g.add(p);
  }
  return { g, head, eyes, jaw, fangs };
}

// ============ 場面A・F：会議室 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe4ea);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 200);
  const sun = lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [6, 14, 10], range: 12, env: 0.35 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x8a96a8, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(40, 12), M(0xeef0f2), false); wall.position.set(0, 6, -2.2); scene.add(wall);
  const lwall = mesh(new THREE.PlaneGeometry(30, 12), M(0xe4e7eb), false); lwall.position.set(-9, 6, 5); lwall.rotation.y = Math.PI / 2; scene.add(lwall);
  const ceil = mesh(new THREE.PlaneGeometry(40, 30), M(0xf6f6f6), false); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 6.2, 5); scene.add(ceil);
  // 長机
  const woodM = M(0xc89b6a, { roughness: 0.5 });
  const top = mesh(new RoundedBox(9.6, 0.12, 1.6), woodM); top.position.set(0, 1.45, 1.1); scene.add(top);
  const front = mesh(new THREE.BoxGeometry(9.4, 1.0, 0.06), M(0x9c7450)); front.position.set(0, 0.9, 1.85); scene.add(front);
  for (const x of [-4.6, 4.6]) { const l = mesh(new THREE.BoxGeometry(0.1, 1.4, 1.4), M(0x555a66, { metalness: 0.5, roughness: 0.4 })); l.position.set(x, 0.7, 1.1); scene.add(l); }
  // 机の上の小物：資料とコップ
  const cr = rng(5);
  for (let i = 0; i < 6; i++) {
    const x = -3.75 + i * 1.5;
    const paper = mesh(new THREE.BoxGeometry(0.5, 0.01, 0.7), M(0xffffff), false); paper.position.set(x - 0.25, 1.52, 0.95); paper.rotation.y = (cr() - 0.5) * 0.5; scene.add(paper);
    const cup = mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.25, 16), M(0xf4f4f4)); cup.position.set(x + 0.45, 1.64, 1.3); scene.add(cup);
  }
  // スクリーンとグラフ
  const scrT = canvasTex(720, 440, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; g.font = 'bold 52px "Noto Sans CJK JP"'; g.fillText('第3四半期の進捗', 40, 80);
    const vals = [0.3, 0.45, 0.4, 0.62, 0.7]; vals.forEach((v, i) => { g.fillStyle = i === 4 ? '#e5484d' : '#2f7df6'; g.fillRect(90 + i * 120, h - 40 - v * 280, 80, v * 280); });
    g.fillStyle = '#222'; g.fillRect(60, h - 40, w - 120, 4);
  });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), new THREE.MeshBasicMaterial({ map: scrT, color: 0xdddddd })); scr.position.set(-6.6, 3.7, -2.15); scene.add(scr);
  const scrB = mesh(new THREE.BoxGeometry(3.8, 2.4, 0.05), M(0x333333)); scrB.position.set(-6.6, 3.7, -2.19); scene.add(scrB);
  // 6人
  const people = SHIRTS.map((c, i) => { const f = rig(makeFigure({ shirt: c })); f.g.position.set(-3.75 + i * 1.5, 0, 0); scene.add(f.g); f.stool.children[0].material.color.setHex(0x333a46); return f; });
  // 発表者（左手に資料）
  const pres = rig(makeFigure({ shirt: 0xffffff, standing: true })); pres.g.position.set(-5.7, 0, 0.4); pres.g.rotation.y = 1.0; scene.add(pres.g);
  const tie = mesh(new THREE.BoxGeometry(0.14, 0.6, 0.04), M(0xd7263d)); tie.position.set(0, 1.75, 0.5); pres.inner.add(tie);
  const held = mesh(new THREE.BoxGeometry(0.5, 0.7, 0.03), M(0xffffff)); held.position.set(0, -0.95, 0.15); held.rotation.x = -0.4; pres.armL.add(held);
  const sheets = [0, 1, 2].map(i => { const s = mesh(new THREE.BoxGeometry(0.5, 0.01, 0.7), M(0xffffff)); scene.add(s); return s; });
  // 天井のカメラ（黒い箱、レンズ、赤いランプ）
  const camBox = new THREE.Group(); camBox.position.set(3.2, 5.2, 2.6); scene.add(camBox);
  const rod = mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 8), M(0x222222)); rod.position.y = 0.5; camBox.add(rod);
  const body = new THREE.Group(); body.rotation.set(0.45, -0.6, 0); camBox.add(body); // レンズは −z（人のほう）
  body.add(mesh(new THREE.BoxGeometry(0.5, 0.35, 0.6), M(0x151515, { roughness: 0.4 })));
  const lens = mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.14, 24), M(0x050505, { roughness: 0.1, metalness: 0.5 })); lens.rotation.x = Math.PI / 2; lens.position.z = -0.36; body.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), M(0x1a3a6a, { roughness: 0.05, metalness: 0.8 })); glass.position.z = -0.431; glass.rotation.y = Math.PI; body.add(glass);
  const lampM = glowM(0xff2020, 3);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), lampM); lamp.position.set(0.18, 0.18, 0.1); body.add(lamp);
  // 落ちの猫
  const cat = makeCat(); cat.g.scale.setScalar(1.25); cat.g.position.set(1.5, 1.51 + 0.68 * 1.25, 1.1); cat.g.rotation.y = -Math.PI / 2; scene.add(cat.g);
  // ふぁ〜
  const fuas = [...people, pres].map(() => { const s = makeFua(1.25); scene.add(s); return s; });
  const fuaCat = makeFua(1.0); scene.add(fuaCat);
  const startOf = i => (i < 6 ? T.table[i] : T.presenter);
  const look = V3();

  function update(t) {
    const sleep = t >= CUT.sleep;
    cat.g.visible = sleep; sun.intensity = sleep ? 0.9 : 1.3;
    if (!sleep) {
      people.forEach((f, i) => { const k = yawnK(t, startOf(i)); pose(f, { yawn: k, armX: -0.6 }); setFua(fuas[i], k, headTop(f)); });
      const kp = yawnK(t, T.presenter), dropped = t >= T.drop;
      // 発表者：話しながら右手でスクリーンを指す → あくび。左手の資料は落ちる
      const talk = 0.15 * Math.sin(TAU * 1.3 * t);
      pose(pres, { yawn: kp, armX: -0.3, armLX: dropped ? -0.2 : -0.9 });
      if (kp === 0 && t < T.presenter) pres.armR.rotation.set(-1.3 + talk, 0, 0.9);
      pres.head.rotation.y += 0.2 * Math.sin(TAU * 0.5 * t);
      held.visible = !dropped;
      sheets.forEach((s, i) => {
        const tau = Math.max(0, t - T.drop - i * 0.05), y = Math.max(0.02 + i * 0.012, 1.7 - 5 * tau * tau);
        s.visible = dropped; s.position.set(-5.0 + 0.35 * i + 0.4 * Math.min(tau, 0.6), y, 1.0 + 0.2 * i);
        s.rotation.set(y > 0.1 ? 0.8 * Math.sin(9 * tau + i) : 0, i * 0.7, y > 0.1 ? 0.5 * Math.cos(7 * tau + i) : 0);
      });
      setFua(fuas[6], kp, headTop(pres));
      setFua(fuaCat, 0);
      lampM.color.setHex(0xff2020).multiplyScalar(t > T.camZoom && Math.floor(t * 6) % 2 ? 0.4 : 3);
      // カメラ
      const z = sstep(T.camZoom, CUT.online - 0.2, t), k0 = sstep(0, T.camZoom, t);
      const p0 = V3(12, 5.2, 9.5).lerp(V3(0.5, 2.4, 0.3), 0.08 * k0), l0 = V3(0.5, 2.4, 0.3);
      cam.position.copy(p0).lerp(V3(5.0, 4.4, 5.2), z); look.copy(l0).lerp(V3(3.2, 5.1, 2.6), z);
      cam.fov = lerp(48, 32, z);
    } else {
      // 寝ている会議室
      people.forEach((f, i) => {
        const br = 0.03 * Math.sin(TAU * 0.35 * t + i);
        pose(f, { lean: 0.3 + br, headX: 0.45, eyes: 0.12, armX: -1.35 }); setFua(fuas[i], 0);
      });
      pose(pres, { eyes: 0.12, armX: -0.2 }); setFua(fuas[6], 0);
      // 右端の1人：薄目で猫を見て、あくび
      const r = people[5], up = sstep(T.peek, T.peek + 0.4, t), ky = yawnK(t, T.last);
      pose(r, { lean: lerp(0.3, 0.1, up), headX: lerp(0.45, 0.05, up), headY: -0.55 * up * (1 - ky), eyes: lerp(0.12, 0.35, up), yawn: ky, armX: -1.35 });
      setFua(fuas[5], ky, headTop(r));
      held.visible = false; sheets.forEach((s, i) => { s.visible = true; s.position.set(-5.0 + 0.35 * i + 0.24, 0.02 + i * 0.012, 1.0 + 0.2 * i); s.rotation.set(0, i * 0.7, 0); });
      lampM.color.setHex(0xff2020).multiplyScalar(3);
      // 猫：見回す → あくび
      const kc = yawnK(t, T.cat);
      cat.head.rotation.set(0, 0.5 * Math.sin(TAU * (t - CUT.sleep) / 2.4) * (1 - kc), 0.45 * kc);
      cat.jaw.scale.set(1, 0.15 + 1.6 * kc, 1); cat.jaw.position.y = -0.07 - 0.07 * kc; cat.fangs.visible = kc > 0.15;
      for (const e of cat.eyes) e.scale.set(1, 1 - 0.85 * kc, 1);
      setFua(fuaCat, kc, cat.head.getWorldPosition(V3()).add(V3(0.9, 0.9, 0)));
      const k = sstep(CUT.sleep, DUR, t);
      cam.position.set(2.3, lerp(4.4, 3.3, k), 0.5 + lerp(17, 10.5, sstep(CUT.sleep, T.cat, t))); look.set(2.3, 2.0, 0.5); cam.fov = 46;
    }
    // 発表者は寝ると床に横になる
    pres.g.position.set(-5.7, sleep ? 0.3 : 0, 0.8); pres.g.rotation.set(sleep ? -Math.PI / 2 : 0, sleep ? 0 : 1.0, sleep ? 1.2 : 0);
    cam.updateProjectionMatrix(); cam.lookAt(look);
  }
  const samples = t => (t > T.camZoom && t < CUT.online ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.25 };
}
function RoundedBox(w, h, d) { return new THREE.BoxGeometry(w, h, d); }

// ============ 場面B：オンライン会議 ============
function buildOnline(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2030);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  stage.renderer.localClippingEnabled = true;
  lights(scene, stage, { amb: 0.7, sun: 1.2, pos: [3, 6, 14], range: 10, env: 0.4 });
  const SZ = 2.0, GAP = 0.15, PITCH = SZ + GAP, X0 = -1.5 * PITCH, Y0 = 2.3;
  const panel = mesh(new THREE.BoxGeometry(9.2, 11.6, 0.2), M(0x0c0e14, { roughness: 0.6 }), false); panel.position.set(0, -0.6, -1.2); scene.add(panel);
  const barT = canvasTex(900, 110, (g, w, h) => { g.fillStyle = '#2b3348'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; g.beginPath(); g.arc(50, h / 2, 16, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.font = 'bold 60px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.fillText('オンライン会議', 84, h / 2 + 3); g.font = 'bold 44px "Noto Sans CJK JP"'; g.textAlign = 'right'; g.fillText('参加者 100', w - 30, h / 2 + 3); });
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.05), new THREE.MeshBasicMaterial({ map: barT })); bar.position.set(0, Y0 + SZ / 2 + 0.75, -1.05); scene.add(bar);
  const BG = [0xc9d8f0, 0xf0d9c9, 0xd2efd5, 0xf2ecc4, 0xe3d4f0, 0xd5dde3];
  const SK = [0xffd9b3, 0xf1c9a5, 0xd9a77e, 0xffe0c4, 0xb98463];
  const r = rng(23), cells = [];
  for (let row = 0; row < 4; row++) for (let col = 0; col < 4; col++) {
    const cx = X0 + col * PITCH, cy = Y0 - row * PITCH;
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(SZ, SZ), M(BG[(row * 4 + col) % 6], { roughness: 0.9 })); bg.position.set(cx, cy, -1.0); scene.add(bg);
    const f = rig(makeFigure({ shirt: SHIRTS[Math.floor(r() * 6)], skin: SK[Math.floor(r() * 5)] }));
    f.stool.visible = false; f.g.scale.setScalar(0.62); f.g.position.set(cx + (r() - 0.5) * 0.2, cy - 1.72, -0.2); scene.add(f.g);
    const planes = [new THREE.Plane(V3(1, 0, 0), -(cx - SZ / 2)), new THREE.Plane(V3(-1, 0, 0), cx + SZ / 2), new THREE.Plane(V3(0, 1, 0), -(cy - SZ / 2)), new THREE.Plane(V3(0, -1, 0), cy + SZ / 2)];
    f.g.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.clippingPlanes = planes; } });
    const s = makeFua(0.85); scene.add(s);
    // 吹き出しは枠の右上の内側
    cells.push({ f, s, at: TL.gridAt(col, row), pos: V3(cx + 0.45, cy + 0.6, 0.5), ph: r() * TAU });
  }
  function update(t) {
    for (const c of cells) {
      const k = yawnK(t, c.at), done = t > c.at + TL.YAWN;
      // あくびのあとは眠そうな目のまま
      pose(c.f, { yawn: k, armX: -0.3, eyes: done ? 0.4 : 1, headY: 0.15 * Math.sin(t * 1.1 + c.ph) });
      setFua(c.s, k, c.pos);
    }
    const k = sstep(CUT.online, CUT.city, t);
    cam.position.set(0, 1.0, 22.5 * (1 - 0.04 * k)); cam.lookAt(0, 1.0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 場面C：街 ============
const HALF = 1.15;
function makeCrowd(n, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const SK = [0xf1c9a5, 0xffd9b3, 0xd9a77e];
  const bodyGeo = new THREE.CapsuleGeometry(0.35, 0.8, 4, 12); bodyGeo.translate(0, 0.75 - HALF, 0);
  const headGeo = new THREE.SphereGeometry(0.36, 16, 12); headGeo.translate(0, 1.94 - HALF, 0);
  const body = new THREE.InstancedMesh(bodyGeo, M(0xffffff), n);
  const head = new THREE.InstancedMesh(headGeo, M(0xffffff, { roughness: 0.7 }), n);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 }), 2 * n);
  const mouth = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3a0d12 }), n);
  const hand = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), M(0xffffff, { roughness: 0.7 }), n);
  const fua = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 140 / 256), new THREE.MeshBasicMaterial({ map: fuaTex, transparent: true, toneMapped: false, depthWrite: false }), n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) { body.setColorAt(i, c.setHex(SHIRTS[Math.floor(r() * SHIRTS.length)])); const sk = SK[Math.floor(r() * 3)]; head.setColorAt(i, c.setHex(sk)); hand.setColorAt(i, c.setHex(sk)); }
  for (const m of [body, head, eyes, mouth, hand, fua]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  eyes.castShadow = mouth.castShadow = fua.castShadow = false; fua.renderOrder = 5;
  const B = new THREE.Matrix4(), X = new THREE.Matrix4(), L = new THREE.Matrix4(), S = V3(), Z = new THREE.Matrix4().makeScale(0, 0, 0), Pp = V3(), Qq = new THREE.Quaternion();
  const HY = 1.94 - HALF;
  return {
    g, n,
    // pos は体の中心。k はあくびの開き、e は目の開き
    set(i, pos, quat, s, k, e, camQ) {
      B.compose(pos, quat, S.set(s, s, s)); body.setMatrixAt(i, B); head.setMatrixAt(i, B);
      const ey = Math.min(e, 1 - 0.88 * k);
      for (const [j, ex] of [[0, -0.13], [1, 0.13]]) { L.compose(Pp.set(ex, HY + 0.05, 0.32), Qq.identity(), S.set(1 + 0.4 * (1 - ey), ey, 1)); eyes.setMatrixAt(2 * i + j, X.multiplyMatrices(B, L)); }
      L.compose(Pp.set(0, HY - 0.14 - 0.04 * k, 0.32), Qq.identity(), S.set(1 + 1.2 * k, 0.45 + 2.4 * k, 0.5)); mouth.setMatrixAt(i, X.multiplyMatrices(B, L));
      if (k > 0.02) { L.compose(Pp.set(0.24, HY - 0.25, 0.36), Qq.identity(), S.setScalar(Math.min(1, k * 2))); hand.setMatrixAt(i, X.multiplyMatrices(B, L)); } else hand.setMatrixAt(i, Z);
      if (k > 0.02 && i % 3 === 0) { const z = s * 1.1 * Math.min(1, k * 2.2); Pp.set(0.55, HY + 0.85, 0).applyMatrix4(B); fua.setMatrixAt(i, X.compose(Pp, camQ, S.set(z, z, z))); } else fua.setMatrixAt(i, Z);
    },
    flush() { for (const m of [body, head, eyes, mouth, hand, fua]) m.instanceMatrix.needsUpdate = true; },
  };
}
// 大型ビジョンの顔（2D）。k はあくびの開き
function drawFace(g, w, h, k) {
  g.fillStyle = '#7fb3e6'; g.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 0.56 - k * 10, R = h * 0.4;
  g.fillStyle = '#2f7df6'; g.beginPath(); g.ellipse(cx, h + 40, R * 1.3, R * 0.9, 0, 0, TAU); g.fill();
  g.fillStyle = '#ffd9b3'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(cx, cy - 10, R * 1.02, Math.PI * 1.08, Math.PI * 1.92); g.fill();
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 10; g.lineCap = 'round'; g.fillStyle = '#1b1b1b';
  for (const s of [-1, 1]) {
    const ex = cx + s * R * 0.38, ey = cy - R * 0.08;
    if (k > 0.4) { g.beginPath(); g.moveTo(ex - 26, ey); g.quadraticCurveTo(ex, ey + 10, ex + 26, ey); g.stroke(); }
    else { g.beginPath(); g.ellipse(ex, ey, 13, 18 * (1 - k * 1.5), 0, 0, TAU); g.fill(); }
  }
  g.fillStyle = '#ff9aa2'; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * R * 0.62, cy + R * 0.2, 22, 0, TAU); g.fill(); }
  g.fillStyle = '#4a1418'; g.beginPath(); g.ellipse(cx, cy + R * 0.42, 20 + 40 * k, 10 + 70 * k, 0, 0, TAU); g.fill();
  if (k > 0.2) { g.fillStyle = '#e8667a'; g.beginPath(); g.ellipse(cx, cy + R * 0.42 + 50 * k, 26 * k, 18 * k, 0, 0, TAU); g.fill(); }
  if (k > 0.05) { g.fillStyle = '#ffd9b3'; g.strokeStyle = '#c99a78'; g.lineWidth = 5; g.beginPath(); g.ellipse(cx + R * 0.55 - 30 * k, cy + R * 0.6, 48 * Math.min(1, k * 2), 36 * Math.min(1, k * 2), -0.4, 0, TAU); g.fill(); g.stroke(); }
}
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fc0e0);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 600);
  lights(scene, stage, { amb: 0.65, sun: 1.3, pos: [30, 60, 40], range: 45, env: 0.3, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(300, 300), M(0x9aa1ab, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const roadM = M(0x3a3f47, { roughness: 1 });
  const rd1 = mesh(new THREE.PlaneGeometry(300, 7), roadM, false); rd1.rotation.x = -Math.PI / 2; rd1.position.set(0, 0.02, 10); scene.add(rd1);
  const rd2 = mesh(new THREE.PlaneGeometry(7, 300), roadM, false); rd2.rotation.x = -Math.PI / 2; rd2.position.set(0, 0.02, 0); scene.add(rd2);
  // 横断歩道（白線）
  const zebraM = M(0xf4f4f4, { roughness: 0.8 });
  for (let k = -3; k <= 3; k++) for (const [x, z, rot] of [[k * 0.9, 4.2, 0], [k * 0.9, 15.8, 0], [-5.2, 10 + k * 0.9, 1], [5.2, 10 + k * 0.9, 1]]) {
    const b = mesh(new THREE.PlaneGeometry(0.5, 3), zebraM, false); b.rotation.set(-Math.PI / 2, 0, rot ? Math.PI / 2 : 0); b.position.set(x, 0.03, z); scene.add(b);
  }
  // ビル
  const facade = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5d6673'; for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) g.fillRect(6 + x * 14, 6 + y * 15, 9, 9); }, [1, 3]);
  const br = rng(9);
  for (const [x, z, w, d, h] of [[-20, -10, 12, 12, 26], [-20, 26, 12, 14, 18], [16, -12, 14, 12, 30], [34, 30, 12, 12, 20], [-34, 8, 10, 10, 22], [34, 8, 12, 10, 16], [-6, -30, 14, 10, 34], [10, -32, 10, 10, 24]]) {
    const b = mesh(new THREE.BoxGeometry(w, h, d), M([0xb8c2cf, 0xc9b9a8, 0xa9b8c6][Math.floor(br() * 3)], { map: facade, roughness: 0.8 })); b.position.set(x, h / 2, z); scene.add(b);
  }
  // 大型ビジョン（左のビルの、交差点側の面）
  const SCR = V3(-13.6, 13, -6);
  const faceCanvas = document.createElement('canvas'); faceCanvas.width = 640; faceCanvas.height = 384;
  const fg = faceCanvas.getContext('2d'); const faceT = new THREE.CanvasTexture(faceCanvas); faceT.colorSpace = THREE.SRGBColorSpace;
  const frame = mesh(new THREE.BoxGeometry(0.4, 7.6, 12.4), M(0x111111)); frame.position.copy(SCR).add(V3(0.1, 0, 0)); scene.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(12, 7.2), new THREE.MeshBasicMaterial({ map: faceT, color: new THREE.Color(1.3, 1.3, 1.3), toneMapped: false })); screen.position.copy(SCR).add(V3(0.32, 0, 0)); screen.rotation.y = Math.PI / 2; scene.add(screen);
  let lastK = -1;
  // 群れ 700人：交差点のまわりを z 方向・x 方向に歩く
  const N = 700, crowd = makeCrowd(N, 31); scene.add(crowd.g);
  const pr = rng(77), ppl = Array.from({ length: N }, () => {
    const alongZ = pr() < 0.55, dir = pr() < 0.5 ? -1 : 1;
    const x = alongZ ? lerp(-9, 9, pr()) : lerp(-12, 14, pr()), z = alongZ ? lerp(-8, 30, pr()) : [2.5, 3.5, 5, 17, 18.5][Math.floor(pr() * 5)] + (pr() - 0.5);
    const d = Math.hypot(x - SCR.x, (z - SCR.z) * 0.9, 0);
    return { x, z, vx: alongZ ? 0 : dir * 1.3, vz: alongZ ? dir * 1.3 : 0, d, ph: pr() };
  });
  const dmin = Math.min(...ppl.map(p => p.d));
  for (const p of ppl) p.ty = T.crowd0 + T.CROWD_K * (p.d - dmin);
  // 車 8台（横の道路を走る）
  const CARC = [0xe5484d, 0xffffff, 0x2f7df6, 0xf5b301, 0x22b573, 0x444b57];
  const cars = Array.from({ length: 8 }, (_, i) => {
    const g = new THREE.Group(); const c = CARC[i % 6];
    const b = mesh(new THREE.BoxGeometry(3.6, 1.0, 1.7), M(c, { roughness: 0.4 })); b.position.y = 0.75; g.add(b);
    const cab = mesh(new THREE.BoxGeometry(2.0, 0.8, 1.5), M(0x2a3444, { roughness: 0.2 })); cab.position.set(-0.2, 1.6, 0); g.add(cab);
    for (const x of [-1.2, 1.2]) for (const z of [-0.85, 0.85]) { const wh = mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.2, 14), M(0x111111)); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.35, z); g.add(wh); }
    scene.add(g);
    const lane = i % 2 ? 1 : -1, x0 = -40 + i * 11 + (lane > 0 ? 0 : 4);
    const tyD = Math.hypot(x0 - SCR.x, 10 - SCR.z);
    return { g, lane, x0, v: 6 * -lane, ty: T.crowd0 + T.CROWD_K * (tyD - dmin) };
  });
  const camQ = new THREE.Quaternion(), look = V3();
  function update(t) {
    const tc = t - CUT.city;
    const kScr = yawnK(t, T.screen); const sleepy = t > T.screen + TL.YAWN ? 1 : 0;
    const kd = Math.round(kScr * 40) / 40 + sleepy * 0.001;
    if (kd !== lastK) { drawFace(fg, 640, 384, kScr); if (sleepy) { /* あくびのあとは目を閉じたまま */ } faceT.needsUpdate = true; lastK = kd; }
    const k = sstep(CUT.city, CUT.earth, t);
    // ビジョンを見せてから、ビジョンの上から群れを見下ろす向きへ振る
    const sw = sstep(T.camSwing, T.camSwing + 0.35, t);
    cam.position.set(14, 9, 14).lerp(V3(-11, 15, -8), sw).lerp(V3(6, 0, 16), 0.04 * k);
    look.copy(SCR).lerp(V3(6, 0, 14), sw); cam.lookAt(look); cam.updateMatrixWorld(); camQ.copy(cam.quaternion);
    ppl.forEach((p, i) => {
      const tw = Math.min(t, p.ty) - CUT.city, stopped = t >= p.ty;
      P.set(p.x + p.vx * (tw - 1.5), HALF + (stopped ? 0 : 0.08 * Math.abs(Math.sin(TAU * (t * 1.7 + p.ph)))), p.z + p.vz * (tw - 1.5));
      // 止まったらビジョンの方へ向く
      const walkYaw = Math.atan2(p.vx, p.vz), faceYaw = Math.atan2(SCR.x - P.x, SCR.z - P.z), turn = sstep(p.ty, p.ty + 0.3, t);
      let dy = faceYaw - walkYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      Q.setFromEuler(E.set(-0.2 * yawnK(t, p.ty), walkYaw + dy * turn, 0));
      crowd.set(i, P, Q, 1, yawnK(t, p.ty), stopped && t > p.ty + TL.YAWN ? 0.45 : 1, camQ);
    });
    crowd.flush();
    for (const c of cars) {
      const tw = Math.min(t, c.ty) - CUT.city, brake = clamp(t - c.ty, 0, 0.4);
      c.g.position.set(c.x0 + c.v * (tw + brake * 0.5), 0, 10 + c.lane * 1.8); c.g.rotation.y = c.v > 0 ? 0 : Math.PI;
    }
    void tc;
  }
  return { scene, cam, update, samples: t => (t > T.camSwing && t < T.camSwing + 0.4 ? 16 : 8), bloom: () => 0.3 };
}

// ============ 場面D：地球 ============
const waveVS = 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const waveFS = `varying vec3 vP; uniform vec3 O; uniform float th;
void main(){ float a=acos(clamp(dot(normalize(vP),O),-1.,1.)); float band=exp(-pow((a-th)/0.09,2.)); float cov=a<th?0.3:0.;
 gl_FragColor=vec4(vec3(1.4)*(band+cov*0.6), clamp(band*0.95+cov,0.,1.)); }`;
function buildEarth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.5, 6000);
  const sunDir = V3(0.8, 0.3, 0.55).normalize();
  scene.add(makeStars(2600, 4, 2500));
  const earth = makeEarth(sunDir); scene.add(earth.g);
  const O = V3(0.75, 0.42, 0.5).normalize(), u = { O: { value: O }, th: { value: 0 } };
  const shell = new THREE.Mesh(new THREE.SphereGeometry(10.1, 96, 48), new THREE.ShaderMaterial({ uniforms: u, vertexShader: waveVS, fragmentShader: waveFS, transparent: true, depthWrite: false })); scene.add(shell);
  // 地表の「ふぁ〜」80個（波が通ると出る）
  const r = rng(51), pts = [];
  for (let i = 0; i < 80; i++) {
    const z = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - z * z), n = V3(s * Math.cos(a), z, s * Math.sin(a));
    const sp = makeFua(1.6); scene.add(sp); pts.push({ n, sp, ang: Math.acos(clamp(n.dot(O), -1, 1)) });
  }
  const thAt = t => Math.PI * sstep(T.wave0, T.wave1, t) ** 0.9;
  const dir = V3(), AX = V3().crossVectors(V3(0, 1, 0), O).normalize().negate();
  function update(t) {
    earth.u.ct.value = t * 0.02;
    const th = thAt(t); u.th.value = th;
    // 波が通った時刻（角度 → 時刻を二分法で）
    for (const p of pts) {
      let lo = T.wave0, hi = T.wave1; for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (thAt(m) < p.ang) lo = m; else hi = m; }
      setFua(p.sp, yawnK(t, lo), P.copy(p.n).multiplyScalar(11.2));
    }
    const k = sstep(CUT.earth, CUT.station, t);
    // 波の前線の少し手前を見るように回り込む
    // 昼と夜の境目を横から見る（波が左の昼から右の夜へ渡る）
    dir.copy(O).applyAxisAngle(V3(0, 1, 0), -1.5 - 0.35 * k);
    cam.position.copy(dir).multiplyScalar(46); cam.lookAt(0, 3, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.45 };
}

// ============ 場面E：宇宙ステーション ============
function buildStation(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 8000);
  scene.add(makeStars(2000, 8, 3000));
  lights(scene, stage, { amb: 0.35, sun: 1.6, pos: [12, 10, 14], range: 14, env: 0.3 });
  const sunDir = V3(-0.7, 0.5, 0.2).normalize();
  const earth = makeEarth(sunDir); earth.g.scale.setScalar(4); earth.g.position.set(0, -60, -90); scene.add(earth.g);
  const whiteM = M(0xe8eaee, { roughness: 0.45, metalness: 0.2 });
  const mod = mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 32), whiteM); mod.rotation.z = Math.PI / 2; scene.add(mod);
  const mod2 = mesh(new THREE.CylinderGeometry(1.1, 1.1, 6, 32), whiteM); mod2.position.set(0, 0, -3.5); mod2.rotation.x = Math.PI / 2; scene.add(mod2);
  for (const x of [-4.6, 4.6]) { const ring = mesh(new THREE.TorusGeometry(1.4, 0.1, 10, 32), M(0xb0b4ba, { metalness: 0.6 })); ring.rotation.y = Math.PI / 2; ring.position.x = x; scene.add(ring); }
  // 太陽電池の板（青い格子）
  const panelT = canvasTex(128, 256, (g, w, h) => { g.fillStyle = '#1c3d8a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8fb0e8'; g.lineWidth = 2; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } });
  const panelM = M(0xffffff, { map: panelT, roughness: 0.3, metalness: 0.5 });
  const truss = mesh(new THREE.BoxGeometry(26, 0.3, 0.3), M(0x9aa0a8, { metalness: 0.6 })); truss.position.set(0, 0, -3.5); scene.add(truss);
  for (const x of [-9, -5.5, 5.5, 9]) for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(3, 0.06, 8), panelM); p.position.set(x, 0, -3.5 + s * 4.3); scene.add(p); }
  // 覗き窓（八角の枠と透明な球冠）。中に宇宙飛行士
  const CP = V3(0, -0.4, 1.25);
  const frame = mesh(new THREE.CylinderGeometry(1.25, 1.35, 0.7, 8, 1, true), M(0xd0d4da, { roughness: 0.4, side: THREE.DoubleSide })); frame.rotation.x = Math.PI / 2; frame.position.copy(CP); scene.add(frame);
  const back = mesh(new THREE.CircleGeometry(1.25, 8), M(0x8d939c, { side: THREE.DoubleSide })); back.position.copy(CP).add(V3(0, 0, -0.3)); scene.add(back);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 16, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  glass.rotation.x = Math.PI / 2; glass.position.copy(CP).add(V3(0, 0, 0.35)); scene.add(glass);
  const rim = mesh(new THREE.TorusGeometry(1.25, 0.07, 8, 8), M(0xb0b4ba, { metalness: 0.5 })); rim.position.copy(CP).add(V3(0, 0, 0.35)); rim.rotation.z = Math.PI / 8; scene.add(rim);
  const inLight = new THREE.PointLight(0xfff0d8, 1.5, 4, 1.5); inLight.position.copy(CP).add(V3(0, 0.6, 0.9)); scene.add(inLight);
  const astro = rig(makeFigure({ shirt: 0xf2f2f2, standing: true })); astro.g.scale.setScalar(0.42); astro.g.position.copy(CP).add(V3(0, -1.05, 0.25)); scene.add(astro.g);
  // 服の肩の旗の代わりに青い線
  const stripe = mesh(new THREE.BoxGeometry(0.9, 0.12, 0.05), M(0x2f7df6)); stripe.position.set(0, 1.9, 0.47); astro.inner.add(stripe);
  const fua = makeFua(0.9); scene.add(fua);
  const look = V3();
  function update(t) {
    earth.u.ct.value = t * 0.02;
    const k = yawnK(t, T.astro), float = 0.05 * Math.sin(TAU * 0.4 * t);
    astro.g.position.copy(CP).add(V3(0, -1.05 + float, 0.25));
    // 下（地球）を見ている → あくび
    pose(astro, { yawn: k, headX: 0.45 * (1 - k), armX: -0.4, eyes: t > T.astro + TL.YAWN ? 0.4 : 1 });
    setFua(fua, k, astro.head.getWorldPosition(V3()).add(V3(0.55, 0.55, 0.3)));
    const z = sstep(CUT.station, T.astro - 0.1, t);
    cam.position.set(4, 5, 22).lerp(V3(0.5, 0.5, 7.2), z); look.copy(V3(0, -1.5, 0)).lerp(V3(0, -0.2, 1.3), z);
    cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.35 };
}

export default function ({ ui }) {
  const stage = createStage();
  const room = buildRoom(stage), online = buildOnline(stage), city = buildCity(stage), globe = buildEarth(stage), station = buildStation(stage);
  const pick = t => (t < CUT.online || t >= CUT.sleep ? room : t < CUT.city ? online : t < CUT.earth ? city : t < CUT.station ? globe : station);
  const numEl = ui.el.counter.querySelector('.num');
  function frame(t) {
    stage.draw(pick(t), t, FPS);
    ui.title(t, 'もしも<br><b>あくびが100%</b><br>うつったら', TL.TITLE);
    ui.header(t, 'もしもあくびが100%うつったら', TL.HEADER);
    if (t >= T.table[5]) {
      const c = TL.count(t), num = c.num ?? fmt(c.v);
      ui.counter(t, { pill: 'あくび', num, unit: '人', popAt: c.popAt });
      if (num.length >= 7) numEl.style.fontSize = '118px';
    }
    ui.stamp(t, TL.STAMPS);
    ui.flash(t, CUT.online); ui.flash(t, CUT.city); ui.flash(t, CUT.earth); ui.flash(t, CUT.station);
    ui.fade(t, CUT.sleep, 0.3);
  }
  return { frame };
}
// 人数の書式（万・億は丸めて読みやすく）
function fmt(v) {
  if (v < 1e4) return String(Math.round(v));
  if (v < 1e8) return Math.floor(v / 1e4) + '万';
  return Math.floor(v / 1e8) + '億';
}
