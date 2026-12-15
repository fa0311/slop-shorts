// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.6;
// 実験の開始（各3秒）。i 番目の実験は EXP[i]〜EXP[i]+3
export const EXP = [2.8, 5.8, 8.8, 11.8, 14.8];
// 実験の中の時刻（開始からの秒）
export const IN = { drop: 0.25, enter: 0.75, filled: 1.2 };
export const T = {
  title: 2.6, header: 2.4,
  // 実験4：持ち上げて傾ける
  lift0: 13.0, lift1: 13.4, tilt0: 13.4, tilt1: 14.7,
  // 実験5：ざるからたれる
  drip0: 15.9, drip1: 17.6, bowlFace: 17.0,
  // 結論と蛇口
  sink: 17.8, stamp: 18.3, turn0: 19.6, turn1: 19.95, out0: 20.05, out1: 21.0, push0: 19.7, push1: 20.6,
  meow: 21.25, note0: 21.0, note1: 22.5,
};
export const G = 6; // 落下：y = y0 - G*tau^2
// 声（VOICEVOX:四国めたん、speed 1.3）[開始, 文]
const V = { voice: 'metan', speed: 1.3 };
export const VOICE = [
  [0.3, '液体とは、入れ物の形になる物です', V],
  [EXP[0] + 1.35, '四角くなりました', V],
  [12.75, '傾けると、水平を保ちます', V],
  [16.2, 'こせます', V],
  [17.95, '結論。猫は、液体です', V],
];
// 水の音（とぷん）の時刻：各実験で入った瞬間、ボウルにたまり始め
export const TOPUN = [...EXP.map(s => s + IN.enter), T.drip0 + 0.35, T.out0 + 0.75];
export const STAMPS = [[T.stamp, '結論：液体', 1.6]];
export const NOTE = '※2017年イグ・ノーベル賞';
