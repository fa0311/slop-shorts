// 020 の音。時刻は timeline.js、赤と青の当たる時刻は sim.js の物理（映像と同じ計算）から得る。
import * as TL from './timeline.js';
import { simulate } from './sim.js';

export default function (s) {
  const sim = simulate(), hole = sim.hole;
  // 赤：当たるたびに高い音。音程は回数とともに上がり、60回目で止まる。連打になったら1つずつは小さく
  sim.redHits.forEach(([t], i) => {
    const prev = i ? sim.redHits[i - 1][0] : -1, dense = t - prev < 0.08;
    s.ding(t, 520 * 2 ** (Math.min(i + 1, 60) / 24), dense ? 0.06 : 0.15);
  });
  // 青：当たるたびに低い音（箱いっぱいで止まるまで）。止まった瞬間にもう1回
  for (const [t] of sim.blueHits) if (t < sim.fullT) s.kick(t, 0.35);
  s.kick(sim.fullT, 0.6); s.thud(sim.fullT, 0.4);
  // 穴・ひび・割れる・落ちる
  s.bonk(hole.t, 0.6); s.swish(hole.t, 0.6, 0.3);
  s.noise(hole.t, TL.BREAK - hole.t, 1, () => 0.6, e => 0.25 * (0.5 + 0.5 * Math.sin(e * 90)) * (e / (TL.BREAK - hole.t)));
  s.boom(TL.BREAK, 0.9); s.swish(TL.BREAK + 0.1, 0.5, 0.6);
  // 静かになったあと：緑が跳ねる小さい音
  for (const t of TL.greenHits(TL.QUIET, TL.RETURN.at)) s.pop(t, 0.08);
  // 王冠
  s.pop(TL.CROWN, 0.25); s.ding(TL.CROWN + 0.05, 1568, 0.12);
  // 帰ってきた赤
  s.swish(TL.RETURN.at, 0.6, TL.RETURN.len + 0.1);
}
