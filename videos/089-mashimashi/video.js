// 089 「マシマシで」と言ってしまった
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: '「マシマシで」と言ってしまった', duration: TL.DUR, fps: TL.FPS };
const { FPS, CUT, END, CHANT, POURS } = TL;
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);

// ============ もやし ============
const moyashiTex = (rep) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#e9e0c2'; g.fillRect(0, 0, w, h);
  const r = rng(5);
  for (let i = 0; i < 260; i++) {
    const x = r() * w, y = r() * h, a = r() * TAU, l = 26 + r() * 34, bend = (r() - 0.5) * 18;
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    g.strokeStyle = i % 5 === 0 ? '#bfae85' : i % 2 ? '#fffbea' : '#f3ecd3'; g.lineWidth = 5 + r() * 3; g.lineCap = 'round';
    for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) {
      g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo((x + x2) / 2 + bend + dx, (y + y2) / 2 + dy, x2 + dx, y2 + dy); g.stroke();
      if (i % 3 === 0) { g.fillStyle = '#e2c95a'; g.beginPath(); g.ellipse(x2 + dx, y2 + dy, 5, 4, a, 0, TAU); g.fill(); }
    }
  }
}, rep);
// 山の形：u（0=ふもと 1=頂上）→ 半径の割合。ふもとは少し内側から始まり、すぐ広がる
const profIn = u => (1 - u) ** 1.15 * (0.86 + 0.14 * sstep(0, 0.08, u));
const profOut = u => (1 - u) ** 1.15 * (0.9 + 0.1 * sstep(0, 0.05, u));
function heapGeo(prof, n = 64, u0 = 0, grow = 1) {
  const pts = [new THREE.Vector2(0, u0)];
  for (let i = 0; i <= n; i++) { const u = u0 + (1 - u0) * i / n; pts.push(new THREE.Vector2(Math.max(0.001, prof(u) * grow), u)); }
  const geo = new THREE.LatheGeometry(pts, 72);
  // でこぼこ（もやしの塊）
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + 0.05 * Math.sin(7 * a + 23 * y) + 0.035 * Math.sin(13 * a - 31 * y + 1.3);
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}
// 1本のもやし（細い茎と黄色い頭）。InstancedMesh 2つ
function makeSprouts(n, seed, len = 0.34, rad = 0.032) {
  const stem = new THREE.InstancedMesh(new THREE.CapsuleGeometry(rad, len, 3, 6), M(0xe6dfc6, { roughness: 0.7 }), n);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(rad * 1.3, 8, 6), M(0xe8d88a, { roughness: 0.5 }), n);
  for (const m of [stem, head]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; }
  const r = rng(seed), list = Array.from({ length: n }, () => ({ u: r() ** 1.3, a: r() * TAU, rx: r() * TAU, ry: r() * TAU, rz: r() * TAU, s: 0.7 + 0.6 * r(), d: r() }));
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V3(), pos = V3(), off = V3();
  return {
    stem, head, list,
    // place(i, item) → [位置, 拡大率] か null
    update(place) {
      list.forEach((it, i) => {
        const res = place(it, i);
        if (!res) { mtx.makeScale(0, 0, 0); stem.setMatrixAt(i, mtx); head.setMatrixAt(i, mtx); return; }
        const [p, s] = res; e.set(it.rx, it.ry, it.rz); q.setFromEuler(e);
        mtx.compose(p, q, sc.set(s * it.s, s * it.s, s * it.s)); stem.setMatrixAt(i, mtx);
        off.set(0, (len / 2 + rad) * s * it.s, 0).applyQuaternion(q); pos.copy(p).add(off);
        mtx.compose(pos, q, sc.set(s * it.s, s * it.s, s * it.s)); head.setMatrixAt(i, mtx);
      });
      stem.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
    },
  };
}
// 盛った直後に少し跳ねる
const easeOutBack = k => { const c = 1.9; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
// 高さ（m）→ 店内の単位。対数で補間
const IN_TABLE = [[0.15, 0.7], [0.3, 1.3], [1, 2.8], [4, 7], [20, 14], [1e4, 40]];
function inUnits(m) {
  if (m <= 0) return 0;
  if (m < IN_TABLE[0][0]) return IN_TABLE[0][1] * m / IN_TABLE[0][0];
  for (let i = 0; i < IN_TABLE.length - 1; i++) {
    const [ma, ua] = IN_TABLE[i], [mb, ub] = IN_TABLE[i + 1];
    if (m <= mb) return lerp(ua, ub, Math.log(m / ma) / Math.log(mb / ma));
  }
  return IN_TABLE.at(-1)[1];
}
// 時刻 t の高さ（単位つき）。盛った瞬間から 0.2 秒で次の高さへ跳ねる
function heightIn(t, conv) {
  const { m, at, prev } = TL.heightAt(t);
  const k = clamp((t - at) / 0.2);
  return lerp(conv(prev), conv(m), easeOutBack(k));
}
const lastChunk = t => { let c = null; for (const x of CHANT) if (t >= x.t) c = x; return c; };

// ============ 人物 ============
function makeCustomer() {
  const f = makeFigure({ shirt: 0x2f7df6 });
  const hair = mesh(new THREE.SphereGeometry(0.575, 28, 16, 0, TAU, 0, Math.PI * 0.62), M(0x3a2618, { roughness: 0.85 }));
  hair.rotation.x = -0.5; hair.position.set(0, 0.03, -0.04); f.head.add(hair);
  // 割りばし（世界に置き、手の位置から計算する）
  const sticks = new THREE.Group(), wood = M(0xd09a58, { roughness: 0.7 });
  f.halves = [-1, 1].map(s => { const p = new THREE.Group(); const b = mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), wood); b.position.y = 0.42; p.add(b); p.position.x = s * 0.026; sticks.add(p); p.userData.s = s; return p; });
  const bag = mesh(new THREE.BoxGeometry(0.13, 0.32, 0.07), M(0xc0392b, { roughness: 0.8 })); bag.position.y = 0.2; sticks.add(bag);
  sticks.scale.setScalar(1.7); f.sticks = sticks; f.bag = bag;
  return f;
}
function makeOwner() {
  const f = makeFigure({ shirt: 0x262626, standing: true });
  const white = M(0xe8e8e8, { roughness: 0.8 });
  const band = mesh(new THREE.TorusGeometry(0.535, 0.075, 10, 40), white); band.rotation.x = Math.PI / 2; band.position.y = 0.2; f.head.add(band);
  for (const s of [-1, 1]) { const k = mesh(RB(0.12, 0.34, 0.08, 0.03), white); k.position.set(s * 0.1, 0.05, -0.58); k.rotation.z = s * 0.5; f.head.add(k); }
  const knot = mesh(new THREE.SphereGeometry(0.1, 12, 8), white); knot.position.set(0, 0.2, -0.56); f.head.add(knot);
  // 前かけ
  const apron = mesh(RB(0.95, 1.15, 0.08, 0.03), M(0x1f2f5a, { roughness: 0.8 })); apron.position.set(0, 1.2, 0.46); f.inner.add(apron);
  // まゆ（真顔）
  const browM = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03), browM); b.position.set(s * 0.2, 0.2, 0.5); b.rotation.z = s * -0.18; f.head.add(b); }
  f.mouth.scale.set(2.0, 0.3, 0.4);
  // 手に持つもやしの塊
  const clump = new THREE.Group(); clump.position.set(0, 0.25, 0.1); f.inner.add(clump);
  f.clump = clump;
  return f;
}

