// 016 99%で止まるやつ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '99%で止まるやつ', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T } = TL;
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const FONT = '"Noto Sans CJK JP"';

// ============ 画面の中身（canvas を毎コマ描き直す） ============
const CW = 1280, CH = 800;
const BAR = { x0: 120, x1: 1160, y: 392, h: 60 };
const LENS = { x: 1010, y: 625, r: 150 };
// 進み具合（%）
function progress(t) {
  if (t < T.run0) return 0;
  if (t < T.run1) { const k = (t - T.run0) / (T.run1 - T.run0); return 99 * (1 - (1 - k) ** 2); }
  if (t < T.done) return 99 + (1 - 0.1 ** TL.ninesAt(t));
  if (t < T.zero) return 100;
  if (t < T.rush) return 0;
  return 99 * sstep(T.rush, T.rushEnd, t);
}
function pctText(t) {
  if (t >= T.done && t < T.zero) return '100%';
  if (t >= T.run1 && t < T.done) { const n = TL.ninesAt(t); return '99' + (n ? '.' + '9'.repeat(n) : '') + '%'; }
  return Math.floor(progress(t)) + '%';
}
function fitText(g, s, maxW, px) {
  g.font = `bold ${px}px ${FONT}`; const w = g.measureText(s).width;
  if (w > maxW) g.font = `bold ${Math.floor(px * maxW / w)}px ${FONT}`;
}
function drawScreen(g, t) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // 青い画面（再起動が必要）
  if (t >= T.blue && t < T.off) {
    g.fillStyle = '#1f5fd0'; g.fillRect(0, 0, CW, CH);
    g.fillStyle = '#ffffff'; g.font = `bold 92px ${FONT}`;
    g.fillText('更新を完了するには', CW / 2, 300); g.fillText('再起動が必要です', CW / 2, 430);
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.strokeRect(CW / 2 - 170, 560, 340, 100);
    g.font = `bold 56px ${FONT}`; g.fillText('再起動', CW / 2, 612);
    return;
  }
  // 再起動中：黒に回る点
  if (t >= T.off && t < T.zero) {
    g.fillStyle = '#000000'; g.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 6; i++) {
      const a = TAU * (t * 1.2 - i * 0.07);
      g.fillStyle = `rgba(255,255,255,${1 - i * 0.15})`; g.beginPath(); g.arc(CW / 2 + 60 * Math.cos(a), CH / 2 + 60 * Math.sin(a), 11, 0, TAU); g.fill();
    }
    return;
  }
  const done = t >= T.done && t < T.zero;
  const gr = g.createLinearGradient(0, 0, 0, CH); gr.addColorStop(0, '#11264a'); gr.addColorStop(1, '#0a1630');
  g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
  // 見出し
  g.fillStyle = '#cfe0ff'; g.font = `bold 60px ${FONT}`;
  g.fillText(t < T.run0 ? 'アップデートの準備中' : done ? 'アップデート完了！' : 'アップデート中', CW / 2, 92);
  // 大きな数字
  g.fillStyle = done ? '#7dff9a' : '#ffffff'; fitText(g, pctText(t), 1120, 190); g.fillText(pctText(t), CW / 2, 250);
  // 棒
  const p = progress(t), x0 = BAR.x0, x1 = BAR.x1, len = x1 - x0;
  g.fillStyle = '#2a3a58'; g.beginPath(); g.roundRect(x0, BAR.y, len, BAR.h, 12); g.fill();
  if (p > 0) {
    g.fillStyle = done ? '#3dff6a' : '#3b8cff'; g.beginPath(); g.roundRect(x0, BAR.y, Math.max(24, len * p / 100), BAR.h, 12); g.fill();
    if (done) { g.fillStyle = 'rgba(220,255,230,0.6)'; g.fillRect(x0 + 10, BAR.y + 8, len - 20, 12); }
  }
  // 残り時間
  const eta = t >= T.zero ? 'あと1分' : done ? '' : TL.etaAt(t);
  g.textAlign = 'left'; g.fillStyle = '#ffe9a8'; g.font = `bold 78px ${FONT}`; g.fillText(eta, x0, 560);
  // 拡大鏡の丸窓：棒の先端を 1マス 26px の画素で大写しにする
  if (t >= T.lens && t < T.done) {
    const tipX = x0 + len * 0.99, n = TL.ninesAt(t), c = 26, L = LENS;
    g.strokeStyle = 'rgba(255,233,168,0.8)'; g.lineWidth = 5; g.setLineDash([14, 10]);
    g.beginPath(); g.moveTo(tipX, BAR.y + BAR.h); g.lineTo(L.x + 40, L.y - L.r); g.stroke(); g.setLineDash([]);
    g.save(); g.beginPath(); g.arc(L.x, L.y, L.r, 0, TAU); g.clip();
    g.fillStyle = '#0a1630'; g.fillRect(L.x - L.r, L.y - L.r, 2 * L.r, 2 * L.r);
    const top = L.y - 3 * c, bot = L.y + 3 * c, edge = L.x - 4 * c + n * c;
    for (let x = L.x - 7 * c; x < L.x + 7 * c; x += c) for (let y = top; y < bot; y += c) {
      g.fillStyle = x < edge ? '#3b8cff' : '#2a3a58'; g.fillRect(x + 1, y + 1, c - 2, c - 2);
    }
    // いま進んだ1マスを光らせる
    if (n > 0) { const k = clamp(1 - (t - TL.NINES[n - 1]) / 0.5); g.fillStyle = `rgba(255,255,255,${0.9 * k})`; g.fillRect(edge - c + 1, top + 1, c - 2, bot - top - 2); }
    g.restore();
  }
}

