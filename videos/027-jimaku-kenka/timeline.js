// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 21.0;
export const T = {
  title: 2.0, header: 1.8,
  apple: 2.2,            // 台にりんごが出る
  ding1: 3.8,            // 一致したのでチーン
  fastFrom: 10.4,        // くだものが高速で切り替わり始める
  half: 11.2,            // 半分りんご半分みかんの球になる
  bigFrom: 8.6, bigTo: 11.6,   // 字幕の字が大きく赤くなっていく
  shakeUp: 13.6,         // 「ぶどう」「メロン」で震えが強くなる
  split: 15.7,           // 球が割れてカピバラが出る
  capyIn: 16.2,
  agree: 17.6,           // 初めて一致
  ding2: 18.4,
  end: 21.0,
};
export const SWITCH_DELAY = 0.3;   // 声・字幕が出てからくだものが切り替わるまで
export const FAST = { f0: 3, f1: 13 }; // 高速切り替えの回数／秒（始め→終わり。15回未満）

// 読み上げ。[時刻, 文, 設定, 長さ]（長さは tools/say.mjs で測った値。前の声が終わってから次を始める）
const N = { voice: 'metan', speed: 1.2 }, STRONG = { voice: 'metan', speed: 1.05, pitch: 0.06 }, FASTV = { voice: 'metan', speed: 1.5 };
export const VOICE = [
  [0.3, 'くだもの図鑑', N, 0.65],
  [2.6, 'これは、りんごです', N, 1.07],
  [4.6, 'これも、りんごです', N, 1.11],
  [6.4, 'りんごです', STRONG, 0.57],
  [8.6, 'りんご', FASTV, 0.28],
  [9.7, 'りんご！', FASTV, 0.28],
  [12.0, 'バナナです', N, 0.51],
  [13.6, 'では、ぶどうです', N, 1.04],
  [T.agree, 'カピバラです', { voice: 'metan', speed: 1.0 }, 0.72],
];
// 字幕（帯）。[開始, 終了, 文]。読み上げとは別の文
export const SUBS = [
  [0.3, 2.2, 'くだもの図鑑'],
  [2.6, 4.4, 'これは りんごです'],
  [4.6, 7.3, 'これは みかんです'],
  [7.3, 9.2, 'みかんです'],
  [9.2, 10.1, 'みかん'],
  [10.1, 11.8, 'みかん！！'],
  [12.0, 13.5, '（バナナ？）'],
  [13.6, 15.6, 'メロンです'],
  [T.agree, T.end, 'カピバラです'],
];
// くだものが切り替わる時刻。[時刻, 'apple' | 'mikan']
export const SWITCHES = [
  [T.apple, 'apple'],
  [4.6 + SWITCH_DELAY, 'mikan'],  // 字幕「これは みかんです」に合わせる
  [6.4 + SWITCH_DELAY, 'apple'],  // 声「りんごです」
  [7.3 + SWITCH_DELAY, 'mikan'],  // 字幕「みかんです」
  [8.6 + SWITCH_DELAY, 'apple'],  // 声「りんご」
  [9.2 + SWITCH_DELAY, 'mikan'],  // 字幕「みかん」
  [9.7 + SWITCH_DELAY, 'apple'],  // 声「りんご！」
  [10.1 + SWITCH_DELAY, 'mikan'], // 字幕「みかん！！」
];

// 高速切り替えの回数（T.fastFrom から T.half まで、回数／秒を f0→f1 へ直線で上げた積分）
export function fastCount(t) {
  const D = T.half - T.fastFrom, tau = Math.min(Math.max(0, t - T.fastFrom), D);
  return Math.floor(FAST.f0 * tau + (FAST.f1 - FAST.f0) * tau * tau / (2 * D));
}
// 時刻 t に台の上にある物：'none' | 'apple' | 'mikan' | 'half' | 'capy'。あわせて最後に切り替わった時刻
export function fruitAt(t) {
  if (t >= T.split) return ['capy', T.split];
  if (t >= T.half) return ['half', T.half];
  if (t >= T.fastFrom) {
    const n = fastCount(t);
    return [n % 2 ? 'apple' : 'mikan', T.fastFrom];
  }
  let cur = ['none', 0];
  for (const [at, k] of SWITCHES) if (t >= at) cur = [k, at];
  return cur;
}
