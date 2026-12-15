// 3D の描画台。動きのぶれ（1コマを何回も描いて平均する）と光のにじみをまとめて面倒みる。
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { TexturePass } from 'three/addons/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export const W = 1080, H = 1920;
const DRAFT = new URLSearchParams(location.search).has('draft');

export function createStage() {
  const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const envTex = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

  const rtScene = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
  const rtAcc = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
  const accQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tex: { value: rtScene.texture }, w: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: 'uniform sampler2D tex; uniform float w; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(tex,vUv).rgb*w,1.); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false,
  }));
  const composer = new EffectComposer(renderer);
  composer.addPass(new TexturePass(rtAcc.texture));
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.3, 0.7, 1.25);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // sc = { scene, cam, update(t), samples?(t), bloom?(t) }
  // samples: 1コマを何回描くか。速く動くものがあるほど増やす（1〜48）。bloom: 光のにじみの強さ（0.1〜1.2）。
  function draw(sc, t0, fps = 30) {
    let S = Math.max(1, Math.round(sc.samples ? sc.samples(t0) : 1)); if (DRAFT) S = Math.min(S, 4);
    const shutter = 0.6 / fps;
    renderer.setRenderTarget(rtAcc); renderer.setClearColor(0x000000, 1); renderer.clear();
    for (let s = 0; s < S; s++) {
      sc.update(t0 + (S > 1 ? s / S * shutter : 0));
      renderer.setRenderTarget(rtScene); renderer.autoClear = true; renderer.render(sc.scene, sc.cam);
      renderer.setRenderTarget(rtAcc); renderer.autoClear = false; accQuad.material.uniforms.w.value = 1 / S; accQuad.render(renderer);
    }
    renderer.autoClear = true; renderer.setRenderTarget(null);
    bloom.strength = sc.bloom ? sc.bloom(t0) : 0.2; composer.render();
    sc.update(t0); // 字幕の位置合わせ用に、コマの先頭の状態へ戻す
  }
  return { renderer, envTex, draw };
}
