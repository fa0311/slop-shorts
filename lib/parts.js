// 3D の部品。動画はここから組み合わせて使う。使い方は docs/parts.md
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, rng } from './util.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
export function mesh(geo, mat, sh = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = sh; m.receiveShadow = true; return m; }
export const NETA = { maguro: 0xd7263d, salmon: 0xff7a45, tamago: 0xffd23f, ebi: 0xffa98f };

export function makeSushi(type) {
  const g = new THREE.Group();
  if (type === 'kappa') {
    for (const x of [-0.14, 0.14]) {
      const r = new THREE.Group();
      r.add(mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.17, 24), M(0x13201a, { roughness: 0.9 })));
      r.add(mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.176, 24), M(0xfbfbf6)));
      r.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.182, 16), M(0x43b049)));
      r.position.set(x, 0.085, 0); g.add(r);
    }
    return g;
  }
  const rice = mesh(new RoundedBoxGeometry(0.22, 0.14, 0.42, 4, 0.06), M(0xfbfbf6, { roughness: 0.9 })); rice.position.y = 0.07; g.add(rice);
  const th = type === 'tamago' ? 0.1 : 0.065;
  const neta = mesh(new RoundedBoxGeometry(0.27, th, 0.54, 4, 0.03), M(NETA[type], { roughness: 0.35 })); neta.position.y = 0.14 + th / 2; g.add(neta);
  if (type === 'tamago') { const n = mesh(new THREE.BoxGeometry(0.285, 0.26, 0.09), M(0x13201a, { roughness: 0.9 })); n.position.y = 0.13; g.add(n); }
  if (type === 'maguro' || type === 'salmon') for (const z of [-0.14, 0, 0.14]) { const s = mesh(new THREE.BoxGeometry(0.272, 0.067, 0.014), M(type === 'maguro' ? 0xff8f9c : 0xffd9c2), false); s.position.set(0, 0.14 + th / 2, z); s.rotation.y = 0.5; g.add(s); }
  if (type === 'ebi') { const tl = mesh(new THREE.ConeGeometry(0.11, 0.2, 12), M(0xff5a36)); tl.rotation.x = Math.PI / 2; tl.position.set(0, 0.17, 0.34); tl.scale.y = 1; tl.scale.z = 0.4; g.add(tl); }
  return g;
}
export function makePlate(rim) {
  const g = new THREE.Group();
  const d = mesh(new THREE.CylinderGeometry(0.4, 0.28, 0.06, 40), M(0xffffff, { roughness: 0.25 })); d.position.y = 0.03; g.add(d);
  const r = mesh(new THREE.TorusGeometry(0.385, 0.026, 10, 48), M(rim, { roughness: 0.3, metalness: rim === 0xf5b301 ? 0.6 : 0 })); r.rotation.x = Math.PI / 2; r.position.y = 0.06; g.add(r);
  return g;
}

