// 040 絶対に入らないゴミ箱シュート
// 台本は script.md。時刻は timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights, canvasTex } from '../../lib/parts.js';
import { TAU, clamp, lerp, sstep } from '../../lib/util.js';
import { DUR, FPS, NT, TS, REL, CLOSE, GAP, RATE, uOf, E, T } from './timeline.js';

export const meta = { title: '絶対に入らないゴミ箱シュート', duration: DUR, fps: FPS };

const B = V3(-1.4, 0, -7), R = 0.65, HB = 1.6, PR = 0.22, CEIL = 6.4, FLOOR_Y = PR;
const HERO_END = V3(B.x + 0.45, 0, -5.6);

// しわのある紙くず。頂点の位置だけから決まるずらしなので、面が割れない
function makePaper(seed) {
  const geo = new THREE.IcosahedronGeometry(PR, 2), p = geo.attributes.position, v = V3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const n = v.clone().normalize();
    const k = 1 + 0.11 * Math.sin(n.x * 7.1 + seed) * Math.cos(n.y * 6.3 - seed * 0.7) + 0.07 * Math.sin(n.z * 11.3 + n.x * 5.0 + seed * 1.3);
    v.copy(n).multiplyScalar(PR * k); p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, M(0xf4f4ef, { roughness: 0.85, flatShading: true }));
  const g = new THREE.Group(); g.add(m); return g;
}

// 網目のゴミ箱。足（3投目）とふた（6投目）つき
function makeBin() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const net = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#ffffff'; c.lineWidth = 34; c.strokeRect(0, 0, w, h); }, [22, 7]);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.86, HB, 48, 1, true), M(0x8e98a3, { map: net, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 }));
  wall.position.y = HB / 2; wall.receiveShadow = true; body.add(wall);
  const metal = M(0xc9d0d8, { metalness: 0.7, roughness: 0.3 });
  const rim = mesh(new THREE.TorusGeometry(R, 0.045, 12, 64), metal); rim.rotation.x = Math.PI / 2; rim.position.y = HB; body.add(rim);
  const rim2 = mesh(new THREE.TorusGeometry(R * 0.86, 0.035, 10, 64), metal); rim2.rotation.x = Math.PI / 2; rim2.position.y = 0.03; body.add(rim2);
  const bottom = mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.04, 48), M(0x6b7480, { metalness: 0.4, roughness: 0.5 })); bottom.position.y = 0.02; body.add(bottom);
  // 足：胴の下に2本、付け根を軸に振れる
  const legs = [-0.25, 0.25].map(x => {
    const p = new THREE.Group(); p.position.set(x, 0.02, 0); body.add(p);
    const l = mesh(new THREE.CapsuleGeometry(0.09, 0.22, 6, 12), metal); l.position.y = -0.2; p.add(l);
    const f = mesh(new THREE.SphereGeometry(0.12, 14, 10), metal); f.scale.set(1, 0.55, 1.4); f.position.set(0, -0.36, 0.06); p.add(f);
    p.scale.setScalar(0); return p;
  });
  // ふた：奥の縁を軸に回る。rotation.x = -π/2 で立つ、0 で閉じる
  const lid = new THREE.Group(); lid.position.set(0, HB + 0.04, -R); body.add(lid);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.06, R + 0.06, 0.04, 48), new THREE.MeshPhysicalMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0, clearcoat: 1 }));
  disc.position.z = R; lid.add(disc);
  const ring = mesh(new THREE.TorusGeometry(R + 0.06, 0.02, 8, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x99ccff, emissiveIntensity: 0.9 }), false); ring.rotation.x = Math.PI / 2; ring.position.z = R; lid.add(ring);
  const knob = mesh(new THREE.SphereGeometry(0.09, 16, 10), new THREE.MeshPhysicalMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.8, roughness: 0.05 }), false); knob.scale.y = 0.6; knob.position.set(0, 0.04, R); lid.add(knob);
  lid.scale.setScalar(0);
  return { g, body, legs, lid };
}

