// 056 の音。時刻はすべて timeline.js から読む。
import { DUR, EXP, IN, T, VOICE, TOPUN } from './timeline.js';

// とぷん：250Hz から 0.25秒で上がる水の音
const topun = (s, t, v = 0.5) => s.add(t, 0.28, x => v * Math.exp(-x * 14) * Math.sin(2 * Math.PI * (220 * x + 1300 * x * x)));
// にゃー：550Hz を中心に上がって下がる、倍音つき
function meow(s, t, len = 0.75, v = 0.32) {
  s.add(t, len, x => {
    const k = x / len, env = Math.sin(Math.PI * k) ** 0.6;
    const ph = 2 * Math.PI * (520 * x + 260 * len / Math.PI * (1 - Math.cos(Math.PI * k)));
    let y = 0; for (let h = 1; h <= 6; h++) y += Math.sin(h * ph) * [0, 1, 0.8, 0.6, 0.35, 0.2, 0.1][h];
    return v * env * y / 2.5;
  });
}

export default function (s) {
  // 実験室の静かな和音（声があるので小さめ）
  s.pad(0, T.sink, [196, 246.9, 293.7], 0.02);
  s.ding(0.1, 523, 0.3);
  // 実験ごと：落とすシュッ、札のチーン（半音ずつ上げる）
  EXP.forEach((e, i) => { s.ding(e, 440 * 2 ** (i * 2 / 12), 0.22); s.swish(e + IN.drop, 0.35, 0.3); });
  for (const t of TOPUN) topun(s, t);
  // 実験4：持ち上げる
  s.pop(T.lift0, 0.4);
  // 実験5：ぽたぽた
  for (let t = T.drip0; t < T.drip1; t += 0.21) topun(s, t, 0.12);
  // 結論
  s.boom(T.sink, 0.35); s.jingle(T.stamp, 0.4);
  // 蛇口をひねる・出てくる・にゃー
  s.add(T.turn0, T.turn1 - T.turn0, x => 0.15 * Math.sin(2 * Math.PI * 1800 * x) * Math.exp(-x * 20));
  s.noise(T.out0, T.out1 - T.out0 + 0.3, 0.25, () => 0.15, x => Math.min(1, x / 0.1) * Math.max(0, 1 - x / 1.3));
  meow(s, T.meow);
  s.pad(T.sink + 0.5, DUR - T.sink - 0.5, [261.6, 329.6, 392], 0.02);
  // 読み上げ（VOICEVOX:四国めたん）
  for (const [t, text, o] of VOICE) s.say(t, text, o);
}