export function makeFigure({ shirt = 0x3b82f6, skin = 0xffd9b3, cap = null, chef = false, sticks = false, standing = false } = {}) {
  const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner);
  const body = mesh(new THREE.CapsuleGeometry(0.5, 0.6, 8, 24), M(shirt)); body.position.y = 1.55; inner.add(body);
  const head = new THREE.Group(); head.position.y = 2.55; inner.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.54, 32, 24), M(skin, { roughness: 0.7 })));
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x1b1b1b });
  const eyes = [-0.2, 0.2].map(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), eyeM); e.position.set(x, 0.07, 0.49); head.add(e); return e; });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: 0x7a2b2b })); mouth.position.set(0, -0.17, 0.5); mouth.scale.set(1, 0.5, 0.4); head.add(mouth);
  for (const x of [-0.33, 0.33]) { const c = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), new THREE.MeshBasicMaterial({ color: 0xff9aa2, transparent: true, opacity: 0.7 })); c.position.set(x, -0.08, 0.425); c.lookAt(x * 3, -0.2, 3); head.add(c); }
  let capM = null;
  if (cap) { capM = new THREE.Group(); const dome = mesh(new THREE.SphereGeometry(0.56, 24, 12, 0, TAU, 0, Math.PI / 2), M(cap)); const brim = mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), M(cap)); brim.position.set(0, 0.02, 0.5); capM.add(dome, brim); capM.position.y = 0.12; capM.rotation.x = -0.55; head.add(capM); }
  if (chef) { const hat = mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.55, 24), M(0xffffff)); hat.position.y = 0.62; head.add(hat); }
  const arm = side => {
    const p = new THREE.Group(); p.position.set(side * 0.6, 1.98, 0); inner.add(p);
    const a = mesh(new THREE.CapsuleGeometry(0.13, 0.6, 6, 12), M(shirt)); a.position.y = -0.42; p.add(a);
    const h = mesh(new THREE.SphereGeometry(0.16, 16, 12), M(skin)); h.position.y = -0.86; p.add(h);
    return p;
  };
  const armR = arm(1), armL = arm(-1);
  let tip = null;
  if (sticks) {
    for (const dx of [-0.035, 0.035]) { const s = mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.95, 8), M(0x8a5a2b)); s.position.set(dx, -1.3, 0); armR.add(s); }
    tip = new THREE.Object3D(); tip.position.set(0, -1.75, 0); armR.add(tip);
  }
  const stool = new THREE.Group();
  const seat = mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 24), M(0xb3202a)); seat.position.y = 0.95; stool.add(seat);
  const leg = mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.9, 12), M(0x555a66, { metalness: 0.6, roughness: 0.3 })); leg.position.y = 0.45; stool.add(leg);
  g.add(stool);
  // 立ち姿：椅子を消して脚を付ける
  if (standing) { stool.visible = false; for (const x of [-0.22, 0.22]) { const l = mesh(new THREE.CapsuleGeometry(0.16, 0.75, 6, 12), M(0x2b3140)); l.position.set(x, 0.54, 0); inner.add(l); } }
  return { g, inner, body, head, eyes, mouth, armR, armL, cap: capM, tip, stool };
}

// 皿・シャリ・ネタの3つの instanced mesh でまとめて描く寿司の群れ
export function makeSwarm(n, seed) {
  const r = rng(seed), g = new THREE.Group();
  const plate = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.28, 0.06, 16), M(0xffffff, { roughness: 0.3 }), n);
  const rice = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.14, 0.42), M(0xfbfbf6), n);
  const neta = new THREE.InstancedMesh(new THREE.BoxGeometry(0.27, 0.07, 0.54), M(0xffffff, { roughness: 0.35 }), n);
  const cols = [0xd7263d, 0xff7a45, 0xffd23f, 0xffa98f, 0xd7263d], c = new THREE.Color();
  for (let i = 0; i < n; i++) neta.setColorAt(i, c.setHex(cols[Math.floor(r() * cols.length)]));
  for (const m of [plate, rice, neta]) { m.castShadow = true; m.frustumCulled = false; g.add(m); }
  const B = new THREE.Matrix4(), T1 = new THREE.Matrix4().makeTranslation(0, 0.1, 0), T2 = new THREE.Matrix4().makeTranslation(0, 0.205, 0), X = new THREE.Matrix4(), S = V3();
  return {
    g, plate, neta,
    set(i, pos, quat, s, withPlate = true) {
      B.compose(pos, quat, S.set(s, s, s));
      plate.setMatrixAt(i, withPlate ? B : X.makeScale(0, 0, 0));
      rice.setMatrixAt(i, X.multiplyMatrices(B, T1)); neta.setMatrixAt(i, X.multiplyMatrices(B, T2));
    },
    flush() { for (const m of [plate, rice, neta]) m.instanceMatrix.needsUpdate = true; },
  };
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export function lights(scene, stage, { amb = 0.7, sun = 2.2, pos = [6, 14, 8], range = 10, env = 0.5, size = 2048 } = {}) {
  scene.environment = stage.envTex; scene.environmentIntensity = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, amb));
  const d = new THREE.DirectionalLight(0xfff2dd, sun); d.position.set(...pos); d.castShadow = true;
  d.shadow.mapSize.set(size, size); d.shadow.bias = -0.0004; d.shadow.normalBias = 0.03;
  Object.assign(d.shadow.camera, { left: -range, right: range, top: range, bottom: -range, near: 0.5, far: range * 6 });
  scene.add(d); return d;
}

