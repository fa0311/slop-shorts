// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.0;
export const CUT = { s2: 3.5, s3: 7.0, s4: 10.5, s5: 14.0, s6: 17.5 };
export const FLASHES = [3.5, 7.0, 10.5, 14.0, 17.5];
export const TITLE = [0, 3.5], SUBNOTE = [0.4, 3.5], HEADER = [3.4, DUR];

// ① 費用の1円玉が出る
export const COST = [1.0, 1.25, 1.5];
// ② はかり
export const SCALE = { drop: 3.7, land: 4.2, settle: 4.6, show: 4.2 };
// ③ 水
export const WATER = { down0: 7.2, down1: 8.2, up: 8.4, poke0: 9.2, poke1: 9.5, sink1: 10.3, show: 8.2 };
// ④ レジ
export const REGI = { pour0: 10.7, pour1: 12.8, stop0: 12.0, stop1: 12.3, show: 10.7, n: 70 };
// ⑤ 塔：高さ h = H0*exp(K*(t-CUT.s5))
export const TOWER = { H0: 2, K: 2.95, end: 17.0, pull: 16.4, ceil: 60, cloud: 1500, drop: 17.1, show: 14.1 };
// ⑥ 落ちて回って止まる
export const SPIN = { fall0: 17.5, land: 17.9, stop: 20.6, show: 19.0, w0: 7 };
// 転がりながら回る1円玉：傾き（0 で平ら）と、首振りの角度。音のカチカチもここから求める
const spinU = t => Math.min(1, Math.max(0, (t - SPIN.land) / (SPIN.stop - SPIN.land)));
export const spinTilt = t => 1.25 * Math.sqrt(1 - spinU(t));
export const spinPsi = t => SPIN.w0 * (SPIN.stop - SPIN.land) * (1 - (1 - spinU(t)) ** 0.6) / 0.6;

// 読み上げ（VOICEVOX:ずんだもん、speed 1.3）。[時刻, 文]
export const VOICE_SPEED = 1.3;
export const VOICE = [
  [0.2, 'いちえんだまは、つくるほどあかじなのだ'],
  [3.6, 'おもさは、ぴったりいちグラム'],
  [7.1, 'そっとおくと、みずにうくのだ'],
  [10.6, 'おみせは、にじゅういちまいめから、ことわれるのだ'],
  [14.1, 'いちおくえんぶんつむと、うちゅうにとどくのだ'],
  [19.0, 'つくるのに、さんおくえんかかるのだ'],
];
