// 027 字幕と声が言うことを聞かない
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '字幕と声が言うことを聞かない', duration: TL.DUR, fps: TL.FPS };
const { FPS, T } = TL;

const TOP = 1.06;          // 台の上面
const R = 0.56;            // くだものの半径
const SPIN = 0.6;          // 台の回る速さ（rad/秒）

// ============ 小道具 ============
const woodTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#a8743f'; g.fillRect(0, 0, w, h);
  const r = rng(27);
  for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(90,52,20,${0.15 + 0.2 * r()})`; g.lineWidth = 1 + 3 * r(); const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 10 * (r() - 0.5), w * 0.7, y + 10 * (r() - 0.5), w, y + 6 * (r() - 0.5)); g.stroke(); }
}, [2, 1]);
// みかんの皮のぶつぶつ（凹凸の地図）
const peelTex = () => canvasTex(512, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 2600; i++) { const v = 80 + 120 * r(); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(r() * w, r() * h, 1.5 + 2.5 * r(), 0, TAU); g.fill(); }
});

function makeTurntable() {
  const g = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.1, 40), M(0xd8d8dc, { roughness: 0.4 })); base.position.y = 0.95; g.add(base);
  const spin = new THREE.Group(); spin.position.y = TOP - 0.08; g.add(spin);
  spin.add(mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.16, 64), M(0xf4f4f6, { roughness: 0.35 })));
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, s = mesh(new THREE.BoxGeometry(0.06, 0.12, 0.2), M(0x9aa0aa, { roughness: 0.5 }), false);
    s.position.set(Math.cos(a) * 1.04, 0, Math.sin(a) * 1.04); s.rotation.y = -a; spin.add(s);
  }
  return { g, spin };
}
// りんご：上下にくぼみのある回転体、軸と葉
function makeApple() {
  const g = new THREE.Group(), pts = [];
  for (let i = 0; i <= 48; i++) {
    const th = Math.PI * i / 48;
    const r = R * Math.sin(th) * (0.9 + 0.12 * th / Math.PI);
    const y = -0.47 * Math.cos(th) + 0.1 * Math.exp(-((th / 0.4) ** 2)) - 0.17 * Math.exp(-(((Math.PI - th) / 0.45) ** 2));
    pts.push(new THREE.Vector2(Math.max(r, 0.001), y));
  }
  const body = mesh(new THREE.LatheGeometry(pts, 64), M(0xc3122b, { roughness: 0.28 })); body.position.y = 0.47; g.add(body);
  // 上の明るい筋（りんごらしい色むら）
  const blush = mesh(new THREE.SphereGeometry(R * 0.995, 40, 20, 0.4, 1.3, 0.35, 1.0), M(0xe8503a, { roughness: 0.3, transparent: true, opacity: 0.45 }), false); blush.position.y = 0.47; g.add(blush);
  const stem = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 8), M(0x5a3a1c, { roughness: 0.8 })); stem.position.set(0.02, 0.86, 0); stem.rotation.z = -0.25; g.add(stem);
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.12, 0.1, 0.3, 0); leafShape.quadraticCurveTo(0.12, -0.1, 0, 0);
  const leaf = mesh(new THREE.ShapeGeometry(leafShape), new THREE.MeshStandardMaterial({ color: 0x3f9a2f, roughness: 0.5, side: THREE.DoubleSide }));
  leaf.position.set(0.06, 0.92, 0); leaf.rotation.set(-0.5, -0.4, 0.35); g.add(leaf);
  return g;
}
// へた：濃い緑の円板＋星形の5枚＋短い軸
function makeCalyx(k = 1) {
  const g = new THREE.Group(), green = M(0x2f6b1f, { roughness: 0.6 });
  const d = mesh(new THREE.CylinderGeometry(0.07 * k, 0.08 * k, 0.03 * k, 16), green); g.add(d);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, p = mesh(new THREE.BoxGeometry(0.13 * k, 0.015 * k, 0.05 * k), green, false); p.position.set(Math.cos(a) * 0.08 * k, 0, Math.sin(a) * 0.08 * k); p.rotation.y = -a; g.add(p); }
  const s = mesh(new THREE.CylinderGeometry(0.018 * k, 0.022 * k, 0.07 * k, 8), M(0x4d7a2a)); s.position.y = 0.04 * k; g.add(s);
  return g;
}
// みかん：平たい橙の球、ぶつぶつの皮、上に緑のへた
const peel = () => M(0xff8a1a, { roughness: 0.75, bumpMap: peelTex(), bumpScale: 1.2 });
function makeMikan() {
  const g = new THREE.Group();
  const b = mesh(new THREE.SphereGeometry(R, 48, 32), peel()); b.scale.y = 0.8; b.position.y = R * 0.8; g.add(b);
  const c = makeCalyx(); c.position.y = R * 1.6; g.add(c);
  return g;
}
// 半分りんご半分みかんの球。左（−x）がりんご、右（+x）がみかん。割れるときは halves を左右へ飛ばす
function makeHalf() {
  const g = new THREE.Group();
  const half = (side, mat, flesh) => {
    const h = new THREE.Group(); h.position.y = R;
    // side=-1 は x<0 の半球（phi −π/2〜π/2）、side=1 は x>0
    const s = mesh(new THREE.SphereGeometry(R, 48, 32, side < 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), mat); h.add(s);
    const cap = mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshStandardMaterial({ color: flesh, roughness: 0.6, side: THREE.DoubleSide }), false);
    cap.rotation.y = Math.PI / 2; h.add(cap);
    g.add(h); return h;
  };
  const a = half(-1, M(0xc3122b, { roughness: 0.28 }), 0xfff1c9);
  const m = half(1, peel(), 0xffc06a);
  const stem = mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.24, 8), M(0x5a3a1c, { roughness: 0.8 })); stem.position.set(-0.08, R + 0.08, 0); stem.rotation.z = 0.2; a.add(stem);
  const leafShape = new THREE.Shape(); leafShape.moveTo(0, 0); leafShape.quadraticCurveTo(0.12, 0.1, 0.3, 0); leafShape.quadraticCurveTo(0.12, -0.1, 0, 0);
  const leaf = mesh(new THREE.ShapeGeometry(leafShape), new THREE.MeshStandardMaterial({ color: 0x3f9a2f, roughness: 0.5, side: THREE.DoubleSide })); leaf.position.set(-0.1, R + 0.14, 0); leaf.rotation.set(-0.4, Math.PI, 0.35); a.add(leaf);
  const c = makeCalyx(0.9); c.position.set(0.16, R - 0.02, 0); c.rotation.z = -0.3; m.add(c);
  return { g, halves: [a, m] };
}
// カピバラ：茶色い長い胴、四角い頭と鼻、小さい耳、頭にみかん。+x が頭
function makeCapy() {
  const g = new THREE.Group(), inner = new THREE.Group(); inner.position.x = -0.15; g.add(inner);
  const fur = M(0x8b5a2b, { roughness: 0.85 }), dark = M(0x4a3020, { roughness: 0.8 });
  const body = mesh(new THREE.CapsuleGeometry(0.25, 0.55, 8, 24), fur); body.rotation.z = Math.PI / 2; body.position.y = 0.4; body.scale.set(1, 1, 0.95); inner.add(body);
  for (const [x, z] of [[-0.3, 0.14], [-0.3, -0.14], [0.28, 0.14], [0.28, -0.14]]) { const l = mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.24, 12), fur); l.position.set(x, 0.12, z); inner.add(l); }
  const head = new THREE.Group(); head.position.set(0.52, 0.56, 0); inner.add(head);
  head.add(mesh(new RoundedBoxGeometry(0.42, 0.34, 0.36, 4, 0.1), fur));
  const nose = mesh(new RoundedBoxGeometry(0.2, 0.26, 0.3, 4, 0.07), dark); nose.position.set(0.22, -0.04, 0); head.add(nose);
  for (const z of [-0.06, 0.06]) { const n = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111111 })); n.position.set(0.32, 0.03, z); head.add(n); }
  for (const z of [-0.17, 0.17]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshBasicMaterial({ color: 0x111111 })); e.position.set(0.06, 0.07, z * 1.06); head.add(e);
    const ear = mesh(new THREE.SphereGeometry(0.06, 12, 10), dark); ear.scale.set(0.8, 1, 0.5); ear.position.set(-0.13, 0.18, z * 0.85); head.add(ear);
  }
  const mk = new THREE.Group(); mk.position.set(-0.02, 0.24, 0); head.add(mk);
  const mb = mesh(new THREE.SphereGeometry(0.12, 24, 16), peel()); mb.scale.y = 0.8; mb.position.y = 0.09; mk.add(mb);
  const mc = makeCalyx(0.3); mc.position.y = 0.19; mk.add(mc);
  return { g, head };
}

// ============ 部屋 ============
const CAM_KEYS = [[0, [0, 2.9, 6.2]], [4.6, [0, 2.75, 5.7]], [5.2, [0, 2.6, 5.0]], [8.6, [0, 2.55, 4.9]], [10.0, [0, 2.4, 4.6]], [15.6, [0, 2.35, 4.4]], [15.8, [0, 2.3, 4.2]], [20.6, [0, 2.0, 3.4]]];
function camPos(t) {
  let i = 0; while (i < CAM_KEYS.length - 1 && t >= CAM_KEYS[i + 1][0]) i++;
  const [a, p] = CAM_KEYS[i], nx = CAM_KEYS[i + 1];
  if (!nx) return V3(...p);
  const k = sstep(a, nx[0], t);
  return V3(...p).lerp(V3(...nx[1]), k);
}
// ぽんと出る拡大率（0→1.25→1）
const popScale = tau => tau < 0 ? 0 : tau < 0.12 ? 1.25 * tau / 0.12 : 1 + 0.25 * Math.exp(-(tau - 0.12) * 12);
// 半分球の震えの強さ
const shakeAmp = t => lerp(0.02, 0.09, sstep(T.shakeUp, T.split - 0.1, t));

function buildRoom(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x26304a);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
  lights(scene, stage, { amb: 0.55, sun: 1.5, pos: [3, 9, 7], range: 4 });
  const wall = mesh(new THREE.PlaneGeometry(20, 12), M(0x2f3b5c, { roughness: 0.95 }), false); wall.position.set(0, 4, -4); scene.add(wall);
  const floor = mesh(new THREE.PlaneGeometry(20, 20), M(0x1e2436), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const desk = mesh(new THREE.BoxGeometry(6, 0.3, 3), M(0xffffff, { map: woodTex(), roughness: 0.7 })); desk.position.y = 0.75; scene.add(desk);
  for (const x of [-2.7, 2.7]) for (const z of [-1.2, 1.2]) { const l = mesh(new THREE.BoxGeometry(0.15, 0.6, 0.15), M(0x7a5230)); l.position.set(x, 0.3, z); scene.add(l); }
  const tt = makeTurntable(); scene.add(tt.g);
  const root = new THREE.Group(); root.position.y = TOP; scene.add(root);
  const apple = makeApple(), mikan = makeMikan(), half = makeHalf(), capy = makeCapy();
  root.add(apple, mikan, half.g, capy.g);

  function update(t) {
    const spin = SPIN * t;
    tt.spin.rotation.y = spin;
    const [kind, at] = TL.fruitAt(t);
    const s = kind === 'apple' || kind === 'mikan' ? (t >= T.fastFrom ? 1 : popScale(t - at)) : 0;
    apple.scale.setScalar(kind === 'apple' ? s : 0); apple.rotation.y = spin;
    mikan.scale.setScalar(kind === 'mikan' ? s : 0); mikan.rotation.y = spin + 1;
    // 半分球：震えて、膨らんで、割れる
    half.g.scale.setScalar(0);
    if (kind === 'half' || (kind === 'capy' && t < T.split + 1.2)) {
      const grow = kind === 'half' ? popScale(t - T.half) * lerp(1, 1.15, sstep(T.shakeUp, T.split, t)) : 1.15;
      half.g.scale.setScalar(grow);
      const A = kind === 'half' ? shakeAmp(t) : 0;
      half.g.position.set(A * Math.sin(TAU * 13 * t), 0, A * Math.cos(TAU * 11 * t + 1));
      half.g.rotation.z = A * 0.8 * Math.sin(TAU * 12 * t + 2);
      const tau = Math.max(0, t - T.split);
      half.halves.forEach((h, i) => {
        const sd = i ? 1 : -1;
        h.position.set(sd * 3.2 * tau, R + 2.4 * tau - 5 * tau * tau, 0);
        h.rotation.set(0, 0, sd * -5 * tau);
      });
    }
    // カピバラ
    const ct = t - T.split;
    capy.g.scale.setScalar(ct < 0 ? 0 : ct < 0.25 ? 1.2 * ct / 0.25 : 1 + 0.2 * Math.exp(-(ct - 0.25) * 8) * Math.cos((ct - 0.25) * 18));
    capy.g.rotation.y = -0.75 + 0.12 * Math.sin(TAU * 0.4 * Math.max(0, ct));
    capy.head.rotation.z = 0.06 * Math.sin(TAU * 0.7 * Math.max(0, ct));
    // カメラ：早口の場面だけ横に揺れる
    const p = camPos(t);
    p.x += 0.15 * Math.sin(TAU * 4 * t) * sstep(9.5, 10.2, t) * (1 - sstep(11.0, 11.4, t));
    cam.position.copy(p);
    cam.lookAt(0, lerp(1.45, 1.3, sstep(T.split, T.split + 0.6, t)), 0);
  }
  const samples = t => (t >= T.fastFrom && t < T.half + 0.2) ? 24 : (t >= T.half && t < T.split + 1) ? 16 : 8;
  return { scene, cam, update, samples, bloom: () => 0.2, anchors: {} };
}

// ============ 字幕の帯と「声」のしるし（自前の文字） ============
const pick = (list, t) => list.find(x => t >= x[0] && t < x[1]);
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = 'opacity:0;will-change:transform;' + css; root.appendChild(e); return e; };
  const band = mk('left:0;top:1360px;width:1080px;height:240px;background:rgba(0,0,0,0.88);-webkit-text-stroke:0;');
  const sub = mk('left:540px;top:1560px;font-size:64px;line-height:1.1;-webkit-text-stroke:0;transform-origin:50% 100%;');
  // スピーカーの形：箱＋三角＋音の波2本
  const spk = mk('left:44px;top:1300px;width:120px;height:52px;-webkit-text-stroke:0;');
  spk.innerHTML = '<div style="position:absolute;left:0;top:14px;width:18px;height:24px;background:#fff;border-radius:3px"></div>'
    + '<div style="position:absolute;left:8px;top:2px;border-top:24px solid transparent;border-bottom:24px solid transparent;border-right:30px solid #fff"></div>'
    + '<div class="w1" style="position:absolute;left:30px;top:10px;width:24px;height:32px;border:6px solid #fff;border-left:0;border-top-color:transparent;border-bottom-color:transparent;border-radius:0 50% 50% 0"></div>'
    + '<div class="w2" style="position:absolute;left:44px;top:0;width:32px;height:52px;border:6px solid #fff;border-left:0;border-top-color:transparent;border-bottom-color:transparent;border-radius:0 50% 50% 0"></div>';
  const [w1, w2] = [spk.querySelector('.w1'), spk.querySelector('.w2')];
  return function draw(t) {
    const on = t >= 0.3 && t < T.end - 0.2;
    band.style.opacity = on ? 1 : 0;
    const s = pick(TL.SUBS, t);
    sub.style.opacity = s ? 1 : 0;
    if (s) {
      // 8.6〜11.6秒で字が大きく赤くなる。12.0秒から元に戻る
      const g = t < 11.9 ? sstep(T.bigFrom, T.bigTo, t) : 0;
      const size = lerp(64, 200, g);
      const col = new THREE.Color(0xffffff).lerp(new THREE.Color(0xff2a2a), g);
      sub.textContent = s[2];
      sub.style.fontSize = size + 'px';
      sub.style.color = '#' + col.getHexString();
      sub.style.webkitTextStroke = g > 0.05 ? `${Math.round(lerp(0, 18, g))}px #000` : '0';
      const pop = 1 + 0.25 * Math.exp(-(t - s[0]) * 16);
      const jit = g * 10 * Math.sin(TAU * 9 * t), rot = g * 3 * Math.sin(TAU * 7 * t + 1);
      sub.style.transform = `translate(calc(-50% + ${jit}px),-100%) rotate(${rot}deg) scale(${pop})`;
    }
    const v = TL.VOICE.find(([a, , , len]) => t >= a && t < a + len);
    spk.style.opacity = on ? (v ? 1 : 0.3) : 0;
    const k = v ? 0.5 + 0.5 * Math.sin(TAU * 6 * t) : 0;
    w1.style.opacity = v ? 1 : 0.4; w2.style.opacity = v ? k : 0.2;
  };
}

export default function ({ ui }) {
  const stage = createStage(), room = buildRoom(stage), text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(room, t, FPS);
    ui.title(t, 'くだもの<br><b>図鑑</b>', { to: T.title });
    ui.header(t, 'くだもの図鑑', { from: T.header, to: T.end });
    text(t);
    ui.flash(t, T.split, { pre: 0.05, post: 0.25 });
    ui.fade(t, T.end, 0.4);
  }
  return { frame };
}
