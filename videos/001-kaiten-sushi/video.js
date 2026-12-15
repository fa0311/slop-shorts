// 001 もしも回転寿司が1周ごとに2倍速くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeSushi, makePlate, makeFigure, makeSwarm, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, bump, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも回転寿司が1周ごとに2倍速くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, LAP_T, CUT, clamp, lerp, sstep, lapPhase, lapAt } = TL;
const Q = new THREE.Quaternion(), E = new THREE.Euler(), P = V3();

// ============ 場面1: 店内 ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24140f);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [5, 14, 7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 0); scene.add(warm);

  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [10, 10]);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 壁（音速で吹き飛ぶ）
  const walls = [];
  const wallM = M(0x8c3b2a, { roughness: 0.9 });
  for (const [x, z, ry] of [[0, -8.5, 0], [-7.5, -1, Math.PI / 2], [7.5, -1, Math.PI / 2]]) {
    const wl = mesh(new THREE.BoxGeometry(16, 8, 0.4), wallM); wl.position.set(x, 4, z); wl.rotation.y = ry; scene.add(wl); walls.push({ m: wl, base: wl.position.clone(), dir: V3(x, 0.3, z).normalize() });
  }
  const menuT = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#f6ead2'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a14'; g.font = '900 120px "Noto Sans CJK JP"'; g.textBaseline = 'middle'; g.fillText('まぐろ  サーモン  玉子', 30, h / 2); });
  const menu = mesh(new THREE.PlaneGeometry(9, 2.2), new THREE.MeshStandardMaterial({ map: menuT, roughness: 0.9 }), false); menu.position.set(0, 4.6, -8.28); scene.add(menu);

  // カウンターとレーン
  const counter = mesh(new THREE.CylinderGeometry(3.75, 3.75, 1.0, 72), M(0xd9a05b, { roughness: 0.5 })); counter.position.y = 0.5; scene.add(counter);
  const edge = mesh(new THREE.TorusGeometry(3.75, 0.06, 8, 96), M(0x6b3f1d)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.0; scene.add(edge);
  const belt = mesh(new THREE.RingGeometry(2.45, 3.5, 96), M(0x2d3340, { roughness: 0.4, metalness: 0.3 }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 1.012; scene.add(belt);
  const island = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.35, 64), M(0xf2e3c6)); island.position.y = 0.675; scene.add(island);
  const islandTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 64), M(0x8a5a2b), false); islandTop.position.y = 1.36; scene.add(islandTop);
  // 光る輪
  const glowM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.16, 12, 128), glowM); glow.rotation.x = Math.PI / 2; glow.position.y = 1.12; scene.add(glow);

  // 板前（中央で一緒に回る）
  const chef = makeFigure({ shirt: 0xffffff, chef: true }); chef.g.position.set(0, -0.35, 0); chef.g.scale.setScalar(0.85); chef.stool.visible = false; scene.add(chef.g);
  // 主人公
  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xffcf33, sticks: true }); hero.g.position.set(0, 0, -5.0); hero.g.scale.setScalar(1.3); scene.add(hero.g);
  const extras = [-1, 1].map((s, i) => {
    const a = -Math.PI / 2 + s * 1.05; const f = makeFigure({ shirt: i ? 0x22b573 : 0xe5484d });
    const base = V3(Math.cos(a) * 4.75, 0, Math.sin(a) * 4.75); f.g.position.copy(base); f.g.lookAt(0, 0, 0); scene.add(f.g);
    return { f, base, out: base.clone().normalize(), ry: f.g.rotation.y };
  });

  // 皿
  const TYPES = ['maguro', 'salmon', 'tamago', 'ebi', 'kappa', 'salmon', 'tamago', 'ebi'];
  const RIMS = [0xf5b301, 0x2f7df6, 0xe5484d, 0x22b573, 0x8b5cf6, 0x2f7df6, 0xe5484d, 0x22b573];
  const plates = TYPES.map((ty, i) => {
    const pl = makePlate(RIMS[i]); pl.scale.setScalar(1.25); scene.add(pl);
    const su = makeSushi(ty); su.scale.setScalar(1.25); scene.add(su);
    return { pl, su, off: i / TYPES.length * TAU, td: i === 0 ? 6.9 : 4.7 + i * 0.26 };
  });
  const PHI = -Math.PI / 2, R = 3.0;
  const Lvis = t => lapPhase(t) + 6 * Math.max(0, t - 6.0) ** 3;
  const ang = (i, t) => PHI + plates[i].off - TAU * Lvis(t);
  const ringPos = (a, y, out) => out.set(Math.cos(a) * R, y, Math.sin(a) * R);

  // 飛び散る寿司
  const NF = 70, fr = rng(7), swarm = makeSwarm(NF, 3); scene.add(swarm.g);
  const fly = Array.from({ length: NF }, () => ({ ts: 5.0 + fr() ** 0.7 * 2.6, a: fr() * TAU, vt: 5 + fr() * 9, vr: 1.5 + fr() * 5, vu: 3 + fr() * 6, sp: [fr() * 9, fr() * 9, fr() * 9] }));

  const camBase = V3(), look = V3(), tmp = V3(), tmp2 = V3();
  function update(t) {
    // 皿
    plates.forEach((p, i) => {
      const a = ang(i, t); ringPos(a, 1.02, p.pl.position); p.pl.rotation.y = -a;
      if (t < p.td) { ringPos(a, 1.09, p.su.position); p.su.rotation.set(0, -a, 0); }
      else {
        const a0 = ang(i, p.td), tau = t - p.td, w = Math.min(14, (ang(i, p.td - 0.01) - a0) / 0.01 * -R);
        ringPos(a0, 1.09, tmp); tmp2.set(Math.sin(a0), 0, -Math.cos(a0)); // 進行方向
        p.su.position.copy(tmp).addScaledVector(tmp2, w * tau).addScaledVector(tmp.clone().setY(0).normalize(), 3 * tau);
        p.su.position.y += 5 * tau - 7 * tau * tau; p.su.rotation.set(tau * 7, -a0 + tau * 5, tau * 3);
      }
    });
    // 飛び散る寿司
    fly.forEach((f, i) => {
      const tau = t - f.ts;
      if (tau < 0) { swarm.set(i, P.set(0, -50, 0), Q.identity(), 0); return; }
      P.set(Math.cos(f.a) * R, 1.1, Math.sin(f.a) * R);
      P.x += (Math.sin(f.a) * f.vt + Math.cos(f.a) * f.vr) * tau; P.z += (-Math.cos(f.a) * f.vt + Math.sin(f.a) * f.vr) * tau;
      P.y += f.vu * tau - 6 * tau * tau;
      Q.setFromEuler(E.set(f.sp[0] * tau, f.sp[1] * tau, f.sp[2] * tau));
      swarm.set(i, P, Q, 1.25, false);
    });
    swarm.flush();
    glowM.opacity = sstep(5.4, 7.5, t) * 0.8; glow.scale.setScalar(1);
    glowM.color.setHex(0xff7a1a).lerp(new THREE.Color(0xffffff), sstep(6.8, 7.6, t) * 0.7).multiplyScalar(1 + 2.2 * sstep(6.0, 7.6, t));
    chef.g.rotation.y = -TAU * Lvis(t) * 0.5 * sstep(3.4, 5.0, t) + 0.3;
    // 主人公
    const wind = sstep(4.6, 7.2, t);
    let reach = 0; for (const rt of TL.REACH_T) reach = Math.max(reach, bump(t, rt + 0.1, 0.17));
    hero.inner.rotation.x = 0.28 * reach - 0.45 * wind + 0.04 * wind * Math.sin(t * 50);
    hero.armR.rotation.x = -(0.35 + 1.15 * reach) * (1 - wind) - 2.6 * wind; hero.armR.rotation.z = 0.25 * (1 - reach);
    hero.armL.rotation.x = -0.3 - 2.3 * wind; hero.armL.rotation.z = -0.25;
    hero.head.rotation.x = -0.55 + 0.35 * reach + 0.1 * wind * Math.sin(t * 41); hero.head.rotation.z = 0.12 * wind * Math.sin(t * 33);
    const ey = 1 + 0.9 * sstep(3.4, 6, t); hero.eyes.forEach(e => e.scale.setScalar(ey)); hero.mouth.scale.set(1 + wind, 0.5 + 1.6 * sstep(3.4, 6, t), 0.4);
    if (hero.cap) { const tau = t - 5.6; if (tau > 0) { hero.cap.position.set(Math.sin(tau * 3) * 0.6, 0.12 + 6 * tau - 2 * tau * tau, -7 * tau); hero.cap.rotation.set(tau * 9, tau * 4, 0); } else { hero.cap.position.set(0, 0.12, 0); hero.cap.rotation.set(-0.55, 0, 0); } }
    extras.forEach((e, k) => {
      const tau = t - TL.EXTRA_HIT[k];
      if (tau <= 0) { e.f.g.position.copy(e.base); e.f.g.rotation.set(0, e.ry, 0); e.f.inner.rotation.x = -0.3 * sstep(4.6, 6, t); e.f.eyes.forEach(x => x.scale.setScalar(1 + 0.7 * sstep(3.6, 5.5, t))); }
      else { e.f.g.position.copy(e.base).addScaledVector(e.out, 11 * tau); e.f.g.position.y = 6 * tau - 7 * tau * tau; e.f.g.rotation.set(tau * 6, e.ry, tau * 4); }
    });
    // 壁が震えて吹き飛ぶ直前
    const rattle = sstep(6.4, 7.6, t);
    walls.forEach((wl, i) => { wl.m.position.copy(wl.base).addScaledVector(wl.dir, rattle * 0.5 * (0.5 + 0.5 * Math.sin(t * 60 + i))); wl.m.rotation.x = 0.05 * rattle * Math.sin(t * 43 + i * 2); });
    // カメラ
    const push = sstep(0, 4, t), pull = sstep(5.2, 7.6, t);
    camBase.set(0, lerp(10.4, 9.8, push) + 2.2 * pull, lerp(8.3, 7.7, push) + 1.8 * pull);
    const sh = 0.015 + 0.22 * sstep(4.6, 7.6, t);
    cam.position.set(camBase.x + sh * Math.sin(t * 53), camBase.y + sh * Math.sin(t * 67 + 1), camBase.z + sh * 0.5 * Math.sin(t * 59 + 2));
    look.set(0, 1.6, -3.1); cam.lookAt(look);
  }
  const samples = t => { const d = (Lvis(t + 1 / FPS) - Lvis(t)) * 360; return Math.round(clamp(d * 0.6 / 0.45, 8, 48)); };
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)), chef: () => chef.head.getWorldPosition(V3()).add(V3(0, 1.1, 0)) };
  return { scene, cam, update, samples, bloom: t => 0.12 + 0.5 * sstep(5.6, 7.6, t), anchors };
}

