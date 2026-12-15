// 058 git push --force した結果
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'git push --force した結果', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T, NCOL } = TL;
const FONT = '"Noto Sans CJK JP"', MONO = '"DejaVu Sans Mono", "Noto Sans CJK JP"';

// ============ 配置 ============
const SZ = -1.0;                                   // 席の z
const CX = Array.from({ length: NCOL }, (_, i) => -8.4 + 2.4 * i); // 同僚の席（i=0 が奥、5 が主人公の隣）
const HX = 6.0;                                    // 主人公の席
const DESK_TOP = 1.5;
const SHIRTS = [0xe5484d, 0x22b573, 0xf5b301, 0x9b59b6, 0x14b8a6, 0xff6fa8];
const HERO = 0x2f7df6, SHARED = 0xb4bac4;
const HEIGHTS = [9, 7, 11, 8, 10, 7];              // 同僚の塔の自分の箱の数（共有の箱 2 個の上に積む）
const TB = 0.42, TS = 0.44;                        // 机の塔の箱の大きさと間隔
const towerPos = i => V3(CX[i] - 1.0, DESK_TOP, 0.05);
// 共有の塔（main）
const MX = -11.2, MZ = -2.3, MB = 0.62, MS = 0.65, MCOLS = 4, MROWS = 12, MBASE = 0.5;
const mainPos = (r, c) => V3(MX + (c - 1.5) * MS, MBASE + MS / 2 + r * MS, MZ);
// 窓（奥の壁の穴）
const WALLZ = -3.3, WX0 = -7.8, WX1 = -3.6, WY0 = 3.0, WY1 = 7.4;
const WIN = V3((WX0 + WX1) / 2, (WY0 + WY1) / 2, WALLZ);

// ============ 端末の絵（別枠と、机のモニターで共用） ============
const IW = 980, IH = 400;
function drawTerm(g, t) {
  g.clearRect(0, 0, IW, IH);
  g.fillStyle = '#0d1117'; g.beginPath(); g.roundRect(0, 0, IW, IH, 28); g.fill();
  g.fillStyle = '#21262d'; g.beginPath(); g.roundRect(0, 0, IW, 64, [28, 28, 0, 0]); g.fill();
  ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(40 + i * 40, 32, 12, 0, TAU); g.fill(); });
  g.fillStyle = '#8b949e'; g.font = `bold 32px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('~/team-app', IW / 2, 33);
  g.strokeStyle = '#30363d'; g.lineWidth = 6; g.beginPath(); g.roundRect(3, 3, IW - 6, IH - 6, 26); g.stroke();
  const c = t < TL.CMDS[1].t0 - 0.5 ? TL.CMDS[0] : TL.CMDS[1];
  const n = Math.max(0, TL.typed(c, t));
  g.textAlign = 'left';
  let y = 160;
  g.font = `bold 72px ${MONO}`;
  g.fillStyle = '#7ee787'; g.fillText('$ ', 40, y);
  let x = 40 + g.measureText('$ ').width;
  const s = c.text.slice(0, n);
  g.fillStyle = '#ffffff'; g.fillText(s, x, y); x += g.measureText(s).width;
  const done = t >= c.enter;
  if ((!done || !c.res) && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = '#e6edf3'; g.fillRect(done ? 40 : x + 4, done ? y + 120 - 40 : y - 40, 40, 80); }
  if (done && c.res && t >= c.enter + 0.25) {
    g.font = `bold 62px ${MONO}`; g.fillStyle = '#ffb02e'; g.fillText(c.res, 40, y + 130);
  }
}

// ============ 部品 ============
const carpetTex = () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#5a6272'; g.fillRect(0, 0, w, h);
  const r = rng(58);
  for (let i = 0; i < 6000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${0.03 + 0.04 * r()})`; g.fillRect(r() * w, r() * h, 3, 3); }
  g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 4;
  for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * w / 4, 0); g.lineTo(k * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, k * h / 4); g.lineTo(w, k * h / 4); g.stroke(); }
}, [6, 5]);
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#d8b48a'; g.fillRect(0, 0, w, h);
  const r = rng(16);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(120,80,40,${0.08 + 0.15 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
}, [4, 1]);
const skyTex = () => canvasTex(1024, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fa8ee'); gr.addColorStop(1, '#cfe8ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const r = rng(9);
  for (let i = 0; i < 9; i++) { const cx = r() * w, cy = 60 + r() * 200; g.fillStyle = 'rgba(255,255,255,0.9)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + (k - 2) * 34, cy + (k % 2) * 10, 30 + 14 * r(), 0, TAU); g.fill(); } }
  g.fillStyle = '#8ea3b8';
  for (let x = 0; x < w; x += 70 + r() * 40) { const bh = 80 + r() * 160; g.fillRect(x, h - bh, 60 + r() * 30, bh); }
});
const markTex = (ch, col) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, h / 2, 116, 0, TAU); g.fill();
  g.strokeStyle = '#111'; g.lineWidth = 12; g.stroke();
  g.fillStyle = col; g.font = `bold 190px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, w / 2, h / 2 + 10);
});
const signTex = () => canvasTex(512, 160, (g, w, h) => {
  g.fillStyle = '#1f2937'; g.beginPath(); g.roundRect(0, 0, w, h, 24); g.fill();
  g.fillStyle = '#ffe033'; g.font = `bold 120px ${MONO}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('main', w / 2, h / 2 + 6);
});

