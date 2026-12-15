// 053 危険な恐竜4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '危険な恐竜4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const FOG = 0x7f9c6e;

// ============ シダの森 ============
let frondGeoC = null, frondTexC = null;
// シダの葉1枚：根元が原点、+y へ長さ 2、先へ行くほど +z へ反る
function frondGeo() {
  if (frondGeoC) return frondGeoC;
  const g = new THREE.PlaneGeometry(0.62, 2.0, 1, 12); g.translate(0, 1.0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, 0.24 * y * y); }
  g.computeVertexNormals(); return (frondGeoC = g);
}
function frondTex() {
  if (frondTexC) return frondTexC;
  frondTexC = canvasTex(128, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const s = i / n, y = h - 14 - s * (h - 24);
      const L = (w / 2 - 6) * (s < 0.25 ? 0.55 + 1.8 * s : 1 - (s - 0.25) / 0.75 * 0.88);
      for (const side of [-1, 1]) {
        g.save(); g.translate(w / 2, y); g.scale(side, 1); g.rotate(-0.45);
        g.fillStyle = i % 2 ? '#5f9a34' : '#548c2e'; g.beginPath(); g.ellipse(L / 2, 0, L / 2, 6.5, 0, 0, TAU); g.fill(); g.restore();
      }
    }
    g.strokeStyle = '#3e5f1f'; g.lineWidth = 5; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 4); g.stroke();
  });
  return frondTexC;
}
const groundTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#56642f'; g.fillRect(0, 0, w, h);
  const r = rng(7);
  for (let i = 0; i < 900; i++) { const c = ['#4a5a28', '#6b7a3a', '#5d4a2c', '#3f5224', '#738545'][i % 5]; g.fillStyle = c; g.globalAlpha = 0.5; g.beginPath(); g.arc(r() * w, r() * h, 4 + r() * 18, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
}, [24, 24]);
const barkTex = () => canvasTex(128, 512, (g, w, h) => {
  g.fillStyle = '#5a4128'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 18) { g.fillStyle = y % 36 ? '#4a3420' : '#6b4f33'; g.fillRect(0, y, w, 7); }
}, [2, 6]);

// 森を置く。keep(x,z) が true の所にはシダを置かない
function addForest(scene, { seed, area, n = 150, keep = () => false, trees = [], groundY = 0, ground = true, crowns = true }) {
  scene.background = new THREE.Color(FOG); scene.fog = new THREE.Fog(FOG, 22, 80);
  if (ground) { const gr = mesh(new THREE.PlaneGeometry(240, 240), M(0xffffff, { map: groundTex(), roughness: 0.95 }), false); gr.rotation.x = -Math.PI / 2; gr.position.y = groundY; scene.add(gr); }
  const r = rng(seed), list = [];
  const clump = (x, y, z, s, nf, t0, t1) => { for (let k = 0; k < nf; k++) list.push({ p: V3(x, y, z), yaw: k / nf * TAU + r() * 0.6, tilt: lerp(t0, t1, r()), s: s * (0.8 + 0.4 * r()), c: 0.75 + 0.45 * r() }); };
  for (let i = 0; i < n; i++) {
    const x = lerp(area[0], area[1], r()), z = lerp(area[2], area[3], r());
    if (keep(x, z)) continue;
    clump(x, groundY, z, 0.9 + 1.4 * r(), 9, 0.35, 1.15);
  }
  // 木生シダ：茶色の幹と、上に大きな葉の冠
  const bark = M(0xffffff, { map: barkTex(), roughness: 0.9 });
  for (const [x, z, h, rad] of trees) {
    const tr = mesh(new THREE.CylinderGeometry(rad * 0.8, rad, h, 16), bark); tr.position.set(x, groundY + h / 2, z); scene.add(tr);
    if (crowns) clump(x, groundY + h, z, 2.6, 14, 0.7, 1.45);
  }
  const im = new THREE.InstancedMesh(frondGeo(), new THREE.MeshStandardMaterial({ map: frondTex(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }), list.length);
  im.receiveShadow = true; im.frustumCulled = false;
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = V3(), cc = new THREE.Color();
  list.forEach((f, i) => { Q.setFromEuler(E.set(f.tilt, f.yaw, 0, 'YXZ')); Mx.compose(f.p, Q, S.set(f.s, f.s, f.s)); im.setMatrixAt(i, Mx); im.setColorAt(i, cc.setRGB(f.c, f.c, f.c * 0.9)); });
  scene.add(im);
  return im;
}
// 遠くの太い幹（画面の上の方を埋める）
function backTrunks(seed, n, x0, x1, z0, z1) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) out.push([lerp(x0, x1, r()), lerp(z0, z1, r()), 7 + 7 * r(), 0.35 + 0.35 * r()]);
  return out;
}

