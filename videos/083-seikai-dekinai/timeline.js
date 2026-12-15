// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.4;
export const Q = [1.8, 5.1, 8.4, 11.7, 15.0];   // 問題が出る時刻
// 第1〜4問の中の時刻（問題の開始からの秒）
export const OFF = { read: 0.1, press: 1.2, buzz: 1.95, cor: 2.15, flip: 3.0 };
export const ANS_AT = [1.2, 1.35, 1.2, 1.2];     // 解答者が答える（開始からの秒）
export const T = {
  title: 1.7, header: 1.45,
  think: 16.2, ans5: 17.0,
  freeze: 17.7, ping: 19.8, cor5: 20.1,
  q6: 21.4, eyes: 22.0, end: DUR,
};
export const BUZZ = Q.slice(0, 4).map(q => q + OFF.buzz);
export const PRESS = [...Q.slice(0, 4).map((q, i) => q + ANS_AT[i]), T.ans5];
export const TICKS = [17.8, 18.3, 18.8, 19.3];

// 板の文字
export const QUESTIONS = [['りんごは', '何色？'], ['1たす1は？'], ['空は何色？'], ['あなたの', '名前は？'], ['この問題の', '答えは？']];
export const ANSWERS = ['おいしい', '2', '広い', '田中', '不正解'];

// せりふ。[開始, 話者, 字幕, 読み, 長さ]（長さは tools/say.mjs で測った値）
export const LINES = [
  ...Q.slice(0, 4).flatMap((q, i) => [
    [q + OFF.read, 'host', ['りんごは何色？', '1たす1は？', '空は何色？', 'あなたの名前は？'][i], ['りんごは何色？', 'いちたすいちは？', '空は何色？', 'あなたの名前は？'][i], [0.96, 0.81, 0.8, 0.9][i]],
    [q + ANS_AT[i], 'you', ['赤なのだ', '…おいしい？', '青なのだ！', 'ずんだもんなのだ'][i], ['赤なのだ', 'おいしい？', '青なのだ！', 'ずんだもんなのだ'][i], [0.61, 0.52, 0.59, 0.91][i]],
    [q + OFF.cor, 'host', '正解は、' + ANSWERS[i], ['正解は、おいしい', '正解は、に', '正解は、広い', '正解は、田中'][i], [1.25, 0.98, 1.09, 1.12][i]],
  ]),
  [Q[4] + OFF.read, 'host', 'この問題の答えは？', 'この問題の答えは？', 1.07],
  [T.ans5, 'you', '…不正解？', '不正解？', 0.64],
  [T.cor5, 'host', '正解。賞品は、次の問題です', '正解。賞品は、次の問題です', 2.25],
];
// 字幕を出しておく長さ（声より少し長く。最低 0.7 秒）
export const lineEnd = l => l[0] + Math.max(0.7, l[4] + 0.25);
export const VOICES = { host: { voice: 'metan', speed: 1.3 }, you: { voice: 'zundamon', speed: 1.3 } };
