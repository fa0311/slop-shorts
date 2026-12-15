// 041 地球を1mにすると
// 台本は script.md。時刻はすべて timeline.js にあり、音（audio.mjs）と共有している。
// 縮尺：1m ＝ 1.8 単位（人物の身長 3.1 ≒ 1.72m）。地球の半径 0.9。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, canvasTex, lights } from '../../lib/parts.js';
import { TAU, rng, sstep, lerp, clamp } from '../../lib/util.js';
import { DUR, FPS, CUT, T, COUNTS, NOTE, BIG } from './timeline.js';

export const meta = { title: '地球を1mにすると', duration: DUR, fps: FPS };

const U = 1.8;                       // 1m
const R = 0.5 * U;                   // 地球の半径
const C = V3(0, 2.26, 0);            // 地球の中心（台の高さ 0.7m ＋ 受け台）
const EVEREST = 0.0007 * U, AIR = 0.0013 * U, ISS = 0.03 * U, GEO = 2.8 * U;
const BALL = 0.055 * U, MOON_R = 0.135 * U, MOON_D = 30 * U;
const MOON = V3(Math.sqrt(MOON_D * MOON_D - 2.5 * 2.5), C.y, -2.5);
// 人物が触れる向き（左のふち）と、そこでの上向きの接線
const dC = V3(-1, -0.15, 0).normalize(), tau = V3(dC.y, -dC.x, 0);
const onEarth = (r, s) => C.clone().addScaledVector(dC, r).addScaledVector(tau, s);
const glowM = (hex, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), ...o });

