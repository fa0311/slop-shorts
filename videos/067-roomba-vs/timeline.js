// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.4;
export const TITLE = [0, 1.8], HEADER = [1.55, DUR];
export const T = {
  // 1. ゴング
  gong0: 0.25,
  // 2. 突進：go から hit まで進み、ぶつかって pushEnd まで靴下を押す
  go: 1.9, hit: 3.4, pushEnd: 3.8,
  // 3. 吸いこみ
  suck0: 4.7, suck1: 6.4,
  // 4. つまる（掃除機のバーが drop0〜drop1 で一気に減る）
  jam: 7.0, drop0: 7.4, drop1: 7.9,
  // 5. 回る
  spin0: 9.6, spin1: 12.3,
  // 6. ダウン（バーが ko0〜ko1 で 0 へ）
  ko0: 12.2, ko1: 12.5, win: 14.0, winEnd: 15.2,
  // 7. レフェリー：歩いて来る・かがむ・持ち上げる・引き抜く・投げる
  ref0: 15.2, ref1: 15.9, lean0: 16.0, grab: 16.5, up1: 17.0, pull0: 17.0, pull1: 17.5, toss0: 17.6, toss1: 18.3,
  // 8. 置く・去る・充電台へ・もう片方が落ちる
  down0: 18.3, down1: 18.8, out0: 18.9, out1: 19.8, dock0: 19.0, dock1: 20.1, drop2a: 20.3, drop2b: 20.7,
  end: 22.4,
};
// ピーッ（エラー音）とカーン×3
export const BEEPS = [12.55, 12.95];
export const GONGS = [T.gong0, 14.0, 14.35, 14.7, 20.8];
// 体力（0〜100）：[時刻, 値] を直線でつなぐ
export const HP_ROBOT = [[0, 100], [T.drop0, 100], [T.drop1, 25], [T.ko0, 25], [T.ko1, 0]];
export const HP_SOCK = [[0, 100], [T.hit, 100], [T.hit + 0.15, 85], [T.suck0, 85], [T.suck1, 50]];
// 実況（VOICEVOX:ずんだもん、speed 1.4）[開始, 字幕, 読み, 長さ]
export const VOICE_OPT = { voice: 'zundamon', speed: 1.4 };
export const VOICE = [
  [0.45, 'さあ始まりました！', null, 0.91],
  [1.95, '掃除機、まっすぐ行ったー！', null, 1.56],
  [4.75, '吸った！吸ったー！', null, 1.13],
  [7.15, 'おっと、つまった！', null, 1.24],
  [9.75, '回っている！<br>助けを求めている！', '回っている！助けを求めている！', 1.93],
  [12.75, '掃除機、ダウン！', null, 1.2],
  [15.4, 'ここでレフェリーが入ります', null, 1.23],
  [20.85, '第2ラウンド！', 'だいにラウンド！', 0.72],
];
