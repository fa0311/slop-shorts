import { DUR, T, PRESS } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [220, 277.2, 329.6], 0.025);
  PRESS.forEach(p => { s.pop(p.t, 0.5); if (p.ding) { s.ding(p.t + 0.05, 1320, 0.35); s.ding(p.t + 0.17, 1760, 0.3); } });
  s.pop(T.send, 0.5);
  s.swish(T.send + 0.02, 0.6, 0.35);
  s.pop(T.read, 0.25);
}
