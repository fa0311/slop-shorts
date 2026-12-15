// 007 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 打鍵（0.08秒おき）
  for (let t = TL.TAP.from; t <= TL.TAP.to + 1e-9; t += TL.TAP.step) s.pop(t, TL.TAP.v);
  // n=1〜25：チーン。半音ずつ上げ、n=13 以降は 440Hz
  for (let n = 1; n <= TL.DING.lastN; n++) s.ding(TL.N_T[n], n >= TL.DING.fixFrom ? TL.DING.fixHz : TL.DING.base * 2 ** ((n - 1) / 12));
  // 机が折れる・床
  s.thud(TL.BREAK.at);
  s.boom(TL.FLOOR_HIT);
  // n=11〜25：床を抜く
  for (let n = TL.BUILDING.firstN; n <= TL.DING.lastN; n++) s.thud(TL.N_T[n]);
  // 持続音 60Hz→960Hz、音量 0.05→0.25
  const k = t => clamp((t - TL.DRONE.from) / (TL.DRONE.to - TL.DRONE.from));
  s.tone(TL.DRONE.from, TL.DRONE.to - TL.DRONE.from, t => lerp(TL.DRONE.f0, TL.DRONE.f1, k(t)), t => lerp(TL.DRONE.v0, TL.DRONE.v1, k(t)));
  // 場面転換とブラックホール
  for (const t of TL.FLASHES) s.boom(t);
  // 吸い込みの雑音：こもり 0.3→0.02、音量 0.3→0
  const len = TL.HISS.to - TL.HISS.from;
  s.noise(TL.HISS.from, len, 1, e => lerp(TL.HISS.lp0, TL.HISS.lp1, clamp(e / len)), e => lerp(TL.HISS.v0, TL.HISS.v1, clamp(e / len)));
  // 層の境目を通る
  for (const t of TL.BORDER_T) s.thud(t);
  // ブラックホールの下に敷く低い和音
  s.pad(TL.CHORD.from, TL.CHORD.to - TL.CHORD.from, TL.CHORD.freqs, TL.CHORD.v);
}
