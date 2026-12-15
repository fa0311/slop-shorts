// 077 職場の危険な一言4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 作りは 025（番号・名前・説明を自前の文字で出す）を写した。場面は明るいオフィス1つで、物の置き方とカメラを時刻で切り替える。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '職場の危険な一言4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const SANS = '"Noto Sans CJK JP"';

const box = (w, h, d, mat, x, y, z, parent, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, shadow); m.position.set(x, y, z); parent.add(m); return m; };
const off = o => o.position.set(40, 0, 40); // 画面外へ

// ============ 小道具 ============
function makeDesk(w, d, top, col) {
  const g = new THREE.Group();
  box(w, 0.1, d, M(col, { roughness: 0.6 }), 0, top - 0.05, 0, g);
  const lm = M(0x8a8f99, { metalness: 0.5, roughness: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, top - 0.1, 0.08, lm, sx * (w / 2 - 0.1), (top - 0.1) / 2, sz * (d / 2 - 0.1), g);
  return g;
}
// ノートパソコン：ふたは奥（+z）の辺が軸。画面は -z（主人公）向き
function makeLaptop() {
  const g = new THREE.Group(), silver = M(0xc8ccd4, { metalness: 0.6, roughness: 0.35 });
  box(1.1, 0.06, 0.75, silver, 0, 0.03, 0, g);
  const lid = new THREE.Group(); lid.position.set(0, 0.06, 0.37); g.add(lid);
  box(1.1, 0.72, 0.04, silver, 0, 0.36, 0, lid);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62), new THREE.MeshBasicMaterial({ color: 0x9cc8ff })); scr.position.set(0, 0.36, -0.021); scr.rotation.y = Math.PI; lid.add(scr);
  const logo = mesh(new THREE.CircleGeometry(0.08, 24), M(0xffffff, { metalness: 0.3 }), false); logo.position.set(0, 0.36, 0.021); lid.add(logo);
  return { g, lid };
}
// 窓の絵：昼と夕焼け
const dayTex = () => canvasTex(1024, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fb4ff'); gr.addColorStop(1, '#cfeaff');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(77); g.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) { const x = r() * w, y = 40 + r() * 160; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 34, y + (k % 2) * 10, 30 + 12 * r(), 0, TAU); g.fill(); } }
  for (let x = 0; x < w;) { const bw = 60 + 80 * r(), bh = 90 + 200 * r(); g.fillStyle = ['#9fb3c8', '#b7c6d6', '#8aa0b8'][Math.floor(r() * 3)]; g.fillRect(x, h - bh, bw - 8, bh); g.fillStyle = '#e6f2ff'; for (let yy = h - bh + 14; yy < h - 10; yy += 26) for (let xx = x + 10; xx < x + bw - 20; xx += 20) g.fillRect(xx, yy, 9, 12); x += bw; }
});
const sunsetTex = () => canvasTex(1024, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff7a3d'); gr.addColorStop(0.6, '#ffb36b'); gr.addColorStop(1, '#ffe08a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const sg = g.createRadialGradient(w * 0.62, h * 0.4, 60, w * 0.62, h * 0.4, 220); sg.addColorStop(0, 'rgba(255,250,220,0.9)'); sg.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = sg; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(w * 0.62, h * 0.4, 95, 0, TAU); g.fill();
  const r = rng(77); g.fillStyle = '#7a3b2e';
  for (let x = 0; x < w;) { const bw = 60 + 80 * r(), bh = 90 + 200 * r(); g.fillRect(x, h - bh, bw - 8, bh); x += bw; }
});
const calTex = () => canvasTex(400, 520, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#e5484d'; g.fillRect(0, 0, w, 110);
  g.fillStyle = '#ffffff'; g.font = `bold 76px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('金曜日', w / 2, 58);
  g.fillStyle = '#e5484d'; g.font = `bold 330px ${SANS}`; g.fillText('金', w / 2, 320);
});
const clockTex = hour => canvasTex(512, 512, (g, w, h) => {
  const c = w / 2; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(c, c, 250, 0, TAU); g.fill();
  g.lineWidth = 22; g.strokeStyle = '#222'; g.beginPath(); g.arc(c, c, 238, 0, TAU); g.stroke();
  g.fillStyle = '#222'; g.font = `bold 70px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; g.fillText(String(i), c + 175 * Math.sin(a), c - 175 * Math.cos(a)); }
  // 長針は12、短針は hour
  g.lineCap = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(c, c); g.lineTo(c, c - 170); g.stroke();
  const a5 = hour / 12 * TAU; g.lineWidth = 30; g.beginPath(); g.moveTo(c, c); g.lineTo(c + 115 * Math.sin(a5), c - 115 * Math.cos(a5)); g.stroke();
  g.fillStyle = '#e5484d'; g.beginPath(); g.arc(c, c, 18, 0, TAU); g.fill();
});
const photoTex = () => canvasTex(300, 380, (g, w, h) => {
  g.fillStyle = '#d9e6f2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2f7df6'; g.beginPath(); g.ellipse(w / 2, h + 20, 130, 150, 0, 0, TAU); g.fill();
  g.fillStyle = '#ffd9b3'; g.beginPath(); g.arc(w / 2, 160, 85, 0, TAU); g.fill();
  g.fillStyle = '#1b1b1b'; for (const x of [-30, 30]) { g.beginPath(); g.arc(w / 2 + x, 150, 9, 0, TAU); g.fill(); }
  g.strokeStyle = '#7a2b2b'; g.lineWidth = 8; g.beginPath(); g.arc(w / 2, 175, 30, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
});
// 花びんと花（白と黄の菊）
function makeFlowers() {
  const g = new THREE.Group();
  const vase = mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.55, 24), M(0xffffff, { roughness: 0.2 })); vase.position.y = 0.275; g.add(vase);
  const stemM = M(0x3f9b46), r = rng(7);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU, tilt = 0.25, len = 0.7 + 0.15 * r();
    const s = mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 6), stemM, false);
    s.position.set(Math.sin(a) * len / 2 * tilt, 0.5 + len / 2, Math.cos(a) * len / 2 * tilt); s.rotation.set(Math.cos(a) * tilt, 0, -Math.sin(a) * tilt); g.add(s);
    const fl = mesh(new THREE.SphereGeometry(0.13, 16, 12), M(i % 3 === 0 ? 0xffd23f : 0xffffff, { roughness: 0.8 }));
    fl.position.set(Math.sin(a) * len * tilt, 0.5 + len, Math.cos(a) * len * tilt); fl.scale.y = 0.7; g.add(fl);
    const lf = mesh(new THREE.SphereGeometry(0.08, 10, 8), stemM, false); lf.scale.set(1, 0.3, 2); lf.position.set(Math.sin(a) * 0.12, 0.7, Math.cos(a) * 0.12); lf.rotation.y = a; g.add(lf);
  }
  return g;
}
// 台車と段ボール 10箱（2列×5段）
function makeCart() {
  const g = new THREE.Group(), blue = M(0x2f6fd6, { roughness: 0.4 }), dark = M(0x222222);
  box(1.6, 0.1, 1.0, blue, 0, 0.3, 0, g);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 16), dark); w.rotation.x = Math.PI / 2; w.position.set(sx * 0.62, 0.12, sz * 0.38); g.add(w); }
  // 取っ手（右側）
  const hm = M(0x9aa3b0, { metalness: 0.6, roughness: 0.3 });
  for (const z of [-0.4, 0.4]) box(0.06, 1.4, 0.06, hm, 0.78, 1.0, z, g);
  box(0.06, 0.06, 0.86, hm, 0.78, 1.7, 0, g);
  const card = M(0xc89a5c, { roughness: 0.85 }), tape = M(0x8a5a2b, { roughness: 0.6 });
  const r = rng(10);
  for (let i = 0; i < 10; i++) {
    const col = i % 2, row = Math.floor(i / 2), b = new THREE.Group();
    b.position.set(-0.36 + col * 0.72, 0.35 + 0.275 + row * 0.56, (r() - 0.5) * 0.06); b.rotation.y = (r() - 0.5) * 0.08; g.add(b);
    box(0.7, 0.55, 0.9, card, 0, 0, 0, b);
    box(0.71, 0.02, 0.18, tape, 0, 0.27, 0, b, false); box(0.18, 0.5, 0.005, tape, 0, 0, 0.452, b, false);
  }
  return g;
}

