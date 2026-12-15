// 099 の音。時刻はすべて timeline.js から読む。
import { DUR, HAND, ITEMS, FREE, VOICE } from './timeline.js';

export default function (s) {
  s.pad(0, DUR, [220, 277.2, 329.6], 0.02);
  const tick = (t, v = 0.1) => s.add(t, 0.03, x => v * Math.sin(2 * Math.PI * 3200 * x) * Math.exp(-x * 180));
  for (let t = HAND[0] + 0.25; t < HAND[1]; t += 0.25) tick(t);
  ITEMS.forEach((it, i) => { s.pop(it.S); s.ding(it.S, 440 * 2 ** (i / 12), 0.4); });
  s.jingle(FREE.S, 0.6);
  for (const [t, text] of VOICE) s.say(t, text, { voice: 'metan', speed: 1.25 });
}
