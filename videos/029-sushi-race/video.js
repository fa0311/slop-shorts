// 029 回転寿司レース実況
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeSushi, makePlate, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { pop } from '../../lib/ui.js';
import * as TL from './timeline.js';

export const meta = { title: '回転寿司レース実況', duration: TL.DUR, fps: TL.FPS };
const { FPS, CAM, GOAL_T } = TL;
const R_LANE = 3.0, R_SEAT = 5.2, R_PLACE = 3.95, PLATE_S = 1.1;
const RIMS = [0xf5b301, 0x2f7df6, 0xe5484d, 0x22b573, 0x8b5cf6];
const GOAL_THETA = TL.seatTheta(TL.GOAL_SIGMA);
const ringPt = (th, r, y, out = V3()) => out.set(Math.cos(th) * r, y, Math.sin(th) * r);
// 皿 i を取る客（いなければ undefined）と、その時刻
const grabOf = i => { const k = TL.SEATS.findIndex(c => c.plate === i); return k < 0 ? null : { k, t: TL.GRAB[k], th: TL.seatTheta(TL.SEATS[k].sigma) }; };

// ============ 店（001 の店内から写した。カウンターだけ半径 4.3 に広げた） ============
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24140f);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5, pos: [5, 14, 7], range: 11, env: 0.3 });
  const warm = new THREE.PointLight(0xffb066, 14, 30); warm.position.set(0, 6, 0); scene.add(warm);

  const floorT = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#a8713d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#9c6736' : '#b47a45'; g.fillRect(0, i * 64, w, 62); g.fillStyle = 'rgba(60,30,10,.5)'; g.fillRect(((i * 197) % 400), i * 64, 3, 62); } }, [10, 10]);
  const floor = mesh(new THREE.PlaneGeometry(60, 60), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0x8c3b2a, { roughness: 0.9 });
  for (const [x, z, ry] of [[0, -8.5, 0], [-7.5, -1, Math.PI / 2], [7.5, -1, Math.PI / 2]]) { const wl = mesh(new THREE.BoxGeometry(16, 8, 0.4), wallM); wl.position.set(x, 4, z); wl.rotation.y = ry; scene.add(wl); }

  const counter = mesh(new THREE.CylinderGeometry(4.3, 4.3, 1.0, 72), M(0xd9a05b, { roughness: 0.5 })); counter.position.y = 0.5; scene.add(counter);
  const edge = mesh(new THREE.TorusGeometry(4.3, 0.06, 8, 96), M(0x6b3f1d)); edge.rotation.x = Math.PI / 2; edge.position.y = 1.0; scene.add(edge);
  const belt = mesh(new THREE.RingGeometry(2.45, 3.5, 96), M(0x2d3340, { roughness: 0.4, metalness: 0.3 }), false); belt.rotation.x = -Math.PI / 2; belt.position.y = 1.012; scene.add(belt);
  const island = mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.35, 64), M(0xf2e3c6)); island.position.y = 0.675; scene.add(island);
  const islandTop = mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.06, 64), M(0x8a5a2b), false); islandTop.position.y = 1.36; scene.add(islandTop);

  // ゴールの線（ベルトの上の市松）と旗
  const checkT = canvasTex(256, 64, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 16, y * 16, 16, 16); } });
  const line = new THREE.Group(); line.rotation.y = -GOAL_THETA; ringPt(GOAL_THETA, 2.975, 1.016, line.position); scene.add(line);
  const linePl = mesh(new THREE.PlaneGeometry(1.05, 0.26), M(0xffffff, { map: checkT, roughness: 0.6 }), false); linePl.rotation.x = -Math.PI / 2; line.add(linePl);
  const flag = new THREE.Group(); ringPt(GOAL_THETA, 2.2, 1.36, flag.position); scene.add(flag);
  const pole = mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.7, 12), M(0xd8d8d8, { metalness: 0.6, roughness: 0.3 })); pole.position.y = 1.35; flag.add(pole);
  const clothT = canvasTex(512, 300, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e5484d'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 34, w, 34); g.font = 'bold 150px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ゴール', w / 2, h / 2 + 6); });
  const cloth = mesh(new THREE.PlaneGeometry(1.6, 0.94), new THREE.MeshStandardMaterial({ map: clothT, roughness: 0.8, side: THREE.DoubleSide })); cloth.position.set(0.82, 2.2, 0); flag.add(cloth);

  // 板前：旗の内側に立ち、正面を向く
  const chef = makeFigure({ shirt: 0xffffff, chef: true }); ringPt(GOAL_THETA + 0.4, 1.5, -0.35, chef.g.position); chef.g.scale.setScalar(0.85); chef.stool.visible = false; chef.g.rotation.y = -0.35; scene.add(chef.g);

  // 客：奥に4人。子どもは小さく、椅子を高くする
  const custs = TL.SEATS.map(c => {
    const f = makeFigure({ shirt: c.shirt, sticks: true }), th = TL.seatTheta(c.sigma);
    ringPt(th, R_SEAT, 0, f.g.position); f.g.lookAt(0, 0, 0);
    if (c.child) { f.g.scale.setScalar(0.66); f.stool.scale.y = 1.75; f.inner.position.y = 0.95 * 0.75; } else f.g.scale.setScalar(0.85);
    scene.add(f.g); return { f, th };
  });

  // 皿5枚
  const plates = TL.NETA.map((ty, i) => {
    const g = new THREE.Group(), pl = makePlate(RIMS[i]), su = makeSushi(ty); su.position.y = 0.06; pl.add(su); g.add(pl); g.scale.setScalar(PLATE_S); scene.add(g);
    return { g, su, grab: grabOf(i) };
  });

  // 紙吹雪（014 から写した）。GOAL_T から CONF_SPAWN 秒の間に1枚ずつ出て、1回落ちたら終わり
  const N = 260, COLS = [0xe5484d, 0xf5b301, 0x22b573, 0x2f7df6, 0xffffff];
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.13, 0.2), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N);
  conf.frustumCulled = false; scene.add(conf);
  const r = rng(29), cc = new THREE.Color(), cf = [];
  for (let i = 0; i < N; i++) {
    conf.setColorAt(i, cc.setHex(COLS[i % COLS.length]));
    cf.push({ x: 0.6 + (r() - 0.5) * 7, z: -3.2 + r() * 4.5, ts: GOAL_T + r() * TL.CONF_SPAWN, v: 2.2 + 1.4 * r(), ph: r() * TAU, w: 1 + 2 * r(), ax: V3(r() - 0.5, r() - 0.5, r() - 0.5).normalize() });
  }
  const Mx = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V3(), S1 = V3(1, 1, 1), S0 = V3(0, 0, 0);

  const tmp = V3(), tmp2 = V3(), camP = V3(), camL = V3();
  function update(t) {
    // 皿
    plates.forEach((p, i) => {
      const gr = p.grab;
      if (!gr || t < gr.t) { const th = TL.laneTheta(i, t); ringPt(th, R_LANE, 1.02, p.g.position); p.g.rotation.y = -th; p.su.scale.setScalar(1); return; }
      const k = sstep(gr.t, gr.t + 0.45, t);
      ringPt(gr.th, R_LANE, 1.02, tmp); ringPt(gr.th, R_PLACE, 1.02, tmp2);
      p.g.position.lerpVectors(tmp, tmp2, k); p.g.position.y += 0.4 * Math.sin(Math.PI * k);
      p.g.rotation.y = -gr.th;
      p.su.scale.setScalar(1 - 0.5 * sstep(gr.t + 0.9, gr.t + 8, t)); // 食べて減っていく
    });
    // 客：箸を伸ばして取り、そのあとは下を向いて食べ続ける
    custs.forEach(({ f }, k) => {
      const tg = TL.GRAB[k];
      const reach = sstep(tg - 0.35, tg, t) * (1 - sstep(tg, tg + 0.45, t));
      const w = sstep(tg + 0.35, tg + 0.7, t);
      const e = t > tg + 0.6 ? 0.5 - 0.5 * Math.cos(TAU * (t - tg - 0.6) / 1.1) : 0;
      f.inner.rotation.x = 0.28 * reach + 0.12 * w;
      f.armR.rotation.x = -(0.35 + 1.15 * reach) * (1 - w) + w * lerp(-0.7, -2.3, e);
      f.armR.rotation.z = 0.25 * (1 - reach) * (1 - w) + w * 0.35 * e;
      f.armL.rotation.x = -0.3 - 0.4 * w; f.armL.rotation.z = -0.25;
      f.head.rotation.x = 0.1 + 0.3 * reach + w * (0.45 - 0.2 * e) + 0.03 * Math.sin(t * 2.1 + k);
      f.head.rotation.y = 0.05 * Math.sin(t * 1.3 + k * 2) * (1 - w);
      f.eyes.forEach(x => x.scale.set(1 + 0.3 * reach, lerp(1 + 0.3 * reach, 0.2, w), 1));
      f.mouth.scale.set(1 + 0.3 * w, 0.5 + 1.6 * e * w, 0.4);
    });
    // 板前：ゴールで両手を上げる
    const cheer = sstep(GOAL_T, GOAL_T + 0.3, t) * (1 - sstep(TL.CAM.quiet, TL.CAM.quiet + 0.5, t));
    chef.armR.rotation.x = chef.armL.rotation.x = -0.3 - 2.5 * cheer + 0.2 * cheer * Math.sin(t * 12);
    chef.armR.rotation.z = 0.2 + 0.3 * cheer; chef.armL.rotation.z = -0.2 - 0.3 * cheer;
    chef.mouth.scale.set(1, 0.5 + 1.2 * cheer, 0.4);
    // 紙吹雪
    for (let i = 0; i < N; i++) {
      const c = cf[i], tau = t - c.ts, y = 6.5 - c.v * tau;
      if (tau < 0 || y < 0.9) { Mx.compose(P.set(0, -50, 0), Q.identity(), S0); conf.setMatrixAt(i, Mx); continue; }
      P.set(c.x + 0.3 * Math.sin(c.w * TAU * tau * 0.5 + c.ph), y, c.z);
      Q.setFromAxisAngle(c.ax, c.ph + 6 * tau); Mx.compose(P, Q, S1); conf.setMatrixAt(i, Mx);
    }
    conf.instanceMatrix.needsUpdate = true;
    camera(t);
  }

  // ============ カメラ ============
  const shot = { pos: V3(), look: V3(), fov: 50 };
  const shots = {
    title: (t, o) => { o.pos.set(0, 11.5 - 0.3 * t, 10); o.look.set(0, 1.0, -0.6); o.fov = 50; },
    line: (t, o) => {
      let k = 0; for (let j = 1; j < TL.FOCUS.length; j++) k += sstep(TL.FOCUS[j] - 0.3, TL.FOCUS[j], t);
      const th = TL.THETA0 + TL.laneS(0, t) - TL.GAP * k; ringPt(th, R_LANE, 1.1, o.look);
      o.pos.set(o.look.x, o.look.y + 7.5, o.look.z + 3.6); o.fov = 26;
    },
    wide: (t, o) => { o.pos.set(0, 16.5, 6.5); o.look.set(0, 0.6, -0.4); o.fov = 50; },
    race: (t, o) => {
      o.pos.set(-0.7, 7.6, 4.6); o.look.set(-0.7, 1.9, -4.6); o.fov = 56;
      // 残る1皿：かっぱ巻きへ少しずつ寄る
      const k = sstep(15.3, 19.3, t); ringPt(TL.laneTheta(4, t), R_LANE, 1.1, tmp);
      o.look.lerp(tmp, 0.3 * k); o.pos.lerp(V3(tmp.x * 0.5, 7.0, 4.0), k * 0.3);
    },
    goal: (t, o) => {
      ringPt(GOAL_THETA, 2.4, 1.8, o.look); o.look.x -= 0.6;
      o.pos.set(o.look.x - 0.4, 9.5, 7.2 - 0.8 * sstep(GOAL_T, TL.DUR, t)); o.fov = 52;
    },
  };
  const tmpShot = { pos: V3(), look: V3(), fov: 50 };
  function blend(t, a, b, t0, t1) {
    a(t, shot); const k = sstep(t0, t1, t); if (k <= 0) return; b(t, tmpShot);
    shot.pos.lerp(tmpShot.pos, k); shot.look.lerp(tmpShot.look, k); shot.fov = lerp(shot.fov, tmpShot.fov, k);
  }
  function camera(t) {
    if (t < CAM.line + 0.3) blend(t, shots.title, shots.line, CAM.line - 0.2, CAM.line + 0.3);
    else if (t < CAM.wide + 0.3) blend(t, shots.line, shots.wide, CAM.wide - 0.2, CAM.wide + 0.3);
    else if (t < CAM.race + 0.4) blend(t, shots.wide, shots.race, CAM.race - 0.3, CAM.race + 0.4);
    else blend(t, shots.race, shots.goal, GOAL_T - 0.4, GOAL_T + 0.5);
    cam.position.copy(shot.pos); cam.lookAt(shot.look); cam.fov = shot.fov; cam.updateProjectionMatrix();
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2 };
}

