// 091 ピタゴラ装置の玉がストライキ。時刻は timeline.js から読む。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, lights, canvasTex } from '../../lib/parts.js';
import { sstep, clamp, lerp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';
const { DUR, FPS, T } = TL;

export const meta = { title: 'ピタゴラ装置の玉がストライキ', duration: DUR, fps: FPS };

// ---- 坂の決まり（script.md の「決まり」） ----
const B = { x: -0.2, y: 0.05 }, L = 4.4, R = 0.22, HALF = 0.04, DEG = Math.PI / 180;
const TH0 = 35 * DEG, TH1 = 68 * DEG;
// 坂の上の距離 d、面からの高さ h の点（世界座標）
const pt = (d, th, h) => V3(B.x - Math.cos(th) * d + Math.sin(th) * h, B.y + Math.sin(th) * d + Math.cos(th) * h, 0);
const ballAt = (d, th) => pt(d, th, HALF + R);
function theta(t) {
  if (t < T.release) return lerp(TH0, TH1, sstep(T.lift, T.liftTop, t));
  const k = clamp((t - T.release) / (T.dropEnd - T.release));
  return lerp(TH1, TH0, k * k) + 2 * DEG * Math.sin(clamp((t - T.dropEnd) / 0.25) * Math.PI) * (t > T.dropEnd ? 1 : 0);
}
const D_RED0 = 3.4, D_RED1 = 3.1, D_BLUE = [3.54, 3.98], D_LAND = 4.15, D_SIGN = 2.15;
const easeOut = k => 1 - (1 - k) * (1 - k);

const SAW_X = 2.2, SAW_Y = 0.3, SAW_HALF = 0.65;
const DOM_X = i => 0.45 + 0.27 * i;
const FLAG_X = 3.2;
const CANDY = [V3(0.08, 0.16, 0.3), V3(0.34, 0.16, 0.5), V3(-0.2, 0.16, 0.6)];
const CANDY_GRAB = [9.6, 10.6, 11.3];

function woodTex(base, dark, seed) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = dark; g.globalAlpha = 0.35;
    for (let i = 0; i < 40; i++) {
      g.lineWidth = 1 + ((i * 7 + seed) % 4);
      const y = (i * 13.1 + seed * 5) % h;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + 6 * Math.sin(x / 70 + i));
      g.stroke();
    }
  }, [3, 1]);
}

function signTex(text, wUnits) {
  const w = Math.round(512 * wUnits), h = 230;
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h);
    g.lineWidth = 16; g.strokeStyle = '#7a4a22'; g.strokeRect(8, 8, w - 16, h - 16);
    const fs = Math.min(150, (w - 70) / text.length);
    g.fillStyle = '#111'; g.font = `bold ${fs}px "Noto Sans CJK JP"`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 6);
  });
}

function makeBall(color) {
  const g = new THREE.Group();
  const body = mesh(new THREE.SphereGeometry(R, 40, 28), M(color, { roughness: 0.3 })); g.add(body);
  const scl = [], pup = [];
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.SphereGeometry(0.07, 20, 14), M(0xffffff, { roughness: 0.4 }), false);
    e.position.set(s * 0.075, 0.06, 0.18); e.scale.set(1, 1.25, 0.55); g.add(e); scl.push(e);
    const p = mesh(new THREE.SphereGeometry(0.036, 16, 12), M(0x111111, { roughness: 0.3 }), false);
    g.add(p); pup.push(p);
  }
  // look: 黒目のずれ、open: 目の開き（1 = ふつう、0.2 = ぎゅっと閉じる）
  function face(lx, ly, open, pupils = 1) {
    scl.forEach((e, i) => {
      e.scale.set(1, 1.25 * open, 0.55);
      pup[i].position.set(e.position.x + lx, e.position.y + ly * open, 0.225);
      pup[i].scale.setScalar(pupils * Math.min(1, open * 1.4));
    });
  }
  return { g, face };
}