function addHair(fig, col = 0x2a2a2a) {
  const hair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.55), M(col, { roughness: 0.8 }));
  hair.rotation.x = -0.45; hair.position.y = 0.02; fig.head.add(hair);
}

function makeMonitor(tex) {
  const g = new THREE.Group();
  const dark = M(0x15171c, { roughness: 0.35, metalness: 0.2 });
  g.add(mesh(new RoundedBoxGeometry(2.2, 1.0, 0.12, 3, 0.04), dark));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.06, 0.86), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); scr.position.z = 0.062; g.add(scr);
  const metal = M(0x2a2d33, { metalness: 0.6, roughness: 0.3 });
  const neck = mesh(new THREE.BoxGeometry(0.2, 0.5, 0.1), metal); neck.position.set(0, -0.7, -0.1); g.add(neck);
  const base = mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.05, 32), metal); base.position.set(0, -0.93, -0.1); g.add(base);
  return g;
}

// ============ 場面 ============
function build(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe3ea);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.1, 300); scene.add(cam);
  const sun = lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [8, 16, 12], range: 16 });
  scene.add(sun.target);
  const box = (w, h, d, m, x, y, z, shadow = true) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, shadow); b.position.set(x, y, z); scene.add(b); return b; };

  // 床と壁
  const floor = mesh(new THREE.PlaneGeometry(60, 40), M(0xffffff, { map: carpetTex(), roughness: 0.95 }), false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wallM = M(0xe9e4da, { roughness: 0.9 }), trimM = M(0x9aa3ad);
  const WL = -18, WR = 16, WT = 14;
  box(WX0 - WL, WT, 0.3, wallM, (WL + WX0) / 2, WT / 2, WALLZ, false);
  box(WR - WX1, WT, 0.3, wallM, (WR + WX1) / 2, WT / 2, WALLZ, false);
  box(WX1 - WX0, WY0, 0.3, wallM, WIN.x, WY0 / 2, WALLZ, false);
  box(WX1 - WX0, WT - WY1, 0.3, wallM, WIN.x, (WY1 + WT) / 2, WALLZ, false);
  // 窓枠
  const fr = M(0xf4f4f4, { roughness: 0.4 });
  box(WX1 - WX0 + 0.3, 0.18, 0.45, fr, WIN.x, WY0, WALLZ + 0.05); box(WX1 - WX0 + 0.3, 0.18, 0.45, fr, WIN.x, WY1, WALLZ + 0.05);
  box(0.18, WY1 - WY0, 0.45, fr, WX0, WIN.y, WALLZ + 0.05); box(0.18, WY1 - WY0, 0.45, fr, WX1, WIN.y, WALLZ + 0.05);
  // 開いた窓のガラス（片側に寄せてある）
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, WY1 - WY0 - 0.2), new THREE.MeshStandardMaterial({ color: 0xbfe2ff, transparent: true, opacity: 0.35, roughness: 0.05 }));
  glass.position.set(WX0 + 0.6, WIN.y, WALLZ + 0.25); glass.rotation.y = 1.0; scene.add(glass);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: skyTex() })); sky.position.set(WIN.x, 8, -40); scene.add(sky);
  box(60, 0.2, 40, M(0xc9d1d9), WIN.x, 0.0, -24, false);
  // 幅木
  box(WR - WL, 0.3, 0.1, trimM, (WL + WR) / 2, 0.15, WALLZ + 0.2, false);
  // ホワイトボード・時計
  const wb = box(4.2, 2.4, 0.1, M(0xffffff, { roughness: 0.3 }), 3.5, 5.6, WALLZ + 0.2, false);
  box(4.4, 0.12, 0.2, trimM, 3.5, 4.35, WALLZ + 0.25, false);
  const clock = mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 40), M(0xffffff)); clock.rotation.x = Math.PI / 2; clock.position.set(9.5, 8.5, WALLZ + 0.2); scene.add(clock);
  const ring = mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 40), M(0x222222)); ring.position.set(9.5, 8.5, WALLZ + 0.25); scene.add(ring);
  // 観葉植物
  const pot = mesh(new THREE.CylinderGeometry(0.5, 0.38, 0.9, 24), M(0xc9733c)); pot.position.set(9.6, 0.45, -2.2); scene.add(pot);
  for (let k = 0; k < 7; k++) { const lf = mesh(new THREE.SphereGeometry(0.55, 16, 12), M(0x3f9b4a, { roughness: 0.8 })); lf.position.set(9.6 + 0.45 * Math.cos(k * 0.9), 1.4 + 0.35 * (k % 3), -2.2 + 0.45 * Math.sin(k * 0.9)); scene.add(lf); }

  // 長い机
  const deskM = M(0xffffff, { map: woodTex(), roughness: 0.55 });
  const DX0 = -10.0, DX1 = 7.4;
  box(DX1 - DX0, 0.12, 1.9, deskM, (DX0 + DX1) / 2, DESK_TOP - 0.06, 0.3);
  for (const x of [DX0 + 0.2, (DX0 + DX1) / 2, DX1 - 0.2]) for (const z of [-0.5, 1.1]) box(0.12, DESK_TOP - 0.12, 0.12, M(0x3a3d42), x, (DESK_TOP - 0.12) / 2, z);
  box(DX1 - DX0 - 0.4, 0.8, 0.06, M(0x7d8794), (DX0 + DX1) / 2, 0.95, 1.2);

  // 共有の塔（main）
  box(MCOLS * MS + 0.4, MBASE, 1.0, M(0x374151), MX, MBASE / 2, MZ);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.44), new THREE.MeshBasicMaterial({ map: signTex(), transparent: true })); sign.position.set(MX, MBASE / 2, MZ + 0.51); scene.add(sign);

  // 箱（全部まとめて InstancedMesh）
  const r = rng(580), col = new THREE.Color();
  const NM = MCOLS * MROWS;
  const towers = []; let nT = 0;
  for (let i = 0; i < NCOL; i++) { towers.push({ start: NM + nT, n: 2 + HEIGHTS[i] }); nT += 2 + HEIGHTS[i]; }
  const NEX = 170, NB = NM + nT + NEX;
  const boxes = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.1), M(0xffffff, { roughness: 0.45 }), NB);
  boxes.castShadow = true; boxes.receiveShadow = true; boxes.frustumCulled = false; scene.add(boxes);
  // 共有の塔の箱：全員の色がまざる。消える順は上から
  const ALL = [...SHIRTS, HERO];
  const mainOrder = [];
  for (let rr = MROWS - 1; rr >= 0; rr--) { const cs = [0, 1, 2, 3].sort(() => r() - 0.5); for (const c of cs) mainOrder.push([rr, c]); }
  const mainInfo = new Array(NM);
  mainOrder.forEach(([rr, c], k) => { mainInfo[rr * MCOLS + c] = { vt: k < NM - 1 ? TL.timeOf(k + 1) : Infinity, rr, c }; });
  for (let k = 0; k < NM; k++) boxes.setColorAt(k, col.setHex(ALL[Math.floor(r() * ALL.length)]));
  const [lastR, lastC] = mainOrder[NM - 1];
  // 同僚の塔の箱
  const G = 9.8;
  const flyT = [];
  const bInfo = [];
  for (let i = 0; i < NCOL; i++) {
    const tw = towers[i], Ci = TL.collapseAt(i), tp = towerPos(i);
    for (let j = 0; j < tw.n; j++) {
      const idx = tw.start + j;
      boxes.setColorAt(idx, col.setHex(j < 2 ? SHARED : SHIRTS[i]));
      const info = { i, j, base: V3(tp.x, tp.y + TB / 2 + j * TS, tp.z) };
      if (j < 2) info.vt = Ci + 0.08 * j;
      else {
        info.tb = Ci + 0.62 + 0.03 * (tw.n - j);  // ばらける時刻（上から）
        info.v = V3((r() - 0.5) * 1.6, 0.6 + r() * 1.0, 2.0 + r() * 1.4);
        info.w = V3((r() - 0.5) * 9, (r() - 0.5) * 9, (r() - 0.5) * 9);
        info.fo = V3((r() - 0.5) * 2.6, (r() - 0.5) * 2.4, 0);
        info.fw = V3((r() - 0.5) * 14, (r() - 0.5) * 14, (r() - 0.5) * 14);
        flyT.push(info);
      }
      bInfo[idx] = info;
    }
  }
  // 飛んでいく時刻：fly0〜fly1 に散らす（床に落ちてから 0.3 秒以上あと）
  // 落ちる前の位置：塔ごと共有の箱の分だけ落ち、手前へ傾く
  const PIV = 0.88;
  function towerRigid(info, t, out, q) {
    const Ci = TL.collapseAt(info.i), tau = t - Ci, tp = towerPos(info.i);
    const drop = tau <= 0 ? 0 : Math.min(PIV, 0.5 * G * tau * tau);
    const ang = 0.75 * sstep(0.2, 0.62, tau) + 0.04 * Math.sin(TAU * 3 * Math.max(0, tau - 0.2)) * (tau > 0.2 ? 1 : 0);
    const h = info.base.y - tp.y - PIV + TB / 2 - TB / 2; // 軸（いちばん下の自分の箱の底・手前の縁）からの高さ
    const hy = info.base.y - (tp.y + 2 * TS), dz = -TB / 2;
    const py = tp.y + 2 * TS - drop, pz = tp.z + TB / 2;
    out.set(info.base.x, py + hy * Math.cos(ang) - dz * Math.sin(ang), pz + hy * Math.sin(ang) + dz * Math.cos(ang));
    q.setFromEuler(new THREE.Euler(ang, 0, 0));
    return ang;
  }
  const _q = new THREE.Quaternion(), _p = V3();
  for (const info of flyT) {
    // 床に落ちる時刻と位置を先に求める
    towerRigid(info, info.tb, _p, _q);
    info.p0 = _p.clone(); info.a0 = new THREE.Euler().setFromQuaternion(_q);
    const yEnd = TB / 2; const dy = info.p0.y - yEnd;
    const tl = (info.v.y + Math.sqrt(info.v.y * info.v.y + 2 * G * dy)) / G;
    info.tl = tl;
    info.rest = V3(info.p0.x + info.v.x * tl, yEnd, info.p0.z + info.v.z * tl);
    info.restRot = new THREE.Euler(info.a0.x + info.w.x * tl, info.w.y * tl, info.w.z * tl);
  }
  flyT.forEach((info, k) => { const want = lerp(T.fly0, T.fly1 - 0.9, ((k * 37) % flyT.length) / flyT.length); info.tf = Math.max(want, info.tb + info.tl + 0.3); });
  // 外から湧いて飛んでいく小さい箱（ほかの机の分）
  const extras = [];
  for (let k = 0; k < NEX; k++) {
    const idx = NM + nT + k; boxes.setColorAt(idx, col.setHex(ALL[Math.floor(r() * ALL.length)]));
    extras.push({ idx, p: V3(-12 + r() * 20, 0.2, -2.6 + r() * 0.8), tf: lerp(T.fly0 + 0.8, T.fly1, k / NEX) + 0.05 * r(), s: 0.3 + 0.12 * r(), fo: V3((r() - 0.5) * 3.2, (r() - 0.5) * 3, 0), fw: V3((r() - 0.5) * 14, (r() - 0.5) * 14, (r() - 0.5) * 14) });
  }
  boxes.instanceColor.needsUpdate = true;
  // 窓へ飛ぶ道すじ：p から窓まで放物線、窓を抜けて奥へ
  const OUTZ = -14;
  function flyPos(p, fo, tau, out) {
    const A = 1.1, B = 1.0;
    const wnd = V3(WIN.x + fo.x, WIN.y + fo.y, WALLZ);
    if (tau < A) {
      const u = sstep(0, 1, tau / A) * 0.6 + 0.4 * (tau / A);
      const c = V3((p.x + wnd.x) / 2, Math.max(p.y, wnd.y) + 3.0, (p.z + wnd.z) / 2 + 1.5);
      const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), d = u * u;
      out.set(a * p.x + b * c.x + d * wnd.x, a * p.y + b * c.y + d * wnd.y, a * p.z + b * c.z + d * wnd.z);
      return true;
    }
    const u = (tau - A) / B; if (u > 1) return false;
    out.set(wnd.x + fo.x * 0.8 * u, wnd.y + 2.5 * u, lerp(WALLZ, OUTZ, u));
    return true;
  }
  // 戻ってくる箱
  const backBox = mesh(new RoundedBoxGeometry(MB, MB, MB, 2, 0.1 * MB), M(HERO, { roughness: 0.35, emissive: HERO, emissiveIntensity: 0.0 }));
  backBox.position.copy(mainPos(lastR + 1, lastC)); scene.add(backBox);

  // 人物
  const sit = [], st = [], marks = [];
  const qTex = markTex('？', '#1f6feb'), eTex = markTex('！', '#e5484d');
  for (let i = 0; i < NCOL; i++) {
    const a = makeFigure({ shirt: SHIRTS[i] }); a.g.position.set(CX[i], 0, SZ); scene.add(a.g); sit.push(a);
    a.stool.children[0].material = M(0x333a44);
    const b = makeFigure({ shirt: SHIRTS[i], standing: true }); b.g.position.set(CX[i], 0, SZ); scene.add(b.g); st.push(b);
    if (i % 2 === 0) { addHair(a, 0x3b2a1e); addHair(b, 0x3b2a1e); } else { addHair(a); addHair(b); }
    const mq = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, depthTest: false })), me = new THREE.Sprite(new THREE.SpriteMaterial({ map: eTex, depthTest: false }));
    mq.renderOrder = me.renderOrder = 5; scene.add(mq, me); marks.push([mq, me]);
  }
  const hero = makeFigure({ shirt: HERO }); hero.g.position.set(HX, 0, SZ); scene.add(hero.g); addHair(hero);
  hero.stool.children[0].material = M(0x333a44);
  const boss = makeFigure({ shirt: 0x2b2f3a, standing: true }); scene.add(boss.g);
  const tie = mesh(new THREE.BoxGeometry(0.16, 0.62, 0.06), M(0xd0202a)); tie.position.set(0, 1.62, 0.5); boss.inner.add(tie);
  const knot = mesh(new THREE.BoxGeometry(0.2, 0.14, 0.08), M(0xd0202a)); knot.position.set(0, 1.98, 0.47); boss.inner.add(knot);
  const collar = mesh(new THREE.CylinderGeometry(0.3, 0.42, 0.18, 24), M(0xffffff)); collar.position.y = 2.06; boss.inner.add(collar);
  const bossHair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.4), M(0x9a9a9a, { roughness: 0.8 })); bossHair.rotation.x = -0.6; boss.head.add(bossHair);

  // 主人公の机：モニター・キーボード
  const cv = document.createElement('canvas'); cv.width = IW; cv.height = IH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mon = makeMonitor(tex); mon.position.set(HX - 1.35, DESK_TOP + 0.95, -0.1); mon.rotation.y = 0.75; scene.add(mon);
  const kb = mesh(new RoundedBoxGeometry(1.3, 0.06, 0.45, 2, 0.02), M(0x2a2d33)); kb.position.set(HX - 0.1, DESK_TOP + 0.03, -0.1); scene.add(kb);
  const keyM = M(0xd8dbe0);
  for (let rr = 0; rr < 3; rr++) for (let c = 0; c < 9; c++) { const k = mesh(new THREE.BoxGeometry(0.1, 0.04, 0.1), keyM, false); k.position.set(HX - 0.1 - 0.52 + c * 0.13, DESK_TOP + 0.08, -0.1 - 0.13 + rr * 0.13); scene.add(k); }
  const cup = mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.32, 24), M(0xf4f4f4)); cup.position.set(HX + 1.0, DESK_TOP + 0.16, 0.5); scene.add(cup);

  // 別枠の端末（カメラに貼る）
  const icv = document.createElement('canvas'); icv.width = IW; icv.height = IH;
  const itex = new THREE.CanvasTexture(icv); itex.colorSpace = THREE.SRGBColorSpace;
  const D = 1, hh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * D, pxu = 2 * hh / H;
  const inset = new THREE.Mesh(new THREE.PlaneGeometry(IW * pxu, IH * pxu), new THREE.MeshBasicMaterial({ map: itex, transparent: true, depthTest: false, depthWrite: false }));
  inset.renderOrder = 20; cam.add(inset);
  const INSET_Y = 1290 + IH / 2; // 中心の位置（上からの px）
  let key = '';
  function drawScreens(t) { const k = String(Math.round(t * FPS * 2)); if (k === key) return; key = k; drawTerm(cv.getContext('2d'), t); drawTerm(icv.getContext('2d'), t); tex.needsUpdate = true; itex.needsUpdate = true; }

  // カメラの位置（時刻・位置・見る点・画角）
  const CAMS = [
    [0.0, V3(17, 6.5, 4.2), V3(-7.5, 3.6, -1.5), 44],
    [1.6, V3(16, 6.3, 4.2), V3(-7.5, 3.6, -1.5), 44],
    [2.0, V3(8.7, 4.2, 6.5), V3(5.5, 2.5, -1), 44],
    [4.0, V3(8.5, 4.0, 5.9), V3(5.5, 2.5, -1), 44],
    [4.6, V3(-9.8, 5.0, 10.6), V3(-11.0, 4.2, -2.3), 42],
    [7.4, V3(-9.8, 4.9, 10.0), V3(-11.0, 4.1, -2.3), 42],
    [7.9, V3(6.5, 5.6, 11.5), V3(-3.6, 3.4, -0.8), 46],
    [10.9, V3(7.0, 5.4, 10.8), V3(-3.0, 3.4, -0.8), 46],
    [11.5, V3(6, 6.0, 12.5), V3(-4.0, 4.2, -2.0), 46],
    [13.4, V3(5.5, 6.0, 12.0), V3(-4.0, 4.2, -2.0), 46],
    [13.9, V3(8, 7.0, 13.5), V3(-2.0, 2.6, 0.5), 44],
    [17.1, V3(7.4, 6.8, 12.8), V3(-2.0, 2.6, 0.5), 44],
    [17.6, V3(-9.5, 4.0, 6.8), V3(-11.2, 1.0, -2.3), 42],
    [19.7, V3(-9.6, 3.9, 6.3), V3(-11.2, 1.0, -2.3), 42],
    [19.9, V3(HX - 1.2, 3.6, 6.8), V3(HX, 2.6, SZ), 42],
    [DUR, V3(HX - 0.8, 3.2, 5.2), V3(HX, 2.6, SZ), 42],
  ];
  function camAt(t) {
    let k = 0; while (k < CAMS.length - 2 && t >= CAMS[k + 1][0]) k++;
    const [ta, pa, la, fa] = CAMS[k], [tb, pb, lb, fb] = CAMS[k + 1];
    const u = sstep(ta, tb, t);
    cam.position.copy(pa).lerp(pb, u); cam.lookAt(la.clone().lerp(lb, u)); cam.fov = lerp(fa, fb, u); cam.updateProjectionMatrix();
  }

  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3(), E = new THREE.Euler(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const typing = t => TL.CMDS.some(c => t >= c.t0 && t < c.t1 + 0.05);
  const pressK = t => Math.max(...TL.CMDS.map(c => bump(t, c.enter, 0.07)));
  const bossPos = t => { const u = sstep(T.boss0, T.boss1, t); return V3(lerp(-12.5, -2.6, u), 0, 2.9); };
  // 最後に主人公を囲む向き（主人公から見て後ろと横）
  const RING = [[-1, -0.2], [-0.85, -0.75], [-0.35, -1], [0.35, -1], [0.85, -0.75], [1, -0.2]].map(([x, z]) => { const l = Math.hypot(x, z); return [x / l, z / l]; });
  const RING_OF = [5, 4, 0, 1, 2, 3]; // 同僚 i が入る場所

  function update(t) {
    camAt(t);
    drawScreens(t);
    // 別枠
    const show = (a, b) => sstep(a, a + 0.25, t) * (1 - sstep(b - 0.25, b, t));
    const ik = Math.max(show(T.inset1, T.inset1End), show(T.inset2, T.inset2End));
    inset.visible = ik > 0.001;
    inset.position.set(0, hh * (1 - 2 * (INSET_Y + (1 - ik) * 700) / H), -D);

    // 共有の塔
    for (let k = 0; k < NM; k++) {
      const { vt, rr, c } = mainInfo[k], tau = t - vt;
      let s = MB, hop = 0;
      if (tau >= 0) { const u = tau / 0.22; s = u >= 1 ? 0 : MB * (1 + 0.4 * Math.sin(Math.PI * u)) * (1 - u * u); hop = 0.4 * Math.sin(Math.PI * Math.min(u, 1)); }
      if (s <= 0) { boxes.setMatrixAt(k, ZERO); continue; }
      P.copy(mainPos(rr, c)); P.y += hop; Mx.compose(P, Q.identity(), S.set(s, s, s)); boxes.setMatrixAt(k, Mx);
    }
    // 同僚の塔
    for (let i = 0; i < NCOL; i++) {
      const tw = towers[i];
      for (let j = 0; j < tw.n; j++) {
        const idx = tw.start + j, info = bInfo[idx];
        if (j < 2) {
          const tau = t - info.vt; let s = TB;
          if (tau >= 0) { const u = tau / 0.2; s = u >= 1 ? 0 : TB * (1 + 0.4 * Math.sin(Math.PI * u)) * (1 - u * u); }
          if (s <= 0) { boxes.setMatrixAt(idx, ZERO); continue; }
          Mx.compose(info.base, Q.identity(), S.set(s, s, s)); boxes.setMatrixAt(idx, Mx); continue;
        }
        if (t < info.tb) { towerRigid(info, t, P, Q); }
        else if (t < info.tf) {
          const tau = Math.min(t - info.tb, info.tl);
          P.set(info.p0.x + info.v.x * tau, info.p0.y + info.v.y * tau - 0.5 * G * tau * tau, info.p0.z + info.v.z * tau);
          Q.setFromEuler(E.set(info.a0.x + info.w.x * tau, info.w.y * tau, info.w.z * tau));
        } else {
          const tau = t - info.tf;
          if (!flyPos(info.rest, info.fo, tau, P)) { boxes.setMatrixAt(idx, ZERO); continue; }
          Q.setFromEuler(E.set(info.restRot.x + info.fw.x * tau, info.restRot.y + info.fw.y * tau, info.restRot.z + info.fw.z * tau));
        }
        Mx.compose(P, Q, S.set(TB, TB, TB)); boxes.setMatrixAt(idx, Mx);
      }
    }
    // 外から湧く箱
    for (const e of extras) {
      const tau = t - e.tf;
      if (tau < 0 || !flyPos(e.p, e.fo, tau, P)) { boxes.setMatrixAt(e.idx, ZERO); continue; }
      const s = e.s * sstep(0, 0.15, tau);
      Q.setFromEuler(E.set(e.fw.x * tau, e.fw.y * tau, e.fw.z * tau)); Mx.compose(P, Q, S.set(s, s, s)); boxes.setMatrixAt(e.idx, Mx);
    }
    boxes.instanceMatrix.needsUpdate = true;
    // 戻ってくる箱
    {
      const tau = t - T.back;
      const s = tau < 0 ? 0.0001 : 1 + 0.5 * Math.exp(-tau * 8) * Math.sin(tau * 30);
      backBox.scale.setScalar(Math.max(0.0001, tau < 0 ? 0 : Math.min(1, tau / 0.08) * s));
      backBox.material.emissiveIntensity = tau < 0 ? 0 : 0.8 * Math.exp(-tau * 2.5);
    }

    // 同僚
    const end = t >= T.approach0;
    const approachK = sstep(T.approach0, T.approach1, t);
    for (let i = 0; i < NCOL; i++) {
      const a = sit[i], b = st[i], sa = TL.standAt(i);
      const standing = t >= sa;
      a.g.scale.setScalar(standing ? 0.0001 : 1); b.g.scale.setScalar(standing ? lerp(1.0, 1.15, sstep(sa, sa + 0.3, t)) : 0.0001);
      // 座っているあいだ：塔が崩れる瞬間に驚く
      const Ci = TL.collapseAt(i);
      const surprised = t >= Ci;
      a.eyes.forEach(e => e.scale.setScalar(surprised ? 1.6 : 1)); a.mouth.scale.set(1, surprised ? 1.8 : 0.5, 0.4);
      a.head.rotation.y = 0.15 * Math.sin(0.7 * t + i);
      a.armR.rotation.x = -1.0 + 0.1 * Math.sin(TAU * 1.3 * t + i); a.armL.rotation.x = -1.0 - 0.1 * Math.sin(TAU * 1.3 * t + i * 2);
      // 立ってから：主人公を見る → 上司を見る → 主人公を囲む
      let x = CX[i], z = SZ, yaw;
      const toHero = Math.atan2(HX - CX[i], 0.0001) * 0.75;
      const bp = bossPos(Math.max(t, T.boss0));
      const toBoss = Math.atan2(bp.x - CX[i], bp.z - SZ);
      yaw = lerp(0, toHero, sstep(sa, sa + 0.35, t));
      yaw = lerp(yaw, toBoss, sstep(T.boss1 - 0.3, T.boss1 + 0.2, t));
      if (end) {
        const [rx, rz] = RING[RING_OF[i]], rad = lerp(3.4, 1.75, approachK);
        x = HX + rx * rad; z = SZ + rz * rad; yaw = Math.atan2(-rx, -rz);
      }
      b.g.position.set(x, end ? 0.06 * Math.abs(Math.sin(TAU * 1.0 * t + i)) * (approachK < 1 ? 1 : 0) : 0, z); b.g.rotation.y = yaw;
      const frozen = t >= T.freeze && !end;
      const shock = t >= sa && t < T.boss1;
      b.eyes.forEach(e => e.scale.set(end ? 1.0 : 1.5, end ? 0.45 : 1.5, 1));
      b.mouth.scale.set(end ? 2.0 : 1.1, end ? 0.3 : (shock ? 1.8 : 1.2), 0.4);
      b.armR.rotation.x = end ? -0.4 : (frozen ? -0.1 : -0.15 * sstep(sa, sa + 0.3, t)); b.armL.rotation.x = b.armR.rotation.x;
      b.armR.rotation.z = end ? 0.3 : 0; b.armL.rotation.z = end ? -0.3 : 0;
      // ？ と ！
      const [mq, me] = marks[i];
      const head = V3(x, 3.95 * 1.15 + 0.5, z);
      const qOn = t >= sa + 0.1 && t < sa + 0.75, eOn = t >= sa + 0.75 && t < T.boss0;
      const pz = (on, from) => on ? 1.1 * (1 + 0.5 * Math.exp(-(t - from) * 14)) : 0;
      mq.position.copy(head); me.position.copy(head);
      mq.scale.setScalar(Math.max(0.0001, pz(qOn, sa + 0.1))); me.scale.setScalar(Math.max(0.0001, pz(eOn, sa + 0.75)));
    }
    // 主人公
    const pressed = t >= TL.CMDS[0].enter;
    let ar = -0.25, al = -0.25;
    if (typing(t)) { ar = -1.05 + 0.15 * Math.sin(TAU * 7 * t); al = -1.05 - 0.15 * Math.sin(TAU * 7 * t); }
    else if ((t >= TL.CMDS[0].t1 && t < TL.CMDS[0].enter + 0.5) || (t >= TL.CMDS[1].t1 && t < TL.CMDS[1].enter + 0.5)) { ar = -1.1 + 0.3 * pressK(t); al = -0.9; }
    hero.armR.rotation.x = ar; hero.armL.rotation.x = al;
    const lookMon = typing(t) || (t >= TL.CMDS[1].t0 - 0.3 && t < T.approach0);
    hero.head.rotation.y = end ? 0 : lookMon ? -0.55 : (pressed && t < T.boss0 ? -0.2 + 0.25 * Math.sin(TAU * 0.5 * t) : -0.1);
    const happy = t < T.del0 + 0.6;
    if (end && t >= T.flat) { hero.eyes.forEach(e => e.scale.set(1.5, 0.14, 1)); hero.mouth.scale.set(1.6, 0.2, 0.4); }
    else if (happy) { hero.eyes.forEach(e => e.scale.set(1, 1, 1)); hero.mouth.scale.set(2.4, 0.9, 0.4); }
    else { hero.eyes.forEach(e => e.scale.set(1.5, 1.5, 1)); hero.mouth.scale.set(1.2, 1.6, 0.4); }
    hero.inner.position.y = end ? -0.08 * approachK : 0;
    // 上司
    const bp = bossPos(t), walking = t >= T.boss0 && t < T.boss1;
    boss.g.position.set(bp.x, walking ? 0.08 * Math.abs(Math.sin(TAU * 2 * t)) : 0, bp.z);
    boss.g.scale.setScalar(t >= T.boss0 ? 1.2 : 0.0001);
    boss.g.rotation.y = lerp(Math.PI / 2, 1.0, sstep(T.boss1 - 0.2, T.boss1 + 0.3, t));
    boss.armR.rotation.x = walking ? 0.5 * Math.sin(TAU * 2 * t) : (t < T.bub1 ? -0.5 : -0.2); boss.armL.rotation.x = walking ? -0.5 * Math.sin(TAU * 2 * t) : -0.1;
    boss.mouth.scale.set(t >= T.bub0 && t < T.bub1 ? 2.2 : 1.4, t >= T.bub0 && t < T.bub1 ? 0.9 : 0.5, 0.4);
    // 最後：光を後ろから当てて、同僚の影を主人公にかける
    const dk = sstep(T.approach0, T.approach1, t);
    if (end) { sun.position.set(HX + 2, 9, SZ - 9); sun.target.position.set(HX, 1, SZ + 1); sun.intensity = lerp(2.2, 2.6, dk); }
    else { sun.position.set(8, 16, 12); sun.target.position.set(0, 0, 0); sun.intensity = 1.4; }
    sun.target.updateMatrixWorld();
  }
  const anchors = { boss: () => boss.head.getWorldPosition(V3()).add(V3(1.0, 1.1, 0)) };
  const samples = t => (t >= T.collapse0 && t < T.fly1 + 1.5 ? 8 : t >= T.del0 && t < 7.5 ? 6 : 4);
  return { scene, cam, update, samples, bloom: () => 0.2, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = build(stage);
  ui.el.bubbles[0].style.fontSize = '52px';
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>git push --force</b><br>した結果', { to: T.title });
    ui.header(t, 'git push --force した結果');
    if (t >= T.del0) {
      let pa = T.del0; for (const p of TL.POPS) if (t >= p) pa = p;
      ui.counter(t, { pill: '消えたコミット', num: String(Math.floor(TL.deleted(t) + 1e-6)), unit: '個', popAt: pa });
    }
    ui.bubble(t, [[T.bub0, T.bub1, '金曜のリリース、どう？']], main.anchors.boss(), main.cam);
    ui.fade(t, DUR, 0.4);
  }
  return { frame };
}
