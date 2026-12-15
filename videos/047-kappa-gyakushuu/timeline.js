// 映像と音の両方が参照する時間割（script.md の時間割と同じ）
export const FPS = 30, DUR = 25.0;
// 場面の始まり。BLACK は 0.2秒の黒い切れ目の始まり
export const CUT = { winter: 0.0, shop: 1.8, laps: 6.2, night: 7.8, fast: 10.8, city: 13.5, title: 17.5, end: 22.6 };
export const BLACK = [1.6, 6.0, 7.6, 10.6, 13.3, 17.3, 22.4];
export const GAP = 0.2;
// 速いカット（各0.5秒）
export const FAST = [10.8, 11.3, 11.8, 12.3, 12.8], FAST_END = 13.3;
// 場面2：皿が取られる時刻
export const TAKE_T = [2.2, 2.7, 3.2, 3.7, 4.2, 4.7, 5.2];
export const LANE_W = 0.3;
// 場面4：起き上がりと光
export const TURN = [8.0, 9.2], GLOW_T = 9.2;
// 速いカットの中の出来事
export const SOY_T = 11.4, CUP_T = 11.95, ROOF_T = 12.85;
// 題名と副題
export const SUB_T = 19.4;
// 最後
export const REACH_T = 23.3, GRAB_T = 23.8;
// 声
const V = { voice: 'tsumugi', speed: 1.0, pitch: -0.08 };
export const VOICE = [
  [2.5, '誰も、彼を、取らなかった', V],
  [6.4, 'よんじゅうななしゅう', V],
  [9.3, '彼は、決めた', V],
  [14.6, '全員、巻いてやる', V],
  [19.5, '全国の回転寿司で、回転中', V],
];
// 速いカットの太鼓
export const DRUM = [...FAST];
