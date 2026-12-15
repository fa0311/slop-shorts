// 2D 動画のひな形。このフォルダを videos/<番号>-<名前>/ に複製して書き換える。
import { createStage2D, W, H } from '../../lib/stage2d.js';
import { TAU, sstep } from '../../lib/util.js';
import { DUR, FPS, T, ballY } from './timeline.js';

export const meta = { title: 'ひな形（2D）', duration: DUR, fps: FPS };

export default function ({ ui }) {
  const { ctx } = createStage2D();
  function frame(t) {
    // 毎コマ全部描き直す。時刻 t だけから絵が決まるようにする。
    ctx.fillStyle = '#16213a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe033'; ctx.beginPath(); ctx.arc(W / 2, ballY(t), 90, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3b4a6b'; ctx.fillRect(0, 1500, W, 420);
    ui.title(t, 'ここに<br><b>題名</b>');
    ui.header(t, 'ここに題名');
    ui.stamp(t, T.bounces.map(b => [b, 'ぽよん', 0.6]));
    ui.big(t, [[T.punch, DUR, '落ちの一言', 'plain']]);
    ui.fade(t, DUR, 0.15);
  }
  return { frame };
}