const earthVS = 'varying vec3 vP; varying vec3 vN; void main(){ vP=position; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const earthFS = `varying vec3 vP; varying vec3 vN; uniform vec3 sunDir; uniform float ct;
float hash(vec3 p){p=fract(p*0.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p*=2.03;a*=.5;}return s;}
void main(){ vec3 p=normalize(vP); float h=fbm(p*2.1+vec3(3.7,1.3,8.1)); float land=smoothstep(.5,.52,h);
 vec3 ocean=mix(vec3(.01,.07,.28),vec3(.03,.25,.55),smoothstep(.3,.5,h));
 vec3 lc=mix(vec3(.12,.38,.1),vec3(.5,.42,.24),smoothstep(.54,.68,h));
 float ice=smoothstep(.78,.86,abs(p.y)+(h-.5)*.3);
 vec3 col=mix(ocean,lc,land); col=mix(col,vec3(.95),ice);
 float c=smoothstep(.5,.72,fbm(p*3.6+vec3(11.,ct,2.))); col=mix(col,vec3(1.),c*.9);
 vec3 n=normalize(vN); float d=max(dot(n,sunDir),0.);
 col*=.05+1.5*d; gl_FragColor=vec4(col,1.); }`;
const atmoFS = 'varying vec3 vN; varying vec3 vV; uniform vec3 sunDir; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5); float d=.25+.75*max(dot(normalize(vN),sunDir),0.); gl_FragColor=vec4(vec3(.3,.6,1.)*f*d*1.6,1.); }';
const atmoVS = 'varying vec3 vN; varying vec3 vV; void main(){ vec4 w=modelMatrix*vec4(position,1.); vN=mat3(modelMatrix)*normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';

export function makeStars(n, seed, rad) {
  const r = rng(seed), pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - u * u); pos.set([s * Math.cos(a) * rad, u * rad, s * Math.sin(a) * rad], i * 3); const b = 0.4 + r() ** 3 * 2.5; col.set([b, b, b * (0.85 + r() * 0.3)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 3.2, sizeAttenuation: false, vertexColors: true })); p.frustumCulled = false; return p;
}
export function makeEarth(sunDir) {
  const g = new THREE.Group(), u = { sunDir: { value: sunDir }, ct: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: earthVS, fragmentShader: earthFS });
  const capT = canvasTex(512, 512, (c, w) => { const gr = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, '#fff7c2'); gr.addColorStop(0.2, '#ffd84a'); gr.addColorStop(0.21, '#ffab2e'); gr.addColorStop(0.55, '#f2761b'); gr.addColorStop(0.56, '#c9441a'); gr.addColorStop(0.95, '#8f2d14'); gr.addColorStop(0.96, '#4a3524'); gr.addColorStop(1, '#4a3524'); c.fillStyle = gr; c.fillRect(0, 0, w, w); });
  const halves = [0, 1].map(k => {
    const h = new THREE.Group();
    h.add(new THREE.Mesh(new THREE.SphereGeometry(10, 96, 48, 0, TAU, k ? Math.PI / 2 : 0, Math.PI / 2), mat));
    const cap = new THREE.Mesh(new THREE.CircleGeometry(10, 96), new THREE.MeshBasicMaterial({ map: capT })); cap.rotation.x = k ? -Math.PI / 2 : Math.PI / 2; h.add(cap);
    g.add(h); return h;
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(10.9, 64, 32), new THREE.ShaderMaterial({ uniforms: u, vertexShader: atmoVS, fragmentShader: atmoFS, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); g.add(atmo);
  return { g, halves, atmo, u };
}

