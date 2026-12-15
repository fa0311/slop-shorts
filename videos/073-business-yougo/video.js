// 073 ビジネス用語を文字どおりにやる会議
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makeSushi, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'ビジネス用語を文字どおりにやる会議', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const rbox = (w, h, d, r, mat, sh = true) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat, sh);
const sph = (r, mat, sh = true) => mesh(new THREE.SphereGeometry(r, 24, 16), mat, sh);
const cyl = (r1, r2, h, mat, sh = true) => mesh(new THREE.CylinderGeometry(r1, r2, h, 24), mat, sh);

// ============ 配置 ============
const WALL_Z = -3.4, WALL_H = 4.8;
const TABLE = V3(0, 0, -0.5), TABLE_L = 2.8, TABLE_W = 1.3, TOP = 1.25;
const BOSS = V3(0, 0, -2.4), A_POS = V3(-1.05, 0, -0.4), B_POS = V3(1.05, 0, 0.15), B_BACK = 1.55;
const WIN = { x0: -2.5, x1: -1.2, y0: 1.85, y1: 3.35 }, DOOR = { x0: 1.15, x1: 2.65, y1: 3.9 };
const STACK_MAIN = V3(0, TOP, 0.1), FUTON = V3(-0.3, TOP, 0.1), RUB = V3(0.33, TOP, 0.15);
const STACKS_OTHER = [V3(0.1, TOP, -1.5), V3(-0.35, TOP, -0.75), V3(0.35, TOP, -0.65)];
const BALL_R = 0.34, FACE = V3(0, 2.5, BOSS.z + 0.54 + BALL_R);
const CARPET_R = 0.84, CARPET_Y0 = 0.4, CARPET_H = 1.72, TAIL_L = 1.8;
const FLAT = [2.4, 0.22, 0.4];   // 真顔：口は横一文字

// ============ 絵柄 ============
const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#8d96a3'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#7b8492'; g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); }
}, [6, 6]);
const boardTex = () => canvasTex(1024, 640, (g, w, h) => {
  g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1d3d8f'; g.font = 'bold 120px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('定例会議', w / 2, 170);
  g.strokeStyle = '#1d3d8f'; g.lineWidth = 10;
  for (const [y, l] of [[290, 620], [390, 520], [490, 680]]) { g.beginPath(); g.moveTo(170, y); g.lineTo(170 + l, y); g.stroke(); g.beginPath(); g.arc(130, y, 12, 0, TAU); g.fill(); }
  g.fillStyle = '#1d3d8f';
});
const sheetTex = () => canvasTex(256, 352, (g, w, h) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#111'; g.font = 'bold 60px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('企画案', w / 2, 90);
  g.fillStyle = '#9aa3b0'; for (let i = 0; i < 6; i++) g.fillRect(36, 140 + i * 32, w - 72 - (i % 3) * 30, 10);
});
const skyTex = () => canvasTex(512, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5aa7e8'); gr.addColorStop(1, '#cfe8ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const bl = [[0, 300, 90], [100, 230, 80], [190, 330, 110], [310, 260, 70], [390, 200, 122]];
  for (const [x, y, bw] of bl) { g.fillStyle = '#8c9bb0'; g.fillRect(x, y, bw, h - y); g.fillStyle = '#c9d6e6'; for (let yy = y + 20; yy < h; yy += 34) for (let xx = x + 12; xx < x + bw - 14; xx += 24) g.fillRect(xx, yy, 12, 16); }
});
const futonTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f08aa6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = i * 64 + 32 + (j % 2) * 16, y = j * 64 + 32; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + 12 * Math.cos(k / 5 * TAU), y + 12 * Math.sin(k / 5 * TAU), 8, 0, TAU); g.fill(); } g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; }
});
const rugTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#a3222d'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e8b84a'; g.lineWidth = 14; g.strokeRect(14, 22, w - 28, h - 44);
  g.lineWidth = 5; g.strokeRect(36, 44, w - 72, h - 88);
  g.fillStyle = '#e8b84a'; for (let i = 0; i < 6; i++) { const x = 70 + i * 74, y = h / 2; g.beginPath(); g.moveTo(x, y - 34); g.lineTo(x + 26, y); g.lineTo(x, y + 34); g.lineTo(x - 26, y); g.closePath(); g.fill(); }
  g.fillStyle = '#f3e6c4'; for (let x = 0; x < w; x += 10) { g.fillRect(x, 0, 4, 14); g.fillRect(x, h - 14, 4, 14); }
}, [1, 1]);

