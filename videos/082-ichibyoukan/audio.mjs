// 082 の音。玉が着く時刻は sim.js（映像と同じ計算）から得る。
import * as T from './timeline.js';
import { simulate } from './sim.js';

const TAU = Math.PI * 2;
// ぽつ：短く高い粒の音
const tick = (s, t, f, v) => s.add(t, 0.05, x => v * Math.sin(TAU * f * x) * Math.exp(-x * 90));
// ぽと：赤ちゃんの玉。柔らかく少し下がる音
const poto = (s, t, f, v) => s.add(t, 0.18, x => v * Math.sin(TAU * (f * x - 0.25 * f * x * x * 4)) * Math.exp(-x * 22));

export default function (s) {
  const sim = simulate();
  const BIN = 1 / 60, NB = Math.ceil(T.DUR / BIN) + 2;
  // 1秒あたりの着く数（管ごと）。あふれた玉は口を出る時刻で数える
  const rate = sim.tubes.map(tube => {
    const h = new Float32Array(NB);
    tube.spawn.forEach((sp, i) => { const at = Number.isFinite(tube.land[i]) ? tube.land[i] : sp + 0.25; const b = Math.floor(at / BIN); if (b < NB) h[b] += 1 / BIN; });
    const o = new Float32Array(NB); for (let b = 0; b < NB; b++) { let a = 0; for (let q = -3; q <= 3; q++) a += h[Math.min(NB - 1, Math.max(0, b + q))]; o[b] = a / 7; }
    return o;
  });
  // 赤ちゃんの管へ寄っている間は、ほかの音を下げて「ぽと」を聞かせる
  const zoomed = t => t > T.BEAT(15) - 0.3 && t < T.BEAT(18);
  const duck = t => 1 - 0.55 * Math.min(1, Math.max(0, Math.min(t - (T.BEAT(15) - 0.45), T.BEAT(18) - t) / 0.3));
  const at = (k, t) => rate[k][Math.min(NB - 1, Math.max(0, Math.floor(t / BIN)))];

  // ドン：1秒ごと。チンが半音ずつ上がる
  for (let k = 1; k <= T.LAST_BEAT; k++) { s.kick(T.BEAT(k), 0.42); s.ding(T.BEAT(k), 196 * 2 ** ((k - 1) / 12), 0.09); }
  // 管が出る：ポッ
  T.TUBES.forEach(tb => { if (tb.from > 1) { s.pop(T.BEAT(tb.from), 0.45); s.swish(T.BEAT(tb.from) - 0.1, 0.18, 0.3); } });

  // 赤ちゃん：ぽと。寄っている間は大きく
  sim.tubes[0].land.forEach((t, i) => poto(s, t, 520 + 6 * (i % 4) * 20, zoomed(t) ? 0.5 : 0.2));
  // 雷とスマホ：ぽつぽつ（粒ごと）。だんだん高く
  [1, 2].forEach(k => sim.tubes[k].land.forEach((t, i) => { if (Number.isFinite(t)) tick(s, t, (k === 1 ? 1400 : 1900) * 2 ** ((t / T.DUR) * 0.6), zoomed(t) ? 0.025 : 0.05); }));
  // 検索：ざらざら（中くらいの雑音）
  s.noise(0, T.DUR, 1, () => 0.35, e => 0.35 * duck(e) * Math.min(1, at(3, e) / 110) * (1 - (e > T.WAVE.to ? Math.min(1, (e - T.WAVE.to) * 3) : 0)));
  // メール：ごうっ（低く太い雑音）。あふれてからは床がたまる音も重ねる
  s.noise(0, T.DUR, 1, () => 0.05, e => 0.9 * duck(e) * Math.min(1, at(4, e) / 420) * (1 - (e > T.WAVE.to ? Math.min(1, (e - T.WAVE.to) * 2.5) : 0)));
  s.noise(T.FLOOR_KEYS[0][0], T.WAVE.to - T.FLOOR_KEYS[0][0], 1, () => 0.02, e => 0.5 * duck(e + T.FLOOR_KEYS[0][0]) * Math.min(1, e / 4));
  // あふれる瞬間：ドーン
  s.boom(T.BEAT(10) + 0.2, 0.55);
  s.swish(T.BEAT(10) + 0.15, 0.35, 0.5);
  // 寄る・引く
  s.swish(T.BEAT(15) - 0.45, 0.25, 0.45); s.swish(T.BEAT(18) - 0.15, 0.25, 0.5);
  // 前を埋める：ごおおっと上がる
  s.noise(T.WAVE.from - 0.5, T.WAVE.to - T.WAVE.from + 0.6, 1, e => 0.03 + 0.1 * e, e => 0.9 * Math.min(1, e / 1.2) * Math.min(1, (T.WAVE.to - T.WAVE.from + 0.6 - e) * 4));
  s.boom(T.WAVE.to, 0.4);
  // 桃色の 4個：ポッ（だんだん高く）
  const tl = Math.sqrt(2 * (T.WAVE.top - 6 - T.PINK.fromY) / T.G);
  T.PINK.drop.forEach((d, j) => { s.pop(d + tl, 0.55); s.ding(d + tl, 784 * 2 ** ((j * 3) / 12), 0.12); });
  // 下敷き
  s.pad(0, T.DUR, [130.81, 196.0, 261.63], 0.02);
}
