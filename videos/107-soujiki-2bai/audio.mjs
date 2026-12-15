// 107 の音。時刻はすべて timeline.js から読む。
import { DUR, STEP_T, T, stepAt } from './timeline.js';
import { sstep, lerp } from '../../lib/util.js';

export default function (s) {
  // スイッチが入る
  s.pop(T.on, 0.4);
  // モーター（段が進むほど高く、大きく）
  s.tone(T.on, T.quiet - T.on, t => 70 * 2 ** (stepAt(t) / 7), t => lerp(0.03, 0.1, sstep(1, 15, t)) * (1 - sstep(T.quiet - 0.08, T.quiet, t)), 5);
  // 段ごとの打音：だんだん大きく、低く
  STEP_T.forEach((t, i) => {
    const f = 440 * 2 ** (-i / 6), v = 0.16 + 0.03 * i;
    s.add(t, 0.7, x => v * (Math.sin(2 * Math.PI * f * x) + 0.5 * Math.sin(4 * Math.PI * f * x) + 0.25 * Math.sin(6 * Math.PI * f * x)) * Math.exp(-x * 5) * Math.min(1, x * 200));
  });
  // スイッチを押す（止まらない）
  for (const t of T.press) s.pop(t + 0.05, 0.25);
  // 風
  s.noise(STEP_T[4], T.quiet - STEP_T[4], 1, x => 0.04 + 0.15 * sstep(0, 9, x), x => 0.06 + 0.3 * sstep(0, 9, x) * (1 - sstep(T.quiet - STEP_T[4] - 0.08, T.quiet - STEP_T[4], x)));
  // 落ち
  s.pad(T.end, DUR - T.end, [196, 246.9, 293.7]);
  s.ding(T.lamp, 1320, 0.22); s.ding(T.lamp + 0.15, 1320, 0.22);
  s.boom(T.reveal, 0.45);
}
