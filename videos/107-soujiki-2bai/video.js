// 107 もしも掃除機の吸う力が10秒ごとに2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも掃除機の吸う力が10秒ごとに2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { ST, T } = TL;

// 吸い込み口
const N = V3(0.15, 0.12, 2.75);
const ZA = V3(0, 0, 1);
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });

// ============ 吸われる動き ============
// k = 0→1 で home から N へ。進む向きに細長くのび、横は細くなる。k>=1 で消える
const _a = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = V3(), _d = V3(), _s = V3();
function suckMat(out, home, k, arc, local) {
  if (k >= 1) return out.makeScale(0, 0, 0);
  if (k <= 0) return out.makeTranslation(home.x, home.y, home.z).multiply(local);
  const e = k * k;
  _v.lerpVectors(home, N, e); _v.y += arc * Math.sin(Math.PI * e);
  _d.subVectors(N, home).normalize(); _q.setFromUnitVectors(ZA, _d);
  const sq = 1 - 0.93 * k, st = 1 + 3.5 * k;
  out.makeRotationFromQuaternion(_q).scale(_s.set(sq, sq, st));
  out.multiply(_a.makeRotationFromQuaternion(_q.invert()));
  out.premultiply(_a.makeTranslation(_v.x, _v.y, _v.z));
  return out.multiply(local);
}
// 1つの物を吸われる物にする（obj の原点が home になる）
function suckable(scene, obj, ts, dur, arc = 0) {
  const home = obj.position.clone(), local = new THREE.Matrix4().makeRotationFromEuler(obj.rotation);
  obj.matrixAutoUpdate = false; scene.add(obj);
  const h2 = V3();
  return {
    obj, home,
    update(t) {
      const k = clamp((t - ts) / dur), pre = sstep(ts - 0.6, ts, t) * (1 - k);
      h2.copy(home); h2.x += 0.04 * pre * Math.sin(t * 61); h2.y += 0.03 * pre * Math.sin(t * 47 + 1);
      suckMat(obj.matrix, h2, k, arc, local);
    },
  };
}

// ============ 猫（茶トラ、056 から写して口と目と脚を足した）。中心が原点、頭は +x ============
const FUR = 0xe8913a;
function stripeTex(vertical, n = 7) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8611f';
    for (let i = 0; i < n; i++) { const p = (i + 0.3) / n; if (vertical) g.fillRect(p * w, 0, w * 0.4 / n, h); else g.fillRect(0, p * h, w, h * 0.4 / n); }
  });
}
const CAT_FEET = 0.68;
function makeCat() {
  const g = new THREE.Group(), pose = new THREE.Group(); g.add(pose);
  const furM = M(0xffffff, { map: stripeTex(false), roughness: 0.85 }), plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const body = mesh(new THREE.CapsuleGeometry(0.33, 0.75, 8, 24), furM); body.rotation.z = Math.PI / 2; pose.add(body);
  const head = new THREE.Group(); head.position.set(0.5, 0.18, 0); pose.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.3, 28, 20), plainM); skull.position.set(0.18, 0.08, 0); head.add(skull);
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 20, 14), whiteM); muzzle.position.set(0.4, -0.02, 0); muzzle.scale.set(0.8, 0.75, 1.1); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 12, 8), M(0xe86a7a)); nose.position.set(0.5, 0.04, 0); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5a1f25 })); mouth.position.set(0.47, -0.1, 0); mouth.scale.set(0.5, 0.05, 0.9); head.add(mouth);
  const eyeM = M(0x1a1a12, { roughness: 0.2 }), eyes = [];
  for (const z of [-0.15, 0.15]) {
    const e = mesh(new THREE.SphereGeometry(0.055, 14, 10), eyeM, false); e.position.set(0.42, 0.14, z); e.scale.set(0.6, 1.2, 1); head.add(e); eyes.push(e);
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.24, 4), plainM); ear.position.set(0.14, 0.38, z * 1.05); ear.rotation.set(z * -2, 0, -0.15); head.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.15, 4), M(0xf2a1a8), false); inn.position.set(0.2, 0.36, z * 1.05); inn.rotation.set(z * -2, 0, -0.15); head.add(inn);
    for (const dy of [-0.02, 0.03]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), glowM(0xffffff, 0.9)); w.position.set(0.47, dy, z * 1.6); w.rotation.set(Math.PI / 2, 0, dy * 3); head.add(w); }
  }
  const curve = new THREE.CatmullRomCurve3([V3(-0.62, 0.05, 0), V3(-0.85, 0.12, 0), V3(-0.98, 0.35, 0), V3(-0.92, 0.6, 0)]);
  const tail = mesh(new THREE.TubeGeometry(curve, 24, 0.07, 10), M(0xffffff, { map: stripeTex(true), roughness: 0.85 })); pose.add(tail);
  const tip = mesh(new THREE.SphereGeometry(0.07, 12, 8), plainM); tip.position.copy(curve.getPoint(1)); pose.add(tip);
  const legs = [];
  for (const x of [-0.42, 0.36]) for (const z of [-0.17, 0.17]) {
    const leg = new THREE.Group(); leg.position.set(x, -0.2, z); pose.add(leg);
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.32, 6, 12), plainM); l.position.y = -0.18; leg.add(l);
    const p = mesh(new THREE.SphereGeometry(0.1, 12, 8), whiteM); p.position.set(0.03, -0.4, 0); p.scale.set(1.2, 0.8, 1); leg.add(p);
    legs.push({ leg, front: x > 0 });
  }
  // sit: 0 立つ、1 座る。claw: つめを立てて踏んばる。yawn: あくび
  function set(t, { sit = 0, claw = 0, yawn = 0 } = {}) {
    const a = 0.62 * sit;
    pose.rotation.z = a - 0.12 * claw; pose.position.set(-0.25 * sit, CAT_FEET - 0.22 * sit - 0.05 * claw, 0);
    pose.position.x += 0.025 * claw * Math.sin(t * 57);
    legs.forEach(({ leg, front }) => {
      if (front) { leg.rotation.z = -a * 0.95 - 0.45 * claw; leg.position.y = -0.2 - 0.02 * sit; leg.scale.y = 1 + 0.6 * sit; }
      else { leg.rotation.z = -a * 0.2 + 0.3 * claw; leg.scale.y = 1 - 0.3 * sit; }
    });
    head.rotation.z = -a * 0.8 + 0.25 * yawn + 0.08 * claw;
    mouth.scale.set(0.5 + 0.3 * yawn, 0.05 + 1.5 * yawn, 0.9);
    eyes.forEach(e => e.scale.set(0.6, 1.2 * (1 - 0.9 * yawn) * (1 - 0.5 * claw) + 0.0, 1));
    tail.rotation.y = 0.3 * claw * Math.sin(t * 33);
  }
  return { g, set };
}

