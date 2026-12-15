// 087 コスト削減で1本ずつ抜いていく
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H as SH } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'コスト削減で1本ずつ抜いていく', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, PERIODS, at, bend } = TL;

// 棒の寸法（長さ:幅:高さ = 5:1.67:1）と塔
const L = 3, WD = 1, H = 0.6, GAP = 1.02, LEVELS = 18, HT = LEVELS * H;
const TX = -1.6, TZ = 0;            // 塔の中心
const PX = 2.35, PZ = 0.9;          // 抜いた棒の山
const YAW = 0.3;                    // カメラの向き（斜め右から）
const SHOW_D = 13, SHOW_DOWN = 2.2; // 見せる位置：カメラから 13 先、2.2 下
const ease = k => k * k * (3 - 2 * k);

function woodTex(name, seed) {
  return canvasTex(1200, 240, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#e2b27a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { g.strokeStyle = `rgba(150,95,45,${0.15 + 0.2 * r()})`; g.lineWidth = 2 + 4 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (r() - 0.5) * 30, w * 0.7, y + (r() - 0.5) * 30, w, y + (r() - 0.5) * 20); g.stroke(); }
    if (name) { g.fillStyle = '#1a1208'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 168px "Noto Sans CJK JP"'; g.fillText(name, w / 2, h / 2 + 8); }
  });
}
const endTex = canvasTex(256, 160, (g, w, h) => {
  g.fillStyle = '#c98f55'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(120,70,30,.45)'; g.lineWidth = 4;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.ellipse(w * 0.2, h * 1.1, i * 45, i * 35, 0, 0, Math.PI * 2); g.stroke(); }
});

function makeStick(name, seed) {
  const side = M(0xffffff, { map: woodTex(name, seed), roughness: 0.7 });
  const top = M(0xffffff, { map: woodTex('', seed + 50), roughness: 0.7 });
  const end = M(0xffffff, { map: endTex, roughness: 0.8 });
  const m = new THREE.Mesh(new RoundedBoxGeometry(WD, H, L, 2, 0.04), [side, side, top, top, end, end]);
  m.castShadow = m.receiveShadow = true; m.rotation.order = 'ZYX';
  return m;
}

// 白い手袋。原点は指先、袖は +y（上）へのびる
function makeHand() {
  const g = new THREE.Group(), glove = M(0xf6f6f6, { roughness: 0.55 }), sleeve = M(0x2a3552, { roughness: 0.7 }), line = M(0x9aa0aa);
  const open = new THREE.Group(); g.add(open);
  const palm = mesh(new RoundedBoxGeometry(0.85, 0.9, 0.34, 4, 0.14), glove); palm.position.y = 0.95; open.add(palm);
  [-0.3, -0.1, 0.1, 0.3].forEach((x, i) => { const f = mesh(new THREE.CapsuleGeometry(0.1, 0.42 - Math.abs(i - 1.5) * 0.05, 6, 12), glove); f.position.set(x, 0.38, 0.03); open.add(f); });
  const th = mesh(new THREE.CapsuleGeometry(0.11, 0.38, 6, 12), glove); th.position.set(-0.5, 0.62, 0.08); th.rotation.z = -0.7; open.add(th);
  [-0.18, 0, 0.18].forEach(x => { const s = mesh(new THREE.BoxGeometry(0.035, 0.42, 0.02), line, false); s.position.set(x, 1.05, 0.175); open.add(s); });
  const cuff = mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.28, 24), glove); cuff.position.y = 1.5; open.add(cuff);
  const slv = mesh(new THREE.CylinderGeometry(0.47, 0.47, 16, 20), sleeve); slv.position.y = 1.62 + 8; open.add(slv);
  // 親指を立てたこぶし（袖は右へ）
  const fist = new THREE.Group(); g.add(fist);
  const body = mesh(new RoundedBoxGeometry(0.85, 0.8, 0.7, 4, 0.2), glove); fist.add(body);
  [-0.27, -0.09, 0.09, 0.27].forEach(y => { const f = mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), glove); f.rotation.z = Math.PI / 2; f.position.set(-0.08, y * 0.95, 0.33); fist.add(f); });
  const thumb = mesh(new THREE.CapsuleGeometry(0.15, 0.5, 6, 12), glove); thumb.position.set(-0.22, 0.72, 0.05); thumb.rotation.z = 0.12; fist.add(thumb);
  const c2 = mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.28, 24), glove); c2.rotation.z = Math.PI / 2; c2.position.x = 0.55; fist.add(c2);
  const s2 = mesh(new THREE.CylinderGeometry(0.47, 0.47, 16, 20), sleeve); s2.rotation.z = Math.PI / 2; s2.position.x = 0.67 + 8; fist.add(s2);
  return { g, open, fist };
}

