// 074 利用規約を最後まで読んだ人。規約は1枚の長い紙。読むには紙に沿って歩くしかない。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { sstep, lerp, clamp, rng, bump, TAU } from '../../lib/util.js';
import { DUR, FPS, S, T, KEY, article, fmtArt, CARS } from './timeline.js';

export const meta = { title: '利用規約を最後まで読んだ人', duration: DUR, fps: FPS };

const PW = 1.4;          // 紙の幅
const HX = -1.3;         // 主人公は紙の左側を歩く
const RY = Math.PI / 2 - 0.55; // 紙（+x）と手前（+z）の間を向く
const FONT = '"Noto Sans CJK JP"';
const glowM = (c, k = 1, o = {}) => { const m = new THREE.MeshBasicMaterial({ color: c, ...o }); m.color.multiplyScalar(k); return m; };

// ---------- 紙 ----------
// 字の詰まった紙の絵（幅 1.4 × 長さ 2.8 で1枚）。行は紙の幅の向き
function paperTex() {
  return canvasTex(256, 512, (c, w, h) => {
    c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, w, h);
    const r = rng(74);
    for (let y = 10, row = 0; y < h - 8; y += 15, row++) {
      const head = row % 9 === 0;
      let x = 16;
      const end = w - 16 - (r() < 0.15 ? r() * 120 : 0);
      while (x < end) {
        const cw = head ? 11 : 7 + r() * 3;
        c.fillStyle = head ? '#b02a2a' : (r() < 0.5 ? '#6d6d72' : '#8a8a90');
        c.fillRect(x, y, cw, head ? 9 : 7);
        x += cw + (head ? 3 : 2.5);
        if (head && x > 90) break;
      }
    }
  });
}
// 長さ len の紙。原点から -z へ伸びる（地面に寝かせる）
function makePaper(tex, len, z0 = 0) {
  const t = tex.clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, len / 2.8); t.needsUpdate = true;
  const geo = new THREE.PlaneGeometry(PW, len); geo.translate(0, len / 2, 0);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 }));
  m.rotation.x = -Math.PI / 2; m.position.z = z0; m.receiveShadow = true;
  return { m, t };
}

// ---------- 主人公 ----------
// 立ち姿の脚を腰で振れるようにする（066 から写した）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
function makeMagnifier() {
  const g = new THREE.Group(); // 原点 = にぎる所
  const h = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.55, 12), M(0x3a2a1c)); h.position.y = -0.2; g.add(h);
  const ring = mesh(new THREE.TorusGeometry(0.36, 0.06, 12, 40), M(0xd9b23a, { metalness: 0.7, roughness: 0.3 })); ring.position.y = -0.85; g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.34, 40), new THREE.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: 0.45, roughness: 0.05, side: THREE.DoubleSide }));
  glass.position.y = -0.85; g.add(glass);
  return g;
}
function makeHero({ seated = false } = {}) {
  const f = makeFigure({ standing: !seated, shirt: 0x3a7bd5, cap: 0xffd21f });
  if (seated) f.stool.visible = false;
  const legs = seated ? [] : legPivots(f);
  const mag = makeMagnifier(); mag.position.y = -0.86; f.armR.add(mag);
  // ひげ：あごの下から下へ伸びる円すい。len で長さを決める
  const beard = new THREE.Group(); beard.position.set(0, -0.2, 0.38); beard.rotation.x = -0.45; f.head.add(beard);
  const bM = M(0x5a3a22, { roughness: 0.95 });
  const bGeo = new THREE.ConeGeometry(0.42, 1, 24, 1); bGeo.rotateX(Math.PI); bGeo.translate(0, -0.5, 0);
  const cone = mesh(bGeo, bM); cone.scale.set(1, 1, 0.55); beard.add(cone);
  const stub = mesh(new THREE.SphereGeometry(0.5, 24, 16, 0, TAU, Math.PI * 0.55, Math.PI * 0.45), bM); stub.position.set(0, 0.2, -0.3); beard.add(stub);
  const must = mesh(new THREE.TorusGeometry(0.17, 0.06, 8, 20, Math.PI), bM); must.rotation.z = Math.PI; must.position.set(0, 0.1, 0.22); beard.add(must);
  const setBeard = len => {
    beard.visible = len > 0.01;
    stub.scale.setScalar(clamp(len / 0.2) * 1.0);
    cone.scale.set(0.5 + 0.5 * clamp(len / 0.8), Math.max(0.001, len), 0.55);
    must.scale.setScalar(clamp((len - 0.15) / 0.3));
  };
  setBeard(0);
  return { f, legs, mag, setBeard };
}
// 姿勢。c = しゃがみ具合、ph = 歩きの位相、move = 歩いているか
function pose(h, { c = 0, ph = 0, move = 0 }) {
  const { f, legs } = h;
  f.inner.position.y = -0.75 * c + 0.06 * move * Math.abs(Math.sin(ph));
  f.inner.rotation.x = 0.3 * c;
  if (legs.length) {
    legs[0].rotation.x = 1.35 * c + 0.45 * move * Math.sin(ph); legs[1].rotation.x = 1.35 * c - 0.45 * move * Math.sin(ph);
    legs[0].rotation.z = 0; legs[1].rotation.z = 0;
  }
  f.head.rotation.x = 0.35;
  f.armR.rotation.x = -0.95 - 0.25 * c; f.armR.rotation.z = 0.15;
  f.armL.rotation.x = 0.2 * Math.sin(ph) * move; f.armL.rotation.z = -0.1;
  h.mag.rotation.x = 0.6 + 0.3 * c;
}

