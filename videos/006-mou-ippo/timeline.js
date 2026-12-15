// 映像と音の両方が参照する時間割（台本 script.md の数値をそのまま写す）
export const FPS = 30, DUR = 22.8;
// N_T[k] = 「もう一歩奥へ」の (k+1) 回目の時刻（n = k+1）
export const N_T = [1.8, 2.8, 3.6, 4.2, 4.8, 5.3, 5.8, 6.2, 6.6, 7.0, 7.4, 7.8, 8.2, 8.6, 8.9];
while (N_T.length < 26) N_T.push(+(N_T[N_T.length - 1] + 0.4).toFixed(2));
export const N_MAX = 26;
// 場面の切り替え
export const CUT = { B: 5.3, C: 8.9, D: 12.5, Dquiet: 13.3, flowOff: 13.8, E: 15.0, close: 15.4, go: 16.2, gone: 17.4,
  F: 17.6, arrive: 18.8, open: 19.0, burst: 20.3, burstLast: 21.8, deflate: 21.3, shakeEnd: 21.0, burstEnd: 22.6 };
// 暗転：走り去ったあと（17.4〜17.6）と終わり（22.6〜22.8）
export const FADES = [[15.0, 0.35], [17.5, 0.15], [22.8, 0.2]];
export const ZOOM_A = { from: 0, to: 5.3 };
export const nAt = t => { let n = 0; for (let i = 0; i < N_T.length; i++) if (t >= N_T[i]) n = i + 1; return n; };
export const people = n => Math.min(150 * 2 ** n, 81e8);
// 駅員が「もう一歩奥へ」と押す時刻
export const PUSH_T = N_T.filter(t => t < CUT.B);

// 字幕
export const TITLE = { from: 0, to: 1.8 };
export const HEADER = { text: '本当に「もう一歩奥へ」詰め続けたら', from: 1.5, to: 15.0 };
export const COUNTER = { from: 1.8, to: 15.0 };
export const BUB_STAFF = [[0.8, 1.7, 'もう一歩奥へ'], [2.0, 2.7, 'もう一歩奥へ'], [3.0, 3.5, 'もう一歩奥へ'], [15.3, 16.1, '発車します']];
export const BUB_TRAIN = [[5.9, 6.6, '降ります'], [19.2, 20.2, '降ります']];
export const STAMPS = [[1.8, '体がふれ合う', 0.9], [3.6, '天井まで人', 0.6], [4.2, 'すき間ゼロ', 1.0], [5.8, '鉄より密', 0.75],
  [6.6, '金より密', 1.1], [7.8, '太陽の中心より密', 1.0], [9.3, '東京23区が空'], [10.9, '日本が空'], [12.5, '白色矮星の密度', 0.75], [13.3, '全人類 乗車']];
export const NOTE = { text: '次の駅', from: 17.8, to: 18.9 };
export const BIG = [[20.6, 22.6, '全員いったん降車', 'sad']];
