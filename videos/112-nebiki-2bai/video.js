// 112 もしも値引きシールが1時間ごとに2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも値引きシールが1時間ごとに2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, STEPS, STICK, DUR } = TL;
const SANS = '"Noto Sans CJK JP", sans-serif';
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const inRange = (t, a, b) => t >= a && t < b;
const DOWN = V3(0, -1, 0);

const TOP = 1.05;                                   // 平台の天板の高さ
const BW = 0.82, BH = 0.13, BD = 0.56;              // べんとうの寸法
const SLOTS = [[0, 0.33], [-0.92, 0.33], [-1.84, 0.33], [0, -0.33], [-0.92, -0.33], [-1.84, -0.33]];
const HERO = V3(0, 0, 1.35);                        // 主人公（-z 向き）
const MGR_STICK = V3(0.98, 0, 0.0);                 // シールを貼る店長（-x 向き）
const REG = V3(3.5, TOP, 2.2);                      // レジ
const MGR_REG = V3(4.35, 0, 1.3), CUST_REG = V3(2.6, 0, 1.3);
const QUEUE = i => V3(2.6 - 0.25 * (i % 2), 0, 1.3 + 0.62 * i);

// ============ 絵柄 ============
function stickerTex(pct) {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#e5484d'; g.beginPath(); g.arc(w / 2, h / 2, 250, 0, TAU); g.fill();
    g.fillStyle = '#ffe033'; g.beginPath(); g.arc(w / 2, h / 2, 228, 0, TAU); g.fill();
    g.fillStyle = '#d61f2c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const s = `${pct}%`; g.font = `bold ${s.length <= 3 ? 190 : 150}px ${SANS}`; g.fillText(s, w / 2, h / 2 - 50);
    g.font = `bold 120px ${SANS}`; g.fillText('引き', w / 2, h / 2 + 110);
  });
}
const bentoTopTex = () => canvasTex(512, 350, (g, w, h) => {
  g.fillStyle = '#1b1b1b'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbfbf4'; g.fillRect(18, 18, 230, h - 36);
  const r = rng(5); g.fillStyle = '#222'; for (let i = 0; i < 40; i++) g.fillRect(30 + r() * 200, 30 + r() * (h - 60), 5, 3);
  g.fillStyle = '#c81d3a'; g.beginPath(); g.arc(133, h / 2, 30, 0, TAU); g.fill();
  g.fillStyle = '#7cc242'; g.fillRect(262, 18, 232, h - 36);
  for (const [x, y] of [[310, 80], [390, 70], [460, 100], [330, 160], [420, 165]]) { g.fillStyle = '#9a5520'; g.beginPath(); g.arc(x, y, 46, 0, TAU); g.fill(); g.fillStyle = '#c47a35'; g.beginPath(); g.arc(x - 10, y - 10, 22, 0, TAU); g.fill(); }
  g.fillStyle = '#ffd23f'; g.fillRect(280, 225, 120, 90); g.fillStyle = '#f0b400'; g.fillRect(280, 262, 120, 6);
  g.fillStyle = '#e5484d'; g.beginPath(); g.ellipse(450, 270, 34, 40, 0, 0, TAU); g.fill();
});
const priceTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#111'; g.font = `bold 76px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('500円', w / 2, h / 2 + 4); });
const billTex = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#cfe6c4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5c8a52'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#8fb886'; g.beginPath(); g.ellipse(w / 2, h / 2, 34, 40, 0, 0, TAU); g.fill(); g.fillStyle = '#5c8a52'; g.font = `bold 40px ${SANS}`; g.fillText('1000', 22, 50); });

// ============ べんとう：黒い器、中身、透明のふた、値札、値引きシール ============
const topTex = bentoTopTex();
const sideM = M(0x1b1b1b, { roughness: 0.5 }), topM = M(0xffffff, { map: topTex, roughness: 0.6 });
const lidM = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.05 });
function makeBento(s = 1) {
  const g = new THREE.Group(); g.scale.setScalar(s);
  const base = mesh(new THREE.BoxGeometry(BW, BH, BD), [sideM, sideM, topM, sideM, sideM, sideM]); base.position.y = BH / 2; g.add(base);
  const lid = mesh(new THREE.BoxGeometry(BW + 0.02, 0.05, BD + 0.02), lidM, false); lid.position.y = BH + 0.02; g.add(lid);
  return g;
}
// 平面を天板の上に寝かせ、-z 側（カメラ側）から読める向きにする
function flatOn(g, mat, w, h, x, z, y, rz = 0) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.rotation.set(-Math.PI / 2, 0, Math.PI + rz); p.position.set(x, y, z); g.add(p); return p;
}

