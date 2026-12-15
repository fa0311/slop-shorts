// 042 vim から出られない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 画面の上半分にモニターの中身を大きく別枠で映す（主カメラに付けた板に canvas を貼る）。部屋は下にずらして描く。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp, bump } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

export const meta = { title: 'vimから出られない', duration: TL.DUR, fps: TL.FPS };
const { FPS, DUR, T } = TL;
const FONT = '"Noto Sans CJK JP"', MONO = '"DejaVu Sans Mono", "Noto Sans CJK JP"';

// 別枠の位置（px）と部屋の中心
const PX = 30, PY = 470, PW = 1020, PH = 540;
const OFF = 395; // 部屋の絵を下へずらす量（px）。部屋は 1010〜1700px に入る

// ============ モニターの中身 ============
const GREEN = '#3dff6a', TILDE = '#2f8f4a';
const FILL = 'exitexitquitquit helpたすけて';
const ROWS = 8, LH = 56, TOP = 46, LEFT = 26, INNER = PW - 2 * LEFT;

function bufText(t) {
  let s = '';
  for (const [tk, , ch] of TL.KEYS) if (ch && t >= tk) s += ch;
  if (t >= T.age0) { const k = clamp((t - T.age0) / (T.age1 - T.age0 - 0.3)); const n = Math.floor(k * 330); s += ' '; for (let i = 0; i < n; i++) s += FILL[i % FILL.length]; }
  return s;
}
function wrap(g, s) {
  const rows = []; let cur = '', w = 0;
  for (const ch of s) { const cw = g.measureText(ch).width; if (w + cw > INNER - 10) { rows.push(cur); cur = ''; w = 0; } cur += ch; w += cw; }
  rows.push(cur); return rows;
}
const lastKey = t => { let k = null; for (const x of TL.KEYS) if (t >= x[0]) k = x; return k; };

