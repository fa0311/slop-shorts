import { ITEM_T, BOX, SUCK, NEXT } from './timeline.js';
import { sstep } from '../../lib/util.js';
export default function (s) {
  s.pad(0, BOX.from, [55, 82.4, 110], 0.025);
  // 物が出るたびに低いドン。後ろの物ほど少し大きく
  ITEM_T.forEach((t, k) => s.kick(t, 0.35 + 0.025 * k));
  // 箱：ゆっくり現れる間の低いうなり → 画面いっぱいで低いドーン
  s.tone(BOX.from, SUCK.to - BOX.from, t => 40 - 10 * sstep(BOX.from, SUCK.to, t), t => 0.12 * sstep(BOX.from, BOX.full, t) * (1 - sstep(SUCK.to - 0.2, SUCK.to, t)), 5);
  s.boom(BOX.full, 1);
  // 太陽が吸い込まれる
  const d = SUCK.to - SUCK.from;
  s.noise(SUCK.from, d, 1, x => 0.4 - 0.37 * x / d, x => 0.25 * Math.sin(Math.PI * x / d));
  s.pop(NEXT.at, 0.5);
}