// ============ 主人公と掃除機 ============
function makeHero(scene) {
  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(hero.g);
  hero.armR.rotation.set(-0.75, 0, -0.35); hero.armL.rotation.set(-0.75, 0, 0.35);
  const vac = new THREE.Group(); scene.add(vac);
  const red = M(0xe5484d, { roughness: 0.35 }), gray = M(0x5b616e, { roughness: 0.5 }), dark = M(0x2a2d33, { roughness: 0.6 });
  // 本体
  const BX = -1.2, BZ = 0.45;
  const body = mesh(new RoundedBoxGeometry(1.0, 0.72, 1.3, 4, 0.22), red); body.position.set(BX, 0.48, BZ); vac.add(body);
  for (const s of [-1, 1]) { const wh = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 24), dark); wh.rotation.z = Math.PI / 2; wh.position.set(BX + s * 0.52, 0.26, BZ - 0.25); vac.add(wh); }
  const lampM = new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0x000000, roughness: 0.3 });
  const lamp = mesh(new THREE.SphereGeometry(0.1, 16, 12), lampM); lamp.position.set(BX - 0.25, 0.86, BZ + 0.1); vac.add(lamp);
  const panelOff = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#15171c'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b4250'; g.font = 'bold 70px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('強', w / 2, h / 2); });
  const panelOn = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#15171c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff4a3a'; g.font = 'bold 66px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('紙パックが', w / 2, h * 0.3); g.fillText('いっぱいです', w / 2, h * 0.72); });
  const panelM = new THREE.MeshBasicMaterial({ map: panelOff });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.32), panelM); panel.position.set(BX + 0.15, 0.9, BZ + 0.12); panel.rotation.x = -1.35; vac.add(panel);
  // 柄とスイッチとヘッド
  const G = V3(0.03, 1.36, 0.66), C = V3(0.15, 0.16, 2.45);
  const wdir = C.clone().sub(G), wl = wdir.length(); wdir.normalize();
  const wand = mesh(new THREE.CylinderGeometry(0.06, 0.06, wl, 12), M(0xc9ced6, { metalness: 0.6, roughness: 0.3 })); wand.position.copy(G).add(C).multiplyScalar(0.5); wand.quaternion.setFromUnitVectors(V3(0, 1, 0), wdir); vac.add(wand);
  const grip = mesh(new THREE.CapsuleGeometry(0.11, 0.4, 6, 12), gray); grip.position.copy(G); grip.quaternion.copy(wand.quaternion); vac.add(grip);
  const btnTop = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; g.font = 'bold 84px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('切', w / 2, h / 2 + 4); });
  const yel = M(0xffd23f, { roughness: 0.4 });
  const button = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), [yel, M(0xffffff, { map: btnTop, roughness: 0.4 }), yel]); vac.add(button);
  const btnBase = G.clone().add(V3(0, 0.16, 0.02));
  const head = mesh(new RoundedBoxGeometry(1.3, 0.18, 0.44, 3, 0.06), gray); head.position.set(0.15, 0.09, 2.55); vac.add(head);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.07, 0.02), new THREE.MeshBasicMaterial({ color: 0x050505 })); slot.position.set(0.15, 0.08, 2.775); vac.add(slot);
  // ホース
  const hose = new THREE.CatmullRomCurve3([V3(BX + 0.1, 0.55, BZ + 0.66), V3(-0.9, 0.35, 1.55), V3(-0.35, 0.55, 1.45), V3(-0.08, 1.0, 1.0), G.clone().add(V3(-0.02, -0.08, 0.1))]);
  vac.add(mesh(new THREE.TubeGeometry(hose, 48, 0.085, 10), M(0x8a909c, { roughness: 0.6 })));
  vac.traverse(o => { if (o.isMesh) o.castShadow = true; });
  function update(t, { press = 0, lampOn = 0 } = {}) {
    button.position.copy(btnBase).addScaledVector(V3(0, 1, 0), -0.05 * press);
    lampM.color.setHex(lampOn ? 0xff3020 : 0x777777); lampM.emissive.setHex(lampOn ? 0xff2010 : 0x000000); lampM.emissiveIntensity = lampOn ? 3 : 0;
    panelM.map = lampOn ? panelOn : panelOff;
  }
  return { hero, vac, update, anchor: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.95, 0)), lamp, panel };
}

