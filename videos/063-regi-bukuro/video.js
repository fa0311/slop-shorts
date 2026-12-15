// 063 レジ袋が開かない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'レジ袋が開かない', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, DUR } = TL;

const TOP = 1.35;                         // 袋詰め台の天板の高さ
const HERO = V3(0, 0, -0.75);
const BASKET = V3(0.95, TOP, 0.72);
const CLOTH = V3(-0.55, TOP, 0.12);
const KID_X = -1.25;
const BAG = { w: 0.64, h: 0.62, ear: 0.26, d: 0.36 };
const SANS = '"Noto Sans CJK JP", sans-serif';
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const inRange = (t, a, b) => t >= a && t < b;
const DOWN = V3(0, -1, 0);

// ============ 店：床、奥と左の壁、商品の棚、吊り看板 ============
function buildStore(scene) {
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e9ebee'; g.fillRect(0, 0, w, h); g.fillStyle = '#d5d9df'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, [14, 14]);
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: tile, roughness: 0.35 }), false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xf3eee2, { roughness: 0.9 });
  const back = box(30, 9, 0.2, wallM, false); back.position.set(0, 4.5, -6.9); scene.add(back);
  const left = box(0.2, 9, 30, wallM, false); left.position.set(-7.5, 4.5, 0); scene.add(left);
  // 壁の上の色帯
  const band = box(30, 0.6, 0.05, M(0xe5484d), false); band.position.set(0, 5.6, -6.78); scene.add(band);
  const band2 = box(0.05, 0.6, 30, M(0xe5484d), false); band2.position.set(-7.38, 5.6, 0); scene.add(band2);
  // 商品の棚（色とりどりの箱を並べる）
  const cols = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xff8a3d, 0xffffff, 0x9b59b6, 0x8bd3ff, 0xf27ca8];
  const r = rng(63), items = [];
  const unitM = M(0xc9ced6, { roughness: 0.6 });
  const addUnit = (x, z, rotY) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const bk = box(3.8, 3.9, 0.08, unitM, false); bk.position.set(0, 1.95, -0.32); g.add(bk);
    for (let lv = 0; lv < 5; lv++) {
      const y = 0.25 + lv * 0.78;
      const sh = box(3.8, 0.05, 0.7, unitM, false); sh.position.set(0, y, 0); g.add(sh);
      let px = -1.8;
      while (px < 1.7) {
        const w = 0.2 + 0.14 * r(), hh = 0.3 + 0.3 * r();
        items.push({ g, x: px + w / 2, y: y + 0.025 + hh / 2, w, h: hh, c: cols[Math.floor(r() * cols.length)] });
        px += w + 0.03;
      }
    }
  };
  for (const x of [-4.2, 0, 4.2]) addUnit(x, -6.4, 0);
  for (const z of [-3.6, 0.6]) addUnit(-7.0, z, Math.PI / 2);
  const geo = new THREE.BoxGeometry(1, 1, 0.4), mat = M(0xffffff, { roughness: 0.5 });
  const inst = new THREE.InstancedMesh(geo, mat, items.length); inst.frustumCulled = false; scene.add(inst);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  items.forEach((it, i) => {
    it.g.updateMatrixWorld(true);
    m4.compose(it.g.localToWorld(V3(it.x, it.y, 0)), new THREE.Quaternion().setFromEuler(it.g.rotation), V3(it.w, it.h, 1));
    inst.setMatrixAt(i, m4); inst.setColorAt(i, c.setHex(it.c));
  });
  // 天井の照明
  for (const z of [-4, -1, 2]) for (const x of [-3, 1, 5]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.3), new THREE.MeshBasicMaterial({ color: 0xffffff })); l.position.set(x, 7.2, z); scene.add(l); }
  // 吊り看板「ふくろづめ」
  const sign = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#22b573'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.font = `bold 84px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ふくろづめ', w / 2, h / 2 + 4);
  });
  const sg = mesh(new THREE.BoxGeometry(2.0, 0.5, 0.05), [M(0x22b573), M(0x22b573), M(0x22b573), M(0x22b573), M(0xffffff, { map: sign }), M(0xffffff, { map: sign })], false);
  sg.position.set(0.6, 4.0, -0.4); scene.add(sg);
  for (const x of [-0.2, 1.4]) { const w = box(0.02, 3, 0.02, M(0x777777), false); w.position.set(x, 5.7, -0.4); scene.add(w); }
}

