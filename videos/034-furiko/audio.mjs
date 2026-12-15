import { DUR, T, N, KAPPA, turns, SCALE } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [130.8, 196, 261.6], 0.02);
  s.swish(T.t0, 0.3, 0.3);
  // 振れの端に来るたびに鳴らす。かっぱ巻きの1本だけポッ
  for (let i = 0; i < N; i++) for (const t of turns(i)) {
    if (i === KAPPA) s.pop(t, 0.32); else s.ding(t, SCALE[i], 0.08);
  }
}