// ============ カメラ（場面を広げるたびに引く） ============
// [時刻, 位置, 見る点, 画角, 移る秒数]
function camRig(keys) {
  const p = V3(), q = V3(), a = V3(), b = V3();
  return (t, cam, shake = 0) => {
    let i = 0; while (i + 1 < keys.length && t >= keys[i + 1][0]) i++;
    const [t1, p1, q1, f1, d1] = keys[i];
    if (i > 0) {
      const [, p0, q0, f0] = keys[i - 1], k = sstep(t1, t1 + d1, t);
      p.set(...p0).lerp(a.set(...p1), k); q.set(...q0).lerp(b.set(...q1), k); cam.fov = lerp(f0, f1, k);
    } else { p.set(...p1); q.set(...q1); cam.fov = f1; }
    p.sub(q).multiplyScalar(1 + 0.012 * (t - t1)).add(q);
    const dist = p.distanceTo(q), sh = dist * 0.004 * shake;
    cam.position.set(p.x + sh * Math.sin(t * 53), p.y + sh * Math.sin(t * 67 + 1), p.z + sh * Math.sin(t * 59 + 2));
    cam.lookAt(q); cam.updateProjectionMatrix();
    return dist;
  };
}

// ============ 場面1: 部屋から月まで（ひと続き） ============
function buildWorld(stage) {
  const scene = new THREE.Scene();
  const DAY = new THREE.Color(0x9fd4ff), NIGHT = new THREE.Color(0x121c44), NIGHT2 = new THREE.Color(0x070a1c);
  scene.background = DAY.clone(); scene.fog = new THREE.Fog(DAY.clone(), 400, 4000);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [6, 14, 10], range: 16, env: 0.35 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 12000);

  // 地面と道
  const CELL = 16, NG = 9;
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#86bd6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b707a'; g.fillRect(0, 0, w, 40); g.fillRect(0, 0, 40, h); g.fillStyle = '#eee'; for (let i = 0; i < 8; i++) { g.fillRect(i * 32 + 50, 18, 16, 4); g.fillRect(18, i * 32 + 50, 4, 16); } }, [2 * NG + 1, 2 * NG + 1]);
  groundT.offset.set(0.5, 0.5);
  const town = mesh(new THREE.PlaneGeometry((2 * NG + 1) * CELL, (2 * NG + 1) * CELL), M(0xffffff, { map: groundT, roughness: 1 }), false); town.rotation.x = -Math.PI / 2; town.receiveShadow = true; scene.add(town);
  const groundM = M(0x7dbb68, { roughness: 1 });
  const grass = mesh(new THREE.PlaneGeometry(30000, 30000), groundM, false); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.05; scene.add(grass);

  // ---- 部屋 ----
  const sucks = [];
  const add = (obj, ts, dur, arc) => { const s = suckable(scene, obj, ts, dur, arc); sucks.push(s); return s; };
  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#c08a52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b47e48' : '#c9955d'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(80,40,10,.45)'; g.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [3, 3]);
  const floor = mesh(new THREE.BoxGeometry(12, 0.1, 11.4), M(0xffffff, { map: floorT, roughness: 0.75 }), false); floor.receiveShadow = true; floor.position.set(0, 0.05, 0.9);
  add(floor, ST(11), 0.55, 0.5);
  const dirtT = canvasTex(512, 320, (g, w, h) => { const r = rng(3); for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(95,85,70,${0.08 + r() * 0.16})`; g.beginPath(); g.ellipse(r() * w, r() * h, 8 + r() * 40, 5 + r() * 22, r() * 3, 0, TAU); g.fill(); } });
  const dirtM = new THREE.MeshBasicMaterial({ map: dirtT, transparent: true, depthWrite: false });
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.0), dirtM); dirt.rotation.x = -Math.PI / 2; dirt.position.set(0.2, 0.105, 2.4); scene.add(dirt);
  const wallT = canvasTex(1024, 290, (g, w, h) => {
    g.fillStyle = '#f3e6cf'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(200,170,130,.25)'; for (let x = 0; x < w; x += 24) g.fillRect(x, 0, 3, h);
    g.fillStyle = '#9a6a3c'; g.fillRect(0, h - 18, w, 18);
    const wx = (2.5 + 6) / 12 * w, ww = 2.4 / 12 * w, wy = (3.4 - 2.9) / 3.4 * h, wh = 1.6 / 3.4 * h;
    g.fillStyle = '#ffffff'; g.fillRect(wx - ww / 2 - 8, wy - 8, ww + 16, wh + 16);
    const gr = g.createLinearGradient(0, wy, 0, wy + wh); gr.addColorStop(0, '#6fb7ff'); gr.addColorStop(1, '#cfeaff'); g.fillStyle = gr; g.fillRect(wx - ww / 2, wy, ww, wh);
    g.fillStyle = '#ffffff'; g.fillRect(wx - 3, wy, 6, wh);
  });
  const wallM = M(0xffffff, { map: wallT, roughness: 0.9 }), outM = M(0xf7f0e2, { roughness: 0.9 });
  const back = mesh(new THREE.BoxGeometry(12.2, 3.4, 0.25), [outM, outM, outM, outM, wallM, outM], false); back.position.set(0, 1.7, -4.8);
  add(back, ST(9), 0.85, 2);
  for (const s of [-1, 1]) {
    const side = mesh(new THREE.BoxGeometry(0.25, 3.4, 9.2), outM, false); side.position.set(s * 6.0, 1.7, -0.2);
    add(side, ST(9) + 0.05 + 0.05 * (s + 1), 0.8, 2);
  }
  const shape = new THREE.Shape([new THREE.Vector2(-5.1, 0), new THREE.Vector2(5.1, 0), new THREE.Vector2(0, 2.0)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: 12.8, bevelEnabled: false }); roofGeo.translate(0, 0, -6.4); roofGeo.rotateY(Math.PI / 2); roofGeo.translate(0, -0.7, 0);
  const roof = mesh(roofGeo, M(0xa33a2c, { roughness: 0.7 }), false); roof.position.set(0, 3.4 + 0.7, -0.2);
  const roofS = add(roof, ST(9) + 0.15, 0.95, 3);

  // カーテン（レールごと）
  const curtain = new THREE.Group(); curtain.position.set(2.5, 1.75, -4.5);
  const rail = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.8, 10), M(0xd8d8d8, { metalness: 0.6, roughness: 0.3 })); rail.rotation.z = Math.PI / 2; rail.position.y = 1.32; curtain.add(rail);
  const clothT = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#7fc4e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#5aa8d6'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h); });
  for (const s of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(1.7, 2.6, 32, 1); const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, 0.09 * Math.sin(pa.getX(i) * 18));
    geo.computeVertexNormals();
    const cl = mesh(geo, M(0xffffff, { map: clothT, roughness: 0.9, side: THREE.DoubleSide })); cl.position.set(s * 0.95, 0.0, 0.08); curtain.add(cl);
  }
  add(curtain, ST(5), 1.05, 2.5);
  // クッション
  const cushion = mesh(new RoundedBoxGeometry(0.95, 0.38, 0.95, 3, 0.15), M(0xffc93c, { roughness: 0.8 })); cushion.position.set(-2.6, 1.2, -2.85); cushion.rotation.set(0.25, 0.4, 0);
  add(cushion, ST(5) + 0.12, 0.85, 1.5);
  // ソファ
  const sofa = new THREE.Group(); sofa.position.set(-3.2, 0.55, -3.1);
  const sofaM = M(0x2a9d8f, { roughness: 0.8 });
  for (const [w, h, d, x, y, z] of [[3.2, 0.5, 1.3, 0, -0.1, 0], [3.2, 1.0, 0.32, 0, 0.35, -0.5], [0.32, 0.75, 1.3, -1.6, 0.1, 0], [0.32, 0.75, 1.3, 1.6, 0.1, 0]]) { const b = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.08), sofaM); b.position.set(x, y, z); sofa.add(b); }
  add(sofa, ST(7), 0.85, 1.5);
  // 冷蔵庫
  const fridge = new THREE.Group(); fridge.position.set(3.9, 1.45, -3.6);
  fridge.add(mesh(new RoundedBoxGeometry(1.3, 2.9, 1.1, 2, 0.08), M(0xeef1f4, { roughness: 0.35 })));
  const seam = mesh(new THREE.BoxGeometry(1.28, 0.03, 0.02), M(0x8d939c)); seam.position.set(0, 0.45, 0.56); fridge.add(seam);
  for (const y of [0.9, -0.2]) { const hd = mesh(new THREE.BoxGeometry(0.07, 0.55, 0.08), M(0x9aa1ab, { metalness: 0.5 })); hd.position.set(-0.5, y, 0.6); fridge.add(hd); }
  add(fridge, ST(7) + 0.1, 0.8, 1.5);
  // くつした
  const sockT = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 8); });
  const sockM = M(0xffffff, { map: sockT, roughness: 0.9 });
  const sock = new THREE.Group(); sock.position.set(1.05, 0.12, 3.35); sock.rotation.y = 0.5;
  const leg = mesh(new THREE.CapsuleGeometry(0.13, 0.55, 6, 12), sockM); leg.rotation.z = Math.PI / 2; leg.position.x = -0.1; sock.add(leg);
  const foot = mesh(new THREE.CapsuleGeometry(0.13, 0.3, 6, 12), sockM); foot.rotation.x = Math.PI / 2; foot.position.set(0.3, 0, 0.2); sock.add(foot);
  add(sock, ST(3), 1.0, 0.4);
  // リモコン
  const remote = new THREE.Group(); remote.position.set(-1.35, 0.06, 2.95); remote.rotation.y = -0.4;
  remote.add(mesh(new RoundedBoxGeometry(0.32, 0.1, 0.85, 2, 0.04), M(0x24262b, { roughness: 0.5 })));
  const br = rng(5);
  for (let i = 0; i < 8; i++) { const b = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), M([0xe5484d, 0x22b573, 0x2f7df6, 0xd9dde3][i % 4])); b.position.set((i % 2 - 0.5) * 0.14, 0.06, -0.28 + Math.floor(i / 2) * 0.15 + br() * 0.01); remote.add(b); }
  add(remote, ST(3) + 0.1, 0.95, 0.4);
  // ほこり
  const ND = 50, dr = rng(9);
  const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M(0xb3ab9d, { roughness: 1 }), ND); dust.frustumCulled = false; scene.add(dust);
  const dusts = Array.from({ length: ND }, (_, i) => { let x, z; do { x = -1.6 + dr() * 3.5; z = 1.0 + dr() * 2.6; } while (Math.abs(x) < 0.8 && z < 1.6); const s = 0.06 + dr() * 0.08; return { home: V3(x, s * 0.7, z), local: new THREE.Matrix4().makeScale(s * 1.3, s * 0.8, s * 1.1), ts: ST(1) + (i / ND) * 0.4, }; });

  // ---- 主人公・猫 ----
  const rig = makeHero(scene);
  const cat = makeCat(); cat.g.position.set(1.6, 0.1, 1.95); cat.g.rotation.y = -0.45; scene.add(cat.g);
  const scratchM = new THREE.MeshBasicMaterial({ color: 0x5a3818 });
  const scratches = [-0.22, -0.12, 0.12, 0.22].map(z => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.012, 0.03), scratchM); scene.add(m); return { m, z }; });

  // ---- 町 ----
  const tr = rng(21), houses = [], poles = [], cars = [];
  for (let i = -NG; i <= NG; i++) for (let j = -NG; j <= NG; j++) {
    if (Math.abs(i) <= 1 && j >= 0) continue;
    const cx = i * CELL, cz = j * CELL;
    if (tr() < 0.85) houses.push({ home: V3(cx + (tr() - 0.5) * 3, 0, cz + (tr() - 0.5) * 3), ry: Math.floor(tr() * 4) * Math.PI / 2, w: 6 + tr() * 3, h: 3 + tr() * 2.5, d: 5 + tr() * 3, col: [0xf4f1ea, 0xf7d9b6, 0xcfe0f3, 0xf0e2a8, 0xe9c9d6, 0xd6ecd2][Math.floor(tr() * 6)], rc: [0x3a4252, 0xa33a2c, 0x2f6b8a, 0x6b4a2b][Math.floor(tr() * 4)] });
    if (tr() < 0.6) poles.push({ home: V3(cx + CELL / 2 - 2, 0, cz + CELL / 2 - 2) });
    if (tr() < 0.4) { const vert = tr() < 0.5; const off = (tr() - 0.5) * CELL * 0.8; cars.push({ home: vert ? V3(cx + CELL / 2 + (tr() < 0.5 ? -1.2 : 1.2), 0, cz + off) : V3(cx + off, 0, cz + CELL / 2 + (tr() < 0.5 ? -1.2 : 1.2)), ry: vert ? Math.PI / 2 : 0, col: [0xe5484d, 0xffffff, 0x2f7df6, 0xffd23f, 0x22b573, 0x333333][Math.floor(tr() * 6)] }); }
  }
  const wallsG = new THREE.BoxGeometry(1, 1, 1); wallsG.translate(0, 0.5, 0);
  const roofG = new THREE.ConeGeometry(0.78, 1, 4); roofG.rotateY(Math.PI / 4); roofG.translate(0, 0.5, 0);
  const poleG = new THREE.CylinderGeometry(0.22, 0.28, 1, 8); poleG.translate(0, 0.5, 0);
  const barG = new THREE.BoxGeometry(3, 0.25, 0.25);
  const carG = new RoundedBoxGeometry(4.2, 1.2, 2.0, 2, 0.3); carG.translate(0, 0.9, 0);
  const cabG = new RoundedBoxGeometry(2.3, 0.9, 1.8, 2, 0.25); cabG.translate(-0.2, 1.9, 0);
  const inst = (geo, n, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const hW = inst(wallsG, houses.length, M(0xffffff, { roughness: 0.8 })), hR = inst(roofG, houses.length, M(0xffffff, { roughness: 0.7 }));
  const pP = inst(poleG, poles.length, M(0x9a9a92)), pB = inst(barG, poles.length, M(0x7a7a72));
  const cB = inst(carG, cars.length, M(0xffffff, { roughness: 0.3, metalness: 0.2 })), cC = inst(cabG, cars.length, M(0x2a3340, { roughness: 0.2 }));
  const col = new THREE.Color();
  houses.forEach((h, i) => {
    h.lw = new THREE.Matrix4().makeRotationY(h.ry).multiply(new THREE.Matrix4().makeScale(h.w, h.h, h.d));
    h.lr = new THREE.Matrix4().makeRotationY(h.ry).multiply(new THREE.Matrix4().makeTranslation(0, h.h, 0)).multiply(new THREE.Matrix4().makeScale(h.w * 1.3, 2.4, h.d * 1.3));
    hW.setColorAt(i, col.setHex(h.col)); hR.setColorAt(i, col.setHex(h.rc));
  });
  poles.forEach(p => { p.lp = new THREE.Matrix4().makeScale(1, 10, 1); p.lb = new THREE.Matrix4().makeTranslation(0, 9.2, 0); });
  cars.forEach((c, i) => { c.l = new THREE.Matrix4().makeRotationY(c.ry); cB.setColorAt(i, col.setHex(c.col)); });
  const townAll = [...houses, ...poles, ...cars];
  townAll.forEach(o => { const d = Math.hypot(o.home.x, o.home.z); o.ts = ST(12) + 0.05 + (d / 150) * 0.85; o.dur = 0.55 + d / 400; o.arc = 2 + d * 0.06; });
  const _m = new THREE.Matrix4();

  // ---- 雲とうず ----
  const NC = 45, cr = rng(33), PUFF = 6;
  const cloudM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.35 });
  const puffs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cloudM, NC * PUFF); puffs.frustumCulled = false; scene.add(puffs);
  const clouds = Array.from({ length: NC }, (_, i) => ({ r: 150 + cr() * 460, a: cr() * TAU, h: 110 + cr() * 80, ts: ST(15) + cr() * 0.6, dur: 1.3 + cr() * 0.4, p: Array.from({ length: PUFF }, () => [(cr() - 0.5) * 80, (cr() - 0.3) * 18, (cr() - 0.5) * 40, 16 + cr() * 16]) }));
  const swirlT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,0)'; g.clearRect(0, 0, w, h); const r = rng(4); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`; g.lineWidth = 2 + r() * 8; const x = r() * w; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 120, h); g.stroke(); } }, [3, 1]);
  const swirlM = new THREE.MeshBasicMaterial({ map: swirlT, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, color: 0xf2f6ff });
  const swirlG = new THREE.ConeGeometry(230, 200, 64, 1, true); swirlG.rotateX(Math.PI); swirlG.translate(0, 100, 0);
  const swirl = new THREE.Mesh(swirlG, swirlM); swirl.position.copy(N); scene.add(swirl);

  // ---- 星と月 ----
  const stars = makeStars(2600, 14, 6000); stars.material.transparent = true; stars.material.opacity = 0; stars.material.fog = false; scene.add(stars);
  const moonT = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e8e6da'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, s = 4 + r() ** 2 * 26; g.fillStyle = `rgba(120,118,110,${0.25 + r() * 0.35})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); } });
  const moonM = new THREE.MeshBasicMaterial({ map: moonT, transparent: true, opacity: 0, fog: false, color: new THREE.Color(1.25, 1.25, 1.2) });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), moonM); scene.add(moon);
  const MOON = V3(-80, 520, -500), MR = 170, mU = N.clone().sub(MOON).normalize();
  const mF = V3(), mB = V3();
  // 吸い込み口の光（遠くからでも場所が分かる）
  const beaconT = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,220,150,.6)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: beaconT, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0, fog: false })); beacon.position.copy(N); scene.add(beacon);

  const camAt = camRig([
    [0, [0.4, 3.5, 9.6], [0.15, 1.35, 1.0], 50, 0],
    [ST(2), [0.45, 3.3, 8.4], [0.1, 1.5, 1.0], 50, 0.4],
    [ST(3), [0.6, 5.4, 11.2], [0.3, 1.5, 0.4], 50, 0.6],
    [ST(5), [0.8, 9, 12.5], [0.6, 0.6, -1.2], 50, 0.6],
    [ST(7), [0, 11.5, 15.5], [0, 0.5, -1.4], 50, 0.6],
    [ST(9), [0, 22, 50], [0, 2, -3], 50, 0.9],
    [ST(12), [0, 62, 155], [0, 0, -15], 50, 0.8],
    [ST(15), [0, 110, 400], [0, 70, -100], 50, 0.8],
    [ST(18), [0, 160, 800], [0, 300, -200], 60, 1.0],
  ]);
  const GNIGHT = new THREE.Color(0x1c2b33);
  function update(t) {
    // 部屋の物
    sucks.forEach(s => s.update(t)); roof.visible = t >= ST(9);
    dusts.forEach((d, i) => dust.setMatrixAt(i, suckMat(_m, d.home, clamp((t - d.ts) / 0.45), 0.3, d.local)));
    dust.instanceMatrix.needsUpdate = true;
    dirtM.opacity = 1 - sstep(ST(1) + 0.1, ST(1) + 0.9, t); dirt.visible = t < ST(11);
    // 町
    const tk = o => clamp((t - o.ts) / o.dur);
    houses.forEach((h, i) => { const k = tk(h); hW.setMatrixAt(i, suckMat(_m, h.home, k, h.arc, h.lw)); hR.setMatrixAt(i, suckMat(_m, h.home, k, h.arc, h.lr)); });
    poles.forEach((p, i) => { const k = tk(p); pP.setMatrixAt(i, suckMat(_m, p.home, k, p.arc, p.lp)); pB.setMatrixAt(i, suckMat(_m, p.home, k, p.arc, p.lb)); });
    cars.forEach((c, i) => { const k = tk(c); cB.setMatrixAt(i, suckMat(_m, c.home, k, c.arc, c.l)); cC.setMatrixAt(i, suckMat(_m, c.home, k, c.arc, c.l)); });
    for (const m of [hW, hR, pP, pB, cB, cC]) m.instanceMatrix.needsUpdate = true;
    // 雲：うずを巻いてノズルへ
    clouds.forEach((c, i) => {
      const k = clamp((t - c.ts) / c.dur), e = k * k * (3 - 2 * k);
      const r = c.r * (1 - e) ** 1.3, a = c.a + 6 * e + 0.02 * t, y = lerp(c.h, N.y, e ** 0.8), sh = 1 - 0.85 * e;
      const ca = Math.cos(a), sa = Math.sin(a);
      c.p.forEach(([ox, oy, oz, s], j) => {
        const px = ox * sh, pz = oz * sh;
        _v.set(N.x + ca * r + ca * pz - sa * px * (1 + 2 * e), y + oy * sh, N.z + sa * r + sa * pz + ca * px * (1 + 2 * e));
        const ss = k >= 1 ? 0 : s * sh;
        _m.makeRotationY(-a).scale(_s.set(ss * (1 + 2.5 * e), ss, ss)).setPosition(_v);
        puffs.setMatrixAt(i * PUFF + j, _m);
      });
    });
    puffs.instanceMatrix.needsUpdate = true;
    swirlM.opacity = 0.55 * sstep(ST(15), ST(15) + 0.4, t) * (1 - sstep(14.0, 14.5, t)); swirl.visible = swirlM.opacity > 0.01;
    swirl.rotation.y = -t * 3; swirl.scale.setScalar(1 - 0.5 * sstep(13.0, 14.3, t));
    // 月
    const f = sstep(T.moonA, T.moonB, t), b = clamp((t - T.moonB) / (T.moonC - T.moonB)) ** 2;
    mF.copy(MOON).addScaledVector(mU, MR).lerp(N, f ** 1.4); mB.copy(MOON).addScaledVector(mU, -MR).lerp(N, b);
    const L = mF.distanceTo(mB) / 2, wd = MR * (1 - 0.86 * f) * (1 - 0.7 * b);
    moon.position.addVectors(mF, mB).multiplyScalar(0.5); moon.quaternion.setFromUnitVectors(ZA, mU); moon.scale.set(wd, wd, Math.max(L, wd));
    moon.visible = t < T.moonC; moonM.opacity = sstep(T.dark, T.dark + 1.0, t);
    // 空の色
    const night = sstep(T.dark, T.dark + 1.3, t), gone = sstep(T.moonC - 0.4, T.quiet, t);
    scene.background.copy(DAY).lerp(NIGHT, night).lerp(NIGHT2, gone); scene.fog.color.copy(scene.background);
    stars.material.opacity = night;
    hemi.intensity = lerp(0.6, 0.22, night) * (1 - 0.35 * gone); sun.intensity = lerp(1.5, 0.35, night) * (1 - 0.4 * gone);
    groundM.color.setHex(0x7dbb68).lerp(GNIGHT, night);
    // 主人公
    const h = rig.hero;
    const smile = sstep(ST(1) + 0.2, ST(1) + 0.4, t) * (1 - sstep(ST(2) - 0.1, ST(2) + 0.1, t));
    let press = 0; for (const p of T.press) press = Math.max(press, bump(t, p + 0.08, 0.07));
    const worry = sstep(ST(2), ST(2) + 0.2, t), shock = sstep(ST(3) + 0.15, ST(3) + 0.3, t);
    h.head.rotation.set(0.35 * worry * (1 - shock) - 0.1 * shock, 0, 0);
    h.eyes.forEach(e => e.scale.set(1 + 0.5 * shock, (1 - 0.65 * smile) * (1 + 0.6 * shock), 1));
    h.mouth.scale.set(1 + 0.9 * smile - 0.2 * shock, 0.5 + 0.4 * smile + 1.6 * shock, 0.4);
    h.inner.rotation.x = -0.12 * sstep(ST(5), ST(5) + 0.5, t) + 0.02 * sstep(ST(5), ST(9), t) * Math.sin(t * 40);
    rig.update(t, { press });
    // 猫
    const claw = sstep(T.claw, T.claw + 0.2, t) * (1 - sstep(ST(7) - 0.2, ST(7), t));
    const yawn = bump(t, T.yawn + 0.5, 0.35);
    cat.set(t, { claw, yawn, sit: sstep(ST(7) + 1.0, ST(7) + 1.3, t) });
    const sl = 0.45 * sstep(T.claw, T.claw + 0.7, t);
    scratches.forEach(({ m, z }) => { m.visible = t > T.claw && t < ST(11); m.scale.x = Math.max(0.001, sl); m.position.set(1.95 + sl / 2, 0.11, 2.1 + z); });
    // 光
    const dist = camAt(t, cam, bump(t, ST(9) + 0.3, 0.4) + bump(t, ST(12) + 0.4, 0.5) + 0.6 * bump(t, ST(15) + 0.5, 0.6));
    beacon.material.opacity = sstep(ST(9) + 0.5, ST(12), t) * (1 - sstep(T.quiet, T.end, t)) * 0.9;
    beacon.scale.setScalar(dist * 0.06);
    scene.fog.near = Math.max(200, dist * 2.5); scene.fog.far = Math.max(1500, dist * 12);
  }
  const samples = t => (t < ST(9) ? 8 : t < T.quiet ? 12 : 2);
  const bloom = t => 0.15 + 0.25 * sstep(T.dark, T.dark + 1, t);
  return { scene, cam, update, samples, bloom, anchors: { hero: rig.anchor } };
}

