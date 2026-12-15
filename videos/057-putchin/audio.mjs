import { DUR, T, TAPS } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.03);
  s.swish(T.reach + 0.4, 0.2);
  s.pop(T.snap, 0.9);
  s.ding(T.mm, 1320, 0.12);
  for (const x of TAPS) s.kick(x, 0.5);
  for (let i = 0; i < 4; i++) s.swish(T.shake + 0.25 + 0.25 * i, 0.35, 0.2);
  s.noise(T.dryer + 0.1, T.vac - T.dryer - 0.2, 1, () => 0.35, k => 0.22 * Math.min(1, k / 0.15) * Math.min(1, (T.vac - T.dryer - 0.2 - k) / 0.15));
  s.noise(T.vacOn, T.vacDown - T.vacOn + 0.2, 1, () => 0.12, k => 0.3 * Math.min(1, k / 0.1) * Math.min(1, (T.vacDown - T.vacOn + 0.2 - k) / 0.15));
  s.tone(T.vacOn, T.vacDown - T.vacOn + 0.2, t => 140 + 20 * Math.min(1, t - T.vacOn), t => 0.05, 6);
  s.swish(T.zip1, 0.4, 0.15); s.swish(T.zip2, 0.4, 0.15);
  s.pop(T.look1, 0.3); s.pop(T.look2, 0.3);
  s.swish(T.flip, 0.3, 0.3);
  s.swish(T.slip, 0.5, 0.25);
  s.thud(T.land, 0.9); s.boom(T.land, 0.35);
  s.sadTrombone(T.trombone, 0.5);
}
