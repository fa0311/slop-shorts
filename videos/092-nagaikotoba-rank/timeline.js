// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 25.8;
export const TITLE = [0, 2.1], HEADER = 2.0;

// 時計の換算
export const MIN = 60, HOUR = 3600, DAY = 86400, MONTH = 30 * DAY, YEAR = 365 * DAY;

// 各順位。S＝順位の札が出る時刻、end＝次の順位へ切り替わる時刻
// lines＝中央の言葉（行ごと）、size＝字の大きさ、y＝言葉の中心
// fill＝カラオケ。[開始, 終了, 何文字目から, 何文字目まで]（行をまたいで通しで数える）
// clock＝[言い始め（時計が動き出す）, 時計が止まる時刻（null は止まらない）]
export const RANKS = [
  { n: 5, S: 2.1, end: 4.95, lines: ['じゅげむ じゅげむ', 'ごこうのすりきれ'], size: 120, y: 800,
    fill: [[2.4, 4.48, 0, 17]], clock: [2.4, 4.5] },
  { n: 4, S: 4.95, end: 9.7, lines: ['ごめん'], size: 270, y: 800,
    fill: [[5.25, 5.42, 0, 1], [9.0, 9.25, 1, 3]], clock: [5.25, 9.25], swim: [5.5, 8.95] },
  { n: 3, S: 9.7, end: 16.0, lines: ['実は、言って', 'なかったんだけど'], size: 124, y: 800,
    fill: [[10.0, 11.85, 0, 14]], clock: [10.0, null], sweat: [12.2, 16.0] },
  { n: 2, S: 16.0, end: 21.0, lines: ['好きです'], size: 230, y: 620,
    fill: [[16.3, 16.45, 0, 0.5], [17.85, 18.0, 0.5, 2]], clock: [16.3, 20.15], shakes: [16.3, 16.75, 17.25], dq: 20.25 },
  { n: 1, S: 21.0, end: 25.8, lines: ['行けたら行く'], size: 172, y: 520,
    fill: [[21.3, 21.9, 0, 6]], clock: [21.3, null] },
];

// 2位の吹き出し。[時刻, その時点までに言った文]（2行）
export const SUKI_BUBBLE = [
  [16.3, ['す', '']], [16.75, ['す、す', '']], [17.25, ['す、す、す……', '']],
  [17.85, ['す、す、す……き……', '']], [18.3, ['す、す、す……き……', 'や……']], [18.75, ['す、す、す……き……', 'や……き、食べたいのだ']],
];

// 1位の時計。[時刻, 時計の値（秒）]。0.6秒で言い終わるが止まらず、途中から飛ぶように進む（値の対数で補間）
export const WARP = [[21.3, 0], [22.3, 1.0], [22.9, 3 * DAY], [23.6, MONTH], [24.3, 5 * YEAR], [25.8, 6.5 * YEAR]];
// 日めくりの札。[時刻, 文言]
export const CAL_LABELS = [[22.9, '3日'], [23.6, '1か月'], [24.3, '5年']];
export const NOT_YET = 24.8;

// 読み上げ。[時刻, 文, 設定, 長さ（node tools/say.mjs で測った秒）]
export const VOICE = [
  [0.05, '言うのに時間がかかる、言葉ランキング', { speed: 1.5 }, 1.96],
  [2.4, 'じゅげむじゅげむごこうのすりきれ', { speed: 1.0 }, 2.08],
  [5.25, 'ご', { speed: 1.3 }, 0.17], [9.0, 'めん', { speed: 1.3 }, 0.25],
  [10.0, 'じつは、言ってなかったんだけど', { speed: 1.3 }, 1.85],
  [16.3, 'す', { speed: 1.3 }, 0.17], [16.75, 'す', { speed: 1.3 }, 0.17], [17.25, 'す', { speed: 1.3 }, 0.17],
  [17.85, 'き', { speed: 1.3 }, 0.16], [18.3, 'や', { speed: 1.3 }, 0.19], [18.75, 'き、たべたいのだ', { speed: 1.3 }, 1.36],
  [21.3, 'いけたらいく', { speed: 1.45 }, 0.61],
];
// 話し手の口が動く区間（題名の読み上げは話し手ではないので除く）
export const TALK = VOICE.slice(1).map(([t, , , d]) => [t, t + d]);

// 時刻 t の時計の値（秒）と、動いているか
export function clockAt(t) {
  const r = [...RANKS].reverse().find(r => t >= r.S);
  if (!r) return { v: 0, run: false, stopped: false };
  const [a, b] = r.clock;
  if (r.n === 1) {
    if (t < a) return { v: 0, run: false, stopped: false };
    let i = 0; while (i < WARP.length - 2 && t >= WARP[i + 1][0]) i++;
    const [t0, v0] = WARP[i], [t1, v1] = WARP[i + 1], k0 = Math.min(1, (t - t0) / (t1 - t0)), k = i === 0 ? k0 : k0 * k0 * (3 - 2 * k0); // 札の時刻の前後で少しゆっくりにする
    const v = v0 <= 0 || i === 0 ? v0 + (v1 - v0) * k : Math.exp(Math.log(v0) + (Math.log(v1) - Math.log(v0)) * k);
    return { v, run: true, stopped: false };
  }
  if (t < a) return { v: 0, run: false, stopped: false };
  if (b !== null && t >= b) return { v: b - a, run: false, stopped: true };
  return { v: t - a, run: true, stopped: false };
}
