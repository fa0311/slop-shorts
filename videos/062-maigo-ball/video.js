// 062 1個だけ言うことを聞かないボール
// 台本は script.md。時刻は timeline.js。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, lights, canvasTex } from '../../lib/parts.js';
import { sstep, lerp, clamp, TAU } from '../../lib/util.js';
import { DUR, FPS, T, BEAT, beatsWhite, beatsRed, waveOff } from './timeline.js';

export const meta = { title: '1個だけ言うことを聞かないボール', duration: DUR, fps: FPS };

const R = 0.4, D = 0.8, AIR = 0.38, HOP = 0.9, SQ = 0.12;
const RED_RC = [7, 6];
const RED0 = { x: RED_RC[1] - 4.5, z: RED_RC[0] - 4.5 };
const RED_END = { x: RED0.x + 2, z: RED0.z };
// ピラミッド（底 5×8 → … → 1×4 の3個。計99）
const PYR = { x: 0.4, z: 0.5 };
const LAYERS = [[5, 8], [4, 7], [3, 6], [2, 5], [1, 4]];

const angLerp = (a, b, k) => { let d = ((b - a) % TAU + TAU * 1.5) % TAU - TAU / 2; return a + d * k; };

// 跳ね：着地の配列 [{L, h}] から、時刻 t の高さとつぶれ具合
function hopAt(t, lands) {
  for (const { L, h, air = AIR } of lands) {
    if (t >= L - air && t < L) { const u = (t - (L - air)) / air; return { y: h * 4 * u * (1 - u), sq: 0 }; }
    if (t >= L && t < L + SQ) return { y: 0, sq: Math.sin(Math.PI * (t - L) / SQ) };
  }
  return { y: 0, sq: 0 };
}

