// 005 もしも「温めますか？」に「はい」と言うたび2倍熱くなったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars, makeEarth } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも「温めますか？」に「はい」と言うたび2倍熱くなったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, HAI, T } = TL;

// 冷やし中華の文字（落ちの弁当の上面）
const hiyashiTex = (w, h) => canvasTex(w, h, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#d7263d'; g.font = `bold ${Math.round(w * 0.18)}px "Noto Sans CJK JP"`; g.fillText('冷やし中華', w / 2, h / 2);
});
// 発光する材質（光る物は MeshBasicMaterial の色を明るくして bloom に拾わせる）
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const PRODUCT_COLS = [0xe5484d, 0x2f7df6, 0x22b573, 0xf5b301, 0x9b59b6, 0xff8a00, 0xffffff];

// 人物2人（店員と客）。shirt は [店員, 客]
function makePair(scene, shirts) {
  const clerk = makeFigure({ shirt: shirts[0], cap: 0x1f9d55, standing: true });
  clerk.g.position.set(-1.15, 0, 0); clerk.g.rotation.y = Math.PI / 2; scene.add(clerk.g);
  const cust = makeFigure({ shirt: shirts[1], standing: true });
  cust.g.position.set(1.15, 0, 0); cust.g.rotation.y = -Math.PI / 2; scene.add(cust.g);
  cust.head.rotation.x = 0.35;
  return { clerk, cust };
}
// 吹き出しは頭の上。画面の端で切れないよう、中央寄りに 0.35 ずらす
const headTop = f => () => { const p = f.head.getWorldPosition(V3()); return p.add(V3(-Math.sign(p.x) * 0.35, 0.9, 0)); };

// 奥の棚：棚板4段に商品を14個ずつ。商品は溶ける場面で上の段から落ちる
const SHELF_Y = [4.0, 3.0, 2.0, 1.0], SHELF_Z = -1.7;
function makeShelves(scene) {
  const white = M(0xffffff, { roughness: 0.5 });
  for (const y of SHELF_Y) { const b = mesh(new THREE.BoxGeometry(7, 0.08, 0.6), white); b.position.set(0, y, SHELF_Z); scene.add(b); }
  for (const x of [-3.54, 3.54]) { const p = mesh(new THREE.BoxGeometry(0.08, 4.3, 0.6), white); p.position.set(x, 2.15, SHELF_Z); scene.add(p); }
  const mats = PRODUCT_COLS.map(c => M(c, { roughness: 0.45 }));
  const r = rng(51), items = [];
  SHELF_Y.forEach((y, s) => {
    for (let i = 0; i < 14; i++) {
      const w = 0.3 + 0.1 * r(), h = 0.4 + 0.3 * r(), mat = mats[Math.floor(r() * mats.length)];
      const geo = i % 2 ? new THREE.CylinderGeometry(w / 2, w / 2, h, 20) : new THREE.BoxGeometry(w, h, 0.3);
      const m = mesh(geo, mat); scene.add(m);
      // 落ち始めは上の段ほど早く、同じ段の中でも少しずつずらす（0〜1.2秒）
      items.push({ m, x: -3.25 + i * 0.5, y0: y + 0.04 + h / 2, h, fall: T.melt + s * 0.3 + 0.3 * r() });
    }
  });
  return t => { for (const it of items) { const tau = Math.max(0, t - it.fall); it.m.position.set(it.x, Math.max(it.h / 2, it.y0 - 6 * tau * tau), SHELF_Z); } };
}

