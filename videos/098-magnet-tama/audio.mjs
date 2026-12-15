// 098 の音。時刻は timeline.js、玉どうしが当たる時刻と形になった時刻は sim.js の物理（映像と同じ計算）から得る。
import { rng } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate } from './sim.js';

const TAU = Math.PI * 2;
// カチ：高い短い音（金属の玉どうし）
const click = (s, t, f, v) => s.add(t, 0.05, x => v * (Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * f * 1.48 * x)) * Math.exp(-x * 140));
// キーン：澄んだ長い鈴
const kiin = (s, t, f, v, len = 1.6) => s.add(t, len, x => v * (Math.sin(TAU * f * x) + 0.3 * Math.sin(TAU * 2.0 * f * x) * Math.exp(-x * 3) + 0.25 * Math.sin(TAU * 2.76 * f * x) * Math.exp(-x * 8)) * Math.exp(-x * 3.2) * Math.min(1, x * 400));

export default function (s) {
  const sim = simulate(), R = rng(9801);
  const phaseAt = t => { let k = 0; for (let j = 0; j < TL.S.length; j++) if (t >= TL.S[j]) k = j; return k; };
  // 下敷き
  s.pad(0, TL.DUR, [110, 164.8, 220], 0.025);
  // 流れこむ
  s.noise(0, 1.5, 1, () => 0.25, e => 0.12 * (1 - e / 1.5));
  // 玉どうしが当たる：1/60秒ごとに1回。形が進むほど高く
  for (const [t, n] of sim.clicks) {
    const k = phaseAt(t), f = 2300 * 2 ** (k * 2 / 12) * (0.85 + 0.3 * R());
    click(s, t, f, Math.min(0.3, 0.05 + 0.035 * Math.log2(n)));
  }
  TL.S.forEach((st, k) => {
    const f = sim.forms[k];
    // 吸いこむ上昇音
    s.tone(st, f - st + 0.05, t => 180 * 2 ** (k * 2 / 12) * 2 ** (2.2 * (t - st) / (f - st)), t => 0.06 * Math.min(1, (t - st) * 20), 4);
    s.swish(st, 0.25, 0.3);
    if (k < 6) {
      // キーン（形ごとに高く）
      const b = 1318.5 * 2 ** (k * 2 / 12);
      kiin(s, f, b, 0.22); kiin(s, f + 0.01, b * 2, 0.06, 1.0);
      // はじける
      const e = TL.E[k]; s.pop(e, 0.5); s.swish(e, 0.45, 0.35); s.kick(e, 0.35);
      s.noise(e, 0.4, 1, () => 0.5, x => 0.25 * Math.exp(-x * 9));
    }
  });
  // 最後の円：キーン（和音）
  const ff = sim.forms[6];
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => kiin(s, ff + i * 0.012, f, 0.13, 2.4));
  s.pad(ff, 3.5, [261.6, 329.6, 392, 523.3], 0.05);
  // 外側の輪から順に光る：小さな鈴が上がっていく
  const RINGS = Math.max(...sim.finRing) + 1, PENTA = [0, 2, 4, 7, 9];
  for (let j = 0; j < RINGS; j++) {
    const semis = 12 * Math.floor(j / 5) + PENTA[j % 5];
    s.ding(TL.RAINBOW.from + j * TL.RAINBOW.step, 784 * 2 ** (semis / 12), 0.09);
  }
  // 遅れた玉：飛んできて、はまる
  s.swish(TL.LATE.from + 0.3, 0.4, TL.LATE.at - TL.LATE.from - 0.3);
  click(s, TL.LATE.at, 3200, 0.6); click(s, TL.LATE.at + 0.03, 2600, 0.35);
  s.kick(TL.LATE.at, 0.3);
  kiin(s, TL.LATE.at + 0.02, 2093, 0.1, 2.0);
}
