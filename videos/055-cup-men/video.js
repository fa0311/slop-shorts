// 055 カップ麺の3分は長い
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'カップ麺の3分は長い', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, DUR } = TL;

const TOP = 1.45;                       // 机の天板の高さ
const CUP = V3(-0.4, TOP, 0.55);       // カップの底の中心
const CUP_H = 0.6, CUP_R = 0.34;
const TIMER = V3(0.47, TOP, 0.15);
const HERO_Z = -1.35;
const SANS = '"Noto Sans CJK JP", sans-serif';
const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const C = hex => new THREE.Color(hex);
const mixC = (a, b, k) => C(a).lerp(C(b), clamp(k));
const frac = x => x - Math.floor(x);
const inRange = (t, a, b) => t >= a && t < b;

// ============ 部屋：奥の壁（窓の穴つき）、窓の外の空と太陽と街、床、戸棚 ============
const WIN = { x0: -1.55, x1: -0.45, y0: 2.25, y1: 3.45, z: -2.6 };
function buildRoom(scene) {
  const tile = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f3ead8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d8ccb2'; g.lineWidth = 6;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); }
  }, [3, 3]);
  const wallM = M(0xffffff, { map: tile, roughness: 0.8 });
  const part = (x0, x1, y0, y1) => { const m = box(x1 - x0, y1 - y0, 0.12, wallM, false); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WIN.z); scene.add(m); };
  part(-6, WIN.x0, 0, 8); part(WIN.x1, 6, 0, 8); part(WIN.x0, WIN.x1, 0, WIN.y0); part(WIN.x0, WIN.x1, WIN.y1, 8);
  // 窓枠と十字の桟
  const frM = M(0xfafafa, { roughness: 0.5 });
  const fr = (w, h, x, y) => { const m = box(w, h, 0.18, frM, false); m.position.set(x, y, WIN.z + 0.02); scene.add(m); };
  const cx = (WIN.x0 + WIN.x1) / 2, cy = (WIN.y0 + WIN.y1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0;
  fr(ww + 0.16, 0.08, cx, WIN.y0); fr(ww + 0.16, 0.08, cx, WIN.y1); fr(0.08, wh, WIN.x0, cy); fr(0.08, wh, WIN.x1, cy);
  fr(0.05, wh, cx, cy); fr(ww, 0.05, cx, cy);
  // 空（色は時刻で変える）と太陽
  const skyM = new THREE.MeshBasicMaterial({ color: 0x8fd0ff });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), skyM); sky.position.set(cx, cy, WIN.z - 0.9); scene.add(sky);
  const sunM = new THREE.MeshBasicMaterial({ color: 0xfff1a8 });
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), sunM); scene.add(sun);
  // 遠くの街（太陽はこの後ろに沈む）
  const cityM = new THREE.MeshBasicMaterial({ color: 0x5b6b86 });
  const r = rng(55);
  for (let i = 0; i < 9; i++) { const h = 0.15 + 0.3 * r(), w = 0.14 + 0.1 * r(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), cityM); b.position.set(WIN.x0 - 0.1 + i * 0.16, WIN.y0 + h / 2, WIN.z - 0.4); scene.add(b); }
  // 床と戸棚
  const floor = mesh(new THREE.PlaneGeometry(14, 10), M(0xb48a5c, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 1; scene.add(floor);
  const wood = M(0xc98d52, { roughness: 0.6 });
  const cab = box(1.6, 1.1, 0.6, wood); cab.position.set(1.3, 4.1, WIN.z + 0.35); scene.add(cab);
  for (const x of [0.92, 1.68]) { const k = box(0.05, 0.25, 0.05, M(0x777777, { metalness: 0.6, roughness: 0.3 }), false); k.position.set(x, 3.8, WIN.z + 0.68); scene.add(k); }
  const shelf = box(1.4, 0.06, 0.4, wood); shelf.position.set(1.25, 2.75, WIN.z + 0.25); scene.add(shelf);
  [[0.75, 0xe5484d], [1.05, 0x2f7df6], [1.35, 0x22b573], [1.65, 0xf5b301]].forEach(([x, c]) => { const j = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 20), M(c, { roughness: 0.4 })); j.position.set(x, 2.93, WIN.z + 0.25); scene.add(j); });
  // 時刻 t の窓の外：日が沈んで（夕焼け → 夜）、また昇る（朝焼け → 昼）
  return t => {
    const down = sstep(T.sun, T.sunDown, t), up = sstep(T.sunUp, T.sunEnd, t);
    const night = down * (1 - up);
    // 沈む：右上から街の後ろへ。昇る：左下から元の位置へ
    let x, y;
    if (t < T.sunUp) { x = lerp(-0.75, -0.95, down); y = lerp(3.1, 1.95, down); } else { x = lerp(-1.3, -0.75, up); y = lerp(1.95, 3.1, up); }
    sun.position.set(x, y, WIN.z - 0.6);
    const dusk = Math.max(bump(t, (T.sun + T.sunDown) / 2 + 0.1, 0.3), bump(t, (T.sunUp + T.sunEnd) / 2 - 0.1, 0.3));
    skyM.color.copy(mixC(0x8fd0ff, 0x1a2350, night)).lerp(C(0xff8a3d), dusk * 0.8);
    sunM.color.copy(mixC(0xfff1a8, 0xff6a2a, dusk));
    cityM.color.copy(mixC(0x5b6b86, 0x20263a, night));
    return night;
  };
}