// ============ 恐竜 ============
// 背中が濃く、腹が明るく、背中に縦じま
function hideTex(dark, base, belly, stripes) {
  return canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, dark); gr.addColorStop(0.45, base); gr.addColorStop(0.7, base); gr.addColorStop(1, belly);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (stripes) { const r = rng(3); g.fillStyle = dark; g.globalAlpha = 0.55; for (let i = 0; i < 26; i++) { const x = (i / 26) * w + r() * 8; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 10, 0); g.lineTo(x + 4 + r() * 6, h * (0.35 + 0.15 * r())); g.closePath(); g.fill(); } g.globalAlpha = 1; }
  });
}
// 胴・首・頭・あご・腕・脚・しっぽを持つ獣脚類。足元が原点、+z 向き。腰の高さは約 1.15
function makeDino(o) {
  const { dark, base, belly, headL, headH, headW, neckL = 0.55, neckR = 0.24, armL = 0.3, tailL = 2.3, tailR = 0.4, thighR = 0.27, bodyR = [0.42, 0.5, 0.85], legS = 1, stripes = true, snoutCrest = false } = o;
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const skinM = M(base, { roughness: 0.75 }), darkM = M(dark, { roughness: 0.75 }), bellyM = M(belly, { roughness: 0.75 });
  const bodyM = M(0xffffff, { map: hideTex('#' + new THREE.Color(dark).getHexString(), '#' + new THREE.Color(base).getHexString(), '#' + new THREE.Color(belly).getHexString(), stripes), roughness: 0.75 });
  const body = mesh(new THREE.SphereGeometry(1, 40, 28), bodyM); body.scale.set(...bodyR); body.position.set(0, 1.25, 0.2); body.rotation.x = -0.12; root.add(body);
  // しっぽ：8つの節をつなぐ
  const tail = []; let parent = root;
  for (let i = 0; i < 8; i++) {
    const len = tailL / 8, r0 = lerp(tailR, 0.035, i / 8), r1 = lerp(tailR, 0.035, (i + 1) / 8);
    const seg = new THREE.Group(); seg.position.copy(i === 0 ? V3(0, 1.3, -0.45) : V3(0, 0, -len)); parent.add(seg);
    seg.add(mesh(new THREE.CylinderGeometry(r0, r1, len, 20).translate(0, -len / 2, 0).rotateX(Math.PI / 2), i % 2 ? skinM : darkM));
    seg.add(mesh(new THREE.SphereGeometry(r0, 20, 14), skinM));
    tail.push(seg); parent = seg;
  }
  // 首と頭
  const neck = new THREE.Group(); neck.position.set(0, 1.45, 0.75); root.add(neck);
  neck.add(mesh(new THREE.CylinderGeometry(neckR * 0.85, neckR, neckL, 20).translate(0, neckL / 2, 0), skinM));
  neck.add(mesh(new THREE.SphereGeometry(neckR, 20, 14), skinM));
  const head = new THREE.Group(); head.position.set(0, neckL, 0); neck.add(head);
  const skull = mesh(new RoundedBoxGeometry(headW, headH, headL, 4, Math.min(headW, headH) * 0.3), skinM); skull.position.set(0, headH * 0.15, headL / 2 - 0.1); head.add(skull);
  const top = mesh(new RoundedBoxGeometry(headW * 1.02, headH * 0.35, headL * 0.7, 3, headH * 0.12), darkM); top.position.set(0, headH * 0.5, headL * 0.32); head.add(top);
  const jaw = new THREE.Group(); jaw.position.set(0, -headH * 0.22, 0); head.add(jaw);
  const jm = mesh(new RoundedBoxGeometry(headW * 0.86, headH * 0.34, headL * 0.92, 3, headH * 0.1), bellyM); jm.position.set(0, -headH * 0.1, headL * 0.44); jaw.add(jm);
  const red = M(0x8a1f24, { roughness: 0.5 });
  const palate = mesh(new THREE.BoxGeometry(headW * 0.78, 0.02, headL * 0.82), red, false); palate.position.set(0, headH * 0.15 - headH * 0.5 - 0.005, headL * 0.48); head.add(palate);
  const tongue = mesh(new THREE.BoxGeometry(headW * 0.66, 0.03, headL * 0.78), red, false); tongue.position.set(0, -headH * 0.1 + headH * 0.17, headL * 0.44); jaw.add(tongue);
  const toothM = M(0xf4efe0, { roughness: 0.4 }), th = headH * 0.22;
  for (const sx of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = lerp(headL * 0.25, headL * 0.88, i / 6);
    const up = mesh(new THREE.ConeGeometry(th * 0.28, th, 6).rotateX(Math.PI), toothM, false); up.position.set(sx * headW * 0.38, headH * 0.15 - headH * 0.5 - th * 0.45, z); head.add(up);
    const dn = mesh(new THREE.ConeGeometry(th * 0.24, th * 0.8, 6), toothM, false); dn.position.set(sx * headW * 0.33, -headH * 0.1 + headH * 0.17 + th * 0.35, z - 0.02); jaw.add(dn);
  }
  const eyeM = M(0xf2c230, { roughness: 0.2 }), pupM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  for (const sx of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(headH * 0.13, 16, 12), eyeM, false); e.position.set(sx * headW * 0.47, headH * 0.38, headL * 0.18); head.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(headH * 0.07, 12, 8), pupM); p.scale.set(0.6, 1.3, 0.6); p.position.set(sx * (headW * 0.47 + headH * 0.08), headH * 0.38, headL * 0.19); head.add(p);
    const brow = mesh(new RoundedBoxGeometry(headW * 0.22, headH * 0.1, headH * 0.4, 2, headH * 0.04), darkM); brow.position.set(sx * headW * 0.42, headH * 0.52, headL * 0.18); head.add(brow);
    const nos = new THREE.Mesh(new THREE.SphereGeometry(headH * 0.05, 10, 8), pupM); nos.position.set(sx * headW * 0.2, headH * 0.42, headL * 0.86); head.add(nos);
  }
  if (snoutCrest) { const cr = mesh(new RoundedBoxGeometry(headW * 0.25, headH * 0.5, headL * 0.3, 2, headH * 0.08), darkM); cr.position.set(0, headH * 0.55, headL * 0.45); head.add(cr); }
  const tip = new THREE.Object3D(); tip.position.set(0, -headH * 0.1, headL * 0.85); head.add(tip);
  // 腕
  const arms = [-1, 1].map(sx => {
    const p = new THREE.Group(); p.position.set(sx * bodyR[0] * 0.72, 1.12, 0.78); root.add(p);
    const a = mesh(new THREE.CapsuleGeometry(0.07 * legS, armL * 0.5, 6, 10), skinM); a.position.y = -armL * 0.25; p.add(a);
    const f = new THREE.Group(); f.position.y = -armL * 0.5; f.rotation.x = -1.0; p.add(f);
    const fm = mesh(new THREE.CapsuleGeometry(0.055 * legS, armL * 0.45, 6, 10), skinM); fm.position.y = -armL * 0.22; f.add(fm);
    for (const dx of [-0.03, 0.03]) { const c = mesh(new THREE.ConeGeometry(0.02 * legS, 0.09 * legS, 6), M(0x2b2620), false); c.position.set(dx * legS, -armL * 0.5, 0.02); c.rotation.x = Math.PI * 0.85; f.add(c); }
    return { p, f };
  });
  // 脚：腰→ひざ→足首→つま先
  const legs = [-1, 1].map(sx => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.34 * Math.max(1, bodyR[0] / 0.42), 1.15, 0.05); root.add(hip);
    const thigh = mesh(new THREE.SphereGeometry(1, 24, 16), skinM); thigh.scale.set(thighR * 0.8, 0.38, thighR * 1.1); thigh.position.y = -0.22; hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.55; hip.add(knee);
    const shin = mesh(new THREE.CylinderGeometry(0.11 * legS, 0.07 * legS, 0.5, 14).translate(0, -0.25, 0), skinM); knee.add(shin);
    const ankle = new THREE.Group(); ankle.position.y = -0.5; knee.add(ankle);
    const meta = mesh(new THREE.CylinderGeometry(0.07 * legS, 0.055 * legS, 0.27, 12).translate(0, -0.135, 0), darkM); ankle.add(meta);
    const toes = new THREE.Group(); toes.position.y = -0.27; ankle.add(toes);
    for (const a of [-0.45, 0, 0.45]) { const tt = mesh(new THREE.CylinderGeometry(0.045 * legS, 0.03 * legS, 0.26 * legS, 8).translate(0, 0.13 * legS, 0).rotateX(Math.PI / 2), darkM); tt.rotation.y = a; tt.position.y = -0.03; toes.add(tt); }
    toes.add(mesh(new THREE.SphereGeometry(0.075 * legS, 12, 8), darkM));
    return { hip, knee, ankle, toes };
  });
  return { g, root, body, neck, head, jaw, tail, arms, legs, tip, skinM, darkM };
}
function legSet(L, h, k, a) { L.hip.rotation.x = h; L.knee.rotation.x = k; L.ankle.rotation.x = a; L.toes.rotation.x = -(h + k + a); }
const stand = D => D.legs.forEach(L => legSet(L, -0.6, 1.2, -0.9));
function gait(D, ph, amp = 1) {
  D.legs.forEach((L, s) => { const p = ph + s * Math.PI, sw = Math.sin(p), lift = Math.max(0, Math.cos(p)); legSet(L, -0.6 - 0.55 * sw * amp, 1.2 + 0.9 * lift * amp, -0.9 - 0.45 * lift * amp); });
  D.root.position.y = 0.05 * amp * Math.abs(Math.cos(ph));
}
function tailSway(D, t, a = 0.08, f = 0.6, droop = -0.04) { D.tail.forEach((s, i) => { s.rotation.y = a * Math.sin(TAU * f * t - i * 0.5); s.rotation.x = i === 0 ? 0.12 : droop; }); }
function armsRest(D, wob = 0) { D.arms.forEach((A, i) => { A.p.rotation.x = -0.5 + wob * (i ? 1 : -1); A.p.rotation.z = (i ? -1 : 1) * 0.15; }); }