// ============ 人物の小物 ============
function addApron(fig, label) {
  const tex = canvasTex(256, 300, (g, w, h) => { g.fillStyle = '#1f9d55'; g.fillRect(0, 0, w, h); if (label) { g.fillStyle = '#ffffff'; g.fillRect(60, 40, 136, 70); g.fillStyle = '#111'; g.font = `bold 56px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, w / 2, 77); } });
  const g = new THREE.Group();
  const p = mesh(new THREE.BoxGeometry(0.9, 1.05, 0.04), [M(0x1f9d55), M(0x1f9d55), M(0x1f9d55), M(0x1f9d55), M(0xffffff, { map: tex }), M(0x1f9d55)]); p.position.set(0, 1.42, 0.53); g.add(p);
  const strap = box(0.5, 0.08, 0.5, M(0x1f9d55), false); strap.position.set(0, 2.05, 0.1); g.add(strap);
  fig.inner.add(g); return g;
}
function addMustache(fig) { const m = box(0.3, 0.07, 0.06, M(0x3a2a20), false); m.position.set(0, -0.07, 0.52); fig.head.add(m); }
function handPos(arm) { return arm.children[1].getWorldPosition(V3()); }
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const local = fig.inner.worldToLocal(target.clone()).sub(arm.position);
  arm.quaternion.setFromUnitVectors(DOWN, local.normalize());
}
function rest(fig) { fig.armR.rotation.set(0, 0, 0.08); fig.armL.rotation.set(0, 0, -0.08); }
function face(fig, eye, mouth) { fig.eyes.forEach(e => e.scale.set(eye[0], eye[1], 1)); fig.mouth.scale.set(mouth[0], 0.5 * mouth[1], 0.4); }
function foldArms(fig) { fig.armR.rotation.set(-1.35, 0, -0.95); fig.armL.rotation.set(-1.25, 0, 0.95); }

// ============ 店 ============
function buildStore(scene) {
  const tile = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#eef0f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#d7dbe0'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2); }, [20, 20]);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xffffff, { map: tile, roughness: 0.35 }), false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xf6f1e4, { roughness: 0.9 });
  const back = box(30, 9, 0.2, wallM, false); back.position.set(0, 4.5, 8.5); scene.add(back);
  const left = box(0.2, 9, 30, wallM, false); left.position.set(-6.5, 4.5, 0); scene.add(left);
  const right = box(0.2, 9, 30, wallM, false); right.position.set(7.5, 4.5, 0); scene.add(right);
  const band = box(30, 0.7, 0.05, M(0x1f9d55), false); band.position.set(0, 5.4, 8.38); scene.add(band);
  // 奥の棚
  const cols = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xff8a3d, 0xffffff, 0x9b59b6, 0x8bd3ff, 0xf27ca8];
  const r = rng(112), items = [], unitM = M(0xc9ced6, { roughness: 0.6 });
  const addUnit = (x, z, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const bk = box(3.8, 3.9, 0.08, unitM, false); bk.position.set(0, 1.95, -0.32); g.add(bk);
    for (let lv = 0; lv < 5; lv++) {
      const y = 0.25 + lv * 0.78; const sh = box(3.8, 0.05, 0.7, unitM, false); sh.position.set(0, y, 0); g.add(sh);
      let px = -1.8; while (px < 1.7) { const w = 0.2 + 0.14 * r(), hh = 0.3 + 0.3 * r(); items.push({ g, x: px + w / 2, y: y + 0.025 + hh / 2, w, h: hh, c: cols[Math.floor(r() * cols.length)] }); px += w + 0.03; }
    }
  };
  for (const x of [-4.2, 0, 4.2]) addUnit(x, 8.0, Math.PI);
  for (const z of [-1.5, 2.5, 6.0]) addUnit(-6.0, z, Math.PI / 2);
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.4), M(0xffffff, { roughness: 0.5 }), items.length); inst.frustumCulled = false; scene.add(inst);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  items.forEach((it, i) => { it.g.updateMatrixWorld(true); m4.compose(it.g.localToWorld(V3(it.x, it.y, 0)), new THREE.Quaternion().setFromEuler(it.g.rotation), V3(it.w, it.h, 1)); inst.setMatrixAt(i, m4); inst.setColorAt(i, c.setHex(it.c)); });
  for (const z of [-2, 1.5, 5]) for (const x of [-3, 1, 5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.position.set(x, 7.2, z); scene.add(l); }
  // 平台（べんとう売り場）
  const table = box(2.9, TOP - 0.05, 1.5, M(0xdfe6ee, { roughness: 0.5 })); table.position.set(-0.92, (TOP - 0.05) / 2, 0); scene.add(table);
  const tray = box(2.9, 0.05, 1.5, M(0x9aa6b4, { roughness: 0.4 })); tray.position.set(-0.92, TOP - 0.025, 0); scene.add(tray);
  const rimM = M(0xffffff, { roughness: 0.3 });
  for (const z of [-0.76, 0.76]) { const rm = box(2.95, 0.12, 0.04, rimM); rm.position.set(-0.92, TOP + 0.03, z); scene.add(rm); }
  const signT = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#e5484d'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = `bold 88px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('おべんとう', w / 2, h / 2 + 4); });
  const skirt = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.6), M(0xffffff, { map: signT })); skirt.position.set(-0.92, 0.55, -0.76); skirt.rotation.y = Math.PI; scene.add(skirt);
  // レジ台
  const counter = box(1.0, TOP, 2.8, M(0xc89a68, { roughness: 0.5 })); counter.position.set(REG.x, TOP / 2, 2.3); scene.add(counter);
  const ctop = box(1.1, 0.06, 2.9, M(0x8a5a2b)); ctop.position.set(REG.x, TOP, 2.3); scene.add(ctop);
}