function makeCandy(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.16, 24, 16), M(color, { roughness: 0.15 })));
  for (const s of [-1, 1]) {
    const c = mesh(new THREE.ConeGeometry(0.09, 0.14, 12), M(color, { roughness: 0.4 }));
    c.rotation.z = s * Math.PI / 2; c.position.x = s * 0.2; g.add(c);
  }
  g.rotation.z = 0.3;
  return g;
}

// 白い手袋。原点は人差し指の先、指は +x を向く
function makeHand() {
  const g = new THREE.Group(), glove = M(0xececec, { roughness: 0.75 });
  const finger = mesh(new THREE.CapsuleGeometry(0.09, 0.42, 6, 14), glove); finger.rotation.z = Math.PI / 2; finger.position.x = -0.3; g.add(finger);
  const palm = mesh(new RoundedBoxGeometry(0.62, 0.52, 0.28, 4, 0.1), glove); palm.position.set(-0.86, -0.17, 0); g.add(palm);
  for (let i = 0; i < 3; i++) {
    const c = mesh(new THREE.CapsuleGeometry(0.085, 0.12, 6, 12), glove); c.rotation.z = Math.PI / 2;
    c.position.set(-0.55, -0.15 - 0.13 * i, 0.07); g.add(c);
  }
  const thumb = mesh(new THREE.CapsuleGeometry(0.085, 0.2, 6, 12), glove); thumb.rotation.z = Math.PI / 2 + 0.3; thumb.position.set(-0.68, 0.06, 0.13); g.add(thumb);
  const cuff = mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.28, 24), glove); cuff.rotation.z = Math.PI / 2; cuff.position.x = -1.3; g.add(cuff);
  const sleeve = mesh(new THREE.CylinderGeometry(0.27, 0.27, 9, 20), M(0x23345e, { roughness: 0.8 })); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = -1.42 - 4.5; g.add(sleeve);
  return g;
}

// 手の動き：[時刻, 指先の位置, 向き(度)]。間はなめらかにつなぐ
function handKeys() {
  const u = V3(-Math.cos(TH0), Math.sin(TH0), 0), red0 = ballAt(D_RED0, TH0);
  const pk = k => red0.clone().addScaledVector(u, k);
  const up = (c, dy = 0.16) => V3(c.x, c.y + dy, c.z);
  const aUnder = th => pt(L + 0.12, th, -0.14);
  const sawTop = SAW_Y + SAW_HALF * Math.sin(12 * DEG) + 0.03;
  return [
    [0, V3(-7, 6.5, 0), -35], [T.pokeIn, V3(-6.5, 6, 0), -35],
    [T.pokeNear, pk(R + 0.35), -35], [T.poke, pk(R), -35], [T.poke + 0.1, pk(R - 0.08), -35], [4.7, pk(R - 0.08), -35],
    [T.pokeOut, V3(-6.5, 6, 0), -35],
    [9.0, V3(0.05, 7.5, 0.35), -90], [9.6, V3(0.05, 7, 0.35), -90],
    [T.candy[0], up(CANDY[0]), -90], [T.candy[0] + 0.1, up(CANDY[0]), -90], [10.6, V3(0.28, 7, 0.05), -90],
    [T.candy[1], up(CANDY[1]), -90], [T.candy[1] + 0.1, up(CANDY[1]), -90], [11.3, V3(0.12, 7, -0.22), -90],
    [T.candy[2], up(CANDY[2]), -90], [T.candy[2] + 0.1, up(CANDY[2]), -90], [12.0, V3(-1, 7.5, 0), -90],
    [12.25, V3(-7.5, 5, 0), 20], [T.liftIn, V3(-7.5, 2.3, 0), 20], [T.lift, aUnder(TH0), 20],
    // T.lift〜T.release は坂の端に付いて動く（handAt で上書き）
    [T.release, aUnder(TH1), 20], [15.6, V3(-0.25, 0.5, 0), 0],
    [T.dom, V3(DOM_X(0) - 0.035, 0.48, 0), 0], [T.dom + 0.1, V3(DOM_X(0) + 0.06, 0.48, 0), 0],
    [16.05, V3(SAW_X - 0.6, sawTop + 0.4, 0), -90], [T.saw, V3(SAW_X - 0.6, sawTop, 0), -90],
    [T.sawEnd, V3(SAW_X - 0.6, SAW_Y - SAW_HALF * Math.sin(12 * DEG) + 0.03 + 0.02, 0), -90],
    [16.75, V3(FLAG_X + 0.95, 0.55, 0.05), -180], [T.flag, V3(FLAG_X + 0.64, 0.55, 0.05), -180],
    [T.goal, V3(FLAG_X + 0.64, 2.45, 0.05), -180], [17.6, V3(FLAG_X + 0.64, 2.45, 0.05), -180],
    [18.3, V3(9, 4, 0.05), -180], [DUR, V3(9, 4, 0.05), -180],
  ];
}
function interpKeys(keys, t) {
  if (t <= keys[0][0]) return [keys[0][1].clone(), keys[0][2]];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0, r0] = keys[i], [t1, p1, r1] = keys[i + 1];
    if (t < t1) { const k = sstep(t0, t1, t); return [p0.clone().lerp(p1, k), lerp(r0, r1, k)]; }
  }
  const l = keys[keys.length - 1]; return [l[1].clone(), l[2]];
}

