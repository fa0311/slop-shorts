// 066 の音。時刻はすべて timeline.js から読む。
import { DUR, T, STEP, RECOUNT, FLICK, VOICE } from './timeline.js';

// コツ：硬い靴音。f は高さ
const kotsu = (s, t, f, v = 0.4) => s.add(t, 0.18, x => v * Math.exp(-x * 38) * (Math.sin(2 * Math.PI * f * x) + 0.5 * Math.sin(2 * Math.PI * f * 2.76 * x)));
// コチ：時計の秒針
const tick = (s, t, f, v = 0.06) => s.add(t, 0.04, x => v * Math.exp(-x * 160) * Math.sin(2 * Math.PI * f * x));

export default function (s) {
  // 低い和音（声があるので小さめ）
  s.pad(0, DUR, [55, 82.4, 110], 0.03);
  // 時計：8.0 で止まる
  for (let t = 1; t <= T.clockStop; t++) tick(s, t, t % 2 ? 2400 : 1900);
  // 足音：1段ごとに半音ずつ低く
  for (let k = 1; k <= 12; k++) kotsu(s, STEP[k], 900 * 2 ** (-(k - 1) / 12));
  // ちらつき：切り替わりのカチ
  for (const [t] of FLICK) tick(s, t, 3200, 0.05);
  s.swish(T.bird0 + 0.1, 0.25, 0.5);
  // 風
  s.noise(T.wind0, T.wind1 - T.wind0, 1, x => 0.03 + 0.02 * Math.sin(x * 3), x => 0.12 * Math.min(1, x / 0.6) * Math.min(1, (T.wind1 - T.wind0 - x) / 0.6));
  // 13段目：ぐにゃ
  s.bonk(STEP[13], 0.35);
  s.add(STEP[13], 0.6, x => 0.25 * Math.exp(-x * 4) * Math.sin(2 * Math.PI * (200 * x - 40 * x * x) + 2 * Math.sin(x * 40)));
  // いびき：こもった雑音と低い音
  for (const t of T.snore) {
    s.noise(t, 0.6, 1, () => 0.03, x => 0.35 * Math.sin(Math.PI * x / 0.6) ** 2);
    s.tone(t, 0.6, () => 70, x => 0.08 * Math.sin(Math.PI * (x - t) / 0.6) ** 2, 6);
  }
  // 起きる・吹き出し・立つ
  s.pop(T.wake, 0.3); s.pop(T.bub0, 0.35); s.swish(T.stand0, 0.3, 0.4);
  // ほうき：さっ
  for (const t of T.sweeps) s.noise(t, 0.25, 1, () => 0.5, x => 0.18 * Math.sin(Math.PI * x / 0.25));
  // 去る足音
  for (let t = T.walk0 + 0.2; t < T.walk1; t += 0.2) kotsu(s, t, 600, 0.15);
  // 数え直し
  RECOUNT.forEach((t, k) => { if (t !== undefined) kotsu(s, t, 900 * 2 ** (-(k - 1) / 12), 0.3); });
  // 読み上げ（VOICEVOX:雨晴はう）
  for (const [t, text, o] of VOICE) s.say(t, text, o);
}