// ============ レジ（引き出し、札束、飛ぶお札） ============
function buildRegister(scene) {
  const g = new THREE.Group(); g.position.copy(REG); scene.add(g);
  const body = box(0.7, 0.32, 0.7, M(0x3a3f47)); body.position.set(0.05, 0.25, 0); g.add(body);
  const scr = box(0.05, 0.3, 0.5, M(0x222222)); scr.position.set(0.25, 0.6, 0); scr.rotation.z = 0.3; g.add(scr);
  const scrL = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.24), new THREE.MeshBasicMaterial({ color: 0x7fd6ff })); scrL.position.set(0.22, 0.6, 0); scrL.rotation.set(0, -Math.PI / 2, -0.3); g.add(scrL);
  const drawer = new THREE.Group(); g.add(drawer);
  const dr = box(0.6, 0.1, 0.62, M(0x2a2e35)); dr.position.y = 0.12; drawer.add(dr);
  const trayIn = box(0.54, 0.02, 0.56, M(0x50555e), false); trayIn.position.y = 0.175; drawer.add(trayIn);
  for (const z of [-0.09, 0.09]) { const dv = box(0.54, 0.06, 0.015, M(0x2a2e35), false); dv.position.set(0, 0.2, z); drawer.add(dv); }
  for (const z of [-0.18, 0, 0.18]) { const dv = box(0.015, 0.06, 0.16, M(0x2a2e35), false); dv.position.set(-0.12, 0.2, z); drawer.add(dv); }
  const stacks = [-0.15, 0, 0.15].map(z => { const s = box(0.4, 0.1, 0.12, M(0xa9d39b), false); s.position.set(0, 0.22, z); drawer.add(s); return s; });
  const N = 60, bills = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: billTex, side: THREE.DoubleSide, roughness: 0.7 }), N);
  bills.frustumCulled = false; scene.add(bills);
  const r = rng(77), bv = Array.from({ length: N }, () => ({ v: V3(-1.2 - 2.2 * r(), 2.6 + 2.4 * r(), (r() - 0.5) * 3.2), sp: [r() * 9, r() * 9, r() * 9] }));
  const D = new THREE.Object3D(), src = V3();
  function update(t, open, money) {
    drawer.position.x = -0.62 * open;
    stacks.forEach(s => { s.scale.set(1, Math.max(0.001, money), 1); s.position.y = 0.18 + 0.05 * money; s.visible = money > 0.02; });
    const flying = inRange(t, T.wide22, T.close) && (t < STEPS[6].at || t >= T.wide23);
    src.copy(REG).add(V3(-0.45, 0.35, 0));
    for (let i = 0; i < N; i++) {
      const s = t - T.wide22 - i * 0.025;
      if (!flying || s < 0) { D.position.set(0, -50, 0); D.scale.setScalar(0); }
      else { const u = s % 1.3, b = bv[i]; D.position.copy(src).addScaledVector(b.v, u); D.position.y -= 3.2 * u * u; D.rotation.set(b.sp[0] * u, b.sp[1] * u, b.sp[2] * u); D.scale.setScalar(D.position.y < 0.05 ? 0 : 1); }
      D.updateMatrix(); bills.setMatrixAt(i, D.matrix);
    }
    bills.instanceMatrix.needsUpdate = true;
  }
  return { update };
}

