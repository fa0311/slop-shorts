// 087 の音。映像と同じ timeline.js の時刻から作る。
import { DUR, PERIODS, T, at, bend } from './timeline.js';

// コト：木が机に当たる短い音
const koto = (s, t, v = 0.35) => s.add(t, 0.12, x => v * Math.exp(-x * 60) * (Math.sin(2 * Math.PI * 820 * x) + 0.5 * Math.sin(2 * Math.PI * 1930 * x)));

export default function (s) {
  // 下敷き：第8期で指をかけたところで消えて、静かになる
  s.pad(0, T.hush, [196, 246.9, 293.7], 0.035);
  s.pad(at(7, 'show'), T.end - at(7, 'show'), [196, 246.9, 293.7], 0.03);
  PERIODS.forEach((p, k) => {
    s.swish(at(k, 'out') - 0.3, 0.35, 0.3);   // スッ
    s.ding(at(k, 'show'), 1046.5, 0.26);      // チーン（毎回同じ明るさ）
    koto(s, at(k, 'place'));                  // コト
  });
  // ゆれのきしみ：しなりが大きいほど大きい
  s.tone(at(2, 'out'), at(6, 'out') + T.bendLen - at(2, 'out'), t => 90 + 260 * Math.abs(bend(t)), t => Math.min(0.12, 0.9 * Math.abs(bend(t))), 3);
  // 旗がぱたり
  s.swish(T.flag, 0.15, 0.3); koto(s, T.flagEnd, 0.45); s.thud(T.flagEnd, 0.15);
}