// ============ 物 ============
function makeChair() {
  const g = new THREE.Group(), dark = M(0x2b2f38, { roughness: 0.6 }), metal = M(0x9aa0aa, { metalness: 0.7, roughness: 0.3 });
  const seat = rbox(0.85, 0.14, 0.85, 0.06, dark); seat.position.y = 0.88; g.add(seat);
  const back = rbox(0.8, 0.85, 0.12, 0.06, dark); back.position.set(0, 1.42, -0.42); back.rotation.x = -0.1; g.add(back);
  const pole = cyl(0.05, 0.05, 0.8, metal); pole.position.y = 0.45; g.add(pole);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, leg = box(0.06, 0.05, 0.5, metal); leg.position.set(Math.sin(a) * 0.25, 0.08, Math.cos(a) * 0.25); leg.rotation.y = a; g.add(leg); const w = sph(0.06, dark); w.position.set(Math.sin(a) * 0.5, 0.06, Math.cos(a) * 0.5); g.add(w); }
  return g;
}
function makeStack(tex) {
  const g = new THREE.Group();
  const body = rbox(0.55, 0.2, 0.75, 0.015, M(0xf4f4ef, { roughness: 0.8 })); body.position.y = 0.1; g.add(body);
  for (let i = 1; i < 4; i++) { const l = box(0.56, 0.006, 0.76, M(0xcfd2d6), false); l.position.y = i * 0.05; g.add(l); }
  const top = mesh(new THREE.PlaneGeometry(0.52, 0.72), M(0xffffff, { map: tex, roughness: 0.8 }), false); top.rotation.x = -Math.PI / 2; top.position.y = 0.205; g.add(top);
  return g;
}
function makeBall() {
  const g = new THREE.Group();
  g.add(sph(BALL_R, M(0xe8701a, { roughness: 0.75 })));
  const seam = M(0x1a1a1a);
  for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) { const s = mesh(new THREE.TorusGeometry(BALL_R + 0.003, 0.012, 6, 48), seam, false); s.rotation.set(rx, ry, 0); g.add(s); }
  return g;
}
function makeHammer() {
  const g = new THREE.Group();
  const handle = cyl(0.035, 0.035, 0.55, M(0xffd23f)); handle.position.y = -0.98; g.add(handle);
  const head = new THREE.Group(); head.position.y = -1.3; head.rotation.x = Math.PI / 2; g.add(head);
  head.add(cyl(0.17, 0.17, 0.3, M(0xe63946, { roughness: 0.5 })));
  for (const s of [-1, 1]) { const e = cyl(0.18, 0.18, 0.06, M(0xffd23f)); e.position.y = s * 0.17; head.add(e); }
  for (const y of [-0.08, 0, 0.08]) { const r = mesh(new THREE.TorusGeometry(0.172, 0.012, 6, 24), M(0xb81d2b), false); r.rotation.x = Math.PI / 2; r.position.y = y; head.add(r); }
  return g;
}
function makeFuton() {
  const g = new THREE.Group();
  const mat = rbox(0.72, 0.08, 1.05, 0.03, M(0xf7f5ef, { roughness: 1 })); mat.position.y = 0.04; g.add(mat);
  const pillow = rbox(0.42, 0.1, 0.2, 0.05, M(0xa8d8ff, { roughness: 1 })); pillow.position.set(0, 0.13, -0.4); g.add(pillow);
  const cover = new THREE.Group(); g.add(cover);
  const c = rbox(0.8, 0.1, 0.72, 0.05, M(0xffffff, { map: futonTex(), roughness: 1 })); cover.add(c);
  return { g, cover };
}