// ============ かご（山もりのべんとうつき） ============
const smallBento = (() => { const geo = new THREE.BoxGeometry(BW, BH, BD); return () => mesh(geo, [sideM, sideM, topM, sideM, sideM, sideM]); })();
function makeHeapBasket(seed) {
  const g = new THREE.Group(), red = M(0xe5484d, { roughness: 0.5 });
  const bw = 0.9, bh = 0.38, bd = 0.6;
  const bottom = box(bw - 0.1, 0.03, bd - 0.1, red); bottom.position.y = 0.015; g.add(bottom);
  for (const s of [-1, 1]) { const m = box(bw, bh, 0.03, red); m.position.set(0, bh / 2, s * bd / 2); g.add(m); const n = box(0.03, bh, bd, red); n.position.set(s * bw / 2, bh / 2, 0); g.add(n); }
  const r = rng(seed); const layers = [[0.02, 1], [0.17, 1], [0.32, 1], [0.47, 1], [0.62, 0.9], [0.77, 0.8], [0.92, 0.7]];
  layers.forEach(([y, s], i) => { const b = smallBento(); b.scale.setScalar(0.95 * s); b.position.set((r() - 0.5) * 0.12, y + 0.07, (r() - 0.5) * 0.06); b.rotation.y = (r() - 0.5) * 0.5 + (i % 2) * Math.PI; g.add(b); });
  return g;
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6f1e4);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.6, sun: 1.35, pos: [-3, 10, -7], range: 10 });
  buildStore(scene);
  const reg = buildRegister(scene);

  // べんとう
  const stTex = STEPS.map(s => stickerTex(s.pct));
  const stMats = stTex.map(m => new THREE.MeshStandardMaterial({ map: m, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }));
  const priceM = new THREE.MeshStandardMaterial({ map: priceTex, roughness: 0.6 });
  const bentos = SLOTS.map(([x, z], i) => {
    const g = makeBento(); g.position.set(x, TOP, z); scene.add(g);
    flatOn(g, priceM, 0.24, 0.12, -0.25, -0.18, BH + 0.047);
    let stickers;
    if (i === 0) { const r = rng(9); stickers = STEPS.map((s, k) => flatOn(g, stMats[k], 0.5, 0.5, 0.1 + (r() - 0.5) * 0.12, 0.02 + (r() - 0.5) * 0.08, BH + 0.05 + 0.003 * k, (r() - 0.5) * 0.6)); }
    else stickers = STEPS.map((s, k) => flatOn(g, stMats[k], 0.42, 0.42, 0.1, 0.03, BH + 0.05 + 0.003 * k, 0.15 * (i - 3)));
    return { g, stickers, home: V3(x, TOP, z) };
  });
  const target = bentos[0];
  const aBento = makeBento(); scene.add(aBento);        // 21時に客Aが買う1個
  const aSticker = flatOn(aBento, stMats[4], 0.42, 0.42, 0.1, 0.03, BH + 0.05, 0.3);
  // 次の日のシール（主人公が貼る）
  const nextSticker = flatOn(target.g, stMats[0], 0.5, 0.5, 0.05, 0.02, BH + 0.08, -0.15);

  // 人物
  const hero = makeFigure({ shirt: 0x2f7df6, cap: 0xffcf33, standing: true }); scene.add(hero.g);
  hero.cap.rotation.x = -0.25;
  const heroApron = addApron(hero, '');
  const mgr = makeFigure({ shirt: 0xf2f2f2, standing: true }); scene.add(mgr.g); addMustache(mgr);
  const mgrApron = addApron(mgr, '店長');
  const custCols = [0xe5484d, 0x22b573, 0x9b59b6, 0xff8a3d, 0x6b7280, 0xf27ca8, 0x8bd3ff, 0xf5b301];
  const custs = custCols.map((c, i) => {
    const f = makeFigure({ shirt: c, standing: true }); scene.add(f.g);
    const b = makeHeapBasket(30 + i); b.position.set(0, 1.0, 0.62); f.inner.add(b);
    return { f, b };
  });
  const GATHER = [V3(-1.0, 0, 1.5), V3(-1.95, 0, 1.4), V3(-0.5, 0, 2.4), V3(0.55, 0, 2.45)];
  const clerks = [0, 1].map(i => { const f = makeFigure({ shirt: 0xf2f2f2, standing: true }); scene.add(f.g); return f; });
  const clerkAprons = clerks.map(() => { const g = new THREE.Group(); const p = box(0.9, 1.05, 0.04, M(0x1f9d55)); p.position.y = 1.42; g.add(p); const s = box(0.5, 0.08, 0.3, M(0x1f9d55), false); s.position.y = 2.05; g.add(s); scene.add(g); return g; });
  const CLERK0 = [V3(3.6, 0, 4.4), V3(4.5, 0, 4.4)];

  // 小物：硬貨、かぎ、涙
  const coinM = M(0xd9dde2, { metalness: 0.8, roughness: 0.3 });
  const coins = [0, 1, 2].map(() => { const c = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 24), coinM); scene.add(c); return c; });
  const key = new THREE.Group(); scene.add(key);
  { const gold = M(0xf5c542, { metalness: 0.8, roughness: 0.3 });
    const ring = mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 24), gold); ring.position.x = -0.2; key.add(ring);
    const shaft = box(0.36, 0.05, 0.035, gold); shaft.position.x = 0.06; key.add(shaft);
    for (const x of [0.16, 0.22]) { const tooth = box(0.035, 0.09, 0.035, gold); tooth.position.set(x, -0.06, 0); key.add(tooth); }
    key.scale.setScalar(1.4); }
  const tearM = new THREE.MeshBasicMaterial({ color: 0x5ab8ff });
  const tears = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), tearM); scene.add(m); return m; });

  const stickPos = k => { const s = target.stickers[k]; target.g.updateMatrixWorld(true); return s.getWorldPosition(V3()); };
  const tmp = V3();

  function update(t) {
    const shot = TL.shotAt(t), next = t >= T.next;
    const k = TL.stepAt(t);

    // ---- べんとう ----
    bentos.forEach((b, i) => {
      b.g.position.copy(b.home); b.g.rotation.set(0, 0, 0);
      let vis = true;
      if (!next) {
        if (i === 1 && t >= T.reg21) vis = false;
        if (i > 0 && t >= T.wide22) vis = false;
      }
      b.g.scale.setScalar(vis ? 1 : 0);
      b.stickers.forEach((s, j) => {
        let sc = 0;
        if (!next) {
          if (i === 0) { const st = STEPS[j].at; sc = t >= st + STICK ? 1 : 0; if (inRange(t, st, st + STICK)) sc = 0; }
          else sc = j === k ? 1 : 0;
        }
        s.scale.setScalar(sc); s.position.y = BH + 0.05 + 0.003 * j;
      });
    });
    // 店長の手から天板へ飛ぶ途中のシール（target のシール k を動かす）
    // 次の日のシール
    nextSticker.scale.setScalar(next && t >= T.nextStick + STICK ? 1 : 0);

    // ---- 店長 ----
    const mg = mgr;
    rest(mg); mg.inner.rotation.set(0, 0, 0); mg.head.rotation.set(0, 0, 0); mgrApron.visible = !next;
    let mEye = [1, 1], mMouth = [1, 0.6];
    const sticking = shot.name === 'stick' || shot.name === 'cry';
    const crying = t >= STEPS[6].at && t < T.close;
    const tremble = t >= STEPS[4].at ? (t >= STEPS[5].at ? 0.06 : 0.035) : 0;
    if (next) {
      mg.g.position.copy(HERO); mg.g.rotation.y = Math.PI; foldArms(mg);
      mEye = [1.1, 0.35]; mMouth = [1.3, 0.3];
      mg.head.rotation.x = 0.12;
    } else if (sticking || (t < T.reg21 && shot.name !== 'reg')) {
      mg.g.position.copy(MGR_STICK); mg.g.rotation.y = -Math.PI / 2;
      // シールを貼る動き：段の頭から 0.3秒で貼り、0.25秒で戻す
      const sk = k >= 0 || t >= STEPS[0].at ? STEPS.findLast(s => t >= s.at) : null;
      if (sk) {
        const tau = t - sk.at, j = STEPS.indexOf(sk);
        const reach = sstep(-0.05, STICK - 0.05, tau) * (1 - sstep(STICK, STICK + 0.15, tau));
        mg.inner.rotation.x = 0.2 * reach;
        const st = target.stickers[j];
        const land = stickPos(j);
        if (tau >= 0 && tau < STICK) {
          // シールは手と一緒に上から降りてくる
          const f = sstep(0, STICK, tau);
          st.scale.setScalar(lerp(1.35, 1, f));
          st.position.y = BH + 0.05 + 0.003 * j + 0.55 * (1 - f);
        }
        const tgt = land.clone().add(V3(0.2, 0.12 + 0.55 * (1 - sstep(0, STICK, tau)), 0));
        if (tremble) tgt.add(V3(tremble * Math.sin(TAU * 11 * t), tremble * Math.sin(TAU * 9 * t + 1), tremble * Math.sin(TAU * 13 * t)));
        if (reach > 0.01) { const hp = V3(0.6, 1.4, 0.4); hp.applyAxisAngle(V3(0, 1, 0), -Math.PI / 2).add(mg.g.position); aim(mg, mg.armR, hp.lerp(tgt, reach)); }
      }
      mEye = t >= STEPS[4].at ? [1.3, 1.3] : [1, 1]; mMouth = t >= STEPS[4].at ? [1.2, 1.2] : [1, 0.6];
    } else {
      mg.g.position.copy(MGR_REG); mg.g.rotation.y = -Math.PI / 2;
      mEye = [1.3, 1.3]; mMouth = [1.2, 1.2];
    }
    if (crying) { mEye = [1.4, 0.15]; mMouth = [1.6, 1.4]; mg.head.rotation.x = -0.1; }
    if (tremble && !next) mg.inner.rotation.z = 0.02 * Math.sin(TAU * 12 * t);

    // ---- 主人公 ----
    const h = hero;
    rest(h); h.inner.rotation.set(0, 0, 0); h.head.rotation.set(0, 0, 0); heroApron.visible = next;
    let hEye = [1, 0.55], hMouth = [1.2, 0.4];
    if (next) {
      h.g.position.copy(MGR_STICK); h.g.rotation.y = -Math.PI / 2;
      const tau = t - T.nextStick, reach = sstep(-0.05, STICK - 0.05, tau) * (1 - sstep(STICK, STICK + 0.15, tau));
      h.g.rotation.y = -Math.PI / 2 - 0.7 * sstep(STICK + 0.4, STICK + 0.8, tau);
      h.inner.rotation.x = 0.2 * reach;
      if (reach > 0.01) { const land = nextSticker.getWorldPosition(V3()).add(V3(0, 0.12 + 0.55 * (1 - sstep(0, STICK, tau)), 0)); const hp = V3(0.6, 1.4, 0.4).applyAxisAngle(V3(0, 1, 0), -Math.PI / 2).add(h.g.position); aim(h, h.armR, hp.lerp(land, reach)); }
      if (inRange(tau, 0, STICK)) { const f = sstep(0, STICK, tau); nextSticker.scale.setScalar(lerp(1.35, 1, f)); nextSticker.position.y = BH + 0.08 + 0.55 * (1 - f); } else nextSticker.position.y = BH + 0.08;
      hEye = [1, 1]; hMouth = [1.3, 0.8];
    } else if (t < T.close) {
      h.g.position.copy(HERO); h.g.rotation.y = Math.PI; h.head.rotation.x = 0.3;
      // 18時：手を出しかけて引っこめる
      const rc = sstep(T.reach - 0.15, T.reach + 0.05, t) * (1 - sstep(T.reachBack, T.reachBack + 0.2, t));
      // 20時：手がぴくっ
      const tw = Math.max(...T.twitch.map(x => bump(t, x, 0.04)));
      h.armR.rotation.set(-0.95 * rc - 0.45 * tw, 0, 0.08); h.inner.rotation.x = 0.15 * rc;
      if (t >= T.reach && t < T.reachBack + 0.3) { hEye = [1.3, 1.3]; hMouth = [1, 1]; }
      if (t >= T.wide22) { hEye = [1.2, 0.5]; hMouth = [1.4, 0.3]; }
    } else if (t < T.reg2) {
      // 閉店まぎわ：最後の1個を取って、レジへ歩く
      const walk = sstep(T.walk, T.reg2, t);
      h.g.position.set(lerp(HERO.x, 2.4, walk), 0.05 * Math.abs(Math.sin(TAU * 3 * t)) * (walk > 0 && walk < 1 ? 1 : 0), lerp(HERO.z, 1.6, walk));
      h.g.rotation.y = lerp(Math.PI, Math.PI / 2, sstep(T.walk - 0.1, T.walk + 0.15, t));
      const gr = sstep(T.take - 0.25, T.take, t);
      h.inner.rotation.x = 0.35 * gr * (1 - sstep(T.take, T.walk, t));
      h.armR.rotation.set(-1.1 * gr, 0, 0.08); h.armL.rotation.set(-1.1 * sstep(T.take, T.walk, t), 0, -0.08);
      hEye = [1.3, 1.3]; hMouth = [1.5, 1.2];
    } else {
      h.g.position.copy(CUST_REG); h.g.rotation.y = Math.PI / 2;
      hEye = [1.1, 1.1]; hMouth = [1, 0.6];
      if (t >= T.keyGive) { const kk = sstep(T.keyGive, T.keyEnd, t); aim(h, h.armR, V3(CUST_REG.x + 0.55, 1.55, CUST_REG.z + 0.3).lerp(V3(CUST_REG.x + 0.75, 1.6, CUST_REG.z + 0.25), kk)); }
      if (t >= T.keyEnd) { hEye = [1.6, 1.6]; hMouth = [1, 1.8]; }
    }
    face(h, hEye, hMouth);
    // 最後の1個：手に持って運ぶ → レジ台に置く
    if (!next && t >= T.take) {
      if (t < T.reg2) { h.g.updateMatrixWorld(true); target.g.position.copy(handPos(h.armR)).lerp(handPos(h.armL), 0.5 * sstep(T.take, T.walk, t)).add(V3(0, 0.05, 0)); target.g.rotation.y = h.g.rotation.y - Math.PI; }
      else { target.g.position.set(3.1, TOP + 0.03, 1.3); target.g.rotation.y = 0; }
    }

    // 店長（閉店後のレジ）
    if (!next && t >= T.reg2) {
      const look = sstep(T.drawer, T.drawerEnd, t) * (1 - sstep(T.quiet, T.quiet + 0.2, t));
      mg.head.rotation.x = 0.45 * look; mg.inner.rotation.x = 0.1 * look;
      if (t >= T.quiet) { const think = sstep(T.quiet, T.quiet + 0.3, t); mg.head.rotation.z = 0.25 * think * Math.sin(Math.PI * clamp((t - T.quiet) / 0.8)); mEye = [1, 0.6]; mMouth = [0.8, 0.4]; }
      if (t >= T.key) { const kk = sstep(T.key, T.keyGive, t); aim(mg, mg.armR, V3(MGR_REG.x - 0.6, 1.4 + 0.25 * kk, MGR_REG.z + 0.25)); if (t >= T.keyGive) aim(mg, mg.armR, V3(MGR_REG.x - 0.6, 1.65, MGR_REG.z + 0.25).lerp(V3(CUST_REG.x + 0.9, 1.6, CUST_REG.z + 0.25), sstep(T.keyGive, T.keyEnd, t))); mEye = [1, 1]; mMouth = [1, 0.5]; }
    }
    // 21時：レジで硬貨を渡す
    if (shot.name === 'reg') { const hp = V3(3.85, 1.55, 1.35).lerp(V3(3.3, 1.55, 1.3), sstep(T.coin, T.coinEnd, t)); aim(mg, mg.armR, hp.clone().add(V3(tremble * Math.sin(TAU * 11 * t), 0, 0))); }
    face(mg, mEye, mMouth);

    // ---- 硬貨 ----
    coins.forEach((c, i) => {
      const on = shot.name === 'reg' && t >= T.coin - 0.2;
      c.scale.setScalar(on ? 1 : 0);
      if (!on) return;
      const f = sstep(T.coin, T.coinEnd, t);
      c.position.copy(V3(3.85, 1.55, 1.35).lerp(V3(3.25, 1.55, 1.3), f)).add(V3(0, 0.12 + 0.03 * i, 0.06 * (i - 1)));
      c.rotation.set(0.3, 0, 0.2 * i);
    });

    // ---- かぎ ----
    { const on = !next && t >= T.key && t < T.next; key.scale.setScalar(on ? 1.4 : 0);
      if (on) { const holder = t < T.keyEnd ? mg : h; holder.g.updateMatrixWorld(true); key.position.copy(handPos(holder.armR)).add(V3(0, 0.12, 0)); key.rotation.set(0, Math.PI / 2, 0.3 + 0.2 * Math.sin(t * 3)); } }

    // ---- 涙 ----
    tears.forEach((m, i) => {
      if (!crying) { m.scale.setScalar(0); return; }
      mg.g.updateMatrixWorld(true);
      const e = mg.eyes[i % 2].getWorldPosition(V3()), f = ((t * 2.2 + Math.floor(i / 2) / 5) % 1);
      m.position.copy(e).add(V3(-0.06, -0.05 - 0.75 * f * f, 0)); m.scale.setScalar(1 - 0.3 * f);
    });

    // ---- 客 ----
    custs.forEach(({ f, b }, i) => {
      let vis = false; f.g.rotation.y = Math.PI; rest(f); f.inner.rotation.set(0, 0, 0); b.visible = false;
      let eye = [1.1, 0.45], mouth = [1.3, 0.3];
      if (!next && t < T.close) {
        if (t >= T.wide22) {
          if (i < 8) { vis = true; f.g.position.copy(QUEUE(i)); f.g.rotation.y = i === 0 ? Math.PI / 2 : Math.PI + 0.45; b.visible = true; f.armR.rotation.x = f.armL.rotation.x = -0.75; eye = [1.2, 1.2]; mouth = [1.5, 1.6]; f.g.position.y = 0.06 * Math.max(0, Math.sin(TAU * (1.6 + 0.2 * i) * t)); }
        } else if (i < 4 && t >= T.gather - 0.1) {
          vis = true;
          if (i === 0 && t >= T.reg21) { f.g.position.copy(CUST_REG); f.g.rotation.y = Math.PI / 2; eye = [1.2, 0.4]; mouth = [1.6, 1.0]; aim(f, f.armR, V3(3.2, 1.5, 1.3)); }
          else {
            const w = sstep(T.gather, T.gatherEnd, t);
            f.g.position.copy(GATHER[i]).add(V3(0, 0.06 * Math.abs(Math.sin(TAU * 3 * t)) * (w < 1 ? 1 : 0), 4.5 * (1 - w)));
            const tw = Math.max(...T.twitch.map(x => bump(t, x + 0.02 * i, 0.04)));
            f.armR.rotation.x = -0.45 * tw; f.armL.rotation.x = -0.35 * tw;
            f.head.rotation.x = 0.25;
          }
        }
      }
      f.g.scale.setScalar(vis ? 1 : 0);
      face(f, eye, mouth);
    });
    // 客Aのべんとう（21時）
    aBento.scale.setScalar(shot.name === 'reg' ? 1 : 0); aBento.position.set(3.25, TOP + 0.03, 1.0); aBento.rotation.y = 0.3;
    // ---- 店員 ----
    clerks.forEach((f, i) => {
      const vis = !next && inRange(t, T.wide22, T.close);
      f.g.scale.setScalar(vis ? 1 : 0); rest(f); face(f, [1.3, 1.3], [1.2, 1.0]);
      const ap = clerkAprons[i];
      if (!vis) { ap.scale.setScalar(0); return; }
      const w = sstep(T.join + 0.12 * i, T.joinEnd + 0.12 * i, t);
      const q = QUEUE(8 + i);
      if (t < T.join) { f.g.position.copy(CLERK0[i]); f.g.rotation.y = Math.PI; }
      else { f.g.position.lerpVectors(CLERK0[i], q, w); f.g.position.y = 0.06 * Math.abs(Math.sin(TAU * 3 * t)) * (w < 1 ? 1 : 0); f.g.rotation.y = w < 1 ? Math.PI * 0.8 : Math.PI * 0.85; face(f, [1.1, 0.45], [1.3, 0.3]); }
      if (t >= T.apron - 0.05 && t < T.join) { f.armR.rotation.x = f.armL.rotation.x = -2.6 * sstep(T.apron - 0.1, T.apron + 0.05, t); }
      // エプロン：体についている → ぬいで上へ飛ぶ
      const tau = t - T.apron - 0.05 * i;
      ap.scale.setScalar(1);
      if (tau < 0) { f.g.updateMatrixWorld(true); ap.position.copy(f.inner.localToWorld(V3(0, 0, 0.53))); ap.rotation.set(0, f.g.rotation.y, 0); }
      else { ap.position.copy(CLERK0[i]).add(V3((i ? -0.9 : 0.9) * tau, 4.2 * tau - 4 * tau * tau, -0.53 - 0.6 * tau)); ap.rotation.set(5 * tau, Math.PI + 3 * tau, 2 * tau); if (ap.position.y < -2.5) ap.scale.setScalar(0); }
    });

    // ---- レジ ----
    let open = 0, money = 1;
    if (shot.name === 'reg' || inRange(t, T.wide22, T.close)) open = 1;
    if (inRange(t, T.wide22, T.close)) money = lerp(1, 0.1, sstep(T.wide22, T.close, t));
    if (t >= T.reg2) { open = sstep(T.drawer, T.drawerEnd, t); money = 0; }
    if (next) { open = 0; money = 1; }
    reg.update(t, open, money);

    // ---- カメラ ----
    const tau = t - shot.from;
    let pos, look, fov = 45;
    const B = V3(0, TOP + BH, 0.33);
    if (shot.name === 'stick' || shot.name === 'nstick') { pos = V3(0.0, 2.65, -0.3); look = V3(0.1, 1.23, 0.28); pos.lerp(B, 0.18 * sstep(0, 0.5, tau)); }
    else if (shot.name === 'cry') { pos = V3(-2.9, 3.3, -2.5); look = V3(0.4, 2.15, 0.15); pos.lerp(look, 0.15 * sstep(0, 0.6, tau)); }
    else if (shot.name === 'main') { pos = V3(-0.5, 3.7, -3.7); look = V3(0.0, 1.65, 0.75); pos.lerp(look, 0.04 * tau); }
    else if (shot.name === 'wide1') { pos = V3(-1.0, 4.3, -4.9); look = V3(-0.55, 1.6, 1.2); pos.lerp(look, 0.03 * tau); }
    else if (shot.name === 'reg') { pos = V3(0.6, 4.1, -2.2); look = V3(3.7, 2.0, 1.5); pos.lerp(look, 0.05 * tau); }
    else if (shot.name === 'store') { pos = V3(-2.2, 8.0, -6.8); look = V3(1.5, 1.2, 3.0); pos.lerp(look, 0.03 * tau); }
    else if (shot.name === 'store2') { pos = V3(-1.0, 10.5, -8.0); look = V3(2.9, 1.0, 4.0); pos.lerp(look, 0.03 * tau); }
    else if (shot.name === 'reg2') { pos = V3(5.9, 4.1, -1.8); look = V3(3.1, 1.95, 1.5); pos.lerp(look, 0.025 * tau); }
    else if (shot.name === 'side') { pos = V3(2.4, 4.0, -3.3); look = V3(3.6, 1.95, 1.3); pos.lerp(look, 0.03 * tau); }
    else if (shot.name === 'drawer') { pos = V3(REG.x - 0.55, TOP + 1.55, REG.z + 0.85); look = V3(REG.x - 0.6, TOP + 0.1, REG.z); pos.lerp(look, 0.08 * tau); }
    else if (shot.name === 'next') { pos = V3(0.5, 4.0, -4.6); look = V3(0.5, 1.75, 0.7); pos.lerp(look, 0.03 * tau); }
    else { pos = V3(0.5, 4.0, -4.6); look = V3(0.5, 1.75, 0.7); pos.lerp(look, 0.05 * tau); }
    cam.fov = fov; cam.updateProjectionMatrix();
    cam.position.copy(pos); cam.lookAt(look);
  }
  const samples = t => (inRange(t, T.wide22, T.close) ? 12 : 8);
  return { scene, cam, update, samples, bloom: () => 0.15, anchors: {} };
}

