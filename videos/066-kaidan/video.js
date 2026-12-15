// 066 13段目がある階段。夜の学校の階段を1段ずつ数え、13段目は寝ていた用務員さんだった。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { sstep, lerp, clamp, rng, TAU } from '../../lib/util.js';
import { DUR, FPS, T, R, D, N, GHOST_H, STEP, UP, RECOUNT, FLICK } from './timeline.js';

export const meta = { title: '13段目がある階段', duration: DUR, fps: FPS };

const STEP_C = 0x5f6a84, GX = 8.2; // 13段目（用務員さん）の中心 x

// 立ち姿の脚を腰で振れるようにする（009 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// 三角の翼で羽ばたく鳥（009 の makeFlyer を写した）
function wing(w, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -w * 0.35, 0, 0, w * 0.35, w, 0, w * 0.1], 3)); g.computeVertexNormals();
  return mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
}
function makeBird() {
  const g = new THREE.Group(), c = 0x15182a, bm = new THREE.MeshBasicMaterial({ color: c });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), bm); body.scale.set(1.8, 0.8, 0.8); g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), bm); head.position.set(0.3, 0.06, 0); g.add(head);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), bm); tail.rotation.z = Math.PI / 2; tail.position.set(-0.38, 0, 0); g.add(tail);
  // 翼は ±z へ伸ばし、x 軸まわりに羽ばたく
  const ws = [1, -1].map(s => { const p = new THREE.Group(); const m = wing(0.75, c); m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; p.add(m); g.add(p); return { p, s }; });
  return { g, flap(a) { for (const { p, s } of ws) p.rotation.x = -s * a; } };
}
function makeBroom() {
  const g = new THREE.Group(); // 原点 = にぎる所
  const h = mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 10), M(0xc79a5b)); h.position.y = 0.1; g.add(h);
  const band = mesh(new THREE.BoxGeometry(0.5, 0.1, 0.16), M(0xb03030)); band.position.y = -1.2; g.add(band);
  const br = mesh(new THREE.BoxGeometry(0.55, 0.45, 0.13), M(0xe0be62, { roughness: 0.9 })); br.position.y = -1.48; g.add(br);
  return g;
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x101a36);
  scene.fog = new THREE.Fog(0x101a36, 22, 40);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  const sun = lights(scene, stage, { amb: 0.6, sun: 0.75, pos: [-5, 12, 10], range: 12, env: 0.35 });
  sun.color.set(0xa9c2ff);
  const hemi = scene.children.find(o => o.isHemisphereLight); hemi.color.set(0x9db4ff); hemi.groundColor.set(0x2a3150);

  // 床（1階と、奥の壁ぎわ）
  const floor = mesh(new THREE.PlaneGeometry(60, 30), M(0x4b5877), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 0); scene.add(floor);
  // 階段
  const stepM = M(STEP_C, { roughness: 0.8 }), lineM = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.45 });
  const glowM = [];
  for (let k = 1; k <= N; k++) {
    const len = k === N ? 4.2 : D, x0 = k * D;
    const b = mesh(new THREE.BoxGeometry(len, k * R, 3.2), stepM); b.position.set(x0 + len / 2, k * R / 2, 0); scene.add(b);
    const l = mesh(new THREE.BoxGeometry(0.07, 0.07, 3.22), lineM, false); l.position.set(x0 + 0.035, k * R - 0.03, 0); scene.add(l);
    // 足を置くと光る板
    const gm = M(STEP_C, { emissive: 0xffc870, emissiveIntensity: 0 }); glowM[k] = gm;
    const gw = k === N ? 0.36 : D - 0.1;
    const p = mesh(new THREE.BoxGeometry(gw, 0.02, 3.0), gm, false); p.position.set(x0 + 0.06 + gw / 2, k * R + 0.01, 0); scene.add(p);
  }
  // 手すり（奥側）
  const railM = M(0xc9a46a, { roughness: 0.4 });
  const a = V3(0.3, R + 1.0, -1.45), bnd = V3(7.2, N * R + 1.0, -1.45), dir = bnd.clone().sub(a);
  const rail = mesh(new THREE.CylinderGeometry(0.06, 0.06, dir.length(), 12), railM); rail.position.copy(a).add(bnd).multiplyScalar(0.5);
  rail.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize()); scene.add(rail);
  for (let k = 1; k <= N; k += 2) { const p = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 8), railM); p.position.set(k * D + 0.3, k * R + 0.5, -1.45); scene.add(p); }

  // 奥の壁（窓の穴あき）
  const wallM = M(0x34436a, { roughness: 0.9 }), WZ = -1.75;
  const wb = (x0, x1, y0, y1) => { const m = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.1), wallM, false); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WZ); scene.add(m); };
  wb(-10, 2.6, -1, 16); wb(6.4, 18, -1, 16); wb(2.6, 6.4, -1, 4.6); wb(2.6, 6.4, 7.6, 16);
  // 腰壁の帯（学校らしく）
  const band = mesh(new THREE.BoxGeometry(28, 0.12, 0.05), M(0x5a6a94), false); band.position.set(4, 1.2, WZ + 0.06); scene.add(band);
  const frM = M(0xd8dce6, { roughness: 0.5 });
  for (const [w, h, x, y] of [[3.8, 0.12, 4.5, 4.6], [3.8, 0.12, 4.5, 7.6], [0.12, 3.0, 2.6, 6.1], [0.12, 3.0, 6.4, 6.1], [0.08, 3.0, 4.5, 6.1], [3.8, 0.08, 4.5, 6.1]]) {
    const f = mesh(new THREE.BoxGeometry(w, h, 0.14), frM, false); f.position.set(x, y, WZ + 0.02); scene.add(f);
  }
  const sill = mesh(new THREE.BoxGeometry(4.0, 0.1, 0.4), frM, false); sill.position.set(4.5, 4.55, WZ + 0.15); scene.add(sill);
  // 夜空と月
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 800, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#24407e'); g.addColorStop(1, '#4a6aa8'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(7); c.fillStyle = '#ffffff'; for (let i = 0; i < 60; i++) { c.globalAlpha = 0.4 + r() * 0.6; c.fillRect(r() * w, r() * h * 0.7, 3, 3); }
    c.globalAlpha = 1;
    const mx = 400, my = 300; const halo = c.createRadialGradient(mx, my, 60, mx, my, 260); halo.addColorStop(0, 'rgba(255,250,220,0.55)'); halo.addColorStop(1, 'rgba(255,250,220,0)');
    c.fillStyle = halo; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fbf6dc'; c.beginPath(); c.arc(mx, my, 110, 0, TAU); c.fill();
    c.fillStyle = 'rgba(200,190,150,0.5)'; for (const [x, y, rr] of [[-30, -20, 22], [35, 25, 16], [-10, 45, 12]]) { c.beginPath(); c.arc(mx + x, my + y, rr, 0, TAU); c.fill(); }
  }), fog: false }));
  sky.position.set(4.5, 6.1, -2.8); scene.add(sky);
  // 窓から入る月の光
  const moon = new THREE.SpotLight(0xb8ccff, 60, 30, 0.6, 0.6, 1.2); moon.position.set(4.0, 7.2, -2.0); moon.target.position.set(5.5, 2.5, 3); scene.add(moon, moon.target);

  // 時計（踊り場の上の壁）
  const clock = new THREE.Group(); clock.position.set(8.4, 7.1, WZ + 0.08); scene.add(clock);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.55, 48), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, (c, w) => {
    c.fillStyle = '#e8e6dc'; c.fillRect(0, 0, w, w); c.fillStyle = '#222';
    for (let i = 0; i < 12; i++) { c.save(); c.translate(w / 2, w / 2); c.rotate(i * TAU / 12); c.fillRect(-7, -w / 2 + 18, 14, i % 3 ? 34 : 60); c.restore(); }
  }) }));
  clock.add(face);
  const rim = mesh(new THREE.TorusGeometry(0.56, 0.05, 10, 48), M(0x333a48), false); clock.add(rim);
  const hand = (len, wd, col, z) => { const p = new THREE.Group(); p.position.z = z; const m = new THREE.Mesh(new THREE.BoxGeometry(wd, len, 0.01), new THREE.MeshBasicMaterial({ color: col })); m.position.y = len / 2 - 0.06; p.add(m); clock.add(p); return p; };
  const hH = hand(0.3, 0.06, 0x1b1b1b, 0.01), hM = hand(0.45, 0.04, 0x1b1b1b, 0.02), hS = hand(0.48, 0.018, 0xd42a2a, 0.03);
  hH.rotation.z = -(2 + 10 / 60) * TAU / 12; hM.rotation.z = -10 / 60 * TAU;

  // 鳥
  const bird = makeBird(); scene.add(bird.g);

  // 人物（懐中電灯）
  const hero = makeFigure({ standing: true, shirt: 0x3b6fd6 }); scene.add(hero.g);
  const legs = legPivots(hero);
  const torch = new THREE.Group(); torch.position.y = -0.86; hero.armL.add(torch);
  const tb = mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.5, 16), M(0x30333b, { metalness: 0.5, roughness: 0.4 })); tb.position.y = -0.2; torch.add(tb);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })); lens.position.y = -0.46; torch.add(lens);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xffeeb0, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.5, 32, 1, true), beamM); beam.position.y = -0.48 - 2.25; torch.add(beam);
  const spot = new THREE.SpotLight(0xffe9b8, 40, 20, 0.42, 0.5, 1.3); spot.position.y = -0.48; spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
  torch.add(spot); const tgt = new THREE.Object3D(); tgt.position.y = -6; torch.add(tgt); spot.target = tgt;

  // 13段目（うすく光る段）。中に用務員さんが寝ている
  const ghostGeo = new THREE.BoxGeometry(1.2, GHOST_H, 3.2); ghostGeo.translate(0, GHOST_H / 2, 0);
  const ghostM = M(STEP_C, { roughness: 0.8, emissive: 0x6f8cff, emissiveIntensity: 0, transparent: true, opacity: 0 });
  const ghost = mesh(ghostGeo, ghostM); ghost.position.set(GX, N * R, 0); scene.add(ghost);
  const gLineM = M(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.6, transparent: true, opacity: 0 });
  const gLine = mesh(new THREE.BoxGeometry(0.07, 0.07, 3.22), gLineM, false); gLine.position.set(-0.565, GHOST_H - 0.03, 0); ghost.add(gLine);

  // 用務員さん（作業服・帽子・ほうき）
  const jan = makeFigure({ standing: true, shirt: 0x6b7a4f, cap: 0x55633d }); scene.add(jan.g);
  const jlegs = legPivots(jan);
  const broom = makeBroom(); broom.position.set(0.75, 1.35, 0.15); jan.inner.add(broom);
  const JS = 0.75;

  const P = k => k <= 0 ? V3(-0.2, 0, 0) : k <= 11 ? V3(k * D + D / 2, k * R, 0) : k === 12 ? V3(7.4, N * R, 0) : V3(GX, N * R + GHOST_H, 0);
  // 13段目のへこみ（ぐにゃ）
  const dip = t => { const u = t - T.squish0; if (u < 0) return 0; return 0.18 * sstep(0, 0.12, u) * (1 + 0.35 * Math.cos(u * 13) * Math.exp(-u * 3)) * (1 - 0.5 * sstep(0.4, 1.0, u)); };
  const flick = t => { if (t < T.flick0 || t >= T.flick1) return 1; let v = 1; for (const [s, l] of FLICK) if (s <= t) v = l; return v; };
  // カメラが追う点：段の時刻の間を直線でつなぐ
  const camKey = [[STEP[1] - UP, P(0)], ...Array.from({ length: 12 }, (_, i) => [STEP[i + 1], P(i + 1)])];
  const follow = t => {
    if (t <= camKey[0][0]) return camKey[0][1].clone();
    for (let i = 1; i < camKey.length; i++) if (t < camKey[i][0]) { const [t0, a0] = camKey[i - 1], [t1, a1] = camKey[i]; return a0.clone().lerp(a1, (t - t0) / (t1 - t0)); }
    return camKey[camKey.length - 1][1].clone();
  };
  const camPos = V3(), camLook = V3();

  function update(t) {
    // ---- 人物の位置
    let k = 0; for (let i = 1; i <= 13; i++) if (t >= STEP[i] - UP) k = i;
    let pos, u = 1;
    if (k === 0) pos = P(0);
    else {
      u = clamp((t - (STEP[k] - UP)) / UP, 0, 1); const e = sstep(0, 1, u);
      const to = P(k); if (k === 13) to.y = N * R + GHOST_H * (1 - dip(t));
      pos = P(k - 1).lerp(to, e); pos.y += 0.18 * Math.sin(Math.PI * u);
    }
    if (t >= T.hop0) { const h = sstep(T.hop0, T.hop1, t); pos = V3(lerp(GX, 11 * D + D / 2, h), lerp(N * R + GHOST_H * (1 - dip(t)), 11 * R, h) + 0.35 * Math.sin(Math.PI * h), 0); u = 1; }
    hero.g.position.copy(pos);
    // 向き：+x。数え直しで下（−x）を向く
    hero.g.rotation.y = lerp(Math.PI / 2, -Math.PI / 2, sstep(T.turn0, T.turn1, t));
    const lead = k % 2 ? legs[0] : legs[1], trail = k % 2 ? legs[1] : legs[0], sw = Math.sin(Math.PI * u);
    lead.rotation.x = -1.0 * sw; trail.rotation.x = 0.35 * sw;
    hero.armR.rotation.x = 0.4 * sw * (k % 2 ? 1 : -1);
    // 懐中電灯：前の少し下 → 12.7 で下へ → 数え直しで階段の下へ
    hero.armL.rotation.x = lerp(lerp(-1.35, -0.75, sstep(T.down0, T.down1, t)), -1.0, sstep(T.turn0, T.turn1, t));
    const fl = flick(t); spot.intensity = 40 * fl; beamM.opacity = 0.1 * fl; lens.material.color.setScalar(0.25 + 0.75 * fl);
    // 驚き（正体が見えたとき）
    const sur = sstep(T.reveal0, T.reveal1, t) * (1 - sstep(T.turn0, T.turn1, t));
    for (const e of hero.eyes) e.scale.setScalar(1 + 0.6 * sur); hero.mouth.scale.set(1, 0.5 + 1.5 * sur, 0.4);

    // ---- 時計（8.0 で止まる）
    hS.rotation.z = -(Math.floor(Math.min(t, T.clockStop)) + 20) * TAU / 60;

    // ---- 鳥
    const bt = (t - T.bird0) / (T.bird1 - T.bird0);
    if (bt > 0 && bt < 1) { bird.g.scale.setScalar(1); bird.g.position.set(lerp(1.6, 7.6, bt), 6.4 + 0.3 * Math.sin(bt * 5), -2.3); bird.flap(0.9 * Math.sin(TAU * 6 * (t - T.bird0))); }
    else bird.g.scale.setScalar(0);

    // ---- 段の光
    for (let i = 1; i <= N; i++) {
      let g = 0;
      if (t >= STEP[i]) g = 0.25 + 1.6 * Math.exp(-(t - STEP[i]) * 3);
      if (t >= RECOUNT[i]) g = 0.45 + 1.8 * Math.exp(-(t - RECOUNT[i]) * 3);
      glowM[i].emissiveIntensity = g;
    }

    // ---- 13段目
    const gop = sstep(T.ghost0, T.ghost1, t) * (1 - sstep(T.reveal0, T.reveal1, t));
    ghostM.opacity = gop; gLineM.opacity = gop; ghostM.depthWrite = gop > 0.99;
    ghostM.emissiveIntensity = 0.25 + 0.12 * Math.sin(TAU * 0.8 * (t - T.ghost0)) + (t >= STEP[13] ? 1.2 * Math.exp(-(t - STEP[13]) * 3) : 0);
    ghost.scale.set(1, 1 - dip(t) * 1.0, 1);

    // ---- 用務員さん
    const js = t >= T.ghost1 ? JS : 0; jan.g.scale.set(js, js, js * (1 - dip(t)));
    const L = 1 - sstep(T.stand0, T.stand1, t); // 1 = 寝ている
    const woke = t >= T.wake;
    jan.g.rotation.x = Math.PI / 2 * L;
    const breathe = woke ? 0 : 0.05 * Math.sin(TAU * (t - T.snore[0]) / 0.7);
    jan.body.scale.set(1, 1, 1 - 0.3 * L + breathe * L);
    jan.head.position.z = -0.18 * L; jan.head.rotation.y = 2.1 * L;
    jan.head.rotation.x = 0.6 * L;
    for (const e of jan.eyes) e.scale.set(1, woke ? 1.3 : 0.15, 1);
    const ww = sstep(T.walk0, T.walk0 + 0.25, t), wx = sstep(T.walk0 + 0.1, T.walk1, t);
    jan.g.position.set(lerp(GX, 13, wx), lerp(N * R + 0.22, N * R, 1 - L) + 0.06 * (woke ? Math.exp(-(t - T.wake) * 6) * Math.sin(Math.min(t - T.wake, 0.5) * 12) : 0), -1.4 + 0.9 * (1 - L));
    jan.g.rotation.y = Math.PI / 2 * ww;
    const wp = t > T.walk0 ? Math.sin(TAU * 2.5 * (t - T.walk0)) * 0.6 * ww : 0;
    jlegs[0].rotation.x = wp; jlegs[1].rotation.x = -wp;
    // ほうき：寝ている間はわきに抱える。はくときは傾けて左右に振る
    const swp = t >= T.sweep0 && t < T.sweep1 ? 1 : 0, sk = sstep(T.sweep0, T.sweep0 + 0.15, t) * (1 - sstep(T.sweep1 - 0.15, T.sweep1, t));
    broom.rotation.x = 0.45 * sk; broom.rotation.z = swp * 0.4 * Math.sin(TAU * 2.5 * (t - T.sweep0)) * sk;
    jan.armR.rotation.x = -0.5 * sk; jan.armR.rotation.z = 0.25 * L + 0.2 * (1 - L);

    // ---- カメラ
    const f = follow(t);
    const push = 1 - 0.04 * sstep(0, STEP[1], t);
    const pan = 0.6 * sstep(T.pan0, T.pan1, t);
    camPos.set(f.x - 1.0 + pan, f.y + 2.4, 7.6 * push); camLook.set(f.x + 0.6 + pan, f.y + 1.1, 0);
    const ci = sstep(T.camIn0, T.camIn1, t), st = sstep(T.stand0, T.stand1 + 0.3, t), zin = sstep(T.wake, T.walk0, t);
    if (ci > 0) {
      const cp = V3(10.3 + 0.8 * st, 8.7 + 0.2 * st, 2.6 + 2.6 * st).lerp(V3(GX, 5.8, 0.1), 0.04 * zin), cl = V3(8.5, 5.6 + 0.9 * st, 0.2);
      camPos.lerp(cp, ci); camLook.lerp(cl, ci);
    }
    const co = sstep(T.camOut0, T.camOut1, t);
    if (co > 0) {
      const zp = 0.04 * sstep(T.camOut1, DUR, t);
      const cp = V3(-2.6, 2.8, 4.8).lerp(V3(4.8, 4.2, -0.2), zp), cl = V3(4.8, 4.2, -0.2);
      camPos.lerp(cp, co); camLook.lerp(cl, co);
    }
    cam.position.copy(camPos); cam.lookAt(camLook);
  }
  const anchors = { jan: () => jan.head.getWorldPosition(V3()).add(V3(0, 0.75, 0)) };
  const samples = t => (t > T.bird0 && t < T.bird1) || (t > T.camIn0 && t < T.camIn1) || (t > T.camOut0 && t < T.camOut1) ? 16 : 8;
  return { scene, cam, update, samples, bloom: () => 0.35, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>13段目</b>が<br>ある階段', { to: T.title });
    ui.header(t, '13段目がある階段', { from: T.header });
    if (t >= STEP[1]) {
      let n = 0, at = -9;
      if (t < RECOUNT[1]) { for (let k = 1; k <= 13; k++) if (t >= STEP[k]) { n = k; at = STEP[k]; } }
      else for (let k = 1; k <= N; k++) if (t >= RECOUNT[k]) { n = k; at = RECOUNT[k]; }
      ui.counter(t, { pill: '段', num: String(n), color: n === 13 ? '#ff5a3c' : '#ffe033', popAt: at });
    }
    ui.bubble(t, [[T.bub0, T.bub1, 'あ、すいません']], main.anchors.jan(), main.cam);
    ui.fade(t, T.fade, 0.3);
  }
  return { frame };
}
