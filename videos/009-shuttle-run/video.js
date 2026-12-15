// 009 もしもシャトルランの音が1回ごとに1オクターブ上がったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, rng, clamp, lerp, sstep, fmtJP } from '../../lib/util.js';
import * as TL from './timeline.js';

const { FPS, DUR, T, roundAt, freqOf, START, END } = TL;
export const meta = { title: 'もしもシャトルランの音が1回ごとに1オクターブ上がったら', duration: DUR, fps: FPS };
const LINE = 3.8, DEG = Math.PI / 180;
// 台本の fov は 40 だが、縦長の画面では先生と手前の生徒・犬が横で切れるので広げた（NOTES.md）
const FOV_MAIN = 48, FOV_END = 60;

// 立ち姿の人物の脚を、腰を軸に振れるようにする（makeFigure は脚を返さないので付け替える）
function legPivots(f) {
  const legs = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  return legs.map(l => { const p = new THREE.Group(); p.position.set(l.position.x, 1.0, 0); f.inner.add(p); f.inner.remove(l); l.position.set(0, 0.54 - 1.0, 0); p.add(l); return p; });
}
// 三角の翼。根元が原点、+x へ幅 w
function wing(w, color) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -w * 0.35, 0, 0, w * 0.35, w, 0, w * 0.1], 3)); g.computeVertexNormals();
  return mesh(g, M(color, { side: THREE.DoubleSide }));
}
function makeFlyer(w, color, body) {
  const g = new THREE.Group();
  if (body) g.add(mesh(new THREE.SphereGeometry(body.r, 20, 14), M(body.color)));
  // 進行方向は x。翼は ±z へ伸ばし、x 軸まわりに羽ばたく
  const ws = [1, -1].map(s => { const p = new THREE.Group(); const m = wing(w, color); m.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; p.add(m); g.add(p); return { p, s }; });
  return { g, flap(a) { for (const { p, s } of ws) p.rotation.x = -s * a; } };
}
function makeDog() {
  const g = new THREE.Group(), col = M(0xa8703a), dark = M(0x6b4423);
  // torso の原点 = 胴の後ろ下の角。座るときはここを軸に 30 度起こす
  const torso = new THREE.Group(); g.add(torso);
  const body = mesh(new THREE.BoxGeometry(1.0, 0.45, 0.4), col); body.position.set(0.5, 0.225, 0); torso.add(body);
  const head = new THREE.Group(); head.position.set(1.0, 0.5, 0); torso.add(head);
  const hm = mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), col); hm.position.set(0.12, 0.1, 0); head.add(hm);
  for (const z of [-0.13, 0.13]) { const e = mesh(new THREE.BoxGeometry(0.1, 0.18, 0.08), dark); e.position.set(0.06, 0.38, z); head.add(e); }
  const nose = mesh(new THREE.BoxGeometry(0.06, 0.08, 0.1), M(0x1b1b1b)); nose.position.set(0.34, 0.08, 0); head.add(nose);
  const tail = mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), col); tail.position.set(-0.05, 0.5, 0); tail.rotation.z = 0.5; torso.add(tail);
  const leg = (x, z) => { const p = new THREE.Group(); p.position.set(x, 0, z); torso.add(p); const m = mesh(new THREE.BoxGeometry(0.12, 0.4, 0.12), col); m.position.y = -0.2; p.add(m); return p; };
  const front = [leg(0.88, -0.13), leg(0.88, 0.13)], back = [leg(0.12, -0.13), leg(0.12, 0.13)];
  return {
    g, head,
    // sit: 0 立つ〜1 座る、swing: 脚の振り（rad）
    pose(sit, swing) {
      torso.position.y = lerp(0.4, 0.02, sit); torso.rotation.z = 30 * DEG * sit;
      front.forEach((p, i) => { p.rotation.z = -30 * DEG * sit + (i ? swing : -swing); });
      back.forEach((p, i) => { p.rotation.z = lerp(i ? -swing : swing, 1.4, sit); });
    },
  };
}
function makeDolphin() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const main = mesh(new THREE.CapsuleGeometry(0.4, 1.6, 8, 24), M(0x7f9bb0, { roughness: 0.4 })); main.rotation.z = Math.PI / 2; body.add(main);
  const belly = mesh(new THREE.CapsuleGeometry(0.2, 1.4, 6, 16), M(0xe8eef2, { roughness: 0.4 })); belly.rotation.z = Math.PI / 2; belly.position.y = -0.24; body.add(belly);
  const fin = mesh(new THREE.ConeGeometry(0.18, 0.4, 16), M(0x7f9bb0)); fin.position.set(-0.1, 0.52, 0); fin.rotation.z = 0.35; body.add(fin);
  for (const z of [-0.32, 0.32]) { const f = mesh(new THREE.BoxGeometry(0.3, 0.05, 0.25), M(0x7f9bb0)); f.position.set(0.35, -0.3, z); f.rotation.x = z > 0 ? 0.4 : -0.4; body.add(f); }
  const tail = new THREE.Group(); tail.position.set(-1.2, 0, 0); body.add(tail);
  const tf = mesh(new THREE.BoxGeometry(0.4, 0.08, 0.8), M(0x7f9bb0)); tf.position.x = -0.2; tail.add(tf);
  for (const z of [-0.12, 0.12]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0x1b1b1b })); e.position.set(0.95, 0.12, z * 2.6); body.add(e); }
  return { g, body, tail };
}