const HEADER = '値引きが1時間ごとに2倍';
const STAMPS = [
  ...STEPS.map((s, i) => [s.at + STICK, `${s.pct}%引き`, (i < 6 ? STEPS[i + 1].at + STICK : T.next) - (s.at + STICK)]),
  [T.nextStick + STICK, '10%引き', DUR - T.nextStick - STICK],
];

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'もしも値引きシールが<br><b>1時間ごとに2倍</b><br>になったら');
    ui.header(t, HEADER);
    if (t >= 1.6) {
      if (t >= T.next) {
        const on = t >= T.nextStick + STICK;
        ui.counter(t, { pill: '次の日 17時', num: on ? '450' : '500', unit: '円', popAt: on ? T.nextStick + STICK : T.next });
      } else {
        const k = TL.stepAt(t), s = STEPS[Math.max(0, k)];
        const price = k < 0 ? 500 : s.price, pay = price < 0;
        ui.counter(t, { pill: `${STEPS[Math.max(0, TL.STEPS.findLastIndex(x => t >= x.at))].h}時`, num: String(Math.abs(price)), unit: pay ? '円もらえる' : '円', color: pay ? '#ff5a3c' : '#ffe033', popAt: k < 0 ? 1.6 : s.at + STICK });
      }
    }
    ui.stamp(t, STAMPS);
    ui.fade(t, T.next, 0.35); ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
