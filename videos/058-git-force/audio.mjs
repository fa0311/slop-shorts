// 058 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';
const { T, DUR } = TL;

export default function (s) {
  s.pad(0, T.del0, [196, 246.9, 293.7], 0.025);
  // キーを打つ（カタカタ）
  for (const t of TL.keyTimes()) s.add(t, 0.04, x => 0.12 * Math.sin(2 * Math.PI * 1800 * x) * Math.exp(-x * 120));
  // Enter（カタッ）
  for (const c of TL.CMDS) { s.add(c.enter, 0.06, x => 0.35 * Math.sin(2 * Math.PI * 1200 * x) * Math.exp(-x * 90)); s.thud(c.enter, 0.35); }
  // 共有の塔の箱が消える（ポッ、1秒に14回まで）
  let last = -1;
  for (let k = 1; k <= 47; k++) { const t = TL.timeOf(k); if (t - last < 1 / 14) continue; s.pop(t, 0.25); last = t; }
  // 同僚の塔が崩れる・立ち上がる・？・！
  for (let i = 0; i < TL.NCOL; i++) {
    const c = TL.collapseAt(i), sa = TL.standAt(i);
    s.pop(c, 0.2); s.thud(c + 0.3, 0.45); s.thud(c + 1.1, 0.3);
    s.swish(sa, 0.25, 0.2);
    s.ding(sa + 0.1, 440 * 2 ** (i / 12), 0.12);
    s.bonk(sa + 0.75, 0.3);
  }
  // 緊張の持続音（崩れていくあいだ上がる）
  const L = T.fly1 - T.del0;
  s.tone(T.del0, L, t => 110 * 3 ** clamp((t - T.del0) / L), t => lerp(0.025, 0.09, clamp((t - T.del0) / L)));
  // 窓の外へ飛んでいく（風）
  s.noise(T.fly0, T.fly1 - T.fly0 + 1.2, 1, u => 0.15 + 0.2 * clamp(u / 2), u => 0.25 * clamp(u / 0.6) * (1 - clamp((u - 2.6) / 0.8)));
  for (let k = 0; k < 6; k++) s.swish(T.fly0 + 0.35 * k, 0.25, 0.35);
  // 上司の足音
  for (let k = 0; k < 4; k++) s.kick(T.boss0 + 0.1 + k * 0.25, 0.25);
  // 固まる：ドン
  s.boom(T.freeze, 0.35);
  // 箱が1個だけ戻る
  s.pop(T.back, 0.6); s.ding(T.back + 0.05, 880, 0.18);
  // 同僚が近づく：低い音が下がっていく
  s.tone(T.approach0, DUR - T.approach0, t => lerp(98, 70, clamp((t - T.approach0) / 2.5)), t => 0.07 * clamp((t - T.approach0) / 0.6) * (1 - clamp((t - DUR + 0.4) / 0.4)), 4);
  for (let k = 0; k < 5; k++) s.kick(T.approach0 + 0.2 + k * 0.45, 0.2);
}
