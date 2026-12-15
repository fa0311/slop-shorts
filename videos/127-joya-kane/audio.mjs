import { DUR, T, STRIKES, FF_HITS, QMARK, CICADA, SEASON } from './timeline.js';
import { TAU, sstep } from '../../lib/util.js';

// 寺の鐘「ゴーン」：低い唸りと、はずれた倍音がゆっくり消える
function bell(s, t, v = 0.5, len = 4.0, f = 98) {
  const parts = [[0.5, 0.9, 0.35], [1, 1, 0.6], [1.006, 0.5, 0.6], [1.19, 0.45, 1.0], [1.5, 0.35, 1.3], [2.0, 0.3, 1.8], [2.74, 0.2, 2.6], [3.3, 0.12, 3.5]];
  s.add(t, len, x => {
    let y = 0;
    for (const [m, a, d] of parts) y += a * Math.sin(TAU * f * m * x) * Math.exp(-x * d * 3.2 / len);
    return v * y * Math.min(1, x / 0.004) * (1 - sstep(len - 0.3, len, x));
  });
  s.thud(t, v * 0.5);
}

export default function (s) {
  // 夜の風
  s.noise(0, 8, 1, () => 0.03, x => 0.06 * sstep(0, 1, x) * (1 - sstep(7, 8, x)));
  // ふつうの撞き方
  for (const [hit, p0, , n] of STRIKES) {
    s.swish(p0 + 0.1, 0.15, 0.4);
    if (n === 108) bell(s, hit, 0.85, 5.0, 92);
    else bell(s, hit, 0.6, n === 1 && hit > 26 ? 1.1 : 2.6);
  }
  // 早送り：短いゴーンが連なる
  FF_HITS.forEach((h, i) => bell(s, h, 0.32, 0.5, 98 + (i % 3) * 2));
  // くしゃみ
  s.noise(T.inhale, T.sneeze - T.inhale, 1, () => 0.08, x => 0.12 * sstep(0, 0.7, x));
  s.noise(T.sneeze, 0.35, 1, () => 0.55, x => 0.9 * Math.exp(-x * 9));
  s.add(T.sneeze, 0.18, x => 0.25 * Math.sin(TAU * (520 - 600 * x) * x) * Math.exp(-x * 14));
  // ？ のたびにポン
  QMARK.forEach(q => s.bonk(q, 0.35));
  // 猫の足音
  for (let x = T.cat; x < T.catEnd; x += 0.26) s.pop(x, 0.06);
  // 電話のバイブと着信音
  s.add(T.phone, T.phoneEnd - T.phone, x => 0.18 * Math.sin(TAU * 140 * x) * (Math.sin(TAU * 4 * x) > 0 ? 1 : 0.1));
  for (let k = 0; k < 4; k++) { s.ding(T.phone + k * 0.18, k % 2 ? 1320 : 1760, 0.12); }
  // ハト：羽音とクルックー
  s.swish(T.dove, 0.3, 0.5); s.swish(T.dove + 0.3, 0.3, 0.3);
  s.add(T.doveLand + 0.05, 0.45, x => 0.15 * Math.sin(TAU * (330 + 60 * Math.sin(TAU * 6 * x)) * x) * Math.sin(Math.PI * x / 0.45));
  // セミ（止まるときは急に消える）
  s.noise(CICADA[0], CICADA[1] - CICADA[0], 1, () => 0.6, x => 0.16 * sstep(0, 0.4, x) * (0.6 + 0.4 * Math.sin(TAU * 11 * x)) * (x < CICADA[1] - CICADA[0] - 0.03 ? 1 : 0));
  // 108：拍手のかわりに成功の音
  s.jingle(STRIKES.find(x => x[3] === 108)[0] + 0.15, 0.2);
  // 冬に戻る風
  s.noise(T.winter, DUR - T.winter, 1, () => 0.03, x => 0.06 * sstep(0, 1, x));
  // 日めくり
  s.swish(T.flip, 0.25, 0.2);
  // 初日の出のときだけ、薄い和音
  s.pad(SEASON.sunrise[0], 2.5, [196, 246.9, 293.7], 0.015);
}