// ============ 店の中 ============
const woodTex = (base, line, rep) => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); const r = rng(9);
  g.strokeStyle = line; g.lineWidth = 2; for (let i = 0; i < 18; i++) { const y = r() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 6, w * 0.6, y - 6, w, y + 2); g.stroke(); }
}, rep);
const menuTex = text => canvasTex(96, 256, (g, w, h) => {
  g.fillStyle = '#f5e6c4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#5a3a1e'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#222'; g.font = 'bold 54px "Noto Sans CJK JP"'; g.textAlign = 'center';
  [...text].forEach((c, i) => g.fillText(c, w / 2, 62 + i * 58));
});
const bowlTex = () => canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#fafafa'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, 6, w, 10);
  g.strokeStyle = '#c0392b'; g.lineWidth = 4;
  for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 50); g.lineTo(x, 26); g.lineTo(x + 22, 26); g.lineTo(x + 22, 44); g.lineTo(x + 8, 44); g.lineTo(x + 8, 34); g.stroke(); }
});

const BOWL = { x: 0, y: 1.45, z: 0.3, r: 0.6, h: 0.44 };
const RIM = BOWL.y + BOWL.h;
const CEIL = 5.6;
const R_IN = hu => Math.min(1.05, 0.66 + 0.05 * hu);

