import { T, TICKS } from './timeline.js';
export default function (s) {
  s.pad(0, T.countTo, [220, 277.2, 329.6], 0.025);
  TICKS.forEach((t, i) => s.ding(t, 440 * 2 ** (i / 12)));
  T.alarm.forEach(t => s.kick(t));
  T.stamps.forEach(([t]) => s.pop(t));
  s.boom(T.answer, 0.8); s.jingle(T.answer);
  s.bonk(T.shima);
  s.sadTrombone(T.trombone);
}
