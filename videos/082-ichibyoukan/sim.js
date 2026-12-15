// 082 の玉の計算。video.js（ブラウザ）と audio.mjs（node）の両方から呼び、同じ結果を使う。
// 玉 i は管の i 番目の席（下の段から、六方に詰めた並び）へまっすぐ落ちる。席が 1600 を超えた玉は管からあふれる。
import { rng } from '../../lib/util.js';
import * as T from './timeline.js';

export const slotX = (k, i) => { const r = Math.floor(i / T.PER_ROW), c = i % T.PER_ROW; return T.tubeX(k) + T.D / 2 + c * T.D + (r % 2 ? T.D / 2 : 0); };
export const slotY = i => T.BOT - T.D / 2 - Math.floor(i / T.PER_ROW) * T.ROW_H;
export const fallTime = h => Math.sqrt(2 * Math.max(0, h) / T.G);

export function simulate() {
  const R = rng(82);
  const tubes = T.TUBES.map((tb, k) => {
    const spawn = [], land = [], x0 = [], spill = [], slot = [];
    // 段の中の席の順番はばらばらにする（落ちる玉が斜めの線に並ばないように）
    let perm = [];
    let i = 0;
    for (let b = tb.from; b <= tb.to; b++) {
      for (let j = 0; j < tb.n; j++, i++) {
        // 1拍の中で、ほぼ等間隔（少しだけずらす）
        const s = T.BEAT(b) + T.SPREAD * (j + 0.15 + 0.7 * R()) / tb.n;
        spawn.push(s);
        if (i < T.CAP) {
          if (i % T.PER_ROW === 0) { perm = [...Array(T.PER_ROW).keys()]; for (let q = perm.length - 1; q > 0; q--) { const w = Math.floor(R() * (q + 1)); [perm[q], perm[w]] = [perm[w], perm[q]]; } }
          const si = i - (i % T.PER_ROW) + perm[i % T.PER_ROW];
          slot.push(si);
          const xs = slotX(k, si);
          x0.push(xs + (R() - 0.5) * 3);
          land.push(s + fallTime(slotY(i) - T.SPAWN_Y));
        } else {
          // あふれる：口のところで横へはじかれ、外へこぼれる
          const right = R() < 0.3;
          x0.push(T.tubeX(k) + T.IN_W * (0.15 + 0.7 * R()));
          land.push(Infinity);
          spill.push({ i, vx: right ? 120 + 220 * R() : -(80 + 300 * R()), vy: -(150 + 350 * R()) });
        }
      }
    }
    // 段ごとに「全部着いた時刻」（下の段から累積の最大）
    const rows = Math.ceil(Math.min(i, T.CAP) / T.PER_ROW), rowDone = new Float64Array(rows);
    let m = 0;
    for (let r = 0; r < rows; r++) {
      for (let q = r * T.PER_ROW; q < Math.min((r + 1) * T.PER_ROW, land.length, T.CAP); q++) m = Math.max(m, land[q]);
      rowDone[r] = (r + 1) * T.PER_ROW <= Math.min(i, T.CAP) ? m : Infinity;
    }
    const spillAt = new Map(spill.map(s => [s.i, s]));
    return { spawn, land, x0, spill, spillAt, rowDone, slot, total: i };
  });
  return { tubes };
}

// あふれた玉の位置（口を出てからの放物線）
export function spillPos(tube, k, i, t) {
  const s = tube.spillAt.get(i), tau = t - tube.spawn[i];
  const t1 = fallTime(T.TOP - 6 - T.SPAWN_Y);
  if (tau < t1) return { x: tube.x0[i], y: T.SPAWN_Y + 0.5 * T.G * tau * tau };
  const e = tau - t1;
  return { x: tube.x0[i] + s.vx * e, y: T.TOP - 6 + s.vy * e + 0.5 * T.G * e * e };
}

// 区分線形
export function pw(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return va + (vb - va) * (t - a) / (b - a); }
  return keys[keys.length - 1][1];
}
