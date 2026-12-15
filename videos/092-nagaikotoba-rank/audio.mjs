// 092 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { RANKS, DUR } = TL;

export default function (s) {
  // 時計のカチッ（短い高い音）
  const tick = (t, v = 0.12) => s.add(t, 0.03, x => v * Math.sin(2 * Math.PI * 3200 * x) * Math.exp(-x * 180));
  s.ding(0.1, 523, 0.5);
  RANKS.forEach((r, i) => {
    // 順位の発表：ポッ＋チーン（順位が上がるほど高く）
    s.pop(r.S); s.ding(r.S, 440 * 2 ** (i * 2 / 12), 0.6);
    const [a, b] = r.clock;
    s.pop(a, 0.5); // 時計を押す
    if (r.n === 1) {
      // 1位：カチカチがどんどん速くなる。終わりまで止まらない
      let t = a, gap = 0.5;
      while (t < DUR - 0.02) { tick(t); t += gap; if (t > TL.WARP[1][0]) gap = Math.max(0.067, gap * 0.8); }
      for (const [ts] of TL.CAL_LABELS) { s.swish(ts, 0.5, 0.3); s.kick(ts, 0.5); }
      s.noise(TL.WARP[1][0], DUR - TL.WARP[1][0], 1, () => 0.4, x => 0.04 + 0.04 * Math.min(1, x));
      s.tone(TL.WARP[1][0], DUR - TL.WARP[1][0], t => 180 * 2 ** ((t - TL.WARP[1][0]) / 1.5), () => 0.03, 3);
      s.thud(TL.NOT_YET, 0.6);
      return;
    }
    const stop = b ?? r.end;
    for (let t = a; t < stop - 0.02; t += 0.5) tick(t);
    if (b !== null) { s.pop(b, 0.6); if (!r.dq) s.ding(b + 0.05, 1047, 0.5); }
    else s.swish(r.end - 0.05, 0.5); // 3位：言い終わらないまま次へ切られる
    if (r.dq) { s.bonk(r.dq, 0.6); s.tone(r.dq, 0.6, () => 110, () => 0.1, 6); }
  });
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, { voice: 'zundamon', ...o });
}