function buildIn(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x3a2a1c);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.6, sun: 1.15, pos: [3, 12, 7], range: 7 });

  // 床・壁・天井
  const floor = mesh(new THREE.PlaneGeometry(30, 30), M(0x5a5450, { roughness: 0.9 }), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(30, 12), M(0xd9c7a2, { roughness: 0.9 }), false); wall.position.set(0, 6, -2.8); scene.add(wall);
  const tile = mesh(new THREE.PlaneGeometry(30, 1.6), M(0xf2f2ee, { roughness: 0.4 }), false); tile.position.set(0, 2.3, -2.78); scene.add(tile);
  ['ラーメン', 'ヤサイ', 'ニンニク', 'アブラ', 'カラメ', 'ぎょうざ'].forEach((s, i) => {
    const m = mesh(new THREE.BoxGeometry(0.42, 1.12, 0.04), M(0xffffff, { map: menuTex(s), roughness: 0.8 }), false);
    m.position.set(-2.4 + 0.96 * i, 4.15, -2.75); scene.add(m);
  });
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), M(0xffffff, { map: woodTex('#7a5634', '#5b3d22', [6, 24]), roughness: 0.85 }), false);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = CEIL; scene.add(ceil);
  for (let i = -3; i <= 3; i++) { const b = mesh(new THREE.BoxGeometry(30, 0.25, 0.3), M(0x4a301b)); b.position.set(0, CEIL - 0.12, i * 1.8); scene.add(b); }
  // 天井の穴（4m で開く）
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 18), new THREE.MeshBasicMaterial({ color: 0x0c0806 }));
  hole.rotation.x = Math.PI / 2; hole.position.set(BOWL.x, CEIL - 0.26, BOWL.z); scene.add(hole);
  // ちょうちん
  for (const x of [-2.2, 2.2]) {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), new THREE.MeshBasicMaterial({ color: 0xff6a4a })); l.scale.y = 1.3; l.position.set(x, 4.8, -0.6); scene.add(l);
  }
  // カウンター
  const counter = mesh(new THREE.BoxGeometry(9, 1.45, 1.6), M(0xffffff, { map: woodTex('#b07a45', '#8a5a2e', [3, 1]), roughness: 0.6 })); counter.position.set(0, 0.725, 0.2); scene.add(counter);
  const counterTop = mesh(new THREE.BoxGeometry(9.2, 0.08, 1.8), M(0x6b4325, { roughness: 0.4 })); counterTop.position.set(0, 1.45, 0.2); scene.add(counterTop);
  // 小物（コップ、調味料）
  const glass = mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.42, 20), M(0xcfe8ff, { roughness: 0.05, transparent: true, opacity: 0.55 })); glass.position.set(-1.25, 1.7, 0.75); scene.add(glass);
  for (const [x, c] of [[1.35, 0xc0392b], [1.65, 0x222222], [1.95, 0xe8c040]]) { const b = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.45, 14), M(c, { roughness: 0.4 })); b.position.set(x, 1.72, -0.25); scene.add(b); }
  // どんぶり
  const bowl = new THREE.Group(); bowl.position.set(BOWL.x, BOWL.y, BOWL.z); scene.add(bowl);
  const prof = []; for (let i = 0; i <= 12; i++) { const k = i / 12; prof.push(new THREE.Vector2(0.3 + 0.3 * Math.sin(k * Math.PI / 2) ** 0.8, k * BOWL.h)); }
  const outer = mesh(new THREE.LatheGeometry(prof, 48), M(0xffffff, { map: bowlTex(), roughness: 0.25, side: THREE.DoubleSide })); bowl.add(outer);
  const foot = mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.06, 32), M(0xf4f4f4)); foot.position.y = 0.03; bowl.add(foot);
  const soup = mesh(new THREE.CircleGeometry(0.56, 40), M(0x9a5a22, { roughness: 0.2 })); soup.rotation.x = -Math.PI / 2; soup.position.y = BOWL.h - 0.06; bowl.add(soup);
  for (let i = 0; i < 7; i++) { const n = mesh(new THREE.TorusGeometry(0.2 + 0.03 * (i % 3), 0.025, 6, 24, Math.PI * 1.2), M(0xf0d070)); n.rotation.set(-Math.PI / 2, 0, i * 0.9); n.position.set(0.08 * Math.cos(i), BOWL.h - 0.045, 0.08 * Math.sin(i)); bowl.add(n); }

  // もやしの山
  const heap = mesh(heapGeo(profIn), M(0xd8cfb0, { map: moyashiTex([5, 4]), roughness: 0.6 })); heap.position.set(BOWL.x, RIM - 0.08, BOWL.z); scene.add(heap);
  const sprouts = makeSprouts(700, 21); scene.add(sprouts.stem, sprouts.head);
  // 落ちてくる塊（盛るたび）
  const fall = makeSprouts(30, 33); scene.add(fall.stem, fall.head);
  // 天井のかけら
  const r = rng(44), debris = Array.from({ length: 16 }, () => ({ a: r() * TAU, d: 0.5 + r() * 1.1, vy: 1 + r() * 2.5, vr: 0.6 + r() * 1.6, s: 0.6 + r() * 0.8, rot: r() * TAU }));
  const debrisM = debris.map(d => { const m = mesh(new THREE.BoxGeometry(0.5 * d.s, 0.08, 0.3 * d.s), M(0x7a5634, { roughness: 0.85 })); scene.add(m); return m; });

  // 人物
  const cust = makeCustomer(); cust.g.position.set(-0.6, 0, 2.15); cust.g.rotation.y = Math.PI; scene.add(cust.g, cust.sticks);
  const owner = makeOwner(); owner.g.position.set(1.15, 0, -1.4); scene.add(owner.g);
  // チャーシュー
  const chashu = new THREE.Group(); scene.add(chashu);
  const cm = mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.07, 32), M(0xd99a80, { roughness: 0.5 })); chashu.add(cm);
  const rind = mesh(new THREE.TorusGeometry(0.255, 0.04, 8, 32), M(0x7a3d1e, { roughness: 0.4 })); rind.rotation.x = Math.PI / 2; chashu.add(rind);
  const fat = mesh(new THREE.TorusGeometry(0.13, 0.025, 6, 24), M(0xf2dccf, { roughness: 0.5 })); fat.rotation.x = Math.PI / 2; fat.position.y = 0.036; chashu.add(fat);

  // ふもとの点（u 0..1、向き a）→ 世界座標
  const surf = (u, a, hu, R, out = 0) => V3(BOWL.x + Math.cos(a) * (profIn(u) * R + out), RIM - 0.08 + u * hu, BOWL.z + Math.sin(a) * (profIn(u) * R + out));
  const FRONT = Math.PI / 2 - 0.75;   // 客のほう（+z）から +x 寄り（カメラから見える側）
  const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();

  function update(t) {
    const last = t >= CUT.in2;
    // ---- 山 ----
    const hu = heightIn(t, inUnits), R = R_IN(hu);
    heap.visible = hu > 0.01; heap.scale.set(R, Math.max(0.001, hu), R);
    sprouts.update(it => {
      if (hu < 0.01) return null;
      const y = RIM - 0.08 + it.u * hu; if (y > CEIL) return null;
      return [surf(it.u, it.a, hu, R, -0.03), 0.75 + 0.2 * Math.min(1, hu / 2)];
    });
    // 盛った塊が落ちてくる（店主の手から山の上へ）
    const p = POURS.filter(x => x.t <= t + 0.26 && x.t > t - 0.02).at(-1);
    fall.update((it, i) => {
      if (!p || last) return null;
      const k = clamp((t - (p.t - 0.26)) / 0.26), top = Math.min(CEIL - 0.3, RIM + inUnits(TL.heightAt(p.t - 0.001).m));
      const from = V3(0.75, 3.3, -0.6), to = V3(BOWL.x, top + 0.2, BOWL.z);
      const c = from.clone().lerp(to, k); c.y += 1.2 * Math.sin(Math.PI * k) * (top > 3.3 ? 1.5 : 0.6);
      const a = it.a, rr = 0.28 * it.d;
      return [c.add(V3(Math.cos(a) * rr, (it.u - 0.5) * 0.3, Math.sin(a) * rr)), 1];
    });
    // ---- 天井の穴とかけら ----
    const broke = t >= TL.LAND[1][0];
    const rC = profIn(clamp((CEIL - RIM) / Math.max(hu, 0.01))) * R;
    hole.visible = broke; hole.scale.setScalar(rC + 0.45);
    debris.forEach((d, i) => {
      const m = debrisM[i]; if (!broke) { m.visible = false; return; }
      const tau = t - TL.LAND[1][0], x = BOWL.x + Math.cos(d.a) * (rC + d.d), z = BOWL.z + Math.sin(d.a) * (rC + d.d);
      const ground = (z > -0.6 && z < 1.1 && Math.abs(x) < 4.5) ? 1.53 : 0.05;
      const y = Math.max(ground, CEIL - 0.3 + d.vy * tau - 9 * tau * tau);
      m.visible = true; m.position.set(x, y, z); const spin = y > ground ? tau : (d.vy + Math.sqrt(d.vy * d.vy + 36 * (CEIL - 0.3 - ground))) / 18;
      m.rotation.set(d.rot + d.vr * spin * 3, d.rot, d.vr * spin * 2);
    });

    // ---- 店主 ----
    // うなずき（連呼の区切りごと）、盛るときは両腕を前に出す
    const ch = lastChunk(t), nodT = ch && t < TL.CHANT_STOP ? t - ch.t : 9;
    owner.head.rotation.x = 0.22 * Math.sin(Math.PI * clamp(nodT / 0.28));
    const pp = POURS.filter(x => x.t <= t + 0.3).at(-1), pk = pp && !last ? clamp(1 - Math.abs(t - (pp.t - 0.12)) / 0.25) : 0;
    const w = sstep(0, 1, pk);
    owner.armR.rotation.set(lerp(-1.35, -2.1, w), 0, lerp(-0.85, -0.15, w));
    owner.armL.rotation.set(lerp(-1.25, -2.1, w), 0, lerp(0.95, 0.15, w));
    owner.inner.rotation.x = 0.12 * w;
    // 最後：チャーシューをのせる
    const ck = sstep(END.chashu0, END.chashu0 + 0.45, t) * (1 - sstep(END.chashu1 + 0.1, END.chashu1 + 0.6, t));
    if (last) { owner.armR.rotation.set(lerp(-1.35, -1.75, ck), lerp(0, 0.2, ck), lerp(-0.85, -0.05, ck)); owner.inner.rotation.x = 0.2 * ck; }
    // チャーシュー：手からふもとへ
    const footU = y => clamp(y / Math.max(hu, 0.01));
    const cp = surf(footU(0.28), FRONT, hu, R, 0.1);
    const hand = V3(0, -0.86, 0); owner.armR.localToWorld(hand);
    const placed = t >= END.chashu1;
    chashu.visible = last && t >= END.chashu0 + 0.2;
    const mv = sstep(END.chashu0 + 0.35, END.chashu1, t);
    chashu.position.copy(hand.clone().lerp(cp, mv));
    // のったら、ふもとの斜面に立てかける
    const lean = V3(Math.cos(FRONT) * Math.sin(1.15), Math.cos(1.15), Math.sin(FRONT) * Math.sin(1.15));
    chashu.quaternion.copy(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), lean), sstep(END.chashu1 - 0.25, END.chashu1, t)));

    // ---- 客 ----
    cust.armR.rotation.set(-1.15, 0, -0.2); cust.armL.rotation.set(-1.15, 0, 0.25);
    // 口：連呼の間はぱくぱく、END.close で閉じる
    const talking = TL.LINES.some(([a, , who, , say]) => who === '客' && t >= a && t < a + 0.28 + say.length * 0.09) || (t >= TL.CHANT0 && t < END.close);
    const mo = talking ? 0.5 + 0.5 * Math.abs(Math.sin(t * 19)) : 0;
    cust.mouth.scale.set(1.3, 0.4 + 2.2 * mo, 0.5);
    // 見上げる
    const look = sstep(END.look0, END.look1, t) * (1 - sstep(END.stick0 - 0.1, END.stick0 + 0.3, t) * 0.6);
    cust.head.rotation.x = -0.75 * look;
    // はしを割る・刺す
    const split = sstep(END.split, END.split + 0.12, t);
    for (const h of cust.halves) h.rotation.z = h.userData.s * 0.32 * split;
    cust.bag.visible = t < END.split - 0.3 || !last;
    const sk = sstep(END.stick0, END.stick1, t);
    // 左手（カメラから見える側）ではしを持ち、横に上げて見せる
    const raise = last ? sstep(END.split - 0.8, END.split - 0.4, t) * (1 - sk) : 0;
    cust.armL.rotation.set(lerp(-1.15, -2.3, raise) - 0.2 * sk, 0, lerp(0.25, -0.45, raise) - 0.2 * sk);
    cust.armL.updateMatrixWorld(true);
    const hp = V3(0, -0.86, 0); cust.armL.localToWorld(hp);
    const holdQ = new THREE.Quaternion().setFromEuler(tmpE.set(0, 0, -0.15));   // まっすぐ上に向けて持つ
    // 刺したあと：ふもとから外へ斜めに出る
    const SA = FRONT - 0.5, sdir = V3(0.8, 0.5, 0.35).normalize();
    const sp = surf(footU(0.3), SA, hu, R, 0).sub(sdir.clone().multiplyScalar(0.3));
    const stuckQ = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), sdir);
    cust.sticks.position.copy(hp.clone().lerp(sp, sk));
    cust.sticks.quaternion.copy(holdQ.clone().slerp(stuckQ, sk));
    cust.sticks.visible = last && t >= END.split - 0.8;
    for (const h of cust.halves) h.rotation.z = h.userData.s * lerp(0.32 * split, 0.06, sk);

    // ---- カメラ ----
    if (!last) {
      // 客の後ろから。連呼が始まると後ろへ引いて上を向き、天井まで入れる
      const z = sstep(5.0, 7.2, t), sh = 0.05 * Math.exp(-(((t - TL.LAND[1][0]) / 0.08) ** 2));
      cam.fov = 50; cam.updateProjectionMatrix();
      cam.position.set(lerp(0.75, 0.6, z) + sh, lerp(4.4, 3.2, z), lerp(6.6, 9.8, z));
      cam.lookAt(0.3, lerp(2.0, 3.6, z), lerp(-0.3, -0.4, z));
    } else {
      const z = sstep(CUT.in2, TL.DUR, t), up = sstep(END.look0, END.look1, t) * (1 - sstep(END.stick0 - 0.3, END.stick0 + 0.2, t));
      cam.fov = 50; cam.updateProjectionMatrix();
      cam.position.set(lerp(2.3, 2.0, z), 3.5, lerp(8.4, 7.6, z));
      cam.lookAt(0.35, lerp(2.6, 2.5, z) + 1.4 * up, 0);
    }
  }
  const anchors = { top: () => V3(BOWL.x, Math.min(CEIL - 0.6, RIM + heightIn(0, inUnits)), BOWL.z) };
  return {
    scene, cam, update,
    heapTop: t => V3(BOWL.x + 0.9, Math.min(CEIL - 0.8, RIM + heightIn(t, inUnits) * 0.6), BOWL.z),
    samples: t => (t >= TL.CHANT0 && t < CUT.out ? 10 : 6), bloom: () => 0.18, anchors,
  };
}