// ============ 自分で出す文字（順位表・字幕） ============
const FONT = 'font-family:"Noto Sans CJK JP",sans-serif;font-weight:700;';
function createText() {
  const root = document.getElementById('ui');
  const mk = (css, parent = root) => { const e = document.createElement('div'); e.style.cssText = css; parent.appendChild(e); return e; };
  const board = mk(FONT + 'position:absolute;left:24px;top:440px;width:330px;padding:14px 18px 18px;background:rgba(10,12,20,.78);border:5px solid #ffe033;border-radius:22px;color:#fff;will-change:transform;transform-origin:0 0;');
  mk('font-size:40px;color:#ffe033;text-align:center;margin-bottom:6px;', board).textContent = '順位';
  const rows = TL.NAMES.map((_, j) => {
    const row = mk('display:flex;align-items:center;gap:12px;height:62px;will-change:transform;transform-origin:0 50%;', board);
    const rank = mk('font-size:34px;width:62px;text-align:right;color:#bbb;', row); rank.textContent = `${j + 1}位`;
    const name = mk('font-size:44px;white-space:nowrap;text-decoration-thickness:6px;text-decoration-color:#e5484d;', row);
    return { row, name };
  });
  const sub = mk(FONT + 'position:absolute;left:540px;top:1460px;width:1040px;text-align:center;font-size:58px;white-space:pre-line;font-weight:700;line-height:1.25;color:#fff;-webkit-text-stroke:12px #000;paint-order:stroke fill;will-change:transform;');
  const order = (t) => (t < GOAL_T ? [0, 1, 2, 3, 4] : [4, 0, 1, 2, 3]);
  return function draw(t) {
    // 順位表
    const ord = order(t);
    rows.forEach((r, j) => {
      const i = ord[j], gr = grabOf(i), out = gr && t >= gr.t + 0.1, win = i === 4 && t >= GOAL_T;
      r.name.textContent = TL.NAMES[i];
      r.name.style.color = win ? '#ffe033' : out ? '#7a7a7a' : '#fff';
      r.name.style.textDecorationLine = out ? 'line-through' : 'none';
      r.name.style.fontSize = (win ? 48 : 44) + 'px';
      const popAt = win ? GOAL_T : gr ? gr.t + 0.1 : -9;
      r.row.style.transform = `scale(${pop(t - popAt)})`;
    });
    board.style.transform = `scale(${t >= GOAL_T ? 1 + 0.12 * Math.exp(-(t - GOAL_T) * 6) : 1})`;
    // 字幕
    const v = TL.VOICE.find(([a, , d]) => t >= a && t < a + d + 0.25);
    sub.style.opacity = v ? 1 : 0;
    if (v) { sub.textContent = v[3] ?? v[1]; sub.style.fontSize = (Math.max(...sub.textContent.split('\n').map(x => x.length)) > 16 ? 52 : 58) + 'px'; sub.style.transform = `translate(-50%,-50%) scale(${1 + 0.12 * Math.exp(-(t - v[0]) * 14)})`; }
  };
}

export default function ({ ui }) {
  const stage = createStage(), shop = buildShop(stage), text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    stage.draw(shop, t, FPS);
    ui.title(t, '回転寿司<br><b>レース実況</b>', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '回転寿司レース実況', { from: TL.HEADER[0], to: TL.HEADER[1] });
    text(t);
  }
  return { frame };
}
