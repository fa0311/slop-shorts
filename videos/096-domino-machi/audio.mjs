// 096 の音。当たるたびに1回鳴らす。物が大きいほど低く、長く、重くする（カタカタ → ドンドン → ズシンズシン）
import { TAU, lerp } from '../../lib/util.js';
import { ITEMS, HIT, N, GIANT, T_LAND, T_POKE } from './timeline.js';

const H0 = ITEMS[0].h, HN = ITEMS[GIANT].h;
function hit(s, t, h, vMul = 1) {
  const z = Math.log(h / H0) / Math.log(HN / H0); // 0（小）〜1（大）
  const f = 1900 * (h / H0) ** -0.4, dec = lerp(70, 5, z ** 0.8), len = lerp(0.07, 0.8, z), v = lerp(0.2, 0.42, z) * vMul;
  s.add(t, len, x => v * Math.sin(TAU * f * x * (1 - 0.35 * x)) * Math.exp(-x * dec));
  if (z < 0.45) s.noise(t, 0.025, 0.35 * (1 - z / 0.45), () => 0.6, x => Math.exp(-x * 220)); // カタッ
  if (z > 0.25) s.noise(t, len, 0.5 * Math.min(1, (z - 0.25) * 2) * vMul, () => lerp(0.2, 0.03, z), x => Math.exp(-x * lerp(30, 5, z))); // ズシッ
}

export default function (s) {
  for (let k = 0; k < N; k++) hit(s, HIT[k], ITEMS[k].h, k === GIANT ? 1.2 : 1);
  // 最後の1枚が地面に着く
  s.boom(T_LAND, 1.1); s.kick(T_LAND, 0.8);
  s.noise(T_LAND, 2.2, 1, () => 0.03, x => 0.5 * Math.exp(-x * 1.6));
  // 指がちょんと押される（最初の1枚と同じ音）
  hit(s, T_POKE, H0, 1.1);
}
