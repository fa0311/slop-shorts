// 088 開けても開けても箱。箱を開けると中にひと回り小さい箱。カメラは箱に合わせて寄り続ける。
// 箱 k の大きさは R^k。描くときは「いま見ている段 L」で割って、見た目の大きさをほぼ一定にする（桁あふれを避ける）。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, lights, canvasTex } from '../../lib/parts.js';
import { sstep, clamp, lerp, rng, TAU } from '../../lib/util.js';
import { DUR, FPS, T, BOX, R, N_BOX, STEP } from './timeline.js';

export const meta = { title: '開けても開けても箱', duration: DUR, fps: FPS };

const BW = 1, BH = 0.7, TH = 0.045;             // 箱の幅・高さ・板の厚さ（大きさ 1 のとき）
const RAINBOW = [0xe8102a, 0xff7a0a, 0xffd515, 0x22d34a, 0x1f8bff, 0x4a3cff, 0xb03cff];
const KRAFT = 0xc08a50;
const colorOf = k => (k === 0 ? KRAFT : RAINBOW[(k - 1) % 7]);
const easeOut = x => 1 - (1 - clamp(x)) ** 3;
const easeIn = x => clamp(x) ** 2;
const back = x => { x = clamp(x); const c = 2.2; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };

function glossy(c) { return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, metalness: 0.0, clearcoat: 0.7, clearcoatRoughness: 0.12 }); }

// いま見ている段（小数）。開け終わったら次の箱へ寄る
function level(t) {
  let L = 0;
  for (const b of BOX) {
    if (!isFinite(b.z0)) continue;
    const u = clamp((t - b.z0) / (b.z1 - b.z0));
    L += b.kind === 'burst' ? u : sstep(0, 1, u);
  }
  return L;
}