// ============ 場面2: 街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(50, W / H, 1, 4000);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [70, 150, 60], range: 120, env: 0.3, size: 4096 });
  const SP = 5, NG = 15;
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#5b606b'; g.fillRect(0, 0, w, h); g.fillStyle = '#8b919c'; g.fillRect(38, 38, 180, 180); g.strokeStyle = '#f2f2f2'; g.lineWidth = 3; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(0, 2); g.lineTo(w, 2); g.moveTo(2, 0); g.lineTo(2, h); g.stroke(); }, [2 * NG + 1, 2 * NG + 1]);
  const city = mesh(new THREE.PlaneGeometry((2 * NG + 1) * SP, (2 * NG + 1) * SP), M(0xffffff, { map: groundT, roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.y = 0.01; scene.add(city);
  const grass = mesh(new THREE.PlaneGeometry(6000, 6000), M(0x7dbb68, { roughness: 1 }), false); grass.rotation.x = -Math.PI / 2; scene.add(grass);

  const winT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#5b7da3'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) g.fillRect(8 + x * 30, 8 + y * 30, 20, 20); });
  const r = rng(11), bs = [];
  const pal = [0xf4f1ea, 0xe8dcc8, 0xcfd8e3, 0xf7c9b6, 0xb9d7c2, 0xdcd3f0, 0xf0e2a8];
  for (let ix = -NG; ix <= NG; ix++) for (let iz = -NG; iz <= NG; iz++) {
    if (Math.abs(ix) <= 1 && Math.abs(iz) <= 1) continue; if (r() < 0.1) continue;
    const x = ix * SP, z = iz * SP, d = Math.hypot(x, z);
    const h = 2.2 + (r() ** 2 * 13 * (0.5 + 0.9 * Math.exp(-d / 35)) + (r() < 0.04 ? 14 : 0)) * lerp(0.15, 1, sstep(8, 34, d));
    bs.push({ x, z, d, h, col: pal[Math.floor(r() * pal.length)], th: CUT.city + Math.log(Math.max(d - 1.5, 3.01) / 3) / TL.K2, sp: [r() - 0.5, r() - 0.5], v: 0.7 + r() * 0.8 });
  }
  const CUTH = 1.5, geo = new THREE.BoxGeometry(3.4, 1, 3.4);
  const mk = () => { const m = new THREE.InstancedMesh(geo, M(0xffffff, { map: winT, roughness: 0.8 }), bs.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const bottoms = mk(), tops = mk(), c = new THREE.Color(), D = new THREE.Object3D();
  bs.forEach((b, i) => { D.position.set(b.x, CUTH / 2, b.z); D.rotation.set(0, 0, 0); D.scale.set(1, CUTH, 1); D.updateMatrix(); bottoms.setMatrixAt(i, D.matrix); bottoms.setColorAt(i, c.setHex(b.col)); tops.setColorAt(i, c.setHex(b.col)); });

  // 店（中央）
  const shop = mesh(new THREE.BoxGeometry(8, 2.6, 8), M(0x8c3b2a)); shop.position.y = 1.3; scene.add(shop);
  const roofs = [];
  for (let i = 0; i < 6; i++) { const rf = mesh(new THREE.BoxGeometry(4.2, 0.3, 2.8), M(0x3a4252)); scene.add(rf); roofs.push({ m: rf, bx: (i % 2 - 0.5) * 4.1, bz: (Math.floor(i / 2) - 1) * 2.8, v: [r() * 14 - 7, 22 + r() * 16, r() * 14 - 7], sp: [r() * 6, r() * 6, r() * 6] }); }

  // 輪
  const NP = 150, swarm = makeSwarm(NP, 5), pr = rng(21); scene.add(swarm.g);
  const pa = Array.from({ length: NP }, () => [pr() * TAU, 0.94 + pr() * 0.12, pr() * 0.6]);
  const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(4), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 200), glowM); glow.rotation.x = Math.PI / 2; scene.add(glow);
  const trailM = new THREE.MeshBasicMaterial({ color: 0x2a2320, transparent: true, opacity: 0.55, depthWrite: false });
  const trail = new THREE.Mesh(new THREE.RingGeometry(0.02, 1, 96), trailM); trail.rotation.x = -Math.PI / 2; trail.position.y = 0.05; scene.add(trail);
  const waveM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 96), waveM); wave.rotation.x = -Math.PI / 2; wave.position.y = 0.6; scene.add(wave);

  function update(t) {
    const R = TL.R2(t), tau0 = t - CUT.city;
    bs.forEach((b, i) => {
      const tau = t - b.th, hh = b.h - CUTH;
      if (tau <= 0) { D.position.set(b.x, CUTH + hh / 2, b.z); D.rotation.set(0, 0, 0); }
      else {
        const v = b.v * (8 + R * 0.5), ox = b.x / b.d, oz = b.z / b.d;
        D.position.set(b.x + ox * v * tau, CUTH + hh / 2 + (9 + R * 0.35) * tau - 16 * tau * tau, b.z + oz * v * tau);
        D.rotation.set(oz * tau * 3 + b.sp[0] * tau * 2, b.sp[1] * tau * 3, -ox * tau * 3);
      }
      const s = D.position.y < -hh ? 0 : 1; D.scale.set(s, hh * s, s); D.updateMatrix(); tops.setMatrixAt(i, D.matrix);
    });
    tops.instanceMatrix.needsUpdate = true;
    roofs.forEach(o => { o.m.position.set(o.bx + o.v[0] * tau0, 2.75 + o.v[1] * tau0 - 14 * tau0 * tau0, o.bz + o.v[2] * tau0); o.m.rotation.set(o.sp[0] * tau0, o.sp[1] * tau0, o.sp[2] * tau0); o.m.visible = o.m.position.y > -3; });
    const s = 0.9 + R * 0.055, rot = -t * 2.2;
    for (let i = 0; i < NP; i++) { const a = pa[i][0] + rot; P.set(Math.cos(a) * R * pa[i][1], 1.6 + pa[i][2] * s, Math.sin(a) * R * pa[i][1]); Q.setFromEuler(E.set(0, -a, 0)); swarm.set(i, P, Q, s); }
    swarm.flush();
    glow.scale.set(R, R, 1 + R * 6); glow.position.y = 1.9 + 0.2 * s;
    trail.scale.setScalar(R * 1.02);
    wave.scale.setScalar(4 + 190 * tau0 ** 0.7); waveM.opacity = 0.75 * (1 - sstep(0.1, 1.3, tau0));
    const Dc = Math.max(30, R / 0.2), sh = 0.3 + Dc * 0.004;
    cam.position.set(sh * Math.sin(t * 51), Dc * 0.78 + sh * Math.sin(t * 63), Dc * 0.63); cam.lookAt(0, 0, -Dc * 0.04);
  }
  return { scene, cam, update, samples: () => 10, bloom: () => 0.55 };
}

