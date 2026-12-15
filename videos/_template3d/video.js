// 3D 動画のひな形。このフォルダを videos/<番号>-<名前>/ に複製して書き換える。
import * as THREE from 'three';
import { createStage, W, H } from '../../lib/stage3d.js';
import { V3, M, mesh, makeFigure, lights } from '../../lib/parts.js';
import { sstep } from '../../lib/util.js';
import { DUR, FPS, T } from './timeline.js';

export const meta = { title: 'ひな形（3D）', duration: DUR, fps: FPS };

function buildMain(stage) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x24304a);
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  lights(scene, stage, { amb: 0.5, sun: 1.5 });
  const floor = mesh(new THREE.PlaneGeometry(40, 40), M(0x6b7a99), false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const hero = makeFigure({ shirt: 0x2f7df6 }); scene.add(hero.g);
  // update(t) は「時刻 t の状態」を毎回ゼロから計算する。前のコマの値を足し込まない。
  function update(t) {
    const jump = Math.max(0, t - T.jump);
    hero.g.position.y = Math.max(0, 6 * jump - 9 * jump * jump);
    hero.g.rotation.y = t * 1.5;
    cam.position.set(0, 3.2, 9 - 1.5 * sstep(0, DUR, t)); cam.lookAt(0, 1.6, 0);
  }
  const anchors = { hero: () => hero.head.getWorldPosition(V3()).add(V3(0, 0.9, 0)) };
  return { scene, cam, update, samples: () => 8, bloom: () => 0.2, anchors };
}

export default function ({ ui }) {
  const stage = createStage(), main = buildMain(stage);
  function frame(t) {
    stage.draw(main, t, FPS);
    ui.title(t, 'ここに<br><b>題名</b>');
    ui.header(t, 'ここに題名');
    ui.bubble(t, [[2.0, 3.0, 'せりふ']], main.anchors.hero(), main.cam);
    ui.stamp(t, [[T.jump, '跳んだ']]);
    ui.big(t, [[T.punch, DUR, '落ちの一言', 'sad']]);
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
