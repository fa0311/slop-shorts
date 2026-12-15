// 083 絶対に正解できないクイズ
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, sstep, lerp, clamp, rng } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '絶対に正解できないクイズ', duration: TL.DUR, fps: TL.FPS };
const { FPS, T, Q, OFF } = TL;

const box = (w, h, d, mat, sh = true) => mesh(new THREE.BoxGeometry(w, h, d), mat, sh);
const rbox = (w, h, d, r, mat) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
const sph = (r, mat, sh = true) => mesh(new THREE.SphereGeometry(r, 24, 16), mat, sh);
const FONT = '"Noto Sans CJK JP"';

const HOST = V3(-1.75, 0, -0.35), DESK_H = V3(-1.75, 0, 0.4);
const YOU = V3(1.75, 0, -0.25), DESK_Y = V3(1.75, 0, 0.5);
const BOARD = V3(0, 4.75, -3.6), BW = 5.6, BH = 3.7;
const CLOCK = V3(3.55, 4.9, -4.12);

// 今どの問題か（-1 は出題前）
const qIndex = t => { let n = -1; Q.forEach((q, i) => { if (t >= q) n = i; }); return n; };

// ============ 答えの板の絵 ============
const BCW = 1024, BCH = 676;
function boardState(t) {
  if (t >= T.q6) return 'q6';
  const n = qIndex(t);
  if (n < 0) return 'pre';
  const shown = n < 4 ? t >= Q[n] + OFF.cor : t >= T.ping;
  return `${n}${shown ? 'a' : ''}`;
}
function drawBoard(g, st) {
  g.fillStyle = '#10183a'; g.fillRect(0, 0, BCW, BCH);
  g.strokeStyle = '#2c3a7a'; g.lineWidth = 6; g.strokeRect(24, 24, BCW - 48, BCH - 48);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (st === 'pre') { g.fillStyle = '#ffe033'; g.font = `bold 420px ${FONT}`; g.fillText('？', BCW / 2, BCH / 2 + 20); return; }
  if (st === 'q6') {
    g.fillStyle = '#ffe033'; g.font = `bold 300px ${FONT}`; g.fillText('第6問', BCW / 2, BCH / 2 + 10); return;
  }
  const n = +st[0], ans = st.endsWith('a');
  g.fillStyle = '#ffe033'; g.font = `bold 84px ${FONT}`; g.fillText(`第${n + 1}問`, BCW / 2, 92);
  const lines = TL.QUESTIONS[n];
  g.fillStyle = '#ffffff';
  const fs = lines.length > 1 ? 136 : 150;
  g.font = `bold ${fs}px ${FONT}`;
  const top = ans ? (lines.length > 1 ? 225 : 270) : (lines.length > 1 ? 270 : 340);
  lines.forEach((l, i) => g.fillText(l, BCW / 2, top + i * (fs + 6)));
  if (ans) {
    g.fillStyle = '#e5484d'; g.fillRect(40, BCH - 190, BCW - 80, 160);
    g.fillStyle = '#ffffff'; g.font = `bold 64px ${FONT}`; g.textAlign = 'left'; g.fillText('正解', 80, BCH - 110);
    g.textAlign = 'center'; g.font = `bold 130px ${FONT}`; g.fillText(TL.ANSWERS[n], BCW / 2 + 90, BCH - 106);
  }
}