// ============ 店の外 ============
const skyTex = (top, bot) => canvasTex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const facadeTex = () => canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = '#4a3322'; g.fillRect(0, 0, w, h);
  // 看板
  g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, 96); g.fillStyle = '#fff'; g.font = 'bold 76px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('ラーメン', w / 2, 76);
  // のれん
  for (let i = 0; i < 4; i++) { g.fillStyle = '#1d2a55'; g.fillRect(96 + i * 82, 118, 76, 110); }
  g.fillStyle = '#fff'; g.font = 'bold 50px "Noto Sans CJK JP"'; ['ら', 'ー', 'め', 'ん'].forEach((c, i) => g.fillText(c, 134 + i * 82, 190));
  // 戸
  g.fillStyle = '#d9c7a2'; g.fillRect(110, 228, 290, 92); g.fillStyle = '#6b4a2e'; for (let x = 110; x <= 400; x += 72) g.fillRect(x, 228, 6, 92);
  g.fillStyle = '#ffe9b0'; g.fillRect(14, 140, 64, 120); g.fillRect(434, 140, 64, 120);
});
function buildOut(stage) {
  const scene = new THREE.Scene(); scene.background = skyTex('#3f8fe0', '#cfe6ff');
  scene.fog = new THREE.Fog(0xcfe6ff, 800, 9000);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 20000);
  lights(scene, stage, { amb: 0.7, sun: 1.6, pos: [40, 90, 70], range: 40 });
  const ground = mesh(new THREE.PlaneGeometry(40000, 40000), M(0x6f8f55, { roughness: 0.95 }), false); ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const road = mesh(new THREE.PlaneGeometry(4000, 12), M(0x4d5056, { roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 8); scene.add(road);
  const walk = mesh(new THREE.BoxGeometry(4000, 0.2, 2.5), M(0xb9b3a8)); walk.position.set(0, 0.1, 1.2); scene.add(walk);
  // 店
  const shop = new THREE.Group(); scene.add(shop);
  const body = mesh(new THREE.BoxGeometry(8, 5, 7), [M(0x8a6a4a), M(0x8a6a4a), M(0x5a3a26), M(0x5a3a26), M(0xffffff, { map: facadeTex(), roughness: 0.8 }), M(0x8a6a4a)]);
  body.position.set(0, 2.5, -3.5); shop.add(body);
  const roof = mesh(new THREE.BoxGeometry(8.8, 0.4, 7.8), M(0x3b3b44)); roof.position.set(0, 5.2, -3.5); shop.add(roof);
  for (const x of [-3.4, 3.4]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff5a3a })); l.scale.y = 1.3; l.position.set(x, 3.4, 0.5); shop.add(l); }
  // となりの家
  const r = rng(8);
  for (let i = 0; i < 8; i++) {
    const s = i < 4 ? -1 : 1, k = i % 4, h = 6 + r() * 8, w = 7 + r() * 3;
    const b = mesh(new THREE.BoxGeometry(w, h, 8), M([0xd8cdb8, 0xa9b6c4, 0xc99b7a, 0xe6e0d0][i % 4], { roughness: 0.8 })); b.position.set(s * (8.5 + k * 9.5), h / 2, -4); scene.add(b);
    for (let y = 1.8; y < h - 1; y += 2.6) for (const dx of [-w / 4, w / 4]) { const wi = mesh(new THREE.BoxGeometry(1.4, 1.3, 0.1), M(0x9fd0f5, { roughness: 0.2 }), false); wi.position.set(s * (8.5 + k * 9.5) + dx, y, 0.03); scene.add(wi); }
  }
  // 手前から遠くまでの町（山のふもとと道は空ける）
  const homes = [];
  for (let i = 0; i < 2600; i++) {
    const x = (r() - 0.5) * 3000, z = -1500 + r() * 2600;
    if (Math.abs(z - 8) < 9 || (Math.abs(x) < 50 && z < 2)) continue;
    if (z > 10 && Math.abs(x - 0.06 * z) < 0.4 * z + 20) continue;   // カメラの前はふさがない
    homes.push({ x, z, w: 7 + r() * 6, h: 5 + r() * 9 + (r() < 0.08 ? 25 : 0), c: [0xd8cdb8, 0xa9b6c4, 0xc99b7a, 0xe6e0d0, 0x8fa0b5][Math.floor(r() * 5)] });
  }
  const town = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.8 }), homes.length); town.receiveShadow = true; scene.add(town);
  { const mx = new THREE.Matrix4(), c = new THREE.Color(); homes.forEach((b, i) => { mx.makeScale(b.w, b.h, b.w).setPosition(b.x, b.h / 2, b.z); town.setMatrixAt(i, mx); town.setColorAt(i, c.setHex(b.c)); }); }
  // 電柱
  for (const x of [-13, 13]) { const p = mesh(new THREE.CylinderGeometry(0.18, 0.22, 11, 10), M(0x9a9a9a)); p.position.set(x, 5.5, 2.6); scene.add(p); }
  // 遠くの山（ふつうの山）
  for (let i = 0; i < 6; i++) { const h = 300 + r() * 300, m = mesh(new THREE.ConeGeometry(h * 1.6, h, 8), M(0x6c8aa8, { roughness: 1 }), false); m.position.set(-4000 + i * 1600, h / 2, -6000); scene.add(m); }
  // もやしの山（外）
  const mtn = mesh(heapGeo(profOut, 80), M(0xd8cfb0, { map: moyashiTex([10, 6]), roughness: 0.6 })); scene.add(mtn);
  // 雪（山頂から下へ広がる）。かかり具合ごとに形を用意しておく
  const SNOW_N = 24, snowGeos = Array.from({ length: SNOW_N }, (_, i) => heapGeo(profOut, 40, 1 - 0.4 * (i + 1) / SNOW_N, 1.015));
  const snow = mesh(snowGeos[0], M(0xf4f8ff, { roughness: 0.5 })); scene.add(snow);
  const OUT_SNOW = [9.4, 10.8];
  function update(t) {
    const Hm = heightIn(t, m => m), R = 0.42 * Hm;
    const zc = -3.5 - Math.max(0, R - 3.0);
    mtn.scale.set(R, Hm, R); mtn.position.set(0, 0, zc);
    const sk = sstep(OUT_SNOW[0], OUT_SNOW[1], t);
    snow.visible = sk > 0.01; snow.geometry = snowGeos[Math.min(SNOW_N - 1, Math.floor(sk * SNOW_N))];
    snow.scale.copy(mtn.scale); snow.position.copy(mtn.position);
    // カメラ：道から見上げ、山に合わせて引く（盛った高さではなく、なめらかな高さで）
    // 地面が画面の 1250px あたり、山頂が数字の下に来るように、距離 D に比例させる
    const Hs = smoothM(t), D = Math.max(30, Hs * 1.5);
    const sh = 0.004 * D * Math.exp(-(((t - TL.heightAt(t).at) / 0.07) ** 2));
    cam.position.set(0.06 * D + sh, 0.025 * D, D);
    cam.lookAt(0, 0.025 * D + D * 0.23, -3.5);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15 };
}
// 時刻 t の高さ（m）を、なめらかにつないだもの（カメラ用）
function smoothM(t) {
  const ks = POURS.map(p => [p.t, p.m]);
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 0; i < ks.length - 1; i++) {
    const [ta, ma] = ks[i], [tb, mb] = ks[i + 1];
    if (t < tb) return ma * (mb / ma) ** sstep(ta, tb, t);
  }
  return ks.at(-1)[1];
}