// ============ 小物 ============
function makeMonitor() {
  const g = new THREE.Group();
  const dark = M(0x15171c, { roughness: 0.35, metalness: 0.2 });
  const bez = mesh(new RoundedBoxGeometry(3.9, 2.5, 0.16, 3, 0.05), dark); g.add(bez);
  const back = mesh(new RoundedBoxGeometry(2.2, 1.4, 0.3, 3, 0.1), dark); back.position.z = -0.15; g.add(back);
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const scrM = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(1.05) });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(3.66, 2.29), scrM); scr.position.z = 0.081; g.add(scr);
  const neck = mesh(new THREE.BoxGeometry(0.3, 1.7, 0.14), M(0x2a2d33, { metalness: 0.6, roughness: 0.3 })); neck.position.set(0, -1.6, -0.25); g.add(neck);
  const base = mesh(new THREE.CylinderGeometry(0.6, 0.66, 0.06, 40), M(0x2a2d33, { metalness: 0.6, roughness: 0.3 })); base.position.set(0, -2.72, -0.25); g.add(base);
  // 画面の光
  const lamp = new THREE.PointLight(0x9cc4ff, 3, 6, 2); lamp.position.set(0, 0, 1.2); g.add(lamp);
  let key = '';
  return {
    g, lamp, scrM,
    draw(t) { const k = String(Math.round(t * FPS * 2)); if (k === key) return; key = k; drawScreen(cv.getContext('2d'), t); tex.needsUpdate = true; },
  };
}
function makeLens() {
  const g = new THREE.Group();
  const gold = M(0xd9b24a, { metalness: 0.8, roughness: 0.25 });
  const ring = mesh(new THREE.TorusGeometry(0.44, 0.06, 16, 64), gold, false); g.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.44, 48), new THREE.MeshBasicMaterial({ color: 0xbfe3ff, transparent: true, opacity: 0.12, depthWrite: false })); g.add(glass);
  const handle = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.9, 16), M(0x5a3a22, { roughness: 0.5 }), false);
  handle.position.set(0.48 * Math.SQRT1_2 + 0.3, -0.48 * Math.SQRT1_2 - 0.3, 0); handle.rotation.z = Math.PI / 4; g.add(handle);
  return g;
}
function makeCup() {
  const g = new THREE.Group();
  const w = M(0xfafafa, { roughness: 0.3 });
  const body = mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.28, 24), w); body.position.y = 0.14; g.add(body);
  const cof = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), M(0x4a2a14)); cof.rotation.x = -Math.PI / 2; cof.position.y = 0.27; g.add(cof);
  const h = mesh(new THREE.TorusGeometry(0.08, 0.025, 8, 16), w); h.position.set(0.18, 0.15, 0); g.add(h);
  return g;
}
const webTex = () => canvasTex(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2.5;
  for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 * i / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * 1.1 * Math.cos(a), w * 1.1 * Math.sin(a)); g.stroke(); }
  for (let r = 30; r < w; r += 34) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 * i / 6, rr = r * (0.92 + 0.08 * Math.cos(i * 2)); const x = rr * Math.cos(a), y = rr * Math.sin(a); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
});
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#b07a4a'; g.fillRect(0, 0, w, h);
  const r = rng(16);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,55,25,${0.1 + 0.2 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
});