// ============ 机 ============
function buildTable(scene) {
  const cloth = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#fbf6ee'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(214,72,77,0.55)';
    for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 32, h); c.fillRect(0, i * 64, w, 32); }
  }, [5, 6]);
  const top = box(3.6, 0.1, 4.0, M(0xffffff, { map: cloth, roughness: 0.8 })); top.position.set(0, TOP - 0.05, 0.95); scene.add(top);
  const legM = M(0x8a6a48);
  for (const [x, z] of [[-1.65, -0.9], [1.65, -0.9], [-1.65, 2.8], [1.65, 2.8]]) { const l = box(0.1, TOP - 0.1, 0.1, legM); l.position.set(x, (TOP - 0.1) / 2, z); scene.add(l); }
}

// ============ カップ麺：容器、中の麺、ふた（奥の縁を軸に開く）、ふたの上のはし ============
function buildCup(scene) {
  const g = new THREE.Group(); g.position.copy(CUP); scene.add(g);
  const label = canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d7263d'; c.fillRect(0, 0, w, 46); c.fillRect(0, h - 40, w, 40);
    c.fillStyle = '#d7263d'; c.font = `bold 92px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('めん', w * 0.25, h * 0.53); c.fillText('めん', w * 0.75, h * 0.53);
  });
  const outer = mesh(new THREE.CylinderGeometry(CUP_R, 0.25, CUP_H, 48, 1, true), M(0xffffff, { map: label, roughness: 0.5 })); outer.position.y = CUP_H / 2; outer.rotation.y = -0.3; g.add(outer);
  const inner = mesh(new THREE.CylinderGeometry(CUP_R - 0.01, 0.24, CUP_H, 48, 1, true), M(0xeeeeee, { side: THREE.BackSide }), false); inner.position.y = CUP_H / 2; g.add(inner);
  const rim = mesh(new THREE.TorusGeometry(CUP_R, 0.018, 8, 48), M(0xffffff), false); rim.rotation.x = Math.PI / 2; rim.position.y = CUP_H; g.add(rim);
  const noodleM = M(0xf2cf6b, { roughness: 0.5 });
  const surface = mesh(new THREE.CylinderGeometry(CUP_R - 0.02, CUP_R - 0.02, 0.04, 40), noodleM, false); surface.position.y = CUP_H - 0.1; g.add(surface);
  // ふくらんだ麺のかたまり（あふれる場面で大きくなる）
  const mound = mesh(new THREE.SphereGeometry(0.5, 32, 20), noodleM); mound.position.y = CUP_H; mound.scale.setScalar(0); g.add(mound);
  // ふた：白地に赤い輪と「3分」
  const lidTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d7263d'; c.lineWidth = 18; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 22, 0, TAU); c.stroke();
    c.fillStyle = '#d7263d'; c.font = `bold 84px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3分', w / 2, h / 2 + 4);
  });
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, CUP_H + 0.01, -CUP_R); g.add(lidPivot);
  const lid = mesh(new THREE.CylinderGeometry(CUP_R + 0.03, CUP_R + 0.03, 0.012, 48), [M(0xffffff), M(0xffffff, { map: lidTex }), M(0xdddddd)]);
  lid.position.set(0, 0.006, CUP_R); lidPivot.add(lid);
  const tab = box(0.1, 0.012, 0.1, M(0xffffff)); tab.position.set(0, 0.006, 2 * CUP_R + 0.06); lidPivot.add(tab);
  // ふたのおもりのはし（2本、左右に寝かせる）
  const sticks = new THREE.Group(); g.add(sticks);
  const stickM = M(0x8a5a2b);
  for (const dz of [-0.05, 0.05]) { const s = mesh(new THREE.CylinderGeometry(0.018, 0.014, 0.95, 8), stickM); s.rotation.z = Math.PI / 2; s.position.z = dz; sticks.add(s); }
  return { g, lidPivot, sticks, mound, surface };
}

