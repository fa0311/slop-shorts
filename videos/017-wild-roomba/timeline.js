// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 25.4;
// 場面の切り替え（暗転、半幅 FADE）
export const CUT = { s2: 2.0, s3: 5.6, s4: 8.4, s5: 11.6, s6: 14.8, s7: 18.2, s8: 21.6, off: 24.0, end: DUR };
export const FADE = 0.15, END_FADE = 0.5;
export const TITLE = [0, 2.0], HEADER = [1.8, DUR];
// ③ほこり：掃除機の進み（x −8→6）
export const DUST = { from: -8, to: 6, xs: [-2, -0.4, 1.2, 2.8], z: 12 };
// ④コード
export const CORD = { reach: 9.2, red: 9.8, stamp: 10.1, stampLen: 1.4 };
// ⑤段差
export const STEP = { edge: 13.0, land: 13.6, spin: 13.7 };
// ⑦巣
export const DOCK = { in: 20.0 };

// 読み上げと字幕。[開始, 終了, 字幕（<br> で改行）, 読み上げの文]
export const VOICE_OPT = { voice: 'metan', speed: 1.15 };
export const LINES = [
  [0.2, 1.9, '野生のロボット掃除機', '野生のロボット掃除機'],
  [2.2, 5.5, '彼らは、リビングと呼ばれる<br>平原に生息している', '彼らは、リビングと呼ばれる平原に生息している'],
  [5.8, 8.3, '主食は、ほこり', '主食は、ほこり'],
  [8.6, 10.0, '天敵は、コードだ', '天敵は、コードだ'],
  [11.8, 14.7, '段差は、命にかかわる', '段差は、命にかかわる'],
  [15.0, 18.1, 'ネコとは、共生関係にある', 'ネコとは、共生関係にある'],
  [18.4, 21.5, '日が暮れると、彼らは巣に帰る', '日が暮れると、彼らは巣に帰る'],
  [21.8, 23.9, 'しかし、戻れない者もいる', 'しかし、戻れない者もいる'],
];
// 声の長さ（node tools/say.mjs で測った秒数）。この間はモーター音を半分にする
export const VOICE_LEN = [1.38, 2.93, 1.07, 1.16, 1.50, 1.89, 1.94, 1.57];

// 音
export const CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [196, 261.6, 329.6], [196, 246.9, 293.7]];
export const CHORD_LEN = 4, PAD_V = 0.05;
export const MOTOR = { f: 130, v: 0.035, harm: 4 };
