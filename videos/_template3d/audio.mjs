import { DUR, T } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.03);
  s.swish(T.jump); s.thud(T.jump + 0.67);
  s.sadTrombone(T.punch);
}