// 箱を1つ作る。返す物の update(tau) は開き始めからの秒数で形を決める
function makeBox(k, opt = {}) {
  const kind = opt.kind || BOX[k].kind, col = colorOf(k);
  const mat = k === 0 ? M(KRAFT, { roughness: 0.85 }) : glossy(col);
  const g = new THREE.Group();
  // 床（中が暗く見えるよう暗い色）
  const floor = mesh(new THREE.PlaneGeometry(BW, BW), M(new THREE.Color(col).multiplyScalar(0.28), { roughness: 0.6 }), false);
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  // 壁は下の辺を軸に回せるよう、軸の入れ物に入れる
  const walls = [];
  const mkWall = (px, pz, geo, mx, mz) => { const p = new THREE.Group(); p.position.set(px, 0, pz); const w = mesh(geo, mat); w.position.set(mx, BH / 2, mz); p.add(w); g.add(p); walls.push(p); return p; };
  const fb = new THREE.BoxGeometry(BW, BH, TH), lr = new THREE.BoxGeometry(TH, BH, BW - 2 * TH);
  const wF = mkWall(0, BW / 2, fb, 0, -TH / 2), wB = mkWall(0, -BW / 2, fb, 0, TH / 2);
  const wR = mkWall(BW / 2, 0, lr, -TH / 2, 0), wL = mkWall(-BW / 2, 0, lr, TH / 2, 0);
  const lid = new THREE.Group(); lid.position.y = BH; g.add(lid);
  const extra = {};
  if (kind === 'tape') {
    // 段ボール：左右のふたとテープ
    const flapGeo = new THREE.BoxGeometry(BW / 2, 0.03, BW);
    const mkFlap = (sx) => { const p = new THREE.Group(); p.position.set(-sx * BW / 2, 0, 0); const f = mesh(flapGeo, mat); f.position.set(sx * BW / 4, 0.015, 0); p.add(f); lid.add(p); return p; };
    extra.flapL = mkFlap(1); extra.flapR = mkFlap(-1);
    const N = 26, seg = 1.06 / N, tm = new THREE.MeshPhysicalMaterial({ color: 0xe8d39a, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
    const tgeo = new THREE.BoxGeometry(0.2, 0.01, seg * 1.02);
    extra.tape = [];
    for (let i = 0; i < N; i++) { const s = mesh(tgeo, tm, false); lid.add(s); extra.tape.push({ s, z: 0.53 - (i + 0.5) * seg }); }
    // 前と後ろの面に垂れたテープ
    const drop = new THREE.BoxGeometry(0.2, 0.18, 0.01);
    extra.drops = [1, -1].map(sz => { const d = mesh(drop, tm, false); d.position.set(0, -0.09, sz * (BW / 2 + 0.006)); lid.add(d); return d; });
  } else if (kind !== 'drawer' || true) {
    // ふた（天板と縁）
    const lm = k === 0 ? mat : glossy(new THREE.Color(col).offsetHSL(0, 0, 0.06));
    const top = mesh(new THREE.BoxGeometry(BW + 0.06, 0.05, BW + 0.06), lm); top.position.y = 0.025; lid.add(top);
    if (kind !== 'drawer') for (const [x, z, w, d] of [[0, 0.53, BW + 0.06, 0.03], [0, -0.53, BW + 0.06, 0.03], [0.53, 0, 0.03, BW], [-0.53, 0, 0.03, BW]]) {
      const s = mesh(new THREE.BoxGeometry(w, 0.13, d), lm); s.position.set(x, -0.04, z); lid.add(s);
    }
  }
  if (kind === 'ribbon') {
    const rm = new THREE.MeshPhysicalMaterial({ color: 0xfff1c4, roughness: 0.18, metalness: 0.2, clearcoat: 1 });
    const rx = new THREE.Group(), rz = new THREE.Group(); lid.add(rx, rz);
    const a = mesh(new THREE.BoxGeometry(BW + 0.1, 0.015, 0.15), rm); a.position.y = 0.055; rx.add(a);
    for (const sx of [1, -1]) { const s = mesh(new THREE.BoxGeometry(0.015, 0.15, 0.15), rm); s.position.set(sx * 0.55, -0.02, 0); rx.add(s); }
    const b = mesh(new THREE.BoxGeometry(0.15, 0.016, BW + 0.1), rm); b.position.y = 0.056; rz.add(b);
    for (const sz of [1, -1]) { const s = mesh(new THREE.BoxGeometry(0.15, 0.15, 0.015), rm); s.position.set(0, -0.02, sz * 0.55); rz.add(s); }
    const bow = new THREE.Group(); bow.position.y = 0.05; lid.add(bow); const bowIn = new THREE.Group(); bowIn.scale.y = 0.35; bow.add(bowIn);
    for (const sx of [1, -1]) { const l = mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 24), rm); l.scale.set(1.2, 0.8, 1); l.position.set(sx * 0.13, 0.06, 0); l.rotation.set(0, 0, sx * 0.4); bowIn.add(l); }
    for (const sx of [1, -1]) { const tail = mesh(new THREE.BoxGeometry(0.07, 0.012, 0.28), rm); tail.position.set(sx * 0.07, 0, 0.14); tail.rotation.y = sx * 0.5; bowIn.add(tail); }
    const knot = mesh(new THREE.SphereGeometry(0.06, 16, 10), rm); knot.position.y = 0.05; bowIn.add(knot);
    Object.assign(extra, { rx, rz, bow });
  }
  if (kind === 'twist') {
    const sm = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: 0.2 });
    extra.screws = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => {
      const s = new THREE.Group(); s.position.set(sx * 0.38, 0.05, sz * 0.38); lid.add(s);
      const head = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20), sm); head.position.y = 0.015; s.add(head);
      const slot = mesh(new THREE.BoxGeometry(0.11, 0.012, 0.022), M(0x333a44)); slot.position.y = 0.032; s.add(slot);
      const shaft = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.16, 10), sm); shaft.position.y = -0.08; s.add(shaft);
      return s;
    });
  }

  function reset() {
    for (const w of walls) { w.rotation.set(0, 0, 0); w.scale.setScalar(1); w.position.y = 0; }
    wF.position.set(0, 0, BW / 2); wB.position.set(0, 0, -BW / 2); wR.position.set(BW / 2, 0, 0); wL.position.set(-BW / 2, 0, 0);
    lid.position.set(0, BH, 0); lid.rotation.set(0, 0, 0); lid.scale.setScalar(1);
  }
  const lidAway = (u, dir = 1) => { // ふたが上に抜けて奥へ飛ぶ
    const e = easeIn(u); lid.position.set(0.4 * dir * e, BH + 2.4 * e, -2.2 * e); lid.rotation.set(-0.9 * e, 0.6 * dir * e, 0.3 * dir * e);
    lid.scale.setScalar(u >= 1 ? 0 : 1);
  };
  // tau: 開き始めからの秒数、D: 開く長さ
  function update(tau, D, t) {
    reset();
    if (tau < 0) {
      if (kind === 'tape') { for (const s of extra.tape) { s.s.position.set(0, 0.035, s.z); s.s.rotation.set(0, 0, 0); s.s.scale.setScalar(1); } extra.flapL.rotation.z = 0; extra.flapR.rotation.z = 0; for (const d of extra.drops) d.scale.setScalar(1); }
      if (kind === 'ribbon') { extra.rx.position.set(0, 0, 0); extra.rz.position.set(0, 0, 0); extra.bow.scale.setScalar(1); extra.bow.rotation.y = 0; extra.rx.scale.setScalar(1); extra.rz.scale.setScalar(1); }
      if (kind === 'twist') for (const s of extra.screws) { s.position.y = 0.05; s.rotation.y = 0; s.scale.setScalar(1); }
      return;
    }
    const u = clamp(tau / D);
    if (kind === 'tape') {
      // テープを手前からびーっとはがす（はがれた所は手前上へ持ち上がる）
      const b = BOX[0], peelDur = b.peel1 - b.o0, p = sstep(0, 1, clamp(tau / peelDur) * 1.0) * 0.2 + clamp(tau / peelDur) * 0.8;
      const zp = 0.53 - p * 1.06, ang = 1.25, dir = V3(0, Math.sin(ang), Math.cos(ang));
      const away = clamp((tau - peelDur) / 0.3);
      for (const s of extra.tape) {
        if (s.z > zp) { const d = s.z - zp; s.s.position.set(0, 0.035 + dir.y * d + 1.5 * easeIn(away), zp + dir.z * d + 0.8 * easeIn(away)); s.s.rotation.set(-ang, 0, 0); }
        else { s.s.position.set(0, 0.035, s.z); s.s.rotation.set(0, 0, 0); }
        s.s.scale.setScalar(away >= 1 ? 0 : 1);
      }
      extra.drops[0].scale.setScalar(p > 0.02 ? 0 : 1); extra.drops[1].scale.setScalar(p > 0.98 ? 0 : 1);
      // ふたが左右にぱかっ
      const f = back((tau - peelDur) / (D - peelDur) * 1.0) * 2.55;
      extra.flapL.rotation.z = f; extra.flapR.rotation.z = -f;
    } else if (kind === 'ribbon') {
      const b = BOX[1], ud = b.untie1 - b.o0, k1 = clamp(tau / (ud * 0.5)), k2 = clamp((tau - ud * 0.35) / (ud * 0.65));
      extra.bow.scale.setScalar(1 - easeIn(k1)); extra.bow.rotation.y = 9 * easeIn(k1);
      extra.rx.position.x = 2.4 * easeIn(k2); extra.rz.position.z = 2.4 * easeIn(clamp(k2 * 1.15 - 0.15));
      extra.rx.scale.setScalar(k2 >= 1 ? 0 : 1); extra.rz.scale.setScalar(k2 >= 1 ? 0 : 1);
      lidAway(clamp((tau - ud) / (D - ud)));
    } else if (kind === 'drawer') {
      // 天板と前後の壁が筒になって横にすーっ
      const e = sstep(0, 1, u) * 0.5 + easeIn(u) * 0.5, x = 2.2 * e;
      lid.position.x = x; wF.position.x = x; wB.position.x = x;
    } else if (kind === 'flop' || kind === 'lift') {
      if (kind === 'lift') lidAway(u, k % 2 ? 1 : -1);
      else {
        lidAway(clamp(u / 0.45), 1);
        const fall = i => (Math.PI / 2) * back((u - 0.15 - i * 0.07) / 0.6);
        wF.rotation.x = fall(0); wR.rotation.z = -fall(1); wB.rotation.x = -fall(2); wL.rotation.z = fall(3);
      }
    } else if (kind === 'twist') {
      const k1 = clamp(u / 0.55);
      extra.screws.forEach((s, i) => { s.rotation.y = 40 * k1; s.position.y = 0.05 + 0.22 * easeOut(k1); s.scale.setScalar(k1 >= 1 ? 0 : 1); });
      const k2 = clamp((u - 0.5) / 0.5), e = easeIn(k2);
      lid.rotation.y = 3 * e; lid.position.y = BH + 2.2 * e; lid.position.z = -1.6 * e; lid.scale.setScalar(k2 >= 1 ? 0 : 1);
    } else if (kind === 'burst') {
      // ふたと壁は花びら（別の物）になって飛ぶので、箱からは消す
      for (const w of walls) w.scale.setScalar(0); lid.scale.setScalar(0);
    }
  }
  return { g, floor, update, mat, col };
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07060a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.02, 60);
  const sun = lights(scene, stage, { amb: 0.2, sun: 1.1, pos: [2.5, 7, 3.5], range: 2.4, env: 0.25 });
  // 暗い机（木目）
  const wood = canvasTex(1024, 1024, (c) => {
    c.fillStyle = '#2a1a12'; c.fillRect(0, 0, 1024, 1024); const r = rng(5);
    for (let i = 0; i < 160; i++) { c.strokeStyle = `rgba(${10 + r() * 30},${6 + r() * 14},${4 + r() * 8},${0.3 + r() * 0.4})`; c.lineWidth = 1 + r() * 5; const y = r() * 1024; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(300, y + r() * 30 - 15, 700, y + r() * 30 - 15, 1024, y); c.stroke(); }
  }, [3, 3]);
  const table = mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0 }), false);
  table.rotation.x = -Math.PI / 2; table.position.y = -0.002; scene.add(table);
  // 箱を中央に照らす光
  

  const boxes = []; for (let k = 0; k < N_BOX; k++) { const b = makeBox(k); scene.add(b.g); boxes.push(b); }

  // 花びら（13〜40箱目のふたと壁）。飛んで画面のまわりに積もる
  const petals = [], r = rng(88);
  const geoLid = new THREE.BoxGeometry(BW + 0.06, 0.05, BW + 0.06), geoWall = new THREE.BoxGeometry(BW, TH, BH);
  const placed = [];
  for (let k = 12; k < N_BOX; k++) {
    const mat = boxes[k].mat;
    const starts = [[0, BH + 0.03, 0, 0, 0], [0, BH / 2, 0.5, Math.PI / 2, 0], [0, BH / 2, -0.5, Math.PI / 2, 0], [0.5, BH / 2, 0, Math.PI / 2, Math.PI / 2], [-0.5, BH / 2, 0, Math.PI / 2, Math.PI / 2]];
    starts.forEach(([x, y, z, rx, ry], j) => {
      const m = mesh(j === 0 ? geoLid : geoWall, mat); scene.add(m); m.scale.setScalar(0);
      // 着地点：箱のまわりの見えている範囲（左右と上下の帯）
      let a = j === 0 ? r() * TAU : Math.atan2(z, x) + (r() - 0.5) * 1.6;
      let lx = Math.cos(a), lz = Math.sin(a); const sc = 1 / Math.max(Math.abs(lx) / 0.95, Math.abs(lz) / 1.55);
      const rad = 0.72 + 0.28 * r(); lx *= sc * rad; lz *= sc * rad;
      lx = clamp(lx, -0.95, 0.95); lz = clamp(lz, -1.6, 1.5);
      if (Math.abs(lx) < 0.68 && Math.abs(lz) < 0.68) { if (Math.abs(lx) / 0.68 > Math.abs(lz) / 0.68) lx = Math.sign(lx) * (0.7 + 0.2 * r()); else lz = Math.sign(lz) * (0.72 + 0.6 * r()); }
      const under = placed.filter(p => Math.hypot(p[0] - lx, p[1] - lz) < 0.32).length; placed.push([lx, lz]);
      petals.push({ m, k, p0: V3(x, y, z), rx0: rx, ry0: ry, p1: V3(lx, 0.02 + 0.03 * under, lz), dur: 0.35 + 0.2 * r(), h: 0.1 + 0.25 * r(), spinX: Math.round(1 + r() * 2) * TAU, spinZ: (r() - 0.5) * TAU, ry1: r() * TAU, s1: 0.5 + 0.12 * r(), tilt: (r() - 0.5) * 0.25 });
    });
  }

  // 金色の箱（米粒ほど）と、最後に出てくる段ボール箱
  const GS = 0.075;
  const gold = new THREE.Group(); scene.add(gold);
  const gm = new THREE.MeshStandardMaterial({ color: 0xffc53d, metalness: 1, roughness: 0.18, emissive: 0x7a4800, emissiveIntensity: 0.7 });
  const gBody = mesh(new THREE.BoxGeometry(BW, BH, BW), gm); gBody.position.y = BH / 2; gold.add(gBody);
  const gIn = new THREE.Mesh(new THREE.PlaneGeometry(BW * 0.9, BW * 0.9), new THREE.MeshBasicMaterial({ color: 0xfff2b0 })); gIn.rotation.x = -Math.PI / 2; gIn.position.y = BH + 0.003; gold.add(gIn);
  const gLidP = new THREE.Group(); gLidP.position.set(0, BH, -BW / 2); gold.add(gLidP);
  const gLid = mesh(new THREE.BoxGeometry(BW + 0.08, 0.12, BW + 0.08), gm); gLid.position.set(0, 0.06, BW / 2); gLidP.add(gLid);
  const glow = new THREE.PointLight(0xffd27a, 0, 1.5, 2); scene.add(glow);
  const finalBox = makeBox(0, { kind: 'tape' }); scene.add(finalBox.g);

  let shake = 0;
  function update(t) {
    const L = level(t);
    // 箱：いまの段の前後だけ描く
    for (let k = 0; k < N_BOX; k++) {
      const b = boxes[k], vis = k >= L - 1.7 && k <= Math.floor(L) + 1 && t < T.pop;
      const s = vis ? R ** (k - L) : 0; b.g.scale.setScalar(s);
      b.floor.position.y = vis ? 0.0012 * (k - L + 3) / s : 0;
      const bx = BOX[k]; b.update(t - bx.o0, bx.o1 - bx.o0, t);
    }
    // 花びら
    for (const p of petals) {
      const tau = t - BOX[p.k].o0;
      if (tau < 0) { p.m.scale.setScalar(0); continue; }
      const u = clamp(tau / p.dur), e = easeOut(u);
      p.m.position.set(lerp(p.p0.x, p.p1.x, e), lerp(p.p0.y, p.p1.y, u) + p.h * 4 * u * (1 - u), lerp(p.p0.z, p.p1.z, e));
      p.m.rotation.set(lerp(p.rx0, p.spinX + p.tilt, e), lerp(p.ry0, p.ry1, e), lerp(0, p.spinZ, e) * (1 - u) + p.tilt * u);
      p.m.scale.setScalar(lerp(1, p.s1, e));
    }
    // 金の箱
    const gVis = t >= BOX[N_BOX - 1].o0 && t < T.pop + 0.1;
    gold.scale.setScalar(gVis ? GS * (t < T.pop ? 1 : 1 - clamp((t - T.pop) / 0.1)) : 0);
    const go = sstep(T.goldOpen, T.pop - 0.15, t);
    gLidP.rotation.x = -1.9 * go;
    glow.position.set(0, GS * (BH + 0.4), 0); glow.intensity = gVis ? 0.03 * go * (1 + 0.3 * Math.sin(t * 9)) : 0; glow.distance = 0.6;
    gIn.material.color.setScalar(0.4 + 0.8 * go).multiply(new THREE.Color(0xfff0b0));
    // 最後の段ボール箱：ぼんっと出て画面をふさぐ
    const pt = t - T.pop;
    finalBox.g.scale.setScalar(pt < 0 ? 0 : 0.95 * back(pt / 0.32));
    finalBox.g.position.set(0, 0, 0); finalBox.g.rotation.y = pt < 0 ? 0 : 0.5 * Math.exp(-pt * 5) * Math.sin(pt * 20);
    finalBox.update(-1, 1, t);

    // カメラ：真上よりやや斜め。ゆっくり回り続け、最後は金の箱へ寄る
    const push = sstep(T.goldOpen, T.pop, t), tz = Math.min(t, T.still);
    const dist = lerp(3.25, 0.55, push) + (t > T.pop ? lerp(0.55, 2.35, easeOut((t - T.pop) / 0.35)) - 0.55 + 0.15 * sstep(T.pop + 0.35, DUR, t) : 0);
    const elev = lerp(1.06, 1.1, push), az = 0.18 * Math.sin(tz * 0.55) + 0.12;
    const ty = lerp(0.28, 0.04, push) + (t > T.pop ? 0.3 * easeOut((t - T.pop) / 0.35) : 0);
    // 開くたびに小さく揺れる
    let sh = 0; for (const b of BOX) { const d = t - b.o1; if (d >= 0 && d < 0.25 && b.kind !== 'burst') sh += 0.025 * Math.exp(-d * 18) * Math.sin(d * 70); }
    { const d = t - T.pop; if (d >= 0 && d < 0.6) sh += 0.06 * Math.exp(-d * 8) * Math.sin(d * 60); }
    if (t > T.burst0 && t < T.still) sh += 0.012 * Math.sin(t * 95);
    cam.position.set(Math.sin(az) * Math.cos(elev) * dist + sh, ty + Math.sin(elev) * dist, Math.cos(az) * Math.cos(elev) * dist + sh * 0.5);
    cam.lookAt(sh * 0.5, ty, 0);
    shake = sh;
  }
  const samples = t => (t > T.burst0 - 0.3 && t < T.still + 0.8 ? 32 : t > BOX[4].o0 ? 16 : t > T.pop - 0.1 && t < T.pop + 0.6 ? 24 : 8);
  const bloom = t => 0.25 + 0.35 * sstep(T.goldOpen, T.pop, t) * (t < T.pop + 0.2 ? 1 : 0);
  return { scene, cam, update, samples, bloom };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '開けても開けても<br><b>箱</b>', { from: 0, to: T.titleEnd });
    // 上に小さく「n箱目」
    let n, popAt;
    if (t >= T.pop) { n = 1; popAt = T.pop; }
    else if (t >= T.still) { n = N_BOX + 1; popAt = T.still; }
    else { let done = 0; for (const b of BOX) if (t >= b.z1) done++; done = Math.min(done, N_BOX - 1); n = done + 1; popAt = done ? BOX[done - 1].z1 : -9; }
    if (t >= T.titleEnd - 0.1) {
      ui.counter(t, { num: String(n), unit: '箱目', popAt });
      ui.el.counter.querySelector('.num').style.fontSize = (t >= T.pop ? 190 : 120) + 'px';
    }
    ui.fade(t, DUR, 0.12);
  }
  return { frame };
}
