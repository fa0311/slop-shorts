// 044 の音。時刻は timeline.js、当たった時刻は sim.js（映像と同じ物理の計算）から読む。
import Matter from 'matter-js';
import * as TL from './timeline.js';
import { simulate } from './sim.js';
import { TAU, clamp, lerp, sstep } from '../../lib/util.js';

// 木琴：基音と、すぐ消える高い倍音
const xylo = (s, t, f, v) => s.add(t, 0.6, x => v * Math.min(1, x / 0.002) * (Math.sin(TAU * f * x) * Math.exp(-x * 12) + 0.4 * Math.sin(TAU * 3.93 * f * x) * Math.exp(-x * 40) + 0.12 * Math.sin(TAU * 9.1 * f * x) * Math.exp(-x * 90)));
// 当たった物の長さ → 音の高さ（ドレミソラの5音。短い物ほど高い）
const PENTA = [0, 2, 4, 7, 9];
const noteOf = len => { const i = Math.round(clamp(Math.log2(1200 / len) * 2.6, 0, 14)); return 261.6 * 2 ** ((12 * Math.floor(i / 5) + PENTA[i % 5]) / 12); };
// ラッパ風の音（ファンファーレ）。cut 以降は鳴らさない
const brass = (s, t, f, len, v, cut = Infinity) => s.add(t, Math.max(0, Math.min(len, cut - t)), x => {
  let y = 0; for (let k = 1; k <= 7; k++) y += Math.sin(TAU * f * k * x) / k ** 1.1;
  return v * y * Math.min(1, x / 0.02) * (1 - sstep(len - 0.08, len, x)) * (t + x > cut - 0.01 ? 0 : 1);
});
const fanfare = (s, t0, v, cut) => {
  const N = [[0, 392, 0.12], [0.14, 392, 0.12], [0.28, 392, 0.12], [0.42, 523.3, 0.5], [0.95, 440, 0.14], [1.1, 523.3, 0.7]];
  for (const [d, f, l] of N) { brass(s, t0 + d, f, l, v, cut); brass(s, t0 + d, f * 1.26, l, v * 0.5, cut); }
};

export default function (s) {
  const { ev } = simulate(Matter);
  // 当たるたびに木琴（0.06秒より詰まった音は間引く）
  let last = -1;
  for (const h of ev.hits) {
    if (h.t - last < 0.06) continue; last = h.t;
    xylo(s, h.t, noteOf(h.len), clamp(0.08 + 0.025 * h.v, 0.08, 0.3) * (h.who === 'blue' ? 0.6 : 1));
  }
  // 1つ目のゴール：ファンファーレが鳴りかけて、底が抜ける
  fanfare(s, ev.enter1 + 0.15, 0.06, TL.OPEN1);
  s.kick(TL.OPEN1, 0.5); s.thud(TL.OPEN1, 0.5); s.swish(TL.OPEN1 + 0.05, 0.4, 0.3);
  // ばね・青いボール
  s.bonk(ev.spring, 0.7);
  s.pop(TL.BLUE_GO, 0.35);
  // 2つ目のゴール：青だけ入る。ファンファーレと紙吹雪。赤は縁ではねる
  fanfare(s, ev.enter2, 0.06);
  s.jingle(ev.enter2, 0.15);
  for (let i = 0; i < 6; i++) s.pop(ev.enter2 + 0.05 + i * 0.07, 0.2);
  s.thud(ev.rim, 0.4); s.ding(ev.rim, 1318, 0.12);
  // 重力が横になる：ぐにゃっと下がる音
  s.tone(TL.GRAV, TL.ROT_LEN, t => lerp(520, 140, sstep(TL.GRAV, TL.GRAV + TL.ROT_LEN, t)), t => 0.08 * (1 - sstep(TL.GRAV + TL.ROT_LEN - 0.2, TL.GRAV + TL.ROT_LEN, t)), 4);
  s.swish(TL.GRAV, 0.4, 0.5);
  // 何もない空間：風だけ。受け皿の手前で弱まる
  const wl = TL.GOAL3 - ev.empty;
  s.noise(ev.empty, wl, 1, e => 0.04 + 0.12 * clamp(e / 1.5), e => 0.35 * sstep(0, 0.4, e) * (1 - 0.8 * sstep(TL.BRAKE - ev.empty, wl, e)));
  // 3つ目のゴール：静かに入る。旗
  s.thud(TL.GOAL3, 0.25);
  s.ding(TL.FLAG3.to, 784, 0.06);
  // 受け皿ごと落ちる
  s.swish(TL.DROP, 0.5, 0.5);
  s.tone(TL.DROP, TL.DUR - TL.DROP, t => lerp(400, 90, clamp((t - TL.DROP) / 0.5)), () => 0.06, 4);
}