function buildGym(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xc9c2b2);
  const cam = new THREE.PerspectiveCamera(FOV_MAIN, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [6, 14, 10], range: 12 });

  // 床・白線・壁・幕
  const floorT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#d9a05b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#cf9652' : '#dfa864'; c.fillRect(0, i * 64, w, 62); c.fillStyle = 'rgba(110,60,20,.35)'; c.fillRect((i * 197) % 400, i * 64, 3, 62); } }, [6, 4]);
  const floor = mesh(new THREE.PlaneGeometry(30, 20), M(0xffffff, { map: floorT, roughness: 0.7 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  for (const x of [-LINE, LINE]) { const l = mesh(new THREE.BoxGeometry(0.1, 0.01, 9), M(0xffffff), false); l.position.set(x, 0.005, 0); scene.add(l); }
  const wall = mesh(new THREE.PlaneGeometry(30, 12), M(0xe9e4d8, { roughness: 0.9 }), false); wall.position.set(0, 6, -6); scene.add(wall);
  const curtain = mesh(new THREE.PlaneGeometry(10, 4), M(0x8b1e2d, { roughness: 0.9 }), false); curtain.position.set(0, 3, -5.98); scene.add(curtain);

  // スピーカーと音の輪
  const spk = new THREE.Group(); spk.position.set(-3, 5.6, -5.7); scene.add(spk);
  spk.add(mesh(new THREE.BoxGeometry(1.2, 1.6, 0.6), M(0x222222)));
  for (const y of [0.4, -0.35]) { const c = mesh(new THREE.CircleGeometry(y > 0 ? 0.28 : 0.4, 32), M(0x888888), false); c.position.set(0, y, 0.301); spk.add(c); }
  const ringM = new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 64), ringM); ring.position.set(-3, 5.6, -5.2); scene.add(ring);
  let ringR = -1;
  const setRing = r => { if (Math.abs(r - ringR) < 1e-4) return; ringR = r; ring.geometry.dispose(); ring.geometry = new THREE.TorusGeometry(r, 0.04, 8, 64); };

  // 電球
  const bulb = mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.MeshStandardMaterial({ color: 0xfff4c0, emissive: 0xfff4c0, emissiveIntensity: 2.2 }), false); bulb.position.set(2.5, 6.2, -2); scene.add(bulb);
  const rod = mesh(new THREE.CylinderGeometry(0.03, 0.03, 6, 8), M(0x333333), false); rod.position.set(2.5, 6.2 + 0.4 + 3, -2); scene.add(rod);
  const BULB = bulb.position.clone();

  // 生徒5人
  const r = rng(9);
  const kids = [-3, -1.5, 0, 1.5, 3].map((z, i) => {
    const f = makeFigure({ standing: true, shirt: 0xf4f4f4, cap: i % 2 ? 0xf4f4f4 : 0xe5484d });
    f.g.position.set(-LINE, 0, z); scene.add(f.g);
    return { f, z, legs: legPivots(f), delay: r() * 0.15 };
  });
  // 先生
  const teacher = makeFigure({ standing: true, shirt: 0x1d2a4d, cap: 0x333333 });
  teacher.g.scale.setScalar(1.1); teacher.g.position.set(3.3, 0, 5.2); teacher.g.rotation.y = -Math.PI / 2; scene.add(teacher.g);
  const watch = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 24), M(0xffffff, { roughness: 0.3 })); watch.position.set(0, -0.92, 0.12); watch.rotation.x = Math.PI / 2; teacher.armR.add(watch);
  // 犬
  const dog = makeDog(); dog.g.position.set(-3.0, 0, 4.6); scene.add(dog.g);
  // コウモリ・イルカ・蛾（出番まで拡大率 0）
  const bat = makeFlyer(0.45, 0x2b2b33, { r: 0.18, color: 0x2b2b33 }); scene.add(bat.g);
  const dol = makeDolphin(); scene.add(dol.g);
  const moth = makeFlyer(0.35, 0xd8c9a3, null); scene.add(moth.g);

  const look = V3(), base = V3();
  function update(t) {
    const n = roundAt(t);
    // 音の輪
    let rk = -1, rn = 0;
    for (let k = 1; k <= TL.ROUNDS; k++) { const tau = t - START(k); if (tau >= 0 && tau < TL.RING_DUR) { rk = tau / TL.RING_DUR; rn = k; } }
    if (rk >= 0) { setRing(lerp(0.3, 2.0, rk)); ringM.color.setHex(rn <= 8 ? 0xffd23f : 0x7fd6ff); ringM.opacity = (1 - rk) * (rn <= 8 ? 1 : 0.5); ring.visible = true; }
    else ring.visible = false;

    // 生徒
    const ears = sstep(T.earsUp, T.earsUp + 0.15, t) * (1 - sstep(T.earsDown, T.earsDown + 0.15, t));
    kids.forEach(k => {
      const tt = t - k.delay, kn = roundAt(tt);
      const f = k.f; let x = -LINE, ry = 0, running = false;
      if (kn >= 1 && kn <= 8) {
        const p = (tt - START(kn)) / (END(kn) - START(kn)), dir = kn % 2 ? 1 : -1;
        x = dir * lerp(-LINE, LINE, p); ry = dir * Math.PI / 2; running = true;
      }
      f.g.position.set(x, 0, k.z); f.g.rotation.y = ry;
      const sw = running ? 0.8 * Math.sin(TAU * 3 * tt) : 0;
      f.armR.rotation.x = lerp(sw, -2.6, ears); f.armL.rotation.x = lerp(-sw, -2.6, ears);
      k.legs[0].rotation.x = -sw; k.legs[1].rotation.x = sw;
      // 頭：9回目は左右に 0.5rad・1秒に1往復、11回目はイルカを追う
      let hy = 0.5 * Math.sin(TAU * (t - T.stop)) * sstep(T.stop, T.stop + 0.2, t) * (1 - sstep(T.batFrom, T.batFrom + 0.2, t));
      if (t >= T.dolphinFrom - 0.2) {
        const ang = clamp(Math.atan2(dolX(t) - x, 0 - k.z), -1.4, 1.4);
        const w = sstep(T.dolphinFrom - 0.2, T.dolphinFrom, t) * (1 - sstep(T.dolphinTo, T.dolphinTo + 0.3, t));
        hy = lerp(hy, ang, w);
      }
      f.head.rotation.y = hy;
    });

    // 先生：右手を前に上げ、8回目にストップウォッチを顔の前へ
    teacher.armR.rotation.x = lerp(-1.0, -1.9, clamp((t - T.watchFrom) / (T.watchTo - T.watchFrom)));
    teacher.armL.rotation.x = 0;

    // 犬
    let dx = -3.0, sit = 1, swing = 0, headY = 0;
    if (t >= T.earsUp) sit = 1 - sstep(T.earsUp, T.earsUp + 0.3, t);
    if (t >= T.earsUp && t < T.earsDown) headY = 0.5 * Math.sin(TAU * 2 * (t - T.earsUp)) * sstep(T.earsUp + 0.2, T.earsUp + 0.4, t) * (1 - sstep(T.earsDown - 0.15, T.earsDown, t));
    if (t >= T.dogRunFrom) { const p = clamp((t - T.dogRunFrom) / (T.dogRunTo - T.dogRunFrom)); dx = lerp(-3.0, 3.0, p); if (p < 1) swing = 0.6 * Math.sin(TAU * 4 * (t - T.dogRunFrom)); }
    if (t >= T.dogRunTo) sit = sstep(T.dogRunTo, T.dogRunTo + 0.3, t);
    dog.g.position.set(dx, 0, 4.6); dog.pose(sit, swing); dog.head.rotation.y = headY;

    // コウモリ
    if (t >= T.batFrom && t < T.batTo) {
      const p = (t - T.batFrom) / (T.batTo - T.batFrom);
      bat.g.scale.setScalar(2); bat.g.position.set(lerp(LINE, -LINE, p), 3.5 + 0.3 * Math.sin(TAU * 2 * (t - T.batFrom)), 0); bat.g.rotation.y = Math.PI;
      bat.flap(50 * DEG * Math.sin(TAU * 8 * t));
    } else bat.g.scale.setScalar(0);

    // イルカ
    if (t >= T.dolphinFrom) {
      dol.g.scale.setScalar(1);
      if (t < T.dolphinTo) {
        const p = (t - T.dolphinFrom) / (T.dolphinTo - T.dolphinFrom), s = Math.sin(Math.PI * 4 * p);
        dol.g.position.set(dolX(t), 0.4 + 1.2 * Math.abs(s), 0);
        dol.body.rotation.z = 30 * DEG * Math.cos(Math.PI * 4 * p) * Math.sign(s || 1);
        dol.tail.rotation.z = 0;
      } else {
        dol.g.position.set(LINE, 0.4, 0); dol.body.rotation.z = 0;
        dol.tail.rotation.z = 0.45 * Math.sin(TAU * 2 * (t - T.dolphinTo));
      }
    } else dol.g.scale.setScalar(0);

    // 蛾
    if (t >= T.mothFrom) {
      moth.g.scale.setScalar(2.5); moth.flap((45 + 35 * Math.sin(TAU * 10 * t)) * DEG); // 振れ幅は台本にないので、いつも V 字に開いて見える 10〜80 度にする
      const fly = (tt) => { const p = clamp((tt - T.mothFrom) / (T.mothTo - T.mothFrom)); return base.set(lerp(LINE, -LINE, p), 2.5 + 0.5 * Math.sin(TAU * 1.5 * (tt - T.mothFrom)), 0.5 * Math.sin(TAU * 1.1 * (tt - T.mothFrom))); };
      const orbit = tt => { const a = TAU * (tt - T.mothOrbit); return V3(BULB.x + 0.8 * Math.cos(a), BULB.y, BULB.z + 0.8 * Math.sin(a)); };
      if (t < T.mothTo) { moth.g.position.copy(fly(t)); moth.g.rotation.y = Math.PI; }
      else if (t < T.mothOrbit) { const k = sstep(T.mothTo, T.mothOrbit, t); moth.g.position.copy(fly(T.mothTo)).lerp(orbit(T.mothOrbit), k); moth.g.rotation.y = Math.PI - 2.4 * k; }
      else { moth.g.position.copy(orbit(t)); moth.g.rotation.y = -TAU * (t - T.mothOrbit) - Math.PI / 2; }
    } else moth.g.scale.setScalar(0);

    // カメラ：19.0秒まで固定（4%ゆっくり寄る）、落ちは近くから
    if (t < T.end) { cam.fov = FOV_MAIN; look.set(0, 2.3, 0); cam.position.set(0, 7, 22).sub(look).multiplyScalar(1 - 0.04 * clamp(t / T.end)).add(look); }
    else { cam.fov = FOV_END; look.set(1.5, 3.0, 0); cam.position.set(0.5, 5.0, 15).sub(look).multiplyScalar(1 - 0.04 * clamp((t - T.end) / (DUR - T.end))).add(look); }
    cam.updateProjectionMatrix(); cam.lookAt(look);
  }
  function dolX(t) { return lerp(-LINE, LINE, clamp((t - T.dolphinFrom) / (T.dolphinTo - T.dolphinFrom))); }
  const anchors = {
    kid: () => kids[2].f.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)),
    teacher: () => teacher.head.getWorldPosition(V3()).add(V3(0, 1.0, 0)),
  };
  const samples = t => (t >= T.batFrom ? 16 : 8);
  return { scene, cam, update, samples, bloom: () => 0.25, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), gym = buildGym(stage);
  function frame(t) {
    stage.draw(gym, t, FPS);
    ui.title(t, 'もしもシャトルランの音が<br><b>1回ごとに1オクターブ</b><br>上がったら', { to: T.titleTo });
    ui.header(t, '音が1回ごとに1オクターブ上がる', { from: T.headerFrom, to: T.headerTo });
    if (t >= T.counterFrom && t < T.counterTo) {
      const n = roundAt(t);
      ui.counter(t, { pill: n + '回目', label: '音の高さ', num: fmtJP(freqOf(n)), unit: 'Hz', color: n >= 9 ? '#fff' : n >= 8 ? '#ff5a3c' : '#ffe033', popAt: START(n) });
    }
    ui.bubble(t, TL.BUBBLES_KID, gym.anchors.kid(), gym.cam, 0);
    ui.bubble(t, TL.BUBBLES_TEACHER, gym.anchors.teacher(), gym.cam, 1);
    ui.stamp(t, TL.STAMPS);
    ui.note(t, ...TL.NOTE);
    ui.big(t, TL.BIG);
    ui.fade(t, T.end); ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