// ============ 袋詰め台 ============
function buildCounter(scene) {
  const top = box(6.0, 0.08, 1.6, M(0xc89a68, { roughness: 0.5 })); top.position.set(0.6, TOP - 0.04, 0.5); scene.add(top);
  const edge = box(6.0, 0.1, 0.04, M(0x8a96a3), false); edge.position.set(0.6, TOP - 0.05, 1.31); scene.add(edge);
  const body = box(5.9, TOP - 0.1, 1.4, M(0x5f7287, { roughness: 0.7 })); body.position.set(0.6, (TOP - 0.1) / 2, 0.5); scene.add(body);
  for (const x of [-1.6, 0.6, 2.8]) { const p = box(0.04, TOP - 0.3, 0.02, M(0x9aa4ae), false); p.position.set(x, (TOP - 0.1) / 2, 1.21); scene.add(p); }
}

// ============ レジ袋：前後の板（耳と U 字の口）、まち、底、内側の空洞 ============
function bagShape() {
  const { w, h, ear } = BAG, hw = w / 2, e = 0.16, s = new THREE.Shape();
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, h + ear); s.lineTo(hw - e, h + ear); s.lineTo(hw - e, h + 0.04);
  s.quadraticCurveTo(0, h - 0.16, -hw + e, h + 0.04); s.lineTo(-hw + e, h + ear); s.lineTo(-hw, h + ear); s.lineTo(-hw, 0);
  for (const sx of [-1, 1]) { const p = new THREE.Path(); p.absellipse(sx * (hw - 0.08), h + ear * 0.55, 0.04, 0.06, 0, TAU, true); s.holes.push(p); }
  return s;
}
const logoTex = canvasTex(512, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#1f9a5a'; g.font = `bold 50px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ありがとうございました', w / 2, h / 2 + 2); });
function makeBag(scene) {
  const { w, h, d } = BAG;
  const g = new THREE.Group(); scene.add(g);
  const body = new THREE.Group(); g.add(body);
  const film = new THREE.MeshStandardMaterial({ color: 0xf7f7f5, transparent: true, opacity: 0.85, side: THREE.DoubleSide, roughness: 0.4 });
  const shape = new THREE.ShapeGeometry(bagShape(), 16);
  for (const s of [1, -1]) { const p = mesh(shape, film); p.position.z = s * d / 2; body.add(p); }
  for (const s of [1, -1]) { const p = mesh(new THREE.PlaneGeometry(d, h), film); p.rotation.y = Math.PI / 2; p.position.set(s * w / 2, h / 2, 0); body.add(p); }
  const bottom = mesh(new THREE.PlaneGeometry(w, d), film); bottom.rotation.x = -Math.PI / 2; bottom.position.y = 0.004; body.add(bottom);
  const inner = mesh(new THREE.BoxGeometry(w - 0.02, h - 0.02, d - 0.02), M(0x8f9aa6, { side: THREE.BackSide, roughness: 0.8 }), false); inner.position.y = h / 2; body.add(inner);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.1), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, depthWrite: false })); logo.position.set(0, h * 0.42, d / 2 + 0.004); body.add(logo);
  // open：0（ぺたんこ）〜1（開いて奥行が出る）。sx：もむときの幅の縮み
  function set(open, sx = 1) {
    body.scale.set(sx, 1, lerp(0.05, 1, clamp(open, 0, 1.2)));
    inner.visible = open > 0.12;
  }
  set(0);
  return { g, body, set };
}

