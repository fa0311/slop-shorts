// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 26.8;

// カメラの切り替え（同じ教室の中で、カット）
export const SHOT = { pc: 2.5, teach: 7.35, human: 8.4, half: 10.5, stream: 13.9, plate: 17.2, third: 23.0, wide: 24.85 };
export const TITLE = [0, 1.7], HEADER = [1.6, DUR];

// ②答え
export const ASK = 0.4;               // 先生の問い
export const ANSWER = 2.6;            // パソコンが胸を張って答える（モニターに数字）
export const BUU = 7.4;               // ブッ。先生の目が横線

// ③人間：10に分ける
export const CUT10 = 9.0;             // 10等分の切れ目が入る
export const SLICE = 9.7;             // 1切れが前へ出る、黒板に「0.1 ＝ 1切れ」

// ④パソコン：半分に分ける。半分、また半分…と切る時刻（1/2, 1/4, 1/8, 1/16）
export const HALVES = [10.9, 11.35, 11.8, 12.25];
// パソコンがかけらを皿へ運ぶ。0.1 = 1/16 + 1/32 + 1/256 + 1/512 + 1/4096 + 1/8192 + …
export const BITS01 = [4, 5, 8, 9, 12, 13];
export const FLY01 = [12.6, 12.85, 13.1, 13.35, 13.6, 13.85, 14.1, 14.35]; // 先頭6つを使う。1つ 0.3秒で飛ぶ
export const FLY_DUR = 0.3;

// ⑤2進数が黒板から流れ出る
export const STREAM = [14.2, 17.2], STREAM_RATE = 10;   // 1秒に10文字

// ⑥切り上げ。粒が残る
export const SNAP1 = 18.6;            // だいたい 0.1 にして、粒1つ
export const BITS02 = [3, 4, 7, 8];   // 0.2 = 1/8 + 1/16 + 1/128 + 1/256 + …
export const FLY02 = [19.5, 19.7, 19.9, 20.1], FLY02_DUR = 0.22;
export const SNAP2 = 20.4;            // 0.2 も切り上げて、粒2つ
export const SUM = [20.8, 21.4];      // 0.1 と 0.2 を寄せて 0.3。粒が1つにまとまる
export const ARROW = [21.6, 23.0];    // 粒に矢印「0.00000000000000004」

// ⑦1/3
export const THIRD = [23.4, 25.6];    // 人間の側の黒板に 0.3333… が流れる
export const SWEAT = 24.6;            // 先生が困る
export const END = DUR;

// 読み上げ。[時刻, 字幕の文言, 読み上げの文, 話者]
const SENSEI = { voice: 'metan', speed: 1.3 }, PC = { voice: 'zundamon', speed: 1.3 };
export const VOICE = [
  [ASK, '0.1 たす 0.2 は？', 'れいてんいち、たす、れいてんには？', SENSEI, 2.08],
  [ANSWER, '0.30000000000000004 なのだ', 'れいてんさんぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろぜろよん、なのだ', PC, 4.76],
  [14.0, '0.1 は、半分ずつでは<br>永遠に作れません', 'れいてんいちは、半分ずつでは、永遠に作れません', SENSEI, 3.07],
  [17.25, 'だいたい 0.1 なのだ', 'だいたい、れいてんいち、なのだ', PC, 2.16],
  [23.1, 'ちなみに、1/3 は？', 'ちなみに、さんぶんのいちは？', SENSEI, 1.61],
  [25.0, 'おたがいさまなのだ', 'おたがいさまなのだ', PC, 1.0],
];