// カメラ：[時刻, 中心x, 中心y, 見える幅, 見下ろす度合い（既定 0.12）]
const SHOTS = [
  [0, -0.4, 2.1, 7.4], [1.2, -0.4, 2.1, 7.4], [3.2, -2.7, 2.2, 2.5], [5.6, -2.65, 2.2, 2.5],
  [6.0, -2.25, 2.3, 2.6], [7.4, -2.25, 2.3, 2.6], [7.8, -2.75, 2.45, 3.0], [9.3, -2.75, 2.45, 3.0],
  [9.8, -1.5, 1.75, 4.2, 0.2], [12.0, -1.5, 1.75, 4.2, 0.2], [12.5, -2.0, 2.2, 5.0], [15.0, -2.0, 2.2, 5.0],
  [15.55, 0.55, 0.7, 2.0, 0.4], [15.95, 0.8, 0.7, 2.0, 0.4], [16.3, 1.95, 0.75, 2.2, 0.4], [16.6, 1.95, 0.75, 2.2, 0.4],
  [16.9, 3.1, 1.7, 2.8, 0.25], [18.4, 3.1, 1.7, 2.8, 0.25], [18.9, -2.45, 2.3, 3.0], [20.7, -2.45, 2.3, 3.0],
  [DUR, -2.45, 2.3, 2.7],
];

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe9dcc3);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [5, 12, 10], range: 9 });

  // 壁と机
  const wall = mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eadcc2'; g.fillRect(0, 0, w, h); g.fillStyle = '#e0cfb0'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 26, h);
  }, [14, 1]), roughness: 0.9 }), false);
  wall.position.set(0, 5, -3); scene.add(wall);
  const deskTex = woodTex('#b07a45', '#6e4421', 3);
  const desk = mesh(new THREE.BoxGeometry(30, 10, 5.5), new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.7 }));
  desk.position.set(0, -5, -0.25); scene.add(desk);
  const edge = mesh(new THREE.BoxGeometry(30, 0.12, 0.12), M(0x8a5a30)); edge.position.set(0, -0.06, 2.5); scene.add(edge);

  // 坂（B を軸に回る）
  const slope = new THREE.Group(); slope.position.set(B.x, B.y, 0); scene.add(slope);
  const plankMat = M(0xf2c14e, { roughness: 0.5 });
  const plank = mesh(new THREE.BoxGeometry(L + 0.3, 0.08, 0.6), plankMat); plank.position.x = -(L + 0.2) / 2; slope.add(plank);
  for (const z of [-0.3, 0.3]) {
    const rail = mesh(new THREE.BoxGeometry(L + 0.3, z < 0 ? 0.16 : 0.07, 0.04), M(0xd99a2b)); rail.position.set(-(L + 0.2) / 2, z < 0 ? 0.1 : 0.06, z); slope.add(rail);
  }
  // 台の本
  const bookCols = [0x3a6ea5, 0xc0392b, 0x2e8b57, 0x8e5cc2], bookH = [0.6, 0.55, 0.62, 0.61];
  let by = 0; bookCols.forEach((c, i) => {
    const b = mesh(new RoundedBoxGeometry(0.95, bookH[i], 0.72, 2, 0.03), M(c, { roughness: 0.7 }));
    b.position.set(-3.62 + 0.04 * Math.sin(i * 2.1), by + bookH[i] / 2, 0); b.rotation.y = 0.06 * Math.sin(i * 1.7); scene.add(b); by += bookH[i];
    const pages = mesh(new THREE.BoxGeometry(0.88, bookH[i] * 0.7, 0.02), M(0xf6f0e0)); pages.position.set(b.position.x, b.position.y, 0.37); scene.add(pages);
  });

  // 玉
  const red = makeBall(0xe5322d), blues = [makeBall(0x2f6fe0), makeBall(0x2f6fe0)];
  scene.add(red.g); blues.forEach(b => scene.add(b.g));

  // 看板（3枚を差し替える）
  const sign = new THREE.Group(); scene.add(sign);
  const stick = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), M(0x8a5a30)); stick.position.y = 0.475; sign.add(stick);
  const boards = [['休憩中', 1.0], ['団体交渉中', 1.5], ['定時', 0.85]].map(([s, w]) => {
    const tex = signTex(s, w), side = M(0xf3ead8);
    const bd = mesh(new THREE.BoxGeometry(w, 0.45, 0.05), [side, side, side, side, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }), side]);
    bd.position.y = 0.95 + 0.2; sign.add(bd); return bd;
  });

  // あめ玉
  const candies = [0xff6fa8, 0xffd23f, 0x5ccf6e].map(c => { const g = makeCandy(c); scene.add(g); return g; });

  // ドミノ
  const doms = [0xe5484d, 0xffc53d, 0x46a758, 0x3e63dd].map((c, i) => {
    const piv = new THREE.Group(); piv.position.set(DOM_X(i) + 0.035, 0, 0); scene.add(piv);
    const d = mesh(new THREE.BoxGeometry(0.07, 0.55, 0.3), M(c, { roughness: 0.4 })); d.position.set(-0.035, 0.275, 0); piv.add(d);
    return piv;
  });

  // シーソーとバケツ
  const base = mesh(new THREE.CylinderGeometry(0.02, 0.24, SAW_Y, 3), M(0x7a5230)); base.rotation.y = Math.PI / 2; base.position.set(SAW_X, SAW_Y / 2, 0); scene.add(base);
  const saw = new THREE.Group(); saw.position.set(SAW_X, SAW_Y, 0); scene.add(saw);
  const sp = mesh(new THREE.BoxGeometry(SAW_HALF * 2, 0.06, 0.3), M(0xf08c2a, { roughness: 0.5 })); sp.position.y = 0.03; saw.add(sp);
  const bucket = new THREE.Group(); bucket.position.set(0.45, 0.06, 0); saw.add(bucket);
  const bm = M(0x52b6e0, { roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide });
  const bw = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.24, 24, 1, true), bm); bw.position.y = 0.12; bucket.add(bw);
  const bb = mesh(new THREE.CircleGeometry(0.13, 24), bm); bb.rotation.x = -Math.PI / 2; bb.position.y = 0.005; bucket.add(bb);
  const hd = mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 24, Math.PI), M(0x666666)); hd.position.y = 0.24; bucket.add(hd);

  // 旗
  const pole = mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.8, 12), M(0xdddddd, { metalness: 0.5, roughness: 0.3 })); pole.position.set(FLAG_X, 1.4, 0); scene.add(pole);
  const knob = mesh(new THREE.SphereGeometry(0.07, 16, 12), M(0xffc53d, { metalness: 0.4, roughness: 0.3 })); knob.position.set(FLAG_X, 2.83, 0); scene.add(knob);
  const pbase = mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.08, 24), M(0x555555)); pbase.position.set(FLAG_X, 0.04, 0); scene.add(pbase);
  const flagTex = canvasTex(240, 160, (g, w, h) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 40, j * 40, 40, 40); } });
  const flag = mesh(new THREE.PlaneGeometry(0.6, 0.4, 12, 1), new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.8 }));
  scene.add(flag);
  const flagPos = flag.geometry.attributes.position, flagX0 = Array.from({ length: flagPos.count }, (_, i) => flagPos.getX(i));

  const hand = makeHand(); scene.add(hand);
  const keys = handKeys();

  function update(t) {
    const th = theta(t);
    slope.rotation.z = -th;

    // 赤い玉
    const clingK = t >= T.lift - 0.1 && t < T.dropEnd + 0.3 ? 1 : 0;
    const wob = i => clingK * 0.025 * Math.sin(2 * Math.PI * 6 * t + i * 1.7);
    const hopY = i => t >= T.hop ? 0.12 * Math.abs(Math.sin(Math.PI * (t - T.hop) / 0.4 + i * 0.9)) : 0;
    const dRed = t < T.poke ? D_RED0 : lerp(D_RED0, D_RED1, easeOut(clamp((t - T.poke) / (T.rollEnd - T.poke))));
    red.g.position.copy(ballAt(dRed + wob(0), th));
    red.g.position.y += 0.1 * Math.sin(Math.PI * clamp((t - T.sign - 0.05) / 0.3)) + hopY(0);
    // 青い玉
    [T.blue1, T.blue2].forEach((ts, i) => {
      const b = blues[i], tau = t - ts;
      if (tau < 0) { b.g.position.set(-3.3, 9, 0); return; }
      if (tau < T.DROP) { const k = tau / T.DROP; b.g.position.copy(ballAt(D_LAND, th)); b.g.position.y += 3.0 * (1 - k * k); return; }
      const d = lerp(D_LAND, D_BLUE[i], easeOut(clamp((tau - T.DROP) / T.ROLL)));
      b.g.position.copy(ballAt(d + wob(i + 1), th)); b.g.position.y += hopY(i + 1);
    });
    // 顔：まばたき、あめ玉を見る、持ち上げで目を閉じる、最後は旗を見る
    const open = 1 - 0.9 * bump(t, T.blink, 0.05);
    const squeeze = sstep(T.lift, T.lift + 0.2, t) * (1 - sstep(T.dropEnd + 0.2, T.dropEnd + 0.5, t));
    let lx = 0, ly = 0;
    if (t >= T.look && t < T.liftIn) { const k = sstep(T.look, T.look + 0.25, t); lx = 0.02 * k; ly = -0.035 * k; }
    if (t >= T.hop) { lx = 0.03; ly = 0.012; }
    [red, ...blues].forEach(b => b.face(lx, ly, lerp(open, 0.18, squeeze), 1 - squeeze));

    // 看板
    const tauS = t - T.sign;
    sign.position.copy(pt(D_SIGN, th, HALF)); sign.position.z = -0.17;
    sign.rotation.z = 0;
    sign.scale.setScalar(tauS < 0 ? 0.0001 : clamp(tauS / 0.18) * (1 + 0.25 * Math.exp(-tauS * 10)));
    const which = t < T.sign2 ? 0 : t < T.sign3 ? 1 : 2, at = [T.sign, T.sign2, T.sign3][which];
    boards.forEach((bd, i) => { bd.visible = i === which; bd.scale.setScalar(1 + 0.3 * Math.exp(-Math.max(0, t - at) * 12)); });

    // 手
    let [hp, hr] = interpKeys(keys, t);
    if (t >= T.lift && t < T.release) hp = pt(L + 0.12, th, -0.14);
    hand.position.copy(hp); hand.rotation.z = hr * DEG;
    // あめ玉：持たれている間は指の下、置いたらそこ
    candies.forEach((c, i) => {
      if (t < CANDY_GRAB[i]) { c.scale.setScalar(0.0001); return; }
      c.scale.setScalar(1);
      if (t < T.candy[i]) c.position.set(hp.x, hp.y - 0.16, hp.z); else c.position.copy(CANDY[i]);
    });

    // ドミノ・シーソー・旗
    doms.forEach((p, i) => { const k = clamp((t - (T.dom + i * T.DOM_DT)) / T.DOM_FALL); p.rotation.z = -70 * DEG * k * k; });
    saw.rotation.z = lerp(-12, 12, sstep(T.saw, T.sawEnd, t)) * DEG;
    const fy = 0.55 + 1.9 * sstep(T.flag, T.goal, t);
    flag.position.set(FLAG_X + 0.33, fy, 0);
    for (let i = 0; i < flagPos.count; i++) { const x = flagX0[i] + 0.3; flagPos.setZ(i, 0.05 * x * Math.sin(x * 6 - t * 8)); }
    flagPos.needsUpdate = true;

    // カメラ
    let s = SHOTS[0];
    for (let i = 0; i < SHOTS.length - 1; i++) {
      const a = SHOTS[i], b = SHOTS[i + 1];
      if (t >= a[0] && t < b[0]) { const k = sstep(a[0], b[0], t); s = [t, lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k), lerp(a[4] ?? 0.12, b[4] ?? 0.12, k)]; break; }
      if (t >= b[0]) s = b;
    }
    const hv = s[3] * H / W, dist = hv / 2 / Math.tan(20 * DEG), ly0 = s[2] - 0.06 * hv;
    cam.position.set(s[1], ly0 + (s[4] ?? 0.12) * dist, dist); cam.lookAt(s[1], ly0, 0);
  }
  const fast = t => (t > T.pokeIn && t < 18.3) ? 8 : 4;
  return { scene, cam, update, samples: fast, bloom: () => 0.15 };
}

