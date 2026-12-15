import { DUR, T, STEP_TIMES, NEXT_STEPS } from './timeline.js';
export default function (s) {
  // 暗い下敷き
  s.pad(0, T.d1, [55, 82.4, 98], 0.05);
  // 足音（近づくほど大きく）
  for (const st of STEP_TIMES) s.kick(st, 0.25 + 0.75 * (st / T.d1));
  // 顔の字が「今日」
  s.boom(T.today, 1.0);
  s.tone(T.today, 0.8, () => 46, (tt) => 0.25 * Math.max(0, 1 - (tt - T.today) / 0.8), 4);
  // 打鍵（1秒に14回）と紙
  s.add(T.type0, T.type1 - T.type0, (u) => {
    const ph = (u * 14) % 1, k = Math.floor(u * 14);
    const n = Math.sin(k * 91.7 + ph * 4000 * (1 + (k % 3) * 0.3)) * Math.sin(ph * 2900 + k);
    return 0.22 * n * Math.exp(-ph * 30);
  });
  for (let k = 0; k < 22; k += 3) s.swish(T.type0 + 0.1 + k * 0.11, 0.25, 0.25);
  s.pop(T.take, 0.6);
  s.ding(T.nod0 + 0.1, 440, 0.3);
  // 次の締切
  for (const st of NEXT_STEPS) s.kick(st, 1.0);
  s.tone(T.next, DUR - T.next, (tt) => 50 + 25 * (tt - T.next), (tt) => 0.18 * Math.min(1, (tt - T.next) / 0.6), 5);
}