function makeBall(color) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(mesh(new THREE.SphereGeometry(R, 32, 20), M(color, { roughness: 0.38 }), true));
  const eyes = [-1, 1].map(s => {
    const e = mesh(new THREE.SphereGeometry(0.1, 16, 12), M(0x111111, { roughness: 0.25 }), false);
    e.position.set(s * 0.15, 0.1, 0.35); body.add(e); return e;
  });
  return { g, body, eyes };
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2340);
  scene.fog = new THREE.Fog(0x1b2340, 22, 50);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.35, sun: 1.8, pos: [5, 14, 9], range: 11 });
  const tex = canvasTex(256, 256, (c, w) => {
    c.fillStyle = '#1b2340'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#2a3560'; c.lineWidth = 4; c.strokeRect(0, 0, w, w);
  }, [60, 60]);
  tex.offset.set(0.5, 0.5);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }), false);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  // ---- 白 99個 ----
  const whites = [];
  for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
    if (r === RED_RC[0] && c === RED_RC[1]) continue;
    const b = makeBall(0xf4f4f2); scene.add(b.g);
    const lands = beatsWhite().map(L => ({ L: L + waveOff(L, r), h: HOP }));
    whites.push({ ...b, r, c, gx: c - 4.5, gz: r - 4.5, lands, fill: r === RED_RC[0] && c > RED_RC[1] });
  }
  // 13秒の位置
  for (const w of whites) { w.x13 = w.gx - T.rollDist - (w.fill ? 1 : 0); w.z13 = w.gz; }
  // ピラミッドの場所（層の順）。ピラミッドに近いボールから下の層へ
  const slots = [];
  LAYERS.forEach(([nx, nz], L) => {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (L === 4 && j === nz - 1) continue; // 1個足りない
      slots.push({ L, x: PYR.x + (i - (nx - 1) / 2) * D, z: PYR.z + (j - (nz - 1) / 2) * D, y: R + L * D * Math.SQRT1_2 });
    }
  });
  const order = [...whites].sort((a, b) => Math.hypot(a.x13 - PYR.x, a.z13 - PYR.z) - Math.hypot(b.x13 - PYR.x, b.z13 - PYR.z));
  order.forEach((w, k) => {
    w.slot = slots[k];
    const land = T.layer0 + BEAT * w.slot.L;
    w.flyFrom = land - 1.0; w.flyTo = land;
    w.lands = w.lands.concat([{ L: land, h: 0 }, { L: 16.5, h: 0 }, { L: T.pose, h: 0.3 }]);
  });

  // ---- 赤 ----
  const red = makeBall(0xe5262f); scene.add(red.g);
  const redLands = beatsRed().map(L => ({ L: L + waveOff(L, RED_RC[0]), h: HOP })).concat([{ L: T.redLand, h: 1.4, air: T.redLand - T.redJump }]);

  function update(t) {
    // 赤の位置
    const rk = sstep(T.roll, T.rollEnd, t);
    const rx = lerp(RED0.x, RED_END.x, rk), rz = RED0.z;
    for (const w of whites) {
      let x = w.gx - T.rollDist * sstep(T.roll, T.rollEnd, t) - (w.fill ? sstep(T.fill, T.fillEnd, t) : 0), z = w.gz, y0 = R;
      if (t >= w.flyFrom) {
        const u = clamp((t - w.flyFrom) / (w.flyTo - w.flyFrom)), e = sstep(0, 1, u);
        x = lerp(w.x13, w.slot.x, e); z = lerp(w.z13, w.slot.z, e);
        y0 = lerp(R, w.slot.y, e) + 2.2 * 4 * u * (1 - u);
      }
      const hp = hopAt(t, w.lands);
      const sy = 1 - 0.28 * hp.sq, sxz = 1 + 0.15 * hp.sq;
      w.g.position.set(x, y0 + hp.y - R * (1 - sy), z);
      w.body.scale.set(sxz, sy, sxz);
      // 向き
      const toRed = Math.atan2(rx - x, rz - z);
      const near = Math.hypot(RED0.x - w.gx, RED0.z - w.gz) < 2.5;
      let yaw = angLerp(0, toRed, (near ? 0.6 : 0.35) * sstep(T.look, T.lookEnd, t) * (1 - sstep(T.unlook, T.roll, t)));
      yaw = angLerp(yaw, -Math.PI / 2, sstep(T.roll - 0.2, T.roll + 0.1, t) * (1 - sstep(T.rollEnd, T.rollEnd + 0.4, t)));
      if (w.fill) yaw = angLerp(yaw, -Math.PI / 2, sstep(T.fill - 0.2, T.fill + 0.1, t) * (1 - sstep(T.fillEnd, T.fillEnd + 0.3, t)));
      yaw = angLerp(yaw, toRed, sstep(T.turn, T.turnEnd, t));
      w.g.rotation.y = yaw;
      // 目：ジャンで見開く、最後は半目
      const wide = 1 + 0.3 * sstep(T.pose - 0.1, T.pose, t) * (1 - sstep(T.turn, T.turn + 0.4, t));
      const ey = wide * (1 - 0.45 * sstep(T.turn, T.turn + 0.6, t));
      for (const e of w.eyes) e.scale.set(wide, ey, wide);
    }
    // 赤
    const hp = hopAt(t, redLands);
    const flat = sstep(T.sleep, T.sleepEnd, t) * (1 - sstep(T.redJump - 0.05, T.redJump + 0.05, t));
    const breath = 1 + 0.08 * Math.sin(TAU * (t - T.sleepEnd) / 2.0) * sstep(T.sleepEnd - 0.2, T.sleepEnd + 0.4, t);
    const shrink = lerp(1, 0.45, sstep(T.shrink, T.shrinkEnd, t));
    const sy = (1 - 0.28 * hp.sq) * lerp(1, 0.4 * breath, flat), sxz = (1 + 0.15 * hp.sq) * lerp(1, 1.35 * (2 - breath), flat);
    red.g.scale.setScalar(shrink);
    red.body.scale.set(sxz, sy, sxz);
    red.g.position.set(rx, (R * sy + hp.y) * shrink, rz);
    let ryaw = angLerp(0, Math.PI / 2, sstep(T.roll - 0.2, T.roll + 0.1, t) * (1 - sstep(T.rollEnd, T.rollEnd + 0.5, t)));
    // 最後は白たちのほうを向く（カメラ寄り）
    ryaw = angLerp(ryaw, -0.5, sstep(T.turn, T.turnEnd, t));
    red.g.rotation.y = ryaw;
    const closed = flat > 0.5 ? 0.12 : 1;
    for (const e of red.eyes) e.scale.set(1, closed, 1);
    // カメラ
    camAt(t);
  }

  // ---- カメラ：[時刻, 注視点, 距離, 仰角(度), 方位(度)] ----
  const KEYS = [
    [0, [0.4, 0, 0.9], 12.8, 56, 0],
    [3.0, [0.4, 0, 0.9], 12.3, 56, 0],
    [5.0, [0.6, 0, 1.2], 11.8, 54, 0],
    [5.8, [RED0.x, 0.4, RED0.z - 0.2], 7.2, 60, 0],
    [8.7, [RED0.x, 0.4, RED0.z - 0.2], 6.6, 60, 0],
    [9.7, [1.2, 0, 1.4], 16.8, 58, 0],
    [10.9, [1.2, 0, 1.4], 16.4, 58, 0],
    [12.0, [2.2, 0, 2.0], 9.4, 56, 0],
    [12.9, [2.2, 0, 2.0], 9.0, 56, 0],
    [14.4, [2.3, 1.0, 1.8], 8.6, 32, 22],
    [16.9, [2.5, 1.0, 1.9], 8.0, 30, 24],
    [17.6, [3.1, 0.7, 2.3], 6.4, 28, 22],
    [19.9, [3.1, 0.7, 2.3], 6.0, 28, 22],
    [21.0, [1.6, 1.3, 1.2], 8.6, 20, 57],
    [22.0, [1.6, 1.3, 1.2], 8.2, 20, 57],
  ];
  const tgt = V3();
  function camAt(t) {
    let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], k = sstep(a[0], b[0], t);
    tgt.set(lerp(a[1][0], b[1][0], k), lerp(a[1][1], b[1][1], k), lerp(a[1][2], b[1][2], k));
    const d = lerp(a[2], b[2], k), el = lerp(a[3], b[3], k) * Math.PI / 180, az = lerp(a[4], b[4], k) * Math.PI / 180;
    cam.position.set(tgt.x + d * Math.cos(el) * Math.sin(az), tgt.y + d * Math.sin(el), tgt.z + d * Math.cos(el) * Math.cos(az));
    cam.lookAt(tgt);
  }

  const samples = t => (t > T.pyr && t < T.layer0 + 2.2 ? 12 : 8);
  return { scene, cam, update, samples, bloom: () => 0.06, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<span style="font-size:84px">1個だけ</span><br><b style="font-size:78px">言うことを聞かない</b><span style="font-size:78px">ボール</span>', { from: 0, to: T.title });
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
