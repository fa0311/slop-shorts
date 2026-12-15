// 034 15本の振り子がそろう瞬間
// 台本は script.md。時刻と振り子の式は timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, makePlate, makeSushi, lights } from '../../lib/parts.js';
import { sstep, clamp } from '../../lib/util.js';
import { DUR, FPS, T, N, KAPPA, angle } from './timeline.js';

export const meta = { title: '15本の振り子がそろう瞬間', duration: DUR, fps: FPS };

const PIVOT_Y = 5.2, SPREAD = 0.22, BALL_R = 0.24;
const LEN = i => 4.0 * (24 / (24 + i)) ** 2;
const ZPOS = i => 3.5 - 0.5 * i;

// 2点を結ぶ細い円柱（ひも）
function rope(a, b, mat, r = 0.012) {
  const d = b.clone().sub(a), m = mesh(new THREE.CylinderGeometry(r, r, d.length(), 6), mat, false);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); return m;
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1d2436);
  scene.fog = new THREE.Fog(0x1d2436, 18, 40);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.6, pos: [5, 14, 6], range: 7, env: 0.8 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x5d6b86, { roughness: 0.85 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);

  // 木の枠
  const wood = M(0x8a5a2b, { roughness: 0.55 });
  const box = (w, h, d, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); scene.add(m); };
  box(0.18, 0.18, 8.4, 0, PIVOT_Y + 0.09, 0);
  for (const z of [-4.1, 4.1]) { box(0.18, PIVOT_Y + 0.1, 0.18, 0, (PIVOT_Y + 0.1) / 2, z); box(3.6, 0.18, 0.3, 0, 0.09, z); }

  // 振り子：支点で回る組。ひも2本で V 字、先に銀の玉（i=KAPPA だけ皿のかっぱ巻き）
  const ropeM = M(0xe8e4da, { roughness: 0.8 }), silver = M(0xd8dde3, { metalness: 0.95, roughness: 0.18 });
  const pends = [];
  for (let i = 0; i < N; i++) {
    const g = new THREE.Group(), L = LEN(i); g.position.set(0, PIVOT_Y, ZPOS(i)); scene.add(g);
    for (const s of [-1, 1]) g.add(rope(V3(0, 0, s * SPREAD), V3(0, -L, 0), ropeM));
    if (i === KAPPA) {
      const tray = new THREE.Group(); tray.position.y = -L - 0.4; tray.scale.setScalar(1.1); g.add(tray);
      tray.add(makePlate(0x2f7df6)); const su = makeSushi('kappa'); su.position.y = 0.06; tray.add(su);
      for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + 0.5; g.add(rope(V3(0, -L, 0), V3(0.42 * Math.cos(a), -L - 0.33, 0.42 * Math.sin(a)), ropeM, 0.008)); }
      const knot = mesh(new THREE.SphereGeometry(0.03, 10, 8), ropeM, false); knot.position.y = -L; g.add(knot);
    } else {
      const b = mesh(new THREE.SphereGeometry(BALL_R, 32, 24), silver); b.position.y = -L; g.add(b);
    }
    pends.push(g);
  }

  // 板：支点の線を軸に回り、玉の内側（鉛直側）に当たる。奥の端に取っ手
  const boardPivot = new THREE.Group(); boardPivot.position.set(0, PIVOT_Y, 0); scene.add(boardPivot);
  const board = new THREE.Group(); boardPivot.add(board);
  const plank = mesh(new THREE.BoxGeometry(0.08, 3.1, 7.6), M(0xc9a06a, { roughness: 0.6 })); plank.position.set(-(BALL_R + 0.04), -(1.3 + 3.1 / 2), 0); board.add(plank);
  const handle = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.5), M(0x3a2a1c, { roughness: 0.5 })); handle.position.set(-(BALL_R + 0.04), -3.9, -4.0); board.add(handle);

  // 人物：奥で取っ手を持つ
  const man = makeFigure({ standing: true, shirt: 0x2f7df6 });
  man.g.rotation.y = -Math.PI / 2; scene.add(man.g);

  const camFrom = V3(6.4, 9.6, 16.0), look = V3(0.2, 2.9, -0.8);
  function update(t) {
    let minA = Infinity;
    pends.forEach((g, i) => { const a = angle(i, t); g.rotation.z = a; minA = Math.min(minA, a); });
    // 板はいちばん内側の振り子に合わせて回り（めり込まない）、2.5秒から奥へ抜ける
    const pull = sstep(T.t0, T.pullEnd, t);
    boardPivot.rotation.z = minA;
    board.position.z = -14 * pull; board.visible = pull < 1;
    // 人物：持ち上げで腕が上がり、抜くときに後ろへ下がる
    const lift = sstep(T.titleEnd, T.lifted, t);
    man.g.position.set(2.15, 0, -4.6 - 0.6 * pull);
    man.armR.rotation.x = -0.6 - 0.6 * lift + 0.5 * pull;
    man.armL.rotation.x = -0.2 * lift;
    man.inner.rotation.x = -0.12 * pull;
    // カメラ：振っている間に 6% 寄る
    const k = 1 - 0.06 * sstep(T.t0, T.sync, t);
    cam.position.copy(look).add(camFrom.clone().sub(look).multiplyScalar(k)); cam.lookAt(look);
  }
  return { scene, cam, update, samples: t => (t < T.titleEnd ? 1 : 8), bloom: () => 0.25, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '15本の振り子が<br><b>そろう瞬間</b>', { from: 0, to: T.titleEnd });
    ui.header(t, '15本の振り子がそろう瞬間', { from: T.titleEnd, to: DUR });
    if (t >= T.titleEnd) {
      const n = clamp(Math.ceil(T.sync - t), 0, 20);
      ui.counter(t, { pill: 'そろうまで', num: String(n), unit: '秒', popAt: n === 20 ? -9 : T.sync - n });
    }
    ui.stamp(t, [[T.wave, '波'], [T.alt, '互いちがい'], [T.chaos, 'ばらばら'], [T.sync, 'そろった']]);
    ui.flash(t, T.sync, { pre: 0.04, post: 0.4 });
    ui.el.flash.style.opacity = (+ui.el.flash.style.opacity || 0) * 0.35;
    ui.fade(t, T.fade, 0.4);
  }
  return { frame };
}