// ============ 人物 ============
function hairCap(f, color, long) {
  const m = M(color, { roughness: 0.8 });
  const cap = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, TAU, 0, Math.PI * 0.5), m, false); cap.rotation.x = -0.35; f.head.add(cap);
  if (long) { const back = rbox(1.0, 1.0, 0.25, 0.1, m); back.position.set(0, -0.3, -0.38); f.head.add(back); }
}
function tie(f, color) {
  const t = box(0.12, 0.5, 0.05, M(color), false); t.position.set(0, 1.85, 0.5); f.inner.add(t);
  const k = box(0.16, 0.1, 0.06, M(color), false); k.position.set(0, 2.12, 0.49); f.inner.add(k);
  const col = box(0.42, 0.1, 0.06, M(0xffffff), false); col.position.set(0, 2.2, 0.44); f.inner.add(col);
}
function makeBoss() {
  const f = makeFigure({ shirt: 0x30343f, standing: true });
  hairCap(f, 0x9a9a9a, false); tie(f, 0xc0262d);
  const frame = M(0x111111);
  for (const x of [-0.2, 0.2]) { const r = mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 24), frame, false); r.position.set(x, 0.07, 0.52); f.head.add(r); }
  const bridge = box(0.16, 0.025, 0.02, frame, false); bridge.position.set(0, 0.09, 0.55); f.head.add(bridge);
  f.g.position.copy(BOSS);
  return f;
}
function makeSeated(shirt, hair, long, tieColor) {
  const f = makeFigure({ shirt }); f.stool.visible = false;
  hairCap(f, hair, long); if (tieColor) tie(f, tieColor);
  const chair = makeChair(); f.g.add(chair);
  return { ...f, chair };
}

// ============ 部屋 ============
const shotAt = t => TL.SHOTS.find(s => t >= s[0] && t < s[1]) || TL.SHOTS[TL.SHOTS.length - 1];
const pop = (t, t0) => (t < t0 ? 0 : t < t0 + 0.15 ? 1.15 * sstep(t0, t0 + 0.15, t) : lerp(1.15, 1, sstep(t0 + 0.15, t0 + 0.3, t)));

