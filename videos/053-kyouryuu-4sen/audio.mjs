// 053 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT, DUR } = TL;

export default function (s) {
  // 森のざわめき（声があるので小さく）
  s.noise(0, DUR, 1, () => 0.03, x => 0.05 * Math.min(1, x / 0.3) * Math.min(1, (DUR - x) / 0.4));
  // 題名・番号が変わる
  s.ding(TL.TITLE_DING, 523);
  for (const [t, f] of TL.NUM_DINGS) { s.pop(t); s.ding(t, f); }
  // ①ほえる：低いうなり（90→65Hz）＋ざらざらした息
  const [r0, r1] = TL.ROAR, rl = r1 - r0, env = t => Math.min(1, (t - r0) / 0.15) * Math.min(1, (r1 - t) / 0.4);
  s.tone(r0, rl, t => 90 - 25 * (t - r0) / rl + 6 * Math.sin(t * 70), t => 0.35 * env(t), 10);
  s.noise(r0, rl, 0.5, () => 0.12, x => Math.min(1, x / 0.15) * Math.min(1, (rl - x) / 0.4));
  s.boom(r0, 0.35);
  // ②走る足音、止まって鳴く
  for (let t = TL.RAP.run0 + 0.1; t < TL.RAP.run1; t += 0.13) s.thud(t, 0.12);
  s.tone(TL.RAP.chirp, 0.22, t => 1400 + 900 * Math.sin(Math.PI * (t - TL.RAP.chirp) / 0.22), t => 0.12 * Math.sin(Math.PI * (t - TL.RAP.chirp) / 0.22), 3);
  // ③水しぶき、魚をくわえる
  for (const [t, d, v] of TL.SPLASH) s.noise(t, d, v, x => 0.35 - 0.2 * x / d, x => Math.min(1, x / 0.05) * Math.exp(-x * 2.5));
  s.swish(TL.SPI.jump, 0.3); s.thud(TL.SPI.snap, 0.5); s.pop(TL.SPI.snap, 0.6);
  // ④着ぐるみ：ファンの音、きゅっきゅっと走る、つまずいて、ぼよん
  const P = TL.SUIT;
  s.tone(CUT.s4, DUR - CUT.s4, () => TL.FAN.f, () => TL.FAN.v, 4);
  for (let t = P.run0 + 0.1; t < P.trip; t += 1 / 5.2) s.bonk(t, 0.12);
  s.swish(P.trip, 0.45, 0.3);
  s.bonk(P.land, 0.6); s.thud(P.land, 0.5);
  for (let t = P.land + 0.4; t < DUR - 0.3; t += 1 / 6.4) s.pop(t, 0.05);
  // 最後：ヴェロキラプトルの足音
  for (let t = P.pass0 + 0.1; t < DUR - 0.2; t += 1 / 4.4) s.thud(t, 0.08);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text] of TL.VOICE) s.say(t, text, { speed: TL.VOICE_SPEED });
}