// ============ 指つきの手（人形の丸い手と置き換える） ============
function addHands(fig, skin = 0xffd9b3) {
  const out = [];
  for (const [arm, side] of [[fig.armR, 1], [fig.armL, -1]]) {
    arm.children[1].visible = false;
    const g = new THREE.Group(); g.position.y = -0.84; g.rotation.x = Math.PI; arm.add(g);
    const skinM = M(skin, { roughness: 0.7 });
    const palm = mesh(new THREE.SphereGeometry(0.15, 20, 14), skinM); palm.scale.set(1, 1.05, 0.62); g.add(palm);
    const fingers = new THREE.Group(); g.add(fingers);
    for (let i = 0; i < 4; i++) { const f = mesh(new THREE.CapsuleGeometry(0.036, 0.11 - 0.012 * Math.abs(i - 1.5), 4, 8), skinM); f.position.set(-0.075 + 0.05 * i, 0.19, 0); fingers.add(f); }
    const thumb = mesh(new THREE.CapsuleGeometry(0.04, 0.1, 4, 8), skinM); thumb.position.set(-side * 0.14, 0.05, 0.03); thumb.rotation.z = side * 0.7; g.add(thumb);
    out.push({ g, fingers, thumb, side });
  }
  return out;
}
// 腕を、手が target（世界座標）に向かうように回す
function aim(fig, arm, target) {
  fig.g.updateMatrixWorld(true);
  const local = fig.inner.worldToLocal(target.clone()).sub(arm.position);
  arm.quaternion.setFromUnitVectors(DOWN, local.normalize());
}

// ============ かごと商品（牛乳、ねぎ、卵のパック、アイス） ============
function buildBasket(scene, pos, s = 1, withIce = true, full = true) {
  const g = new THREE.Group(); g.position.copy(pos); g.scale.setScalar(s); scene.add(g);
  const red = M(0xe5484d, { roughness: 0.5 });
  const bw = 0.9, bh = 0.38, bd = 0.6;
  const bottom = box(bw - 0.1, 0.03, bd - 0.1, red); bottom.position.y = 0.015; g.add(bottom);
  const wall = (w, d, x, z, rx) => { const m = box(w, bh, d, red); m.position.set(x, bh / 2, z); m.rotation.x = rx; g.add(m); };
  wall(bw, 0.03, 0, bd / 2, -0.12); wall(bw, 0.03, 0, -bd / 2, 0.12);
  for (const sx of [-1, 1]) { const m = box(0.03, bh, bd, red); m.position.set(sx * bw / 2, bh / 2, 0); m.rotation.z = -sx * 0.12; g.add(m); }
  const rim = box(bw + 0.06, 0.03, 0.04, M(0xc13a3f)); rim.position.set(0, bh, bd / 2 + 0.03); g.add(rim);
  if (!full) return { g, dome: null };
  const milkTex = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f7df6'; c.fillRect(0, 0, w, 70); c.font = `bold 52px ${SANS}`; c.textAlign = 'center'; c.fillText('牛乳', w / 2, 170); });
  const milk = box(0.22, 0.46, 0.22, M(0xffffff, { map: milkTex })); milk.position.set(-0.26, 0.25, -0.08); g.add(milk);
  const gable = mesh(new THREE.CylinderGeometry(0.0, 0.16, 0.1, 4, 1), M(0x2f7df6)); gable.rotation.y = Math.PI / 4; gable.position.set(-0.26, 0.53, -0.08); g.add(gable);
  // ねぎ（白い根元と緑の葉）
  const negi = new THREE.Group(); negi.position.set(0.18, 0.3, -0.12); negi.rotation.z = 0.75; g.add(negi);
  const wh = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.6, 12), M(0xf5f5ea)); wh.position.y = -0.2; negi.add(wh);
  const gr = mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.65, 12), M(0x3f9a3a)); gr.position.y = 0.42; negi.add(gr);
  // 卵のパック
  const eggs = new THREE.Group(); eggs.position.set(0.15, 0.4, 0.14); eggs.rotation.x = -0.25; g.add(eggs);
  eggs.add(box(0.46, 0.12, 0.2, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1 })));
  for (let i = 0; i < 10; i++) { const e = mesh(new THREE.SphereGeometry(0.04, 12, 10), M(0xf3e6d0)); e.scale.y = 1.25; e.position.set(-0.17 + 0.085 * (i % 5), 0, i < 5 ? -0.045 : 0.045); eggs.add(e); }
  let dome = null;
  if (withIce) {
    const cupTex = canvasTex(256, 64, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#f27ca8'; c.fillRect(0, 20, w, 24); });
    const cup = mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.18, 24), M(0xffffff, { map: cupTex })); cup.position.set(-0.22, 0.4, 0.17); g.add(cup);
    dome = mesh(new THREE.SphereGeometry(0.15, 24, 12, 0, TAU, 0, Math.PI / 2), M(0xf7b6c8, { roughness: 0.4 })); dome.position.set(-0.22, 0.49, 0.17); g.add(dome);
  }
  return { g, dome };
}