// 小さな羽を体の面に生やす（向き dir を後ろへ寝かせる）
function fluff(parent, n, seed, at, size, cols) {
  const r = rng(seed), im = new THREE.InstancedMesh(new THREE.ConeGeometry(size * 0.35, size, 5), M(0xffffff, { roughness: 0.9 }), n);
  im.castShadow = true; im.frustumCulled = false;
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), cc = new THREE.Color(), up = V3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const { p, n: nn } = at(r), axis = nn.clone().multiplyScalar(0.55).add(V3(0, 0.15, -1)).normalize();
    Q.setFromUnitVectors(up, axis); const s = 0.7 + 0.6 * r(); Mx.compose(p.clone().addScaledVector(axis, size * 0.3), Q, V3(s, s, s)); im.setMatrixAt(i, Mx);
    im.setColorAt(i, cc.setHex(cols[Math.floor(r() * cols.length)]));
  }
  parent.add(im); return im;
}
function makeRaptor() {
  const D = makeDino({ dark: 0x5a3a22, base: 0x9a6a3c, belly: 0xe8d6b8, headL: 0.62, headH: 0.24, headW: 0.22, neckL: 0.55, neckR: 0.13, armL: 0.62, tailL: 2.1, tailR: 0.26, thighR: 0.2, bodyR: [0.3, 0.36, 0.7], legS: 0.75 });
  const cols = [0x7a4a26, 0x9a5f2e, 0xb8793d, 0x5e3a1f, 0xd9b48a];
  // 胴：楕円体の上半分と横
  fluff(D.root, 260, 11, r => { const u = r() * TAU, v = Math.acos(lerp(-0.35, 1, r())); const n = V3(Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)); return { p: V3(n.x * 0.3, 1.25 + n.y * 0.36, 0.2 + n.z * 0.7), n }; }, 0.2, cols);
  fluff(D.neck, 60, 12, r => { const u = r() * TAU; const n = V3(Math.cos(u), 0, Math.sin(u)); return { p: V3(n.x * 0.13, r() * 0.5, n.z * 0.13), n: V3(n.x, 0.3, n.z) }; }, 0.15, cols);
  // 頭のとさか
  for (let i = 0; i < 5; i++) { const c = mesh(new THREE.ConeGeometry(0.03, 0.2, 5), M(0xc0602a)); c.position.set(0, 0.2, 0.05 - i * 0.05); c.rotation.x = -0.9 - i * 0.12; D.head.add(c); }
  // 腕の風切り羽
  D.arms.forEach(A => { for (let i = 0; i < 6; i++) { const f = mesh(new THREE.BoxGeometry(0.03, 0.34, 0.08), M(i % 2 ? 0x6b4325 : 0xe8d6b8)); f.position.set(0, -0.15 - i * 0.05, -0.06); f.rotation.x = 0.5 + i * 0.07; A.f.add(f); } });
  // しっぽの先の羽
  D.tail.forEach((s, i) => { if (i < 3) return; for (const sx of [-1, 1]) for (let k = 0; k < 2; k++) { const f = mesh(new THREE.BoxGeometry(0.02, 0.05, 0.3), M(k ? 0xe8d6b8 : 0x6b4325)); f.position.set(sx * 0.06, 0.02, -0.1 - k * 0.1); f.rotation.y = sx * (0.4 + i * 0.08); s.add(f); } });
  return D;
}
function makeRex() {
  return makeDino({ dark: 0x3e3a26, base: 0x6f6239, belly: 0xc7b48a, headL: 1.05, headH: 0.5, headW: 0.5, neckL: 0.4, neckR: 0.3, armL: 0.32, tailL: 2.5, tailR: 0.44, thighR: 0.34, bodyR: [0.48, 0.56, 0.95], legS: 1.25 });
}
function makeSpino() {
  const D = makeDino({ dark: 0x2e3a30, base: 0x55654a, belly: 0xc8c09a, headL: 1.2, headH: 0.3, headW: 0.28, neckL: 0.7, neckR: 0.22, armL: 0.6, tailL: 2.6, tailR: 0.38, bodyR: [0.45, 0.5, 1.05], snoutCrest: true });
  // 背中の帆
  const z0 = -0.85, z1 = 1.0, hh = 1.35, sh = new THREE.Shape(); sh.moveTo(z0, 0);
  for (let i = 0; i <= 24; i++) { const k = i / 24, z = lerp(z0, z1, k); sh.lineTo(z, hh * Math.pow(Math.sin(Math.PI * k), 0.8) * (1 + 0.04 * Math.sin(i * 2.2))); }
  sh.lineTo(z1, 0);
  const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); sg.translate(0, 0, -0.025); sg.rotateY(-Math.PI / 2);
  const st = canvasTex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, h, 0, 0); gr.addColorStop(0, '#6a3a24'); gr.addColorStop(0.6, '#c2552e'); gr.addColorStop(1, '#f0a050'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a2416'; g.lineWidth = 4; for (let x = 6; x < w; x += 16) { g.beginPath(); g.moveTo(x, h); g.lineTo(x, 0); g.stroke(); } });
  st.repeat.set(1 / (z1 - z0), 1 / hh); st.offset.set(-z0 / (z1 - z0), 0);
  const sail = mesh(sg, M(0xffffff, { map: st, roughness: 0.7, side: THREE.DoubleSide })); sail.position.set(0, 1.62, 0.15); D.root.add(sail);
  return D;
}
// 魚：+z 向き
function makeFish() {
  const g = new THREE.Group(), m = M(0x9fb6c6, { roughness: 0.25, metalness: 0.5 });
  const b = mesh(new THREE.SphereGeometry(1, 20, 14), m); b.scale.set(0.07, 0.12, 0.3); g.add(b);
  const tail = mesh(new THREE.ConeGeometry(0.1, 0.16, 4).rotateX(-Math.PI / 2), m); tail.scale.set(0.3, 1, 1); tail.position.z = -0.34; g.add(tail);
  const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(0.06, 0.03, 0.18); g.add(e);
  return g;
}

