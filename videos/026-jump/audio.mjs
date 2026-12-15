// 026 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';
const { CUT, COUNT_T } = TL;

export default function (s) {
  // 緊張：持続音と低いざわめき（0.3〜7.5）。7.5 で切れて無音
  const t0 = 0.3, len = CUT.jump - t0;
  s.tone(t0, len, t => 55 * 2 ** clamp((t - t0) / len), t => lerp(0.03, 0.18, clamp((t - t0) / len)));
  s.noise(t0, len, 1, () => 0.04, x => lerp(0.1, 0.4, clamp(x / len)));
  // 秒読み 5〜1：重い太鼓
  COUNT_T.slice(0, 5).forEach(t => { s.kick(t, 1.0); s.thud(t, 0.6); });
  // 着地：全世界で1回のドスン
  s.boom(CUT.land, 1.0); s.kick(CUT.land, 1.0);
  // 信号が青：ピッポ×3
  for (let k = 0; k < 3; k++) { s.ding(CUT.green + 0.5 * k, 880, 0.15); s.ding(CUT.green + 0.5 * k + 0.25, 660, 0.15); }
  // 間の抜けた明るさ
  s.pad(CUT.cross2, CUT.room2 - CUT.cross2, [261.6, 329.6, 392.0], 0.05);
  // 小指
  s.thud(CUT.stub, 1.0); s.bonk(CUT.stub + 0.05, 0.6);
  s.pop(TL.BUB[0][0]);
  for (let t = CUT.wide; t < TL.DUR - 0.2; t += 0.4) s.kick(t, 0.25);
}