// ============ 水たまり（アイスがとけた）としずく ============
function buildPuddle(scene) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xf2a9c0, transparent: true, opacity: 0.9, roughness: 0.05, metalness: 0.1 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.012, 40), mat); top.position.set(BASKET.x, TOP + 0.006, BASKET.z + 0.05); scene.add(top);
  const fl = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.01, 40), mat); fl.position.set(BASKET.x, 0.006, 1.6); scene.add(fl);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), mat); stream.position.set(BASKET.x, TOP / 2, 1.33); scene.add(stream);
  const drops = [0, 1, 2].map(() => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), mat); scene.add(d); return d; });
  return t => {
    const r = 0.06 + 0.48 * sstep(14.2, 17.0, t);
    top.scale.set(r, 1, r);
    const fr = 0.35 * sstep(16.4, 17.4, t); fl.scale.set(Math.max(0.001, fr), 1, Math.max(0.001, fr));
    const on = t > 16.35;
    stream.scale.set(on ? 1 : 0.001, on ? TOP : 0.001, on ? 1 : 0.001);
    drops.forEach((d, i) => { const f = ((t - 16.35) * 1.6 + i / 3) % 1; d.position.set(BASKET.x, TOP - TOP * f * f, 1.34); d.scale.setScalar(on ? 1 : 0); });
  };
}