function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xdfe4ea);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.1, pos: [3, 10, 8], range: 7, env: 0.4 });
  const warm = new THREE.PointLight(0xfff0d8, 2.5, 14, 1.4); warm.position.set(0, 4.5, 1.0); scene.add(warm);

  // 床と壁（奥の壁は窓とドアの穴をあけて組む）
  const floor = mesh(new THREE.PlaneGeometry(6, 12), M(0xffffff, { map: floorTex(), roughness: 0.85 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 2.6; scene.add(floor);
  const wallM = M(0xeceae4, { roughness: 0.9 });
  const wall = (x0, x1, y0, y1) => { const b = box(x1 - x0, y1 - y0, 0.2, wallM, false); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z); scene.add(b); };
  wall(-3, WIN.x0, 0, WALL_H); wall(WIN.x0, WIN.x1, 0, WIN.y0); wall(WIN.x0, WIN.x1, WIN.y1, WALL_H);
  wall(WIN.x1, DOOR.x0, 0, WALL_H); wall(DOOR.x0, DOOR.x1, DOOR.y1, WALL_H); wall(DOOR.x1, 3, 0, WALL_H);
  for (const s of [-1, 1]) { const w = mesh(new THREE.PlaneGeometry(12, WALL_H), wallM, false); w.position.set(s * 3, WALL_H / 2, 2.6); w.rotation.y = -s * Math.PI / 2; scene.add(w); }
  const skirt = box(6, 0.14, 0.04, M(0x5d6470), false); skirt.position.set(0, 0.07, WALL_Z + 0.12); scene.add(skirt);
  // ホワイトボード
  const board = box(2.1, 1.35, 0.06, M(0x9aa0aa, { metalness: 0.5, roughness: 0.4 }), false); board.position.set(-0.05, 2.75, WALL_Z + 0.13); scene.add(board);
  const boardFace = mesh(new THREE.PlaneGeometry(1.98, 1.24), M(0xffffff, { map: boardTex(), roughness: 0.5 }), false); boardFace.position.set(-0.05, 2.75, WALL_Z + 0.17); scene.add(boardFace);
  // 窓：外の空と街、引き戸2枚
  const sky = mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: skyTex() }), false); sky.position.set(-1.85, 2.6, -5.5); scene.add(sky);
  const frameM = M(0xc8ccd2, { metalness: 0.5, roughness: 0.4 });
  const wcx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wcy = (WIN.y0 + WIN.y1) / 2;
  for (const [w, h, x, y] of [[ww + 0.1, 0.08, wcx, WIN.y0], [ww + 0.1, 0.08, wcx, WIN.y1], [0.08, wh, WIN.x0, wcy], [0.08, wh, WIN.x1, wcy]]) { const b = box(w, h, 0.26, frameM, false); b.position.set(x, y, WALL_Z); scene.add(b); }
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 });
  const sashes = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(wcx + s * ww / 4, wcy, WALL_Z + s * 0.03); scene.add(g);
    for (const [w, h, x, y] of [[ww / 2, 0.06, 0, wh / 2 - 0.03], [ww / 2, 0.06, 0, -wh / 2 + 0.03], [0.06, wh, ww / 4 - 0.03, 0], [0.06, wh, -ww / 4 + 0.03, 0]]) { const b = box(w, h, 0.04, frameM, false); b.position.set(x, y, 0); g.add(b); }
    const gl = mesh(new THREE.PlaneGeometry(ww / 2 - 0.08, wh - 0.08), glassM, false); g.add(gl);
    return { g, s, x0: g.position.x };
  });
  // ドアと廊下
  const hall = new THREE.Group(); scene.add(hall);
  const hallM = M(0x5b616c, { roughness: 0.9 });
  const hf = mesh(new THREE.PlaneGeometry(4, 6), M(0x4a4f58), false); hf.rotation.x = -Math.PI / 2; hf.position.set(1.9, 0.005, -6.4); hall.add(hf);
  const hb = mesh(new THREE.PlaneGeometry(4, WALL_H), hallM, false); hb.position.set(1.9, WALL_H / 2, -9.3); hall.add(hb);
  for (const x of [0.2, 3.6]) { const w = mesh(new THREE.PlaneGeometry(6, WALL_H), hallM, false); w.position.set(x, WALL_H / 2, -6.4); w.rotation.y = x < 1 ? Math.PI / 2 : -Math.PI / 2; hall.add(w); }
  for (const [w, h, x, y] of [[DOOR.x1 - DOOR.x0 + 0.16, 0.1, (DOOR.x0 + DOOR.x1) / 2, DOOR.y1], [0.08, DOOR.y1, DOOR.x0, DOOR.y1 / 2], [0.08, DOOR.y1, DOOR.x1, DOOR.y1 / 2]]) { const b = box(w, h, 0.26, M(0x7a5a3a), false); b.position.set(x, y, WALL_Z); scene.add(b); }
  const hinge = new THREE.Group(); hinge.position.set(DOOR.x0 + 0.04, 0, WALL_Z); scene.add(hinge);
  const doorP = box(DOOR.x1 - DOOR.x0 - 0.08, DOOR.y1 - 0.02, 0.07, M(0xa77b4f, { roughness: 0.6 })); doorP.position.set((DOOR.x1 - DOOR.x0 - 0.08) / 2, (DOOR.y1 - 0.02) / 2, 0); hinge.add(doorP);
  const knob = sph(0.06, M(0xd8d8d8, { metalness: 0.8, roughness: 0.2 })); knob.position.set(DOOR.x1 - DOOR.x0 - 0.25, 1.7, 0.07); hinge.add(knob);

  // 会議机（足元が原点の組）
  const table = new THREE.Group(); table.position.copy(TABLE); scene.add(table);
  const tabTop = rbox(TABLE_W, 0.08, TABLE_L, 0.03, M(0x8a5a36, { roughness: 0.45 })); tabTop.position.y = TOP - 0.04; table.add(tabTop);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = cyl(0.05, 0.05, TOP - 0.08, M(0x3a3d44, { metalness: 0.6, roughness: 0.35 })); l.position.set(sx * (TABLE_W / 2 - 0.12), (TOP - 0.08) / 2, sz * (TABLE_L / 2 - 0.15)); table.add(l); }

  // 資料
  const sTex = sheetTex();
  const main = makeStack(sTex); scene.add(main);
  const others = STACKS_OTHER.map(p => { const s = makeStack(sTex); s.position.copy(p); s.rotation.y = p.x * 0.4; scene.add(s); return s; });
  const futon = makeFuton(); futon.g.position.copy(FUTON); scene.add(futon.g);

  // 人物
  const boss = makeBoss(); scene.add(boss.g);
  const bossChair = makeChair(); bossChair.position.set(-0.85, 0, -2.75); bossChair.rotation.y = 0.3; scene.add(bossChair);
  const a = makeSeated(0x4d8fe0, 0x1c1c1c, false, 0x1d2f6f); a.g.position.copy(A_POS); a.g.rotation.y = Math.PI / 2; scene.add(a.g);
  const b = makeSeated(0xe7a4c8, 0x3a2416, true, null); b.g.position.copy(B_POS); b.g.rotation.y = -Math.PI / 2; scene.add(b.g);
  for (const f of [boss, a, b]) f.mouth.scale.set(...FLAT);

  // 小物
  const ball = makeBall(); scene.add(ball);
  const ballHold = new THREE.Object3D(); ballHold.position.y = -0.86 - BALL_R - 0.02; a.armL.add(ballHold);
  const hammers = [makeHammer(), makeHammer(), makeHammer()];
  a.armL.add(hammers[0]); b.armR.add(hammers[1]); boss.armR.add(hammers[2]);
  const sushi = makeSushi('maguro'); sushi.scale.setScalar(2.4); sushi.position.y = -0.86 - 0.12; sushi.rotation.set(Math.PI, Math.PI / 2, 0); b.armR.add(sushi);

  // じゅうたん：巻いた部分（2層の円筒の一部）と、まだ巻いていない部分（板）
  const rugMap = rugTex(); rugMap.wrapS = THREE.RepeatWrapping;
  const rugM = M(0xffffff, { map: rugMap, roughness: 0.95, side: THREE.DoubleSide });
  const roll = new THREE.Group(); scene.add(roll);
  const layers = [0, 1].map(() => { const m = mesh(new THREE.BufferGeometry(), rugM); roll.add(m); return m; });
  const tailMap = rugTex(); const tailM = M(0xffffff, { map: tailMap, roughness: 0.95, side: THREE.DoubleSide });
  const tail = mesh(new THREE.PlaneGeometry(1, CARPET_H), tailM); roll.add(tail);
  const rollTops = [0, 1].map(i => { const r = mesh(new THREE.RingGeometry(CARPET_R - 0.02 + i * 0.06, CARPET_R + 0.04 + i * 0.06, 48, 1), M(0x7d1820, { side: THREE.DoubleSide }), false); r.rotation.x = -Math.PI / 2; r.position.y = CARPET_Y0 + CARPET_H; roll.add(r); return r; });
  let lastTheta = [-1, -1];

  // 投げる瞬間のボールの位置（A の姿勢は固定なので、組み立て時に1回だけ求める）
  const REL = -1.7;
  a.armL.rotation.set(REL, 0, 0); scene.updateMatrixWorld(true);
  const P0 = ballHold.getWorldPosition(V3());

  function armA(t) {
    // A は左腕（カメラ側）で動く
    let rx = 0, rz = 0;
    if (t >= T.ballUp && t < T.throw - 0.2) rx = -2.9 * sstep(T.ballUp, T.ballUp + 0.15, t);
    else if (t >= T.throw - 0.2 && t < T.throw) rx = t < T.throw - 0.1 ? lerp(-2.9, -3.4, sstep(T.throw - 0.2, T.throw - 0.1, t)) : lerp(-3.4, REL, sstep(T.throw - 0.1, T.throw, t));
    else if (t >= T.throw && t < T.throw + 0.6) rx = lerp(REL, 0, sstep(T.throw + 0.25, T.throw + 0.6, t));
    if (t >= T.hammerIn && t < T.hammerOut) rx = -hammerAngle(t);
    if (t >= T.tuck - 0.25 && t < T.futonOut) {
      const ph = T.pats.reduce((m, p) => Math.max(m, Math.exp(-(((t - p) / 0.08) ** 2))), 0);
      rx = -lerp(1.9, 1.42, ph) * sstep(T.tuck - 0.25, T.tuck, t);
    }
    if (t >= T.toss - 0.25 && t < T.toss + 0.5) rx = -2.6 * sstep(T.toss - 0.25, T.toss - 0.05, t) * (1 - sstep(T.toss + 0.2, T.toss + 0.5, t));
    if (t >= T.wrap - 0.3 && t < T.wrapTo + 0.2) rx = -1.45 * sstep(T.wrap - 0.3, T.wrap - 0.05, t) * (1 - sstep(T.wrapTo, T.wrapTo + 0.2, t));
    a.armL.rotation.set(rx, 0, rz);
    a.armR.rotation.set(0, 0, 0);
  }
  // ピコピコハンマー：0.25秒ごとに机をたたく。たたく瞬間に肩からの角度 1.1
  function hammerAngle(t) {
    const k = sstep(T.hammerIn, T.hammerIn + 0.12, t) * (1 - sstep(T.hammerOut - 0.12, T.hammerOut, t));
    const u = clamp(t - T.hammers[0] + 0.25, 0, 99) / 0.25 % 1;
    const ang = t < T.hammers[0] - 0.25 ? 2.0 : 1.1 + 0.9 * Math.sin(Math.PI * u);
    return ang * k;
  }

  function update(t) {
    // ---- 人物の腕 ----
    armA(t);
    let brx = 0, brz = 0, blx = 0, blz = 0;
    if (t >= T.hammerIn && t < T.hammerOut) brx = -hammerAngle(t);
    if (t >= T.futonOut + 0.3 && t < T.toss - 0.3) {
      const k = sstep(T.slideTo, T.slideTo + 0.25, t) * (1 - sstep(T.toss - 0.6, T.toss - 0.3, t));
      const sq = T.rubs.reduce((m, p) => Math.max(m, Math.exp(-(((t - p) / 0.09) ** 2))), 0);
      brx = blx = -0.95 * k; brz = (0.2 + 0.12 * sq) * k; blz = -(0.2 + 0.12 * sq) * k;
    }
    if (t >= T.toss - 0.25 && t < T.toss + 0.5) { const k = sstep(T.toss - 0.25, T.toss - 0.05, t) * (1 - sstep(T.toss + 0.2, T.toss + 0.5, t)); brx = -2.6 * k; }
    if (t >= T.sushi - 0.05) brx = -Math.PI * sstep(T.sushi - 0.05, T.sushi + 0.1, t);
    b.armR.rotation.set(brx, 0, brz); b.armL.rotation.set(blx, 0, blz);
    let xr = 0;
    if (t >= T.hammerIn && t < T.hammerOut) xr = -hammerAngle(t);
    if (t >= T.toss - 0.25 && t < T.toss + 0.5) xr = -2.6 * sstep(T.toss - 0.25, T.toss - 0.05, t) * (1 - sstep(T.toss + 0.2, T.toss + 0.5, t));
    const up = sstep(T.lift - 0.2, T.lift, t);
    boss.armR.rotation.set(lerp(xr, -Math.PI, up), 0, 0); boss.armL.rotation.set(-Math.PI * up, 0, 0);
    for (const h of hammers) h.scale.setScalar(t >= T.hammerIn && t < T.hammerOut ? pop(t, T.hammerIn) : 0);
    // 上司の頭：ボールが当たってのけぞる（顔は真顔のまま）
    const hit = t >= T.hit ? Math.exp(-(t - T.hit) * 7) * Math.sin(Math.min(Math.PI, (t - T.hit) * 18)) : 0;
    boss.head.rotation.set(-0.4 * Math.max(0, hit), 0, 0);
    boss.inner.rotation.x = -0.08 * Math.max(0, hit);

    // ---- 上司が机をかついで出ていく ----
    const lift = sstep(T.lift, T.liftTo, t);
    const w1 = sstep(T.walk1, T.walk1To, t), w2 = clamp((t - T.walk1To) / (T.walk2To - T.walk1To));
    const bx = lerp(BOSS.x, (DOOR.x0 + DOOR.x1) / 2, w1), bz = lerp(lerp(BOSS.z, -2.55, w1), -6.6, w2);
    const walking = t >= T.walk1 && t < T.walk2To + 0.3;
    boss.g.position.set(bx, walking ? 0.08 * Math.abs(Math.sin(TAU * 3.5 * (t - T.walk1))) : 0, bz);
    boss.g.rotation.y = t < T.walk1 ? 0 : lerp(Math.PI / 2 * sstep(T.walk1, T.walk1 + 0.15, t), Math.PI, sstep(T.walk1To - 0.1, T.walk1To + 0.1, t));
    table.position.set(lerp(TABLE.x, bx, lift), lerp(0, 1.95, lift) + boss.g.position.y, lerp(TABLE.z, bz, lift));
    const dOpen = sstep(T.doorOpen, T.doorOpen + 0.25, t) * (1 - sstep(T.doorClose, T.doorCloseTo, t));
    hinge.rotation.y = 1.7 * dOpen;
    hall.visible = true;

    // ---- ボール ----
    let bp;
    if (t < T.ballUp) { ball.scale.setScalar(0); bp = V3(); }
    else if (t < T.throw) { scene.updateMatrixWorld(true); bp = ballHold.getWorldPosition(V3()); ball.scale.setScalar(pop(t, T.ballUp)); }
    else if (t < T.hit) { const k = (t - T.throw) / (T.hit - T.throw); bp = P0.clone().lerp(FACE, k); bp.y += 0.35 * Math.sin(Math.PI * k); ball.scale.setScalar(1); }
    else {
      const tau = t - T.hit, tl = 1.04;
      if (tau < tl) bp = V3(FACE.x - 1.2 * tau, FACE.y + 3 * tau - 4.9 * tau * tau, FACE.z - 0.25 * tau);
      else { const t2 = Math.min(tau - tl, 0.5); bp = V3(FACE.x - 1.2 * tl - 0.4 * t2, BALL_R + Math.max(0, 1.4 * t2 - 4.9 * t2 * t2), FACE.z - 0.25 * tl); }
      bp.y = Math.max(bp.y, BALL_R); ball.scale.setScalar(1);
    }
    ball.position.copy(bp); ball.rotation.set(t * 3, t * 2, 0);

    // ---- 資料：布団で寝かせる → もむ → 窓から落とす ----
    let mp = STACK_MAIN.clone(), mry = 0;
    if (t >= T.futon + 0.05) { const k = sstep(T.futon + 0.05, T.tuck - 0.05, t); mp.lerp(V3(FUTON.x, TOP + 0.1, FUTON.z - 0.05), k); mp.y += 0.4 * Math.sin(Math.PI * k); }
    if (t >= T.futonOut) { const k = sstep(T.futonOut, T.slideTo, t); mp = V3(FUTON.x, TOP + 0.1, FUTON.z - 0.05).lerp(RUB, k); }
    let msq = 1;
    if (t >= T.slideTo && t < T.toss) msq = 1 - 0.12 * T.rubs.reduce((m, p) => Math.max(m, Math.exp(-(((t - p) / 0.09) ** 2))), 0);
    main.scale.set(msq, 1 + (1 - msq) * 0.6, 1);
    const all = [[main, mp, mry], ...others.map((s, i) => [s, STACKS_OTHER[i], s.position.x * 0.4])];
    all.forEach(([s, p0, ry0], i) => {
      const t0 = T.toss + 0.07 * i, tau = t - t0;
      if (tau < 0) { s.position.copy(p0); s.rotation.set(0, ry0, 0); s.visible = true; return; }
      const fly = T.out - T.toss, dst = V3(lerp(WIN.x0 + 0.35, WIN.x1 - 0.35, (i % 2)), 2.75 + 0.15 * (i % 3), WALL_Z - 0.5);
      if (tau < fly) { const k = tau / fly; s.position.copy(p0).lerp(dst, k); s.position.y += 1.0 * Math.sin(Math.PI * k); s.rotation.set(1.5 * k, ry0 + 2 * k, 0.6 * k); }
      else { const f = tau - fly; s.position.set(dst.x, dst.y - 4.9 * f * f, dst.z - 0.6 * f); s.rotation.set(1.5 + 3 * f, ry0 + 2, 0.6); }
      s.visible = t < T.fallEnd;
    });
    // 布団
    const fs = t < T.futonOut ? pop(t, T.futon) : 1 - sstep(T.futonOut, T.futonOut + 0.15, t);
    futon.g.scale.setScalar(1.25 * fs);
    const cov = sstep(T.tuck, T.tuck + 0.2, t);
    const pat = T.pats.reduce((m, p) => Math.max(m, Math.exp(-(((t - p) / 0.07) ** 2))), 0);
    futon.cover.position.set(0, lerp(0.9, 0.36 - 0.03 * pat, cov), 0.22); futon.cover.scale.setScalar(cov > 0 ? 1 : 0);
    // 窓
    const wo = sstep(T.winOpen, T.winOpenTo, t);
    for (const s of sashes) s.g.position.x = s.x0 + s.s * wo * (ww / 2 + 0.05);

    // ---- じゅうたんで巻く ----
    const back = sstep(T.wrap - 0.35, T.wrap - 0.05, t);
    const bxp = lerp(B_POS.x, B_BACK, back);
    const k = sstep(T.wrap, T.wrapTo, t);
    b.g.position.set(bxp, 0, B_POS.z); b.g.rotation.y = -Math.PI / 2 + 2 * TAU * k;
    roll.position.set(bxp, 0, B_POS.z);
    const show = t >= T.wrap - 0.2;
    roll.visible = show;
    if (show) {
      const total = 3 * Math.PI * k;
      const th = [Math.min(TAU, total), Math.max(0, total - TAU)];
      layers.forEach((m, i) => {
        const q = Math.round(th[i] * 40) / 40;
        if (q !== lastTheta[i]) { m.geometry.dispose(); m.geometry = q > 0.01 ? new THREE.CylinderGeometry(CARPET_R + 0.06 * i, CARPET_R + 0.06 * i, CARPET_H, 64, 1, true, 0, q) : new THREE.BufferGeometry(); lastTheta[i] = q; }
        m.position.y = CARPET_Y0 + CARPET_H / 2;
      });
      rugMap.repeat.set(1.6, 1); rugMap.offset.x = -k * 1.5;
      const L = TAIL_L * (1 - k) * sstep(T.wrap - 0.2, T.wrap, t) + 0.001;
      tail.scale.set(L, 1, 1); tail.position.set(-L / 2, CARPET_Y0 + CARPET_H / 2, CARPET_R + 0.06 * (k > 0.66 ? 1 : 0));
      tailMap.repeat.set(L / 2, 1);
      rollTops[0].visible = k > 0.6; rollTops[1].visible = k > 0.98;
    }
    // 寿司
    sushi.scale.setScalar(1.9 * pop(t, T.sushi + 0.05));

    camera(t);
  }

  function camera(t) {
    const [s0, s1, kind] = shotAt(t), k = sstep(s0, s1, t);
    let fov = 46;
    const set = (p, look, push) => { const d = look.clone().sub(p).normalize(); cam.position.copy(p).addScaledVector(d, push * k); cam.lookAt(look); };
    if (kind === 'wide') set(V3(0.3, 5.6, 7.2), V3(0, 1.8, -1.2), 0.6);
    else if (kind === 'ball') set(V3(0.4, 3.9, 3.4), V3(-0.55, 2.2, -1.2), 0.4);
    else if (kind === 'throw') { fov = 50; set(V3(0.4, 3.9, 3.4), V3(-0.55, 2.3, -1.3), 0.3); }
    else if (kind === 'table') set(V3(0, 4.6, 3.3), V3(0, 1.5, -0.7), 0.4);
    else if (kind === 'futon') set(V3(0.2, 4.3, 2.1), V3(-0.35, 1.3, -0.15), 0.35);
    else if (kind === 'rub') set(V3(-0.2, 3.9, 2.3), V3(0.5, 1.4, 0.0), 0.35);
    else if (kind === 'window') set(V3(0.6, 4.6, 2.2), V3(-1.4, 2.2, -2.8), 0.3);
    else if (kind === 'carpet') set(V3(0.0, 4.3, 4.6), V3(0.75, 1.6, -0.2), 0.35);
    else if (kind === 'sushi') set(V3(0.1, 3.9, 4.4), V3(1.3, 2.3, 0.0), 0.35);
    else if (kind === 'exit') { fov = 54; set(V3(0.25, 4.6, 6.6), V3(0.35, 1.7, -1.2), 0.4); }
    else { fov = 54; set(V3(0.25, 4.6, 6.6), V3(0.25, 1.5, -0.8), 0.6); }
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  const samples = t => { const kd = shotAt(t)[2]; return kd === 'throw' || kd === 'carpet' || kd === 'window' || kd === 'table' ? 12 : 6; };
  return { scene, cam, update, samples, bloom: () => 0.2 };
}