function makeFlag() {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 12), M(0x666b73, { metalness: 0.5, roughness: 0.4 })); pole.position.y = 1.1; g.add(pole);
  const ball = mesh(new THREE.SphereGeometry(0.1, 12, 8), M(0xf5b301, { metalness: 0.4, roughness: 0.3 })); ball.position.y = 2.22; g.add(ball);
  const tex = canvasTex(600, 400, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e5484d'; c.lineWidth = 22; c.strokeRect(11, 11, w - 22, h - 22);
    c.fillStyle = '#d0202a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 230px "Noto Sans CJK JP"'; c.fillText('売上', w / 2, h / 2 + 12);
  });
  const cloth = mesh(new THREE.PlaneGeometry(1.65, 1.1, 8, 1), M(0xffffff, { map: tex, side: THREE.DoubleSide, roughness: 0.8 })); cloth.position.set(0.85, 1.6, 0); g.add(cloth);
  return { g, cloth };
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x283246);
  const cam = new THREE.PerspectiveCamera(32, W / SH, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.6, pos: [5, 16, 9], range: 9 });
  // 机と壁
  const tableT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#6e4a2c'; g.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,22,10,${0.1 + 0.15 * r()})`; g.fillRect(0, r() * h, w, 2 + 5 * r()); } }, [2, 2]);
  const table = mesh(new THREE.BoxGeometry(18, 0.6, 22), M(0xffffff, { map: tableT, roughness: 0.6 })); table.position.set(0.4, -0.3, 5); table.receiveShadow = true; scene.add(table);
  const wall = mesh(new THREE.PlaneGeometry(60, 40), M(0x3a4762, { roughness: 1 }), false); wall.position.set(0, 10, -7); wall.receiveShadow = true; scene.add(wall);
  const graphT = canvasTex(800, 500, (g, w, h) => { // 壁の右肩上がりのグラフ（会議室らしさ）
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9c4b8'; g.lineWidth = 3;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(40, i * h / 5); g.lineTo(w - 30, i * h / 5); g.stroke(); }
    [0.3, 0.42, 0.5, 0.66, 0.8].forEach((v, i) => { g.fillStyle = '#2f7df6'; g.fillRect(90 + i * 135, h * (1 - v) - 20, 80, h * v); });
  });
  const graph = mesh(new THREE.PlaneGeometry(6, 3.75), M(0xffffff, { map: graphT, roughness: 0.9 }), false); graph.position.set(-3.5, 11.5, -6.95); scene.add(graph);

  // 塔の棒（抜く棒は名前つき）
  const named = new Map(PERIODS.map((p, k) => [p.lv * 3 + p.col, k]));
  const sticks = [];
  for (let l = 0; l < LEVELS; l++) for (let c = 0; c < 3; c++) {
    const k = named.has(l * 3 + c) ? named.get(l * 3 + c) : -1;
    const m = makeStick(k >= 0 ? PERIODS[k].name : '', l * 3 + c + 1); scene.add(m); sticks.push({ m, l, c, k });
  }
  const hand = makeHand(); scene.add(hand.g);
  const flag = makeFlag(); scene.add(flag.g);

  const camPos = V3(), look = V3(), fwd = V3(), up = V3(), tmp = V3(), e = new THREE.Euler(0, 0, 0, 'ZYX');
  const pile = PERIODS.map((p, k) => { const r = rng(70 + k); return { x: PX + (r() - 0.5) * 0.25, y: H * (k + 0.5), z: PZ + (r() - 0.5) * 0.15, yaw: YAW + Math.PI / 2 + (r() - 0.5) * 0.08 }; });

  // 塔の中の棒の位置（しなりつき）
  function towerPose(l, c, t, out) {
    const th = l === 0 ? 0 : bend(t), yc = H * (l + 0.5), r = -2 * th * yc / HT;
    const ox = l % 2 === 0 ? (c - 1) * GAP : 0, oz = l % 2 === 0 ? 0 : (c - 1) * GAP;
    out.pos.set(TX + th * yc * yc / HT + ox * Math.cos(r), yc + ox * Math.sin(r), TZ + oz);
    out.yaw = l % 2 === 0 ? 0 : Math.PI / 2; out.tilt = r; return out;
  }
  function showPose(out) {
    out.pos.copy(camPos).addScaledVector(fwd, SHOW_D).addScaledVector(up, -SHOW_DOWN);
    out.yaw = YAW + Math.PI / 2; out.tilt = 0; return out;
  }
  const P0 = { pos: V3() }, P1 = { pos: V3() }, PS = { pos: V3() };
  // 抜く棒 k の時刻 t の位置
  function pulledPose(k, t, out) {
    const p = PERIODS[k], o = at(k, 'out'), ps = o - 0.35;
    if (t < ps) return towerPose(p.lv, p.col, t, out);
    if (t < o) { towerPose(p.lv, p.col, t, out); out.pos.z += (L + 0.3) * ease((t - ps) / 0.35); return out; }
    const sh = at(k, 'show'), se = at(k, 'showEnd'), pl = at(k, 'place');
    if (t < se) {
      towerPose(p.lv, p.col, o, P0); P0.pos.z += L + 0.3; showPose(P1);
      const kk = ease(clamp((t - o) / (sh - o)));
      out.pos.lerpVectors(P0.pos, P1.pos, kk); out.pos.y += 1.2 * Math.sin(Math.PI * kk);
      out.yaw = lerp(P0.yaw, P1.yaw, kk); out.tilt = lerp(P0.tilt, 0, kk); return out;
    }
    const q = pile[k];
    if (t < pl) {
      showPose(P0); const kk = ease((t - se) / (pl - se));
      out.pos.set(lerp(P0.pos.x, q.x, kk), lerp(P0.pos.y, q.y, kk) + 1.5 * Math.sin(Math.PI * kk), lerp(P0.pos.z, q.z, kk));
      out.yaw = lerp(P0.yaw, q.yaw, kk); out.tilt = 0; return out;
    }
    out.pos.set(q.x, q.y, q.z); out.yaw = q.yaw; out.tilt = 0; return out;
  }
  // 棒をつまむ点（棒の +z 側の端の上）
  function gripOf(pose, out) {
    e.set(0, pose.yaw, pose.tilt); tmp.set(0, H / 2 - 0.2, L / 2 - 0.4).applyEuler(e);
    return out.copy(pose.pos).add(tmp);
  }
  const G0 = V3(), G1 = V3(), HP = V3(), THUMB = V3(1.6, 8.6, 2.6);
  function handAt(t) {
    // 期ごとに：降りる〜置くまでは棒をつかむ、置いてから次の期のつかむまでは移る
    hand.open.scale.setScalar(1); hand.fist.scale.setScalar(0);
    for (let i = PERIODS.length - 1; i >= 0; i--) {
      const s = i === 0 ? PERIODS[0].s : at(i - 1, 'place'), g = at(i, 'grab'), pl = at(i, 'place');
      if (t < s) continue;
      if (t < g) { // 移る
        gripOf(pulledPose(i, g, PS), G1);
        if (i === 0) G0.copy(G1).add(V3(3, 12, 0)); else gripOf(pulledPose(i - 1, s, PS), G0);
        if (i === 7) { // 第7期のあとは親指を立ててから
          if (t < T.thumb) { const kk = ease((t - s) / (T.thumb - s)); return HP.lerpVectors(G0, THUMB, kk); }
          if (t < T.thumbEnd) return thumbs(t);
          const kk = ease((t - T.thumbEnd) / (g - T.thumbEnd)); HP.copy(THUMB).lerp(G1, kk); HP.y += 1.0 * Math.sin(Math.PI * kk); return HP;
        }
        const kk = ease((t - s) / (g - s)); HP.lerpVectors(G0, G1, kk); HP.y += 1.6 * Math.sin(Math.PI * kk); return HP;
      }
      if (t < pl || i < PERIODS.length - 1) {
        gripOf(pulledPose(i, Math.min(t, pl), PS), HP);
        if (i === 7 && t < at(7, 'out') - 0.35) HP.y += 0.04 * Math.sin(Math.PI * 2 * 0.5 * (t - g)); // 指をかけて止まる
        return HP;
      }
      // 最後：満足して引っこむ
      gripOf(pulledPose(i, pl, PS), HP);
      HP.y += 0.25 * Math.sin(Math.PI * clamp((t - pl) / 0.5)) + 14 * ease(clamp((t - T.retract) / (T.retractEnd - T.retract)));
      return HP;
    }
    return HP.set(0, 30, 0);
  }
  function thumbs(t) {
    hand.open.scale.setScalar(0); const k = t - T.thumb;
    hand.fist.scale.setScalar(1.2 * (1 + 0.25 * Math.exp(-k * 10) * Math.sin(k * 30)));
    return HP.set(THUMB.x, THUMB.y + 0.15 * Math.sin(Math.PI * clamp(k / 0.4)), THUMB.z);
  }

  const pose = { pos: V3() };
  function update(t) {
    // カメラ：ゆっくり寄る。第8期の静けさで少し下がり、浮いた足元を見せる
    const D = lerp(40, 37, sstep(0, 16, t)) - 1.5 * sstep(T.hush, T.hushEnd, t) - 1.2 * sstep(18.2, 20.5, t) + 2.7 * sstep(20.4, 21.2, t);
    look.set(0.2, 7.5 - 0.6 * sstep(18.2, 20.5, t) + 0.6 * sstep(20.4, 21.2, t), 0);
    camPos.set(look.x + Math.sin(YAW) * D, look.y + 0.9, look.z + Math.cos(YAW) * D);
    cam.position.copy(camPos); cam.lookAt(look); cam.updateMatrixWorld(true);
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);

    for (const s of sticks) {
      if (s.k >= 0) pulledPose(s.k, t, pose); else towerPose(s.l, s.c, t, pose);
      s.m.position.copy(pose.pos); s.m.rotation.set(0, pose.yaw, pose.tilt, 'ZYX');
    }
    // 手
    const hp = handAt(t); hand.g.position.copy(hp);
    hand.g.rotation.set(0, YAW, hand.fist.scale.x > 0 ? 0 : -0.3);
    // 旗：いちばん上の段の上。最後にぱたりと倒れる
    towerPose(LEVELS - 1, 1, t, pose);
    flag.g.position.set(pose.pos.x, pose.pos.y + H / 2, pose.pos.z);
    const fk = clamp((t - T.flag) / (T.flagEnd - T.flag));
    const fall = fk * fk * 1.5 - 0.06 * Math.sin(Math.PI * clamp((t - T.flagEnd) / 0.18));
    flag.g.rotation.set(0, 0, pose.tilt + fall);
    flag.cloth.rotation.y = 0.12 * Math.sin(t * 2.3) * (1 - fk);
  }
  const samples = t => PERIODS.some((p, k) => t > at(k, 'out') - 0.4 && t < at(k, 'place')) || (t > T.flag && t < T.flagEnd + 0.2) ? 16 : 8;
  return { scene, cam, update, samples, bloom: () => 0.15, anchors: {} };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>コスト削減</b>で<br>1本ずつ抜いていく', { to: T.title });
    ui.header(t, 'コスト削減で1本ずつ抜いていく', { from: T.header, to: T.end });
    if (t >= T.counter && t < T.end) {
      const n = Math.max(1, TL.periodAt(t)), v = TL.savedAt(t);
      ui.counter(t, { pill: `第${n}期`, label: '削減額', num: String(v), unit: '万円', color: v >= 800 ? '#ff5a3c' : '#ffe033', popAt: TL.lastDing(t) });
    }
    ui.fade(t, TL.DUR, TL.DUR - T.end);
  }
  return { frame };
}
