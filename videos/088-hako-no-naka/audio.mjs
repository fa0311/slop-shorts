import { DUR, T, BOX, N_BOX } from './timeline.js';

// 開くたびに音が半音ずつ上がる
const note = i => 330 * 2 ** (i / 12);

export default function (s) {
  // 1箱目：テープをびーっ（ざらついた音が少しずつ高く）、ふたがぱかっ
  const b0 = BOX[0];
  s.noise(b0.o0, b0.peel1 - b0.o0, 0.9, x => 0.25 + 0.25 * x / (b0.peel1 - b0.o0), x => (0.55 + 0.45 * Math.abs(Math.sin(x * 47))) * Math.min(1, x * 10) * (1 - Math.max(0, x - (b0.peel1 - b0.o0) + 0.1) * 10));
  s.tone(b0.o0, b0.peel1 - b0.o0 - 0.05, t => 140 + 60 * (t - b0.o0), t => 0.03, 5);
  s.swish(b0.peel1, 0.5, 0.25); s.thud(b0.o1 - 0.15, 0.5); s.ding(b0.o1 - 0.15, note(0), 0.22);
  // 2箱目：リボンしゅるっ、ふたが抜ける
  const b1 = BOX[1];
  s.tone(b1.o0 + 0.1, 0.6, t => 500 + 1400 * (t - b1.o0 - 0.1), t => 0.025, 3);
  s.swish(b1.o0 + 0.3, 0.6, 0.45); s.pop(b1.untie1, 0.5); s.swish(b1.untie1 + 0.1, 0.5, 0.3); s.ding(b1.o1 - 0.1, note(1), 0.22);
  // 3箱目：横にすーっ
  const b2 = BOX[2];
  s.noise(b2.o0, b2.o1 - b2.o0, 0.5, x => 0.08 + 0.2 * x, x => Math.sin(Math.PI * x / (b2.o1 - b2.o0)) ** 2);
  s.ding(b2.o1, note(2), 0.22);
  // 4箱目：ぱたんぱたん
  const b3 = BOX[3], D3 = b3.o1 - b3.o0;
  s.pop(b3.o0 + 0.05, 0.4); for (let i = 0; i < 4; i++) s.thud(b3.o0 + D3 * (0.6 + i * 0.07), 0.45);
  s.ding(b3.o1, note(3), 0.22);
  // 5〜12箱目：開け方ごとの音 + 拍
  for (let k = 4; k < 12; k++) {
    const b = BOX[k], D = b.o1 - b.o0;
    s.kick(b.o0, 0.35);
    if (b.kind === 'lift') { s.pop(b.o0 + D * 0.1, 0.4); s.swish(b.o0 + D * 0.3, 0.45, D * 0.6); }
    if (b.kind === 'drawer') s.noise(b.o0, D, 0.45, x => 0.1 + 0.3 * x / D, x => Math.sin(Math.PI * x / D) ** 2);
    if (b.kind === 'flop') for (let i = 0; i < 4; i++) s.thud(b.o0 + D * (0.6 + i * 0.07), 0.38);
    if (b.kind === 'twist') { for (let i = 0; i < 6; i++) s.add(b.o0 + i * D * 0.09, 0.02, x => 0.25 * Math.sin(6.283 * 2400 * x) * Math.exp(-x * 300)); s.pop(b.o0 + D * 0.55, 0.45); }
    s.ding(b.o1, note(k), 0.2); s.swish(b.z0, 0.25, b.z1 - b.z0);
  }
  // 13〜40箱目：ぱぱぱぱ…（1つずつ高く）と、上がり続ける音
  for (let k = 12; k < N_BOX; k++) { const b = BOX[k]; s.pop(b.o0, 0.32); s.ding(b.o0, note(k) / 2, 0.13); if ((k - 12) % 2 === 0) s.kick(b.o0, 0.22); }
  s.tone(T.burst0, T.still - T.burst0, t => 220 * 2 ** (2.3 * (t - T.burst0) / (T.still - T.burst0)), t => 0.035, 4);
  s.noise(T.burst0, T.still - T.burst0 + 0.3, 0.25, () => 0.35, x => Math.min(1, x * 4) * Math.max(0, 1 - Math.max(0, x - (T.still - T.burst0)) * 4));
  // 止まる。静か（かすかな響きだけ）
  s.pad(T.still, T.pop - T.still, [880, 1320], 0.006);
  // 金の箱がゆっくり開く：きらきら
  for (let i = 0; i < 14; i++) s.ding(T.goldOpen + i * 0.15, 1568 * 2 ** ((i % 5) / 12), 0.03 + 0.004 * i);
  s.tone(T.goldOpen, T.pop - T.goldOpen, t => 300 + 500 * ((t - T.goldOpen) / (T.pop - T.goldOpen)) ** 2, t => 0.02 * (t - T.goldOpen) / (T.pop - T.goldOpen), 3);
  // ぼんっ
  s.boom(T.pop, 1.0); s.kick(T.pop, 0.6); s.thud(T.pop + 0.3, 0.5);
  s.pad(T.pop + 0.2, DUR - T.pop - 0.2, [130.8, 196, 261.6], 0.012);
}
