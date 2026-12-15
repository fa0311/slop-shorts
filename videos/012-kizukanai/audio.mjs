import { T, SLURPS, STEPS } from './timeline.js';
const TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k;
export default function (s) {
  // ずずっ
  for (const t of SLURPS) s.noise(t, 0.25, 0.3, x => lerp(0.4, 0.15, x / 0.25), x => Math.sin(Math.PI * x / 0.25));
  // 店の空気
  s.pad(0, T.space, [262, 330, 392], 0.06);
  // UFO
  s.tone(T.ufoIn, T.ufoOut - T.ufoIn, t => 600 + 80 * Math.sin(TAU * 6 * t), () => 0.08);
  s.pop(T.cowTo, 0.2);
  // 寿司の輪
  s.boom(T.ringFrom, 0.3);
  for (let t = T.gokFrom; t <= T.gokTo + 1e-6; t += T.gokStep) s.thud(t, 0.15);
  // 巨人
  for (const t of STEPS) s.kick(t, 0.6);
  s.swish(T.chefRun);
  s.pop(T.blink, 0.15);
  // 光の球
  const d = T.ballFull - T.ballFrom;
  s.tone(T.ballFrom, d, t => 80 * 8 ** ((t - T.ballFrom) / d), t => lerp(0.03, 0.2, (t - T.ballFrom) / d));
  s.noise(T.ballFrom, d, 1, () => 0.05, x => lerp(0.05, 0.3, x / d));
  s.boom(T.white, 1);
  // 箸を置く
  s.thud(T.eatEnd, 0.2);
  // 宇宙（「15.4秒まではずずっだけ」に合わせて 15.4秒から）
  s.pad(T.eatEnd, T.end - T.eatEnd, [196, 246.9, 293.7], 0.05);
}