// 昼夜：0=昼、1=夜
const night = t => (t < T.day0 || t >= T.day1 ? 0 : 0.5 - 0.5 * Math.cos(TAU * (t - T.day0) / T.dayPeriod));

// ============ 部屋 ============
function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  const sun = lights(scene, stage, { amb: 0, sun: 1.4, pos: [-4, 10, 8], range: 7, env: 0.4 });
  const hemi = new THREE.HemisphereLight(0xffffff, 0x554433, 0.6); scene.add(hemi);
  // 床・壁・天井
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x9a7350, { map: woodTex(), roughness: 0.6 }), false); floor.material.map.repeat.set(6, 12); floor.material.map.wrapS = floor.material.map.wrapT = THREE.RepeatWrapping;
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0xe9e2d4, { roughness: 0.9 }), WZ = -1.6;
  const wall = (w, h, x, y) => { const m = mesh(new THREE.BoxGeometry(w, h, 0.2), wallM, false); m.position.set(x, y, WZ); scene.add(m); };
  // 窓の穴：x -2.4〜2.4、y 1.6〜6.8
  wall(20, 1.6, 0, 0.8); wall(20, 3, 0, 8.3); wall(8, 5.2, -6.4, 4.2); wall(8, 5.2, 6.4, 4.2);
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), M(0xf4f0e8), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = 7.4; scene.add(ceil);
  const frM = M(0xf7f7f7, { roughness: 0.4 });
  const fr = (w, h, x, y) => { const m = mesh(new THREE.BoxGeometry(w, h, 0.3), frM, false); m.position.set(x, y, WZ + 0.05); scene.add(m); };
  fr(5.0, 0.14, 0, 1.6); fr(5.0, 0.14, 0, 6.8); fr(0.14, 5.3, -2.43, 4.2); fr(0.14, 5.3, 2.43, 4.2); fr(0.08, 5.2, -1.2, 4.2); fr(0.08, 5.2, 1.2, 4.2);
  const sill = mesh(new THREE.BoxGeometry(5.2, 0.08, 0.5), frM, false); sill.position.set(0, 1.62, WZ + 0.2); scene.add(sill);
  // 窓の外：空・太陽・月・星・街
  const skyM = new THREE.MeshBasicMaterial({ color: 0x8fd0ff });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), skyM); sky.position.set(0, 5, -6); scene.add(sky);
  const sunB = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), glowM(0xfff2a0, 2.0)); scene.add(sunB);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), glowM(0xe8eeff, 1.4)); scene.add(moon);
  const starM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), r = rng(161);
  for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03 + 0.03 * r(), 6, 4), starM); s.position.set((r() - 0.5) * 9, 2.5 + r() * 6, -5.9); scene.add(s); }
  const bldM = M(0x6f7f99, { roughness: 0.9 }), litM = glowM(0xffe9a8, 1.3, { transparent: true, opacity: 0 });
  for (let i = 0; i < 14; i++) {
    const w = 0.6 + 0.5 * r(), h = 1.6 + 1.8 * r(), x = -4.2 + i * 0.65;
    const b = mesh(new THREE.BoxGeometry(w, h, 0.6), bldM, false); b.position.set(x, h / 2, -4.5); scene.add(b);
    for (let j = 0; j < 4; j++) { const wi = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.12), litM); wi.position.set(x + (r() - 0.5) * w * 0.7, 0.6 + r() * (h - 0.8), -4.19); scene.add(wi); }
  }
  // 机
  const desk = new THREE.Group(); scene.add(desk);
  const deskM = M(0xffffff, { map: woodTex(), roughness: 0.5 });
  const top = mesh(new THREE.BoxGeometry(5.6, 0.12, 2.2), deskM); top.position.y = 1.44; desk.add(top);
  for (const x of [-2.65, 2.65]) for (const z of [-0.95, 0.95]) { const l = mesh(new THREE.BoxGeometry(0.12, 1.38, 0.12), M(0x3a3d42)); l.position.set(x, 0.69, z); desk.add(l); }
  const kb = mesh(new RoundedBoxGeometry(2.0, 0.06, 0.6, 2, 0.02), M(0x2a2d33)); kb.position.set(-0.2, 1.53, 0.55); desk.add(kb);
  const mouse = mesh(new RoundedBoxGeometry(0.2, 0.07, 0.3, 2, 0.03), M(0x2a2d33)); mouse.position.set(1.15, 1.535, 0.6); desk.add(mouse);
  // モニター
  const mon = makeMonitor(); mon.g.position.set(0, 4.25, -0.2); scene.add(mon.g);
  const lens = makeLens(); scene.add(lens);
  const LX = (LENS.x / CW - 0.5) * 3.66, LY = 4.25 + (0.5 - LENS.y / CH) * 2.29;
  // カップの塔：3本 × 4個
  const cups = []; const towers = [[-2.15, 0.75], [-1.7, 0.8], [-1.95, 0.25]];
  for (let i = 0; i < TL.N_CUPS; i++) { const c = makeCup(); const [x, z] = towers[i % 3]; c.rotation.y = i * 0.9; scene.add(c); cups.push({ c, x, z, lv: Math.floor(i / 3), at: T.cups0 + i * (T.cups1 - T.cups0) / TL.N_CUPS }); }
  // 蜘蛛の巣
  const wt = webTex(), webs = [];
  const addWeb = (x, y, z, rz, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: wt, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.geometry.translate(0.5, -0.5, 0); m.position.set(x, y, z); m.rotation.z = rz; scene.add(m); webs.push({ m, s }); };
  addWeb(-1.95, 5.5, -0.1, 0, 1.0); addWeb(1.95, 5.5, -0.1, -Math.PI / 2, 1.0);
  addWeb(-2.6, 1.38, 1.1, 0, 1.1); addWeb(2.6, 1.38, 1.1, -Math.PI / 2, 1.1);
  addWeb(-0.15, 3.0, 0.0, -Math.PI / 2, 0.7);
  // 観葉植物
  const plant = new THREE.Group(); plant.position.set(2.2, 0, 0.2); scene.add(plant);
  const pot = mesh(new THREE.CylinderGeometry(0.36, 0.28, 0.7, 24), M(0xc0623b)); pot.position.y = 0.35; plant.add(pot);
  const stemM = M(0x3f7a2e), leafM = M(0x3c9a4a, { roughness: 0.5 });
  const stem = mesh(new THREE.CylinderGeometry(0.05, 0.07, 1, 10), stemM); stem.geometry.translate(0, 0.5, 0); stem.position.y = 0.7; plant.add(stem);
  const leaves = [];
  for (let i = 0; i < 18; i++) {
    const h = 0.95 + i * 0.36, side = i % 2 ? 1 : -1;
    const lf = mesh(new THREE.SphereGeometry(0.32, 16, 10), leafM); lf.geometry.scale(1, 0.18, 0.55);
    lf.position.set(0, h, 0); lf.rotation.z = side * 0.5; lf.rotation.y = i * 1.3; plant.add(lf);
    leaves.push({ lf, h, side });
  }
  // 人物
  const hero = makeFigure({ shirt: 0x2f7df6 });
  hero.g.position.set(1.45, 0, 1.9); hero.g.rotation.y = -0.75; scene.add(hero.g);
  hero.stool.children[0].material.color.setHex(0x333333);
  const skinM = hero.head.children[0].material, handMs = [hero.armR.children[1].material, hero.armL.children[1].material];
  const cheeks = hero.head.children.filter(c => c.geometry.type === 'CircleGeometry');
  const SKIN = new THREE.Color(0xffd9b3), BONE = new THREE.Color(0xf1ede2), BROWN = new THREE.Color(0x3a2a1e), GREY = new THREE.Color(0xeeeeee);
  const hairM = M(0x3a2a1e, { roughness: 0.8 });
  const hair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.55), hairM); hair.rotation.x = -0.45; hair.position.y = 0.02; hero.head.add(hair);
  const beardM = M(0xe8e8e8, { roughness: 0.9 });
  const beard = mesh(new THREE.SphereGeometry(0.4, 24, 16), beardM); beard.position.set(0, -0.32, 0.28); hero.head.add(beard);
  const teeth = new THREE.Group(); teeth.position.set(0, -0.2, 0.5); hero.head.add(teeth);
  teeth.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.13, 0.04), new THREE.MeshBasicMaterial({ color: 0x111111 })));
  for (let i = 0; i < 6; i++) { const th = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.05), M(0xffffff)); th.position.set(-0.15 + i * 0.06, 0, 0.01); teeth.add(th); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.1, 3), new THREE.MeshBasicMaterial({ color: 0x111111 })); nose.position.set(0, -0.04, 0.53); nose.rotation.x = Math.PI; hero.head.add(nose);
  // 紙吹雪 300枚（010 から写した）
  const COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.14), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 300);
  conf.frustumCulled = false; scene.add(conf);
  const rc = rng(77), cc = new THREE.Color(), cf = [];
  for (let i = 0; i < 300; i++) {
    conf.setColorAt(i, cc.setHex(COLS[i % COLS.length]).multiplyScalar(1.2));
    cf.push({ x: (rc() - 0.5) * 5.6, z: -0.8 + rc() * 4.5, v: 2.0 + 1.5 * rc(), d: rc() * 1.5, ph: rc() * TAU, w: 1 + 2 * rc(), ax: V3(rc() - 0.5, rc() - 0.5, rc() - 0.5).normalize() });
  }
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(1, 1, 1);
  const SKY_D = new THREE.Color(0x8fd0ff), SKY_N = new THREE.Color(0x0b1030), BLD_D = new THREE.Color(0x6f7f99), BLD_N = new THREE.Color(0x1c2233);

  function update(t) {
    mon.draw(t);
    const done = t >= T.done && t < T.blue;
    // 昼夜
    const nf = night(t);
    skyM.color.copy(SKY_D).lerp(SKY_N, nf); bldM.color.copy(BLD_D).lerp(BLD_N, nf); starM.opacity = nf; litM.opacity = nf;
    const a = t < T.day0 || t >= T.day1 ? 0 : TAU * (t - T.day0) / T.dayPeriod;
    sunB.position.set(-3.0 * Math.sin(a) - 1.6, 3.4 + 3.0 * Math.cos(a), -5.8);
    moon.position.set(3.0 * Math.sin(a) - 1.6, 3.4 - 3.0 * Math.cos(a), -5.8);
    hemi.intensity = lerp(0.6, 0.18, nf); sun.intensity = lerp(1.4, 0.15, nf);
    mon.lamp.intensity = done ? 6 : 3; mon.lamp.color.setHex(done ? 0x7dff9a : t >= T.blue && t < T.off ? 0x4f8bff : 0x9cc4ff);
    // 拡大鏡
    const ls = t < T.done ? sstep(T.lens, T.lens + 0.3, t) : 0;
    lens.scale.setScalar(ls); lens.position.set(LX, LY, -0.04);
    // カップ
    for (const c of cups) {
      const k = sstep(c.at, c.at + 0.12, t);
      c.c.scale.setScalar(k > 0 ? 1 : 0); c.c.position.set(c.x, 1.5 + c.lv * 0.3 + 0.5 * (1 - k), c.z);
    }
    // 蜘蛛の巣と植物
    const wk = sstep(T.web0, T.web1, t);
    for (const w of webs) w.m.scale.setScalar(Math.max(0.001, w.s * wk));
    const st = lerp(0.9, 6.7, sstep(T.web0, T.web1, t));
    stem.scale.y = st;
    for (const l of leaves) l.lf.scale.setScalar(sstep(l.h - 0.6, l.h - 0.2, st + 0.7));
    deskM.color.setHex(0xffffff).lerp(new THREE.Color(0x9a9a9a), wk * 0.5);
    // 人物
    const sk = sstep(T.skel0, T.skel1, t), bk = sstep(T.beard0, T.beard1, t);
    skinM.color.copy(SKIN).lerp(BONE, sk); for (const m of handMs) m.color.copy(SKIN).lerp(BONE, sk);
    for (const c of cheeks) c.visible = sk < 0.3;
    hairM.color.copy(BROWN).lerp(GREY, bk); hair.scale.setScalar(Math.max(0.001, 1 - sk));
    beard.scale.set(1, lerp(0.5, 1.4, bk), 0.75).multiplyScalar(Math.max(0.001, bk * (1 - sk))); beard.position.y = -0.3 - 0.25 * bk;
    teeth.scale.setScalar(Math.max(0.001, sk)); nose.scale.setScalar(Math.max(0.001, sk));
    hero.body.material.color.setHex(0x2f7df6).lerp(new THREE.Color(0x6b7a90), sk * 0.7);
    // 表情
    const smile = t < T.stall;
    hero.mouth.visible = sk < 0.5;
    hero.mouth.scale.set(smile ? 2.4 : 0.8, smile ? 0.9 : 0.35, 0.4);
    const ey = sk > 0.5 ? 2.4 : t >= T.cups0 ? 0.3 : t >= T.squint ? 0.55 : 1;
    hero.eyes.forEach(e => e.scale.set(sk > 0.5 ? 2.4 : 1, ey, sk > 0.5 ? 0.6 : 1));
    // 体の動き
    let hop = 0, arm = -0.15;
    if (t >= T.run0 && t < T.stall) hop = 0.08 * Math.abs(Math.sin(TAU * 2 * t));
    if (t >= T.done) {
      const up = t < T.blue ? sstep(T.done, T.done + 0.25, t) : 1 - sstep(T.armDown0, T.armDown1, t);
      arm = lerp(-0.15, -2.9, up);
      if (t < T.blue) hop = 0.25 * Math.abs(Math.sin(TAU * 2 * (t - T.done)));
    }
    hero.inner.position.y = hop; hero.armR.rotation.x = hero.armL.rotation.x = arm;
    hero.armR.rotation.z = hero.armL.rotation.z = 0;
    if (arm < -1) { hero.armR.rotation.z = 0.7; hero.armL.rotation.z = -0.7; }
    hero.head.rotation.x = t >= T.blue && t < T.zero ? 0.25 * sstep(T.armDown0, T.armDown1, t) : t >= T.zero ? 0.25 : 0;
    // 紙吹雪
    for (let i = 0; i < 300; i++) {
      const c = cf[i], tau = t - T.done - c.d;
      if (!done || tau < 0) { conf.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      P.set(c.x + 0.3 * Math.sin(c.w * TAU * tau * 0.5 + c.ph), 7.2 - ((c.v * tau) % 7.4), c.z);
      Q.setFromAxisAngle(c.ax, c.ph + 6 * tau); Mx.compose(P, Q, S); conf.setMatrixAt(i, Mx);
    }
    conf.instanceMatrix.needsUpdate = true;
    // カメラ
    let cz = lerp(12.6, 12.0, sstep(0, T.done, t)), sx = 0, sy = 0;
    if (done) { sx = 0.04 * Math.sin(TAU * 2 * t); sy = 0.04 * Math.cos(TAU * 2 * t + 1); }
    if (t >= T.blue) cz -= 0.15 * sstep(19.0, T.zero, t);
    cam.position.set(sx, 4.4 + sy, cz); cam.lookAt(0, 3.3, 0);
  }
  const samples = t => (t < T.run0 ? 2 : (t >= T.day0 && t < T.day1) || (t >= T.done && t < T.blue) ? 8 : 4);
  const bloom = t => (t >= T.done && t < T.blue ? 0.8 : 0.3);
  return { scene, cam, update, samples, bloom, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage);
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, 'アップデートが<br><b>99%で止まるやつ</b>', { to: T.title });
    if (t >= TL.WAIT[0][0] && t < T.done) {
      let w = TL.WAIT[0]; for (const x of TL.WAIT) if (t >= x[0]) w = x;
      ui.counter(t, { pill: '待ち時間', num: w[1], unit: w[2], popAt: w[0] });
    }
    ui.flash(t, T.done);
  }
  return { frame };
}