// 実況の帯
function createOverlay() {
  const root = document.getElementById('ui');
  const band = document.createElement('div'); band.className = 't';
  band.style.cssText = 'left:60px;top:1450px;width:960px;box-sizing:border-box;white-space:normal;text-align:left;font-size:62px;line-height:1.22;background:rgba(16,22,48,0.92);border:6px solid #fff;border-radius:26px;padding:38px 36px 24px;-webkit-text-stroke:0;opacity:0;will-change:transform;transform-origin:50% 0;';
  const name = document.createElement('div');
  name.textContent = '実況';
  name.style.cssText = 'position:absolute;left:30px;top:-40px;font-size:48px;padding:2px 30px 8px;border-radius:999px;border:5px solid #fff;background:#d62839;';
  const txt = document.createElement('span');
  band.appendChild(name); band.appendChild(txt); root.appendChild(band);
  return t => {
    let l = null; for (const c of TL.LINES) if (t >= c[0] && t < TL.lineEnd(c)) l = c;
    band.style.opacity = l ? 1 : 0;
    if (l) { txt.textContent = l[1]; band.style.transform = `scale(${1 + 0.06 * Math.exp(-(t - l[0]) * 14)})`; }
  };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage), overlay = createOverlay();
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'ピタゴラ装置の玉が<br><b>ストライキ</b>', { to: T.title });
    ui.header(t, 'ピタゴラ装置の玉がストライキ', { from: T.header });
    overlay(t);
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