// ============ 場面3・4: 宇宙 ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25)); const sun = new THREE.DirectionalLight(0xffffff, 3); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const tilt = new THREE.Group(); tilt.rotation.set(0.32, 0, 0.2); scene.add(tilt);
  const earth = makeEarth(sunDir); tilt.add(earth.g);
  const NP = 1100, swarm = makeSwarm(NP, 9), pr = rng(33); tilt.add(swarm.g);
  swarm.g.children.forEach(m => { m.castShadow = false; });
  const pa = Array.from({ length: NP }, () => [pr() * TAU, 0.93 + pr() * 0.14, (pr() - 0.5) * 0.06]);
  const bandM = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const band = new THREE.Mesh(new THREE.RingGeometry(0.93, 1.07, 256), bandM); band.rotation.x = -Math.PI / 2; tilt.add(band);
  const moonT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 4 + r() ** 2 * 26; g.fillStyle = `rgba(90,90,95,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); g.strokeStyle = 'rgba(230,230,230,.5)'; g.lineWidth = 2; g.stroke(); } });
  const MA = 0.5, moonBase = V3(Math.cos(MA) * TL.MOON_R, 0, Math.sin(MA) * TL.MOON_R);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(TL.MOON_SIZE, 48, 24), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1 })); tilt.add(moon);
  const hot = new THREE.Color();
  function update(t) {
    const R = TL.R3(t), after = t - CUT.light;
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.05;
    const split = after > 0 ? 0.3 + 2.4 * sstep(0, 1.6, after) + 0.3 * after : 0;
    earth.halves[0].position.y = split; earth.halves[1].position.y = -split; earth.halves[0].rotation.z = 0.05 * sstep(0, 1.6, after); earth.halves[1].rotation.x = -0.06 * sstep(0, 1.6, after);
    earth.atmo.visible = after <= 0;
    swarm.g.visible = band.visible = after <= 0;
    if (after <= 0) {
      const s = 0.28 + R * 0.014, rot = -(t - CUT.earth) * 0.9 - 2.5 * Math.max(0, t - 16.4) ** 2;
      for (let i = 0; i < NP; i++) { const a = pa[i][0] + rot; P.set(Math.cos(a) * R * pa[i][1], pa[i][2] * R, Math.sin(a) * R * pa[i][1]); Q.setFromEuler(E.set(0, -a, 0)); swarm.set(i, P, Q, s); }
      swarm.flush();
      const k = sstep(15.5, 17.6, t);
      band.scale.setScalar(R); bandM.color.copy(hot.setHex(0xff8a30).lerp(new THREE.Color(0xffffff), k)).multiplyScalar(1.2 + 10 * k); bandM.opacity = 0.35 + 0.6 * k;
    }
    const mt = t - TL.MOON_HIT;
    if (mt <= 0) { moon.position.copy(moonBase); moon.rotation.set(0, t * 0.1, 0); }
    else { moon.position.copy(moonBase).addScaledVector(moonBase.clone().normalize(), 70 * mt).add(V3(-Math.sin(MA), 0.35, Math.cos(MA)).multiplyScalar(-55 * mt)); moon.rotation.set(mt * 9, mt * 6, 0); }
    let Dc = Math.max(46, R * 5.3);
    if (after > 0) Dc = lerp(380, 62, sstep(0, 1.3, after));
    const az = 0.25 + (t - CUT.earth) * 0.035, sh = after > 0 ? 0 : Dc * 0.002 * (1 + 6 * sstep(16.4, 17.6, t));
    cam.position.set(Math.sin(az) * Dc * 0.93 + sh * Math.sin(t * 57), Dc * 0.37 + sh * Math.sin(t * 71), Math.cos(az) * Dc * 0.93); cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: t => (t < CUT.light ? 10 : 2), bloom: t => (t < CUT.light ? 0.5 + 1.2 * sstep(16.0, 17.6, t) : 0.35) };
}

// ============ 場面5: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 4000);
  const sunDir = V3(0.5, 0.5, 0.7).normalize();
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.25;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.5)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.7); sun.position.set(4, 6, 8); scene.add(sun);
  const earth = makeEarth(sunDir); earth.atmo.visible = false; earth.g.position.set(-15, 31, -165); earth.g.rotation.set(0.5, 0.4, 0.7); earth.halves[0].position.y = 3.4; earth.halves[1].position.y = -3.4; scene.add(earth.g);
  const hero = makeFigure({ shirt: 0x2f7df6, sticks: true }); scene.add(hero.g);
  hero.g.traverse(o => { o.castShadow = false; o.receiveShadow = false; });
  const plate = makePlate(0xf5b301), kappa = makeSushi('kappa'); kappa.position.y = 0.06; plate.add(kappa); plate.scale.setScalar(1.15); scene.add(plate);
  // 漂うがれき
  const NJ = 26, swarm = makeSwarm(NJ, 41), jr = rng(52); scene.add(swarm.g);
  const junk = Array.from({ length: NJ }, () => ({ p: V3((jr() - 0.5) * 16, (jr() - 0.3) * 18, -5 - jr() * 22), v: V3((jr() - 0.5) * 0.3, (jr() - 0.5) * 0.3, 0), sp: [jr() * 0.6, jr() * 0.6, jr() * 0.6], s: 0.8 + jr() * 1.2, pl: jr() < 0.6 }));
  const from = V3(3.4, 3.3, 0.6), tipW = V3(), hold = V3();
  function update(t) {
    const tau = t - CUT.end;
    hero.g.position.set(0, -1.6 + 0.08 * Math.sin(tau * 1.3), 0); hero.g.rotation.set(0.05 * Math.sin(tau * 0.9), -0.3 + 0.03 * Math.sin(tau * 0.7), 0.06 * Math.sin(tau * 1.1));
    const reach = sstep(20.7, CUT.grab, t), sad = sstep(CUT.reveal, CUT.reveal + 0.25, t);
    hero.inner.rotation.x = 0; hero.armR.rotation.x = -(0.5 + 0.95 * reach) + 0.25 * sad; hero.armR.rotation.z = 0.1; hero.armL.rotation.x = -0.25; hero.armL.rotation.z = -0.2;
    const lookUp = sstep(19.6, 20.6, t) * (1 - reach);
    hero.head.rotation.set(-0.35 * lookUp + 0.3 * sad, -0.5 * lookUp + 0.25 * reach, 0);
    const joy = sstep(CUT.grab - 0.05, CUT.grab + 0.1, t) * (1 - sad);
    hero.eyes.forEach(e => e.scale.set(1 + 0.25 * joy + 0.3 * sad, (1 + 0.25 * joy) * (1 - 0.82 * sad), 1));
    hero.mouth.scale.set(1 + 1.2 * joy + 0.6 * sad, 0.5 + 1.4 * joy - 0.3 * sad, 0.4);
    hero.g.updateMatrixWorld(true); hero.tip.getWorldPosition(tipW);
    hold.copy(tipW).add(V3(0, -0.12, 0.05));
    const k = sstep(CUT.end, 21.0, t);
    if (t < CUT.grab) { plate.position.lerpVectors(from, V3(0.85, -0.1, 1.3), k * k * (3 - 2 * k)); plate.position.lerp(hold, sstep(21.0, CUT.grab, t)); }
    else plate.position.copy(hold);
    plate.rotation.set(lerp(0.9, 0.25, k) + 0.1 * sad, tau * 0.5, lerp(0.6, 0, k));
    junk.forEach((j, i) => { P.copy(j.p).addScaledVector(j.v, tau); Q.setFromEuler(E.set(j.sp[0] * tau + i, j.sp[1] * tau, j.sp[2] * tau)); swarm.set(i, P, Q, j.s, j.pl); }); swarm.flush();
    if (t < CUT.reveal) { cam.fov = 36; cam.position.set(0.15, 0.75 + 0.05 * tau, lerp(8.6, 7.6, sstep(CUT.end, CUT.grab, t))); cam.lookAt(0.1, 0.45, 0); }
    else { const z = sstep(CUT.reveal, CUT.reveal + 1.4, t); cam.fov = 26; cam.position.set(0.35, 0.45, lerp(7.4, 6.9, z)); cam.lookAt(0.35, 0.3, 0.5); }
    cam.updateProjectionMatrix();
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.85, 0)) };
  return { scene, cam, update, samples: () => 1, bloom: () => 0.3, anchors };
}


const HEADER = 'もしも回転寿司が1周ごとに2倍速くなったら';
const BUBBLES = [[0.5, 1.5, 'マグロ来た！'], [1.75, 2.5, 'あっ'], [2.75, 3.35, 'くっ…'], [3.55, 4.5, '速くない？'], [5.2, 6.6, '止めてぇぇ'], [19.7, 20.9, '…マグロ？']];
const STAMPS = [...TL.STAMPS.filter(s => s[0] < 33).map(([lap, text]) => [LAP_T[lap - 1], text]), [TL.MOON_HIT + 0.05, '月、退場', 1.05]];

export default function ({ ui }) {
  const stage = createStage();
  const shop = buildShop(stage), city = buildCity(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < CUT.city ? shop : t < CUT.earth ? city : t < CUT.end ? space : end);

  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも回転寿司が<br><b>1周ごとに2倍</b><br>速くなったら');
    ui.header(t, HEADER, { to: CUT.end });
    if (t >= 1.6 && t < CUT.end) {
      const n = lapAt(t), light = t >= CUT.light;
      ui.counter(t, { pill: n + '周目', label: light ? '' : '時速', num: light ? '光速' : fmtJP(TL.speedKmh(n)), unit: light ? '' : 'km', color: n >= 28 ? '#fff' : n >= 13 ? '#ff5a3c' : '#ffe033', popAt: LAP_T[n - 1] });
    }
    ui.stamp(t, STAMPS);
    ui.bubble(t, BUBBLES, sc.anchors?.hero(), sc.cam, 0);
    ui.bubble(t, [[4.1, 5.1, 'へい らっしゃ']], sc.anchors?.chef?.(), sc.cam, 1);
    ui.note(t, '※地球は切れました', 18.0, CUT.end);
    ui.big(t, [[CUT.grab, CUT.reveal, '取れた！', 'joy'], [CUT.reveal, 99, 'かっぱ巻きだった', 'sad']]);
    ui.flash(t, CUT.city); ui.flash(t, CUT.earth, { pre: 0.25, post: 0.4 }); ui.flash(t, CUT.light, { pre: 0.2, post: 0.9 });
    ui.fade(t, CUT.end); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