function drawPanel(g, t) {
  const W2 = PW, H2 = PH;
  g.clearRect(0, 0, W2, H2);
  g.fillStyle = '#5a6070'; g.beginPath(); g.roundRect(0, 0, W2, H2, 22); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.roundRect(8, 8, W2 - 16, H2 - 16, 16); g.fill();
  g.textBaseline = 'middle'; g.textAlign = 'left';
  const off = (t >= T.off && t < T.on);
  if (off) {
    const gr = g.createLinearGradient(0, 0, W2, H2); gr.addColorStop(0, 'rgba(255,255,255,0.06)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(8, 8, W2 - 16, H2 - 16);
    return;
  }
  const blink = Math.floor(t * 2.5) % 2 === 0;
  if (t >= T.shell && t < T.vim2) {
    // ふつうの端末
    g.fillStyle = '#0c0c0c'; g.fillRect(8, 8, W2 - 16, H2 - 16);
    g.font = `bold 54px ${MONO}`;
    const n = t < T.git0 ? 0 : Math.min(TL.GIT.length, Math.floor((t - T.git0) / ((T.git1 - T.git0) / TL.GIT.length)) + 1);
    const s = '$ ' + TL.GIT.slice(0, n);
    g.fillStyle = '#e6e6e6'; g.fillText(s, LEFT, TOP + 10);
    if (blink || n > 0) { g.fillStyle = '#e6e6e6'; g.fillRect(LEFT + g.measureText(s).width + 4, TOP + 10 - 30, 30, 60); }
    return;
  }
  // vim
  g.font = `bold 50px ${MONO}`;
  const buf = t >= T.vim2 ? '' : bufText(t);
  const rows = wrap(g, buf).slice(0, ROWS);
  for (let i = 0; i < ROWS; i++) {
    const y = TOP + i * LH;
    if (i < rows.length) { g.fillStyle = GREEN; g.fillText(rows[i], LEFT, y); }
    else { g.fillStyle = TILDE; g.fillText('~', LEFT, y); }
  }
  // カーソル
  if (blink && t < TL.QKEYS[0][0]) {
    const r = rows.length - 1, last = rows[r] || '';
    g.fillStyle = GREEN; g.fillRect(LEFT + g.measureText(last).width + 2, TOP + r * LH - 27, 28, 54);
  }
  // いちばん下の行
  const by = H2 - 44;
  let status = '';
  if (t >= TL.QKEYS[0][0] && t < T.vim2) status = TL.QKEYS.filter(q => t >= q[0]).map(q => q[1]).join('');
  else if (t >= T.ctrlc && t < T.vim2) status = 'Type :qa and press <Enter> to exit';
  else if (t >= 2.3 && t < T.ctrlc) status = '-- INSERT --';
  g.font = `bold ${status.startsWith(':') ? 60 : 46}px ${MONO}`; g.fillStyle = status.startsWith(':') ? GREEN : '#f2f2f2';
  g.fillText(status, LEFT, by);
  if (status.startsWith(':') && blink) { g.fillStyle = GREEN; g.fillRect(LEFT + g.measureText(status).width + 2, by - 30, 30, 60); }
  // 押したキーの札（右上）
  const k = lastKey(t);
  if (k && !k[2] && t - k[0] < 0.45 && t < T.vim2 && !(k[1].length === 1)) {
    g.font = `bold 52px ${FONT}`; const w = g.measureText(k[1]).width + 50, s = pop(t - k[0]);
    g.save(); g.translate(W2 - 60 - w / 2, 70); g.scale(s, s);
    g.fillStyle = '#f2f2f2'; g.beginPath(); g.roundRect(-w / 2, -40, w, 80, 14); g.fill();
    g.fillStyle = '#111'; g.textAlign = 'center'; g.fillText(k[1], 0, 3); g.restore(); g.textAlign = 'left';
  }
  // :q! の1文字を大きく
  for (const [tq, ch] of TL.QKEYS) {
    const tau = t - tq; if (tau < 0 || tau > 0.5) continue;
    const a = 1 - sstep(0.35, 0.5, tau), s = pop(tau);
    g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(0,0,0,0.88)'; g.fillRect(8, 8, W2 - 16, H2 - 16);
    g.translate(W2 / 2, H2 / 2 - 20); g.scale(s, s); g.font = `bold 380px ${MONO}`; g.textAlign = 'center';
    g.lineWidth = 16; g.strokeStyle = '#000'; g.strokeText(ch, 0, 0); g.fillStyle = GREEN; g.fillText(ch, 0, 0); g.restore();
  }
}

// ============ 部屋 ============
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#b07a4a'; g.fillRect(0, 0, w, h);
  const r = rng(16);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,55,25,${0.1 + 0.2 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y); g.stroke(); }
});
const cupTex = () => canvasTex(256, 128, (g, w, h) => {
  g.fillStyle = '#fbfbf6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#d7263d'; g.fillRect(0, h * 0.3, w, h * 0.34);
  g.fillStyle = '#ffd23f'; g.fillRect(0, h * 0.3, w, 6); g.fillRect(0, h * 0.64 - 6, w, 6);
});
const coverTex = () => canvasTex(360, 480, (g, w, h) => {
  g.fillStyle = '#1f7a3a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0d3d1b'; g.fillRect(0, 0, 26, h);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold 130px ${MONO}`; g.fillText('vim', w / 2 + 10, h * 0.36);
  g.font = `bold 84px ${FONT}`; g.fillText('入門', w / 2 + 10, h * 0.66);
});

function makeMonitor(body, tex) {
  const g = new THREE.Group();
  const dark = M(body, { roughness: 0.35, metalness: 0.2 });
  g.add(mesh(new RoundedBoxGeometry(3.0, 1.75, 0.14, 3, 0.05), dark));
  const back = mesh(new RoundedBoxGeometry(1.7, 1.0, 0.26, 3, 0.1), dark); back.position.z = -0.13; g.add(back);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.84, 1.5), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(0, 0.04, 0.071); g.add(scr);
  const metal = M(body === 0x15171c ? 0x2a2d33 : 0xc9ccd2, { metalness: 0.6, roughness: 0.3 });
  const neck = mesh(new THREE.BoxGeometry(0.26, 0.6, 0.12), metal); neck.position.set(0, -1.1, -0.2); g.add(neck);
  const base = mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 32), metal); base.position.set(0, -1.37, -0.2); g.add(base);
  const btn = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), M(0x444444)); btn.rotation.x = Math.PI / 2; btn.position.set(1.32, -0.8, 0.08); g.add(btn);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0x3dff6a })); led.position.set(1.18, -0.8, 0.08); g.add(led);
  return { g, led, btn };
}

function addHair(fig, color) {
  const hair = mesh(new THREE.SphereGeometry(0.58, 32, 16, 0, TAU, 0, Math.PI * 0.55), M(color, { roughness: 0.8 }));
  hair.rotation.x = -0.45; hair.position.y = 0.02; fig.head.add(hair); return hair;
}

function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2233);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200);
  cam.setViewOffset(W, H, 0, -OFF, W, H); scene.add(cam);
  lights(scene, stage, { amb: 0.55, sun: 1.35, pos: [5, 10, 9], range: 7 });
  const floor = mesh(new THREE.PlaneGeometry(40, 30), M(0x4a4038), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  // 奥の壁（窓の穴あき）
  const WZ = -1.7, wallM = M(0x3a4566, { roughness: 0.9 });
  const wx0 = -3.6, wx1 = -2.1, wy0 = 2.3, wy1 = 4.4;
  const wb = (x0, x1, y0, y1) => { const b = mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.2), wallM, false); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, WZ); scene.add(b); };
  wb(-20, wx0, 0, 14); wb(wx1, 20, 0, 14); wb(wx0, wx1, 0, wy0); wb(wx0, wx1, wy1, 14);
  const frameM = M(0xe8e2d6);
  for (const [w, h, x, y] of [[wx1 - wx0 + 0.2, 0.12, (wx0 + wx1) / 2, wy0], [wx1 - wx0 + 0.2, 0.12, (wx0 + wx1) / 2, wy1], [0.12, wy1 - wy0, wx0, (wy0 + wy1) / 2], [0.12, wy1 - wy0, wx1, (wy0 + wy1) / 2], [0.08, wy1 - wy0, (wx0 + wx1) / 2, (wy0 + wy1) / 2]]) {
    const f = mesh(new THREE.BoxGeometry(w, h, 0.26), frameM, false); f.position.set(x, y, WZ + 0.02); scene.add(f);
  }
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), new THREE.MeshBasicMaterial({ map: canvasTex(64, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5fa8ff'); gr.addColorStop(0.55, '#bfe0ff'); gr.addColorStop(0.56, '#5f9e4a'); gr.addColorStop(1, '#3f7a33'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }) }));
  sky.position.set(-3, 3.4, -9); scene.add(sky);
  // 机（天板の上面 y=1.5）
  const DX0 = -2.6, DX1 = 2.0, deskM = M(0xffffff, { map: woodTex(), roughness: 0.5 });
  const top = mesh(new THREE.BoxGeometry(DX1 - DX0, 0.12, 2.0), deskM); top.position.set((DX0 + DX1) / 2, 1.44, 0); scene.add(top);
  for (const x of [DX0 + 0.1, DX1 - 0.1]) for (const z of [-0.85, 0.85]) { const l = mesh(new THREE.BoxGeometry(0.1, 1.38, 0.1), M(0x3a3d42)); l.position.set(x, 0.69, z); scene.add(l); }
  // モニター（古い黒・新しい白）。中身の canvas は別枠と同じ物
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const MON = V3(-0.4, 2.95, -0.1), MROT = 0.95;
  const mon = makeMonitor(0x15171c, tex); mon.g.position.copy(MON); mon.g.rotation.y = MROT; scene.add(mon.g);
  const mon2 = makeMonitor(0xe9eaee, tex); mon2.g.position.copy(MON); mon2.g.rotation.y = MROT; scene.add(mon2.g);
  const glow = new THREE.PointLight(0x7dffa0, 2.5, 6, 2); glow.position.set(0.6, 3.0, 0.6); scene.add(glow);
  // キーボード
  const KB = V3(1.25, 1.53, 0.1);
  const kb = mesh(new RoundedBoxGeometry(0.55, 0.06, 1.5, 2, 0.02), M(0x2a2d33)); kb.position.copy(KB); scene.add(kb);
  const keyM = M(0xd8dbe0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 11; c++) { const k = mesh(new THREE.BoxGeometry(0.1, 0.04, 0.1), keyM, false); k.position.set(KB.x - 0.2 + r * 0.13, 1.575, KB.z - 0.65 + c * 0.13); scene.add(k); }
  // カップ麺の空（3つの山）
  const cupGeo = new THREE.CylinderGeometry(0.21, 0.15, 0.3, 24), cupM = M(0xffffff, { map: cupTex(), roughness: 0.6 });
  const STACKS = [[-2.15, 0.55], [-1.7, -0.55], [0.75, -0.65]];
  const cupMs = [];
  for (let i = 0; i < TL.CUPS; i++) {
    const [x, z] = STACKS[i % 3], h = Math.floor(i / 3), c = mesh(cupGeo, cupM);
    c.position.set(x + 0.03 * Math.sin(i * 2.1), 1.65 + h * 0.31, z); c.rotation.y = i; scene.add(c); cupMs.push(c);
  }
  // 人物（机の右端に座り、左＝モニターのほうを向く）
  const FX = 2.75, FZ = 0.1, FACE = -Math.PI / 2;
  const hero = makeFigure({ shirt: 0x2f7df6 }); hero.g.position.set(FX, 0, FZ); hero.g.rotation.y = FACE; scene.add(hero.g);
  hero.stool.children[0].material.color.setHex(0x333333);
  const hair = addHair(hero, 0x2a2a2a);
  const beardM = M(0xf2f2f2, { roughness: 0.9 });
  const beard = mesh(new THREE.SphereGeometry(0.28, 24, 16), beardM); beard.position.set(0, -0.52, 0.3); hero.head.add(beard);
  const must = mesh(new THREE.CapsuleGeometry(0.06, 0.3, 4, 8), beardM); must.rotation.z = Math.PI / 2; must.position.set(0, -0.1, 0.5); hero.head.add(must);
  // 本
  const book = new THREE.Group(); book.position.set(0, 2.0, 0.85); book.rotation.x = -0.25; hero.inner.add(book);
  const cover = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshStandardMaterial({ map: coverTex(), roughness: 0.6 })); cover.position.z = 0.081; book.add(cover);
  book.add(mesh(new THREE.BoxGeometry(0.9, 1.2, 0.16), M(0x1f7a3a)));
  const pages = mesh(new THREE.BoxGeometry(0.86, 1.16, 0.14), M(0xfbfbf0)); pages.position.x = 0.03; book.add(pages);
  const flipG = new THREE.Group(); flipG.position.set(-0.45, 0, -0.09); book.add(flipG);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.14), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide })); sheet.position.x = 0.43; flipG.add(sheet);

  // 別枠（主カメラの前の板）
  const D = 1, hh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * D, hw = hh * W / H;
  const yAt = px => hh * (1 - 2 * (px - OFF) / H);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2 * hw * PW / W, yAt(PY) - yAt(PY + PH)), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  panel.position.set(0, (yAt(PY) + yAt(PY + PH)) / 2, -D); panel.renderOrder = 10; cam.add(panel);

  let key = '';
  const drawTex = t => { const k = String(Math.round(t * FPS * 2)); if (k === key) return; key = k; drawPanel(cv.getContext('2d'), t); tex.needsUpdate = true; };
  const keyHit = t => Math.max(0, ...TL.KEYS.map(k => bump(t, k[0] + 0.03, 0.05)));
  const P = V3();
  function update(t) {
    drawTex(t);
    const off = t >= T.off && t < T.on;
    // モニター：投げる前は黒、newpc から白
    const isNew = t >= T.newpc;
    mon.g.scale.setScalar(isNew ? 0.0001 : 1); mon2.g.scale.setScalar(isNew ? 1 : 0.0001);
    mon.led.material.color.setHex(off ? 0x331111 : 0x3dff6a);
    glow.intensity = off || (t >= T.release && t < T.newpc) ? 0 : 2.5;
    if (!isNew) {
      if (t < T.lift0) { mon.g.position.copy(MON); mon.g.rotation.set(0, MROT, 0); }
      else if (t < T.release) {
        const k = sstep(T.lift0, T.lift1, t);
        mon.g.position.copy(MON).lerp(V3(FX - 0.3, 4.3, FZ), k); mon.g.rotation.set(0, lerp(MROT, Math.PI / 2, k), 0);
      } else {
        const u = clamp((t - T.release) / (T.land - T.release));
        const p0 = V3(FX - 0.3, 4.3, FZ), p1 = V3(-1.8, 5.0, 0.3), p2 = V3(-4.6, 2.2, -4.5);
        P.copy(p0).multiplyScalar((1 - u) ** 2).addScaledVector(p1, 2 * u * (1 - u)).addScaledVector(p2, u * u);
        mon.g.position.copy(P); mon.g.rotation.set(-3.5 * u, Math.PI / 2 + 2.0 * u, 1.5 * u); mon.g.scale.setScalar(lerp(1, 0.6, u));
        if (t >= T.land) mon.g.scale.setScalar(0.0001);
      }
    }
    // 年を取る
    const age = sstep(T.age0, T.age1, t);
    hair.material.color.setHex(0x2a2a2a).lerp(new THREE.Color(0xe4e4e4), age);
    beard.scale.set(Math.max(1e-4, age), Math.max(1e-4, age * 1.6), Math.max(1e-4, age * 0.7)); must.scale.setScalar(Math.max(0.0001, age));
    for (let i = 0; i < TL.CUPS; i++) { const tau = t - (T.age0 + (i + 1) * (T.age1 - T.age0 - 0.2) / TL.CUPS); cupMs[i].scale.setScalar(tau < 0 ? 0.0001 : pop(tau) > 1.2 ? 1.2 : pop(tau)); }
    // 体
    let ar = -0.15, al = -0.15, arz = 0, alz = 0, lean = 0.22 * age, turn = 0, slide = 0, lift = 0, yaw = 0;
    const hit = keyHit(t);
    const typing = (t < T.book0) || (t >= TL.QKEYS[0][0] - 0.3 && t < T.enter + 0.15) || (t >= T.newpc + 1.0 && t < T.age1);
    if (typing) { ar = -1.05 - 0.25 * hit; al = -1.0; }
    if (t >= T.age0 && t < T.age1) { ar = -1.05 + 0.15 * Math.sin(TAU * 6 * t); al = -1.05 - 0.15 * Math.sin(TAU * 6 * t); }
    if (t >= T.ctrlc && t < 6.6) { ar = -1.05 + 0.2 * Math.sin(TAU * 5 * t); al = -1.05 - 0.2 * Math.sin(TAU * 5 * t); }
    if (t >= TL.QKEYS[0][0] - 0.3 && t < T.enter + 0.15) { ar = -1.2 - 0.2 * hit + 0.05 * Math.sin(TAU * 9 * t); al = -0.15; }
    // 本を読む：カメラのほうへ向いて本を持つ
    const bk = sstep(T.book0, T.book0 + 0.35, t) * (1 - sstep(T.book1, T.book1 + 0.3, t));
    yaw = 1.35 * bk;
    if (bk > 0.01) { ar = lerp(ar, -1.25, bk); al = lerp(al, -1.25, bk); arz = 0.35 * bk; alz = -0.35 * bk; }
    book.scale.setScalar(Math.max(0.0001, bk));
    const fl = t < T.flip2 - 0.1 ? clamp((t - T.flip1) / 0.4) : clamp((t - T.flip2) / 0.4);
    flipG.rotation.y = -Math.PI * fl; sheet.visible = fl > 0 && fl < 1;
    // 電源ボタン
    const rk = (t >= T.reach && t < T.on + 0.4) ? sstep(T.reach, T.off - 0.05, t) * (1 - sstep(T.on + 0.1, T.on + 0.4, t)) : 0;
    if (rk > 0) { slide = 0.7 * rk; lean += 0.35 * rk; ar = lerp(ar, -1.45 - 0.15 * (bump(t, T.off, 0.06) + bump(t, T.on, 0.06)), rk); arz = lerp(arz, -0.25, rk); }
    // 持ち上げて投げる
    if (t >= T.lift0 && t < T.newpc) {
      const up = sstep(T.lift0, T.lift1, t), thr = sstep(T.release - 0.1, T.release + 0.15, t);
      ar = lerp(lerp(ar, -2.9, up), -1.6, thr); al = ar; arz = 0; alz = 0; lift = 0.25 * up * (1 - thr);
      lean = -0.15 * up * (1 - thr) + 0.3 * thr;
    }
    // 喜ぶ
    const joy = sstep(T.hands0, T.hands0 + 0.2, t) * (1 - sstep(T.hands1, T.hands1 + 0.2, t));
    if (joy > 0) { yaw = 1.35 * joy; ar = lerp(ar, -2.9, joy); al = lerp(al, -2.9, joy); arz = 0.5 * joy; alz = -0.5 * joy; lift = 0.15 * Math.abs(Math.sin(TAU * 2 * (t - T.hands0))) * joy; }
    hero.armR.rotation.set(ar, 0, arz); hero.armL.rotation.set(al, 0, alz);
    hero.g.position.set(FX - slide, 0, FZ); hero.g.rotation.y = FACE + yaw;
    hero.inner.rotation.x = lean; hero.inner.position.y = lift;
    // 顔：驚き・喜び・横線の目のときはカメラのほうを向く
    const surprise = (t >= T.newpc && t < T.newpc + 1.0) || (t >= T.on && t < T.on + 0.7);
    const dead = t >= T.dead;
    const look = (surprise || dead) ? 1.1 : 0;
    hero.head.rotation.y = look - 0 * yaw; hero.head.rotation.x = -0.1 * age;
    let eye = [1, 1], mouth = [1, 0.5];
    if (surprise) { eye = [1.6, 1.6]; mouth = [1.2, 2.0]; }
    if (joy > 0.5) { eye = [1.2, 0.5]; mouth = [2.6, 2.4]; }
    if (dead) { eye = [2.2, 0.16]; mouth = [1.6, 0.25]; }
    hero.eyes.forEach(e => e.scale.set(eye[0], eye[1], 1)); hero.mouth.scale.set(mouth[0], mouth[1], 0.4);
    // カメラ（ゆっくり寄る。30年で少し引く）
    const push = 1.6 * sstep(0, T.age0, t) - 1.0 * sstep(T.age0, T.age1, t) + 1.4 * sstep(TL.QKEYS[0][0] - 0.4, T.enter, t) - 0.6 * sstep(T.dead, DUR, t) * 0;
    cam.position.set(1.5, 5.0, 24.5 - push); cam.lookAt(0.05, 2.55, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)) };
  const samples = t => (t >= T.lift0 && t < T.land + 0.2 ? 16 : 6);
  return { scene, cam, update, samples, bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage);
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, '<b>vim</b>から<br>出られない', { to: T.title });
    ui.header(t, 'vimから出られない');
    if (t >= T.title) {
      let c = TL.ELAPSED[0];
      for (const e of TL.ELAPSED) if (t >= e[0]) c = e;
      let num = c[1], unit = c[2], popAt = c[0];
      if (t >= T.age0) { num = String(TL.years(t)); unit = '年'; popAt = t >= T.age1 ? T.age1 : -9; }
      ui.counter(t, { pill: 'vim を開いてから', num, unit, popAt });
    }
    ui.flash(t, T.newpc, { pre: 0.08, post: 0.3 });
    ui.flash(t, T.shell, { pre: 0.04, post: 0.25 });
    ui.fade(t, DUR, 0.3);
  }
  return { frame };
}
