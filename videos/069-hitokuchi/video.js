// 069 もしも「一口ちょうだい」の一口が毎回2倍になったら
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights, makeStars } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import * as TL from './timeline.js';

export const meta = { title: 'もしも一口ちょうだいが毎回2倍になったら', duration: TL.DUR, fps: TL.FPS };
const { FPS, B, BITES, OPEN, WIPE, END } = TL;
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);
const V2 = (x, y) => new THREE.Vector2(x, y);

// ============ かじり跡（半円の歯形） ============
// 多角形 pts（V2 の配列）から、中心 c・半径 r の円を歯形つきでかじり取る。全部なくなるなら null
function densify(pts, n) {
  const segs = pts.map((p, i) => [p, pts[(i + 1) % pts.length]]), len = segs.reduce((a, [p, q]) => a + p.distanceTo(q), 0), out = [];
  for (const [p, q] of segs) { const k = Math.max(1, Math.round(n * p.distanceTo(q) / len)); for (let j = 0; j < k; j++) out.push(p.clone().lerp(q, j / k)); }
  return out;
}
function inPoly(p, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; }
  return c;
}
function bite(pts, c, r, teeth = 7) {
  if (!pts) return null;
  const n = pts.length, ins = pts.map(p => p.distanceTo(c) < r);
  if (ins.every(x => x)) return null; if (!ins.some(x => x)) return pts;
  let s = 0; while (!(!ins[(s + n - 1) % n] && ins[s])) s++;
  let e = s; while (ins[(e + 1) % n]) e = (e + 1) % n;
  const aA = Math.atan2(pts[s].y - c.y, pts[s].x - c.x), aB = Math.atan2(pts[e].y - c.y, pts[e].x - c.x);
  let d = aB - aA; while (d > Math.PI) d -= TAU; while (d <= -Math.PI) d += TAU;
  const mid = a => V2(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  if (!inPoly(mid(aA + d / 2), pts)) d -= Math.sign(d) * TAU;
  const out = [];
  for (let i = (e + 1) % n; i !== s; i = (i + 1) % n) out.push(pts[i]);
  const m = 90;
  for (let j = 0; j <= m; j++) {
    const u = j / m, a = aA + d * u, rr = r * (1 - 0.07 * (1 - Math.abs(Math.sin(Math.PI * u * teeth))));
    out.push(V2(c.x + rr * Math.cos(a), c.y + rr * Math.sin(a)));
  }
  // 近すぎる点を除く（つぶれた三角形ができると法線が壊れて画面が黒くなる）
  const eps = r * 0.01;
  return out.filter((p, i) => p.distanceTo(out[(i + out.length - 1) % out.length]) > eps);
}
const rect = (x0, y0, x1, y1) => densify([V2(x0, y0), V2(x1, y0), V2(x1, y1), V2(x0, y1)], 400);
const ellipse = (rx, ry, n = 160) => Array.from({ length: n }, (_, i) => V2(rx * Math.cos(TAU * i / n), ry * Math.sin(TAU * i / n)));
// つぶれた三角形の法線（長さ0）は、描くと画面全体が黒くなるので押し出しの向きにしておく
function fixNormals(geo) {
  const n = geo.attributes.normal.array;
  for (let i = 0; i < n.length; i += 3) if (!(Math.hypot(n[i], n[i + 1], n[i + 2]) > 0.5)) { n[i] = 0; n[i + 1] = 0; n[i + 2] = 1; }
  return geo;
}
// 上から見た形 (x, z) を、高さ h だけ上に押し出す。mats = [上下の面, 側面]
function topSlab(pts, h, mats, bevel = 0) {
  const shape = new THREE.Shape(pts.map(p => V2(p.x, -p.y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
  geo.translate(0, 0, bevel); fixNormals(geo);
  const m = new THREE.Mesh(geo, mats); m.rotation.x = -Math.PI / 2; m.castShadow = true; m.receiveShadow = true; return m;
}
// 正面から見た形 (x, y) を、奥へ d だけ押し出す（手前の面が z=0）
function frontSlab(pts, d, mats) {
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: d, bevelEnabled: false, curveSegments: 4 });
  geo.translate(0, 0, -d); fixNormals(geo);
  const m = new THREE.Mesh(geo, mats); m.castShadow = true; m.receiveShadow = true; return m;
}
// かじる前・かじった後の形を並べ、時刻で1つだけ見せる
function stages(parent, list) { const ms = list.map(m => { if (m) parent.add(m); return m; }); return k => ms.forEach((m, i) => { if (m) m.visible = i === k; }); }
const stageOf = (t, times) => times.filter(x => t >= x).length;

// ============ 口（かむ瞬間だけ必要な大きさまで開く） ============
function makeJaws() {
  const g = new THREE.Group(); let ro = 30;
  const mk = (geo, c) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); m.renderOrder = ro++; g.add(m); return m; };
  const lip = mk(new THREE.CircleGeometry(1.14, 64), 0xe7837a);
  const hole = mk(new THREE.CircleGeometry(1, 64), 0x3b0a12);
  const tongue = mk(new THREE.CircleGeometry(0.55, 40), 0xd9485a);
  const teeth = [];
  for (const side of [1, -1]) for (let i = 0; i < 9; i++) { const a = Math.PI * (0.12 + 0.76 * i / 8); teeth.push({ m: mk(RB(0.19, 0.24, 0.01, 0.05), 0xffffff), side, a }); }
  g.visible = false;
  // open 0..1、R は口の半径
  function set(pos, R, open, cam) {
    g.visible = open > 0.001; if (!g.visible) return;
    g.position.copy(pos); g.quaternion.copy(cam.quaternion); g.scale.setScalar(R);
    const o = Math.max(open, 0.02);
    lip.scale.set(1, o, 1); hole.scale.set(1, o, 1); tongue.position.set(0, -0.5 * o, 0); tongue.scale.set(1, 0.45 * o, 1);
    for (const { m, side, a } of teeth) {
      m.position.set(Math.cos(a) * 0.86, side * (Math.sin(a) * 0.97 * o - 0.1), 0);
      m.rotation.z = side * (a - Math.PI / 2) * Math.min(1, o * 1.5);
    }
  }
  return { g, set };
}
// 口の開き具合：bite-OPEN から開き、bite-0.1 で全開、bite で閉じる
function openAt(t, b) {
  if (t < b - OPEN || t > b + 0.03) return 0;
  return t < b - 0.1 ? sstep(b - OPEN, b - 0.1, t) : clamp((b - t) / 0.1);
}
const curBite = t => { let k = -1; for (let i = 0; i < B.length; i++) if (t >= B[i] - OPEN - 0.05) k = i; return k; };

