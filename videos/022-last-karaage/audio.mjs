// 022 の音。映像と同じ timeline.js の時刻から作る。
import { DUR, T } from './timeline.js';
import { sstep } from '../../lib/util.js';

export default function (s) {
  // 店のざわめき（店員が来てから箸を下ろすまでは消す）
  s.noise(0, DUR, 1, () => 0.05, x => 0.12 * (1 - sstep(T.clerkIn - 0.3, T.clerkIn, x) + sstep(T.down, T.down + 0.4, x)));
  for (const t of [T.aReach, T.bcReach, T.dReach]) s.swish(t, 0.25, 0.5);
  [0, 0.08, 0.16].forEach(d => s.pop(T.look + d, 0.35));
  for (const t of [T.aBack, T.bcBack]) s.swish(t, 0.15, 0.4);
  s.pop(T.edaGrab); s.pop(T.dGrab);
  s.bonk(T.bcStop, 0.4);
  s.ding(T.skip, 330); s.ding(T.hour, 392);
  s.thud(T.cold, 0.5);
  s.tone(T.creep, T.clerkIn - T.creep, t => 110 * 3 ** ((t - T.creep) / (T.clerkIn - T.creep)), t => 0.02 + 0.12 * sstep(T.creep, T.clerkIn, t), 3);
  s.pop(T.clerkAt); s.swish(T.lift, 0.3, 0.6);
  [0, 0.04, 0.08, 0.12].forEach(d => s.thud(T.down + d, 0.3));
  s.ding(T.order, 220); s.pad(T.order, DUR - T.order, [196, 246.9, 293.7], 0.04);
}
