// 003 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 打鍵
  for (const t of [...TL.charTimes(TL.PUSH), ...TL.charTimes(TL.REVERT)]) s.pop(t, 0.15);
  // デプロイ成功
  s.jingle(TL.SUCCEEDED_AT);
  // 平和な下敷き
  s.pad(0, TL.ERR.start, [261.6, 329.6, 392], 0.02);
  // 件数が倍になる
  TL.ERR_T.forEach((t, i) => { s.ding(t, 880 * 2 ** (i / 12)); s.kick(t); });
  // 不安の高まり
  const len = TL.COUNTER_TO - TL.ERR.start;
  s.tone(TL.ERR.start, len, t => 110 * 2 ** ((t - TL.ERR.start) / 3), t => lerp(0.03, 0.12, clamp((t - TL.ERR.start) / len)));
  // 着信の震え
  for (const t of TL.RING_T) { s.bonk(t, 0.5); s.bonk(t + TL.RING_GAP, 0.5); }
  // 暗転
  s.boom(TL.BLACKOUT.at, 0.7);
  // エラー表示
  s.thud(TL.CRASH_AT);
  // 落ち
  s.sadTrombone(TL.SAD_AT);
}
