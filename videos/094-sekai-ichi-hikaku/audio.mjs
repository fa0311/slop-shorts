import { ITEM_T, READY, LIGHT_GO } from './timeline.js';
export default function (s) {
  s.pad(0, LIGHT_GO, [55, 82.4, 110], 0.025);
  ITEM_T.forEach((t, k) => {
    s.kick(t, 0.35 + 0.025 * k);
    // 走り出し：速い物ほど短く強く（光はドーン）
    if (k < 11) s.swish(t + READY, 0.25 + 0.04 * k, Math.max(0.12, 0.6 - 0.05 * k));
  });
  s.boom(LIGHT_GO, 1);
}