// ============ ①ティラノサウルス（題名も同じ森） ============
function buildRex(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.55, sun: 1.6, pos: [10, 20, 12], range: 16, env: 0.3 });
  addForest(scene, { seed: 101, area: [-30, 30, -40, 18], n: 260, keep: (x, z) => Math.hypot(x, z - 1) < 8, trees: [...backTrunks(5, 14, -30, 30, -45, -14), [-9, -6, 13, 0.5], [10, -9, 15, 0.55]] });
  const D = makeRex(); D.g.scale.setScalar(5); D.g.rotation.y = 1.05; D.g.position.set(-3.5, 0, -1); scene.add(D.g); stand(D);
  const R = TL.REX;
  function update(t) {
    const open = sstep(R.open0, R.open1, t) * (1 - sstep(R.close0, R.close1, t));
    const breath = 0.02 * Math.sin(TAU * 0.5 * t);
    D.body.scale.set(0.48 * (1 + breath), 0.56 * (1 + breath), 0.95);
    D.neck.rotation.x = 0.55 + 0.35 * open - 0.15 * sstep(R.look, CUT.s2, t);
    D.head.rotation.x = -0.55 - 0.45 * open + 0.12 * sstep(R.look, CUT.s2, t) + 0.03 * open * Math.sin(TAU * 11 * t);
    D.head.rotation.y = (1 - sstep(1.4, 2.3, t)) * 0.35 * Math.sin(TAU * 0.4 * t) + 0.04 * open * Math.sin(TAU * 7 * t);
    D.jaw.rotation.x = 0.06 + 0.95 * open;
    D.root.rotation.x = 0.1 * open;
    armsRest(D, 0.15 * open * Math.sin(TAU * 5 * t));
    tailSway(D, t, 0.07 + 0.08 * open, 0.5);
    // カメラ：下から見上げ、ゆっくり寄る。ほえる間はゆれる
    const k = sstep(0, CUT.s2, t), sh = 0.12 * open;
    cam.position.set(lerp(3.5, 2.8, k) + sh * Math.sin(t * 61), lerp(3.0, 3.4, k) + sh * Math.sin(t * 53 + 1), lerp(26, 22, k));
    cam.lookAt(0.8, 7.8, 0);
  }
  return { scene, cam, update, samples: t => (t > R.open0 && t < R.close1 ? 16 : 8), bloom: () => 0.2 };
}

