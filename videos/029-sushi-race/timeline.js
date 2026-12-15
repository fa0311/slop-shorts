// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.5;
export const TITLE = [0, 2.1], HEADER = [1.9, DUR];

// レーン：皿はすべて同じ速さ OMEGA（ラジアン/秒）で、間隔 GAP（ラジアン）をあけて流れる。
// 皿 i のレーン上の進み s = OMEGA*(t - T_START) - GAP*i。s = 0 がスタート、s = 2π がゴール（1周）。
// 画面上の角度は θ = THETA0 + s（x = cos θ, z = sin θ）。
export const OMEGA = 0.54, GAP = 1.08, T_START = -0.14;
export const LAG = GAP / OMEGA; // 皿どうしの時間差 2.0秒
export const THETA0 = -Math.PI / 2 - 5.53;
export const NETA = ['maguro', 'salmon', 'ebi', 'tamago', 'kappa'];
export const NAMES = ['マグロ', 'サーモン', 'えび', 'たまご', 'かっぱ巻き'];
export const laneS = (i, t) => OMEGA * (t - T_START) - GAP * i;
export const laneTheta = (i, t) => THETA0 + laneS(i, t);

// 客：sigma は「マグロがその席の前を通る時刻」。皿 i はその sigma + LAG*i に席の前に来る。
// plate は取る皿の番号。取る時刻 = sigma + LAG*plate
export const SEATS = [
  { sigma: 8.7, plate: 3, child: true, shirt: 0xffc83d },  // 子ども（たまご）
  { sigma: 9.45, plate: 0, shirt: 0xe5484d },              // 1人目（マグロ）
  { sigma: 9.95, plate: 2, shirt: 0x22b573 },              // 3人目（えび）
  { sigma: 10.5, plate: 1, shirt: 0x8b5cf6 },              // 2人目（サーモン）
];
export const seatTheta = sg => THETA0 + OMEGA * (sg - T_START);
export const GRAB = SEATS.map(c => c.sigma + LAG * c.plate); // 席順に 14.7 / 9.45 / 13.95 / 12.5
export const GOAL_SIGMA = 11.5;
export const GOAL_T = GOAL_SIGMA + LAG * 4; // かっぱ巻きがゴールする時刻 19.5
export const KAPPA_PASS = SEATS.map(c => c.sigma + LAG * 4); // 16.7 / 17.45 / 17.95 / 18.5

// 場面のカメラの切り替え
export const CAM = { line: 2.2, lineEnd: 6.9, wide: 7.0, race: 8.6, goal: GOAL_T, quiet: 21.6 };
// 並びの紹介で各皿を映し始める時刻
export const FOCUS = [2.6, 3.7, 4.1, 4.8, 6.2];
// 紙吹雪：GOAL_T から CONF_SPAWN 秒の間に出て、落ちきって止む
export const CONF_SPAWN = 1.8;

// 読み上げと字幕。[時刻, 文, 長さ, 字幕の改行入り（省略時は文のまま）]
export const VOICE = [
  [0.15, 'さあ始まりました、回転寿司レース！', 1.95, 'さあ始まりました、\n回転寿司レース！'],
  [2.3, '先頭はマグロ、続いてサーモン、えび、たまご、最後尾はかっぱ巻きです', 4.58, '先頭はマグロ、続いてサーモン、\nえび、たまご、最後尾はかっぱ巻きです'],
  [7.0, '全員、同じ速さです！', 1.56],
  [8.8, 'おっと！　マグロが取られた！', 1.47, 'おっと！\nマグロが取られた！'],
  [10.45, '先頭はサーモン、ああっ、サーモンも取られた！', 2.74, '先頭はサーモン、ああっ、\nサーモンも取られた！'],
  [13.35, 'えびも行った！　たまごは子どもが取った！', 1.95, 'えびも行った！\nたまごは子どもが取った！'],
  [15.5, '残るは、かっぱ巻きただ1皿！', 1.71],
  [17.35, '誰も取らない！　誰も見ていない！', 1.73, '誰も取らない！\n誰も見ていない！'],
  [19.3, 'ゴール！　優勝は、かっぱ巻き！', 1.85, 'ゴール！\n優勝は、かっぱ巻き！'],
  [21.75, 'なお、2周目に入ります', 1.45],
];
export const VOICE_OPT = { voice: 'zundamon', speed: 1.5 };
