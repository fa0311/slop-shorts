// 112 の音。時刻は timeline.js から読む。
import { DUR, STEPS, STICK, T } from './timeline.js';

export default function (s) {
  // 店内の下敷き（静けさの手前で止める）
  s.pad(0, T.quiet, [261.6, 329.6, 392], 0.025);
  // 段ごとにシールの音1つ：だんだん大きく、低く
  STEPS.forEach((st, i) => {
    const f = 880 * 2 ** (-3 * i / 12);
    s.ding(st.at + STICK, f, 0.16 + 0.06 * i);
    s.thud(st.at + STICK, 0.2 + 0.08 * i);
  });
  // ざわめき（客が集まってから）
  s.noise(T.gather, T.close - T.gather, 1, x => 0.05 + 0.05 * Math.min(1, x / 4), x => 0.06 + 0.16 * Math.min(1, x / 6));
  // 21時：硬貨
  for (let i = 0; i < 3; i++) s.pop(T.coinEnd + 0.08 * i, 0.25);
  // 22〜23時：お札が飛ぶ
  s.noise(T.wide22, T.close - T.wide22, 1, () => 0.45, x => 0.12 + 0.1 * Math.sin(x * 9) ** 2);
  // 23時：エプロンが飛ぶ
  s.swish(T.apron, 0.4);
  // 閉店：取る、レジを開ける
  s.pop(T.take, 0.3);
  s.thud(T.drawerEnd, 0.35);
  // 0.8秒の静けさのあと、かぎ
  s.pop(T.keyGive, 0.35); s.jingle(T.keyEnd, 0.3);
  // 次の日
  s.pad(T.next, DUR - T.next, [196, 246.9, 293.7], 0.03);
  s.ding(T.nextStick + STICK, 880, 0.16); s.thud(T.nextStick + STICK, 0.2);
}
