// 111 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { STAGES, T, landAt } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // 下敷き（静けさの前まで）
  s.pad(0, T.quiet, [293.7, 392, 440], 0.02);
  STAGES.forEach((st, i) => {
    // ぽち袋を渡す音
    const la = landAt(i);
    s.swish(la - 0.1, 0.35, 0.12); s.pop(la, 0.4);
    // 段の効果音：段ごとに低く、大きく
    const at = i === 0 ? la : st.t, f = 260 * (45 / 260) ** (i / 8), v = 0.15 + 0.06 * i;
    s.add(at, 0.6, x => v * Math.sin(TAU * f * x) * Math.exp(-x * 6));
    if (i >= 4) s.kick(at, 0.3 + 0.08 * (i - 4));
    if (i >= 6) s.boom(at, 0.35 + 0.15 * (i - 6));
  });
  // トラック
  s.noise(T.truckFrom, T.truckStop - T.truckFrom + 0.3, 0.6, () => 0.03, x => Math.sin(Math.PI * Math.min(1, x / 1.1)));
  // 列の足音
  for (let t = T.lineFrom; t < T.lineStop; t += 0.2) s.thud(t, 0.3);
  // 台車の列
  s.noise(T.cartsFrom, T.quiet - T.cartsFrom, 0.5, () => 0.04, x => Math.min(1, x / 0.5) * (1 - TL.sstep(T.quiet - T.cartsFrom - 0.15, T.quiet - T.cartsFrom, x)));
  // 17.2〜18.0 は無音
  // 落ち
  s.pad(T.end, T.freeze - T.end, [261.6, 329.6, 392], 0.024);
  s.swish(T.coin - 0.1, 0.35, 0.12); s.pop(T.coin, 0.45); s.ding(T.coin + 0.05, 880, 0.15);
  // にやり
  s.add(T.smirk, 0.5, x => 0.18 * Math.sin(TAU * (180 * x - 120 * x * x)) * Math.exp(-x * 5));
  // 笑顔が止まる
  s.thud(T.freeze, 0.5);
  s.add(T.freeze, TL.DUR - T.freeze, x => 0.035 * Math.sin(TAU * 55 * x) * Math.min(1, x / 0.3));
}
