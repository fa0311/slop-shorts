// 025 危険なエンジニア4選
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 作りは 014（番号・名前・説明文・独り言を自前の文字で出す）に合わせた。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, bump, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '危険なエンジニア4選', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT } = TL;
const SANS = '"Noto Sans CJK JP"';

// 発光する材質（光る物は MeshBasicMaterial の色を明るくして bloom に拾わせる）
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });
const box = (w, h, d, mat, x, y, z, parent, shadow = true) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, shadow); m.position.set(x, y, z); parent.add(m); return m; };

// ============ 共通の小道具 ============
// 机：天板の上面が y=top。脚4本
function makeDesk(w, d, top, col, legCol = 0x6b6f78) {
  const g = new THREE.Group();
  box(w, 0.1, d, M(col, { roughness: 0.6 }), 0, top - 0.05, 0, g);
  const lm = M(legCol, { metalness: 0.5, roughness: 0.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.08, top - 0.1, 0.08, lm, sx * (w / 2 - 0.1), (top - 0.1) / 2, sz * (d / 2 - 0.1), g);
  return g;
}
// 液晶モニター：黒い枠＋画面＋台。画面の材質を返す。足元が原点、画面は +z 向き
function makeMonitor(screenMat, w = 1.3, h = 0.8) {
  const g = new THREE.Group(), dark = M(0x1b1d22, { roughness: 0.4 });
  box(w + 0.08, h + 0.08, 0.06, dark, 0, 0.35 + h / 2, 0, g);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat); scr.position.set(0, 0.35 + h / 2, 0.031); g.add(scr);
  box(0.08, 0.35, 0.06, dark, 0, 0.175, -0.04, g);
  box(0.5, 0.03, 0.35, dark, 0, 0.015, 0, g);
  return { g, scr };
}
// 腕組み（腕を前へ上げて内側へ寄せる）
function crossArms(f, up = -1.25, inward = 0.95) {
  f.armR.rotation.set(up, 0, -inward); f.armL.rotation.set(up - 0.12, 0, inward);
}

// ============ 題名：暗い部屋と光るモニターの前の人影 ============
function buildTitle(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x141a2a);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.1, sun: 0.3, env: 0.05 });
  const desk = makeDesk(3.0, 1.2, 1.35, 0x2a2f3a); scene.add(desk);
  const mon = makeMonitor(glowM(0x7fb6ff, 1.3)); mon.g.position.set(0, 1.35, 0.2); mon.g.rotation.y = Math.PI; scene.add(mon.g);
  const hero = makeFigure({ shirt: 0x222222 }); hero.g.position.set(0, 0, 1.2); hero.g.rotation.y = Math.PI; scene.add(hero.g);
  const black = new THREE.MeshBasicMaterial({ color: 0x05070c });
  hero.g.traverse(o => { if (o.isMesh) o.material = black; });
  const glow = new THREE.PointLight(0x7fb6ff, 6, 8); glow.position.set(0, 2.0, 0.6); scene.add(glow);
  function update(t) { cam.position.set(0, 3.4, 9 - 0.3 * t / CUT.s1); cam.lookAt(0, 2.0, 0); }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.5 };
}

