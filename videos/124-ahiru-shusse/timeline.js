// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 24.0;

// 机の場面のくり返し。talk：説明、aha：「あっ」と電球、green：モニターが緑、
// walk：上司が歩く [開始, 着く]、place：名札を置く、back：カメラが戻り見くらべ開始、leave：上司が去る [開始, 終わり]、red：モニターが赤に戻る
export const CYCLES = [
  { rank: 'shunin', talk: [0.3, 2.3], aha: [2.4, 3.2], green: 2.6, walk: [3.0, 4.5], place: 4.6, back: 6.0, leave: [6.1, 6.9], red: 6.9 },
  { rank: 'kacho', talk: [7.0, 7.95], aha: [8.0, 8.6], green: 8.15, walk: [8.3, 9.05], place: 9.1, back: 9.95, leave: [10.0, 10.45], red: 10.45 },
  { rank: 'bucho', talk: [10.5, 11.4], aha: [11.5, 12.05], green: 11.6, walk: [11.65, 12.1], place: 12.2, back: 13.25, leave: [13.3, 13.8], red: 99 },
];
export const T = {
  title: 1.7,
  cto: 13.8,          // 白フラッシュで CTO 室
  queue: 16.9,        // 白フラッシュで列の場面
  qTalk: [17.2, 18.3], qAha: [18.5, 19.1], qBow: [19.1, 19.6], qLeave: [19.6, 20.5], qShift: [19.8, 20.5],
  night: 20.9,        // 暗転で夜
  nightBubble: [21.6, 24.0],
};
export const CLAP_LEN = [1.3, 0.9, 0.9, 1.6]; // 拍手の長さ（主任・課長・部長・CTO）
export const BOSS_HZ = [1.3, 1.8, 2.4]; // 上司の脚の往復（回/秒）。1往復で2歩