// カラス：+z が前。翼は x 方向に伸び、z 軸まわりに羽ばたく
function makeCrow() {
  const g = new THREE.Group(), black = M(0x1d1f26, { roughness: 0.45, metalness: 0.2 });
  const body = mesh(new THREE.SphereGeometry(1, 24, 16), black); body.scale.set(0.3, 0.27, 0.55); g.add(body);
  const head = mesh(new THREE.SphereGeometry(0.21, 20, 14), black); head.position.set(0, 0.14, 0.5); g.add(head);
  const beak = mesh(new THREE.ConeGeometry(0.08, 0.3, 12), M(0x2e3038, { roughness: 0.3 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.1, 0.78); g.add(beak);
  for (const x of [-0.11, 0.11]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); e.position.set(x, 0.2, 0.65); g.add(e); }
  const tail = mesh(new THREE.BoxGeometry(0.34, 0.04, 0.4), black); tail.position.set(0, 0.02, -0.65); tail.rotation.x = -0.2; g.add(tail);
  const wings = [1, -1].map(s => {
    const p = new THREE.Group(); p.position.set(0.22 * s, 0.1, 0.05); g.add(p);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.32, 0, 0, -0.3, 1.1 * s, 0, -0.35, 0.8 * s, 0, 0.12], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.computeVertexNormals();
    p.add(mesh(geo, M(0x1d1f26, { side: THREE.DoubleSide, roughness: 0.5 }))); return { p, s };
  });
  const tip = new THREE.Object3D(); tip.position.set(0, 0.02, 1.02); g.add(tip);
  return { g, tip, flap(a) { for (const { p, s } of wings) p.rotation.z = s * a; } };
}

// 立ち姿の人物の脚を、太もも・すねの2段に付け替える（座る・歩く用）
function twoStepLegs(f) {
  const old = f.inner.children.filter(o => o.isMesh && o.geometry.type === 'CapsuleGeometry' && Math.abs(o.position.y - 0.54) < 1e-6);
  for (const o of old) f.inner.remove(o);
  const pants = M(0x2b3140), shoe = M(0x3a2a22, { roughness: 0.5 });
  return [-0.22, 0.22].map(x => {
    const hip = new THREE.Group(); hip.position.set(x, 1.0, 0); f.inner.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.17, 0.22, 6, 12), pants); th.position.y = -0.25; hip.add(th);
    const knee = new THREE.Group(); knee.position.y = -0.5; hip.add(knee);
    const sh = mesh(new THREE.CapsuleGeometry(0.15, 0.22, 6, 12), pants); sh.position.y = -0.25; knee.add(sh);
    const ft = mesh(new THREE.BoxGeometry(0.26, 0.12, 0.42), shoe); ft.position.set(0, -0.44, 0.08); knee.add(ft);
    return { hip, knee };
  });
}

