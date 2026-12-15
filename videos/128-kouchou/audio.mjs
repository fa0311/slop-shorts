import { DUR, T, EE, SAIGO } from './timeline.js';
import { TAU, sstep } from '../../lib/util.js';

export default function (s) {
  // 朝の校庭の下敷き
  s.pad(0, DUR, [196, 246.9, 293.7], 0.018);
  s.noise(0, DUR, 0.05, () => 0.04, () => 1);
  // 校長の「えー」：低くこもった声のような持続音
  for (const [a, b] of EE) {
    const d = b - a;
    s.tone(a, d, t => 98 * (1 - 0.06 * (t - a) / d) * (1 + 0.01 * Math.sin(TAU * 5 * t)), t => 0.11 * sstep(a, a + 0.08, t) * (1 - sstep(b - 0.15, b, t)), 9);
  }
  // 「最後に、」：吹き出しと数字。回数が多いほど高い
  for (const [t, n] of SAIGO) { s.pop(t, 0.35); s.ding(t + 0.05, 330 * 2 ** (n / 12), 0.16); }
  s.noise(T.relief, 0.7, 0.18, () => 0.08, x => Math.sin(Math.PI * x / 0.7) ** 2); // ほっ
  s.thud(T.fall + 0.35, 0.5);
  s.noise(T.grow0, T.grow1 - T.grow0 + 0.8, 0.12, x => 0.05 + 0.03 * Math.sin(x * 2), x => sstep(0, 0.6, x) * (1 - sstep(3, 3.8, x))); // 風
  for (let i = 0; i < 20; i += 4) s.pop(T.tubes + 0.03 * i, 0.15);
  s.thud(T.workerSet + 0.5, 0.45);
  for (let k = 0; k < 10; k++) s.kick(T.exit + 0.3 + k * 0.22, 0.08);
  for (let k = 0; k < 8; k++) s.kick(T.enter + k * 0.2, 0.06);
  s.thud(T.adultFall + 0.4, 0.55);
  // せきばらい
  for (const c of [T.cough, T.cough + 0.3]) { s.noise(c, 0.16, 0.5, () => 0.15, x => Math.exp(-x * 14)); s.kick(c, 0.15); }
}