// ============ 場面2: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); const SKY = new THREE.Color(0xb9cfe2);
  scene.background = SKY; scene.fog = new THREE.Fog(SKY, 300, 2600);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [8, 14, 10], range: 8, env: 0.35 });
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 6000);
  const groundT = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#b9a87c'; g.fillRect(0, 0, w, h); const r = rng(2); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(120,100,70,${r() * 0.25})`; g.fillRect(r() * w, r() * h, 3, 3); } }, [600, 600]);
  const ground = mesh(new THREE.PlaneGeometry(12000, 12000), M(0xffffff, { map: groundT, roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const rig = makeHero(scene);
  rig.hero.eyes.forEach(e => e.scale.set(1, 0.45, 1)); rig.hero.mouth.scale.set(0.8, 0.35, 0.4);
  const cat = makeCat(); cat.g.position.set(1.7, 0, 1.7); cat.g.rotation.y = -0.6; scene.add(cat.g);
  // 紙パック
  const paperT = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#efe3c4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(150,120,80,.35)'; g.lineWidth = 6; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, 40 + i * 55); g.bezierCurveTo(w * 0.3, 20 + i * 55, w * 0.6, 70 + i * 55, w, 40 + i * 55); g.stroke(); }
    g.fillStyle = '#c9b48a'; g.fillRect(0, h * 0.68, w, 12);
    g.fillStyle = '#2f6b8a'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('紙パック', w * 0.25, h * 0.5);
  });
  const paperM = M(0xffffff, { map: paperT, roughness: 0.95 });
  const BAG = V3(0, 120, -430);
  const bag = mesh(new THREE.SphereGeometry(1, 64, 40), paperM, false); bag.scale.set(82, 120, 70); bag.position.copy(BAG); scene.add(bag);
  const plainPaper = M(0xefe3c4, { roughness: 0.95 });
  for (const [x, y, z, s] of [[-55, 60, -420, 50], [60, 80, -440, 45], [15, 195, -450, 45], [-35, 175, -420, 40]]) { const b = mesh(new THREE.SphereGeometry(1, 32, 20), plainPaper, false); b.scale.setScalar(s); b.position.set(x, y, z); scene.add(b); }
  // 本体から紙パックへ太くなる管
  const from = V3(-1.2, 0.5, -0.1), to = V3(0, 40, -360), nd = to.clone().sub(from), nl = nd.length();
  const neck = mesh(new THREE.CylinderGeometry(45, 0.3, nl, 40, 1, true), M(0xe8dbb8, { roughness: 0.95, side: THREE.DoubleSide }), false);
  neck.position.copy(from).add(to).multiplyScalar(0.5); neck.quaternion.setFromUnitVectors(V3(0, 1, 0), nd.normalize());
  // 山
  const mtM = M(0x6f8aa0, { roughness: 1 });
  for (const [x, z, h, r] of [[-230, -900, 110, 150], [240, -980, 95, 140], [-330, -1300, 80, 160]]) { const m = mesh(new THREE.ConeGeometry(r, h, 7), mtM, false); m.position.set(x, h / 2, z); scene.add(m); }
  const snow = M(0xf4f6f8);
  for (const [x, z, h, r] of [[-230, -900, 110, 150], [240, -980, 95, 140]]) { const c = mesh(new THREE.ConeGeometry(r * 0.3, h * 0.3, 7), snow, false); c.position.set(x, h * 0.85 + 0.5, z); scene.add(c); }
  const camAt = camRig([
    [T.end, [2.3, 6.0, 9.6], [0.2, 1.2, 0.8], 50, 0],
    [T.zoom, [-0.75, 2.5, 2.7], [-1.05, 0.8, 0.6], 50, 0.6],
    [T.reveal, [0.7, 1.25, 8.0], [0, 6.5, -20], 60, 1.1],
  ]);
  function update(t) {
    rig.update(t, { lampOn: t >= T.lamp && (t > T.lamp + 0.3 || Math.sin((t - T.lamp) * 40) > 0) ? 1 : 0 });
    cat.set(t, { sit: 1 });
    camAt(t, cam, 0);
  }
  return { scene, cam, update, samples: () => 2, bloom: () => 0.25, anchors: { hero: () => rig.hero.head.getWorldPosition(V3()).add(V3(1.25, 0.05, 0)) } };
}