// ============ 雲の上 ============
function buildSky(stage) {
  const scene = new THREE.Scene(); scene.background = skyTex('#1d5fc4', '#9fd0ff');
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.5, 5000);
  lights(scene, stage, { amb: 0.6, sun: 1.4, pos: [80, 160, 120], range: 70 });
  const S = 1 / 80;   // 1単位 = 80m
  const CLOUD_Y = 42;
  const mtn = mesh(heapGeo(profOut, 90), M(0xd8cfb0, { map: moyashiTex([12, 8]), roughness: 0.6 })); scene.add(mtn);
  const snow = mesh(heapGeo(profOut, 50, 0.8, 1.015), M(0xdfe6f0, { roughness: 0.7 })); scene.add(snow);
  // 雲
  const r = rng(12), clouds = [];
  for (let i = 0; i < 700; i++) { const a = r() * TAU, d = 24 + r() ** 0.6 * 600; clouds.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, s: 6 + r() * 10, y: CLOUD_Y + (r() - 0.5) * 4 }); }
  const cloud = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), M(0xffffff, { roughness: 0.95 }), clouds.length); scene.add(cloud);
  const mtx = new THREE.Matrix4();
  clouds.forEach((c, i) => { mtx.makeScale(c.s, c.s * 0.28, c.s).setPosition(c.x, c.y, c.z); cloud.setMatrixAt(i, mtx); });
  // 登山者の列
  const CAM_A = 0.62;    // カメラの方角（山の軸から）
  const climbers = Array.from({ length: 10 }, (_, i) => {
    const f = makeFigure({ shirt: [0xe74c3c, 0xf1c40f, 0x2f7df6, 0x27ae60][i % 4], standing: true, cap: 0x333333 });
    const pack = mesh(RB(0.8, 0.9, 0.45, 0.1), M(0x8e5b2c)); pack.position.set(0, 1.7, -0.6); f.inner.add(pack);
    f.g.scale.setScalar(1.25); scene.add(f.g); return f;
  });
  // 旗
  const flag = new THREE.Group(); scene.add(flag);
  const pole = mesh(new THREE.CylinderGeometry(0.1, 0.1, 5, 8), M(0x888888)); pole.position.y = 2.5; flag.add(pole);
  const cloth = mesh(new THREE.PlaneGeometry(3, 1.9, 8, 1), M(0xe5484d, { side: THREE.DoubleSide, roughness: 0.7 })); cloth.position.set(1.5, 4, 0); flag.add(cloth);
  const R_OF = h => 0.42 * h;
  function surfAt(u, a, h, out = 0) { const rr = profOut(u) * R_OF(h) + out; return V3(Math.cos(a) * rr, u * h, Math.sin(a) * rr); }
  function update(t) {
    const h = heightIn(t, m => m * S), R = R_OF(h);
    mtn.scale.set(R, h, R); snow.scale.set(R, h, R);
    snow.visible = h > 60;
    // 登山者：手前の面を斜めに一列で登る
    climbers.forEach((f, i) => {
      const u = 0.5 + 0.04 * i + 0.006 * (t - CUT.sky), a = CAM_A + 0.3 - 0.8 * (u - 0.5);
      const p = surfAt(u, a, h, -0.15); f.g.position.copy(p);
      const up = surfAt(u + 0.02, a - 0.018, h, -0.15); f.g.lookAt(up.x, p.y, up.z);
      f.inner.rotation.x = 0.35;
      f.g.position.y += 0.15 * Math.abs(Math.sin(t * 5 + i));
      f.armR.rotation.x = 0.5 * Math.sin(t * 5 + i); f.armL.rotation.x = -0.5 * Math.sin(t * 5 + i);
      f.g.visible = h > 60;
    });
    flag.position.set(0, h - 0.6, 0); flag.visible = h > 60;
    flag.rotation.y = CAM_A + 1.6 + 0.15 * Math.sin(t * 3); cloth.rotation.y = 0.15 * Math.sin(t * 7);
    // カメラ：雲のすぐ上から、山頂を見上げる→少し引いて回る
    const z = sstep(CUT.sky, CUT.in2, t), a = CAM_A + 0.1 - 0.15 * z, d = 70 + 6 * z;
    const sh = 0.25 * Math.exp(-(((t - TL.heightAt(t).at) / 0.07) ** 2)), up = sstep(CUT.sky, 12.3, t);
    cam.position.set(Math.cos(a) * d + sh, lerp(60, 86, up), Math.sin(a) * d);
    cam.lookAt(0, lerp(52, 93, up), 0);
  }
  return { scene, cam, update, samples: () => 8, bloom: () => 0.15 };
}