// ============ 地球（りんごのようなかじり跡を開けられる） ============
const earthVS = 'varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const earthFS = `varying vec3 vP; varying vec3 vN; uniform vec3 sunDir; uniform vec3 bc; uniform float br;
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
void main(){
 if(br>0.){ vec3 d=vP-bc; vec3 ax=normalize(bc); vec3 u1=normalize(cross(ax,vec3(0.,0.,1.))); vec3 u2=cross(ax,u1);
  float ang=atan(dot(d,u2),dot(d,u1)); float rr=br*(1.-.07*(1.-abs(sin(ang*6.))));
  if(length(d)<rr) discard; }
 vec3 p=normalize(vP); float h=fbm(p*2.1+vec3(3.7,1.3,8.1)); float land=smoothstep(.5,.52,h);
 vec3 ocean=mix(vec3(.01,.07,.28),vec3(.03,.25,.55),smoothstep(.3,.5,h));
 vec3 lc=mix(vec3(.12,.38,.1),vec3(.5,.42,.24),smoothstep(.54,.68,h));
 float ice=smoothstep(.78,.86,abs(p.y)+(h-.5)*.3);
 vec3 col=mix(ocean,lc,land); col=mix(col,vec3(.95),ice);
 float c=smoothstep(.5,.72,fbm(p*3.6+vec3(11.,0.,2.))); col=mix(col,vec3(1.),c*.9);
 vec3 n=normalize(vN); float dd=max(dot(n,sunDir),0.);
 col*=.12+1.4*dd; gl_FragColor=vec4(col,1.); }`;
// かじり跡の内側（地球の中身）。中心に近いほど明るい
const coreVS = 'varying vec3 vL; varying vec3 vN; uniform vec3 bc; void main(){ vL=position+bc; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const coreFS = `varying vec3 vL; varying vec3 vN; uniform vec3 sunDir;
void main(){ float r=length(vL); if(r>10.) discard; float k=(10.-r)/10.;
 vec3 col=mix(vec3(.45,.27,.14),vec3(.95,.45,.1),smoothstep(.05,.3,k)); col=mix(col,vec3(1.,.85,.3),smoothstep(.35,.6,k));
 float l=.55+.45*max(dot(-normalize(vN),sunDir),0.); gl_FragColor=vec4(col*l,1.); }`;
function makeBittenEarth(sunDir) {
  const g = new THREE.Group(), u = { sunDir: { value: sunDir }, bc: { value: V3() }, br: { value: 0 } };
  g.add(new THREE.Mesh(new THREE.SphereGeometry(10, 128, 64), new THREE.ShaderMaterial({ uniforms: u, vertexShader: earthVS, fragmentShader: earthFS })));
  const core = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: coreVS, fragmentShader: coreFS, side: THREE.BackSide }));
  g.add(core);
  const atmoVS = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
  const atmoFS = 'varying vec3 vN; varying vec3 vV; uniform vec3 sunDir; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5); float d=.25+.75*max(dot(normalize(vN),sunDir),0.); gl_FragColor=vec4(vec3(.3,.6,1.)*f*d*1.6,1.); }';
  g.add(new THREE.Mesh(new THREE.SphereGeometry(10.7, 64, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: atmoVS, fragmentShader: atmoFS, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
  // 地球のかじり跡（地球の中心から見た向き dir、半径 r）
  const BC = V3(0.62, 0.5, 0.5).normalize().multiplyScalar(10), BR = 6;
  function setBitten(on) {
    u.br.value = on ? BR : 0; u.bc.value.copy(BC);
    core.visible = on; core.position.copy(BC); core.scale.setScalar(BR);
  }
  setBitten(false);
  return { g, setBitten, BC, BR };
}

// ============ 人物 ============
function makeHero() {
  const f = makeFigure({ shirt: 0x2f7df6, cap: 0xffd23f }); f.stool.visible = false;
  // まゆ（くもり顔に使う）
  const browM = new THREE.MeshBasicMaterial({ color: 0x3a2a1a });
  f.brows = [-1, 1].map(s => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.02), browM); b.position.set(s * 0.2, 0.23, 0.5); f.head.add(b); b.userData.s = s; return b; });
  // フォーク（左手）
  const fork = new THREE.Group(), steel = M(0xd8dde3, { metalness: 0.8, roughness: 0.25 });
  const handle = mesh(new THREE.BoxGeometry(0.06, 0.55, 0.025), steel); handle.position.y = -0.2; fork.add(handle);
  const neck = mesh(new THREE.BoxGeometry(0.13, 0.06, 0.02), steel); neck.position.y = -0.5; fork.add(neck);
  for (const x of [-0.05, -0.017, 0.017, 0.05]) { const p = mesh(new THREE.BoxGeometry(0.018, 0.2, 0.018), steel); p.position.set(x, -0.62, 0); fork.add(p); }
  fork.position.set(0, -0.86, 0.05); f.armL.add(fork);
  const piece = mesh(RB(0.17, 0.13, 0.14, 0.04), M(0x6b3518, { roughness: 0.5 })); piece.position.set(0, -0.7, 0); fork.add(piece);
  f.fork = fork; f.piece = piece;
  return f;
}
function makeFriend() {
  const f = makeFigure({ shirt: 0x37a862, skin: 0xffd2a8 }); f.stool.visible = false;
  const hair = mesh(new THREE.SphereGeometry(0.57, 24, 12, 0, TAU, 0, Math.PI * 0.48), M(0x3b2416, { roughness: 0.8 })); hair.rotation.x = -0.35; hair.position.set(0, 0.04, -0.04); f.head.add(hair);
  // 紙ナプキン（右手）と伝票（左手）
  const nap = mesh(RB(0.42, 0.03, 0.42, 0.01), M(0xffffff, { roughness: 0.9 })); nap.position.set(0, -0.98, 0.05); nap.rotation.x = 1.2; f.armR.add(nap);
  const bill = new THREE.Group();
  const paper = mesh(new THREE.BoxGeometry(0.42, 0.66, 0.012), M(0xffffff, { map: canvasTex(128, 200, (g, w, h) => {
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, 26);
    g.fillStyle = '#555'; for (let y = 44; y < h - 20; y += 20) g.fillRect(12, y, 60 + ((y * 37) % 40), 5);
    g.fillStyle = '#222'; g.fillRect(12, h - 26, w - 24, 8);
  }), roughness: 0.9 })); bill.add(paper);
  bill.position.set(0, -1.25, 0.1); f.armL.add(bill); bill.scale.setScalar(0);
  f.nap = nap; f.bill = bill;
  return f;
}
// 腕で口をふく：k は 0..1 の進み
function wipePose(f, k) {
  const up = sstep(0, 0.25, k) * (1 - sstep(0.8, 1, k));
  f.armR.rotation.set(-2.0 * up, 0, -0.62 * up + 0.16 * up * Math.sin(TAU * 2.5 * k));
  f.nap.visible = true; f.nap.scale.setScalar(0.4 + 0.6 * up);
}
// 時刻 t に、何口目のふきの途中か（なければ null）
function wipeK(t) { for (const b of BITES) { if (t >= b.wipe && t < b.wipe + WIPE) return (t - b.wipe) / WIPE; } return null; }

// ============ 店の中 ============
const floorTex = () => canvasTex(256, 256, (g, w, h) => {
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#d9cbb3' : '#c7b390'; g.fillRect(x * 64, y * 64, 64, 64); }
}, [12, 12]);
const wallTex = () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f2e3c6'; g.fillRect(0, 0, w, h); g.fillStyle = '#8a5a34'; g.fillRect(0, h * 0.62, w, h * 0.38);
  g.fillStyle = '#6f4527'; for (let x = 0; x < w; x += 32) g.fillRect(x, h * 0.62, 3, h * 0.38);
  g.fillStyle = '#c0392b'; g.fillRect(0, h * 0.6, w, 6);
}, [6, 1]);
const winTex = () => canvasTex(256, 200, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7cc4ff'); gr.addColorStop(1, '#d6efff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#9fb3c8'; for (let i = 0; i < 6; i++) g.fillRect(i * 46, h * (0.45 + 0.08 * (i % 3)), 38, h);
  g.fillStyle = '#5c8f3a'; g.fillRect(0, h * 0.85, w, h);
});
const menuTex = () => canvasTex(200, 260, (g, w, h) => {
  g.fillStyle = '#fff6df'; g.fillRect(0, 0, w, h); g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, 44);
  g.fillStyle = '#7a3b17'; g.beginPath(); g.ellipse(w / 2, 130, 70, 46, 0, 0, TAU); g.fill();
  g.fillStyle = '#4a2410'; g.beginPath(); g.ellipse(w / 2, 122, 58, 32, 0, 0, TAU); g.fill();
  g.fillStyle = '#c0392b'; g.font = 'bold 36px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('¥980', w / 2, 230);
});

function buildIn(stage) {
  const scene = new THREE.Scene(); const SKY = new THREE.Color(0x9fd4ff), BLACK = new THREE.Color(0x02030a);
  scene.background = new THREE.Color(0xf2e3c6);
  const cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 400);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [4, 12, 9], range: 7 });
  const room = new THREE.Group(); scene.add(room);
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0xffffff, { map: floorTex(), roughness: 0.6 }), false); floor.rotation.x = -Math.PI / 2; room.add(floor);
  const wall = mesh(new THREE.PlaneGeometry(40, 12), M(0xffffff, { map: wallTex(), roughness: 0.9 }), false); wall.position.set(0, 6, -1.75); room.add(wall);
  const win = new THREE.Group(); win.position.set(0.15, 4.3, -1.72); room.add(win);
  win.add(mesh(new THREE.BoxGeometry(3.4, 2.5, 0.08), M(0x6f4527)));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.2), new THREE.MeshBasicMaterial({ map: winTex() })); glass.position.z = 0.05; win.add(glass);
  const bar = mesh(new THREE.BoxGeometry(0.08, 2.2, 0.06), M(0x6f4527)); bar.position.z = 0.07; win.add(bar);
  const menu = mesh(new THREE.BoxGeometry(1.1, 1.45, 0.04), M(0xffffff, { map: menuTex(), roughness: 0.8 })); menu.position.set(-3.0, 4.2, -1.7); room.add(menu);
  // つり下げ照明
  const lamp = new THREE.Group(); lamp.position.set(-0.1, 6.5, -0.2); room.add(lamp);
  const cord = mesh(new THREE.CylinderGeometry(0.02, 0.02, 3, 6), M(0x222222)); cord.position.y = 1.5; lamp.add(cord);
  const shade = mesh(new THREE.ConeGeometry(0.75, 0.6, 32, 1, true), M(0xe0a030, { side: THREE.DoubleSide, roughness: 0.5 })); lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c0 })); bulb.position.y = -0.25; lamp.add(bulb);
  // 壁がなくなったあとの床（宙に浮いた1枚）
  const slab = mesh(new THREE.BoxGeometry(7.4, 0.4, 5.0), M(0xffffff, { map: floorTex(), roughness: 0.6 })); slab.position.set(-0.6, -0.2, 0.4); slab.visible = false; scene.add(slab);
  const stars = makeStars(1500, 7, 150); stars.visible = false; scene.add(stars);
  const earth = makeBittenEarth(V3(0.5, 0.6, 0.6).normalize()); earth.g.position.set(4, -26, -55); earth.g.rotation.set(0.5, -0.9, 0.2); earth.setBitten(true); earth.g.visible = false; scene.add(earth.g);

  // テーブル（天板の半分を6口目でかじる）
  const table = new THREE.Group(); scene.add(table);
  const topM = [M(0xb98b5a, { roughness: 0.45 }), M(0x8a5f36, { roughness: 0.6 })];
  const tOut = rect(-0.85, -1.35, 0.85, 1.35), TBITE = { c: V2(0.85, 0), r: 1.05 };
  const setTable = stages(table, [topSlab(tOut, 0.12, topM), topSlab(bite(tOut, TBITE.c, TBITE.r), 0.12, topM)]);
  table.children.forEach(m => { m.position.y = 1.33; });
  const leg = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.33, 12), M(0x333333, { metalness: 0.6, roughness: 0.3 })); leg.position.set(-0.45, 0.66, 0); table.add(leg);
  const foot = mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 24), M(0x333333, { metalness: 0.6, roughness: 0.3 })); foot.position.set(-0.45, 0.03, 0); table.add(foot);
  const onTable = new THREE.Group(); onTable.position.y = 1.45; scene.add(onTable);   // 天板の上の物（6口目でかじり跡に入る物は消える）
  // ハンバーグ定食：皿（ハンバーグと付け合わせ）、ごはん、みそ汁
  const plate = new THREE.Group(); plate.position.set(-0.3, 0, 0.35); onTable.add(plate);
  plate.add(topSlab(ellipse(0.62, 0.45), 0.06, [M(0xffffff, { roughness: 0.25 }), M(0xf0f0f0, { roughness: 0.3 })], 0.02));
  const hbOut = ellipse(0.34, 0.25), hbM = [M(0x4e2410, { roughness: 0.35 }), M(0x7a4520, { roughness: 0.6 })];
  const hamb = new THREE.Group(); hamb.position.set(0.12, 0.06, -0.02); plate.add(hamb);
  const HBITES = [{ c: V2(0.34, 0), r: 0.28 }, { c: V2(0.34, 0), r: 0.42 }];
  const hb1 = bite(hbOut, HBITES[0].c, HBITES[0].r), hb2 = bite(hb1, HBITES[1].c, HBITES[1].r);
  const setHamb = stages(hamb, [topSlab(hbOut, 0.17, hbM, 0.05), topSlab(hb1, 0.17, hbM, 0.05), topSlab(hb2, 0.17, hbM, 0.05), null]);
  const garnish = new THREE.Group(); garnish.position.set(-0.32, 0.06, 0); plate.add(garnish);
  for (const [x, z, r] of [[0.0, -0.18, 0.09], [0.07, -0.1, 0.08], [-0.06, -0.08, 0.075]]) { const b = mesh(new THREE.SphereGeometry(r, 12, 10), M(0x2f8a2a, { roughness: 0.8 })); b.position.set(x, 0.1, z); garnish.add(b); }
  for (const [x, z, a] of [[-0.02, 0.12, 0.3], [0.08, 0.2, -0.4]]) { const c = mesh(new THREE.ConeGeometry(0.06, 0.26, 10), M(0xf07a1a, { roughness: 0.5 })); c.rotation.set(Math.PI / 2, 0, a); c.position.set(x, 0.07, z); garnish.add(c); }
  for (let i = 0; i < 5; i++) { const fr = mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24), M(0xf2c14e, { roughness: 0.6 })); fr.position.set(-0.08 + 0.04 * i, 0.05 + 0.02 * (i % 2), 0.0 + 0.02 * i); fr.rotation.y = 0.4 * (i - 2); garnish.add(fr); }
  const bowl = (x, z, outer, inner) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); onTable.add(g);
    const b = mesh(new THREE.SphereGeometry(0.27, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), M(outer, { roughness: 0.3, side: THREE.DoubleSide })); b.rotation.x = Math.PI; b.position.y = 0.27; b.scale.y = 0.9; g.add(b);
    const s = mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.02, 24), M(inner, { roughness: 0.7 })); s.position.y = 0.26; g.add(s);
    return g;
  };
  const items = [{ g: bowl(-0.45, -0.75, 0xffffff, 0xfdfdf6), x: -0.45, z: -0.75 }, { g: bowl(0.25, -0.8, 0x7a1f1f, 0x9a6a2a), x: 0.25, z: -0.8 }];
  const glassM = mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.38, 20), M(0xe8a23a, { roughness: 0.1, transparent: true, opacity: 0.85 })); glassM.position.set(0.5, 0.19, 0.75); onTable.add(glassM);
  items.push({ g: glassM, x: 0.5, z: 0.75 });

  // ソファ（主人公の右半分を7口目でかじる）
  const sofaM = [M(0xa8322d, { roughness: 0.75 }), M(0x8c2622, { roughness: 0.8 })];
  const heroRig = new THREE.Group(); scene.add(heroRig);
  const hSofa = new THREE.Group(); heroRig.add(hSofa);
  const SB = { c: V2(-2.0, 1.45), r: 1.6 };
  const seatO = rect(-2.45, -1.45, -1.25, 1.45), backO = rect(-2.8, -1.45, -2.42, 1.45);
  const setSeat = stages(hSofa, [topSlab(seatO, 0.9, sofaM, 0.06), topSlab(bite(seatO, SB.c, SB.r), 0.9, sofaM, 0.06)]);
  const setBack = stages(hSofa, [topSlab(backO, 2.5, sofaM, 0.06), topSlab(bite(backO, SB.c, SB.r), 2.5, sofaM, 0.06)]);
  const fSofa = new THREE.Group(); scene.add(fSofa);
  fSofa.add(topSlab(rect(1.25, -1.45, 2.45, 1.45), 0.9, sofaM, 0.06), topSlab(rect(2.42, -1.45, 2.8, 1.45), 2.5, sofaM, 0.06));
  // ドリンクバー（ソファのとなり）
  const drink = new THREE.Group(); drink.position.set(-2.15, 0, 2.3); scene.add(drink);
  const dBody = mesh(RB(1.2, 1.5, 0.9, 0.06), M(0x3c4350, { roughness: 0.4, metalness: 0.3 })); dBody.position.y = 0.75; drink.add(dBody);
  const dTop = mesh(RB(1.2, 0.7, 0.75, 0.06), M(0xd8dde3, { roughness: 0.3, metalness: 0.4 })); dTop.position.set(0, 1.85, -0.07); drink.add(dTop);
  ['#e74c3c', '#f1c40f', '#2ecc71', '#3498db'].forEach((c, i) => {
    const p = mesh(RB(0.24, 0.32, 0.04, 0.03), M(new THREE.Color(c).getHex(), { roughness: 0.4 })); p.position.set(-0.42 + 0.28 * i, 1.9, 0.33); drink.add(p);
    const n = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8), M(0x999999, { metalness: 0.8 })); n.position.set(-0.42 + 0.28 * i, 1.5, 0.3); drink.add(n);
  });
  const cupStack = mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.5, 16), M(0xf6f6f6, { roughness: 0.3 })); cupStack.position.set(0.4, 1.75, 0.2); cupStack.visible = false; drink.add(cupStack);

  // 人物
  const hero = makeHero(); hero.g.rotation.y = Math.PI / 2; hero.g.position.set(-1.85, -0.07, 0); heroRig.add(hero.g);
  const friendRig = new THREE.Group(); scene.add(friendRig);
  const friend = makeFriend(); friend.g.rotation.y = -Math.PI / 2; friend.g.position.set(1.85, -0.07, 0); friendRig.add(friend.g);
  const jaws = makeJaws(); scene.add(jaws.g);

  // かむ所（世界座標）と口の半径。1〜7口目
  const tip = () => hero.piece.getWorldPosition(V3());
  const target = [
    () => [tip(), 0.22],
    () => [V3(-0.3 + 0.12 + 0.3, 1.6, 0.33), 0.33],
    () => [V3(-0.3 + 0.12 + 0.2, 1.6, 0.33), 0.45],
    () => [V3(-0.35, 1.6, 0.35), 0.62],
    () => [V3(-0.3, 1.55, 0.35), 0.85],
    () => [V3(0.85, 1.4, 0), 1.35],
    () => [V3(-2.1, 1.2, 1.7), 1.95],
  ];
  const T = B;
  let update = function (t) {
    const end = t >= TL.CUTS.at(-1)[0], open = t >= B[7] && !end;   // 壁がなくなった
    // 背景
    room.visible = t < B[7]; slab.visible = open; stars.visible = end; earth.g.visible = end;
    scene.background = end ? BLACK : open ? SKY : new THREE.Color(0xf2e3c6);
    // かじった物
    hero.piece.visible = t < T[0];
    setHamb(stageOf(t, [T[1], T[2], T[3]]));
    garnish.visible = t < T[3];
    plate.visible = t < T[4];
    setTable(t < T[5] ? 0 : 1);
    for (const it of items) it.g.visible = t < T[5] || V2(it.x, it.z).distanceTo(TBITE.c) > TBITE.r;
    setSeat(t < T[6] ? 0 : 1); setBack(t < T[6] ? 0 : 1);
    drink.visible = t < T[6];
    table.visible = onTable.visible = fSofa.visible = !end;

    // 友人：かむときは身を乗り出す
    const k = curBite(t);
    let lean = 0;
    if (k >= 0 && k < 7) lean = sstep(B[k] - OPEN - 0.05, B[k] - 0.15, t) * (1 - sstep(B[k] + 0.02, B[k] + 0.2, t));
    const leanAmt = [0.45, 0.4, 0.4, 0.45, 0.45, 0.3, 0.5][Math.max(0, Math.min(6, k))];
    friend.inner.rotation.x = lean * leanAmt;
    // ふく／伝票
    const wk = wipeK(t);
    if (wk !== null) wipePose(friend, wk); else { friend.armR.rotation.set(-0.5, 0, 0); friend.nap.visible = true; friend.nap.scale.setScalar(0.4); }
    const billK = sstep(END.bill, END.bill + 0.3, t);
    friend.armL.rotation.set(-0.5 - 1.0 * billK, 0, 0.25 * billK); friend.bill.scale.setScalar(1.5 * billK);

    // 主人公の顔
    const cloud = sstep(T[1] - 0.1, T[3], t), shock = sstep(T[4], T[4] + 0.2, t);
    const smile = 1 - sstep(T[0] + 0.2, T[1] - 0.2, t);
    const flat = sstep(END.flat, END.flat + 0.15, t);
    for (const e of hero.eyes) e.scale.set(1 + 0.3 * shock + 1.4 * flat, (1 - 0.5 * cloud + 0.8 * shock) * (1 - flat) + 0.22 * flat, 1);
    hero.mouth.scale.set(1 + 1.0 * smile + 0.2 * shock, 0.5 + 0.5 * smile - 0.25 * cloud + 0.9 * shock * (1 - flat) - 0.5 * flat * shock, 0.4);
    for (const b of hero.brows) { b.rotation.z = -b.userData.s * 0.45 * cloud; b.position.y = 0.23 + 0.05 * shock; }
    hero.armL.rotation.set(-1.25, 0, 0.12);
    hero.armR.rotation.set(-0.7, 0, 0);
    // 7口目のあと：ソファの残りにしがみつく
    const cling = t >= T[6] && !end ? sstep(T[6], T[6] + 0.3, t) : 0;
    hero.g.position.set(-1.85, -0.07 - 0.5 * cling, -0.2 * cling);
    hero.inner.rotation.set(0, 0, 0.55 * cling);
    if (cling > 0) { hero.armR.rotation.set(-0.7 + 0.5 * cling, 0, 2.5 * cling); hero.armL.rotation.set(-1.25, 0, 0.12 + 0.6 * cling); }
    if (end) hero.g.position.set(-1.85, -0.07, -0.75);

    // 最後：宇宙をただよう
    heroRig.position.set(0, 0, 0); heroRig.rotation.set(0, 0, 0); friendRig.position.set(0, 0, 0); friendRig.rotation.set(0, 0, 0);
    friend.g.rotation.y = -Math.PI / 2 + (end ? 0.6 : 0);
    if (end) {
      const tau = t - END.drift0;
      heroRig.position.set(0.3, 0.2 + 0.15 * Math.sin(tau * 1.6), 0); heroRig.rotation.set(0.05 * Math.sin(tau), 0.25, -0.06 + 0.04 * Math.sin(tau * 1.2));
      const d = sstep(END.drift0, END.drift1, t);
      friendRig.position.set(lerp(4.5, -0.75, d), 0.5 + 0.12 * Math.sin(tau * 1.9 + 1), lerp(-1.0, 0.4, d));
      friendRig.rotation.set(0, 0, 0.08 * Math.sin(tau * 1.3));
    }

    // 口
    let jp = V3(), jr = 0, jo = 0;
    if (k >= 0 && k < 7) { const [p, r] = target[k](); jp = p; jr = r; jo = openAt(t, B[k]); }
    jaws.set(jp, jr, jo, cam);

    // カメラ
    if (end) {
      const z = sstep(END.drift0, TL.DUR, t);
      cam.position.set(0.7, 4.0 - 0.2 * z, 9.6 - 0.6 * z); cam.lookAt(0.0, 2.3, -0.2);
    } else if (open) {
      cam.position.set(0.5, 5.4, 8.8); cam.lookAt(0.3, 1.8, 0);
    } else {
      // 4口目までは食卓に寄り、皿をかじる 5口目の前に引く
      const w = sstep(BITES[4].say - 0.4, BITES[4].say + 0.3, t), z = sstep(BITES[4].say, B[7], t);
      const sh = 0.06 * Math.exp(-(((t - (k >= 0 ? B[k] : -9)) / 0.08) ** 2)) * (k >= 4 ? 2 : 1);
      cam.position.set(lerp(0.15, 0.1, w) + sh, lerp(6.6, 7.6, w) - 0.4 * z, lerp(8.4, 10.6, w) - 0.5 * z); cam.lookAt(lerp(0.05, -0.3, w), lerp(1.35, 1.1, w), lerp(0.2, 0.6, w));
    }
  }
  const anchors = {
    friend: () => friend.head.getWorldPosition(V3()).add(V3(-1.2, 0.35, 0)),
  };
  return { scene, cam, update, samples: t => (Math.abs(t - B[Math.max(0, curBite(t))]) < 0.25 ? 16 : 8), bloom: () => 0.15, anchors };
}

// ============ 店の外 ============
const skyTex = (top, bot) => canvasTex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const BW = 14, BH = 16;
const facadeTex = () => canvasTex(560, 640, (g, w, h) => {
  g.fillStyle = '#f4ead6'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, 64); g.fillStyle = '#f1c40f'; g.fillRect(0, 64, w, 10);
  g.fillStyle = '#fff'; g.font = 'bold 44px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('FAMILY RESTAURANT', w / 2, 48);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6; i++) { const x = 22 + i * 90, y = 110 + row * 130; g.fillStyle = '#6f4527'; g.fillRect(x - 4, y - 4, 76, 96); g.fillStyle = row % 2 ? '#bfe3ff' : '#9fd0f5'; g.fillRect(x, y, 68, 88); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 6, y + 6, 14, 70); }
  g.fillStyle = '#8a5a34'; g.fillRect(0, 500, w, 140);
  for (let i = 0; i < 5; i++) { g.fillStyle = '#ffe2a0'; g.fillRect(18 + i * 108, 515, 92, 105); g.fillStyle = 'rgba(160,90,30,.35)'; g.fillRect(18 + i * 108, 575, 92, 6); }
  g.fillStyle = '#c0392b'; g.fillRect(0, 494, w, 8);
});
function buildShop(stage) {
  const scene = new THREE.Scene(); scene.background = skyTex('#4fa3ec', '#cfe9ff');
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.5, 600);
  lights(scene, stage, { amb: 0.65, sun: 1.6, pos: [14, 30, 22], range: 26 });
  const road = mesh(new THREE.PlaneGeometry(300, 300), M(0x55585f, { roughness: 0.9 }), false); road.rotation.x = -Math.PI / 2; scene.add(road);
  const walk = mesh(new THREE.BoxGeometry(60, 0.2, 6), M(0xb9b3a8, { roughness: 0.9 })); walk.position.set(0, 0.1, 3); scene.add(walk);
  for (let i = -6; i <= 6; i++) { const l = mesh(new THREE.BoxGeometry(2.4, 0.02, 0.3), M(0xf2f2f2), false); l.position.set(i * 5, 0.02, 12); scene.add(l); }
  const lot = mesh(new THREE.BoxGeometry(60, 0.05, 40), M(0x6a9a4a, { roughness: 0.9 })); lot.position.set(0, 0.02, -26); scene.add(lot);
  // 遠くのビル
  const r = rng(3);
  for (let i = 0; i < 9; i++) { const h = 14 + r() * 18, b = mesh(new THREE.BoxGeometry(7, h, 6), M([0x9aa7b8, 0xb7c1cf, 0x8995a8][i % 3])); b.position.set(-34 + i * 8.5, h / 2, -40 - r() * 8); scene.add(b); }
  // 店
  const tex = facadeTex(); tex.repeat.set(1 / BW, 1 / BH); tex.offset.set(0.5, 0);
  const shopM = [M(0xffffff, { map: tex, roughness: 0.7 }), M(0xe8d6b8, { roughness: 0.85 })];
  const out = densify([V2(-BW / 2, 0), V2(BW / 2, 0), V2(BW / 2, BH), V2(-BW / 2, BH)], 500);
  const SBITE = { c: V2(BW / 2, BH / 2 + 0.5), r: 6.8 };
  const shop = new THREE.Group(); shop.position.z = -1; scene.add(shop);
  const setShop = stages(shop, [frontSlab(out, 10, shopM), frontSlab(bite(out, SBITE.c, SBITE.r, 8), 10, shopM)]);
  // 看板（ポール）
  const sign = new THREE.Group(); sign.position.set(-10.5, 0, 1.5); scene.add(sign);
  const pole = mesh(new THREE.CylinderGeometry(0.35, 0.4, 20, 16), M(0x8c949e, { metalness: 0.6, roughness: 0.4 })); pole.position.y = 10; sign.add(pole);
  const board = mesh(RB(6, 3.6, 0.6, 0.2), M(0xffffff, { map: canvasTex(300, 180, (g, w, h) => {
    g.fillStyle = '#c0392b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#c0392b'; g.font = 'bold 74px "Noto Sans CJK JP"'; g.textAlign = 'center'; g.fillText('ファミレス', w / 2, 92);
    g.fillStyle = '#f39c12'; g.font = 'bold 38px "Noto Sans CJK JP"'; g.fillText('24h', w / 2, 148);
  }), roughness: 0.5 })); board.position.y = 20.5; sign.add(board);
  const jaws = makeJaws(); scene.add(jaws.g);
  function update(t) {
    setShop(t < B[7] ? 0 : 1);
    sign.rotation.z = -0.32 * sstep(TL.SIGN_TILT[0], TL.SIGN_TILT[1], t) - 0.03 * Math.sin(Math.max(0, t - TL.SIGN_TILT[1]) * 9) * Math.exp(-Math.max(0, t - TL.SIGN_TILT[1]) * 3);
    jaws.set(V3(SBITE.c.x - 0.5, SBITE.c.y, 2), SBITE.r * 1.05, openAt(t, B[7]), cam);
    const z = sstep(TL.CUTS[1][0], TL.CUTS[2][0], t), sh = 0.25 * Math.exp(-(((t - B[7]) / 0.1) ** 2));
    cam.position.set(3 + sh, 9, 49 - 2 * z); cam.lookAt(-1.6, 10.8, 0);
  }
  return { scene, cam, update, samples: t => (Math.abs(t - B[7]) < 0.3 ? 16 : 8), bloom: () => 0.15 };
}

// ============ 上空から見た街 ============
function buildCity(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x2f6fa8);
  const cam = new THREE.PerspectiveCamera(42, W / H, 1, 600);
  lights(scene, stage, { amb: 0.6, sun: 1.5, pos: [30, 80, 40], range: 45 });
  const sea = mesh(new THREE.PlaneGeometry(600, 600), M(0x2f78b8, { roughness: 0.35 }), false); sea.rotation.x = -Math.PI / 2; sea.position.y = -3; scene.add(sea);
  // 街の島：上面は道路の灰色、側面は土
  const IW = 15, IL = 30, out = rect(-IW, -IL, IW, IL);
  const C9 = { c: V2(IW, -6), r: 9 }, C10 = { c: V2(-IW, 9), r: 9 };
  const islM = [M(0x6d7078, { roughness: 0.9 }), M(0x7a5430, { roughness: 0.9 })];
  const s1 = bite(out, C9.c, C9.r, 8), s2 = bite(s1, C10.c, C10.r, 8);
  const isl = new THREE.Group(); isl.position.y = -3; scene.add(isl);
  const setIsl = stages(isl, [topSlab(out, 3, islM), topSlab(s1, 3, islM), topSlab(s2, 3, islM)]);
  // ビル：4 マスごとの区画に1棟
  const r = rng(11), cells = [];
  for (let x = -IW + 2; x <= IW - 2; x += 3.4) for (let z = -IL + 2; z <= IL - 2; z += 3.4) {
    const park = r() < 0.08, h = park ? 0.3 : 1 + r() ** 2 * 9;
    cells.push({ x, z, h, w: park ? 2.8 : 2.0 + r() * 0.8, park, c: park ? 0x4f9a3a : [0xe8e2d6, 0x8fb3d9, 0xd9775a, 0xd8c3a5, 0xf0f0f0, 0x6f8fb0, 0xe6c35c][Math.floor(r() * 7)] });
  }
  const bld = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M(0xffffff, { roughness: 0.7 }), cells.length);
  bld.castShadow = true; bld.receiveShadow = true; scene.add(bld);
  const col = new THREE.Color(); cells.forEach((c, i) => bld.setColorAt(i, col.setHex(c.c)));
  const mtx = new THREE.Matrix4();
  // 店（赤い屋根）
  const jaws = makeJaws(); scene.add(jaws.g);
  function update(t) {
    const st = stageOf(t, [B[8], B[9]]); setIsl(st);
    cells.forEach((c, i) => {
      const p = V2(c.x, c.z), gone = (st >= 1 && p.distanceTo(C9.c) < C9.r + 0.8) || (st >= 2 && p.distanceTo(C10.c) < C10.r + 0.8);
      const s = gone ? 0 : 1;
      mtx.makeScale(c.w * s + 1e-4, c.h * s + 1e-4, c.w * s + 1e-4).setPosition(c.x, c.h / 2 * s, c.z);
      bld.setMatrixAt(i, mtx);
    });
    bld.instanceMatrix.needsUpdate = true;
    const k = t < B[8] + 0.2 ? 8 : 9, C = k === 8 ? C9 : C10;
    jaws.set(V3(C.c.x, 4, -C.c.y), C.r * 1.1, openAt(t, B[k]), cam);
    const seg = t < TL.CUTS[5][0] ? [TL.CUTS[3][0], TL.CUTS[4][0]] : [TL.CUTS[5][0], TL.CUTS[6][0]];
    const z = sstep(seg[0], seg[1], t), sh = 0.4 * Math.exp(-(((t - B[k]) / 0.1) ** 2));
    cam.position.set(sh, 100 - 4 * z, 30 - z); cam.lookAt(0, 0, 2.5);
  }
  return { scene, cam, update, samples: t => (Math.abs(t - B[8]) < 0.3 || Math.abs(t - B[9]) < 0.3 ? 16 : 8), bloom: () => 0.15 };
}

// ============ 宇宙から見た地球 ============
function buildSpace(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02030a);
  const cam = new THREE.PerspectiveCamera(42, W / H, 1, 1000);
  scene.add(makeStars(2500, 5, 400));
  const earth = makeBittenEarth(V3(0.7, 0.5, 0.55).normalize()); scene.add(earth.g);
  const jaws = makeJaws(); scene.add(jaws.g);
  function update(t) {
    earth.setBitten(t >= B[10]);
    const jp = earth.BC.clone().multiplyScalar(1.03).add(V3(0, 0, 3));
    jaws.set(jp, earth.BR * 1.15, openAt(t, B[10]), cam);
    const z = sstep(TL.CUTS[7][0], TL.CUTS[8][0], t), sh = 0.3 * Math.exp(-(((t - B[10]) / 0.1) ** 2));
    cam.position.set(0.9 + sh, 1.5, 56 - 3 * z); cam.lookAt(0.9, 1.8, 0);
  }
  return { scene, cam, update, samples: t => (Math.abs(t - B[10]) < 0.3 ? 16 : 4), bloom: () => 0.3 };
}

// ============ 組み立て ============
export default function ({ ui }) {









  const stage = createStage();
  const sc = { in: buildIn(stage), shop: buildShop(stage), city: buildCity(stage), space: buildSpace(stage) };
  sc.end = sc.in;
  const pickScene = t => { let s = 'in'; for (const [ts, n] of TL.CUTS) if (t >= ts) s = n; return sc[s]; };
  const sizeParts = s => { const m = s.match(/^([\d.]+)(\D+)$/); return m ? [m[1], m[2]] : [s, '']; };
  ui.el.title.style.fontSize = '80px';
  function frame(t) {
    const S = pickScene(t);
    stage.draw(S, t, FPS);
    ui.title(t, 'もしも<b style="font-size:94px">一口ちょうだい</b>が<br>毎回2倍になったら', { from: TL.TITLE[0], to: TL.TITLE[1] });
    ui.header(t, '一口ちょうだいが毎回2倍', { from: TL.HEADER[0], to: TL.HEADER[1] });
    // 丸札：今言われている一口の大きさ
    let n = -1; BITES.forEach((b, i) => { if (t >= b.say) n = i; });
    if (t >= TL.TITLE[1] && n >= 0) { const [num, unit] = sizeParts(TL.SIZES[n]); ui.counter(t, { pill: '一口の大きさ', label: `${n + 1}口目`, num, unit, color: n >= 7 ? '#ff5a3c' : '#ffe033', popAt: Math.max(TL.TITLE[1], BITES[n].say) }); }
    // 「一口ちょうだい」（友人が見えている店の中だけ吹き出し）
    if (S === sc.in) {
      const list = BITES.filter(b => pickScene(b.say) === sc.in).map(b => [b.say, b.say + 0.95, '一口ちょうだい']);
      ui.bubble(t, [...list, TL.BUBBLE_END], sc.in.anchors.friend(), sc.in.cam);
    }
    ui.stamp(t, BITES.map((b, i) => [b.bite, i === 4 ? 'バリッ' : 'バクッ', 0.6]));
    for (const f of TL.FLASHES) ui.flash(t, f, { pre: 0.04, post: 0.18 });
    ui.fade(t, TL.DUR, 0.3);
  }
  return { frame };
}