// ============ 場面：明るいオフィス ============
function buildOffice(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf3ede2);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.75, sun: 1.5, pos: [5, 12, 9], range: 9, env: 0.45 });
  const warm = new THREE.PointLight(0xffa860, 0, 18); warm.position.set(-1.5, 4.5, -3.2); scene.add(warm);
  // 床・壁・窓
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xcfd3da, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(24, 12), M(0xf3ede2, { roughness: 0.9 }), false); wall.position.set(0, 6, -4.5); scene.add(wall);
  const winGeo = new THREE.PlaneGeometry(4.8, 3.4);
  const winDay = new THREE.Mesh(winGeo, new THREE.MeshBasicMaterial({ map: dayTex() })); winDay.position.set(-2.1, 4.5, -4.48); scene.add(winDay);
  const winSun = new THREE.Mesh(winGeo, new THREE.MeshBasicMaterial({ map: sunsetTex(), color: new THREE.Color(0.95, 0.95, 0.95) })); winSun.position.set(-2.1, 4.5, -4.47); scene.add(winSun);
  const frameM = M(0xffffff, { roughness: 0.5 });
  box(5.1, 0.15, 0.1, frameM, -2.1, 6.25, -4.43, scene); box(5.1, 0.15, 0.1, frameM, -2.1, 2.75, -4.43, scene);
  for (const x of [-4.55, -2.1, 0.35]) box(0.15, 3.6, 0.1, frameM, x, 4.5, -4.43, scene);
  // 時計とカレンダー
  // ①〜③は10時、④からは17時
  const clockAM = clockTex(10), clockPM = clockTex(5), clockM = new THREE.MeshBasicMaterial({ map: clockAM });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), clockM); clock.position.set(1.0, 4.4, -4.45); scene.add(clock);
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.3), M(0xffffff, { map: calTex(), roughness: 0.9 })); cal.position.set(2.4, 4.3, -4.45); scene.add(cal);
  // 奥の棚と観葉植物（壁を埋める）
  box(1.4, 2.2, 0.6, M(0x9a7a5a), 4.3, 1.1, -4.1, scene);
  for (let i = 0; i < 3; i++) box(0.3, 0.45, 0.4, M([0x2f7df6, 0xe5484d, 0x22b573][i]), 3.9 + i * 0.36, 2.45, -4.1, scene);
  const pot = mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.6, 20), M(0xffffff)); pot.position.set(-4.0, 0.3, -3.6); scene.add(pot);
  for (let i = 0; i < 6; i++) { const l = mesh(new THREE.SphereGeometry(0.35, 16, 12), M(0x3f9b46)); l.position.set(-4.0 + Math.sin(i) * 0.3, 1.0 + i * 0.22, -3.6 + Math.cos(i) * 0.2); l.scale.set(1, 1.3, 1); scene.add(l); }
  // 主人公の机・パソコン・主人公
  scene.add(makeDesk(3.4, 1.4, 1.35, 0xe2c9a6));
  const lap = makeLaptop(); lap.g.position.set(-0.4, 1.35, 0.05); scene.add(lap.g);
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(0, 0, -0.95); scene.add(hero.g);
  const skin = hero.head.children[0].material, SKIN = new THREE.Color(0xffd9b3), BLUE = new THREE.Color(0x4a7fe6);
  // 書類の山（40枚）
  const pile = new THREE.Group(); scene.add(pile);
  const paperM = M(0xffffff, { roughness: 0.9 }), pr = rng(3);
  for (let i = 0; i < 40; i++) { const p = box(0.9, 0.04, 0.65, paperM, (pr() - 0.5) * 0.08, 0.02 + i * 0.04, (pr() - 0.5) * 0.08, pile); p.rotation.y = (pr() - 0.5) * 0.12; }
  // 隣の席（空いた椅子、花、写真立て）
  const next = new THREE.Group(); next.position.set(3.8, 0, -0.2); scene.add(next);
  next.add(makeDesk(3.0, 1.3, 1.35, 0xe2c9a6));
  const chair = makeFigure().stool; chair.position.set(0, 0, -1.0); next.add(chair);
  const fl = makeFlowers(); fl.position.set(-0.45, 1.35, 0.0); next.add(fl);
  const ph = new THREE.Group(); ph.position.set(0.3, 1.35, 0.1); ph.rotation.set(-0.12, -0.35, 0); ph.scale.setScalar(1.3); next.add(ph);
  box(0.62, 0.78, 0.06, M(0x1b1b1b, { roughness: 0.4 }), 0, 0.42, 0, ph);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.62), new THREE.MeshBasicMaterial({ map: photoTex() })); pic.position.set(0, 0.42, 0.031); ph.add(pic);
  // 写真の黒いリボン
  for (const s of [-1, 1]) { const rb = box(0.06, 0.32, 0.01, M(0x111111), s * 0.18, 0.72, 0.035, ph, false); rb.rotation.z = s * 0.8; }
  // 上司（立ち姿を 1.12 倍、白いシャツに赤いネクタイ）
  const boss = makeFigure({ shirt: 0xffffff, standing: true }); scene.add(boss.g); boss.g.scale.setScalar(1.12);
  box(0.14, 0.7, 0.05, M(0xd7263d), 0, 1.65, 0.49, boss.inner, false);
  const hair = mesh(new THREE.SphereGeometry(0.56, 24, 12, 0, TAU, 0, 0.9), M(0x555555)); hair.rotation.x = -0.3; boss.head.add(hair);
  // 台車
  const cart = makeCart(); scene.add(cart);

  function update(t) {
    const s1 = t >= CUT.s1 && t < CUT.s2, s2 = t >= CUT.s2 && t < CUT.s3, s3 = t >= CUT.s3 && t < CUT.s4, s4 = t >= CUT.s4;
    const evening = t >= CUT.s4;
    winDay.visible = !evening; winSun.visible = evening; clock.scale.setScalar(evening ? 1 : 0); cal.scale.setScalar(evening ? 1 : 0); warm.intensity = evening ? 8 : 0; clockM.map = evening ? clockPM : clockAM;
    // 主人公：既定はパソコンに向かう
    hero.g.rotation.y = 0; hero.head.rotation.set(0.12, 0, 0);
    hero.armR.rotation.set(-0.9, 0, 0.1); hero.armL.rotation.set(-0.9, 0, -0.1);
    hero.eyes.forEach(e => e.scale.set(1, 1, 1)); hero.mouth.scale.set(1, 0.5, 0.4);
    // ①で青くなった顔はそのまま戻らない
    skin.color.copy(SKIN).lerp(BLUE, sstep(TL.BLUE[0], TL.BLUE[1], t));
    lap.lid.rotation.x = lerp(0.25, -Math.PI / 2 + 0.02, sstep(TL.CLOSE[0], TL.CLOSE[1], t));
    // 書類の山：②で落ちてきて、以後は机の上
    const tau = t - TL.PILE, land = clamp(tau / TL.PILE_FALL);
    pile.position.set(0.85, 1.35 + 4.5 * (1 - land * land), 0.1);
    pile.scale.set(1, t < TL.PILE ? 1 : 1 - 0.18 * bump(tau, 0.08, 0.08), 1);
    pile.visible = t >= TL.PILE - TL.PILE_FALL;
    // 上司・台車は既定で画面外
    off(boss.g); off(cart); boss.g.rotation.set(0, 0, 0);
    boss.armR.rotation.set(-0.1, 0, 0); boss.armL.rotation.set(-0.1, 0, 0); boss.head.rotation.set(0, 0, 0);
    boss.eyes.forEach(e => e.scale.set(1, 1, 1)); boss.mouth.scale.set(1.4, 0.5, 0.4);
    if (s1) {
      boss.g.position.set(1.22, 0, -1.75); boss.g.rotation.y = 0;
      const tap = t < TL.TAP_END ? TL.TAPS.reduce((a, c) => a + bump(t, c + 0.1, 0.1), 0) : 0;
      boss.armL.rotation.set(-1.45 * sstep(CUT.s1 + 0.1, TL.TAPS[0], t) - 0.3 * tap, 0, 0);
      boss.head.rotation.x = 0.2;
      const b = sstep(TL.BLUE[0], TL.BLUE[1], t);
      hero.eyes.forEach(e => e.scale.set(1, lerp(1, 0.4, b), 1)); hero.mouth.scale.set(lerp(1, 2.2, b), lerp(0.5, 0.25, b), 0.4);
      hero.inner.rotation.x = -0.05 * b;
    }
    if (s2) {
      boss.g.position.set(2.05, 0, 0.35); boss.g.rotation.y = -Math.PI / 2 + 0.35;
      const put = sstep(TL.PILE - 0.6, TL.PILE, t);
      boss.armR.rotation.set(-1.3 * put, 0, 0); boss.armL.rotation.set(-1.3 * put, 0, 0);
      boss.mouth.scale.set(1.6, 0.6, 0.4);
      const k = sstep(TL.PILE, TL.PILE + 0.15, t);
      hero.eyes.forEach(e => e.scale.setScalar(lerp(1, 1.6, k))); hero.mouth.scale.set(1, lerp(0.5, 1.2, k), 0.4);
      hero.head.rotation.set(0.12, 0.5 * k, 0);
    }
    if (s3) {
      boss.g.position.set(-1.6, 0, -2.0); boss.g.rotation.y = 0.45;
      boss.armR.rotation.set(-0.2, 0, -0.35); boss.armL.rotation.set(-0.2, 0, 0.35);
      boss.eyes.forEach(e => e.scale.set(1, 0.5, 1));
      const k = sstep(CUT.s3 + 0.3, CUT.s3 + 1.0, t);
      hero.head.rotation.set(0.1, 0.75 * k, 0); hero.eyes.forEach(e => e.scale.set(1, lerp(1, 0.6, k), 1));
      hero.mouth.scale.set(0.8, 0.3, 0.4);
    }
    if (s4) {
      // 台車を押して右から入ってくる（笑顔）
      const k = sstep(TL.CART[0], TL.CART[1], t), x = lerp(8.0, 1.95, k), z = 1.25;
      cart.position.set(x, 0, z);
      boss.g.position.set(x + 1.3, 0, z); boss.g.rotation.y = -Math.PI / 2 + 0.75;
      boss.armR.rotation.set(-1.2, 0, 0); boss.armL.rotation.set(-1.2, 0, 0);
      boss.inner.rotation.z = 0;
      boss.eyes.forEach(e => e.scale.set(1.2, 0.3, 1)); boss.mouth.scale.set(2.4, 1.3, 0.4);
      boss.g.position.y = 0.04 * Math.abs(Math.sin(TAU * 1.5 * t)) * (1 - k);
      hero.head.rotation.set(0.05, 0.45 * sstep(TL.CART[0] + 0.5, TL.CART[0] + 1.2, t), 0);
      hero.eyes.forEach(e => e.scale.set(1, 0.4, 1));
      hero.mouth.scale.set(2.0, 0.25, 0.4);
    }
    if (t >= CUT.end) {
      // 静かにパソコンを閉じて、窓のほうへ向く
      hero.head.rotation.set(0.05, 0, 0);
      const c = sstep(TL.CLOSE[0] - 0.2, TL.CLOSE[1], t);
      hero.armR.rotation.set(lerp(-0.9, -1.25, bump(t, (TL.CLOSE[0] + TL.CLOSE[1]) / 2, 0.3)), 0, 0.1);
      hero.g.rotation.y = lerp(0, -Math.PI + 0.55, sstep(TL.TURN[0], TL.TURN[1], t));
      void c;
    }
    // カメラ
    let p, look, fov = 45;
    if (t < CUT.s1) { const k = sstep(0, CUT.s1, t); p = V3(0.3, 3.3, lerp(6.4, 5.6, k)); look = V3(0, 2.2, -1); }
    else if (s1) { const k = sstep(CUT.s1, CUT.s2, t); p = V3(3.2, 3.3, 4.4).lerp(V3(0.5, 2.4, -1.4), 0.05 * k); look = V3(0.5, 2.4, -1.4); }
    else if (s2) { look = V3(0.5, 2.5, -0.5); p = V3(0.8, 3.7, 6.2).lerp(look, 0.06 * sstep(CUT.s2, CUT.s3, t)); const sh = 0.08 * Math.exp(-Math.max(0, t - TL.PILE) * 6) * (t > TL.PILE ? 1 : 0); p.x += sh * Math.sin(t * 61); p.y += sh * Math.sin(t * 73 + 1); }
    else if (s3) { const k = sstep(CUT.s3, CUT.s4, t); p = V3(lerp(2.6, 2.9, k), lerp(3.3, 3.0, k), lerp(4.6, 3.8, k)); look = V3(3.7, 2.1, -0.2); }
    else if (t < CUT.end) { look = V3(1.6, 3.2, -1); p = V3(1.6, 3.8, 11.0).lerp(look, 0.05 * sstep(CUT.s4, CUT.end, t)); }
    else { const k = sstep(CUT.end, TL.DUR, t); look = V3(-1.2, 3.0, -4.5); p = V3(1.3, 3.8, 6.4).lerp(look, 0.05 * k); }
    cam.fov = fov; cam.updateProjectionMatrix();
    cam.position.copy(p); cam.lookAt(look);
  }
  return { scene, cam, update, samples: t => (t >= CUT.s2 && t < CUT.s3) || (t >= CUT.s4 && t < CUT.end) ? 8 : 4, bloom: () => 0.2 };
}

