import { DUR, T, SPINS, WIN, EMIT, SLOW, slowAdv, VIS } from './timeline.js';
import { rng, TAU } from '../../lib/util.js';

export default function (s) {
  const r = rng(9);
  // ピッ：四角っぽい短い電子音
  const beep = (t, f, v = 0.07, d = 0.035) => s.add(t, d, x => v * Math.sign(Math.sin(TAU * f * x)) * 0.6 * (1 - x / d));
  // ガコン：低い打撃＋箱の金属の鳴り
  const gakon = (t, v = 0.5) => {
    s.add(t, 0.25, x => v * Math.sin(TAU * (70 * x + 40 * (1 - Math.exp(-25 * x)) / 25 * 25)) * Math.exp(-x * 16));
    s.noise(t, 0.12, v * 0.9, () => 0.2, x => Math.exp(-x * 30));
    s.add(t, 0.35, x => v * 0.25 * (Math.sin(TAU * 610 * x) + 0.7 * Math.sin(TAU * 1033 * x)) * Math.exp(-x * 14));
  };
  // カチャ：缶どうしが当たる小さな音
  const clink = (t, v = 0.05) => { const f = 2200 + 2400 * r(); s.add(t, 0.08, x => v * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 1.48 * x)) * Math.exp(-x * 45)); };
  // ピロリロリン：回ごとに半音上げる
  const fanfare = (t, k) => {
    const base = 523.3 * 2 ** (Math.min(k, 16) / 12);
    [0, 4, 7, 12, 16, 19].forEach((n, i) => beep(t + i * 0.042, base * 2 ** (n / 12), 0.075, 0.07));
    s.ding(t + 0.25, base * 4, 0.05);
  };
  // 自販機のうなり（はずれの静けさまで）
  s.tone(0, T.lose, () => 100, t => 0.006, 3);

  SPINS.forEach((sp, k) => {
    const f = 1500 * 2 ** (Math.min(k, 16) / 12), dt = 0.065;
    for (let t = sp.s; t < sp.e - 0.02; t += dt) beep(t, f, 0.045);
    for (let d = 0; d < 3; d++) s.pop(sp.s + (sp.e - sp.s) * (0.42 + 0.17 * d), 0.12);
    fanfare(sp.e, k);
  });
  // 缶：最初の8本は1本ずつガコン、4回目からは当たりごとに拍のガコン＋缶の当たる音
  EMIT.slice(0, 8).forEach(e => gakon(e, 0.45));
  WIN.forEach((w, k) => { if (k >= 3) gakon(w + 0.12, 0.5); });
  for (let t = 11.68; t < T.aerial; t += 0.3) gakon(t, 0.5);
  let last = -1; for (const e of EMIT.slice(8)) if (e - last > 1 / 70) { clink(e + 0.3, 0.035); last = e; }
  s.noise(7, T.aerial - 7, 1, () => 0.18, x => 0.02 + 0.12 * Math.min(1, x / 4));
  // 上空：ガラガラガラ
  for (let t = T.aerial; t < T.back; t += 1 / 160) clink(t + r() * 0.006, 0.04 + 0.02 * r());
  s.noise(T.aerial, T.back - T.aerial, 1, () => 0.06, x => 0.25 * Math.min(1, x / 0.3) * Math.min(1, (T.back - T.aerial - x) / 0.2));
  s.boom(T.aerial, 0.5);
  // 戻る：ゆっくりになるピ…ピ…（いちばん遅いけたが数字をまたぐたび）
  for (let d = 0; d < 3; d++) s.pop(SLOW.stops[d], 0.14);
  const st = SLOW.stops[3], D = SLOW.dist[3];
  for (let m = 1; m <= D; m++) { const x = 1 - (1 - m / D) ** (1 / SLOW.pow[3]); beep(SLOW.s + x * (st - SLOW.s), 1300, 0.06); }
  // はずれのあとは静か。最後の1本がことん
  s.add(T.last + 0.3, 0.3, x => 0.3 * Math.sin(TAU * 180 * x) * Math.exp(-x * 30));
  s.add(T.last + 0.3, 0.4, x => 0.08 * Math.sin(TAU * 1400 * x) * Math.exp(-x * 18));
  // また回り始める
  for (let t = T.respin; t < DUR; t += 0.065) beep(t, 1500, 0.04);
}