// 追う視点：主人公の右うしろの高い所から、紙の先を見る
const CAM_OFF = V3(2.6, 4.6, 6.2), LOOK_OFF = V3(-0.1, 0.6, -6);
function follow(cam, p) { cam.position.copy(p).add(CAM_OFF); cam.lookAt(p.clone().add(LOOK_OFF)); }

// 1万文字の雰囲気の画面（パソコン）
const screenTex = () => canvasTex(1024, 640, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#2f6fe0'; c.fillRect(0, 0, w, 120);
  c.fillStyle = '#ffffff'; c.font = `bold 72px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('利用規約', w / 2, 64);
  c.fillStyle = '#111111'; c.font = `bold 92px ${FONT}`;
  c.fillText('同意する前に、', w / 2, 240); c.fillText('最後まで', w / 2, 360); c.fillText('お読みください', w / 2, 480);
  c.fillStyle = '#c9ccd3'; c.fillRect(w / 2 - 200, 560, 400, 56); c.fillStyle = '#ffffff'; c.font = `bold 40px ${FONT}`; c.fillText('同意する', w / 2, 590);
});
const woodTex = () => canvasTex(512, 512, (c, w, h) => {
  const r = rng(5);
  for (let i = 0; i < 8; i++) { const l = 150 + r() * 30; c.fillStyle = `rgb(${l},${l * 0.7 | 0},${l * 0.45 | 0})`; c.fillRect(0, i * h / 8, w, h / 8); c.fillStyle = 'rgba(60,35,15,0.5)'; c.fillRect(0, i * h / 8, w, 3); }
}, [3, 6]);

// ================= 部屋 =================
function buildRoom(stage, pTex) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2b2420);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.75, sun: 1.3, pos: [6, 14, 8], range: 14, env: 0.4 });
  const floor = mesh(new THREE.PlaneGeometry(10, 16), M(0xffffff, { map: woodTex(), roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -1); scene.add(floor);
  const wallM = M(0xeadfca, { roughness: 0.9 });
  const box = (w, h, d, x, y, z, m = wallM) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, false); b.position.set(x, y, z); scene.add(b); return b; };
  // 奥の壁（ドアの穴 x -2.4〜1.2）と左右の壁
  box(2.6, 6, 0.2, -3.7, 3, -9); box(3.8, 6, 0.2, 3.1, 3, -9); box(3.6, 1.8, 0.2, -0.6, 5.1, -9);
  box(0.2, 6, 16, -5, 3, -1);
  const frame = M(0x8a5a32); box(0.15, 4.2, 0.3, -2.45, 2.1, -9, frame); box(0.15, 4.2, 0.3, 1.25, 2.1, -9, frame); box(3.8, 0.15, 0.3, -0.6, 4.2, -9, frame);
  const door = box(0.12, 4.1, 1.6, 1.3, 2.05, -9.85, M(0xa66b3c)); // 開いたドア
  // 廊下と、その先の明るい玄関
  const cf = mesh(new THREE.PlaneGeometry(3.6, 22), M(0xffffff, { map: woodTex(), roughness: 0.8 }), false); cf.rotation.x = -Math.PI / 2; cf.position.set(-0.6, 0.001, -20); scene.add(cf);
  const cw = M(0xd9ccb2, { roughness: 0.9 });
  box(0.2, 5, 22, -2.5, 2.5, -20, cw); box(0.2, 5, 22, 1.3, 2.5, -20, cw);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.2), glowM(0xfff4d6, 1.6)); light.position.set(-0.6, 2.1, -30.9); scene.add(light);
  // 窓（左の壁）
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4, 2.4), glowM(0xbfe2ff, 1.1)); win.rotation.y = Math.PI / 2; win.position.set(-4.88, 3.3, -3.5); scene.add(win);
  // 机・パソコン・プリンター
  const deskM = M(0xc99b66, { roughness: 0.6 });
  box(4.4, 0.14, 1.7, -0.7, 2.0, 2.05, deskM);
  for (const [x, z] of [[-2.75, 1.35], [1.35, 1.35], [-2.75, 2.75], [1.35, 2.75]]) box(0.12, 2.0, 0.12, x, 1.0, z, deskM);
  const mon = new THREE.Group(); mon.position.set(-1.3, 2.07, 2.25); scene.add(mon);
  const bez = mesh(new RoundedBoxGeometry(2.1, 1.35, 0.1, 3, 0.04), M(0x1c1f26, { roughness: 0.4 })); bez.position.y = 1.05; mon.add(bez);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.22), new THREE.MeshBasicMaterial({ map: screenTex() })); scr.position.set(0, 1.05, 0.052); mon.add(scr);
  const st = mesh(new THREE.BoxGeometry(0.12, 0.45, 0.1), M(0x2a2d35)); st.position.y = 0.22; mon.add(st);
  const bs = mesh(new THREE.BoxGeometry(0.6, 0.05, 0.4), M(0x2a2d35)); mon.add(bs);
  const pr = new THREE.Group(); pr.position.set(0.05, 2.07, 1.85); scene.add(pr);
  const pb = mesh(new RoundedBoxGeometry(1.3, 0.5, 0.95, 3, 0.06), M(0xe8e9ee, { roughness: 0.5 })); pb.position.y = 0.25; pr.add(pb);
  const pt = mesh(new THREE.BoxGeometry(1.0, 0.06, 0.4), M(0x3a3d45)); pt.position.set(0, 0.51, 0.15); pr.add(pt);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), glowM(0x40ff70, 2)); led.position.set(0.5, 0.4, 0.48); pr.add(led);
  // 紙：プリンターの奥の口から出て、机の奥から床へ垂れ、床を通ってドアの外へ
  const drapeLen = Math.hypot(1.05, 2.35);
  const dGeo = new THREE.PlaneGeometry(PW * 0.75, drapeLen); dGeo.translate(0, -drapeLen / 2, 0);
  const dt = pTex.clone(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(1, drapeLen / 2.8); dt.needsUpdate = true;
  const drape = new THREE.Mesh(dGeo, new THREE.MeshStandardMaterial({ map: dt, roughness: 0.85, emissive: 0xffffff, emissiveMap: dt, emissiveIntensity: 0.18, side: THREE.DoubleSide }));
  drape.position.set(0.05, 2.4, 1.4); drape.rotation.x = -Math.atan2(1.05, 2.35); drape.castShadow = true; scene.add(drape);
  const p = makePaper(pTex, 60, 0.35); p.m.position.x = 0.05; p.m.position.y = 0.012; scene.add(p.m);
  // 主人公
  const h = makeHero(); scene.add(h.f.g);
  const heroAt = t => {
    // 2.0〜4.8 しゃがんで進む、5.3〜 立って歩きドアへ
    const zc = lerp(-1.4, -3.8, sstep(1.0, T.stand0, t));
    const zw = zc - 3.2 * Math.max(0, t - T.stand1) - 0.3 * Math.max(0, t - T.stand1) ** 2;
    return V3(HX, 0, zw);
  };
  function update(t) {
    const feed = 1.6 * (sstep(T.feed0, T.feed1, t) * (T.feed1 - T.feed0)) + 0.15 * sstep(2.4, 4.0, t);
    p.t.offset.y = -feed / 2.8 * 1; dt.offset.y = -feed / 2.8;
    led.material.color.setHex(t > T.feed0 && t < T.feed1 && Math.floor(t * 6) % 2 ? 0x40ff70 : 0x1a6630).multiplyScalar(2);
    const pos = heroAt(t), c = 1 - sstep(T.stand0, T.stand1, t);
    h.f.g.position.copy(pos);
    h.f.g.rotation.y = lerp(RY, RY, 1);
    const walking = t > T.stand1 ? 1 : 0;
    pose(h, { c, ph: TAU * 1.6 * t, move: walking + (1 - walking) * 0.4 * (t > 2 ? 1 : 0) });
    // カメラ：最初は画面とプリンター、そこから主人公を追う
    const fp = V3(), fl = V3(), base = V3(pos.x, 0, pos.z);
    fp.copy(base).add(CAM_OFF); fl.copy(base).add(LOOK_OFF);
    const k = sstep(T.pull0, T.pull1, t), push = 0.05 * sstep(0, T.pull0, t);
    const op = V3(-0.5, 3.35, 7.7 - push * 7), ol = V3(-0.6, 2.8, 1.8);
    cam.position.copy(op.lerp(fp, k)); cam.lookAt(ol.lerp(fl, k));
    door.rotation.y = 0;
  }
  return { scene, cam, update, samples: t => (t > T.pull0 && t < T.pull1 ? 12 : 8), bloom: () => 0.25, anchors: {} };
}

// ================= 玄関と町 =================
function windowTex() {
  const r = rng(71);
  return canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#9aa5b4'; g.fillRect(0, 0, w, w); const c = w / 4;
    for (let i = 0; i < 16; i++) { const x = (i % 4) * c, y = Math.floor(i / 4) * c; g.fillStyle = r() < 0.4 ? '#cfe6ff' : '#5d6878'; g.fillRect(x + c * 0.18, y + c * 0.2, c * 0.64, c * 0.6); }
  });
}
function makeCar(color) {
  const g = new THREE.Group(), paint = M(color, { roughness: 0.35, metalness: 0.2 }), glass = M(0x1d2a38, { roughness: 0.1, metalness: 0.5 });
  const body = mesh(new RoundedBoxGeometry(1, 0.3, 0.44, 4, 0.06), paint); body.position.y = 0.24; g.add(body);
  const cab = mesh(new RoundedBoxGeometry(0.74, 0.3, 0.42, 4, 0.06), paint); cab.position.set(-0.08, 0.5, 0); g.add(cab);
  const win = mesh(new RoundedBoxGeometry(0.66, 0.2, 0.43, 3, 0.03), glass); win.position.set(-0.08, 0.52, 0); g.add(win);
  for (const x of [-0.32, 0.32]) for (const z of [-0.2, 0.2]) { const wh = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 20), M(0x1b1b1b, { roughness: 0.9 })); wh.rotation.x = Math.PI / 2; wh.position.set(x, 0.12, z); g.add(wh); }
  for (const z of [-0.14, 0.14]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), glowM(0xfff6d0, 1.5)); l.position.set(0.49, 0.3, z); g.add(l); }
  g.scale.setScalar(4.2);
  return g;
}
function buildTown(stage, pTex) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff); scene.fog = new THREE.Fog(0x9fd4ff, 40, 150);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [12, 20, 6], range: 22, env: 0.4 });
  const box = (w, h, d, x, y, z, m) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, false); b.position.set(x, y, z); scene.add(b); return b; };
  // 玄関：上がりかまち（z 1.5〜9、高さ 0.35）、たたき、引き戸の開いた前の壁
  const wood = M(0xffffff, { map: woodTex(), roughness: 0.7 });
  box(10, 0.35, 7.5, 0, 0.175, 5.25, wood);
  box(10, 0.02, 2.5, 0, 0.01, 0.25, M(0x8d8f93, { roughness: 0.9 }));
  const wallM = M(0xd9cbb0, { roughness: 0.9 });
  const front = [box(4.8, 6, 0.3, -5.0, 3, -1, wallM), box(4.6, 6, 0.3, 3.7, 3, -1, wallM), box(4.8, 2.4, 0.3, -0.6, 4.8, -1, wallM)];
  box(0.3, 6, 10, -5.5, 3, 4, wallM); box(0.3, 6, 10, 5.5, 3, 4, wallM);
  const lat = M(0x6e4a2a); front.push(box(0.25, 3.6, 0.4, -2.6, 1.8, -1, lat), box(0.25, 3.6, 0.4, 1.4, 1.8, -1, lat), box(4.3, 0.25, 0.4, -0.6, 3.6, -1, lat));
  box(1.6, 3.5, 0.1, 2.3, 1.75, -0.8, M(0xb9c9d6, { roughness: 0.2 })); // 引き戸（開いている）
  for (const [x, c] of [[-2.4, 0xd7263d], [-3.4, 0x333a48], [1.0, 0xf4f4f4]]) { for (const dz of [0, 0.4]) box(0.32, 0.22, 0.7, x + dz, 0.12, 0.8, M(c)); }
  // 道・歩道・ビル
  const road = mesh(new THREE.PlaneGeometry(14, 420), M(0x3a3f47, { roughness: 0.95 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.0, -211); scene.add(road);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xe8e8e8 });
  for (let z = -4; z > -400; z -= 6) for (const x of [-2.6, 2.4]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.01, z); scene.add(l); }
  const walkM = M(0xa8adb3, { roughness: 0.9 });
  for (const x of [-8.5, 8.5]) box(3, 0.2, 420, x, 0.1, -211, walkM);
  const r = rng(17), wt = windowTex(); wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
  const cols = [0xffffff, 0xf3e2c4, 0xd8e3ee, 0xf0d0c0];
  for (let z = -6; z > -400; z -= 9) for (const s of [-1, 1]) {
    const hgt = 7 + r() * 22, w = 7, tx = wt.clone(); tx.repeat.set(w / 4, hgt / 4); tx.needsUpdate = true;
    const b = mesh(new THREE.BoxGeometry(w, hgt, 8), M(cols[Math.floor(r() * 4)], { map: tx, roughness: 0.85 }), false); b.position.set(s * 13.6, hgt / 2, z); scene.add(b);
  }
  // 紙：かまちの上 → 段 → 道のまんなか
  const up = makePaper(pTex, 8, 9.5); up.m.position.y = 0.36; scene.add(up.m);
  const st = new THREE.Mesh(new THREE.PlaneGeometry(PW, 0.35), up.m.material); st.position.set(0, 0.18, 1.5); scene.add(st);
  const p = makePaper(pTex, 400, 1.5); p.m.position.y = 0.025; scene.add(p.m);
  // 車
  const cars = CARS.map(([t0, x, dir, c]) => { const g = makeCar(c); g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; scene.add(g); return { g, t0, x, dir }; });
  const h = makeHero(); scene.add(h.f.g);
  const heroZ = t => { const u = t - S.town; return 2.6 - 3.4 * u - 0.12 * u * u; };
  function update(t) {
    const z = heroZ(t), y = z > 1.5 ? 0.35 : 0;
    h.f.g.position.set(HX, y, z); h.f.g.rotation.y = RY;
    pose(h, { ph: TAU * 1.7 * t, move: 1 });
    h.setBeard(0.32 * sstep(T.beard0, S.mount, t));
    const base = V3(HX, 0, z);
    const push = V3(0, 0, -0.04 * 6 * sstep(S.town, S.mount, t));
    cam.position.copy(base).add(CAM_OFF).add(push); cam.lookAt(base.clone().add(LOOK_OFF));
    // 主人公が玄関を出たら、カメラとの間に入る前の壁を消す
    for (const w of front) w.visible = z > -1.6;
    for (const c of cars) {
      const u = t - c.t0;
      // 手前へ来る車は奥から、奥へ行く車はカメラのうしろから。紙に近い所ではさらに外へよける
      const cz = c.dir > 0 ? z - 70 + 26 * u : z + 14 - 22 * u;
      const away = Math.sign(c.x) * 1.1 * bump(cz, z, 7);
      c.g.position.set(c.x + away, 0, u < 0 ? 999 : cz);
      c.g.rotation.y = (c.dir > 0 ? -Math.PI / 2 : Math.PI / 2) - c.dir * Math.sign(c.x) * 0.25 * Math.sin(Math.PI * clamp((cz - z + 7) / 14));
    }
  }
  return { scene, cam, update, samples: () => 12, bloom: () => 0.25, anchors: {} };
}

// ================= 山道 =================
function makeTent(color) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(1.3, 1.3, 2.8, 3, 1); geo.rotateZ(Math.PI / 2); geo.rotateX(Math.PI / 6 * 0 + Math.PI);
  const t = mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.8, 3, 1), M(color, { roughness: 0.8 }));
  t.rotation.z = Math.PI / 2; t.rotation.x = Math.PI / 2 + Math.PI / 6; t.position.y = 0.7; g.add(t);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.5, 3), M(0x2a2a2a)); door.rotation.z = Math.PI / 2; door.position.set(1.41, 0.45, 0); door.rotation.y = Math.PI / 2; g.add(door);
  return g;
}
function makeFirePit(seed) {
  const g = new THREE.Group(), r = rng(seed);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, s = mesh(new THREE.DodecahedronGeometry(0.16 + r() * 0.06), M(0x8a8a8a, { roughness: 1 })); s.position.set(Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55); g.add(s); }
  for (let i = 0; i < 3; i++) { const l = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.9, 8), M(0x1e1a18, { roughness: 1 })); l.rotation.z = Math.PI / 2; l.rotation.y = i * 1.05; l.position.y = 0.1; g.add(l); }
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), M(0x5a5655)); ash.rotation.x = -Math.PI / 2; ash.position.y = 0.02; g.add(ash);
  return g;
}
const flagTex = () => canvasTex(1024, 560, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#d42a2a'; c.lineWidth = 26; c.strokeRect(13, 13, w - 26, h - 26);
  c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `bold 170px ${FONT}`; c.fillText('第2万条で', w / 2, 180); c.fillText('断念', w / 2, 390);
});
function makeMountainBg(scene, snow) {
  const r = rng(snow ? 9 : 3);
  for (let i = 0; i < 9; i++) {
    const hgt = 30 + r() * 40, rad = 35 + r() * 30;
    const geo = new THREE.ConeGeometry(rad, hgt, 7, 4); const pos = geo.attributes.position, col = [];
    for (let k = 0; k < pos.count; k++) { const y = pos.getY(k) / hgt + 0.5; const c = snow ? (y > 0.35 ? [0.95, 0.97, 1] : [0.55, 0.6, 0.72]) : (y > 0.82 ? [0.95, 0.96, 1] : [0.33 + 0.1 * y, 0.5, 0.42]); col.push(...c); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    const a = -Math.PI / 2 + (i - 4) * 0.28;
    m.position.set(Math.cos(a) * (150 + r() * 40), hgt / 2 - (snow ? 45 : 10), Math.sin(a) * (150 + r() * 40)); scene.add(m);
  }
}
function buildMount(stage, pTex) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9ccff0); scene.fog = new THREE.Fog(0x9ccff0, 50, 230);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 500);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [10, 20, 8], range: 24, env: 0.4 });
  makeMountainBg(scene, false);
  const G = new THREE.Group(); G.rotation.x = 0.2; scene.add(G);
  const gr = mesh(new THREE.PlaneGeometry(120, 400), M(0x6f9a4a, { roughness: 1 }), false); gr.rotation.x = -Math.PI / 2; gr.position.z = -150; G.add(gr);
  const path = mesh(new THREE.PlaneGeometry(5, 400), M(0xa88a62, { roughness: 1 }), false); path.rotation.x = -Math.PI / 2; path.position.set(-0.4, 0.01, -150); G.add(path);
  const r = rng(23);
  for (let i = 0; i < 70; i++) { // 木
    const s = r() < 0.5 ? -1 : 1, x = s * (6 + r() * 30), z = 20 - r() * 260, k = 0.8 + r() * 0.8;
    const tr = new THREE.Group(); tr.position.set(x, 0, z); tr.scale.setScalar(k); G.add(tr);
    const tk = mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.2, 8), M(0x6b4a2b)); tk.position.y = 0.6; tr.add(tk);
    const lf = mesh(new THREE.ConeGeometry(1.2, 3.2, 8), M(0x2f6b3a, { roughness: 0.9 })); lf.position.y = 2.6; tr.add(lf);
  }
  const p = makePaper(pTex, 400, 20); p.m.position.y = 0.03; G.add(p.m);
  // あきらめた人たちのテントとたき火の跡
  const tents = [[-4.6, -4, 0xff7a1a], [-4.4, -14, 0x2f6fe0], [2.6, -20, 0x1fa36a], [-4.6, -27, 0xf2c230], [2.8, -36, 0xd7263d], [-4.6, -44, 0x7a4fd6], [2.8, -56, 0xff7a1a], [-4.6, -68, 0x2f6fe0], [2.8, -82, 0xf2c230], [-4.6, -98, 0xd7263d]];
  tents.forEach(([x, z, c], i) => {
    const tt = makeTent(c); tt.position.set(x, 0, z); tt.rotation.y = x > 0 ? Math.PI : 0; tt.scale.setScalar(1.1); G.add(tt);
    const fp = makeFirePit(i + 1); fp.position.set(x > 0 ? x + 1.2 : x + 2.3, 0, z + 2.2); G.add(fp);
  });
  // 旗「第2万条で断念」
  const fg = new THREE.Group(); fg.position.set(-3.0, 0, -9.0); G.add(fg);
  const pole = mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 10), M(0xd8d8d8, { metalness: 0.5 })); pole.position.y = 1.7; fg.add(pole);
  const fgeo = new THREE.PlaneGeometry(2.6, 1.42, 16, 1); fgeo.translate(1.3, 0, 0);
  const flag = new THREE.Mesh(fgeo, new THREE.MeshStandardMaterial({ map: flagTex(), roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 0.15 }));
  flag.position.set(0.04, 2.7, 0); flag.rotation.y = 0.35; fg.add(flag);
  const fpos = fgeo.attributes.position, fbase = Float32Array.from(fpos.array);
  const h = makeHero(); G.add(h.f.g);
  const heroZ = t => 1.0 - 3.0 * (t - S.mount);
  function update(t) {
    const z = heroZ(t);
    h.f.g.position.set(HX, 0, z); h.f.g.rotation.y = RY;
    pose(h, { ph: TAU * 1.5 * t, move: 1 });
    h.setBeard(lerp(0.45, 0.9, sstep(S.mount, S.sea, t)));
    for (let i = 0; i < fpos.count; i++) { const x = fbase[i * 3]; fpos.setZ(i, 0.12 * x * Math.sin(x * 2.2 - t * 6) / 2.6); }
    fpos.needsUpdate = true;
    scene.updateMatrixWorld();
    const base = h.f.g.parent.localToWorld(V3(HX, 0, z));
    cam.position.copy(base).add(CAM_OFF); cam.lookAt(base.clone().add(V3(LOOK_OFF.x, LOOK_OFF.y + 1.2, LOOK_OFF.z)));
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, anchors: {} };
}

// ================= 海 =================
function makeBoat() {
  const g = new THREE.Group(), sh = new THREE.Shape();
  sh.moveTo(0, -2.3); sh.quadraticCurveTo(1.0, -1.2, 0.95, 0.6); sh.quadraticCurveTo(0.9, 2.0, 0, 2.1); sh.quadraticCurveTo(-0.9, 2.0, -0.95, 0.6); sh.quadraticCurveTo(-1.0, -1.2, 0, -2.3);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.75, bevelEnabled: false, curveSegments: 16 }); geo.rotateX(-Math.PI / 2); geo.translate(0, -0.35, 0);
  const hull = mesh(geo, M(0x9a5f33, { roughness: 0.8 })); g.add(hull);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), M(0x5e3a1e)); inner.rotation.x = -Math.PI / 2; inner.scale.set(0.85, 0.9, 1); inner.position.y = 0.41; g.add(inner);
  const rimG = new THREE.ExtrudeGeometry(sh, { depth: 0.08, bevelEnabled: false, curveSegments: 16 }); rimG.rotateX(-Math.PI / 2);
  const rim = mesh(rimG, M(0xd9a05a)); rim.position.y = 0.38; rim.scale.set(1.02, 1, 1.02); g.add(rim);
  const seat = mesh(new THREE.BoxGeometry(1.8, 0.12, 0.6), M(0xc48a52)); seat.position.set(0, 0.55, 0.4); g.add(seat);
  return g;
}
const waveTex = () => canvasTex(512, 512, (c, w, h) => {
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); const r = rng(44);
  c.strokeStyle = 'rgba(40,90,150,0.35)'; c.lineWidth = 5;
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, l = 30 + r() * 60; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 8, x + l, y); c.stroke(); }
}, [60, 60]);
function buildSea(stage, pTex) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xa8dcff); scene.fog = new THREE.Fog(0xa8dcff, 60, 300);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 600);
  lights(scene, stage, { amb: 0.75, sun: 1.6, pos: [10, 20, 8], range: 14, env: 0.5 });
  const SEA_OFF = V3(0, 1.0, 1.6);
  const wt = waveTex();
  const sea = mesh(new THREE.PlaneGeometry(1000, 1000), M(0x2a86d0, { map: wt, roughness: 0.25, metalness: 0.1 }), false); sea.rotation.x = -Math.PI / 2; scene.add(sea);
  const p = makePaper(pTex, 500, 30); p.m.position.y = 0.05; scene.add(p.m);
  const boat = makeBoat(); scene.add(boat);
  const h = makeHero({ seated: true }); boat.add(h.f.g); h.f.g.position.set(-0.05, -0.15, 0.4);
  const heroZ = t => -2.8 * (t - S.sea);
  function update(t) {
    const z = heroZ(t);
    wt.offset.set(0.02 * t, -0.01 * t);
    boat.position.set(HX - 0.4, 0.12 + 0.08 * Math.sin(TAU * 0.6 * t), z);
    boat.rotation.set(0.04 * Math.sin(TAU * 0.5 * t), 0, 0.05 * Math.sin(TAU * 0.6 * t + 1));
    h.f.g.rotation.y = RY;
    pose(h, { ph: 0, move: 0 });
    h.f.armR.rotation.x = -1.2;
    h.setBeard(lerp(1.0, 1.35, sstep(S.sea, S.peak, t)));
    const base = V3(HX - 0.8, 0, z), push = V3(0, 0, -0.25 * sstep(S.sea, S.peak, t));
    cam.position.copy(base).add(CAM_OFF).add(push).add(SEA_OFF); cam.lookAt(base.clone().add(LOOK_OFF));
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.25, anchors: {} };
}

// ================= 雪山の頂上 =================
// 紙の終わり（長さ 3.2）の絵：最後の1行と「□ 同意する」
const endTex = () => canvasTex(560, 1280, (c, w, h) => {
  c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, w, h);
  const r = rng(8); c.fillStyle = '#8a8a90';
  for (let y = 14; y < 250; y += 15) for (let x = 30; x < w - 30; x += 11 + r() * 2) c.fillRect(x, y, 8, 7);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#c42020'; c.font = `bold 84px ${FONT}`; c.fillText('第38万4400条', w / 2, 360);
  c.fillStyle = '#111'; c.font = `bold 78px ${FONT}`;
  c.fillText('本規約は', w / 2, 500); c.fillText('予告なく', w / 2, 610); c.fillText('変更されます', w / 2, 720);
  c.lineWidth = 10; c.strokeStyle = '#111'; c.strokeRect(70, 880, 120, 120);
  c.font = `bold 86px ${FONT}`; c.textAlign = 'left'; c.fillText('同意する', 220, 945);
  c.fillStyle = '#d9d6cc'; c.fillRect(0, h - 10, w, 10);
});
const phoneTex = () => canvasTex(512, 1024, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b4c8f'); g.addColorStop(1, '#1a2a4a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff'; c.font = `bold 44px ${FONT}`; c.textAlign = 'center'; c.fillText('12:00', w / 2, 120);
  c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(24, 250, w - 48, 560, 36); c.fill();
  c.fillStyle = '#2f6fe0'; c.beginPath(); c.roundRect(52, 280, 72, 72, 16); c.fill();
  c.fillStyle = '#fff'; c.font = `bold 46px ${FONT}`; c.fillText('!', 88, 334);
  c.fillStyle = '#555'; c.font = `bold 36px ${FONT}`; c.textAlign = 'left'; c.fillText('お知らせ', 142, 330);
  c.fillStyle = '#111'; c.font = `bold 62px ${FONT}`;
  c.fillText('規約が', 52, 450); c.fillText('更新されました。', 52, 530);
  c.fillStyle = '#c42020'; c.fillText('最初から', 52, 650); c.fillText('お読みください', 52, 730);
});
const checkTex = () => canvasTex(256, 256, (c, w) => {
  c.strokeStyle = '#d42a2a'; c.lineWidth = 34; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(40, 130); c.lineTo(105, 205); c.lineTo(225, 40); c.stroke();
});
function buildPeak(stage, pTex) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x5e9fe6); scene.fog = new THREE.Fog(0x8fbff0, 80, 330);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.05, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [8, 18, -6], range: 12, env: 0.35 });
  makeMountainBg(scene, true);
  // 雲の海
  const cloudM = M(0xffffff, { roughness: 1 }), r = rng(31);
  for (let i = 0; i < 40; i++) { const c = mesh(new THREE.SphereGeometry(10 + r() * 10, 16, 10), cloudM, false); c.scale.y = 0.3; const a = r() * TAU, d = 90 + r() * 120; c.position.set(Math.cos(a) * d, -38 + r() * 4, Math.sin(a) * d); scene.add(c); }
  // 登ってきた斜面（G）と、頂上の先の下り（G2）
  const G = new THREE.Group(); G.rotation.x = 0.28; scene.add(G); // +z へ下る
  const snowM = M(0xdfe7f2, { roughness: 0.95 });
  const sl = mesh(new THREE.PlaneGeometry(80, 300), snowM, false); sl.rotation.x = -Math.PI / 2; sl.position.z = 150; G.add(sl);
  const G2 = new THREE.Group(); G2.rotation.x = -0.55; scene.add(G2);
  const sl2 = mesh(new THREE.PlaneGeometry(80, 200), snowM, false); sl2.rotation.x = -Math.PI / 2; sl2.position.z = -100; G2.add(sl2);
  const rr = rng(12);
  for (let i = 0; i < 30; i++) { const rk = mesh(new THREE.DodecahedronGeometry(0.3 + rr() * 0.7), M(0x6a6e78, { roughness: 1, flatShading: true })); rk.position.set((rr() < 0.5 ? -1 : 1) * (3 + rr() * 20), 0, 4 + rr() * 120); rk.scale.y = 0.5; G.add(rk); }
  // 紙：ふもとから頂上（z = 0）まで。最後の 3.2 は文字の入った終わり
  const EL = 3.2;
  const p = makePaper(pTex, 300, 300 + EL); p.m.position.y = 0.03; G.add(p.m);
  const eGeo = new THREE.PlaneGeometry(PW, EL); eGeo.translate(0, EL / 2, 0); // 下端 = 頂上側
  const end = new THREE.Mesh(eGeo, new THREE.MeshBasicMaterial({ map: endTex(), color: new THREE.Color(0.86, 0.86, 0.86) }));
  end.rotation.x = -Math.PI / 2; end.rotation.z = Math.PI; end.position.set(0, 0.035, 0); end.receiveShadow = true; G.add(end);
  // 印の位置（絵の 880〜1000px → 頂上側から）
  const box = V3(PW / 2 - (130 / 560) * PW, 0.05, (1 - 940 / 1280) * EL);
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: checkTex(), transparent: true, depthWrite: false }));
  chk.rotation.x = -Math.PI / 2; chk.rotation.z = Math.PI; chk.position.copy(box); G.add(chk);
  // 新しい紙（空から降りてくる）
  const nt = pTex.clone(); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(1, 60 / 2.8); nt.needsUpdate = true;
  const nGeo = new THREE.PlaneGeometry(PW * 1.2, 60); nGeo.translate(0, 30, 0);
  const newP = new THREE.Mesh(nGeo, new THREE.MeshStandardMaterial({ map: nt, roughness: 0.85, emissive: 0xffffff, emissiveMap: nt, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  scene.add(newP);
  // 主人公
  const h = makeHero(); G.add(h.f.g);
  const pen = new THREE.Group(); pen.position.y = -0.86; h.f.armL.add(pen);
  const pb = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 12), M(0x2244aa)); pb.position.y = -0.3; pen.add(pb);
  const ptp = mesh(new THREE.ConeGeometry(0.06, 0.16, 12), M(0x222222)); ptp.rotation.x = Math.PI; ptp.position.y = -0.83; pen.add(ptp);
  const phone = new THREE.Group(); phone.position.y = -0.86; h.f.armR.add(phone);
  const ph = mesh(new RoundedBoxGeometry(0.62, 1.2, 0.07, 4, 0.05), M(0x15171c, { roughness: 0.3, metalness: 0.4 })); phone.add(ph);
  const scrM = new THREE.MeshBasicMaterial({ map: phoneTex() });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 1.12), scrM); scr.position.z = 0.04; phone.add(scr);
  const heroZ = t => Math.max(0.9, 0.9 + 3.0 * (T.arrive - t));
  function update(t) {
    const z = heroZ(t), walking = t < T.arrive ? 1 : 0;
    const kn = sstep(T.kneel0, T.kneel1, t);
    h.f.g.position.set(HX, 0, z);
    h.f.g.rotation.y = (Math.PI - 0.3) * kn + RY * (1 - kn);
    pose(h, { c: kn * 0.85, ph: TAU * 1.4 * t, move: walking });
    h.setBeard(lerp(1.5, 1.6, sstep(S.peak, DUR, t)));
    // ペン：19.6 から出して、ふるえながら印へ
    const pe = sstep(T.pen0, T.pen1, t) * (1 - sstep(T.ring, T.ring + 0.3, t));
    const trem = 0.06 * Math.sin(TAU * 9 * t) * pe * (t < T.check + 0.2 ? 1 : 0.4);
    pen.scale.setScalar(pe > 0.01 ? 1 : 0.0001);
    h.f.armL.rotation.x = lerp(0, -0.9, pe) + trem; h.f.armL.rotation.z = lerp(-0.1, 0.55, pe) + trem * 0.7;
    const ck = sstep(T.check - 0.12, T.check + 0.05, t);
    chk.scale.setScalar(ck < 0.01 ? 0.0001 : ck * (1 + 0.3 * Math.exp(-(t - T.check) * 8)));
    // スマホ：鳴ったら顔の前へ
    const pp = sstep(T.ring + 0.05, T.phone0 + 0.2, t);
    phone.scale.setScalar(pp > 0.01 ? 1 : 0.0001);
    h.f.armR.rotation.x = lerp(h.f.armR.rotation.x, -1.75, pp); h.f.armR.rotation.z = lerp(0.15, -0.35, pp);
    const prx = lerp(0, 1.9, pp); phone.rotation.set(prx, 0, 0); phone.position.set(0, -0.86 - 0.3 * Math.sin(prx), 0.3 * Math.cos(prx));
    const buzz = t > T.ring && t < T.ring + 1.0 ? 0.03 * Math.sin(TAU * 13 * t) : 0; phone.position.x = buzz;
    h.mag.scale.setScalar(t < T.top1 ? 1 : 0.0001);
    // 目：横線
    const e = sstep(T.eyes, T.eyes + 0.2, t);
    for (const ey of h.f.eyes) ey.scale.set(1 + 0.9 * e, 1 - 0.85 * e, 1);
    h.f.mouth.scale.set(1 + 1.2 * e, 0.5 - 0.3 * e, 0.4);
    h.f.head.rotation.x = lerp(0.35, 0.05, sstep(T.front0, T.front1, t)) - 0.1 * pp;
    // 新しい紙：するすると降りる
    const d = sstep(T.drop0, T.drop1, t);
    newP.position.copy(G.localToWorld(V3(0.35, 0, 2.6))); newP.position.y += lerp(40, 0.05, d);
    newP.rotation.y = 0.15;
    // ---- カメラ
    scene.updateMatrixWorld();
    const hw = G.localToWorld(V3(HX, 0, z));
    const cp = hw.clone().add(CAM_OFF), cl = hw.clone().add(V3(LOOK_OFF.x, LOOK_OFF.y - 1.5, LOOK_OFF.z));
    const endC = G.localToWorld(V3(0, 0, 1.75));
    const k1 = sstep(T.top0, T.top1, t);
    cp.lerp(endC.clone().add(V3(0, 3.6, 0.01)), k1); cl.lerp(endC, k1);
    const k2 = sstep(T.front0, T.front1, t);
    const fpos = G.localToWorld(V3(0.5, 3.1, -4.3)), flook = G.localToWorld(V3(-0.85, 1.0, 1.2));
    cp.lerp(fpos, k2); cl.lerp(flook, k2);
    const k3 = sstep(T.phone0, T.phone1, t);
    const phw = phone.getWorldPosition(V3()), pn = V3(0, 0, 1).applyQuaternion(phone.getWorldQuaternion(new THREE.Quaternion()));
    cp.lerp(phw.clone().add(pn.clone().multiplyScalar(2.3)).add(V3(0, 0.3, 0)), k3); cl.lerp(phw.clone().add(V3(0, 0.25, 0)), k3);
    const k4 = sstep(T.back0, T.back1, t);
    const bpos = G.localToWorld(V3(0.2, 2.8, -5.6)), blook = G.localToWorld(V3(-0.9, 2.9, 1.5));
    cp.lerp(bpos, k4); cl.lerp(blook, k4);
    cam.position.copy(cp);
    cam.up.set(0, 1, 0);
    // 真上から見るときは、画面の上が手前（読んできた側）になる向き
    if (k1 > 0.5 && k2 < 0.5) cam.up.set(0, 0, 1);
    cam.lookAt(cl);
  }
  const samples = t => (t > T.top0 && t < T.top1) || (t > T.front0 && t < T.front1) || (t > T.phone0 && t < T.phone1) || (t > T.back0 && t < T.drop1) ? 16 : 8;
  return { scene, cam, update, samples, bloom: () => 0.25, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), pTex = paperTex();
  const room = buildRoom(stage, pTex), town = buildTown(stage, pTex), mount = buildMount(stage, pTex), sea = buildSea(stage, pTex), peak = buildPeak(stage, pTex);
  function frame(t) {
    const sc = t < S.town ? room : t < S.mount ? town : t < S.sea ? mount : t < S.peak ? sea : peak;
    stage.draw(sc, t, FPS);
    ui.title(t, '<b>利用規約</b>を<br>最後まで読んだ人', { to: T.title });
    ui.header(t, '利用規約を最後まで読んだ人', { from: T.header });
    const n = article(t);
    if (n > 0) {
      let at = -9; for (const [k] of KEY) if (t >= k) at = k;
      ui.counter(t, { pill: 'いま読んでいる所', label: '第', num: fmtArt(n), unit: '条', color: n === 384400 ? '#ff5a3c' : '#ffe033', popAt: at });
    }
    for (const s of [S.town, S.mount, S.sea, S.peak]) ui.flash(t, s, { pre: 0.05, post: 0.12 });
    ui.fade(t, T.fade, 0.3);
  }
  return { frame };
}
