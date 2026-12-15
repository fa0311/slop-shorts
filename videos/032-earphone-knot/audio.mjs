import { DUR, T, IN, D, OUT } from './timeline.js';
export default function (s) {
  // 下敷きの和音（ジャンクションまで）
  s.pad(0, T.junction, [196, 246.9, 293.7], 0.03);
  IN.forEach((c, i) => {
    s.swish(c, 0.35, 0.18);                 // ポケットに入れる
    s.pop(OUT[i] + D[i] * 0.6, 0.4);        // 出てくる
    s.ding(OUT[i] + D[i], 523.3 * 2 ** (i / 12), 0.5); // チーン（半音ずつ上げる）
  });
  // ジャンクション：ドーンのあと車のざわめき
  s.boom(T.junction, 0.6);
  s.noise(T.junction, T.drawer - T.junction, 1, () => 0.08, e => 0.12 * Math.min(1, e / 0.5));
  s.pad(T.junction + 0.3, T.drawer - T.junction - 0.3, [220, 277.2, 329.6], 0.03);
  // 引き出し
  s.swish(T.release, 0.5, 0.3);
  s.thud(T.land, 0.6);
  s.swish(T.closeA, 0.3, 0.25); s.kick(T.closeB, 0.7);
  s.swish(T.openA, 0.3, 0.25);
  s.jingle(T.openB + 0.1, 0.5);
  s.pad(T.openB, DUR - T.openB, [261.6, 329.6, 392], 0.035);
}