// ============ ②ヴェロキラプトル ============
function buildRaptor(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.55, sun: 1.6, pos: [6, 14, 9], range: 9, env: 0.3 });
  addForest(scene, { seed: 202, area: [-25, 25, -35, 12], n: 280, keep: (x, z) => (Math.abs(x + 0.5) < 3.4 && z > -3 && z < 16) || (z > -14 && z < 2 && Math.abs(x - lerp(-0.85, -4.5, (1.1 - z) / 12.1)) < 1.6), trees: [...backTrunks(9, 16, -25, 25, -40, -10), [-4.5, -5, 12, 0.45], [5, -4, 12, 0.5]] });
  const man = makeFigure({ shirt: 0x2f7df6, standing: true }); man.g.position.set(0.55, 0, 0); man.g.rotation.y = -0.25; scene.add(man.g);
  const D = makeRaptor(); D.g.scale.setScalar(0.42); scene.add(D.g);
  const R = TL.RAP, A = V3(-4.5, 0, -11), B = V3(-0.85, 0, 1.1), yawRun = Math.atan2(B.x - A.x, B.z - A.z), dist = A.distanceTo(B);
  function update(t) {
    const k = clamp((t - R.run0) / (R.run1 - R.run0)), e = 1 - (1 - k) * (1 - k); // だんだん遅く
    D.g.position.lerpVectors(A, B, e);
    const turn = sstep(R.run1, R.turn1, t);
    D.g.rotation.y = lerp(yawRun, 0.75, turn);
    const run = 1 - sstep(R.run1 - 0.25, R.run1 + 0.1, t);
    gait(D, dist * e / 0.32 * Math.PI, run);
    if (run < 0.01) stand(D);
    tailSway(D, t, 0.1, 1.2, 0.0);
    D.tail.forEach(s => { s.rotation.x = 0.02; });
    D.root.rotation.x = 0.25 * run;
    armsRest(D);
    // 止まってから人を見上げ、首をかしげる。鳴くときに口を開ける
    const look = sstep(R.run1, R.turn1, t);
    D.neck.rotation.x = 0.7 + 0.3 * run - 0.45 * look;
    D.head.rotation.x = -0.7 - 0.35 * look;
    D.head.rotation.z = 0.35 * look * Math.sin(TAU * 0.35 * (t - R.turn1)) * sstep(R.turn1, R.turn1 + 0.6, t);
    D.jaw.rotation.x = 0.04 + 0.6 * bump(t, R.chirp + 0.1, 0.12);
    // 人：足元を見下ろす
    const see = sstep(R.run1 - 0.4, R.run1 + 0.3, t);
    man.head.rotation.x = 0.1 + 0.45 * see; man.head.rotation.y = -0.45 * see;
    man.eyes.forEach(ey => ey.scale.setScalar(1 + 0.6 * see)); man.mouth.scale.set(1, 0.5 + 1.3 * see, 0.4);
    man.armR.rotation.z = 0.1; man.armL.rotation.z = -0.1 - 0.4 * see; man.armL.rotation.x = -0.3 * see;
    const c = sstep(R.run0, CUT.s3, t);
    const c2 = sstep(R.turn1, CUT.s3 - 0.4, t);
    cam.position.set(lerp(lerp(-0.6, -0.5, c), -1.0, c2), lerp(1.3, 0.75, c2), lerp(lerp(9.6, 8.8, c), 4.6, c2));
    cam.lookAt(lerp(-0.2, -0.7, c2), lerp(1.25, 0.95, c2), lerp(0, 0.6, c2));
  }
  return { scene, cam, update, samples: t => (t < R.run1 ? 16 : 8), bloom: () => 0.2 };
}