// レンジ：扉の枠・取っ手・操作盤つき。窓の中で弁当が回る
function makeOven() {
  const g = new THREE.Group();
  const bodyM = M(0xf2f2f2, { emissive: 0xffffff, emissiveIntensity: 0 });
  // 窓の穴（x -0.45〜0.25、y -0.25〜0.25）を空けて本体を組む
  const slab = (w, h, d, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), bodyM); m.position.set(x, y, z); g.add(m); };
  slab(1.0, 0.15, 0.8, 0, 0.325, 0); slab(1.0, 0.15, 0.8, 0, -0.325, 0);
  slab(0.05, 0.5, 0.8, -0.475, 0, 0); slab(0.25, 0.5, 0.8, 0.375, 0, 0); slab(0.7, 0.5, 0.05, -0.1, 0, -0.375);
  // 庫内（窓の色で光る）
  const inM = new THREE.MeshBasicMaterial({ color: 0x444444, side: THREE.BackSide });
  const cav = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.75), inM); cav.position.set(-0.1, 0, 0.02); g.add(cav);
  const plate = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 32), M(0xdddddd, { roughness: 0.2 }), false); plate.position.set(-0.1, -0.24, 0); g.add(plate);
  const bento = mesh(new THREE.BoxGeometry(0.5, 0.1, 0.35), M(0x151515, { roughness: 0.4 }), false); bento.position.set(-0.1, -0.18, 0); g.add(bento);
  // ガラス
  const glassM = new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35, depthWrite: false });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), glassM); glass.position.set(-0.1, 0, 0.401); g.add(glass);
  // 扉の枠（窓のまわりの濃い灰の縁）と取っ手
  const dark = M(0x3a3d42, { roughness: 0.4 });
  const fr = (w, h, x, y) => { const m = mesh(new THREE.BoxGeometry(w, h, 0.03), dark, false); m.position.set(x, y, 0.41); g.add(m); };
  fr(0.82, 0.06, -0.1, 0.28); fr(0.82, 0.06, -0.1, -0.28); fr(0.06, 0.5, -0.48, 0); fr(0.06, 0.5, 0.28, 0);
  const handle = mesh(new THREE.BoxGeometry(0.04, 0.42, 0.06), M(0xb8bcc4, { metalness: 0.6, roughness: 0.3 }), false); handle.position.set(0.24, 0, 0.45); g.add(handle);
  // 操作盤：濃い灰の板に緑の表示と丸いつまみ
  const panel = mesh(new THREE.BoxGeometry(0.16, 0.62, 0.02), dark, false); panel.position.set(0.4, 0, 0.405); g.add(panel);
  const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), glowM(0x3dff6a, 1.4)); disp.position.set(0.4, 0.22, 0.417); g.add(disp);
  for (const y of [0.02, -0.17]) { const k = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 20), M(0xcfd2d8, { metalness: 0.5, roughness: 0.3 }), false); k.rotation.x = Math.PI / 2; k.position.set(0.4, y, 0.43); g.add(k); }
  return { g, bodyM, inM, glassM, bento, plate };
}

// 店内の湯気と火花。どちらも時刻 t だけで位置が決まる
function makeSteam(scene) {
  const r = rng(53), puffs = [];
  for (let i = 0; i < 20; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(m); puffs.push({ m, ph: i * 0.61 % 1.2, dx: (r() - 0.5) * 0.8, dz: (r() - 0.5) * 0.5, sway: r() * TAU });
  }
  // n=2 で6個、n=7 で20個
  return (t, n, top) => puffs.forEach((p, i) => {
    const count = n < 2 ? 0 : Math.min(20, Math.round(6 + (n - 2) * 2.8));
    const k = (((t - p.ph) % 1.2) + 1.2) % 1.2 / 1.2;
    if (i >= count) { p.m.scale.setScalar(0); return; }
    p.m.scale.setScalar(lerp(0.08, 0.25, k));
    p.m.position.set(-0.1 + p.dx + 0.08 * Math.sin(TAU * k + p.sway), top + k * 1.0, p.dz);
    p.m.material.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.5 + 0.0)) * (1 - k);
  });
}
function makeSparks(scene) {
  const m = glowM(0xffd23f, 2.2), sp = [];
  for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), m); scene.add(s); sp.push(s); }
  return (t, n, c) => {
    const burst = Math.floor(t / 0.4), k = t / 0.4 - burst, rot = rng(burst + 900)() * TAU;
    sp.forEach((s, i) => {
      if (n < 5) { s.scale.setScalar(0); return; }
      const a = rot + TAU * i / 12, d = 0.55 + 1.2 * k;
      s.position.set(c.x + d * Math.cos(a), c.y + d * Math.sin(a), c.z + 0.45);
      s.scale.setScalar(1 - k);
    });
  };
}