// ============ 小物の絵 ============
const plateTex = text => canvasTex(512, 192, (g, w, h) => {
  g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#111'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
  g.fillStyle = '#111'; g.font = `bold 130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 6);
});
const scoreTex = on => canvasTex(256, 160, (g, w, h) => {
  g.fillStyle = '#111'; g.fillRect(0, 0, w, h);
  g.fillStyle = on ? '#ff3030' : '#3a0c0c'; g.font = `bold 140px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('0', w / 2, h / 2 + 8);
});
const hostFrontTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#c0303a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffe033'; g.beginPath(); g.arc(w / 2, h / 2, 100, 0, TAU); g.fill();
  g.fillStyle = '#c0303a'; g.font = `bold 170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', w / 2, h / 2 + 10);
});
const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#1b2140'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2a3260'; g.lineWidth = 4;
  for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); }
}, [4, 4]);

// ============ 人物 ============
function makeHost() {
  const f = makeFigure({ shirt: 0x23315e, standing: true });
  const hairM = M(0x1a1410, { roughness: 0.8 });
  const cap = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, TAU, 0, Math.PI * 0.5), hairM, false); cap.rotation.x = -0.3; f.head.add(cap);
  const back = rbox(1.0, 0.9, 0.25, 0.1, hairM); back.position.set(0, -0.2, -0.38); f.head.add(back);
  const collar = box(0.5, 0.12, 0.1, M(0xffffff), false); collar.position.set(0, 2.03, 0.45); f.inner.add(collar);
  const tie = box(0.12, 0.45, 0.06, M(0xc0303a), false); tie.position.set(0, 1.8, 0.48); f.inner.add(tie);
  // 手にカード
  const card = box(0.32, 0.45, 0.02, M(0xffffff), false); card.position.set(0, -0.95, 0.12); f.armL.add(card);
  f.g.position.copy(HOST); f.g.rotation.y = 0.35;
  return f;
}
function makeYou() {
  const f = makeFigure({ shirt: 0x49a84a, standing: true });
  const cap = mesh(new THREE.SphereGeometry(0.575, 32, 16, 0, TAU, 0, Math.PI * 0.47), M(0x5a3a22, { roughness: 0.8 }), false); cap.rotation.x = -0.3; f.head.add(cap);
  f.g.position.copy(YOU); f.g.rotation.y = -0.35;
  return f;
}

function buildStudio(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a1338);
  const cam = new THREE.PerspectiveCamera(46, W / H, 0.05, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [2, 10, 9], range: 8, env: 0.45 });
  const spot = new THREE.PointLight(0xfff0d8, 8, 16, 1.4); spot.position.set(0, 6, 3); scene.add(spot);

  // 床と壁
  const floor = mesh(new THREE.PlaneGeometry(14, 14), M(0xffffff, { map: floorTex(), roughness: 0.4, metalness: 0.2 }), false); floor.rotation.x = -Math.PI / 2; floor.position.z = 2; scene.add(floor);
  const circle = mesh(new THREE.RingGeometry(2.0, 2.25, 64), new THREE.MeshBasicMaterial({ color: 0xf5b301 }), false); circle.rotation.x = -Math.PI / 2; circle.position.set(0, 0.01, 0.2); scene.add(circle);
  const wall = mesh(new THREE.PlaneGeometry(14, 10), M(0x2a1f5c, { roughness: 0.9 }), false); wall.position.set(0, 5, -4.2); scene.add(wall);
  // 電球の列（板の上下と左右）
  const bulbs = [];
  const bulbM = [new THREE.MeshBasicMaterial({ color: 0xffd23f }), new THREE.MeshBasicMaterial({ color: 0x7a5a10 })];
  for (let i = 0; i < 14; i++) for (const y of [BOARD.y + BH / 2 + 0.35, BOARD.y - BH / 2 - 0.35]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), bulbM[0]); b.position.set(-3.25 + i * 0.5, y, -4.1); scene.add(b); bulbs.push([b, i]);
  }
  for (let i = 0; i < 9; i++) for (const x of [-3.45, 3.45]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), bulbM[0]); b.position.set(x, BOARD.y - BH / 2 - 0.2 + i * (BH + 0.4) / 8, -4.1); scene.add(b); bulbs.push([b, i + (x > 0 ? 3 : 0)]);
  }

  // 答えの板
  const bc = document.createElement('canvas'); bc.width = BCW; bc.height = BCH;
  const bg = bc.getContext('2d'), btex = new THREE.CanvasTexture(bc); btex.colorSpace = THREE.SRGBColorSpace; btex.anisotropy = 8;
  const frame = rbox(BW + 0.3, BH + 0.3, 0.2, 0.08, M(0xd4a52a, { metalness: 0.7, roughness: 0.3 })); frame.position.copy(BOARD).add(V3(0, 0, -0.12)); scene.add(frame);
  const face = mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshBasicMaterial({ map: btex, toneMapped: false }), false); face.position.copy(BOARD); scene.add(face);
  let bKey = null;

  // 壁の時計
  const clock = new THREE.Group(); clock.position.copy(CLOCK); scene.add(clock);
  const dial = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 40), M(0xffffff), false); dial.rotation.x = Math.PI / 2; clock.add(dial);
  const rim = mesh(new THREE.TorusGeometry(0.55, 0.05, 10, 40), M(0x222222), false); clock.add(rim);
  for (let i = 0; i < 12; i++) { const m = box(0.04, 0.1, 0.02, M(0x222222), false); const a = i / 12 * TAU; m.position.set(Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0.05); m.rotation.z = -a; clock.add(m); }
  const hand = (l, w, c, z) => { const h = box(w, l, 0.02, M(c), false); h.geometry.translate(0, l / 2 - 0.06, 0); h.position.z = z; clock.add(h); return h; };
  const hHour = hand(0.28, 0.06, 0x222222, 0.06), hMin = hand(0.4, 0.04, 0x222222, 0.07), hSec = hand(0.48, 0.02, 0xe5484d, 0.08);
  hHour.rotation.z = -2.2; hMin.rotation.z = -0.6;

  // 出題者の台
  const dh = new THREE.Group(); dh.position.copy(DESK_H); scene.add(dh);
  const dhBody = rbox(1.3, 1.5, 0.9, 0.08, M(0xc0303a, { roughness: 0.5 })); dhBody.position.y = 0.75; dh.add(dhBody);
  const dhTop = box(1.45, 0.08, 1.0, M(0xd4a52a, { metalness: 0.6, roughness: 0.35 })); dhTop.position.y = 1.54; dh.add(dhTop);
  const dhFace = mesh(new THREE.PlaneGeometry(0.85, 0.85), M(0xffffff, { map: hostFrontTex(), roughness: 0.6 }), false); dhFace.position.set(0, 0.8, 0.46); dh.add(dhFace);
  dh.rotation.y = 0.35;

  // 解答席
  const dy = new THREE.Group(); dy.position.copy(DESK_Y); scene.add(dy);
  const dyBody = rbox(1.6, 1.5, 0.9, 0.08, M(0x2f6fd6, { roughness: 0.5 })); dyBody.position.y = 0.75; dy.add(dyBody);
  const dyTop = box(1.75, 0.08, 1.0, M(0xd4a52a, { metalness: 0.6, roughness: 0.35 })); dyTop.position.y = 1.54; dy.add(dyTop);
  const btnBase = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.1, 28), M(0x222222)); btnBase.position.set(0, 1.63, 0.15); dy.add(btnBase);
  const btn = mesh(new THREE.SphereGeometry(0.21, 28, 14, 0, TAU, 0, Math.PI / 2), M(0xe5232b, { roughness: 0.3 })); btn.position.set(0, 1.67, 0.15); dy.add(btn);
  const scoreTx = [scoreTex(true), scoreTex(false)];
  const score = mesh(new THREE.PlaneGeometry(0.85, 0.53), new THREE.MeshBasicMaterial({ map: scoreTx[0], toneMapped: false }), false); score.position.set(0, 1.1, 0.46); dy.add(score);
  // 名札：上辺を軸にした「ずんだ」と、上に跳ね上げてある「田中」
  const plate0 = mesh(new THREE.PlaneGeometry(1.3, 0.49), M(0xffffff, { map: plateTex('ずんだ'), roughness: 0.6 }), false); plate0.position.set(0, 0.45, 0.461); dy.add(plate0);
  const hinge = new THREE.Group(); hinge.position.set(0, 0.7, 0.47); dy.add(hinge);
  const plate1 = mesh(new THREE.PlaneGeometry(1.3, 0.49), M(0xffffff, { map: plateTex('田中'), roughness: 0.6, side: THREE.DoubleSide }), false); plate1.position.set(0, -0.245, 0.005); hinge.add(plate1);
  dy.rotation.y = -0.35;

  const host = makeHost(); scene.add(host.g);
  const you = makeYou(); scene.add(you.g);

  // 紙吹雪 300枚
  const COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.18), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 300);
  conf.frustumCulled = false; scene.add(conf);
  const r = rng(83), cc = new THREE.Color(), cf = [];
  for (let i = 0; i < 300; i++) {
    conf.setColorAt(i, cc.setHex(COLS[i % COLS.length]).multiplyScalar(1.2));
    cf.push({ x: (r() - 0.5) * 7.5, z: -2.8 + r() * 5.5, v: 2.2 + 1.4 * r(), d: r() * 1.2, ph: r() * TAU, w: 1 + 2 * r(), ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize() });
  }
  const Mx = new THREE.Matrix4(), Qn = new THREE.Quaternion(), P = V3(), S = V3();

  const speaking = (who, t) => TL.LINES.some(l => l[1] === who && t >= l[0] && t < l[0] + l[4]);

  function people(t) {
    // 出題者：顔はずっと同じ。カードを胸の前に持つ
    host.eyes.forEach(e => e.scale.set(1, 1, 1)); host.mouth.scale.set(1, 0.35, 0.4);
    host.armL.rotation.set(-0.9, 0, 0.15); host.armR.rotation.set(0, 0, 0.05);
    host.head.rotation.set(0, 0, 0);
    // 正解を言うときは解答者へ手を向ける（止まる区間は動かない）
    let pt = 0; Q.slice(0, 4).forEach(q => { const a = q + OFF.cor; pt = Math.max(pt, sstep(a, a + 0.2, t) * (1 - sstep(a + 0.9, a + 1.1, t))); });
    host.armR.rotation.set(-1.2 * pt, 0, -0.5 * pt);
    host.head.rotation.y = 0.25 * pt;

    // 解答者
    you.eyes.forEach(e => e.scale.set(1, 1, 1)); you.mouth.scale.set(1, 0.5, 0.4);
    you.head.rotation.set(0, 0, 0); you.armL.rotation.set(0, 0, -0.05);
    let press = 0; for (const p of TL.PRESS) press = Math.max(press, sstep(p - 0.25, p, t) * (1 - sstep(p + 0.25, p + 0.5, t)));
    you.armR.rotation.set(-0.9 - 0.25 * press, 0, 0.35);
    if (speaking('you', t)) you.mouth.scale.set(1.1, 0.5 + 0.9 * Math.abs(Math.sin(TAU * 4 * t)), 0.4);
    // 不正解のたび、しょんぼり
    for (const b of TL.BUZZ) { const k = sstep(b, b + 0.15, t) * (1 - sstep(b + 0.9, b + 1.1, t)); if (k > 0) { you.eyes.forEach(e => e.scale.set(1.5, 1.5, 1)); you.head.rotation.x = 0.0; you.inner.rotation.x = -0.12 * k; } }
    if (!TL.BUZZ.some(b => t >= b && t < b + 1.1)) you.inner.rotation.x = 0;
    // 第5問：首をかしげる
    const th = sstep(T.think, T.think + 0.4, t) * (1 - sstep(T.freeze, T.freeze + 0.3, t));
    you.head.rotation.z += 0.35 * th; you.armL.rotation.set(-1.9 * th, 0, -0.9 * th);
    // ピンポーンで両手を上げる
    const joy = sstep(T.ping, T.ping + 0.2, t);
    if (joy > 0) { you.armR.rotation.set(-2.8 * joy, 0, 0.2); you.armL.rotation.set(-2.8 * joy, 0, -0.2); you.inner.position.y = 0.25 * Math.abs(Math.sin(TAU * 1.5 * (t - T.ping))) * (1 - sstep(T.eyes - 0.2, T.eyes, t)); if (!speaking('you', t)) you.mouth.scale.set(1.5, 1.3, 0.5); you.eyes.forEach(e => e.scale.set(1.3, 1.3, 1)); }
    else you.inner.position.y = 0;
    // 第6問で目が横線
    if (t >= T.eyes) { you.eyes.forEach(e => e.scale.set(1.9, 0.12, 1)); you.mouth.scale.set(0.8, 0.2, 0.4); you.armR.rotation.set(-2.8 * (1 - sstep(T.eyes, T.eyes + 0.4, t)), 0, 0.1); you.armL.rotation.set(-2.8 * (1 - sstep(T.eyes, T.eyes + 0.4, t)), 0, -0.1); }
  }

  function camera(t) {
    const base = V3(0, 2.35, 11.6), look = V3(0, 2.3, -1);
    const n = qIndex(t);
    const push = n < 0 ? 0 : 0.03 * sstep(Q[n], Q[n] + 3.3, t);
    const p = base.clone().lerp(look, push);
    // 止まる間：出題者の顔へ
    const hf = sstep(T.freeze, T.ping, t) * (1 - sstep(T.ping, T.ping + 0.35, t));
    const hostFace = host.head.getWorldPosition(V3());
    p.lerp(hostFace.clone().add(V3(0.9, 0.0, 4.2)), 0.5 * hf); look.lerp(hostFace, 0.5 * hf);
    // 最後：解答者の顔へ
    const yf = sstep(T.eyes - 0.1, T.eyes + 0.5, t);
    const youFace = you.head.getWorldPosition(V3());
    p.lerp(V3(1.2, 2.6, 7.6), yf); look.lerp(V3(0.7, 3.2, -1.5), yf);
    cam.position.copy(p); cam.lookAt(look);
  }

  function update(t) {
    const st = boardState(t);
    if (st !== bKey) { drawBoard(bg, st); btex.needsUpdate = true; bKey = st; }
    // 板が切り替わるたび、少し跳ねる
    const n = qIndex(t);
    let lastSwap = n < 0 ? -9 : Q[n];
    if (n >= 0 && n < 4 && t >= Q[n] + OFF.cor) lastSwap = Q[n] + OFF.cor;
    if (n === 4 && t >= T.ping) lastSwap = T.ping;
    if (t >= T.q6) lastSwap = T.q6;
    const bs = 1 + 0.06 * Math.exp(-(t - lastSwap) * 10) * (t >= lastSwap ? 1 : 0);
    face.scale.setScalar(bs); frame.scale.setScalar(bs);
    // 電球：流れて光る。止まる間は消える
    const frozen = t >= T.freeze && t < T.ping, party = t >= T.ping;
    for (const [b, i] of bulbs) b.material = frozen ? bulbM[1] : ((Math.floor(t * (party ? 8 : 3)) + i) % 2 ? bulbM[0] : bulbM[1]);
    // 得点の点滅
    const blink = TL.BUZZ.some(b => t >= b && t < b + 0.8 && Math.floor((t - b) * 12) % 2 === 1);
    score.material.map = scoreTx[blink ? 1 : 0];
    // 名札
    const flipAt = Q[3] + OFF.flip, fk = sstep(flipAt, flipAt + 0.3, t);
    hinge.rotation.x = -Math.PI / 2 * (1 - fk) + 0.08 * Math.sin(Math.PI * sstep(flipAt + 0.3, flipAt + 0.5, t));
    plate1.visible = t >= flipAt;
    // 時計の秒針（1秒ずつ進む。止まる間も進む）
    hSec.rotation.z = -TAU / 60 * (Math.floor(t * 2) / 2 + 12);
    // ボタン
    let press = 0; for (const p of TL.PRESS) press = Math.max(press, sstep(p - 0.05, p, t) * (1 - sstep(p + 0.2, p + 0.35, t)));
    btn.scale.y = 1 - 0.5 * press;
    people(t);
    // 紙吹雪
    for (let i = 0; i < 300; i++) {
      const c = cf[i], tau = t - T.ping - c.d;
      if (tau < 0) { conf.setMatrixAt(i, Mx.makeScale(0, 0, 0)); continue; }
      const y = 8 - ((c.v * tau) % 8.5);
      P.set(c.x + 0.3 * Math.sin(c.w * TAU * tau * 0.5 + c.ph), y, c.z);
      Qn.setFromAxisAngle(c.ax, c.ph + 6 * tau); Mx.compose(P, Qn, S.set(1, 1, 1)); conf.setMatrixAt(i, Mx);
    }
    conf.instanceMatrix.needsUpdate = true;
    scene.updateMatrixWorld(true);
    camera(t);
  }
  const samples = t => (t >= T.ping ? 12 : 6);
  const bloom = t => (t >= T.ping ? 0.35 : 0.25);
  return { scene, cam, update, samples, bloom };
}

// ============ 自前の文字：せりふの帯と赤いバツ ============
const SPEAKER = { host: ['出題者', '#d62839'], you: ['解答者', '#2f9e44'] };
function createOverlay() {
  const root = document.getElementById('ui');
  const band = document.createElement('div'); band.className = 't';
  band.style.cssText = 'left:60px;top:1530px;width:960px;box-sizing:border-box;white-space:normal;text-align:left;font-size:64px;line-height:1.2;background:rgba(16,22,48,0.92);border:6px solid #fff;border-radius:26px;padding:38px 36px 24px;-webkit-text-stroke:0;opacity:0;will-change:transform;transform-origin:50% 0;';
  const name = document.createElement('div');
  name.style.cssText = 'position:absolute;left:30px;top:-40px;font-size:50px;padding:2px 30px 8px;border-radius:999px;border:5px solid #fff;';
  const txt = document.createElement('span');
  band.appendChild(name); band.appendChild(txt); root.appendChild(band);
  const x = document.createElement('div'); x.className = 't';
  x.textContent = '×';
  x.style.cssText = 'left:540px;top:820px;font-size:760px;line-height:1;color:#ff2a2a;-webkit-text-stroke:24px #fff;opacity:0;transform:translate(-50%,-50%);';
  root.appendChild(x);
  return t => {
    let l = null; for (const c of TL.LINES) if (t >= c[0] && t < TL.lineEnd(c)) l = c;
    band.style.opacity = l ? 1 : 0;
    if (l) {
      const [nm, col] = SPEAKER[l[1]];
      name.textContent = nm; name.style.background = col; txt.textContent = l[2];
      band.style.transform = `scale(${1 + 0.06 * Math.exp(-(t - l[0]) * 14)})`;
    }
    const b = TL.BUZZ.find(b => t >= b && t < b + 0.65);
    x.style.opacity = b === undefined ? 0 : 1 - sstep(0.5, 0.65, t - b);
    if (b !== undefined) x.style.transform = `translate(-50%,-50%) scale(${1 + 0.5 * Math.exp(-(t - b) * 14)})`;
  };
}

export default function ({ ui }) {
  const stage = createStage(), studio = buildStudio(stage), overlay = createOverlay();
  function frame(t) {
    stage.draw(studio, t, FPS);
    ui.title(t, '絶対に<b>正解できない</b><br>クイズ', { to: T.title });
    ui.header(t, '絶対に正解できないクイズ', { from: T.header });
    overlay(t);
    ui.flash(t, T.ping, { pre: 0.03, post: 0.25 });
    ui.fade(t, TL.DUR, 0.2);
  }
  return { frame };
}