// ============ ③スピノサウルス ============
function rippleTex() {
  const t = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#2f5d5a'; g.fillRect(0, 0, w, h); const r = rng(31);
    for (let i = 0; i < 140; i++) { g.strokeStyle = i % 3 ? 'rgba(150,200,190,.35)' : 'rgba(20,50,45,.4)'; g.lineWidth = 2; const x = r() * w, y = r() * h, L = 12 + r() * 30; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + L / 2, y - 3, x + L, y); g.stroke(); }
  }, [14, 6]);
  return t;
}
function buildSpino(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [10, 22, 14], range: 18, env: 0.35 });
  // 川は x 方向に流れる。岸は z>6 と z<-9
  addForest(scene, { seed: 303, area: [-40, 40, -45, 22], n: 320, keep: (x, z) => z > -9.5 && z < 7.5, trees: [...backTrunks(13, 18, -40, 40, -45, -14)], groundY: 0.35, ground: false });
  const bankM = M(0xffffff, { map: groundTex(), roughness: 0.95 });
  for (const [z, d] of [[7 + 60, 120], [-9 - 60, 120]]) { const b = mesh(new THREE.BoxGeometry(240, 1, d), bankM, false); b.position.set(0, -0.15, z); scene.add(b); }
  const bed = mesh(new THREE.PlaneGeometry(240, 30), M(0x2a3a2a), false); bed.rotation.x = -Math.PI / 2; bed.position.y = -14; scene.add(bed);
  const rt = rippleTex();
  const water = mesh(new THREE.PlaneGeometry(240, 18), new THREE.MeshStandardMaterial({ map: rt, color: 0xffffff, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88 }), false);
  water.rotation.x = -Math.PI / 2; water.position.set(0, 0, -1); scene.add(water);
  const S = 4.2, D = makeSpino(); D.g.scale.setScalar(S); D.g.rotation.y = 1.7; D.g.position.set(-5.5, -14, -2.5); scene.add(D.g); stand(D);
  const fish = makeFish(); fish.scale.setScalar(S); scene.add(fish);
  const held = makeFish(); held.position.set(0, -0.05, 0.92); held.rotation.y = Math.PI / 2; held.userData.s = 1.7; D.head.add(held);
  // 水しぶき：白い粒と広がる輪
  const N = 60, r = rng(53), drops = [];
  const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe8f4f4, roughness: 0.2 }), N * 2); dm.frustumCulled = false; scene.add(dm);
  for (let i = 0; i < N * 2; i++) { const a = r() * TAU; drops.push({ a, v: 0.8 + 1.6 * r(), up: 4 + 5 * r(), s: 0.6 + 0.8 * r() }); }
  const rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 64), new THREE.MeshBasicMaterial({ color: 0xdff0ee, transparent: true, opacity: 0, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; scene.add(m); return m; });
  const P = TL.SPI;
  // 頭の向き（魚を待つ前と、くわえたあと）
  function pose(t) {
    const rise = sstep(P.rise0, P.rise1, t);
    D.g.position.y = lerp(-14, -5.55, rise) + 0.12 * Math.sin(TAU * 0.4 * t) * rise;
    const lunge = bump(t, P.snap - 0.1, 0.25), hold = sstep(P.snap, P.snap + 0.4, t);
    D.neck.rotation.x = lerp(0.2, 0.75, rise) + 0.25 * lunge - 0.25 * hold;
    D.head.rotation.x = lerp(0.1, -0.5, rise) + 0.0 * lunge - 0.25 * hold;
    D.head.rotation.y = 0.15 * Math.sin(TAU * 0.5 * t) * (1 - hold);
    const open = sstep(P.jump, P.jump + 0.3, t) * (1 - sstep(P.snap - 0.05, P.snap, t));
    D.jaw.rotation.x = 0.05 + 0.75 * open + 0.06 * hold;
    tailSway(D, t, 0.12, 0.4); armsRest(D);
  }
  // 魚が跳んでくわえられる場所（くわえる瞬間の口の先）
  pose(P.snap); D.g.updateMatrixWorld(true); const catchAt = D.tip.getWorldPosition(V3()); const jumpFrom = catchAt.clone().add(V3(2.2, 0, 1.0)); jumpFrom.y = 0;
  function update(t) {
    pose(t);
    // 跳ぶ魚：0.5秒で水面から口の先へ
    const fk = (t - P.jump) / (P.snap - P.jump), inAir = fk > 0 && t < P.snap;
    fish.visible = true; fish.scale.setScalar(inAir ? S : 0);
    if (inAir) { fish.position.lerpVectors(jumpFrom, catchAt, fk); fish.position.y = lerp(0, catchAt.y, fk) + 3.5 * Math.sin(Math.PI * fk) * (1 - fk); fish.rotation.set(-1.2 + 1.2 * fk, -1.0, 0.6 * Math.sin(TAU * 6 * t)); }
    held.scale.setScalar(t >= P.snap ? held.userData.s : 0); held.rotation.z = 0.0; held.rotation.x = 0.35 * Math.sin(TAU * 4 * t);
    // しぶき（浮かび上がるとき、魚が跳ぶとき）
    const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), PP = V3(), SS = V3();
    const bursts = [[P.rise0 + 0.3, V3(-1.5, 0, -1.0), 2.2], [P.jump, jumpFrom, 1.0]];
    for (let i = 0; i < N * 2; i++) {
      const [t0, c, sc] = bursts[i < N ? 0 : 1], d = drops[i], tau = t - t0;
      if (tau < 0 || tau > 1.4) { dm.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      const y = d.up * sc * tau - 9.8 * tau * tau; if (y < 0 && tau > 0.2) { dm.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      PP.set(c.x + Math.cos(d.a) * d.v * sc * tau, Math.max(0, y), c.z + Math.sin(d.a) * d.v * sc * tau); SS.setScalar(d.s * sc); Mx.compose(PP, Q, SS); dm.setMatrixAt(i, Mx);
    }
    dm.instanceMatrix.needsUpdate = true;
    bursts.forEach(([t0, c, sc], i) => { const tau = t - t0, m = rings[i]; m.position.x = c.x; m.position.z = c.z; m.scale.setScalar(Math.max(0.01, (1 + 5 * Math.max(0, tau)) * sc)); m.material.opacity = tau > 0 ? 0.8 * Math.max(0, 1 - tau / 1.5) : 0; });
    rt.offset.set(t * 0.05, 0);
    const k = sstep(CUT.s3, CUT.s4, t);
    cam.position.set(lerp(3.2, 2.6, k), lerp(3.4, 3.8, k), lerp(21, 18.5, k)); cam.lookAt(-1.2, 3.6, -2);
  }
  return { scene, cam, update, samples: t => (t > P.jump - 0.1 && t < P.snap + 0.3 ? 16 : 8), bloom: () => 0.2 };
}

