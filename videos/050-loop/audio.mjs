import { DUR, T } from './timeline.js';
const TAU = Math.PI * 2, LN2 = Math.log(2);
export default function (s) {
  // シェパード・トーン：オクターブ違いの正弦波を重ね、DUR 秒でちょうど1オクターブ上げる。
  // 位相は式で求める（f = F0·2^(k + t/DUR) の積分）。音量は log2(周波数) の山形なので、終わりと始まりが同じ音になる。
  const F0 = 27.5, K = 8, MID = 4.5, SIG = 1.3;
  s.add(0, DUR, (x, t) => {
    let y = 0;
    for (let k = 0; k < K; k++) {
      const o = k + t / DUR, ph = TAU * F0 * 2 ** k * DUR / LN2 * (2 ** (t / DUR) - 1);
      y += Math.exp(-(((o - MID) / SIG) ** 2)) * Math.sin(ph);
    }
    return 0.07 * y;
  });
  // お湯を注ぐ
  s.noise(T.pour0, T.pour1 - T.pour0, 0.25, () => 0.3, x => Math.min(1, x / 0.15) * Math.min(1, (T.pour1 - T.pour0 - x) / 0.2));
  s.pop((T.lid0 + T.lid1) / 2 + 0.1, 0.4);
  // ルンバのモーター
  s.tone(T.go, T.turn2End - T.go, () => 110, t => 0.025 * Math.min(1, (t - T.go) / 0.3, (T.turn2End - t) / 0.3), 5);
  s.bonk(T.bump, 0.5);
  s.pop((T.in0 + T.in1) / 2, 0.5);
}