// ============ 息の線 ============
function buildWind(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  return [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), mat.clone()); scene.add(m); return m; });
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf3eee2);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [2, 10, 7], range: 9 });
  buildStore(scene); buildCounter(scene);
  const basket = buildBasket(scene, BASKET);
  const kidBasket = buildBasket(scene, V3(-1.3, TOP, 0.62), 0.5, false, false);
  const puddle = buildPuddle(scene);
  const cloth = mesh(new RoundedBoxGeometry(0.45, 0.06, 0.32, 3, 0.025), M(0x3fa34d, { roughness: 0.95 })); cloth.position.set(CLOTH.x, TOP + 0.03, CLOTH.z); scene.add(cloth);
  const wind = buildWind(scene);

  const hero = makeFigure({ shirt: 0x2f7df6, standing: true }); hero.g.position.copy(HERO); scene.add(hero.g);
  const heroHands = addHands(hero);
  const bag = makeBag(scene);

  const kid = makeFigure({ shirt: 0xffc83d, standing: true }); kid.g.scale.setScalar(0.75); scene.add(kid.g);
  addHands(kid);
  const kidBag = makeBag(scene);
  // 子どもが袋に入れる物（牛乳とりんご）
  const kMilk = box(0.14, 0.26, 0.14, M(0xffffff)); scene.add(kMilk);
  const kMilkTop = box(0.142, 0.06, 0.142, M(0x2f7df6), false); kMilk.add(kMilkTop); kMilkTop.position.y = 0.1;
  const kApple = mesh(new THREE.SphereGeometry(0.1, 16, 12), M(0xd7263d, { roughness: 0.4 })); scene.add(kApple);

  // 並ぶ人
  const qCols = [0x22b573, 0xff8a3d, 0x9b59b6, 0x6b7280, 0xf27ca8];
  const queue = qCols.map((c, i) => {
    const f = makeFigure({ shirt: c, standing: true }); scene.add(f.g);
    const b = box(0.6, 0.3, 0.4, M(0xe5484d)); b.position.set(0, 1.15, 0.62); f.inner.add(b);
    f.armR.rotation.x = f.armL.rotation.x = -0.75;
    return { f, at: TL.QUEUE[i], pos: V3(-1.1 - 0.8 * i, 0, -1.6 - 0.55 * i) };
  });

  const tmp = V3();
  const bagLocal = (b, x, y, z) => { b.g.updateMatrixWorld(true); return b.g.localToWorld(V3(x, y, z)); };
  const EAR_X = BAG.w / 2 - 0.08, EAR_Y = BAG.h + BAG.ear * 0.55;

  // ---- 袋の姿勢 ----
  function poseBag(t) {
    let pos = V3(0, 1.42, -0.05), rx = 0, rz = 0, open = 0, sx = 1;
    if (inRange(t, T.knead, T.shake)) sx = 1 - 0.15 * (1 - Math.cos(TAU * 2 * (t - T.knead)));
    if (inRange(t, T.shake, T.blow)) { const k = Math.sin(TAU * 3 * (t - T.shake)) * sstep(T.shake, T.shake + 0.15, t) * (1 - sstep(T.blow - 0.15, T.blow, t)); pos.y += 0.12 * k; rz = 0.2 * k; }
    if (inRange(t, T.blow, T.blowEnd + 0.3)) { pos.lerp(V3(0, 1.37, 0.12), sstep(T.blow, T.blow + 0.2, t) * (1 - sstep(T.blowEnd, T.blowEnd + 0.2, t))); }
    if (inRange(t, T.blow, T.blowEnd + 0.3)) open = 0.5 * sstep(T.puff, T.puffTop, t) * (1 - sstep(T.flat, T.flatEnd, t));
    // 台に寝かせる → ひとりでに立って開く → ぺたん
    const lay = sstep(T.putDown, T.putDownEnd, t);
    const rise = sstep(T.open, T.openEnd, t), over = bump(t, T.openEnd - 0.05, 0.1);
    const shut = sstep(T.shut, T.shutEnd, t);
    if (t >= T.putDown) {
      const lyingP = V3(0, TOP + 0.02, -0.05);
      pos = pos.lerp(lyingP, lay);
      rx = (Math.PI / 2) * lay * (1 - rise) - 0.12 * over + (Math.PI / 2) * shut;
      open = (rise + 0.12 * over) * (1 - shut);
    }
    bag.g.position.copy(pos); bag.g.rotation.set(rx, 0, rz); bag.set(open, sx);
  }

  // ---- 主人公 ----
  function poseHero(t) {
    const h = hero;
    h.inner.rotation.set(0, 0, 0); h.inner.position.set(0, 0, 0); h.head.rotation.set(0, 0, 0);
    let eye = [1, 1], mouth = [1, 1];
    const [hr, hl] = heroHands;
    hr.g.rotation.y = 0; hl.g.rotation.y = 0;
    hr.fingers.position.set(0, 0, 0); hr.thumb.position.y = 0.05;
    let R = bagLocal(bag, EAR_X, EAR_Y, 0.06), L = bagLocal(bag, -EAR_X, EAR_Y, 0.06);
    // こする：右手は口のまん中を、親指と人さし指で
    const rubbing = TL.RUBS.some(([a, b]) => inRange(t, a, b));
    if (rubbing) {
      const w = Math.sin(TAU * TL.RUB_HZ * t);
      R = bagLocal(bag, 0.1 + 0.02 * w, BAG.h - 0.02, 0.12);
      hr.fingers.position.x = 0.06 * w; hr.thumb.position.y = 0.05 - 0.05 * w;
      hr.g.rotation.y = 1.2;
      eye = [1, 0.75]; mouth = [1.2, 0.5];
    }
    // なめかける → まわりを見る → ふきん
    if (inRange(t, T.lick - 0.05, T.clothEnd + 0.2)) {
      const up = sstep(T.lick, T.lickEnd, t) * (1 - sstep(T.lookEnd, T.cloth, t));
      const toCloth = sstep(T.cloth, T.cloth + 0.3, t) * (1 - sstep(T.clothEnd, T.clothEnd + 0.2, t));
      h.inner.rotation.x = 0.12 * toCloth; h.inner.rotation.y = -0.15 * toCloth;
      const mouthP = V3(-0.08, 2.32, HERO.z + 0.62), clothP = V3(CLOTH.x, TOP + 0.2 - 0.06 * bump(t, 6.0, 0.08), CLOTH.z);
      L = L.clone().lerp(mouthP, up).lerp(clothP, toCloth);
      const lk = inRange(t, T.look, T.lookEnd) ? Math.sin(TAU * (t - T.look) / (T.lookEnd - T.look)) : 0;
      h.head.rotation.y = 0.7 * lk;
      eye = up > 0.5 ? [1.3, 1.3] : [1, 1]; mouth = up > 0.5 && t < T.look ? [1.2, 1.8] : [1, 0.6];
    }
    // もむ：両手を袋の横腹に
    if (inRange(t, T.knead, T.shake)) {
      const sx = 1 - 0.15 * (1 - Math.cos(TAU * 2 * (t - T.knead)));
      R = bagLocal(bag, BAG.w / 2 * sx + 0.02, 0.5, 0.1); L = bagLocal(bag, -BAG.w / 2 * sx - 0.02, 0.5, 0.1);
      hr.g.rotation.y = 1.4; hl.g.rotation.y = -1.4;
      eye = [1, 0.6]; mouth = [1.4, 0.4];
    }
    if (inRange(t, T.shake, T.blow)) { eye = [1.2, 1.2]; mouth = [1.2, 1.2]; }
    // 吹く
    if (inRange(t, T.blow, T.blowEnd)) {
      const k = sstep(T.blow, T.blow + 0.2, t) * (1 - sstep(T.blowEnd - 0.2, T.blowEnd, t));
      h.inner.rotation.x = 0.1 * k; h.head.rotation.x = 0.3 * k;
      mouth = [lerp(1, 0.7, k), lerp(1, 2.2, k)]; eye = [1, lerp(1, 0.5, k)];
      if (t > T.puff && t < T.flat + 0.1) eye = [1.5, 1.5];
    }
    if (inRange(t, T.blowEnd, T.watch)) { eye = [1, 0.4]; mouth = [1.4, 0.3]; }
    // 子どもを見る
    if (inRange(t, T.watch, T.queue)) {
      const k = sstep(T.watch, T.watch + 0.25, t) * (1 - sstep(T.kidOut + 0.5, T.queue, t));
      h.head.rotation.y = -0.85 * k; h.inner.rotation.y = -0.2 * k;
      eye = [lerp(1, 1.55, k), lerp(1, 1.55, k)]; mouth = [1.2, lerp(1, 2.0, k)];
    }
    if (inRange(t, T.queue, T.putDown)) { eye = [1, 0.45]; mouth = [1.4, 0.3]; h.head.rotation.x = 0.15; }
    // 袋を置いて、顔をおおう → 指のすき間から見る → そっと手を伸ばす
    if (t >= T.putDown) {
      const cov = sstep(T.cover, T.coverEnd, t), peek = sstep(T.peek, T.peekEnd, t), reach = sstep(T.reach, T.reachEnd, t);
      const spread = 0.12 * peek;
      const fR = V3(0.17 + spread, 2.6, HERO.z + 0.62), fL = V3(-0.17 - spread, 2.6, HERO.z + 0.62);
      R = R.clone().lerp(fR, cov); L = L.clone().lerp(fL, cov);
      R.lerp(V3(0.12, TOP + 0.75, 0.15), reach); L.lerp(V3(-0.3, 2.1, HERO.z + 0.7), reach * 0.6);
      h.head.rotation.x = 0.2 * cov * (1 - peek);
      h.inner.rotation.x = 0.15 * reach;
      eye = t >= T.peek ? [1.5, 1.5] : [1, 0.5]; mouth = t >= T.peek ? [1, 1.5] : [1.3, 0.3];
      if (t >= T.reach) mouth = [0.8, 0.8];
      if (t >= T.lineEyes) { eye = [1.9, 0.13]; mouth = [1.6, 0.25]; }
    }
    aim(h, h.armR, R); aim(h, h.armL, L);
    h.eyes.forEach(e => e.scale.set(eye[0], eye[1], 1));
    h.mouth.scale.set(mouth[0], 0.5 * mouth[1], 0.4);
    return { R };
  }

  // ---- 子ども ----
  function poseKid(t) {
    let x = -6, rotY = Math.PI / 2;
    if (t >= T.kid) {
      x = lerp(-6, KID_X, sstep(T.kid, T.kidIn, t)) - 3.5 * sstep(T.kidOut, T.kidGone, t);
      rotY = t < T.kidIn ? Math.PI / 2 : t < T.kidOut ? lerp(Math.PI / 2, 0, sstep(T.kidIn - 0.15, T.kidIn + 0.1, t)) : lerp(0, -Math.PI / 2, sstep(T.kidOut, T.kidOut + 0.15, t));
    }
    const walking = inRange(t, T.kid, T.kidIn) || inRange(t, T.kidOut, T.kidGone);
    kid.g.position.set(x, walking ? 0.06 * Math.abs(Math.sin(TAU * 3 * t)) : 0, -0.7);
    kid.g.rotation.y = rotY;
    // 子どもの袋：寝かせて置いてある → ぱっと立って開く → 持って去る
    const op = sstep(T.kidOpen, T.kidOpenEnd, t), carry = sstep(T.kidOut, T.kidOut + 0.25, t);
    const bp = V3(KID_X, TOP + 0.01, -0.15).lerp(V3(x, 0.2, -0.25), carry);
    kidBag.g.position.copy(bp); kidBag.g.scale.setScalar(0.75);
    kidBag.g.rotation.set(Math.PI / 2 * (1 - op), 0, 0);
    kidBag.set(op + 0.15 * bump(t, T.kidOpenEnd, 0.06));
    // 牛乳とりんごが袋に飛び込む
    const drop = (m, t0, from) => {
      const k = sstep(t0, t0 + 0.3, t);
      const inBag = bagLocal(kidBag, m === kMilk ? -0.12 : 0.14, 0.18, 0);
      const p = from.clone().lerp(inBag, k); p.y += 0.5 * Math.sin(Math.PI * k);
      m.position.copy(p);
    };
    drop(kMilk, T.kidPut, V3(-1.4, TOP + 0.15, 0.62)); drop(kApple, T.kidPut + 0.3, V3(-1.2, TOP + 0.12, 0.62));
    // 腕
    const R = bagLocal(kidBag, 0.29, EAR_Y, 0.05), L = bagLocal(kidBag, -0.29, EAR_Y, 0.05);
    if (t < T.kidIn + 0.05) { kid.armR.quaternion.identity(); kid.armL.quaternion.identity(); kid.armR.rotation.x = 0.4 * Math.sin(TAU * 1.5 * t); kid.armL.rotation.x = -kid.armR.rotation.x; }
    else if (t < T.kidOut) { aim(kid, kid.armR, R); aim(kid, kid.armL, L); }
    else { aim(kid, kid.armR, R); kid.armL.quaternion.identity(); }
    const happy = t > T.kidOpen;
    kid.eyes.forEach(e => e.scale.set(1, happy ? 0.4 : 1, 1)); kid.mouth.scale.set(1.5, happy ? 1.0 : 0.5, 0.4);
  }

  function poseQueue(t) {
    queue.forEach(({ f, at, pos }, i) => {
      const k = sstep(at - 0.5, at, t);
      f.g.scale.setScalar(t < at - 0.5 ? 0 : 1);
      f.g.position.set(lerp(-6.5, pos.x, k), k < 1 ? 0.06 * Math.abs(Math.sin(TAU * 3 * t)) : 0.03 * Math.max(0, Math.sin(TAU * (1.5 + 0.3 * i) * t)), pos.z);
      f.g.rotation.y = k < 1 ? Math.PI / 2 : 0.35;
      f.head.rotation.y = 0.1 * Math.sin(t * 2 + i);
      f.eyes.forEach(e => e.scale.set(1.1, 0.35, 1)); f.mouth.scale.set(1.6, 0.18, 0.4);
    });
  }

  function update(t) {
    poseBag(t);
    const { R } = poseHero(t);
    poseKid(t); poseQueue(t);
    puddle(t);
    if (basket.dome) { const m = sstep(15.0, 17.0, t); basket.dome.scale.set(1 + 0.35 * m, 1 - 0.85 * m, 1 + 0.35 * m); }
    // 息の線：口から袋の口へ
    const wk = inRange(t, T.blow + 0.1, T.puffTop + 0.05) ? 1 : 0;
    hero.mouth.getWorldPosition(tmp);
    const to = bagLocal(bag, 0, BAG.h + 0.05, 0);
    wind.forEach((m, i) => {
      const f = ((t - T.blow) * 2.5 + i / wind.length) % 1;
      m.position.copy(tmp).lerp(to, f); m.position.x += 0.08 * (i - 1.5);
      m.lookAt(to); m.rotateX(Math.PI / 2);
      m.material.opacity = wk * 0.9 * Math.sin(Math.PI * f);
    });
    // カメラ
    const shot = TL.shotAt(t), tau = t - shot.from;
    let pos, look;
    if (shot.name === 'close') { pos = V3(0.25, 2.95, 1.75); look = V3(0.02, 2.0, -0.05); pos.lerp(look, 0.06 * tau / 2); }
    else if (shot.name === 'mid') { pos = V3(0.4, 3.1, 4.3); look = V3(0.2, 2.4, 0.1); pos.lerp(look, 0.04 * tau); }
    else if (shot.name === 'kid') { pos = V3(-0.8, 2.6, 4.3); look = V3(-0.75, 2.1, -0.3); pos.lerp(look, 0.02 * tau); }
    else if (shot.name === 'queue') { pos = V3(0.6, 3.6, 6.8); look = V3(-1.55, 1.8, -1.9); pos.lerp(look, 0.03 * tau); }
    else if (shot.name === 'ice') { pos = V3(BASKET.x + 0.8, 3.0, 3.1); look = V3(BASKET.x - 0.1, 1.3, BASKET.z + 0.35); pos.lerp(look, 0.08 * tau); }
    else { pos = V3(0.35, 2.95, 3.6); look = V3(0.05, 2.2, -0.1); pos.lerp(look, 0.03 * tau); }
    cam.position.copy(pos); cam.lookAt(look);
  }
  const samples = t => (inRange(t, T.shake, T.blow) || inRange(t, T.open, T.openEnd) || inRange(t, T.shut, T.shutEnd + 0.1) ? 16 : 8);
  const anchors = {
    hand: () => heroHands[0].g.getWorldPosition(V3()).add(V3(0, 0.22, 0)),
    bag: () => bagLocal(bag, 0, BAG.h + BAG.ear + 0.1, 0),
  };
  return { scene, cam, update, samples, bloom: () => 0.15, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>レジ袋</b>が<br>開かない', TL.TITLE);
    ui.header(t, 'レジ袋が開かない', { from: TL.TITLE.to });
    if (t >= TL.TITLE.to - 0.1) { const e = TL.elapsedAt(t); ui.counter(t, { pill: '経過', num: e.num, unit: e.unit, popAt: e.popAt }); }
    ui.bubble(t, [[1.8, 4.1, 'シャカシャカ'], [6.5, 7.9, 'シャカシャカ']], main.anchors.hand(), main.cam, 0);
    ui.bubble(t, [[T.open + 0.05, T.open + 1.0, 'ポッ']], main.anchors.bag(), main.cam, 1);
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
