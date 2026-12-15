import { Q, N, ANS, THINK, TICK, TAME, SAY_ANS, SAY_Q, END_SAY, VOICE } from './timeline.js';
export default function (s) {
  const click = t => s.add(t, 0.04, (x) => Math.sin(2 * Math.PI * 2400 * x) * 0.35 * Math.exp(-x * 120));
  Q.forEach((q, i) => {
    s.pop(q, 0.45);
    s.say(q + SAY_Q, 'どっちが高い？', VOICE);
    for (let k = 0; k < 6; k++) click(q + THINK.from + TICK * k);
    if (i === N - 1) {
      // 5問目のため：心音と上がっていく音
      for (let k = 0; k < 2; k++) s.kick(q + THINK.to + 0.5 * k, 0.5);
      s.tone(q + THINK.to, TAME + 0.05, t => 180 + 160 * (t - q - THINK.to) / TAME, () => 0.06, 4);
    }
    s.say(ANS[i] - SAY_ANS, '正解は、こっち', VOICE);
    s.ding(ANS[i], 1318, 0.5);
    s.ding(ANS[i] + 0.18, 1046, 0.5);
  });
  s.say(END_SAY, 'インクは、牛より高いです', VOICE);
}
