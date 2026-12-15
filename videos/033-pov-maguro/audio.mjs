// 033 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { LAP_T, CUT, lapPhase, sstep, lerp } = TL;

export default function (s) {
  // 周回の音（1周ごとに半音上がる）
  LAP_T.forEach((t, i) => { if (t >= CUT.light) return; s.ding(t, 220 * 2 ** (i / 12), t < 1 ? 0.1 : 0.16); s.kick(t, 0.3 + 0.01 * i); });
  // 箸がかすめる
  for (const n of TL.REACH_N) s.swish(TL.PASS(n) - 0.05, 0.5);
  // モーター
  s.tone(0, CUT.light, t => 48 * 2 ** (lapPhase(t) / 6.5), t => lerp(0.02, 0.08, sstep(0, CUT.sonic, t)));
  // 風
  s.noise(TL.WIND, CUT.light - TL.WIND, 1, x => 0.05 + 0.2 * sstep(0, 3, x), x => { const t = x + TL.WIND; return t < CUT.sonic ? 0.35 * sstep(TL.WIND, CUT.sonic, t) : t < CUT.space ? 0.3 : lerp(0.08, 0.4, sstep(14.5, 16.0, t)); });
  // 天井と壁がはがれる
  for (const t of TL.PEEL) s.thud(t, 0.5);
  s.boom(CUT.sonic, 1.0);
  // 宇宙へ
  s.noise(CUT.space - 0.3, 0.8, 0.6, x => 0.02 + 0.6 * (x / 0.8) ** 2, x => Math.sin(Math.PI * x / 0.8));
  s.tone(14.6, 1.4, t => 180 * 2 ** ((t - 14.6) / 1.4 * 4), t => 0.14 * ((t - 14.6) / 1.4) ** 2, 2);
  // 光速：衝撃のあと静か
  s.boom(CUT.light, 1.3);
  s.pad(CUT.light + 0.6, CUT.end - CUT.light - 0.6, [196, 246.9, 293.7], 0.05);
  s.pop(CUT.grab); s.swish(CUT.grab + 0.1, 0.5);
  s.kick(CUT.dive + 0.65, 0.5);
  // 心の声
  for (const [t, , , text] of TL.VOICE) s.say(t, text, TL.VOICE_OPT);
}
