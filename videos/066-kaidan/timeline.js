// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
import { rng } from '../../lib/util.js';
export const FPS = 30, DUR = 23.5;

// 階段の寸法
export const R = 0.45, D = 0.6, N = 12, GHOST_H = 0.85;
// 段 k（1〜13）に足を置く時刻
export const STEP = [];
for (let k = 1; k <= 6; k++) STEP[k] = 2.7 + 0.7 * (k - 1);
for (let k = 7; k <= 10; k++) STEP[k] = 6.9 + 0.6 * (k - 7);
STEP[11] = 9.3; STEP[12] = 10.0; STEP[13] = 11.8;
export const UP = 0.4; // 1段上がるのにかかる秒

// 数え直し：段 k が光る時刻
export const RECOUNT = [];
for (let k = 1; k <= N; k++) RECOUNT[k] = 18.4 + 0.1 * (k - 1);

export const T = {
  title: 2.4, header: 2.2,
  flick0: 6.9, flick1: 9.3, bird0: 7.2, bird1: 8.2, clockStop: 8.0,
  ghost0: 10.4, ghost1: 10.9, wind0: 10.3, wind1: 12.4, pan0: 10.0, pan1: 11.8,
  squish0: 11.8, squish1: 12.5,
  down0: 12.7, down1: 13.1, reveal0: 12.9, reveal1: 13.3, camIn0: 12.7, camIn1: 13.5,
  hop0: 13.3, hop1: 13.6, snore: [13.4, 14.1],
  wake: 14.8, bub0: 15.0, bub1: 16.4, stand0: 15.9, stand1: 16.5,
  sweep0: 16.5, sweep1: 17.4, sweeps: [16.6, 16.95, 17.3],
  walk0: 17.4, walk1: 18.3, turn0: 17.6, turn1: 18.2, camOut0: 17.6, camOut1: 18.4,
  fade: 23.5,
};

// 懐中電灯のちらつき：[開始, 明るさ]。区切りは 0.08秒以上（1秒に15回より遅く）
export const FLICK = (() => {
  const r = rng(66), out = []; let t = T.flick0;
  const lv = [1, 0.15, 0.6, 0.15, 1, 0.05];
  let i = 0;
  while (t < T.flick1) { out.push([t, lv[i % lv.length]]); t += 0.08 + r() * 0.22; i++; }
  out.push([T.flick1, 1]);
  return out;
})();

// 声（VOICEVOX:雨晴はう）[開始, 読み]
const V = { voice: 'hau', speed: 1.0, pitch: -0.05 };
export const VOICE = [
  [0.3, 'この階段は、昼は、じゅうにだんです', V],
  [3.3, '夜に数えると、いちだん多いと言われています', V],
  [10.05, 'じゅうに', V],
  [11.95, 'じゅうさん', V],
  [19.8, 'つぎの日から、じゅうにだんに、もどったそうです', V],
];
