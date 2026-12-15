// 079 の音。時刻は timeline.js、当たる時刻・ゴールの時刻は sim.js の物理（映像と同じ計算）から得る。
// sim の時刻は TL.vidT で動画の時刻に直す（スローの間は間隔が2倍に広がる）。
import { sstep } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate, P, N, FINISH } from './sim.js';

const TAU = Math.PI * 2;
// 木琴：高い音ほど早く消える。頭に軽いカツ
const xylo = (s, t, f, v) => s.add(t, 0.45, x => v * (Math.sin(TAU * f * x) + 0.4 * Math.sin(TAU * 3.93 * f * x) * Math.exp(-x * 40) + 0.25 * Math.sin(TAU * 9.1 * f * x) * Math.exp(-x * 120)) * Math.exp(-x * (7 + f / 140)));
// 玉の色ごとの音（ド・レ・ミ・ソ・ラ・ド・レ・ミ）
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
const dense = (list, i, w) => { let k = 0; for (let j = i - 1; j >= 0 && list[i][0] - list[j][0] < w; j--) k++; for (let j = i + 1; j < list.length && list[j][0] - list[i][0] < w; j++) k++; return k; };

export default function (s) {
  const sim = simulate(P, 26);
  const order = [...Array(N).keys()].sort((a, b) => sim.finish[a] - sim.finish[b]);
  const GOAL = TL.vidT(sim.finish[order[0]]);
  // 先頭の進み具合で、全体の音の高さを少しずつ上げる（最大 +5 半音）
  const leadY = sk => { const k = Math.min(sim.frames.length - 1, Math.round(sk * 60)), f = sim.frames[k]; return f[sim.ranks[k][0] * 3 + 1]; };
  const hits = sim.hits.map(([ts, i, vn, kind]) => [TL.vidT(ts), i, vn, kind, ts]).filter(h => h[0] < TL.LINE.at);
  hits.forEach(([t, i, vn, kind, ts], j) => {
    const k = dense(hits, j, 0.05), up = Math.floor(5 * Math.min(1, Math.max(0, leadY(ts) / FINISH)));
    const f = 523.25 * 2 ** ((PENTA[i] + up) / 12);
    const v = Math.min(0.3, 0.06 + vn / 3500) / Math.sqrt(1 + k / 1.5);
    xylo(s, t, f, kind === 'bump' ? v * 0.7 : v);
    if (kind === 'bumper') s.bonk(t, 0.12 / Math.sqrt(1 + k));
  });
  // 先頭が入れ替わるたびにチーン（回を追うごとに半音ずつ上げる）
  let last = sim.ranks[90][0], n = 0;
  sim.ranks.forEach((o, k) => { const ts = k / 60; if (ts < 1.5 || ts >= sim.finish[order[0]]) return; if (o[0] !== last) { last = o[0]; const t = TL.vidT(ts); s.ding(t, 880 * 2 ** (n++ / 12), 0.09); } });
  // 題名の間：シュッ
  s.swish(0.05, 0.25, 0.5);
  // スロー：低いうなりが上がっていく＋心臓の音
  s.tone(TL.SLOW.at, GOAL - TL.SLOW.at, t => 90 + 160 * sstep(TL.SLOW.at, GOAL, t), t => 0.12 * sstep(TL.SLOW.at, TL.SLOW.at + 0.2, t), 4);
  for (let t = TL.SLOW.at + 0.1; t < GOAL - 0.1; t += 0.45) { s.kick(t, 0.35); s.kick(t + 0.16, 0.22); }
  s.swish(TL.SLOW.at, 0.3, 0.6);
  // ゴール：ドン＋和音（ド・ミ・ソ・ド）＋ピロリン
  s.boom(GOAL, 0.35);
  s.pad(GOAL, 2.6, [523.25, 659.25, 783.99, 1046.5], 0.11);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => s.ding(GOAL + k * 0.06, f, 0.12));
  s.jingle(GOAL + 0.25, 0.25);
  // 2位から下のゴール：チーン（下がっていく）
  order.slice(1).forEach((c, k) => s.ding(TL.vidT(sim.finish[c]), 1046.5 * 2 ** (-(k + 1) / 12), 0.1));
  // 受け皿へ並ぶ：シュッ → カチ（ゴール順に1つずつ、音が上がる）
  order.forEach((c, k) => {
    const t0 = TL.LINE.at + k * TL.LINE.step, at = t0 + TL.LINE.move;
    s.swish(t0, 0.06, 0.2);
    for (const dt of [0, 0.03]) s.add(at + dt, 0.06, x => 0.4 * Math.sin(TAU * (2200 + 120 * k) * x) * Math.exp(-x * 110));
    xylo(s, at, 523.25 * 2 ** (PENTA[k] / 12), 0.2);
  });
  s.ding(TL.LINE.at + (N - 1) * TL.LINE.step + TL.LINE.move + 0.08, 1568, 0.12);
}