// ============ ①金曜の夕方にデプロイする人 ============
// 夕焼けの窓（canvas）：空のグラデーション、沈む太陽、ビルの影
const sunsetTex = () => canvasTex(1024, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff7a3d'); gr.addColorStop(0.6, '#ffb36b'); gr.addColorStop(1, '#ffe08a');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(w * 0.62, h * 0.7, 70, 0, TAU); g.fill();
  const r = rng(251); g.fillStyle = '#7a3b2e';
  for (let x = 0; x < w;) { const bw = 50 + 70 * r(), bh = 80 + 200 * r(); g.fillRect(x, h - bh, bw - 6, bh); x += bw; }
  g.fillStyle = '#ffd27a';
  for (let i = 0; i < 40; i++) g.fillRect(r() * w, h - 40 - 120 * r(), 8, 10);
});
const clockTex = () => canvasTex(512, 192, (g, w, h) => {
  g.fillStyle = '#0d0d0d'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ff9a3c'; g.font = `bold 150px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('17:58', w / 2, h / 2 + 8);
});
function buildFriday(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xffb36b);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.6, pos: [4, 10, 9], range: 7, env: 0.3 });
  const warm = new THREE.PointLight(0xff9a50, 18, 16); warm.position.set(0, 4.5, -3.0); scene.add(warm);
  const alarm = new THREE.PointLight(0xff2020, 0, 12); alarm.position.set(0, 4, 2); scene.add(alarm);
  // 床と奥の壁、夕焼けの窓、時計
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x8b8f99, { roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(16, 10), M(0xe9d2b8, { roughness: 0.9 }), false); wall.position.set(0, 5, -4.5); scene.add(wall);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), new THREE.MeshBasicMaterial({ map: sunsetTex(), color: new THREE.Color(1.1, 1.1, 1.1) })); win.position.set(-0.9, 4.3, -4.48); scene.add(win);
  const frameM = M(0xffffff, { roughness: 0.5 });
  box(4.7, 0.15, 0.1, frameM, -0.9, 5.9, -4.45, scene); box(4.7, 0.15, 0.1, frameM, -0.9, 2.7, -4.45, scene);
  for (const x of [-3.1, -0.9, 1.3]) box(0.15, 3.35, 0.1, frameM, x, 4.3, -4.45, scene);
  const clockBox = box(1.7, 0.7, 0.1, M(0x222222), 2.9, 4.9, -4.45, scene);
  const clk = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.58), new THREE.MeshBasicMaterial({ map: clockTex(), color: new THREE.Color(1.3, 1.3, 1.3) })); clk.position.set(2.9, 4.9, -4.39); scene.add(clk);
  void clockBox;
  // 机、モニター、赤いボタン
  scene.add(makeDesk(3.4, 1.4, 1.35, 0xc9a27a));
  const scrM = glowM(0x7fb6ff, 1.2);
  const mon = makeMonitor(scrM); mon.g.position.set(-1.0, 1.35, -0.1); mon.g.rotation.y = 0.45; scene.add(mon.g);
  const btn = new THREE.Group(); btn.position.set(0.55, 1.35, 0.05); scene.add(btn);
  box(0.8, 0.22, 0.8, M(0xf5b301, { roughness: 0.4 }), 0, 0.11, 0, btn);
  box(0.62, 0.03, 0.62, M(0x111111), 0, 0.235, 0, btn);
  const dome = mesh(new THREE.SphereGeometry(0.26, 32, 16, 0, TAU, 0, Math.PI / 2), M(0xe5484d, { roughness: 0.25 })); dome.position.y = 0.25; btn.add(dome);
  // 主人公（机の向こうに座る、手前向き）
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(0, 0, -0.95); scene.add(hero.g);
  // 同僚2人（立って、両腕で×を作り、首を振る）
  const mates = [[-2.5, 0x22b573], [2.5, 0xff8a00]].map(([x, c]) => { const f = makeFigure({ shirt: c, standing: true }); f.g.position.set(x, 0, -2.2); f.g.rotation.y = -x * 0.1; scene.add(f.g); return f; });
  function update(t) {
    // 腕がボタンへ伸び、押す
    const reach = sstep(TL.REACH[0], TL.REACH[1] - 0.25, t), push = bump(t, TL.PRESS + 0.05, 0.18) + (t > TL.PRESS + 0.05 ? 0.6 : 0);
    hero.armR.rotation.set(-0.35 - 1.35 * reach + 0.25 * Math.min(1, push), 0, -0.1 * reach);
    hero.armL.rotation.set(-0.3, 0, -0.15);
    hero.inner.rotation.x = 0.18 * reach;
    hero.head.rotation.x = 0.25 * reach;
    hero.mouth.scale.set(1.3, 0.5 + 0.8 * sstep(TL.PRESS, TL.PRESS + 0.2, t), 0.4);
    dome.scale.set(1, t > TL.PRESS ? 0.3 : 1, 1);
    // 同僚：×と首振り。押したあとは両手を上げる
    const nope = sstep(TL.NOPE - 0.2, TL.NOPE + 0.2, t), after = sstep(TL.PRESS, TL.PRESS + 0.25, t);
    mates.forEach((f, i) => {
      // ×：肩の軸を顔の前へ出し、腕を体の正面の面で内側へ振り上げて交差させる
      const x = nope * (1 - after), len = lerp(1, 1.3, x);
      f.armR.scale.y = len; f.armL.scale.y = len;
      f.armR.position.z = 0.62 * x; f.armL.position.z = 0.66 * x;
      f.armR.rotation.set(lerp(-0.1, -2.9, after), 0, lerp(-2.25 * nope, 0.35, after));
      f.armL.rotation.set(lerp(-0.1, -2.9, after), 0, lerp(2.25 * nope, -0.35, after));
      f.head.rotation.y = nope * (1 - after) * 0.45 * Math.sin(TAU * TL.SHAKE_HZ * (t - TL.NOPE) + i * 1.3);
      const sur = 1 + 0.6 * after; f.eyes.forEach(e => e.scale.setScalar(sur)); f.mouth.scale.set(1, 0.5 + 1.5 * after, 0.4);
    });
    // 押したあと、モニターと部屋が赤く点滅
    const on = t > TL.PRESS && Math.floor((t - TL.PRESS) * TL.BLINK_HZ * 2) % 2 === 0;
    scrM.color.setHex(t > TL.PRESS ? (on ? 0xff2a2a : 0x550000) : 0x7fb6ff).multiplyScalar(1.3);
    alarm.intensity = on ? 40 : 0;
    // カメラ。押したあとは画面のゆれ 0.06
    const sh = t > TL.PRESS ? 0.06 : 0;
    cam.position.set(0.3 + sh * Math.sin(t * 53), 3.6 + sh * Math.sin(t * 67 + 1), 9.6);
    cam.lookAt(-0.05, 2.9, -1.0);
  }
  return { scene, cam, update, samples: t => (t > TL.PRESS ? 8 : 4), bloom: () => 0.35 };
}