// ============ 場面1: 店内 ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf6f1e7);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [3, 10, 8], range: 6 });
  // 床：白と薄い灰の市松（1マス 0.6）
  const tileT = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e6e8eb'; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2);
  }, [25, 25]);
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: tileT, roughness: 0.35 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(8, 7), M(0xf6f1e7, { roughness: 0.9 }), false); wall.position.set(0, 3.5, -2); scene.add(wall);
  const updShelves = makeShelves(scene);
  // 天井の照明
  for (const z of [-1.2, 0.4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 0.3), glowM(0xffffff, 1.6)); l.position.set(0, 6.3, z); scene.add(l); }
  // カウンター（溶けて縮む）。レジとホットスナックを置くため幅 2.2
  const counter = mesh(new THREE.BoxGeometry(2.2, 1.1, 1.6), M(0xe8e8ea)); scene.add(counter);
  // レジ（店員側）
  const register = new THREE.Group(); scene.add(register);
  const regBody = mesh(new THREE.BoxGeometry(0.5, 0.4, 0.4), M(0x333333, { roughness: 0.5 })); regBody.position.y = 0.2; register.add(regBody);
  const regScr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.3), glowM(0x7fd6ff, 1.2)); regScr.position.set(0, 0.52, 0.02); regScr.rotation.x = -0.5; register.add(regScr);
  const regBack = mesh(new THREE.BoxGeometry(0.42, 0.32, 0.03), M(0x222222), false); regBack.position.set(0, 0.51, 0.005); regBack.rotation.x = -0.5; register.add(regBack);
  regScr.position.z += 0.02 * Math.cos(0.5); regScr.position.y += 0.02 * Math.sin(0.5);
  // ホットスナックのケース（客側）
  const hot = new THREE.Group(); scene.add(hot);
  const caseBase = mesh(new THREE.BoxGeometry(0.62, 0.05, 0.52), M(0x444444)); caseBase.position.y = 0.025; hot.add(caseBase);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: 0xdff4ff, transparent: true, opacity: 0.28, roughness: 0.05, depthWrite: false }));
  glass.position.y = 0.3; hot.add(glass);
  const fryM = M(0xd98a3a, { roughness: 0.7, emissive: 0x552200, emissiveIntensity: 0.3 });
  for (let i = 0; i < 6; i++) { const f = mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), fryM, false); f.position.set(-0.18 + (i % 3) * 0.18, 0.1 + Math.floor(i / 3) * 0.2, (i % 2 ? 0.06 : -0.06)); hot.add(f); }
  const shelfIn = mesh(new THREE.BoxGeometry(0.56, 0.01, 0.46), M(0xcccccc), false); shelfIn.position.y = 0.26; hot.add(shelfIn);
  // レンジ
  const oven = makeOven(); scene.add(oven.g);
  const updSteam = makeSteam(scene), updSparks = makeSparks(scene);
  // 人物
  const { clerk, cust } = makePair(scene, [0x1f9d55, 0x2f7df6]);
  cust.armR.rotation.x = -1.0;
  const phone = mesh(new THREE.BoxGeometry(0.16, 0.03, 0.3), M(0x111111, { roughness: 0.3 })); phone.position.set(0, -0.98, 0.06); cust.armR.add(phone);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.26), glowM(0xbfe3ff, 1.3)); phone.add(screen);
  // スマホの光が顔に当たる
  const faceL = new THREE.PointLight(0xbfe3ff, 0.8, 1.6, 2); faceL.position.set(0.15, 2.15, 0.25); scene.add(faceL);
  // 店員の名札、客のリュック
  const tag = mesh(new THREE.BoxGeometry(0.25, 0.12, 0.02), M(0xffffff, { roughness: 0.4 }), false); tag.position.set(-0.22, 1.85, 0.45); tag.rotation.y = -0.45; clerk.inner.add(tag);
  const tagLine = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.025), new THREE.MeshBasicMaterial({ color: 0x1f9d55 })); tagLine.position.set(0, 0.02, 0.011); tag.add(tagLine);
  const pack = mesh(new RoundedBoxGeometry(0.7, 0.9, 0.35, 4, 0.1), M(0x1b1b1f, { roughness: 0.8 })); pack.position.set(0, 1.62, -0.62); cust.inner.add(pack);
  for (const x of [-0.2, 0.2]) { const st = mesh(new THREE.BoxGeometry(0.08, 0.9, 0.06), M(0x1b1b1f), false); st.position.set(x, 1.7, -0.45); st.rotation.x = 0.1; cust.inner.add(st); }
  // 帽子の上の炎
  const flameM = glowM(0xff8a00, 1.6);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 20), flameM); clerk.head.add(flame);

  const winCol = new THREE.Color(), cTmp = new THREE.Color();
  function update(t) {
    const n = TL.haiAt(t);
    updShelves(t);
    // カウンター 1.1→0.5
    const ch = lerp(1.1, 0.5, sstep(T.melt, T.city, t));
    counter.scale.y = ch / 1.1; counter.position.set(0, ch / 2, 0);
    register.position.set(-0.78, ch, 0.5);
    hot.position.set(0.8, ch, 0.5);
    // レンジ：「はい」のたびに 0.15 跳ねる（0.2秒）
    let jump = 0; for (const h of HAI) { const k = (t - h) / 0.2; if (k >= 0 && k < 1) jump = Math.max(jump, Math.sin(Math.PI * k)); }
    oven.g.position.set(0, ch + 0.4 + 0.15 * jump, 0);
    winCol.setHex(n >= 7 ? 0xffffff : n >= 5 ? 0xffd23f : n >= 3 ? 0xff8a00 : 0x111111);
    if (n >= 7) winCol.multiplyScalar(1.3 + 1.5 * sstep(HAI[6], T.city, t));
    oven.glassM.color.copy(winCol); oven.glassM.opacity = n >= 3 ? 0.55 : 0.35;
    oven.inM.color.copy(n >= 3 ? cTmp.copy(winCol).multiplyScalar(0.9) : cTmp.setHex(0x5a5a5a));
    oven.bodyM.emissiveIntensity = 1.2 * sstep(HAI[6], T.city, t);
    // 弁当は台ごと 1秒に0.25回転
    oven.bento.rotation.y = oven.plate.rotation.y = TAU * 0.25 * t;
    updSteam(t, n, oven.g.position.y + 0.45);
    updSparks(t, n, oven.g.position);
    // 炎（1秒に10回、高さ±30%）
    const fs = 1 + 0.3 * Math.sin(TAU * 10 * t);
    if (t < T.flame) flame.scale.setScalar(0); else flame.scale.set(1, fs, 1);
    flame.position.set(0, 0.62 + 0.2 * fs, 0);
    // カメラ（7.4秒までに 0.8 寄る。揺れ 0→0.12、1秒に12回）
    const sh = 0.12 * sstep(T.fast, T.city, t);
    const z = 9.5 - 0.8 * sstep(0, T.city, t);
    cam.position.set(sh * Math.sin(TAU * 12 * t), 3.2 + sh * Math.sin(TAU * 12 * t + 1.7), z);
    cam.lookAt(0, 2.4, 0);
  }
  const anchors = { clerk: headTop(clerk), cust: headTop(cust) };
  return { scene, cam, update, samples: t => (t < T.fast ? 8 : 16), bloom: t => lerp(0.2, 1.2, sstep(T.fast, T.city, t)), anchors };
}

