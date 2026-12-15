import { DUR, CUT, T, VOICE, COUNTS } from './timeline.js';
export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.015);
  for (const [t, text] of VOICE) s.say(t, text, { voice: 'metan', speed: 1.3 });
  for (const [t] of COUNTS) s.pop(t, 0.35);
  for (const t of [T.evZoom, T.airZoom, T.issZoom, CUT.geo, CUT.moon]) s.swish(t, 0.2, 0.4);
  for (const t of [CUT.oc, CUT.air, CUT.iss, CUT.fin]) s.swish(t, 0.25, 0.3);
  // 廊下を進む風
  const len = T.arrive - T.fly;
  s.noise(T.fly, len, 1, () => 0.08, e => 0.3 * Math.sin(Math.PI * Math.min(1, e / len)));
}