// 床ではねる放り投げ。p0 から速度 v、重力 g。経過 tau の位置
function bal(p0, v, g, tau, rest = 0.35) {
  let x = p0.x, y = p0.y, z = p0.z, vx = v.x, vy = v.y, vz = v.z, tt = tau;
  for (let k = 0; k < 4; k++) {
    const s = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (y - FLOOR_Y)))) / g;
    if (tt < s) return V3(x + vx * tt, y + vy * tt - 0.5 * g * tt * tt, z + vz * tt);
    x += vx * s; z += vz * s; y = FLOOR_Y; vy = -(vy - g * s) * rest; vx *= 0.55; vz *= 0.55; tt -= s;
  }
  const k = 1 - Math.exp(-3 * tt); return V3(x + vx / 3 * k, FLOOR_Y, z + vz / 3 * k);
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xe8e2d4);
  const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [5, 14, 4], range: 11, env: 0.6 });

  // 部屋：タイルの床、壁、天井、窓
  const floorT = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#7c8796'; c.fillRect(0, 0, w, h); c.fillStyle = '#86919f'; c.fillRect(0, 0, w / 2, h / 2); c.fillRect(w / 2, h / 2, w / 2, h / 2); c.strokeStyle = 'rgba(40,45,55,.35)'; c.lineWidth = 4; c.strokeRect(0, 0, w, h); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); }, [12, 12]);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xffffff, { map: floorT, roughness: 0.8 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wallM = M(0xe8e2d4, { roughness: 0.9 });
  const back = mesh(new THREE.PlaneGeometry(30, 12), wallM, false); back.position.set(0, 5, -11); scene.add(back);
  const right = mesh(new THREE.PlaneGeometry(30, 12), wallM, false); right.position.set(5.5, 5, -2); right.rotation.y = -Math.PI / 2; scene.add(right);
  const left = mesh(new THREE.PlaneGeometry(30, 12), wallM, false); left.position.set(-7, 5, -2); left.rotation.y = Math.PI / 2; scene.add(left);
  const base = mesh(new THREE.BoxGeometry(30, 0.25, 0.05), M(0x5b5f68), false); base.position.set(0, 0.125, -10.97); scene.add(base);
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), M(0xf2efe8, { roughness: 0.9 }), false); ceil.rotation.x = Math.PI / 2; ceil.position.y = CEIL; scene.add(ceil);
  for (const [x, z] of [[-2, -2.5], [2, -2.5], [-2, -7.5], [2, -7.5]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8e8, emissiveIntensity: 1.2 })); p.position.set(x, CEIL - 0.02, z); scene.add(p); }
  const skyT = canvasTex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb8f5'); gr.addColorStop(1, '#d8ecff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, r] of [[60, 80, 26], [90, 72, 32], [125, 84, 24], [180, 150, 20], [205, 142, 26]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.4), new THREE.MeshBasicMaterial({ map: skyT })); win.position.set(-3.2, 3.8, -10.97); scene.add(win);
  const frameM = M(0xfafafa, { roughness: 0.5 });
  for (const [w, h, x, y] of [[3.2, 0.12, 0, 1.26], [3.2, 0.12, 0, -1.26], [0.12, 2.6, 1.56, 0], [0.12, 2.6, -1.56, 0], [0.08, 2.4, 0, 0]]) { const b = mesh(new THREE.BoxGeometry(w, h, 0.1), frameM, false); b.position.set(-3.2 + x, 3.8 + y, -10.92); scene.add(b); }
  // ホワイトボード
  const wb = mesh(new THREE.BoxGeometry(3.4, 1.8, 0.06), M(0xffffff, { roughness: 0.3 }), false); wb.position.set(2.2, 3.4, -10.95); scene.add(wb);

  // 机・モニター（主人公の右）、ほかの机
  const desk = (x, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    const top = mesh(new THREE.BoxGeometry(2.2, 0.12, 1.4), M(0xb98a5a, { roughness: 0.55 })); top.position.y = 1.45; g.add(top);
    for (const [lx, lz] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) { const l = mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), M(0x555a66, { metalness: 0.5 })); l.position.set(lx, 0.7, lz); g.add(l); }
    const mon = mesh(new THREE.BoxGeometry(1.2, 0.78, 0.07), M(0x22252b)); mon.position.set(0, 2.1, -0.35); g.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.68), new THREE.MeshStandardMaterial({ color: 0x2a6fd6, emissive: 0x1f5fc0, emissiveIntensity: 0.6 })); scr.position.set(0, 2.1, -0.31); g.add(scr);
    const st = mesh(new THREE.BoxGeometry(0.1, 0.25, 0.1), M(0x22252b)); st.position.set(0, 1.62, -0.38); g.add(st);
    return g;
  };
  desk(2.0, 0.0, Math.PI / 2 + Math.PI);
  desk(3.6, -9.6, 0);
  // 観葉植物
  const pot = mesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 20), M(0xd9d4c7)); pot.position.set(-4.6, 0.3, -10.0); scene.add(pot);
  for (let k = 0; k < 7; k++) { const lf = mesh(new THREE.SphereGeometry(0.38, 14, 10), M(0x3f8f4a)); lf.scale.set(0.6, 1.3, 0.6); const a = k * TAU / 7; lf.position.set(-4.6 + 0.3 * Math.cos(a), 1.0 + 0.15 * (k % 3), -10.0 + 0.3 * Math.sin(a)); lf.rotation.z = 0.35 * Math.cos(a); lf.rotation.x = 0.35 * Math.sin(a); scene.add(lf); }

  // いす
  const chair = new THREE.Group(); scene.add(chair);
  const seat = mesh(new THREE.BoxGeometry(1.0, 0.12, 1.0), M(0x3a3f4b)); seat.position.y = 0.78; chair.add(seat);
  const backr = mesh(new THREE.BoxGeometry(1.0, 0.8, 0.12), M(0x3a3f4b)); backr.position.set(0, 1.35, 0.55); chair.add(backr);
  const post = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.7, 10), M(0x555a66, { metalness: 0.6 })); post.position.y = 0.38; chair.add(post);
  for (let k = 0; k < 5; k++) { const a = k * TAU / 5, l = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), M(0x555a66, { metalness: 0.6 })); l.position.set(0.22 * Math.sin(a), 0.06, 0.22 * Math.cos(a)); l.rotation.y = a; chair.add(l); }

  // 主人公
  const hero = makeFigure({ standing: true, shirt: 0x2f7df6 }); hero.g.rotation.y = Math.PI; scene.add(hero.g);
  const legs = twoStepLegs(hero);

  // ゴミ箱、紙くず、カラス
  const bin = makeBin(); bin.g.position.copy(B); scene.add(bin.g);
  const papers = Array.from({ length: NT }, (_, i) => { const p = makePaper(1.3 + i * 2.1); scene.add(p); return p; });
  const paper2 = makePaper(9.7); scene.add(paper2);
  const crow = makeCrow(); crow.g.scale.setScalar(1.25); scene.add(crow.g);

  const handPos = () => { hero.g.updateMatrixWorld(true); return hero.armR.localToWorld(V3(0, -0.86, 0.12)); };

  // 投げる腕の角度（τ = t − ts）
  const ARM_REST = -0.35, ARM_READY = -1.1, ARM_BACK = -3.4, ARM_REL = -2.4;
  function throwArm(tau, i) {
    if (tau < -0.8) return ARM_REST;
    if (tau < 0) return i === 0 ? ARM_READY : lerp(ARM_REST, ARM_READY, sstep(-0.8, -0.5, tau));
    if (tau < 0.22) return lerp(ARM_READY, ARM_BACK, sstep(0, 0.22, tau));
    if (tau < REL) return lerp(ARM_BACK, ARM_REL, (tau - 0.22) / (REL - 0.22));
    if (tau < 0.45) return lerp(ARM_REL, -1.3, (tau - REL) / 0.15);
    return lerp(-1.3, ARM_REST, sstep(0.45, 1.1, tau));
  }

  // 放した点（座った姿、腕 ARM_REL）
  hero.armR.rotation.x = ARM_REL; const P0 = handPos(); hero.armR.rotation.x = ARM_REST;

  // 各投の狙い点と弧の高さ
  const AIM = [
    { q: V3(0, HB + 0.12, R + 0.14), h: 1.2 },   // 縁の手前に当たる
    { q: V3(0, HB + 0.24, R), h: 1.2 },          // 縁に乗る
    { q: V3(0, HB + 0.35, 0), h: 1.2 },          // 真ん中
    { q: V3(0, HB + 0.35, 0), h: 1.2 },
    { q: V3(0, HB + 0.35, 0.1), h: 1.2 },
    { q: V3(0, HB + 0.06 + PR, 0), h: 3.0, vert: true },
  ].map(a => ({ ...a, q: a.q.clone().add(B) }));
  function path(i, u) {
    const { q, h, vert } = AIM[i], kh = vert ? 1 - (1 - u) ** 2 : u;
    return V3(lerp(P0.x, q.x, kh), lerp(P0.y, q.y, u) + 4 * h * u * (1 - u), lerp(P0.z, q.z, kh));
  }
  const vEnd = i => { const { q, h } = AIM[i]; return V3(q.x - P0.x, q.y - P0.y - 4 * h, q.z - P0.z).multiplyScalar(RATE); };
  const gEq = i => 8 * AIM[i].h * RATE * RATE;
  const uAt = (i, t) => uOf(t - TS[i] - REL);

  // 3投目：ゴミ箱がよける。4投目：カラス。5投目：ぶつかる
  const G4 = E[3] - 0.12, C5 = E[4] - 0.1;
  const grab4 = path(3, uAt(3, G4)), hit5 = path(4, uAt(4, C5));
  const CROW_S = V3(-3.2, 3.8, -10.8), CROW_X = V3(6, 5.6, -3.5);
  const bez = (a, c, b, k) => V3().copy(a).multiplyScalar((1 - k) ** 2).add(c.clone().multiplyScalar(2 * k * (1 - k))).add(b.clone().multiplyScalar(k * k));
  function crowAt(t) {
    if (t < G4 - 0.7 || t > G4 + 1.0) return null;
    if (t < G4) { const k = (t - (G4 - 0.7)) / 0.7, c = CROW_S.clone().add(grab4).multiplyScalar(0.5).add(V3(0, 1.2, 0)); return { p: bez(CROW_S, c, grab4, k), q: bez(CROW_S, c, grab4, Math.min(1, k + 0.05)) }; }
    const k = (t - G4) / 1.0, c = grab4.clone().add(V3(1.2, 0.2, 1.4)); return { p: bez(grab4, c, CROW_X, k), q: bez(grab4, c, CROW_X, k + 0.05) };
  }

  // ふたの上の紙（6投目のあと）
  const onLid = V3(0, HB + 0.06 + PR, 0).add(B);

  // 紙 i の位置。null は見えない
  function paperAt(i, t) {
    const ts = TS[i], tau = t - ts;
    if (i > 0 && tau < -0.8) return null;
    if (tau < REL) return { p: handPos(), r: 0 };
    const u = uAt(i, t), e = E[i], s = t - e;
    if (i === 3 && t >= G4) { const c = crowAt(t); if (!c) return null; crow.g.updateMatrixWorld(true); return { p: crow.tip.getWorldPosition(V3()).add(V3(0, -0.05, 0)), r: 0 }; }
    if (i === 4 && t >= C5) return { p: bal(hit5, V3(0.8, 3.0, 3.0), 14, t - C5), r: 6 * (t - C5) };
    if (t < e) return { p: path(i, u), r: 5 * u };
    if (i === 0) return { p: bal(path(0, 1), V3(0.6, 2.8, 1.4), 14, s), r: 5 + 7 * s };
    if (i === 1) {
      if (s < 0.9) { const ph = TAU * sstep(0, 0.9, s); return { p: V3(R * Math.sin(ph), HB + 0.24, R * Math.cos(ph)).add(B), r: 5 + ph * 2 }; }
      return { p: bal(V3(0, HB + 0.24, R).add(B), V3(0.4, 0.8, 1.9), 14, s - 0.9), r: 18 + 6 * (s - 0.9) };
    }
    if (i === 2) return { p: bal(path(2, 1), vEnd(2).add(V3(2.0, 0, 0)), gEq(2), s, 0.3), r: 5 + 6 * s };
    // i === 5：ふたに乗る → 拾われる → 浮く
    if (t < T.pick) return { p: onLid.clone().add(V3(0, 0.16 * Math.exp(-6 * s) * Math.abs(Math.sin(Math.PI * s / 0.16)), 0)), r: 5 };
    if (t < T.drop) { const k = sstep(T.pick, T.pick + 0.2, t); return { p: onLid.clone().lerp(handPos(), k), r: 5 }; }
    hero.armR.rotation.x = -2.0; const h0 = handPos();
    const k = sstep(T.drop, T.stick, t), top = CEIL - PR * 0.85;
    return { p: V3(h0.x + 0.15 * Math.sin(TAU * 0.8 * (t - T.drop)) * (1 - k), lerp(h0.y, top, k), h0.z), r: 5 + k };
  }

  // カメラ：場面ごとの (位置, 注視点, fov)。shot 内で 4% 寄る
  const WIDE = { p: V3(-1.2, 5.3, 4.8), l: V3(-0.4, 1.7, -4.2), f: 42 };
  const CLOSES = [
    { p: V3(5.4, 2.3, 1.2), l: V3(0, 1.6, 0.75) },
    { p: V3(3.0, 3.8, 2.0), l: V3(0, 1.4, 0.2) },
    { p: V3(1.8, 2.6, 5.2), l: V3(0.9, 1.3, -0.4) },
    { p: V3(1.6, 2.6, 4.6), l: V3(-0.4, 2.0, -0.6) },
    { p: V3(5.0, 2.2, 2.0), l: V3(0, 2.0, 0.2) },
    { p: V3(3.6, 2.9, 1.2), l: V3(0, 1.9, 0) },
  ].map(c => ({ p: c.p.add(B), l: c.l.add(B), f: 50 }));
  function shotAt(t) {
    const tq = Math.floor(t * FPS + 1e-4) / FPS;   // コマの先頭で場面を選ぶ（切り替えのコマが混ざらない）
    if (tq < T.stand) {
      const i = clamp(Math.floor((tq - TS[0]) / GAP), -1, NT - 1);
      if (i < 0) return { ...WIDE, a: 0, b: TS[0] + CLOSE };
      const ts = TS[i];
      if (tq < ts + CLOSE) return { ...WIDE, a: i ? ts : 0, b: ts + CLOSE };
      return { ...CLOSES[i], a: ts + CLOSE, b: i < NT - 1 ? ts + GAP : T.stand };
    }
    if (tq < T.walk1 + 0.2) return { p: V3(-1.2, 4.6, 4.6), l: V3(B.x + 0.4, 1.8, -5.5), f: 52, a: T.stand, b: T.walk1 + 0.2 };
    if (tq < T.endCam) { const k = sstep(T.drop, T.stick, t); return { p: V3(B.x - 3.6, 2.2, -1.4), l: V3(B.x + 0.4, lerp(2.2, 5.0, k), -6.6), f: 56, a: T.walk1 + 0.2, b: T.endCam }; }
    return { p: V3(B.x + 3.4, 1.1, -10.6), l: V3(B.x + 0.3, 3.7, -6.2), f: 70, a: T.endCam, b: DUR };
  }

  function update(t) {
    // 主人公：座って投げる → 立って歩く → 拾う → 手を離す
    const st = sstep(T.stand, T.walk0, t), wk = clamp((t - T.walk0) / (T.walk1 - T.walk0));
    hero.g.position.copy(V3().lerpVectors(V3(0, 0, 0), HERO_END, wk < 1 ? wk * wk * (3 - 2 * wk) * 0.3 + wk * 0.7 : 1));
    const walking = t > T.walk0 && t < T.walk1 + 0.15 ? Math.sin(Math.PI * clamp((t - T.walk0) / (T.walk1 + 0.15 - T.walk0))) ** 0.5 : 0;
    const ph = TAU * 2.4 * (t - T.walk0);
    legs.forEach((l, k) => {
      const sw = Math.sin(ph + k * Math.PI);
      l.hip.rotation.x = -Math.PI / 2 * (1 - st) - 0.55 * sw * walking;
      l.knee.rotation.x = Math.PI / 2 * (1 - st) + 0.7 * Math.max(0, sw) * walking;
    });
    hero.inner.position.y = 0.06 * Math.abs(Math.sin(ph)) * walking;
    let armR = ARM_REST, armL = -0.25, lean = 0;
    if (t < T.stand) { for (let i = NT - 1; i >= 0; i--) if (t >= TS[i] - 0.8 || i === 0) { armR = throwArm(t - TS[i], i); break; } }
    else {
      armR = ARM_REST + 0.5 * Math.sin(ph) * walking; armL = -0.25 - 0.5 * Math.sin(ph) * walking;
      armR = lerp(armR, -1.45, sstep(T.walk1, T.pick, t)); lean = 0.35 * sstep(T.walk1, T.pick, t) * (1 - sstep(T.pick + 0.1, T.lidOpen1, t));
      armR = lerp(armR, -2.0, sstep(T.pick + 0.1, T.lidOpen1, t));
    }
    hero.armR.rotation.x = armR; hero.armL.rotation.x = armL; hero.inner.rotation.x = lean;
    const flat = sstep(T.flat, T.flat + 0.12, t);
    for (const e of hero.eyes) e.scale.set(1 + 0.3 * flat, 1 - 0.82 * flat, 1);
    hero.mouth.scale.set(1 + 0.6 * flat, 0.5 - 0.25 * flat, 0.4);

    // ゴミ箱：3投目でよける、6投目でふた、最後にはねる
    const e2 = E[2], legK = sstep(e2 - 0.3, e2 - 0.2, t) * (1 - sstep(e2 + 1.2, e2 + 1.35, t));
    const stepK = sstep(e2 - 0.2, e2 + 0.05, t) * (1 - sstep(e2 + 0.8, e2 + 1.2, t));
    const stepping = Math.abs(Math.sin(Math.PI * sstep(e2 - 0.2, e2 + 0.05, t))) + Math.abs(Math.sin(Math.PI * sstep(e2 + 0.8, e2 + 1.2, t)));
    const hopK = clamp((t - T.hop) / (T.hopEnd - T.hop)), hop = 0.55 * Math.sin(Math.PI * hopK);
    const squash = 1 - 0.18 * (Math.exp(-(((t - T.hop) / 0.05) ** 2)) + Math.exp(-(((t - T.hopEnd - 0.04) / 0.06) ** 2)));
    bin.body.position.set(1.5 * stepK, 0.36 * legK + 0.22 * stepping + hop, 0);
    bin.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    bin.legs.forEach((p, k) => { p.scale.setScalar(legK); p.rotation.z = 0.5 * stepping * (k ? 1 : -1); });
    const e5 = E[5], lidShow = sstep(e5 - 0.45, e5 - 0.35, t) * (1 - sstep(T.lidOpen0 + 0.22, T.lidOpen1, t));
    bin.lid.scale.setScalar(Math.max(1e-4, lidShow));
    bin.lid.rotation.x = -Math.PI / 2 * (1 - sstep(e5 - 0.25, e5 - 0.1, t) + sstep(T.lidOpen0, T.lidOpen0 + 0.22, t));

    // カラス
    const c = crowAt(t);
    if (c) { crow.g.position.copy(c.p); crow.g.lookAt(c.q); crow.flap(0.9 * Math.sin(TAU * 7 * t)); crow.g.scale.setScalar(0.95); }
    else crow.g.scale.setScalar(1e-4);

    // 紙くず（人物の姿勢を決めたあとで手の位置を読む）
    const armNow = hero.armR.rotation.x;
    papers.forEach((m, i) => {
      const s = paperAt(i, t); hero.armR.rotation.x = armNow;
      if (!s) { m.scale.setScalar(1e-4); return; }
      const pop = i > 0 && t - TS[i] < -0.6 ? sstep(-0.8, -0.6, t - TS[i]) : 1;
      m.scale.setScalar(pop); m.position.copy(s.p); m.rotation.set(s.r, s.r * 0.7, s.r * 0.3);
      if (i === 5 && t > T.stick) m.scale.set(1.1, 0.8, 1.1);
    });
    // 5投目の中の紙
    const e4 = E[4];
    if (t < TS[4] + CLOSE || t > e4 + 3) paper2.scale.setScalar(1e-4);
    else {
      paper2.scale.setScalar(1);
      const start = V3(0.1, 0.25, -0.1).add(B);
      if (t < C5 - 0.3) paper2.position.copy(start);
      else if (t < C5) { const k = (t - (C5 - 0.3)) / 0.3; paper2.position.copy(start.clone().lerp(hit5.clone().add(V3(-0.15, 0.1, -0.15)), 1 - (1 - k) ** 2)); }
      else paper2.position.copy(bal(hit5.clone().add(V3(-0.15, 0.1, -0.15)), V3(-2.2, 3.2, -1.0), 14, t - C5));
      paper2.rotation.set(t * 4, t * 3, 0);
    }

    // カメラ
    const sh = shotAt(t), k = sstep(sh.a, sh.b, t);
    cam.fov = sh.f; cam.updateProjectionMatrix();
    cam.position.copy(sh.l).add(sh.p.clone().sub(sh.l).multiplyScalar(1 - 0.05 * k)); cam.lookAt(sh.l);
  }
  const anchors = {};
  const fast = t => { for (let i = 0; i < NT; i++) { const tau = t - TS[i]; if (tau > 0 && tau < 0.9) return 16; } return 8; };
  return { scene, cam, update, samples: fast, bloom: () => 0.18, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>絶対に入らない</b><br>ゴミ箱シュート', { from: 0, to: T.titleEnd });
    ui.header(t, '絶対に入らないゴミ箱シュート', { from: T.header, to: DUR });
    if (t >= T.titleEnd && t < T.endCam) {
      let n = 0, at = T.titleEnd;
      for (let i = 0; i < NT; i++) if (t >= TS[i]) { n = i + 1; at = Math.max(TS[i], T.titleEnd); }
      if (t >= T.pick) { n = 7; at = T.pick; }
      if (n) ui.counter(t, { pill: 'シュート', num: String(n), unit: '投目', popAt: at });
    }
    ui.stamp(t, [[T.stamp, '0／7', 1.4]]);
    ui.fade(t, DUR, 0.4);
  }
  return { frame };
}