// ============ キッチンタイマー：黄色い箱に、大きな数字の画面 ============
function buildTimer(scene) {
  const g = new THREE.Group(); g.position.copy(TIMER); g.rotation.y = -0.45; scene.add(g);
  const body = mesh(new RoundedBoxGeometry(0.78, 0.62, 0.32, 4, 0.08), M(0xffc93c, { roughness: 0.45 })); body.position.y = 0.31; g.add(body);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.32), new THREE.MeshBasicMaterial({ map: tex })); screen.position.set(0, 0.36, 0.165); g.add(screen);
  for (const x of [-0.22, 0, 0.22]) { const b = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), M(x ? 0xffffff : 0xe5484d)); b.position.set(x, 0.1, 0.15); b.rotation.x = Math.PI / 2; g.add(b); }
  let last = '';
  function show(text) {
    if (text === last) return; last = text;
    const c = cv.getContext('2d');
    c.fillStyle = '#b9d6a2'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = '#16240f'; c.font = `bold 210px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, 256, 140); tex.needsUpdate = true;
  }
  return { g, show };
}

// ============ やかん ============
function buildKettle(scene) {
  const g = new THREE.Group(); scene.add(g);
  const steel = M(0xc8ccd2, { metalness: 0.7, roughness: 0.25 });
  const body = mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.42, 32), steel); g.add(body);
  const lidK = mesh(new THREE.SphereGeometry(0.24, 24, 12, 0, TAU, 0, Math.PI / 2), steel); lidK.position.y = 0.21; g.add(lidK);
  const knob = mesh(new THREE.SphereGeometry(0.05, 12, 8), M(0x222222)); knob.position.y = 0.46; g.add(knob);
  const handle = mesh(new THREE.TorusGeometry(0.2, 0.03, 8, 24, Math.PI), M(0x222222)); handle.position.y = 0.3; g.add(handle);
  const spout = mesh(new THREE.CylinderGeometry(0.035, 0.06, 0.42, 12), steel); spout.position.set(-0.33, 0.05, 0); spout.rotation.z = 0.95; g.add(spout);
  const tip = new THREE.Object3D(); tip.position.set(-0.5, 0.17, 0); g.add(tip);
  const streamM = new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.75 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 10), streamM); scene.add(stream);
  return { g, tip, stream };
}

// ============ 湯気（白い玉が昇って消える） ============
function buildSteam(scene) {
  const list = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(m); list.push(m);
  }
  return (t, amt) => list.forEach((m, i) => {
    const f = frac(t * 0.55 + i / list.length);
    m.position.set(CUP.x + 0.12 * Math.sin(TAU * (f * 0.8 + i * 0.37)), CUP.y + CUP_H + 0.1 + f * 1.0, CUP.z + 0.05 * Math.cos(i));
    m.scale.setScalar(0.06 + 0.1 * f);
    m.material.opacity = amt * 0.3 * Math.sin(Math.PI * f);
  });
}

// ============ あふれた麺：細い麺を何百本も（先に置き場所を決めておく） ============
function buildNoodles(scene) {
  const r = rng(551), geos = [];
  for (let k = 0; k < 8; k++) {
    const pts = []; const amp = 0.04 + 0.03 * r(), fq = 3 + 3 * r(), ph = TAU * r();
    for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(V3((u - 0.5) * 0.55, 0.01 * Math.sin(u * 9 + ph), amp * Math.sin(TAU * fq * u + ph))); }
    geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.028, 6, false));
  }
  const mat = M(0xf2cf6b, { roughness: 0.5 }), per = 34, meshes = geos.map(gm => { const m = new THREE.InstancedMesh(gm, mat, per); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; });
  const items = [];
  const src = V3(CUP.x, CUP.y + CUP_H, CUP.z);
  for (let i = 0; i < per * geos.length; i++) {
    let pos, q = new THREE.Quaternion();
    if (i % 3 === 0) {
      // カップの上に盛り上がった山
      const th = TAU * r(), ph = Math.acos(r()), rad = 0.2 + 0.38 * r();
      pos = V3(src.x + rad * Math.sin(ph) * Math.cos(th), src.y + rad * Math.cos(ph) * 0.9, src.z + rad * Math.sin(ph) * Math.sin(th));
      q.setFromEuler(new THREE.Euler(TAU * r(), TAU * r(), TAU * r()));
    } else {
      // 机の上に広がる（タイマーの上はよける）
      const th = TAU * r(), d = 0.35 + 1.25 * Math.sqrt(r());
      let x = clamp(src.x + d * Math.cos(th), -1.75, 1.75), z = clamp(src.z + d * Math.sin(th), -0.95, 2.0);
      if (Math.hypot(x - TIMER.x, z - TIMER.z) < 0.5) { x = TIMER.x + 0.55 * Math.sign(x - TIMER.x || 1); }
      pos = V3(x, TOP + 0.03 + 0.04 * r(), z);
      q.setFromEuler(new THREE.Euler(0, TAU * r(), 0));
    }
    const d = Math.hypot(pos.x - src.x, pos.z - src.z);
    items.push({ mesh: meshes[i % geos.length], idx: Math.floor(i / geos.length), pos, q, at: T.burst + 0.75 * (d / 1.6) + 0.12 * r() });
  }
  const mtx = new THREE.Matrix4(), S = V3(), P = V3();
  return t => {
    for (const it of items) {
      const k = sstep(it.at, it.at + 0.3, t);
      P.copy(src).lerp(it.pos, k); S.setScalar(k < 0.001 ? 0 : lerp(0.3, 1, k));
      mtx.compose(P, it.q, S); it.mesh.setMatrixAt(it.idx, mtx);
    }
    meshes.forEach(m => { m.instanceMatrix.needsUpdate = true; });
  };
}

// ============ 主人公の小道具：スマホ、本、編み物、腕立て用の立った姿、手のはし ============
function buildProps(scene, hero) {
  // スマホ
  const phone = new THREE.Group(); scene.add(phone);
  phone.add(box(0.26, 0.46, 0.03, M(0x222831)));
  const ps = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.4), glowM(0x7fc8ff, 1.1)); ps.position.z = -0.017; ps.rotation.y = Math.PI; phone.add(ps);
  // 本：背を軸に2枚の表紙が開く。めくれるページ1枚
  const book = new THREE.Group(); scene.add(book);
  const coverM = M(0x3d6bd1, { roughness: 0.5 }), pageM = M(0xfdfbf2);
  const halves = [-1, 1].map(s => { const p = new THREE.Group(); book.add(p); const c = box(0.36, 0.5, 0.03, coverM); c.position.x = s * 0.18; p.add(c); const pg = box(0.34, 0.47, 0.04, pageM); pg.position.set(s * 0.17, 0, -0.03); p.add(pg); return p; });
  const pagePivot = new THREE.Group(); book.add(pagePivot);
  const page = mesh(new THREE.PlaneGeometry(0.33, 0.46), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })); page.position.set(0.17, 0, -0.05); pagePivot.add(page);
  // 編み物：棒2本と、赤白しまのマフラー（下に伸び、机の上を手前へ這う）
  const stripe = canvasTex(64, 256, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e5484d'; c.fillRect(0, i * h / 8, w, h / 8); } }, [1, 3]);
  const scarfM = M(0xffffff, { map: stripe, roughness: 0.9 });
  const knit = new THREE.Group(); scene.add(knit);
  const needles = [0.5, -0.5].map(a => { const n = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.7, 8), M(0x9aa0a8, { metalness: 0.6, roughness: 0.3 })); n.rotation.z = a; knit.add(n); return n; });
  const scarfV = box(0.3, 1, 0.05, scarfM); scene.add(scarfV);
  const scarfH = box(0.3, 0.05, 1, scarfM); scene.add(scarfH);
  // 首に巻いたマフラー（編み上げてから最後まで巻いたまま）
  const neck = new THREE.Group(); neck.position.y = 2.08; hero.inner.add(neck);
  const ring = mesh(new THREE.TorusGeometry(0.36, 0.11, 12, 32), M(0xe5484d, { roughness: 0.9 })); ring.rotation.x = Math.PI / 2; neck.add(ring);
  const tail = box(0.22, 0.6, 0.08, scarfM); tail.position.set(0.2, -0.3, 0.42); tail.rotation.z = 0.1; neck.add(tail);
  // 腕立て伏せをする姿（同じ服の立った人形を、机の奥に横向きにうつぶせで置く）
  const push = makeFigure({ shirt: 0x2f7df6, standing: true }); scene.add(push.g);
  push.g.rotation.order = 'YXZ'; push.g.rotation.set(Math.PI / 2, -Math.PI / 2, 0); push.g.scale.setScalar(0);
  push.armR.rotation.x = push.armL.rotation.x = -Math.PI / 2;
  // 手に持つはし（左手）と、先の位置
  const hand = new THREE.Group(); hand.position.y = -0.86; hero.armL.add(hand);
  for (const dx of [-0.035, 0.035]) { const s = mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.95, 8), M(0x8a5a2b)); s.position.set(dx, -0.45, 0); hand.add(s); }
  const tip = new THREE.Object3D(); tip.position.y = -0.92; hand.add(tip);
  // 持ち上げるときのはし（先が原点、上へ伸びる）
  const lifter = new THREE.Group(); scene.add(lifter);
  for (const dx of [-0.04, 0.04]) { const s = mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.95, 8), M(0x8a5a2b)); s.position.set(dx, 0.47, 0); lifter.add(s); }
  return { phone, book, halves, pagePivot, knit, scarfV, scarfH, neck, push, hand, tip, lifter };
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf3ead8);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
  const sunL = lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [3, 9, 6], range: 4 });
  const hemi = scene.children.find(o => o.isHemisphereLight);
  const room = buildRoom(scene);
  buildTable(scene);
  const cup = buildCup(scene), timer = buildTimer(scene), kettle = buildKettle(scene), steam = buildSteam(scene), noodles = buildNoodles(scene);
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(0, 0, HERO_Z); scene.add(hero.g);
  const pr = buildProps(scene, hero);
  // 太いうどんのような1本（持ち上げる場面で毎コマ形を作り直す）
  const udonM = M(0xffe39a, { roughness: 0.35, emissive: 0x403010 });
  const udon = mesh(new THREE.BufferGeometry(), udonM); scene.add(udon);
  const tmp = V3();

  function poseHero(t) {
    const h = hero;
    h.inner.position.set(0, 0, 0); h.inner.rotation.set(0, 0, 0); h.head.rotation.set(0, 0, 0);
    h.armR.rotation.set(0, 0, 0); h.armL.rotation.set(0, 0, 0);
    let eye = [1, 1], mouth = [1, 1];
    if (t < T.start) {
      // やかんを持つ右手を前へ
      const k = sstep(T.pourIn, T.pour, t) * (1 - sstep(T.pourEnd, T.pourOut, t));
      h.armR.rotation.x = -1.3 * k; h.armR.rotation.z = 0.25 * k;
      h.head.rotation.x = 0.25; h.head.rotation.y = -0.25;
      // はしを置く左手
      const s = bump(t, (T.sticks + T.sticksEnd) / 2, 0.2); h.armL.rotation.x = -1.4 * s;
    } else if (t < T.slow) {
      // わくわく：両手を上げて体を弾ませる
      const k = sstep(T.start, T.start + 0.25, t);
      h.inner.position.y = 0.1 * k * Math.abs(Math.sin(TAU * 1.6 * t));
      h.armR.rotation.x = h.armL.rotation.x = -k * (2.6 + 0.3 * Math.sin(TAU * 3.2 * t));
      h.armR.rotation.z = 0.3 * k; h.armL.rotation.z = -0.3 * k;
      eye = [1.4, 1.4]; mouth = [1.6, 2.2];
    } else if (t < T.phone || inRange(t, T.actsEnd, T.lean)) {
      // 指で机をとんとん（右手）。目は半分
      const t0 = t < T.phone ? T.slow : T.actsEnd, k = sstep(t0, t0 + 0.3, t);
      h.armR.rotation.x = -k * (1.0 + 0.18 * Math.max(0, Math.sin(TAU * 3.5 * t)));
      h.inner.rotation.x = 0.12 * k; h.head.rotation.x = 0.2 * k;
      eye = [1, lerp(1, 0.45, k)]; mouth = [1.4, 0.4];
    } else if (t < T.still1 + 0.6) {
      // スマホを見る → 顔を上げる
      const up = sstep(T.phoneUp, T.phoneUp + 0.2, t), arms = sstep(T.phone, T.phone + 0.25, t) * (1 - sstep(T.still1 + 0.2, T.still1 + 0.6, t));
      h.armR.rotation.x = h.armL.rotation.x = -1.15 * arms; h.armR.rotation.z = -0.35 * arms; h.armL.rotation.z = 0.35 * arms;
      h.head.rotation.x = 0.5 * sstep(T.phone, T.phone + 0.25, t) * (1 - up);
      eye = t > 9.9 ? [1, 0.3] : [1, 1]; mouth = t > 9.9 ? [1.4, 0.3] : [1, 1];
    } else if (t < T.acts) {
      // 窓の外を見る
      const k = sstep(T.sun - 0.4, T.sun, t) * (1 - sstep(T.sunEnd, T.sunEnd + 0.4, t));
      h.head.rotation.y = -0.9 * k; h.head.rotation.x = -0.15 * k;
      eye = [1.3, 1.3]; mouth = [1.2, 1.6 * k + 1 * (1 - k)];
    } else if (t < T.book) {
      // 腕立て伏せ中は座った姿を隠す
    } else if (t < T.knit) {
      // 本を顔の前に持つ
      const k = sstep(T.book, T.book + 0.1, t) * (1 - sstep(T.knit - 0.15, T.knit, t));
      h.armR.rotation.x = h.armL.rotation.x = -1.25 * k; h.armR.rotation.z = -0.35 * k; h.armL.rotation.z = 0.35 * k;
      h.head.rotation.x = 0.2 * k;
    } else if (t < T.actsEnd) {
      // 編み物：手を胸の前で小さく動かす
      h.armR.rotation.x = -1.0 - 0.12 * Math.sin(TAU * 6 * t); h.armL.rotation.x = -1.0 + 0.12 * Math.sin(TAU * 6 * t);
      h.armR.rotation.z = -0.4; h.armL.rotation.z = 0.4; h.head.rotation.x = 0.35;
    } else if (t < T.beep) {
      // 0:01 で顔をタイマーに近づける
      const k = sstep(T.lean, T.lean + 1.6, t);
      h.inner.rotation.x = 0.5 * k; h.inner.rotation.y = 0.45 * k; h.inner.position.z = 0.25 * k;
      h.head.rotation.x = -0.1 * k;
      eye = [lerp(1, 1.7, k), lerp(1, 1.7, k)]; mouth = [1, 1];
    } else if (t < T.lift) {
      // ふたを開ける（左手）→ 驚く
      const reach = sstep(T.beep + 0.1, T.open, t) * (1 - sstep(T.openEnd, T.openEnd + 0.3, t));
      h.armL.rotation.x = -1.6 * reach; h.armL.rotation.z = -0.15 * reach;
      const back = sstep(T.burst, T.burst + 0.4, t);
      h.inner.rotation.x = -0.15 * back;
      eye = t > T.burst ? [1.7, 1.7] : [1, 1]; mouth = t > T.burst ? [1.6, 2.4] : [1, 1];
      h.armR.rotation.x = -2.4 * back; h.armR.rotation.z = 0.4 * back;
    } else {
      // はしで1本持ち上げる
      const k = sstep(T.lift, T.liftEnd, t);
      h.armR.rotation.x = lerp(-1.5, -2.35, k); h.armR.rotation.z = 0.15;
      h.inner.rotation.x = 0.1;
      eye = [1.5, 1.5]; mouth = [1.6, 2.2];
    }
    h.g.scale.setScalar(inRange(t, T.acts, T.book) ? 0 : 1);
    h.eyes.forEach(e => e.scale.set(eye[0] > 1 ? eye[0] : 1, eye[1], 1));
    h.mouth.scale.set(mouth[0], 0.5 * mouth[1], 0.4);
  }

  function update(t) {
    // 窓の外と部屋の明るさ（夜は少し暗く）
    const night = room(t);
    hemi.intensity = 0.6 * (1 - 0.35 * night); sunL.intensity = 1.5 * (1 - 0.45 * night);

    // タイマー（画面の数字と、鳴るときの震え）
    const { v } = TL.timerAt(t);
    timer.show(TL.fmt(v));
    const ring = inRange(t, T.beep, T.beep + 1.1) ? 1 : 0;
    timer.g.rotation.z = ring * 0.08 * Math.sin(TAU * 11 * t); timer.g.position.y = TOP + ring * 0.03 * Math.abs(Math.sin(TAU * 11 * t));

    // やかん：右から来て傾けて注ぎ、去る
    const kin = sstep(T.pourIn, T.pour, t), kout = sstep(T.pourEnd, T.pourOut, t), tilt = sstep(T.pour - 0.1, T.pour + 0.15, t) * (1 - sstep(T.pourEnd - 0.15, T.pourEnd, t));
    kettle.g.position.set(lerp(2.2, CUP.x + 0.62, kin) + 2 * kout, TOP + 1.05 + 0.6 * kout, CUP.z);
    kettle.g.rotation.z = 0.7 * tilt;
    kettle.g.scale.setScalar(t < T.pourOut + 0.05 ? 1 : 0);
    kettle.tip.getWorldPosition(tmp);
    const top = CUP.y + CUP_H, len = Math.max(0.01, tmp.y - top);
    kettle.stream.position.set(tmp.x, top + len / 2, tmp.z); kettle.stream.scale.set(1, len, 1);
    kettle.stream.visible = tilt > 0.6;

    // ふた：閉じる → 最後に開く。はし：乗せる → 手に取る
    const close = sstep(T.lid, T.lidEnd, t), open = sstep(T.open, T.openEnd, t);
    cup.lidPivot.rotation.x = -2.0 * (1 - close) - 2.1 * open;
    const drop = sstep(T.sticks, T.sticksEnd, t);
    cup.sticks.position.set(0, CUP_H + 0.04 + 0.6 * (1 - drop), 0);
    cup.sticks.scale.setScalar(t >= T.sticks && t < T.open - 0.05 ? 1 : 0);
    // あふれる麺
    const burst = sstep(T.burst, T.burst + 0.5, t);
    cup.mound.scale.set(burst * 0.85, burst * 0.7, burst * 0.85);
    noodles(t);
    // 湯気：注いでいる間は多く、ふたをすると減り、開けるとまた出る
    steam(t, sstep(T.pour, T.pour + 0.3, t) * (1 - 0.6 * close) + 0.6 * open);

    poseHero(t);

    // スマホ：両手で胸の前に
    const ph = sstep(T.phone, T.phone + 0.25, t) * (1 - sstep(T.still1 + 0.2, T.still1 + 0.6, t));
    pr.phone.position.set(0, 1.95, HERO_Z + 0.75); pr.phone.rotation.set(-0.7, 0, 0); pr.phone.scale.setScalar(ph);

    // 腕立て伏せ：机の奥で3回
    const pk = inRange(t, T.acts, T.book) ? 1 : 0, pu = 0.5 - 0.5 * Math.cos(TAU * 3.75 * (t - T.acts));
    pr.push.g.scale.setScalar(0.6 * pk); pr.push.g.position.set(0.95, TOP + 0.25 + 0.27 * pu, -1.0);
    pr.push.armR.rotation.x = pr.push.armL.rotation.x = -Math.PI / 2;
    pr.push.inner.rotation.set(0, 0, 0);

    // 本：顔の前で開いて、ページを次々めくり、閉じて机に置く（そのまま残す）
    const bk = t >= T.book;
    const closeB = sstep(T.knit - 0.2, T.knit - 0.08, t), place = sstep(T.knit - 0.08, T.knit, t);
    pr.book.scale.setScalar(bk ? 1 : 0);
    pr.book.position.copy(V3(0, 2.15, HERO_Z + 0.85).lerp(V3(-1.15, TOP + 0.05, -0.45), place));
    pr.book.rotation.set(-Math.PI / 2 * place, 0, 0);
    const openA = 0.75 * (1 - closeB);
    pr.halves[0].rotation.y = -openA; pr.halves[1].rotation.y = openA;
    const flips = clamp((t - T.book - 0.05) / 0.6), fi = Math.floor(flips * 6);
    pr.pagePivot.rotation.y = flips >= 1 ? -openA : lerp(openA, -openA, frac(flips * 6));
    pr.pagePivot.scale.setScalar(bk && t < T.knit - 0.2 && fi < 6 ? 1 : 0);

    // 編み物：マフラーが伸びて机の上を這い、最後に首に巻く
    const kn = inRange(t, T.knit, T.actsEnd - 0.1) ? 1 : 0, L = 2.0 * sstep(T.knit + 0.05, T.actsEnd - 0.15, t);
    pr.knit.scale.setScalar(kn); pr.knit.position.set(0, 2.0, HERO_Z + 0.75);
    const lv = Math.min(L, 0.55), lh = Math.max(0, L - 0.55);
    pr.scarfV.scale.set(kn, Math.max(0.001, lv), kn); pr.scarfV.position.set(0, 1.95 - lv / 2, HERO_Z + 0.8);
    pr.scarfH.scale.set(kn, kn, Math.max(0.001, lh)); pr.scarfH.position.set(0, TOP + 0.03, HERO_Z + 0.8 + lh / 2);
    pr.neck.scale.setScalar(sstep(T.actsEnd - 0.12, T.actsEnd, t));

    // 手のはしと、持ち上げた太い麺
    pr.hand.scale.setScalar(t >= T.open - 0.05 && t < T.openEnd + 0.1 ? 1 : 0);
    const lk = sstep(T.lift, T.liftEnd, t);
    const tipP = V3(CUP.x + 0.15, CUP.y + CUP_H + 0.45, CUP.z + 0.35).lerp(V3(0.02, 3.0, 0.75), lk);
    pr.lifter.position.copy(tipP); pr.lifter.rotation.set(-0.55, 0, -0.45); pr.lifter.scale.setScalar(t >= T.lift - 0.3 ? 1 : 0);
    if (t >= T.lift - 0.3) {
      tmp.copy(tipP);
      const a = V3(CUP.x + 0.1, CUP.y + CUP_H + 0.3, CUP.z + 0.3), b = tmp.clone();
      const mid = a.clone().lerp(b, 0.5).add(V3(0.12, -0.12, 0.08));
      const curve = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).add(V3(-0.06, 0.02, 0)), mid, b.clone().add(V3(0, -0.05, 0)), b]);
      udon.geometry.dispose(); udon.geometry = new THREE.TubeGeometry(curve, 40, 0.1, 12, false);
      udon.visible = true;
    } else udon.visible = false;

    // カメラ：ほぼ固定。最後の10秒で寄り、あふれたら引く
    const lean = sstep(T.lean - 0.3, T.beep, t) * (1 - sstep(T.burst, T.burst + 0.6, t));
    const pull = sstep(T.burst, T.burst + 0.8, t), drift = sstep(0, DUR, t);
    const pos = V3(0.05, 2.7, 3.95 - 0.3 * drift).lerp(V3(0.15, 2.6, 3.5), lean).lerp(V3(0, 3.05, 4.3), pull);
    const acts = sstep(T.acts - 0.25, T.acts, t) * (1 - sstep(T.actsEnd, T.actsEnd + 0.25, t));
    pos.lerp(V3(0.05, 3.9, 3.4), acts);
    const look = V3(0, 1.82, -0.2).lerp(V3(0.1, 1.95, 0.2), lean).lerp(V3(-0.1, 1.8, 0), pull).lerp(V3(0, 1.75, -0.8), acts);
    cam.position.copy(pos); cam.lookAt(look);
  }
  const samples = t => (inRange(t, T.acts, T.actsEnd) || inRange(t, T.burst, T.burstEnd) || inRange(t, T.start, T.slow) ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.2, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'カップ麺の<br><b>3分は長い</b>', TL.TITLE);
    ui.header(t, 'カップ麺の3分は長い', { from: TL.TITLE.to });
    if (t >= TL.TITLE.to - 0.1) { const { v, popAt } = TL.timerAt(t); ui.counter(t, { num: TL.fmt(v), popAt, color: v <= 10 ? '#ff6b6b' : '#ffe033' }); }
    ui.stamp(t, [[T.still1, 'まだ1秒', 1.3], [T.nobita, 'のびた', 1.6]]);
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
