// 110 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, STEPS, DUR } = TL;
const TAU = Math.PI * 2;

// びよん：上がる正弦波。f0 から 2.5 倍まで上がる
function boing(s, t, f0, v, len = 0.35) {
  s.add(t, len, x => { const ph = TAU * f0 * (x + 0.75 * x * x / len); return v * (Math.sin(ph) + 0.3 * Math.sin(2 * ph)) * Math.min(1, x * 80) * Math.exp(-x * 5); });
}

export default function (s) {
  // 下敷き（声があるので小さく）
  s.pad(0, DUR, [196, 246.9, 293.7], 0.015);
  // 段ごとに1つ。だんだん低く、大きく
  STEPS.slice(1).forEach(([t], i) => {
    if (t === T.glass) { s.noise(t, 0.9, 0.55, () => 0.6, x => Math.exp(-x * 5)); return; }
    boing(s, t, 620 * 0.84 ** i, 0.18 + 0.035 * i, 0.3 + 0.04 * i);
  });
  // 面接官の鼻
  boing(s, T.boss, 620, 0.3, 0.45);
  // 読み上げ（VOICEVOX:ずんだもん、VOICEVOX:四国めたん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
}
