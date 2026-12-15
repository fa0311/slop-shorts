// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
import { clamp, sstep } from '../../lib/util.js';

export const FPS = 30, DUR = 23.2;

// 字の札：[出る時刻, 行の配列（null は字なし）, 字の大きさ(px)]。次の札が出ると前の札は消える
export const CARDS = [
  [0.0, ['この動画には'], 150],
  [1.2, ['何もありません'], 150],
  [2.7, ['音楽も', 'ありません'], 170],
  [4.7, ['…ありません'], 150],
  [5.9, ['色も', 'ありません'], 170],
  [8.0, ['ありませんってば'], 150],
  [9.3, ['猫も', 'いません'], 170],
  [13.8, ['爆発も', 'しません'], 170],
  [14.4, ['あ'], 340],
  [16.4, ['もう 何も', '言いません'], 160],
  [17.9, null],
  [20.2, ['落ちも ありません'], 110],
];
export const cardAt = t => { let c = null; for (const k of CARDS) if (t >= k[0]) c = k; return c; };

// 音楽：3.8秒から 0.5秒ごとの拍。36拍目（21.8秒）の音で終わる
export const MUSIC = 3.8, BEAT = 0.5, LAST_BEAT = 36;
export const MUSIC_END = MUSIC + BEAT * LAST_BEAT;
// 字がびくっと揺れる：[時刻, 長さ, 振れ幅px]
export const JOLTS = [[MUSIC, 0.4, 18], [15.2, 0.35, 14]];

// 背景が水色になる
export const BLUE0 = 6.9, BLUE1 = 8.6;

// 猫。足元の y、横を歩く速さ(px/秒)
export const CAT_Y = 1600, CAT_SPEED = 450;
// 1回目：左から右へ横切る（x は猫の体の中心）
export const WALK1 = { t0: 10.2, x0: -260, x1: 1340 };
WALK1.t1 = WALK1.t0 + (WALK1.x1 - WALK1.x0) / CAT_SPEED;
// 2回目：右から戻ってきて、まん中で座る
export const WALK2 = { t0: 18.0, x0: 1340, x1: 540 };
WALK2.t1 = WALK2.t0 + (WALK2.x0 - WALK2.x1) / CAT_SPEED;
export const SIT = WALK2.t1, SIT_LEN = 0.2;
// こちらを向く
export const TURN = 21.3, TURN_LEN = 0.26;
export const BLINKS = [22.3];

// 小さなボン
export const BOOM = { t: 15.2, x: 880, y: 1300 };

// 時刻 t の猫：{ x, dir（1=右向き, -1=左向き）, mode: 'none'|'walk'|'sit'|'front' }
export function catAt(t) {
  if (t >= WALK1.t0 && t < WALK1.t1) return { x: WALK1.x0 + CAT_SPEED * (t - WALK1.t0), dir: 1, mode: 'walk' };
  if (t >= WALK2.t0 && t < WALK2.t1) return { x: WALK2.x0 - CAT_SPEED * (t - WALK2.t0), dir: -1, mode: 'walk' };
  if (t >= WALK2.t1) return { x: WALK2.x1, dir: -1, mode: t < TURN + TURN_LEN / 2 ? 'sit' : 'front' };
  return { x: 0, dir: 1, mode: 'none' };
}

// 字が猫を目で追う度合い（0〜1）と、追う先の x（0.2秒遅れて追う）
export function lookAt(t) {
  const k = sstep(WALK1.t0 + 0.1, WALK1.t0 + 0.6, t) * (1 - sstep(WALK1.t1 - 0.2, WALK1.t1 + 0.2, t));
  const x = WALK1.x0 + CAT_SPEED * clamp(t - 0.2 - WALK1.t0, 0, WALK1.t1 - WALK1.t0);
  return { k, x };
}
