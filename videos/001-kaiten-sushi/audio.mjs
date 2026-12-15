// 001 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import * as TL from './timeline.js';
const { LAP_T, CUT, lapPhase, sstep, lerp } = TL;

export default function (s) {
  // 周回の音（1周ごとに半音上がる）
  LAP_T.forEach((t, i) => { if (t >= CUT.light) return; s.ding(t, 220 * 2 ** (i / 12), t < 1 ? 0.12 : 0.2); s.kick(t, 0.35 + 0.012 * i); });
  // 取ろうとして空振り
  for (const t of TL.REACH_T) s.swish(t + 0.02);
  // モーター音（速度に合わせて高くなる）
  s.tone(0, CUT.light, t => 48 * 2 ** (lapPhase(t) / 6.5), t => lerp(0.025, 0.11, sstep(0, 7.6, t)) * (t > CUT.earth ? lerp(0.55, 1.3, sstep(15, 17.6, t)) : 1));
  // 風
  s.noise(3.4, CUT.light - 3.4, 1, x => 0.04 + 0.2 * sstep(3.4, 7.6, x + 3.4), x => { const t = x + 3.4; return t < CUT.city ? 0.45 * sstep(3.4, 7.6, t) : t < CUT.earth ? 0.4 : lerp(0.08, 0.6, sstep(15.5, 17.6, t)); });
  // 音速突破
  s.boom(CUT.city, 1.1);
  // 建物が飛ぶ音
  for (let t = CUT.city + 0.25; t < CUT.earth - 0.1; t += 0.11 + 0.06 * Math.abs(s.rnd())) s.thud(t, 0.35 + 0.25 * Math.abs(s.rnd()));
  // 宇宙へ
  s.noise(CUT.earth - 0.3, 0.8, 0.7, x => 0.02 + 0.6 * (x / 0.8) ** 2, x => Math.sin(Math.PI * x / 0.8));
  s.add(CUT.earth, CUT.light - CUT.earth, x => 0.09 * (Math.sin(2 * Math.PI * 41 * x) + 0.6 * Math.sin(2 * Math.PI * 61.5 * x)) * sstep(0, 0.5, x));
  // 月
  s.bonk(TL.MOON_HIT);
  // 光速への上昇
  s.tone(16.1, 1.5, t => 180 * 2 ** ((t - 16.1) / 1.5 * 4.2), t => 0.16 * ((t - 16.1) / 1.5) ** 2, 2);
  // 光速：衝撃のあと無音
  s.boom(CUT.light, 1.5);
  // 落ち
  s.pad(CUT.end, TL.DUR - CUT.end, [196, 246.9, 293.7]);
  s.pop(CUT.grab - 0.02); s.jingle(CUT.grab);
  s.sadTrombone(CUT.reveal + 0.05);
}