// ============ ②「動いてるから触るな」と言う人 ============
const signTex = () => canvasTex(512, 360, (g, w, h) => {
  g.fillStyle = '#fff6c8'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, h - 30, w, 30);
  g.fillStyle = '#d7263d'; g.font = `bold 120px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('さわるな', w / 2, h / 2);
});
function buildOldPC(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf4f4f2);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.55, sun: 1.3, pos: [4, 12, 8], range: 6 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xf4f4f2, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const pc = new THREE.Group(); pc.position.set(-0.9, 0, 0); pc.rotation.y = 0.18; scene.add(pc);
  box(2.0, 0.9, 1.7, M(0xffffff, { roughness: 0.6 }), 0, 0.45, 0, pc);              // 白い低い台
  const beige = M(0xd8ccae, { roughness: 0.75 }), beigeD = M(0xc4b796, { roughness: 0.8 });
  box(1.8, 0.5, 1.5, beige, 0, 1.15, 0, pc);                                           // 横置きの本体
  box(0.7, 0.05, 0.02, M(0x333333), -0.35, 1.2, 0.76, pc, false);                       // フロッピーの溝
  const pw = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 16), M(0x3dff6a, { emissive: 0x3dff6a, emissiveIntensity: 0.8 }), false); pw.rotation.x = Math.PI / 2; pw.position.set(0.65, 1.15, 0.76); pc.add(pw);
  // ブラウン管モニター：前の枠＋奥へすぼまる箱
  box(1.5, 1.3, 0.9, beige, 0, 2.05, 0.2, pc);
  box(1.1, 0.95, 0.6, beigeD, 0, 2.05, -0.5, pc);
  const crt = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.9), M(0x4a5a4a, { roughness: 0.15, metalness: 0.2 })); crt.position.set(0, 2.08, 0.651); pc.add(crt);
  // 貼り紙「さわるな」（画面の右下にかけて、8度傾ける）
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.67), M(0xffffff, { map: signTex(), roughness: 0.9 })); sign.position.set(0.12, 1.95, 0.66); sign.rotation.z = -0.14; pc.add(sign);
  // ホコリ：上面に平たい粒、くすんだ板
  const r = rng(25), dustM = M(0x9a958a, { roughness: 1 });
  const dust = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.01, 6), dustM, 160); pc.add(dust);
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S = V3();
  for (let i = 0; i < 160; i++) {
    const top = i % 2 === 0; // 半分はモニターの上、半分は本体の上
    if (top) P.set((r() - 0.5) * 1.4, 2.705, -0.25 + (r() - 0.5) * 1.3); else P.set((r() - 0.5) * 1.7, 1.405, 0.65 + (r() - 0.5) * 0.15);
    const s = 0.015 + 0.03 * r(); S.set(s, 1, s); Mx.compose(P, Q, S); dust.setMatrixAt(i, Mx);
  }
  const film = new THREE.MeshBasicMaterial({ color: 0x8a8578, transparent: true, opacity: 0.25, depthWrite: false });
  const f1 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), film); f1.rotation.x = -Math.PI / 2; f1.position.set(0, 2.703, -0.15); pc.add(f1);
  // くもの巣のような細い糸（モニターの角）
  const web = M(0xbdb8ad, { roughness: 1 });
  for (let i = 0; i < 4; i++) { const c = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.5, 4), web, false); c.position.set(-0.62 + i * 0.03, 2.55, 0.66); c.rotation.z = 0.6 + i * 0.25; pc.add(c); }
  // 腕を組んで立つ人
  const man = makeFigure({ shirt: 0x6b7a99, standing: true }); man.g.position.set(1.35, 0, 0.5); man.g.rotation.y = -0.25; scene.add(man.g);
  crossArms(man);
  man.eyes.forEach(e => e.scale.set(1, 0.45, 1)); man.mouth.scale.set(1.4, 0.25, 0.4);
  function update(t) {
    const k = TL.CAM2_PUSH * sstep(CUT.s2, CUT.s3, t), p = V3(0.1, 3.4, 11.5), look = V3(0.15, 1.8, 0);
    cam.position.copy(p).lerp(look, k); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.15 };
}

// ============ ③コメントに本音を書く人 ============
const CODE_ROWS = 16;
function drawCode(g, w, h, n) {
  g.fillStyle = '#0d1420'; g.fillRect(0, 0, w, h);
  const r = rng(31), rowH = h / (CODE_ROWS + 1);
  // 緑のコメントは 4・9・14 行目に入る
  const cRows = [4, 9, 14];
  for (let i = 0; i < CODE_ROWS; i++) {
    const y = rowH * (i + 0.7), ind = Math.floor(r() * 4) * 26, len = 80 + r() * 260;
    const ci = cRows.indexOf(i);
    if (ci >= 0) { if (ci < n) { g.fillStyle = '#7ee787'; g.fillRect(24 + ind, y, 200 + ci * 40, 12); } continue; }
    g.fillStyle = '#5b6270'; g.fillRect(24 + ind, y, len, 10);
    if (r() < 0.4) { g.fillStyle = '#8b93a3'; g.fillRect(24 + ind + len + 14, y, 40 + r() * 80, 10); }
  }
}
function buildNight(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x04060c);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.04, sun: 0.08, env: 0.02 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x2a2e38, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 消灯した机（3列×3行）。手前中央だけ光るモニター
  const offM = M(0x0a0b0e, { roughness: 0.3 });
  for (const z of [-0.6, -3.6, -6.6]) for (const x of [-3.6, 0, 3.6]) {
    const d = makeDesk(3.2, 1.3, 1.35, 0x3a3f4a); d.position.set(x, 0, z); scene.add(d);
    if (x === 0 && z === -0.6) continue;
    const m = makeMonitor(offM); m.g.position.set(x, 1.35, z - 0.1); scene.add(m.g);
    const ch = makeFigure({ shirt: 0x000000 }).stool; ch.position.set(x, 0, z + 1.1); scene.add(ch);
  }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const scrM = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.25, 1.25, 1.25) });
  const mon = makeMonitor(scrM, 1.4, 0.85); mon.g.position.set(0, 1.35, -0.7); scene.add(mon.g);
  const glow = new THREE.PointLight(0x9fc4ff, 4, 7, 1.6); glow.position.set(0, 2.1, -0.4); scene.add(glow);
  // 猫背の後ろ姿
  const man = makeFigure({ shirt: 0x4a4f5c }); man.g.position.set(-0.45, 0, 0.5); man.g.rotation.y = Math.PI - 0.15; scene.add(man.g);
  man.inner.rotation.x = 0.35; man.head.rotation.x = 0.3;
  man.armR.rotation.set(-1.0, 0, 0.1); man.armL.rotation.set(-1.0, 0, -0.1);
  let drawn = -1;
  function update(t) {
    const n = TL.MONO.filter(m => t >= m[0]).length;
    if (n !== drawn) { drawCode(cv.getContext('2d'), cv.width, cv.height, n); tex.needsUpdate = true; drawn = n; }
    const k = sstep(CUT.s3, CUT.s4, t), p = V3(2.8, 4.3, 6.4), look = V3(-0.1, 1.9, -0.7), dir = look.clone().sub(p).normalize();
    cam.position.copy(p).addScaledVector(dir, TL.CAM3_PUSH * k); cam.lookAt(look);
  }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.45 };
}

// ============ ④（紹介の前に落ちる） ============
function buildFourth(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fd3ff);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const table = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.15, 64), M(0xffffff, { roughness: 0.4 })); table.position.y = 1.0 - 0.075; scene.add(table);
  const stem = mesh(new THREE.CylinderGeometry(0.25, 0.4, 0.85, 32), M(0xdde3ea)); stem.position.y = 0.425; scene.add(stem);
  function update(t) { table.rotation.y = TAU * t / TL.TABLE_PERIOD; cam.position.set(0, 3.0, 8); cam.lookAt(0, 1.5, 0); }
  return { scene, cam, update, samples: () => 1, bloom: () => 0.2 };
}

// ============ 落ちたあとの真っ黒 ============
function buildBlack() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 10);
  return { scene, cam, update() {}, samples: () => 1, bloom: () => 0 };
}

// ============ 自分で出す文字（番号・名前・説明文・独り言・接続エラーの札） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  // ①の赤い点滅の膜は、文字より下に置く
  const red = document.createElement('div'); red.style.cssText = 'position:absolute;inset:0;background:#ff1a1a;opacity:0;'; root.insertBefore(red, root.firstChild);
  const base = 'opacity:0;left:540px;will-change:transform;';
  const num = mk(base + 'top:205px;font-size:64px;background:#e5484d;padding:2px 34px 8px;border-radius:999px;border:8px solid #000;-webkit-text-stroke:0;');
  const name = mk(base + 'top:345px;-webkit-text-stroke:10px #000;');
  const desc = mk(base + 'top:1420px;-webkit-text-stroke:8px #000;');
  const mono = TL.MONO.map((_, i) => mk(base + `top:${1380 + 96 * i}px;font-size:56px;font-weight:700;color:#7ee787;-webkit-text-stroke:6px #000;line-height:1;`));
  // 接続エラーの札（003 の着信の画面と同じ作り）
  const card = mk(base + `top:960px;width:760px;height:240px;box-sizing:border-box;background:#1f2937;border:4px solid #fff;border-radius:40px;-webkit-text-stroke:0;font-size:72px;color:#f85149;line-height:232px;transform:translate(-50%,-50%);`);
  card.textContent = '接続できません';
  return function draw(t) {
    const blink = t > TL.PRESS && t < CUT.s2 && Math.floor((t - TL.PRESS) * TL.BLINK_HZ * 2) % 2 === 0;
    red.style.opacity = blink ? 0.35 : 0;
    const n = pick(TL.NUMS, t);
    num.style.opacity = n ? 1 : 0; if (n) { num.textContent = n[2]; num.style.transform = 'translate(-50%,-50%)'; }
    const nm = pick(TL.NAMES, t);
    name.style.opacity = nm ? 1 : 0;
    if (nm) { name.innerHTML = nm[2]; name.style.fontSize = nm[3] + 'px'; name.style.transform = `translate(-50%,-50%) scale(${lerp(1.3, 1, clamp((t - nm[0]) / 0.15))})`; }
    const d = pick(TL.DESCS, t);
    desc.style.opacity = d ? 1 : 0; if (d) { desc.textContent = d[2]; desc.style.fontSize = d[3] + 'px'; desc.style.transform = 'translate(-50%,-50%)'; }
    TL.MONO.forEach(([a, b, s], i) => {
      const e = mono[i], on = t >= a && t < b;
      e.style.opacity = on ? clamp((t - a) / 0.4) : 0; e.textContent = s; e.style.transform = 'translate(-50%,-50%)';
    });
    card.style.opacity = t >= CUT.crash && t < CUT.end ? 1 : 0;
  };
}

export default function ({ ui }) {
  const stage = createStage();
  const title = buildTitle(stage), friday = buildFriday(stage), oldpc = buildOldPC(stage), night = buildNight(stage), fourth = buildFourth(stage), black = buildBlack();
  const scenes = t => (t < CUT.s1 ? title : t < CUT.s2 ? friday : t < CUT.s3 ? oldpc : t < CUT.s4 ? night : t < CUT.crash ? fourth : black);
  const text = createText();
  // 縁取りの角の描き残しを防ぐため、ui の文字も別の層にする（014 の NOTES.md）
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(scenes(t), t, FPS);
    ui.title(t, '危険な<br><b>エンジニア</b><br>4選', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '危険なエンジニア4選', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
  }
  return { frame };
}
