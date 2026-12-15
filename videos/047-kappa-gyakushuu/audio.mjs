import { DUR, CUT, TAKE_T, GLOW_T, FAST, SOY_T, CUP_T, ROOF_T, BLACK, GRAB_T, VOICE } from './timeline.js';
export default function (s) {
  // 低い下敷き
  s.pad(0, DUR, [55, 82.4], 0.05);
  s.boom(0.05, 1.0);
  // 店のざわめきと、皿が取られる音
  s.noise(CUT.shop, BLACK[1] - CUT.shop, 1, () => 0.08, k => 0.04 * Math.min(1, k * 3));
  for (const t of TAKE_T) s.swish(t, 0.25, 0.2);
  s.boom(CUT.laps, 1.0);
  // 夜の店の低いうなり
  s.tone(CUT.night, BLACK[3] - CUT.night, t => 40 + 15 * (t - CUT.night) / 2.8, t => 0.08, 4);
  s.boom(GLOW_T, 0.7);
  // 速いカットの太鼓
  for (const t of FAST) { s.kick(t, 1.0); s.swish(t, 0.4, 0.15); }
  s.thud(SOY_T, 0.8); s.thud(CUP_T, 0.9); s.swish(CUP_T, 0.5, 0.2); s.boom(ROOF_T, 0.9);
  // 街の地響き
  s.noise(CUT.city, BLACK[5] - CUT.city, 1, () => 0.03, () => 0.08);
  for (let t = CUT.city; t < BLACK[5]; t += 0.9) s.kick(t, 0.8);
  s.boom(CUT.title, 1.0);
  s.pop(GRAB_T, 0.9);
  for (const [t, text, o] of VOICE) s.say(t, text, o);
}
