import { TAU } from '../../lib/util.js';
import * as TL from './timeline.js';

export default function (s) {
  const { DUR, CUT } = TL;
  // 下敷き（場面ごとに少しずつ高く）
  [[0, CUT.s2, [196, 246.9, 293.7]], [CUT.s2, CUT.s3, [220, 277.2, 329.6]], [CUT.s3, CUT.s4, [246.9, 311.1, 370]], [CUT.s4, DUR, [261.6, 329.6, 392]]]
    .forEach(([a, b, f]) => s.pad(a, b - a, f, 0.03));

  // カチ：硬い金属の短い音
  const kachi = (t, f, v) => {
    s.add(t, 0.09, x => v * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 2.76 * x)) * Math.exp(-x * 55));
    s.noise(t, 0.03, v * 0.9, () => 0.6, x => Math.exp(-x * 160));
  };
  // ①硬貨：1枚ごとに半音上げ、回ごとに2半音上げる。最後の1枚でチーン
  TL.COIN_LANDS.forEach((lands, r) => {
    lands.forEach((t, k) => kachi(t, 1400 * 2 ** ((k + 2 * r) / 12), 0.3));
    s.ding(lands[lands.length - 1] + 0.02, 1046.5 * 2 ** (2 * r / 12), 0.22);
  });

  // ②引き出し：スッ（空気）… コト（木）
  TL.DRAWER_REPS.forEach(([st, d], r) => {
    const a = st + TL.DRAWER_DELAY;
    s.noise(a, d, 0.5, x => 0.08 + 0.15 * (1 - x / d), x => (1 - x / d) ** 1.5 * Math.min(1, x / 0.05));
    const t = TL.DRAWER_SHUT[r], f = 180 * 2 ** (2 * r / 12);
    s.add(t, 0.25, x => 0.55 * (Math.sin(TAU * f * x) + 0.6 * Math.sin(TAU * f * 2.3 * x)) * Math.exp(-x * 30));
    s.thud(t, 0.35);
    kachi(t + 0.005, 2200, 0.12);
  });

  // ③パズル：回りながら降りる間はシュッ、はまる瞬間にパチ
  TL.PIECE_REPS.forEach(([st, d], r) => {
    s.swish(st + TL.PIECE_DELAY + d * 0.4, 0.25, d * 0.4);
    const t = TL.PIECE_SNAP[r];
    s.noise(t, 0.05, 0.9, () => 0.6, x => Math.exp(-x * 120));
    s.add(t, 0.08, x => 0.35 * Math.sin(TAU * 2600 * 2 ** (2 * r / 12) * x) * Math.exp(-x * 70));
    s.kick(t, 0.3);
  });

  // ④100個：コココ…と2オクターブ上がる。最後の1個でチーン
  TL.BALL_LANDS.forEach((lands, r) => {
    const order = lands.map((t, i) => [t, i]).sort((a, b) => a[0] - b[0]);
    order.forEach(([t], n) => {
      const f = 500 * 2 ** (2 * n / 99 + 2 * r / 12);
      s.add(t, 0.05, x => 0.22 * Math.sin(TAU * f * x) * Math.exp(-x * 70));
    });
    const last = order[order.length - 1][0];
    s.ding(last + 0.02, 1568 * 2 ** (2 * r / 12), r === 2 ? 0.4 : 0.3);
  });
}