const HEADER = '掃除機の吸う力が10秒ごとに2倍';
const STAMPS = TL.STAMPS.map(([n, text]) => [ST(n), text, 1.15]);

export default function ({ ui }) {
  const stage = createStage();
  const world = buildWorld(stage), end = buildEnd(stage);
  const pick = t => (t < T.end ? world : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, TL.FPS);
    ui.title(t, 'もしも掃除機の吸う力が<br><b>10秒ごとに2倍</b><br>になったら', { to: 1.75 });
    ui.header(t, HEADER);
    const n = TL.stepAt(t);
    if (n > 0 && t >= 1.6) ui.counter(t, { pill: '吸う力', num: TL.NUM[n - 1], unit: '倍', color: n >= 20 ? '#ffffff' : n >= 9 ? '#ff5a3c' : '#ffe033', popAt: Math.max(1.6, ST(n)) });
    const st = STAMPS.find(([ts, , d]) => t >= ts && t < ts + d);
    ui.el.stamp.style.fontSize = st && st[1].length > 9 ? '80px' : '';
    ui.stamp(t, STAMPS);
    ui.bubble(t, [[ST(3) + 0.2, ST(3) + 1.1, 'あっ'], [T.kirei[0], T.kirei[1], '…きれいになった']], sc.anchors.hero(), sc.cam, 0);
    ui.note(t, '紙パックがいっぱいです', T.note[0], T.note[1]);
    ui.flash(t, ST(9), { pre: 0.06, post: 0.3 });
    ui.fade(t, T.end, 0.3); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