// ============ 自前の文字（せりふ枠と、擬音） ============
function createText() {
  const root = document.getElementById('ui');
  const mk = css => { const e = document.createElement('div'); e.className = 't'; e.style.cssText = css; root.appendChild(e); return e; };
  const box = mk('opacity:0;left:540px;bottom:250px;width:980px;white-space:normal;word-break:break-all;line-height:1.18;font-size:72px;-webkit-text-stroke:12px #000;transform:translateX(-50%);');
  const who = mk('opacity:0;left:540px;font-size:46px;-webkit-text-stroke:0;padding:2px 26px 6px;border-radius:999px;border:6px solid #000;');
  const dosa = mk('opacity:0;font-size:104px;color:#ffe033;-webkit-text-stroke:18px #000;');
  return function draw(t, dosaPos) {
    // せりふ
    let line = null;
    for (const L of TL.LINES) if (t >= L[0] && t < L[1]) line = { who: L[2], text: L[3], at: L[0] };
    if (t >= TL.CHANT0 && t < TL.CHANT_STOP + 0.35) {
      let n = 0, at = TL.CHANT0; for (const c of CHANT) if (t >= c.t) { n += c.n; at = c.t; }
      line = { who: '客', text: 'マシ'.repeat(n), at: TL.CHANT0, small: true };
    }
    box.style.opacity = line ? 1 : 0; who.style.opacity = line ? 1 : 0;
    if (line) {
      const L = line.text.length, fs = L <= 12 ? 76 : L <= 24 ? 66 : L <= 44 ? 56 : L <= 72 ? 48 : 42;
      box.textContent = line.text; box.style.fontSize = fs + 'px';
      const s = 1 + 0.25 * Math.exp(-(t - line.at) * 14);
      box.style.transform = `translateX(-50%) scale(${line.small ? 1 : s})`; box.style.transformOrigin = '50% 100%';
      const top = 1920 - 250 - box.offsetHeight;
      who.textContent = line.who; who.style.background = line.who === '店主' ? '#ff9b3a' : '#4fc36b'; who.style.color = '#111';
      who.style.top = (top - 78) + 'px'; who.style.transform = 'translateX(-50%)';
    }
    // ドサッ
    const { at } = TL.heightAt(t), tau = t - at;
    if (dosaPos && tau >= 0 && tau < 0.3 && t < CUT.in2) {
      dosa.style.opacity = 1 - sstep(0.22, 0.3, tau); dosa.textContent = 'ドサッ';
      dosa.style.left = dosaPos[0] + 'px'; dosa.style.top = dosaPos[1] + 'px';
      dosa.style.transform = `translate(-50%,-50%) rotate(-8deg) scale(${1 + 0.4 * Math.exp(-tau * 16)})`;
    } else dosa.style.opacity = 0;
  };
}

