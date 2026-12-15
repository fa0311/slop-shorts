// 映像と音の両方が参照する時間割（台本 script.md の数値をそのまま写す）
export const FPS = 30, DUR = 22.0;
// 秒読み 5,4,3,2,1,0 の時刻
export const COUNT_T = [2.4, 3.4, 4.4, 5.4, 6.4, 7.4];
export const CUT = {
  crouch: 1.8, crouchEnd: 2.6,
  desert: 3.4, snow: 4.4, earth1: 5.4, room1: 6.4,
  jump: 7.4, land: 9.4, earth2: 10.0, cross2: 13.0, green: 13.4, walk: 13.6,
  room2: 16.0, stub: 16.4, wide: 17.6,
};
export const JUMP_H = 0.9, JUMP_UP = 1.0; // 0.5m を身長3.1=1.7m で換算。1秒で上がり1秒で下りる
// 暗転（時刻, 半幅）
export const FADES = [[3.4, 0.08], [4.4, 0.08], [5.4, 0.08], [6.4, 0.08], [7.4, 0.08], [10.0, 0.15], [13.0, 0.15], [16.0, 0.15], [22.0, 0.2]];

// 字幕
export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { text: '全人類が同時にジャンプしたら？', from: 1.45, to: 21.8 };
export const COUNTER_A = { from: 2.4, to: 9.4 };
export const COUNTER_B = { from: 10.5, to: 13.0 };
export const COUNTER_C = { from: 19.7, to: 21.8 };
export const STAMPS = [[11.8, '誤差', 1.15]];
export const BUB = [[17.9, 19.6, 'いっっった！']];
