// 061 の音。映像と同じ timeline.js の時刻から作る。
import { T, DUR, CUTS } from './timeline.js';
const click = (s, t, v = 0.3) => s.add(t, 0.06, x => v * Math.sin(2 * Math.PI * 1300 * x) * Math.exp(-x * 90));
export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  for (const c of CUTS) s.swish(c - 0.05, 0.25, 0.25);
  // モニター
  click(s, T.space - 0.03, 0.2); s.pop(T.space, 0.55);
  click(s, T.save, 0.35); s.thud(T.save, 0.25);
  // キーボード
  s.pop(T.kbShift, 0.5);
  for (const k of T.keys) click(s, k, 0.35);
  // エレベーター
  click(s, T.press, 0.3);
  s.tone(T.rise0, T.rise1 - T.rise0, t => 90, t => 0.05, 3);
  s.ding(T.rise1, 660, 0.25); s.ding(T.rise1 + 0.15, 523, 0.2);
  // 駅
  s.noise(T.station, T.arrive1 - T.station + 0.3, 1, u => 0.12, u => 0.35 * (1 - u / 1.5));
  s.thud(T.arrive1, 0.25);
  s.swish(T.trainDoor, 0.2, 0.3);
  s.pop(T.step0, 0.45); s.pop(T.step0 + 0.15, 0.3);
  // 街
  s.pop(T.lamp, 0.5); s.pop(T.cross, 0.5); s.pop(T.win, 0.55);
  // 空
  s.ding(T.moon1, 880, 0.2);
  // モニターに戻る
  click(s, T.del - 0.03, 0.25); s.pop(T.del, 0.55);
  s.jingle(T.turn0 + 0.1, 0.18);
  s.bonk(T.shock, 0.4);
  // 最後の街
  s.ding(T.back, 523, 0.25);
  s.pop(T.left, 0.6); s.thud(T.left + 0.05, 0.45);
}