// 地球（lib の makeEarth の絵を写し、海を抜く dry と細かさを足したもの）
const earthVS = 'varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const earthFS = `varying vec3 vP; varying vec3 vN; uniform vec3 sunDir; uniform float dry;
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<10;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
void main(){ vec3 p=normalize(vP); float h=fbm(p*2.1+vec3(3.7,1.3,8.1)); float land=smoothstep(.5,.52,h);
 vec3 ocean=mix(vec3(.01,.07,.28),vec3(.03,.25,.55),smoothstep(.3,.5,h));
 vec3 bed=mix(vec3(.16,.15,.14),vec3(.32,.29,.26),smoothstep(.3,.5,h));
 ocean=mix(ocean,bed,dry);
 vec3 lc=mix(vec3(.12,.38,.1),vec3(.5,.42,.24),smoothstep(.54,.68,h));
 float ice=smoothstep(.78,.86,abs(p.y)+(h-.5)*.3);
 vec3 col=mix(ocean,lc,land); col=mix(col,vec3(.95),ice);
 float c=smoothstep(.55,.75,fbm(p*3.6+vec3(11.,0.,2.))); col=mix(col,vec3(1.),c*.7);
 vec3 n=normalize(vN); float d=max(dot(n,sunDir),0.);
 col*=.45+1.1*d; gl_FragColor=vec4(col,1.); }`;
// 空気の層：ふちほど濃い青
// 視線が地球に当たる所は薄く、地球のふちの外（層だけを通る所）は濃くする
const atmoVS = 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
const atmoFS = 'varying vec3 vW; uniform float glow; uniform vec3 ctr; uniform float rad; void main(){ vec3 d=normalize(vW-cameraPosition); float m=length(cross(ctr-cameraPosition,d)); float a=mix(.04,.9,smoothstep(rad-rad*.0004,rad,m)); gl_FragColor=vec4(vec3(.12,.42,1.)*glow,a*step(.01,glow)); }';

function makeEarth() {
  const u = { sunDir: { value: V3(4, 12, 8).normalize() }, dry: { value: 0 }, glow: { value: 1 }, ctr: { value: C }, rad: { value: R } };
  const g = new THREE.Group(); g.position.copy(C);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 128), new THREE.ShaderMaterial({ uniforms: u, vertexShader: earthVS, fragmentShader: earthFS }));
  ball.castShadow = true; g.add(ball);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R + AIR, 256, 128), new THREE.ShaderMaterial({ uniforms: u, vertexShader: atmoVS, fragmentShader: atmoFS, transparent: true, depthWrite: false }));
  g.add(atmo);
  return { g, u };
}

const woodTex = () => canvasTex(512, 512, (c, w, h) => {
  const r = rng(7); c.fillStyle = '#d9b98c'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) { c.fillStyle = `hsl(32,${40 + 10 * r()}%,${66 + 8 * r()}%)`; c.fillRect(0, i * 64, w, 62); c.fillStyle = 'rgba(90,60,30,.25)'; c.fillRect(0, i * 64 + 62, w, 2); }
}, [6, 6]);
const moonTex = () => canvasTex(1024, 512, (c, w, h) => {
  const r = rng(30); c.fillStyle = '#a7a7a2'; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { c.fillStyle = 'rgba(70,70,72,.35)'; c.beginPath(); c.ellipse(r() * w, h * (0.2 + 0.6 * r()), 40 + 90 * r(), 30 + 60 * r(), 0, 0, TAU); c.fill(); }
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, s = 3 + 18 * r() ** 2; c.fillStyle = 'rgba(60,60,60,.45)'; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); c.fillStyle = 'rgba(230,230,225,.5)'; c.beginPath(); c.arc(x - s * 0.2, y - s * 0.2, s * 0.7, 0, TAU); c.fill(); }
});

function buildRoom(scene) {
  const wallM = M(0xeeebe6, { roughness: 0.9 });
  const box = (w, h, d, x, y, z, m = wallM) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m, false); b.position.set(x, y, z); scene.add(b); return b; };
  const floor = mesh(new THREE.PlaneGeometry(80, 30), M(0xffffff, { map: woodTex(), roughness: 0.7 }), false);
  floor.rotation.x = -Math.PI / 2; floor.position.set(28, 0, 5); scene.add(floor);
  // 部屋の壁（前は開けておく）。右の壁に戸口 z −3.7〜−1.3、高さ 3.6
  box(12.6, 5.4, 0.2, 0.2, 2.7, -4.6);
  box(0.2, 5.4, 9.2, -6.1, 2.7, 0);
  box(0.2, 5.4, 0.8, 6.5, 2.7, -4.1);
  box(0.2, 5.4, 5.8, 6.5, 2.7, 1.6);
  box(0.2, 1.8, 2.4, 6.5, 4.5, -2.5);
  // 廊下 x 6.6〜58
  const cM = M(0xe6e3dd, { roughness: 0.9 });
  box(52, 3.6, 0.2, 32.3, 1.8, -3.8, cM); box(52, 3.6, 0.2, 32.3, 1.8, -1.2, cM);
  box(52, 0.2, 2.8, 32.3, 3.7, -2.5, M(0xf4f4f4, { roughness: 0.9 }));
  box(0.2, 3.6, 2.8, 58.3, 1.8, -2.5, M(0x9aa3b5, { roughness: 0.9 }));
  const lampM = glowM(0xffffff, 1.6);
  for (let x = 7.3; x < 58; x += U) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.2), lampM); l.rotation.x = Math.PI / 2; l.position.set(x, 3.59, -2.5); scene.add(l); }
  // 台
  const wood = M(0xb07a45, { roughness: 0.5 });
  const top = mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 64), wood); top.position.y = 1.23; scene.add(top);
  const leg = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 16), wood); leg.position.y = 0.6; scene.add(leg);
  const foot = mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 32), wood); foot.position.y = 0.03; scene.add(foot);
  const brass = M(0xc9a24a, { metalness: 0.7, roughness: 0.3 });
  const base = mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.17, 32), brass); base.position.y = 1.345; scene.add(base);
  const ring = mesh(new THREE.TorusGeometry(0.35, 0.03, 12, 48), brass); ring.rotation.x = Math.PI / 2; ring.position.y = 1.43; scene.add(ring);
}

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xeeebe6);
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 140);
  lights(scene, stage, { amb: 0.6, sun: 1.3, pos: [4, 12, 8], range: 8 });
  buildRoom(scene);
  const earth = makeEarth(); scene.add(earth.g);

  // 人物：地球の左に立ち、地球の方を向く
  const hero = makeFigure({ standing: true, shirt: 0x2f7df6 });
  hero.g.position.set(-1.9, 0, -0.6); hero.g.rotation.y = Math.PI / 2; scene.add(hero.g);
  const identity = new THREE.Quaternion(), qa = new THREE.Quaternion();
  function aim(arm, target, k) {
    hero.g.updateMatrixWorld(true);
    const loc = hero.inner.worldToLocal(target.clone()).sub(arm.position), len = loc.length();
    qa.setFromUnitVectors(V3(0, -1, 0), loc.normalize());
    arm.quaternion.slerpQuaternions(identity, qa, k); arm.scale.y = lerp(1, len / 0.86, k);
  }

  // エベレスト：触れる点から上へ 0.10
  const a = 0.075 / R, dB = dC.clone().multiplyScalar(Math.cos(a)).addScaledVector(tau, Math.sin(a));
  const evPos = C.clone().addScaledVector(dB, R);
  const ev = new THREE.Group(); ev.position.copy(evPos); ev.quaternion.setFromUnitVectors(V3(0, 1, 0), dB); scene.add(ev);
  const cone = mesh(new THREE.ConeGeometry(0.006, EVEREST, 48), M(0x6b5a4a, { roughness: 0.9 }), false); cone.position.y = EVEREST / 2 - 0.0002; ev.add(cone);
  const snow = mesh(new THREE.ConeGeometry(0.002, EVEREST * 0.34, 32), M(0xffffff), false); snow.position.y = EVEREST * 0.84 - 0.0002; ev.add(snow);
  const evRing = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0004, 8, 64), glowM(0xffe033, 1.3)); evRing.position.copy(evPos); scene.add(evRing);

  // 水の玉
  const water = mesh(new THREE.SphereGeometry(BALL, 48, 32), M(0x2f8fff, { roughness: 0.05, transparent: true, opacity: 0.75, emissive: 0x0a3a80, emissiveIntensity: 0.4 }));
  water.position.set(0.75, 1.26 + BALL, 0.95); scene.add(water);

  // 宇宙ステーション：左のふちを通る傾いた軌道
  const n = tau.clone().multiplyScalar(0.35).add(V3(0, 0, 1)).normalize(), e2 = n.clone().cross(dC);
  const orbit = new THREE.Mesh(new THREE.TorusGeometry(R + ISS, 0.0025, 8, 256), glowM(0xffe033, 1, { transparent: true, opacity: 0.55 }));
  orbit.position.copy(C); orbit.quaternion.setFromUnitVectors(V3(0, 0, 1), n); scene.add(orbit);
  const iss = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), glowM(0xfff4c0, 3)); scene.add(iss);
  // 指：親指と人差し指。中心線の間が 3cm
  const skinM = M(0xffd9b3, { roughness: 0.7 });
  const fingers = [R + 0.018, R + 0.018 + ISS].map(r => {
    const f = mesh(new THREE.CapsuleGeometry(0.018, 0.2, 6, 12), skinM, false);
    f.position.copy(onEarth(r, 0.04)); f.quaternion.setFromUnitVectors(V3(0, 1, 0), tau); scene.add(f); return f;
  });
  const pinchHand = onEarth(1.03, 0.24), pinchC = onEarth(R + ISS / 2, 0.0), touchHand = onEarth(1.06, 0);

  // 静止衛星
  const sat = new THREE.Group(); sat.position.set(C.x + R + GEO, C.y, 0); scene.add(sat);
  sat.add(mesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), M(0xd4a537, { metalness: 0.7, roughness: 0.3 })));
  for (const s of [-1, 1]) { const p = mesh(new THREE.BoxGeometry(0.1, 0.003, 0.32), M(0x1d2f6b, { metalness: 0.4, roughness: 0.3 })); p.position.z = s * 0.22; sat.add(p); }
  const dish = mesh(new THREE.SphereGeometry(0.035, 16, 8, 0, TAU, 0, Math.PI / 2), M(0xffffff)); dish.rotation.z = Math.PI / 2; dish.position.x = -0.06; sat.add(dish);
  const satLamp = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), glowM(0xff4040, 2)); satLamp.position.y = 0.055; sat.add(satLamp);
  const pole = mesh(new THREE.CylinderGeometry(0.012, 0.012, C.y - 0.05, 8), M(0x777b84, { metalness: 0.5 })); pole.position.set(sat.position.x, (C.y - 0.05) / 2, 0); scene.add(pole);
  const poleFoot = mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.03, 24), M(0x777b84, { metalness: 0.5 })); poleFoot.position.set(sat.position.x, 0.015, 0); scene.add(poleFoot);
  const lineLen = GEO - 0.045;
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, lineLen, 8), glowM(0xffe033, 1.2)); line.rotation.z = Math.PI / 2; scene.add(line);

  // 月
  const moon = mesh(new THREE.SphereGeometry(MOON_R, 64, 32), M(0xffffff, { map: moonTex(), roughness: 0.95 })); moon.position.copy(MOON); scene.add(moon);
  const mPole = mesh(new THREE.CylinderGeometry(0.02, 0.02, MOON.y - MOON_R, 8), M(0x777b84, { metalness: 0.5 }), false); mPole.position.set(MOON.x, (MOON.y - MOON_R) / 2, MOON.z); scene.add(mPole);
  const mFoot = mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 24), M(0x777b84, { metalness: 0.5 }), false); mFoot.position.set(MOON.x, 0.02, MOON.z); scene.add(mFoot);
  const moonLight = new THREE.PointLight(0xffffff, 6, 6, 1.5); moonLight.position.set(MOON.x - 1.5, 3.2, MOON.z + 0.6); scene.add(moonLight);

  // カメラ：見る点・向き・距離・画角。距離と画角は対数で補間する
  const P = (tgt, dir, dist, fov, up = V3(0, 1, 0)) => ({ tgt, dir: dir.clone().normalize(), dist, fov, up: up.clone().normalize() });
  const fromCam = (camPos, tgt, fov) => P(tgt, camPos.clone().sub(tgt), camPos.distanceTo(tgt), fov);
  const mix = (A, B, k) => P(A.tgt.clone().lerp(B.tgt, k), A.dir.clone().lerp(B.dir, k), Math.exp(lerp(Math.log(A.dist), Math.log(B.dist), k)), Math.exp(lerp(Math.log(A.fov), Math.log(B.fov), k)), A.up.clone().lerp(B.up, k));
  const WIDE0 = P(V3(-0.6, 2.0, 0), V3(0.15, 0.18, 1), 10.2, 38), WIDE1 = P(V3(-0.6, 2.0, 0), V3(0.15, 0.18, 1), 9.6, 38);
  const EV0 = P(evPos, V3(0, 0, 1), 0.6, 8), EV1 = P(evPos, V3(0, 0, 1), 0.55, 8);
  const OC0 = P(V3(0.3, 1.85, 0.45), V3(0.35, 0.3, 1), 4.6, 36), OC1 = P(V3(0.45, 1.9, 0.6), V3(0.35, 0.3, 1), 4.1, 36);
  // 空気：右のふち（極の氷を避ける）を、ふちが横になるようにカメラを傾けて見る
  const qA = V3(1, 0.25, 0).normalize(), rim = C.clone().addScaledVector(qA, R + AIR * 0.3);
  const AIR0 = P(V3(0, 3.0, 0), V3(0, 0.1, 1), 3.2, 36), AIR1 = P(rim, V3(0, 0, 1), 0.6, 8, qA), AIR2 = P(rim, V3(0, 0, 1), 0.56, 8, qA);
  const ISS0 = P(V3(-0.3, 2.3, 0), V3(0.1, 0.15, 1), 4.2, 36), ISS1 = P(pinchC.clone().add(V3(0.12, 0.08, 0)), V3(0, 0, 1), 1.5, 24);
  const GEO0 = fromCam(V3(-4.6, 3.3, 2.6), V3(3.2, 2.2, -0.3), 40), GEO1 = fromCam(V3(-4.3, 3.25, 2.5), V3(3.2, 2.2, -0.3), 40);
  const BACK = P(V3(0.5, 2.2, 0), V3(0.1, 0.15, 1), 7, 38);
  const SIDE = fromCam(V3(3.0, 3.0, 1.6), V3(9, 2.4, -2.5), 40);
  const DOOR = P(V3(14, 2.3, -2.5), V3(-1, 0, 0), 10, 40), MOONP = P(MOON, V3(-1, 0.05, 0.02), 1.4, 40);
  const FIN0 = P(V3(-0.5, 2.1, 0), V3(0.15, 0.18, 1), 7, 38), FIN1 = P(V3(-0.7, 2.1, 0), V3(0.15, 0.18, 1), 6.0, 38);
  function pose(t) {
    if (t < CUT.oc) return t < T.evZoom ? mix(WIDE0, WIDE1, sstep(0, T.evZoom, t)) : t < T.evClose ? mix(WIDE1, EV0, sstep(T.evZoom, T.evClose, t)) : mix(EV0, EV1, sstep(T.evClose, CUT.oc, t));
    if (t < CUT.air) return mix(OC0, OC1, sstep(CUT.oc, CUT.air, t));
    if (t < CUT.iss) return t < T.airClose ? mix(AIR0, AIR1, sstep(T.airZoom, T.airClose, t)) : mix(AIR1, AIR2, sstep(T.airClose, CUT.iss, t));
    if (t < CUT.geo) return mix(ISS0, ISS1, sstep(T.issZoom, T.issClose, t));
    if (t < CUT.moon) return t < T.geoBack ? mix(ISS1, BACK, sstep(CUT.geo, T.geoBack, t)) : t < T.geoPull ? mix(BACK, GEO0, sstep(T.geoBack, T.geoPull, t)) : mix(GEO0, GEO1, sstep(T.geoPull, CUT.moon, t));
    if (t < CUT.fin) return t < T.side ? mix(GEO1, SIDE, sstep(CUT.moon, T.side, t)) : t < T.fly ? mix(SIDE, DOOR, sstep(T.side, T.door, t)) : mix(DOOR, MOONP, sstep(T.fly, T.arrive, t));
    return mix(FIN0, FIN1, sstep(CUT.fin, DUR, t));
  }

  function update(t) {
    // 海が抜けて、空気の場面で戻る
    earth.u.dry.value = t >= CUT.oc && t < CUT.air ? sstep(T.drain, T.drained, t) : 0;
    earth.u.glow.value = t < CUT.air ? 0 : t < CUT.iss ? 1.1 : 1;
    water.scale.setScalar(t >= CUT.oc && t < CUT.air ? Math.max(1e-4, sstep(T.ball, T.balled, t)) : 1e-4);
    evRing.scale.setScalar(t >= T.evClose && t < CUT.oc ? Math.max(1e-4, sstep(T.evClose, T.evClose + 0.3, t)) : 1e-4);
    // 腕：エベレストでは触れる、宇宙ステーションでは指で 3cm
    let k = 0, target = touchHand;
    if (t < CUT.oc) k = sstep(T.touch, T.touched, t);
    else if (t >= CUT.iss && t < CUT.moon) { k = sstep(T.pinch, T.pinched, t) * (1 - sstep(15.6, 16.2, t)); target = pinchHand; }
    aim(hero.armL, target, k); aim(hero.armR, target, 0);
    const fk = t >= CUT.iss && t < CUT.moon ? sstep(T.pinched - 0.25, T.pinched, t) * (1 - sstep(15.6, 15.9, t)) : 0;
    for (const f of fingers) f.scale.setScalar(Math.max(1e-4, fk));
    hero.head.rotation.y = 0;
    // 宇宙ステーション：1.4 rad/秒、issClose に左のふちを通る
    const on = t >= CUT.iss && t < CUT.moon, ph = 1.4 * (t - T.issClose);
    iss.position.copy(C).addScaledVector(dC, (R + ISS) * Math.cos(ph)).addScaledVector(e2, (R + ISS) * Math.sin(ph));
    iss.scale.setScalar(on ? 1 : 1e-4); orbit.visible = on;
    // 距離の線
    const lk = t >= CUT.geo && t < CUT.moon ? sstep(T.line, T.lined, t) : 0;
    line.scale.y = Math.max(1e-4, lk); line.position.set(C.x + R + lineLen * lk / 2, C.y, 0);
    satLamp.visible = Math.floor(t * 2) % 2 === 0;
    // カメラ
    const p = pose(t);
    cam.position.copy(p.tgt).addScaledVector(p.dir, p.dist); cam.up.copy(p.up); cam.lookAt(p.tgt);
    cam.fov = p.fov; cam.near = clamp(p.dist * 0.02, 0.004, 0.2); cam.updateProjectionMatrix();
  }
  const samples = t => (t >= T.fly && t < T.arrive ? 16 : (t >= T.evZoom && t < T.evClose) || (t >= T.airZoom && t < T.airClose) || (t >= T.issZoom && t < T.issClose) || (t >= CUT.geo && t < T.geoPull) || (t >= CUT.moon && t < T.door) || (t >= CUT.geo && t < T.geoPull) ? 8 : 4);
  const bloom = t => (t >= CUT.iss && t < CUT.geo ? 0.5 : 0.25);
  return { scene, cam, update, samples, bloom };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, '<b>地球を1m</b>に<br>すると', { from: 0, to: CUT.ev });
    ui.header(t, '地球を1mにすると', { from: CUT.ev - 0.2 });
    for (const [a, b, label, num, unit] of COUNTS) if (t >= a && t < b) ui.counter(t, { label, num, unit, popAt: a });
    ui.note(t, NOTE[2], NOTE[0], NOTE[1]);
    ui.big(t, [[BIG[0], BIG[1], BIG[2], 'sad']]);
    for (const c of [CUT.oc, CUT.air, CUT.iss, CUT.fin]) ui.flash(t, c, { pre: 0.08, post: 0.3 });
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