// ============ 場面2: 街 ============
// ビルの窓の絵（8×8 窓で 4.8 四方）。灯りの点いた窓だけを描いた発光用の絵も作る
function windowTex() {
  const r = rng(71), lit = [];
  for (let i = 0; i < 64; i++) lit.push(r() < 0.45);
  const draw = glow => (g, w, h) => {
    g.fillStyle = glow ? '#000000' : '#8d99a8'; g.fillRect(0, 0, w, h);
    const c = w / 8;
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * c, y = Math.floor(i / 8) * c;
      if (glow && !lit[i]) continue;
      g.fillStyle = lit[i] ? '#ffe9a8' : '#5a6472'; g.fillRect(x + c * 0.18, y + c * 0.2, c * 0.64, c * 0.6);
    }
  };
  const map = canvasTex(256, 256, draw(false)), em = canvasTex(256, 256, draw(true));
  for (const tx of [map, em]) tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  return { map, em };
}
// 高さ h、幅 3.6 の箱。窓の絵が引き伸ばされないよう UV を実寸に合わせる
function buildingGeo(h, ou, ov) {
  const geo = new THREE.BoxGeometry(3.6, h, 3.6); geo.translate(0, h / 2, 0);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor(i / 4), vh = face === 2 || face === 3 ? 3.6 : h;
    uv.setXY(i, ou + uv.getX(i) * 3.6 / 4.8, ov + uv.getY(i) * vh / 4.8);
  }
  return geo;
}
function textTex(w, h, text, bg, fg) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
    g.font = `bold ${Math.round(h * 0.62)}px "Noto Sans CJK JP"`; g.fillText(text, w / 2, h * 0.54);
  });
}
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd4ff);
  const cam = new THREE.PerspectiveCamera(45, W / H, 1, 5000);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [60, 120, 50], range: 60, size: 4096 });
  const ground = mesh(new THREE.PlaneGeometry(6000, 6000), M(0x7a8a74, { roughness: 1 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  // 道路（ビルの間）と白い中央線
  const city = mesh(new THREE.PlaneGeometry(92, 92), M(0x3a3f47, { roughness: 0.95 }), false); city.rotation.x = -Math.PI / 2; city.position.y = 0.01; scene.add(city);
  const lineM = new THREE.MeshBasicMaterial({ color: 0xe8e8e8 });
  for (let k = -7; k <= 6; k++) {
    const c = k * 6 + 3;
    for (const rot of [0, Math.PI / 2]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 90), lineM); l.rotation.set(-Math.PI / 2, 0, rot); l.position.set(rot ? 0 : c, 0.02, rot ? c : 0); scene.add(l); }
  }
  // 歩道（ビルの足元の明るい灰の板）
  const walkM = M(0x9aa0a8, { roughness: 0.9 });
  // 地面の橙の円（半径は球の2倍）
  const discM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), discM); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.06; scene.add(disc);
  // ビル 15×15、間隔6、中心は店、店の手前の1マスは駐車場
  const win = windowTex(), r = rng(17), bs = [];
  const bMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: win.map, emissive: 0xffffff, emissiveMap: win.em, emissiveIntensity: 0.7, roughness: 0.8 });
  const hotMat = new THREE.MeshStandardMaterial({ color: 0xff7a1a, map: win.map, roughness: 0.8 });
  // 屋上は窓のない灰色（上から見下ろすので、屋上に窓があると格子模様に見える）
  const roofM = M(0x77818f, { roughness: 0.9 }), hotRoofM = M(0xff7a1a, { roughness: 0.9 });
  const bMats = [bMat, bMat, roofM, roofM, bMat, bMat], hotMats = [hotMat, hotMat, hotRoofM, hotRoofM, hotMat, hotMat];
  for (let ix = -7; ix <= 7; ix++) for (let iz = -7; iz <= 7; iz++) {
    if (!ix && (!iz || iz === 1)) continue;
    const h = 3 + r() * 11, m = mesh(buildingGeo(h, Math.floor(r() * 8) / 8, Math.floor(r() * 8) / 8), bMats);
    m.position.set(ix * 6, 0, iz * 6); scene.add(m);
    const wk = mesh(new THREE.BoxGeometry(4.6, 0.04, 4.6), walkM, false); wk.position.set(ix * 6, 0.03, iz * 6); scene.add(wk);
    bs.push({ m, d: Math.hypot(ix * 6, iz * 6) });
  }
  // 店の外観：ガラスの正面、緑の帯、屋根に「24h OPEN」の看板
  const shop = mesh(new THREE.BoxGeometry(8, 3, 6), M(0xf4f4f4)); shop.position.y = 1.5; scene.add(shop);
  const band = mesh(new THREE.BoxGeometry(8.05, 0.6, 6.05), M(0x1f9d55)); band.position.y = 2.7; scene.add(band);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.0), glowM(0xcfefff, 1.15)); front.position.set(0, 1.2, 3.01); scene.add(front);
  for (const x of [-2.4, 0, 2.4]) { const mu = mesh(new THREE.BoxGeometry(0.12, 2.0, 0.06), M(0xb0b6bf), false); mu.position.set(x, 1.2, 3.03); scene.add(mu); }
  const sign = new THREE.Group(); sign.position.set(0, 3.0, 2.2); sign.rotation.x = -0.7; scene.add(sign);
  const signB = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.4), new THREE.MeshBasicMaterial({ map: textTex(800, 200, '24h OPEN', '#ffffff', '#1f9d55') }));
  signB.position.y = 0.7; sign.add(signB);
  // 駐車場：濃い灰の板に白線5本、車3台
  const lot = mesh(new THREE.PlaneGeometry(8, 5.2), M(0x2b2f35, { roughness: 0.95 }), false); lot.rotation.x = -Math.PI / 2; lot.position.set(0, 0.035, 5.8); scene.add(lot);
  for (let i = 0; i < 5; i++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.8), lineM); l.rotation.x = -Math.PI / 2; l.position.set(-3 + i * 1.5, 0.045, 6.4); scene.add(l); }
  const cars = [[-2.25, 0xd7263d], [-0.75, 0xf4f4f4], [2.25, 0x2f6fe0]].map(([x, c]) => {
    const g = new THREE.Group(), mat = M(c, { roughness: 0.35 });
    const b = mesh(new THREE.BoxGeometry(2, 0.8, 1), mat); b.position.y = 0.5; g.add(b);
    const roof = mesh(new THREE.BoxGeometry(1.1, 0.45, 0.9), mat); roof.position.set(-0.1, 1.12, 0); g.add(roof);
    const glass = mesh(new THREE.BoxGeometry(1.14, 0.3, 0.92), M(0x22303d, { roughness: 0.1 }), false); glass.position.set(-0.1, 1.08, 0); g.add(glass);
    g.position.set(x, 0, 6.4); g.rotation.y = Math.PI / 2; scene.add(g);
    return { g, mats: [mat], col: new THREE.Color(c), d: Math.hypot(x, 6.4) };
  });
  // 光の球
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), glowM(0xfff2c0, 1.4, { transparent: true, opacity: 0.6, depthWrite: false })); scene.add(ball);
  const dir = V3(0.3, 3, 1).normalize(), cHot = new THREE.Color(0xff7a1a);
  function update(t) {
    const R = TL.ballR(t);
    ball.scale.setScalar(R);
    disc.scale.setScalar(2 * R);
    // 球の半径×1.5 より内側は、高さ 0.1倍・橙
    for (const b of bs) { const hot = b.d < R * 1.5; b.m.scale.y = hot ? 0.1 : 1; b.m.material = hot ? hotMats : bMats; }
    for (const c of cars) { const hot = c.d < R * 1.5; c.g.scale.y = hot ? 0.1 : 1; c.mats[0].color.copy(hot ? cHot : c.col); }
    const Dc = Math.max(30, R * 6), sh = Dc * 0.004;
    cam.position.copy(dir).multiplyScalar(Dc).add(V3(sh * Math.sin(TAU * 12 * t), sh * Math.sin(TAU * 12 * t + 1.7), 0));
    cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.5, anchors: {} };
}

