// 080 の音。砂の動き・層がそろう時刻は sim.js（映像と同じ計算）から得る。
import { sstep } from '../../lib/util.js';
import * as T from './timeline.js';
import { simulate } from './sim.js';

const TAU = Math.PI * 2;
// ガラスのチン：倍音がずれた澄んだ音。長めに残す
const glass = (s, t, f, v, len = 1.2) => s.add(t, len, x => v * Math.exp(-x * 4.5) * (
  Math.sin(TAU * f * x) + 0.5 * Math.sin(TAU * 2.76 * f * x) * Math.exp(-x * 6) + 0.25 * Math.sin(TAU * 5.4 * f * x) * Math.exp(-x * 14)) * Math.min(1, x / 0.002));
// 長調の音階で上がる（ド4から）
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const note = i => 261.63 * 2 ** ((12 * Math.floor(i / 7) + MAJOR[i % 7]) / 12);

export default function (s) {
  const sim = simulate(), total = T.GW * T.GH;
  const at = (arr, e) => arr[Math.min(sim.NF - 1, Math.max(0, Math.round(e * T.FPS)))];
  let mMax = 0; for (const m of sim.moved) mMax = Math.max(mMax, m);
  const flow = e => Math.sqrt(at(sim.moved, e) / mMax);       // 動いている砂の量 0〜1
  const fill = e => at(sim.count, e) / total;                 // たまった量 0〜1
  // サーッ：高めのシャー。たまるほどこもって低くなる
  s.noise(0, T.DUR, 1, e => 0.5 - 0.38 * fill(e), e => (0.1 + 0.25 * flow(e)) * sstep(0, 0.15, e));
  // 厚み：低いザーッ。たまるほど大きく
  s.noise(0, T.DUR, 1, () => 0.03, e => (0.1 + 0.9 * fill(e)) * (0.15 + 0.85 * flow(e)) * 0.8);
  // 星の型が消えて流れこむ：サーッ
  s.swish(T.STAR.to, 0.25, 0.7);
  // 滝が増える：ポッ
  T.STREAM_STARTS.forEach(t => s.pop(t, 0.35));
  // 1000粒ごと（最初の層まで）：小さく高いチン。5音音階で上がる
  const PENTA = [0, 2, 4, 7, 9];
  sim.miles.forEach(([t], i) => glass(s, t, 523.25 * 2 ** ((12 * Math.floor(i / 5) + PENTA[i % 5]) / 12), 0.07, 0.6));
  // 層がそろうたびにチン。音階で上がる。最後の層（最後の1粒）は和音で長く
  sim.layers.forEach(([t, L]) => {
    if (L === T.GH / T.LAYER_ROWS) return;
    glass(s, t, note(L - 1), 0.17);
  });
  const fl = note(T.GH / T.LAYER_ROWS - 1);
  s.swish(T.LAST - T.LAST_DROP, 0.25, T.LAST_DROP);
  [1, 1.25, 1.5, 2].forEach((k, i) => glass(s, T.LAST + i * 0.012, fl * k / 2, i ? 0.13 : 0.3, T.DUR - T.LAST));
  s.kick(T.LAST, 0.35);
  // 下敷きの和音（途切れないように薄く）。最後に明るくなる
  s.pad(0, T.DUR, [130.81, 196.0, 261.63], 0.025);
}