// ============ ④着ぐるみ ============
function makeSuit() {
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean);
  const gm = new THREE.MeshPhysicalMaterial({ color: 0x6f9a2c, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const bm = new THREE.MeshPhysicalMaterial({ color: 0xc4b86e, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 });
  const body = new THREE.Group(); body.position.y = 2.1; lean.add(body);
  const bmesh = mesh(new THREE.SphereGeometry(1, 40, 30), gm); bmesh.scale.set(1.05, 1.25, 1.0); body.add(bmesh);
  const belly = mesh(new THREE.SphereGeometry(1, 32, 24), bm); belly.scale.set(0.78, 0.95, 0.4); belly.position.set(0, -0.15, 0.68); body.add(belly);
  // 縫い目
  const seam = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.012, 6, 64), M(0x3d5a18)); seam.scale.set(1.05, 1.25, 1); seam.rotation.y = Math.PI / 2; body.add(seam);
  // 首と頭
  const neck = new THREE.Group(); neck.position.set(0, 0.95, 0.25); body.add(neck);
  neck.add(mesh(new THREE.CapsuleGeometry(0.5, 0.7, 8, 20).translate(0, 0.5, 0), gm));
  const head = new THREE.Group(); head.position.set(0, 1.15, 0.2); neck.add(head);
  const skull = mesh(new RoundedBoxGeometry(0.95, 0.75, 1.4, 5, 0.3), gm); skull.position.set(0, 0.1, 0.45); head.add(skull);
  const jaw = mesh(new RoundedBoxGeometry(0.85, 0.25, 1.2, 4, 0.11), bm); jaw.position.set(0, -0.36, 0.45); head.add(jaw);
  const mouthLine = mesh(new THREE.BoxGeometry(0.86, 0.06, 1.2), M(0x8a1f24), false); mouthLine.position.set(0, -0.24, 0.47); head.add(mouthLine);
  const felt = M(0xffffff, { roughness: 0.9 });
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) { const tt = mesh(new THREE.ConeGeometry(0.06, 0.14, 8).rotateX(Math.PI), felt, false); tt.position.set(sx * 0.4, -0.25, 0.25 + i * 0.2); head.add(tt); }
  for (const sx of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.17, 20, 14), felt); e.position.set(sx * 0.4, 0.38, 0.35); head.add(e);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); p.position.set(sx * 0.47, 0.42, 0.47); head.add(p);
  }
  // 顔の窓：首の付け根の前。中に人の顔
  const face = new THREE.Group(); face.position.set(0, 0.98, 0.66); body.add(face);
  face.add(mesh(new THREE.SphereGeometry(0.36, 28, 20), M(0xffd9b3, { roughness: 0.7 })));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyes = [-0.13, 0.13].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), eyeM); e.position.set(x, 0.06, 0.33); face.add(e); return e; });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshBasicMaterial({ color: 0x7a2b2b })); mouth.position.set(0, -0.12, 0.33); face.add(mouth);
  const hair = mesh(new THREE.SphereGeometry(0.37, 24, 12, 0, TAU, 0, Math.PI * 0.42), M(0x2a1d14)); hair.rotation.x = -0.25; face.add(hair);
  const frame = mesh(new THREE.TorusGeometry(0.42, 0.05, 10, 40), M(0x222222, { roughness: 0.5 })); frame.position.set(0, 0, 0.36); face.add(frame);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40), new THREE.MeshPhysicalMaterial({ color: 0x334455, transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1 })); glass.position.set(0, 0, 0.4); face.add(glass);
  // 短い腕
  const arms = [-1, 1].map(sx => { const p = new THREE.Group(); p.position.set(sx * 0.62, 0.4, 0.72); body.add(p); const a = mesh(new THREE.CapsuleGeometry(0.12, 0.25, 6, 12).translate(0, -0.2, 0), gm); p.add(a); const c = mesh(new THREE.ConeGeometry(0.05, 0.12, 8), felt, false); c.position.set(0, -0.45, 0.05); c.rotation.x = Math.PI; p.add(c); return p; });
  // ファンの小さな箱（右の腰）
  const fan = new THREE.Group(); fan.position.set(0.88, -0.6, 0.35); fan.rotation.y = Math.PI / 2 - 0.75; body.add(fan);
  fan.add(mesh(new RoundedBoxGeometry(0.42, 0.42, 0.2, 3, 0.04), M(0x1c1c1c, { roughness: 0.5 })));
  const blades = new THREE.Group(); blades.position.z = 0.11; fan.add(blades);
  for (let i = 0; i < 5; i++) { const b = mesh(new THREE.BoxGeometry(0.06, 0.16, 0.01).translate(0, 0.08, 0), M(0x777777), false); b.rotation.z = i / 5 * TAU; blades.add(b); }
  const grill = mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 32), M(0x999999, { metalness: 0.8, roughness: 0.3 }), false); grill.position.z = 0.12; fan.add(grill);
  // しっぽ
  const tail = []; let parent = body;
  for (let i = 0; i < 5; i++) { const len = 0.5, r0 = lerp(0.6, 0.12, i / 5), r1 = lerp(0.6, 0.12, (i + 1) / 5); const s = new THREE.Group(); s.position.copy(i === 0 ? V3(0, -0.6, -0.7) : V3(0, 0, -len)); parent.add(s); s.add(mesh(new THREE.CylinderGeometry(r0, r1, len, 20).translate(0, -len / 2, 0).rotateX(Math.PI / 2), gm)); s.add(mesh(new THREE.SphereGeometry(r0, 20, 12), gm)); tail.push(s); parent = s; }
  // 脚：着ぐるみのふともも、その下は人のジーンズとスニーカー
  const jeans = M(0x2d4a7a, { roughness: 0.85 }), shoeW = M(0xf4f4f4, { roughness: 0.6 }), shoeC = M(0xe5484d, { roughness: 0.5 });
  const legs = [-1, 1].map(sx => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.42, 1.2, 0); lean.add(hip);
    const th = mesh(new THREE.SphereGeometry(1, 24, 18), gm); th.scale.set(0.38, 0.45, 0.4); th.position.y = -0.18; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.55; hip.add(knee);
    knee.add(mesh(new THREE.CapsuleGeometry(0.13, 0.35, 6, 12).translate(0, -0.25, 0), jeans));
    const shoe = new THREE.Group(); shoe.position.y = -0.58; knee.add(shoe);
    const sole = mesh(new RoundedBoxGeometry(0.34, 0.1, 0.6, 2, 0.04), shoeW); sole.position.set(0, -0.02, 0.1); shoe.add(sole);
    const up = mesh(new RoundedBoxGeometry(0.3, 0.2, 0.5, 3, 0.08), shoeW); up.position.set(0, 0.12, 0.06); shoe.add(up);
    const st = mesh(new THREE.BoxGeometry(0.31, 0.05, 0.3), shoeC, false); st.position.set(0, 0.1, 0.02); st.rotation.x = 0.4; shoe.add(st);
    const lace = mesh(new THREE.BoxGeometry(0.14, 0.03, 0.2), M(0xe5484d), false); lace.position.set(0, 0.22, 0.18); shoe.add(lace);
    return { hip, knee, shoe };
  });
  return { g, lean, body, bmesh, neck, head, face, eyes, mouth, arms, legs, tail, blades };
}
function buildSuit(stage) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 300);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [8, 16, 12], range: 12, env: 0.45 });
  addForest(scene, { seed: 404, area: [-30, 30, -40, 14], n: 280, keep: (x, z) => (Math.abs(x) < 6.5 && z > -9 && z < 7) , trees: [...backTrunks(17, 16, -30, 30, -45, -14), [-6, -8, 13, 0.5], [7.5, -10, 14, 0.5]] });
  const U = makeSuit(); scene.add(U.g);
  const D = makeRaptor(); D.g.scale.setScalar(0.42); scene.add(D.g);
  const P = TL.SUIT, A = V3(1.0, 0, -9), B = V3(0.3, 0, -1.2), yaw = Math.atan2(B.x - A.x, B.z - A.z);
  function update(t) {
    // 走る→つまずく→あおむけに倒れる
    const k = clamp((t - P.run0) / (P.trip + 0.2 - P.run0));
    U.g.position.lerpVectors(A, B, k); U.g.rotation.y = yaw;
    const ft = clamp((t - P.trip) / (P.land - P.trip)), fall = ft * ft;
    const bounce = t > P.land ? 0.18 * Math.exp(-(t - P.land) * 4) * Math.abs(Math.sin((t - P.land) * 11)) : 0;
    const ang = -1.12 * fall + bounce;
    U.lean.rotation.x = ang; U.lean.position.y = 0.9 * Math.sin(-ang); U.lean.position.z = -0.3 * fall;
    const ph = TAU * 2.6 * (t - P.run0), running = t < P.trip;
    // ぷるぷる：いつも小さく、倒れた直後は大きく
    const jig = 0.025 + 0.09 * Math.exp(-Math.max(0, t - P.land) * 3) * (t > P.land ? 1 : 0) + (running ? 0.03 : 0);
    const w = Math.sin(TAU * 6.5 * t);
    U.bmesh.scale.set(1.05 * (1 + jig * w), 1.25 * (1 - jig * w), 1.0 * (1 + jig * w));
    U.neck.rotation.x = 0.25 + 0.12 * Math.sin(TAU * 2.6 * t + 1) + (t > P.trip ? 0.3 * Math.sin(TAU * 1.7 * t) * sstep(P.trip, P.land, t) : 0);
    U.neck.rotation.z = 0.1 * Math.sin(TAU * 1.3 * t);
    U.head.rotation.x = -0.15 + 0.15 * Math.sin(TAU * 2.6 * t);
    U.body.position.y = 2.1 + (running ? 0.12 * Math.abs(Math.sin(ph)) : 0);
    U.tail.forEach((s, i) => { s.rotation.x = -0.18; s.rotation.y = 0.15 * Math.sin(TAU * 1.5 * t - i * 0.6); });
    U.arms.forEach((a, i) => { a.rotation.x = -0.5 + 0.55 * Math.sin(TAU * 4 * t + i * Math.PI); });
    U.blades.rotation.z = TAU * 2.3 * t;
    if (running) U.legs.forEach((L, s) => { const p = ph + s * Math.PI; L.hip.rotation.x = -0.6 * Math.sin(p); L.knee.rotation.x = 0.8 * Math.max(0, Math.cos(p)); L.shoe.rotation.x = 0; });
    else U.legs.forEach((L, s) => { const fl = sstep(P.trip, P.land + 0.3, t); const p = TAU * 3.2 * t + s * Math.PI; L.hip.rotation.x = lerp(-0.8, -1.25 + 0.45 * Math.sin(p), fl); L.knee.rotation.x = lerp(0.2, 0.6 + 0.5 * Math.sin(p + 1), fl); L.shoe.rotation.x = -0.3 * Math.sin(p); });
    // 顔：倒れてから焦る
    const panic = sstep(P.trip, P.land, t);
    U.eyes.forEach(e => e.scale.setScalar(1 + 0.6 * panic)); U.mouth.scale.set(1, 0.6 + 1.6 * panic + 0.4 * panic * Math.sin(TAU * 3 * t), 0.5);
    U.face.rotation.x = 0.4 * panic; U.face.scale.setScalar(1 + 0.15 * panic);
    // 最後に横をヴェロキラプトルがとことこ通る
    const q = clamp((t - P.pass0) / (P.pass1 - P.pass0));
    D.g.position.set(lerp(4.55, -0.95, q), 0, lerp(-2.2, 1.0, q)); D.g.rotation.y = -1.03;
    gait(D, TAU * 2.2 * (t - P.pass0), 0.7); tailSway(D, t, 0.08, 1.1, 0.0); D.tail.forEach(s => { s.rotation.x = 0.02; }); armsRest(D);
    D.neck.rotation.x = 0.6 + 0.08 * Math.sin(TAU * 4.4 * t); D.head.rotation.x = -0.6; D.head.rotation.y = 0.5 * sstep(P.pass0 + 0.8, P.pass0 + 1.3, t) * (1 - sstep(P.pass0 + 1.9, P.pass0 + 2.3, t));
    D.root.rotation.x = 0.1;
    const c = sstep(P.run0, P.land, t);
    cam.position.set(lerp(1.6, 3.9, c), lerp(3.4, 4.6, c), lerp(8.0, 5.0, c)); cam.lookAt(lerp(0.8, 0.3, c), lerp(2.9, 1.7, c), lerp(-3, -2.3, c));
  }
  return { scene, cam, update, samples: t => (t > P.trip - 0.6 && t < P.land + 0.6 ? 16 : 8), bloom: () => 0.2 };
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
    desc.style.opacity = d ? 1 : 0; if (d) { desc.innerHTML = d[2]; desc.style.transform = 'translate(-50%,-50%)'; }
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const rex = buildRex(stage), rap = buildRaptor(stage), spi = buildSpino(stage), suit = buildSuit(stage);
  const scenes = t => (t < CUT.s2 ? rex : t < CUT.s3 ? rap : t < CUT.s4 ? spi : suit);
  const text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(scenes(t), t, FPS);
    ui.title(t, '危険な<b>恐竜</b><br>4選', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '危険な恐竜4選', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.18 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