// ============ 場面3・4: 宇宙 ============
const MOON_D = 36, PHI0 = Math.PI / 4;
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 1, 6000);
  const sunDir = V3(0.55, 0.45, 0.7).normalize();
  scene.add(makeStars(2600, 4, 2500));
  scene.add(new THREE.AmbientLight(0xffffff, 0.25)); const sun = new THREE.DirectionalLight(0xffffff, 2.5); sun.position.copy(sunDir).multiplyScalar(100); scene.add(sun);
  const earth = makeEarth(sunDir); scene.add(earth.g);
  // 地球を覆う発光の球。日本のあたり（P0）から外へ向かって、角度に応じて遅れて不透明になる
  const P0 = V3(Math.sin(-0.35) * Math.cos(0.61), Math.sin(0.61), Math.cos(-0.35) * Math.cos(0.61));
  const gu = { k: { value: 0 }, p0: { value: P0 }, hot: { value: new THREE.Color(0xffb347).multiplyScalar(1.3) }, red: { value: new THREE.Color(0xff2a10).multiplyScalar(1.6) } };
  const glow = new THREE.Mesh(new THREE.SphereGeometry(10.05, 96, 48), new THREE.ShaderMaterial({
    uniforms: gu, transparent: true, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k; uniform vec3 p0, hot, red; varying vec3 vP;
      void main(){ float d = acos(clamp(dot(vP, p0), -1., 1.)) / 3.14159265;
        float a = clamp((k * 1.15 - d) / 0.15, 0., 1.);
        gl_FragColor = vec4(mix(red, hot, smoothstep(0.5, 1.0, a) * smoothstep(0.1, 0.5, k * 1.15 - d)), a); }`,
  }));
  earth.g.add(glow);
  // 10.4秒に点く小さい光の球。ここから赤い光が地球全体へ広がる
  const spot = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), glowM(0xff3a1a, 2.0, { transparent: true })); spot.position.copy(P0).multiplyScalar(10); earth.g.add(spot);
  const star = new THREE.Mesh(new THREE.SphereGeometry(14, 64, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2c0).multiplyScalar(1.3) })); scene.add(star);
  const moon = mesh(new THREE.SphereGeometry(2.6, 48, 24), M(0x9a9a9a, { roughness: 1 }), false); scene.add(moon);
  function update(t) {
    const isStar = t >= T.star;
    earth.g.visible = glow.visible = !isStar; star.visible = isStar;
    earth.u.ct.value = t * 0.02; earth.g.rotation.y = t * 0.05;
    const k = clamp((t - T.earth) / (T.star - T.earth), 0, 1);
    gu.k.value = k;
    spot.scale.setScalar(lerp(0.4, 1.6, sstep(0, 0.3, k))); spot.material.opacity = 1 - sstep(0.3, 0.6, k);
    // 月：星になってから1周8秒で回る（縦の面を回し、横幅の狭い画面に収める）
    const phi = PHI0 - (isStar ? TAU * (t - T.star) / 8 : 0);
    moon.position.set(0.12 * MOON_D * Math.cos(phi), MOON_D * Math.sin(phi), -MOON_D * Math.cos(phi));
    let Dc, sh;
    if (!isStar) { Dc = 60; sh = 0.75 * lerp(1, 3, sstep(T.earth, T.star, t)); }
    else { Dc = lerp(90, 70, sstep(T.star, T.end, t)); sh = 0; }
    cam.position.set(sh * Math.sin(TAU * 12 * t), sh * Math.sin(TAU * 12 * t + 1.7), Dc);
    cam.lookAt(0, 0, 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: t => (t < T.star ? lerp(0.5, 1.2, sstep(T.earth, T.star, t)) : 0.8), anchors: {} };
}

// ============ 場面5: 落ち ============
function buildEnd(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 4000);
  scene.add(makeStars(1800, 14, 1500));
  scene.environment = stage.envTex; scene.environmentIntensity = 0.3;
  scene.add(new THREE.AmbientLight(0x8899ff, 0.6)); const sun = new THREE.DirectionalLight(0xfff4e0, 1.6); sun.position.set(3, 6, 8); scene.add(sun);
  const { clerk, cust } = makePair(scene, [0x333333, 0x333333]);
  cust.armR.rotation.x = cust.armL.rotation.x = -1.2;
  // 弁当（上面に冷やし中華）
  const side = M(0x222222, { roughness: 0.5 });
  const topM = new THREE.MeshStandardMaterial({ map: hiyashiTex(512, 400), roughness: 0.7 });
  const bento = mesh(new THREE.BoxGeometry(0.9, 0.2, 0.7), [side, side, topM, side, side, side], false); scene.add(bento);
  function update(t) {
    const tau = t - T.end;
    const fc = 0.15 * Math.sin(tau * 1.4), fu = 0.15 * Math.sin(tau * 1.2 + 1.3);
    clerk.g.position.set(-1.15, fc, 0); cust.g.position.set(1.15, fu, 0);
    // 弁当は胸の前。17.2〜17.5秒に手前へ90度起きる
    const k = sstep(T.flip, T.flipEnd, t);
    // 起きながら手前（カメラ側）へ 0.8 出て、腕に隠れないようにする
    bento.position.set(0.4, 1.72 + fu, 0.8 * k); bento.rotation.set(Math.PI / 2 * k, 0, 0);
    // 客が顔を上げる
    cust.head.rotation.x = 0.35 * (1 - k);
    cust.eyes.forEach(e => e.scale.set(1, lerp(1, 0.18, k), 1));
    // カメラ
    if (t < T.flip) { cam.position.set(0, 3.0, lerp(9.0, 7.6, sstep(T.end, T.flip, t))); cam.lookAt(0, 2.2, 0); }
    else { cam.position.set(0.9, 2.4, 5.2); cam.lookAt(1.1, 2.0, 0); }
  }
  const anchors = { clerk: headTop(clerk), cust: headTop(cust) };
  return { scene, cam, update, samples: t => (t >= T.flip && t < T.flipEnd + 0.1 ? 8 : 2), bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage();
  const shop = buildShop(stage), city = buildCity(stage), space = buildSpace(stage), end = buildEnd(stage);
  const pick = t => (t < T.city ? shop : t < T.earth ? city : t < T.end ? space : end);
  function frame(t) {
    const sc = pick(t);
    stage.draw(sc, t, FPS);
    ui.title(t, 'もしも『温めますか？』に<br><b>はいと言うたび2倍</b><br>熱くなったら', { to: T.title });
    ui.header(t, '「はい」と言うたび温度が2倍', { from: T.header, to: T.end });
    if (t >= HAI[0] && t < T.end) {
      const n = TL.haiAt(t);
      ui.counter(t, { pill: `はい ${n}回目`, num: fmtJP(TL.temp(n)), unit: '℃', color: n >= 15 ? '#fff' : n >= 9 ? '#ff5a3c' : '#ffe033', popAt: HAI[n - 1] });
    }
    ui.bubble(t, TL.BUB_CLERK, sc.anchors.clerk?.(), sc.cam, 0);
    ui.bubble(t, TL.BUB_CUST, sc.anchors.cust?.(), sc.cam, 1);
    ui.stamp(t, TL.STAMPS);
    ui.note(t, TL.NOTE.text, TL.NOTE.from, TL.NOTE.to);
    ui.big(t, [[TL.PUNCH, TL.DUR, '冷やし中華だった', 'sad']]);
    ui.flash(t, T.city); ui.flash(t, T.earth); ui.flash(t, T.star, { post: 0.9 });
    ui.fade(t, T.end); ui.fade(t, TL.DUR, 0.15);
  }
  return { frame };
}
