// 027 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;

export default function (s) {
  // 下敷き（声があるので小さく）。バナナのあとの沈黙は止める
  s.pad(0, 12.5, [196, 246.9, 293.7], 0.02);
  s.pad(T.shakeUp, T.end - T.shakeUp, [174.6, 220, 261.6], 0.02);
  s.pop(T.apple, 0.5);
  s.ding(T.ding1, 880, 0.35);
  for (const [at] of TL.SWITCHES.slice(1)) s.pop(at, 0.5);
  // 高速切り替え：切り替わるたびに小さいポッ、上がっていく持続音
  for (let i = 1, prev = 0; i <= 300; i++) {
    const t = T.fastFrom + (T.half - T.fastFrom) * i / 300, n = TL.fastCount(t);
    if (n !== prev) { s.pop(t, 0.25); prev = n; }
  }
  s.tone(T.fastFrom, T.half - T.fastFrom, t => 300 + 500 * (t - T.fastFrom) / (T.half - T.fastFrom), () => 0.05, 3);
  // 半分球の震え：低いうなり。強さに合わせて大きく
  s.tone(T.half, T.split - T.half, t => 70 + 15 * Math.sin(t * 80), t => t < T.shakeUp ? 0.02 : 0.02 + 0.06 * (t - T.shakeUp) / (T.split - T.shakeUp), 5);
  s.boom(T.split, 0.5); s.pop(T.split + 0.02, 0.6);
  s.ding(T.ding2, 880, 0.35); s.ding(T.ding2 + 0.02, 1318.5, 0.25);
  // 読み上げ（VOICEVOX:四国めたん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
}
