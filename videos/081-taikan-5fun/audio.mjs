import { DUR, ROWS, RET, FLASH1, FLASH2, ARRIVE, LAP2, SCHOOL } from './timeline.js';
const TAU = Math.PI * 2;
export default function (s) {
  s.pad(0, DUR, [130.8, 164.8, 196], 0.028);
  // 棒が出るたびにポッ。行が下がるほど低く（900Hz × 0.84^k）
  ROWS.forEach((r, k) => {
    const f = 900 * 0.84 ** k, v = 0.5;
    s.add(r.s, 0.14, x => v * Math.sin(TAU * (f * x + 4 * f * x * x)) * Math.exp(-x * 24));
  });
  // 遠くへ飛んでいく棒とカメラの戻り
  ROWS.forEach((r, k) => {
    if (k < 5) return;
    s.swish(r.s + r.plan[0][1] - 0.1, 0.45, 0.5);
    if (r.hold) s.swish(r.hold, 0.35, RET);
  });
  s.thud(SCHOOL.tOut, 0.6); s.thud(SCHOOL.tOut + 0.08, 0.4);
  s.swish(FLASH1 - 0.1, 0.5, 0.3); s.swish(FLASH2 - 0.1, 0.5, 0.3);
  s.swish(FLASH2, 0.4, 0.5);
  s.kick(ARRIVE, 0.6);
  s.swish(LAP2.from, 0.35, LAP2.to - LAP2.from);
}