// ============ 自前の文字：せりふの帯 ============
const SPEAKER = { boss: ['上司', '#3b4252'], a: ['部下A', '#2f6fd6'], b: ['部下B', '#d6457f'] };
function createLines() {
  const root = document.getElementById('ui');
  const band = document.createElement('div'); band.className = 't';
  band.style.cssText = 'left:50px;top:1360px;width:980px;box-sizing:border-box;white-space:normal;text-align:center;font-size:76px;line-height:1.25;background:rgba(14,18,30,0.88);border:6px solid #fff;border-radius:26px;padding:48px 30px 30px;-webkit-text-stroke:0;opacity:0;will-change:transform;transform-origin:50% 0;';
  const name = document.createElement('div');
  name.style.cssText = 'position:absolute;left:30px;top:-44px;font-size:52px;padding:2px 30px 8px;border-radius:999px;border:5px solid #fff;';
  const txt = document.createElement('span');
  band.appendChild(name); band.appendChild(txt); root.appendChild(band);
  return t => {
    const l = TL.LINES.find(x => t >= x[0] && t < x[1]);
    band.style.opacity = l ? 1 : 0;
    if (!l) return;
    const [nm, col] = SPEAKER[l[2]];
    name.textContent = nm; name.style.background = col;
    txt.innerHTML = l[3].replace(/<b>/g, '<b style="color:#ffe033;font-size:88px">');
    band.style.transform = `scale(${1 + 0.06 * Math.exp(-(t - l[0]) * 14)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), lines = createLines();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>ビジネス用語</b>を<br>文字どおりにやる会議', { to: T.title });
    ui.header(t, 'ビジネス用語を文字どおりにやる会議', { from: T.header, to: T.headerEnd });
    lines(t);
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
