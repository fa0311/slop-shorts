import { DUR, T } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [220, 277.2, 329.6], 0.03);
  T.bounces.forEach((t, i) => { s.kick(t); s.ding(t, 330 * 2 ** (i / 12)); });
  s.jingle(T.punch);
}
