// 117 の猫。頭は道すじの始まりに固定し、胴は道すじに沿って並べた球の帯（太さは一定）、終わりにおしり・後ろ足・しっぽ。
// しま模様はしっぽ側から数えて塗るので、のびると模様が頭からおしりへ流れる。
import * as THREE from 'three';
import { V3, M, mesh, canvasTex } from '../../lib/parts.js';
import { lerp } from '../../lib/util.js';

export const FUR = 0xe8913a, STRIPE = 0x9c4f17;
const glowM = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k) });
export function stripeTex(n = 7) {
  return canvasTex(256, 64, (g, w, h) => {
    g.fillStyle = '#e8913a'; g.fillRect(0, 0, w, h); g.fillStyle = '#9c4f17';
    for (let i = 0; i < n; i++) g.fillRect((i + 0.3) / n * w, 0, w * 0.4 / n, h);
  });
}

// 頭（正面 +z、中心が原点、半径 R）
export function makeCatHead(R) {
  const g = new THREE.Group(), s = new THREE.Group(); s.scale.setScalar(R / 0.3); g.add(s);
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  const tex = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#e8913a'; c.fillRect(0, 0, w, h); c.fillStyle = '#9c4f17'; for (const x of [0.42, 0.5, 0.58]) c.fillRect(x * w - 6, 0, 12, h * 0.32); });
  const skull = mesh(new THREE.SphereGeometry(0.3, 32, 24), M(0xffffff, { map: tex, roughness: 0.85 })); skull.scale.set(1.12, 0.9, 0.95); skull.rotation.y = -Math.PI / 2; s.add(skull);
  const eyes = [];
  for (const sd of [-1, 1]) {
    const mz = mesh(new THREE.SphereGeometry(0.1, 16, 12), whiteM); mz.position.set(sd * 0.075, -0.1, 0.24); mz.scale.set(1, 0.8, 0.8); s.add(mz);
    const eg = new THREE.Group(); eg.position.set(sd * 0.13, 0.04, 0.255); s.add(eg);
    const e = mesh(new THREE.SphereGeometry(0.06, 16, 12), M(0x1a1a12, { roughness: 0.2 }), false); e.scale.set(0.8, 1.15, 0.6); eg.add(e);
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), glowM(0xffffff)); sh.position.set(0.02, 0.035, 0.03); eg.add(sh);
    eyes.push({ eg, sh });
    const ear = mesh(new THREE.ConeGeometry(0.13, 0.3, 4), plainM); ear.position.set(sd * 0.19, 0.28, -0.02); ear.rotation.set(0, Math.PI / 4, -sd * 0.35); s.add(ear);
    const inn = mesh(new THREE.ConeGeometry(0.07, 0.19, 4), M(0xf2a1a8), false); inn.position.set(sd * 0.19, 0.27, 0.045); inn.rotation.set(0.15, Math.PI / 4, -sd * 0.35); s.add(inn);
    for (const a of [-0.12, 0.08]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.36, 4), glowM(0xffffff, 0.95)); w.position.set(sd * 0.3, -0.08, 0.2); w.rotation.z = Math.PI / 2 + sd * a; s.add(w); }
  }
  const nose = mesh(new THREE.SphereGeometry(0.035, 12, 8), M(0xe86a7a)); nose.position.set(0, -0.045, 0.29); nose.scale.set(1.3, 0.8, 0.8); s.add(nose);
  const mouth = mesh(new THREE.SphereGeometry(0.06, 16, 10), M(0x4a1a1a, { roughness: 0.5 }), false); mouth.position.set(0, -0.16, 0.25); mouth.scale.set(0.8, 0.12, 0.4); s.add(mouth);
  // open: 0=細めた目（横線）、1=ふつう。round: まんまる
  function setEyes(open, round = 0) {
    const ys = lerp(0.14, 1, open) * (1 + 0.55 * round), xs = lerp(1.35, 1, open) * (1 + 0.45 * round);
    for (const { eg, sh } of eyes) { eg.scale.set(xs, ys, 1); sh.visible = open > 0.5; }
  }
  setEyes(0);
  return { g, setEyes, mouth };
}

// 折れ線の道すじ。s は頭からの距離
export function polyPath(pts, n = 600, up = V3(0, 1, 0)) {
  const P = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'catmullrom', 0.2).getSpacedPoints(n);
  const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
  const total = cum[cum.length - 1];
  function at(s, out, tan, u) {
    s = Math.max(0, Math.min(total - 1e-6, s));
    let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
    const k = (s - cum[lo]) / (cum[hi] - cum[lo]); out.lerpVectors(P[lo], P[hi], k);
    if (tan) tan.subVectors(P[hi], P[lo]).normalize(); if (u) u.copy(up);
  }
  return { at, total, pts: P };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), D = new THREE.Object3D();
const P0 = V3(), T0 = V3(), U0 = V3(), S0 = V3(), dir = V3(), tmp = V3();
// 正規直交の向き（z=前、y=上）
function frame(z, up, outQ) {
  const y = tmp.copy(up).addScaledVector(z, -up.dot(z)).normalize(), x = V3().crossVectors(y, z);
  _m.makeBasis(x, y, z); outQ.setFromRotationMatrix(_m); return x;
}

