// 008 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

const inB = t => t >= TL.SCENE.B && t < TL.SCENE.C;   // カピバラの間はほかの音を止める

export default function (s) {
  // 発言（最初の連絡、1巡目、2巡目。3巡目は音量 0.15）
  TL.ROWS_A.forEach(([t], k) => s.pop(t, k < 6 ? 0.5 : 0.15));
  // 各巡の開始：330Hz から半音ずつ上げる
  TL.GEN_T.forEach((t, i) => { if (!inB(t)) s.ding(t, TL.DING_F0 * 2 ** (i / 12)); });
  // 通知の連打（1秒に12回、音量 0.12→0.3）
  for (let t = TL.FLOW_A.at; t < TL.FLOW_A.to - 1e-6; t += 1 / TL.POP_FLOW.hz) {
    s.pop(t, lerp(TL.POP_FLOW.v0, TL.POP_FLOW.v1, (t - TL.FLOW_A.at) / (TL.FLOW_A.to - TL.FLOW_A.at)));
  }
  // 雑音（音量は 4.7〜12.6秒を通して 0.03→0.25）
  const [first, last] = [TL.NOISE.spans[0][0], TL.NOISE.spans.at(-1)[1]];
  for (const [a, b] of TL.NOISE.spans) {
    s.noise(a, b - a, 1, () => TL.NOISE.lp, x => lerp(TL.NOISE.v0, TL.NOISE.v1, clamp((a + x - first) / (last - first))));
  }
  // カピバラ
  s.pad(TL.SCENE.B, TL.SCENE.C - TL.SCENE.B, TL.CAPY_PAD.f, TL.CAPY_PAD.v);
  s.pop(TL.CAPY_BUBBLE.from);
  // サーバー室
  s.boom(TL.SCENE.C);
  s.tone(TL.ALARM.from, TL.ALARM.to - TL.ALARM.from, t => TL.ALARM.f[Math.floor((t - TL.ALARM.from) / TL.ALARM.step) % 2], () => TL.ALARM.v);
  // 落ちる（このあと 15.4秒まで何も足さない）
  s.boom(TL.SCENE.D);
  // 復旧
  s.jingle(TL.RECOVERED.at);
  s.pop(TL.BUCHO2.at);
  s.pop(TL.AGAIN.at);
  s.sadTrombone(TL.TROMBONE_AT);
  // 再開：0.12秒おき → 19.8秒から 1秒に12回
  TL.ROWS_E.slice(3).forEach(([t]) => s.pop(t));
  for (let t = TL.FLOW_E.at; t < TL.DUR - 1e-6; t += 1 / TL.POP_FLOW.hz) s.pop(t);
}