// ============ 自分で出す文字（番号・名前・説明・題名の下の一言・上司のせりふ） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const base = 'opacity:0;left:540px;will-change:transform;';
  const hook = mk(base + 'top:640px;font-size:64px;-webkit-text-stroke:8px #000;');
  hook.textContent = '4つ目は、今日も言われた';
  const num = mk(base + 'top:205px;font-size:64px;background:#e5484d;padding:2px 34px 8px;border-radius:999px;border:8px solid #000;-webkit-text-stroke:0;');
  const name = mk(base + 'top:345px;-webkit-text-stroke:10px #000;line-height:1.15;');
  const desc = mk(base + 'top:1440px;font-size:84px;color:#ffe033;-webkit-text-stroke:10px #000;');
  const say = mk(base + 'top:560px;font-size:64px;color:#111;background:#fff;border:6px solid #111;border-radius:48px;padding:14px 40px 20px;-webkit-text-stroke:0;');
  say.textContent = TL.SAY[2];
  return function draw(t) {
    hook.style.opacity = t >= TL.HOOK[0] && t < TL.HOOK[1] ? clamp((t - TL.HOOK[0]) / 0.2) : 0;
    hook.style.transform = 'translate(-50%,-50%)';
    const n = pick(TL.NUMS, t);
    num.style.opacity = n ? 1 : 0; if (n) { num.textContent = n[2]; num.style.transform = 'translate(-50%,-50%)'; }
    const nm = pick(TL.NAMES, t);
    name.style.opacity = nm ? 1 : 0;
    if (nm) {
      name.innerHTML = nm[2]; name.style.fontSize = nm[3] + 'px'; name.style.top = (nm[2].includes('<br>') ? 395 : 345) + 'px';
      name.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - nm[0]) / 0.15))})`;
    }
    const d = pick(TL.DESCS, t);
    desc.style.opacity = d ? 1 : 0; if (d) { desc.textContent = d[2]; desc.style.transform = `translate(-50%,-50%) scale(${lerp(1.25, 1, clamp((t - d[0]) / 0.15))})`; }
    const on = t >= TL.SAY[0] && t < TL.SAY[1];
    say.style.opacity = on ? 1 : 0; say.style.transform = `translate(-50%,-50%) scale(${on ? lerp(1.2, 1, clamp((t - TL.SAY[0]) / 0.15)) : 1})`;
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const office = buildOffice(stage);
  const text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(office, t, FPS);
    ui.title(t, '職場の<br><b>危険な一言</b><br>4選', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '職場の危険な一言4選', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
    ui.fade(t, TL.DUR, TL.FADE_HALF * 2);
  }
  return { frame };
}