export function makeCat({ r, max = 600, headK = 1.15, shadow = true }) {
  const g = new THREE.Group();
  const sph = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 20, 14), M(0xffffff, { roughness: 0.85 }), max);
  sph.castShadow = shadow; sph.receiveShadow = true; sph.frustumCulled = false; g.add(sph);
  const cA = new THREE.Color(FUR), cB = new THREE.Color(STRIPE);
  for (let i = 0; i < max; i++) sph.setColorAt(i, cA);
  const R = r * headK, head = makeCatHead(R); g.add(head.g);
  head.g.traverse(o => { if (o.isMesh) o.castShadow = shadow; });
  const plainM = M(FUR, { roughness: 0.85 }), whiteM = M(0xfff6ea, { roughness: 0.85 });
  // 前足（+z が前）
  const paws = [-1, 1].map(() => {
    const p = new THREE.Group(), inner = new THREE.Group(); p.add(inner);
    const leg = mesh(new THREE.CapsuleGeometry(0.27 * r, 0.8 * r, 6, 12), plainM, shadow); leg.rotation.x = Math.PI / 2; leg.position.z = 0.45 * r; inner.add(leg);
    const toe = mesh(new THREE.SphereGeometry(0.33 * r, 14, 10), whiteM, shadow); toe.position.z = 1.0 * r; toe.scale.set(1, 0.75, 1.2); inner.add(toe);
    g.add(p); return { p, inner };
  });
  // おしり（+z がしっぽ側）
  const rear = new THREE.Group(); g.add(rear);
  for (const sd of [-1, 1]) {
    const hip = mesh(new THREE.SphereGeometry(0.62 * r, 16, 12), plainM, shadow); hip.position.set(sd * 0.42 * r, 0.02 * r, -0.25 * r); rear.add(hip);
    const ft = mesh(new THREE.SphereGeometry(0.3 * r, 12, 8), whiteM, shadow); ft.position.set(sd * 0.5 * r, -0.72 * r, 0.25 * r); ft.scale.set(1, 0.7, 1.5); rear.add(ft);
  }
  const tailG = new THREE.Group(); tailG.position.set(0, 0.1 * r, 0.6 * r); rear.add(tailG);
  const tc = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(0, 0.25 * r, 1.0 * r), V3(0.2 * r, 1.0 * r, 2.0 * r), V3(0.7 * r, 2.1 * r, 2.5 * r), V3(1.2 * r, 2.9 * r, 2.2 * r)]);
  tailG.add(mesh(new THREE.TubeGeometry(tc, 32, 0.25 * r, 10), M(0xffffff, { map: stripeTex(6), roughness: 0.85 }), shadow));
  const tip = mesh(new THREE.SphereGeometry(0.25 * r, 12, 8), M(STRIPE, { roughness: 0.85 }), shadow); tip.position.copy(tc.getPoint(1)); tailG.add(tip);

  const sp = 0.55 * r;
  // path.at(s, 位置, 向き, 上) を持つ道すじ。L は胴の長さ。
  function set(path, L, o = {}) {
    const { pat = 5, dark = 2, sLo = -1e9, sHi = 1e9, yaw = 0, pitch = 0, roll = 0, open = 0, round = 0, paw = 0, t = 0, headOff = null } = o;
    // 胴
    const k0 = Math.max(0, Math.ceil((L - sHi) / sp)), k1 = Math.floor((L - Math.max(0, sLo)) / sp);
    let i = 0;
    for (let k = k0; k <= k1 && i < max; k++, i++) {
      const s = L - k * sp; path.at(s, D.position, T0, U0); D.quaternion.identity(); D.scale.setScalar(1); D.updateMatrix(); sph.setMatrixAt(i, D.matrix);
      sph.setColorAt(i, k % pat < dark ? cB : cA);
    }
    for (; i < max; i++) { D.position.set(0, -1e4, 0); D.scale.setScalar(0); D.updateMatrix(); sph.setMatrixAt(i, D.matrix); }
    sph.instanceMatrix.needsUpdate = true; sph.instanceColor.needsUpdate = true;
    // 頭と前足
    path.at(0, P0, T0, U0); dir.copy(T0).negate();
    const showHead = sLo <= 0.5 * r;
    head.g.visible = showHead; paws.forEach(p => { p.p.visible = showHead; });
    if (showHead) {
      const side = frame(dir, U0, _q).clone(), up = tmp.clone();
      head.g.position.copy(P0).addScaledVector(dir, 0.72 * R).addScaledVector(up, 0.28 * R);
      if (headOff) head.g.position.add(headOff);
      head.g.quaternion.copy(_q).multiply(new THREE.Quaternion().setFromEuler(_e.set(pitch, yaw, roll)));
      head.setEyes(open, round);
      paws.forEach((p, j) => {
        const sd = j ? 1 : -1;
        p.p.position.copy(P0).addScaledVector(dir, 0.15 * r).addScaledVector(side, sd * 0.42 * r).addScaledVector(up, -0.62 * r);
        p.p.quaternion.copy(_q);
        const lift = j === 0 ? paw : 0; p.inner.rotation.set(-0.5 * lift, -0.55 * lift, 0); p.inner.position.set(-1.1 * r * lift, 0.75 * r * lift, 1.1 * r * lift);
      });
    }
    // おしりとしっぽ
    path.at(L, P0, T0, U0);
    rear.visible = L <= sHi + 2 * r && L >= sLo - 2 * r;
    frame(T0, U0, rear.quaternion); rear.position.copy(P0);
    tailG.rotation.set(0.15 * Math.sin(t * 2.3), 0.35 * Math.sin(t * 1.7), 0);
  }
  return { g, head, set, sph, rear };
}
