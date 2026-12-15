import { ITEM_T, TOWER, DUR } from './timeline.js';
import { sstep } from '../../lib/util.js';
export default function (s) {
  s.pad(0, TOWER.from, [55, 82.4, 110], 0.025);
  // 物が出るたびに低いドン。後ろの物ほど少し大きく
  ITEM_T.forEach((t, k) => s.kick(t, 0.35 + 0.025 * k));
  // 塔：低いドン → 伸びる間、上がっていくうなり → 宇宙ステーションを越えたところで低いドーン
  s.kick(TOWER.from, 0.75);
  s.tone(TOWER.from, DUR - TOWER.from, t => 38 + 40 * sstep(TOWER.from, DUR, t), t => 0.12 * sstep(TOWER.from, TOWER.from + 0.6, t) * (1 - sstep(DUR - 0.15, DUR, t)), 5);
  s.boom(TOWER.pass, 1);
}