// ============ 組み立て ============
export default function ({ ui }) {
  const stage = createStage();
  const sc = { in: buildIn(stage), out: buildOut(stage), sky: buildSky(stage) };
  const pick = t => (t < CUT.out ? sc.in : t < CUT.sky ? sc.out : t < CUT.in2 ? sc.sky : sc.in);
  const text = createText();
  for (const e of [ui.el.title, ui.el.header]) e.style.willChange = 'transform';
  function frame(t) {
    const S = pick(t);
    stage.draw(S, t, FPS);
    ui.title(t, '<b>マシマシ</b>でと<br>言ってしまった', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, 'マシマシでと言ってしまった', { from: TL.HEADER[0], to: TL.HEADER[1] });
    // 丸札：もやしの高さ（brief の数字だけ）
    let sg = null; for (const s of TL.SIGN) if (t >= s[0]) sg = s;
    if (sg && t >= TL.TITLE[1] - 0.2) ui.counter(t, { pill: 'もやし', label: '', num: sg[1], unit: sg[2], color: sg[2] === 'km' || +sg[1] >= 300 ? '#ff6a3c' : '#ffe033', popAt: sg[0] });
    // ドサッ の位置
    let dp = null;
    if (S === sc.in) { const p = sc.in.heapTop(t).project(sc.in.cam); dp = [clamp((p.x + 1) / 2 * W, 260, 820), clamp((1 - p.y) / 2 * H, 520, 1150)]; }
    else dp = [790, 640];
    text(t, dp);
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.2 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
