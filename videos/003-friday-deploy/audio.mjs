// 003 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 打鍵
  for (const t of TL.charTimes(TL.PUSH)) s.pop(t, 0.15);
  // デプロイ成功
  s.jingle(TL.SUCCEEDED_AT);
  // 平和な下敷き
  s.pad(0, TL.ERR.start, [261.6, 329.6, 392], 0.02);
  // 倍増（割り込みの間は鳴らさない）
  TL.ERR_T.forEach((t, n) => { if (TL.inCut(t)) return; s.ding(t, 440 * 2 ** (n / 12)); s.kick(t, 0.3); });
  // 不安の高まり（割り込みの間は切る）。音量は 5.0〜11.8秒で 0.04→0.13
  const f = t => 110 * 2 ** ((t - TL.ERR.start) / 3.5);
  const v = t => lerp(0.04, 0.13, clamp((t - TL.ERR.start) / (TL.STOP_AT - TL.ERR.start)));
  s.tone(TL.ERR.start, TL.CUT.from - TL.ERR.start, f, v);
  s.tone(TL.CUT.to, TL.STOP_AT - TL.CUT.to, f, v);
  // 割り込み
  s.pop(TL.CUT.from);
  s.pad(TL.CUT.from, TL.CUT.to - TL.CUT.from, [523.3, 659.3, 784], 0.04);
  // 実話
  s.boom(TL.FLASH.at, 0.9);
  s.pad(TL.NOTES[0][1], TL.CALL.from - TL.NOTES[0][1], [110, 164.8], 0.04);
  // 着信
  for (const t of TL.RING_T) { s.bonk(t, 0.5); s.bonk(t + TL.RING_GAP, 0.5); }
  // 不通
  s.thud(TL.DEAD_AT);
  // 怒られない
  s.pop(TL.RELIEF_AT); s.jingle(TL.RELIEF_AT);
  // 温泉
  s.pad(TL.ENDING.at, TL.DUR - TL.ENDING.at, [523.3, 659.3, 784], 0.04);
  // 解決
  s.ding(TL.SOLVED_AT, TL.CHIME2.f[0]); s.ding(TL.SOLVED_AT + TL.CHIME2.gap, TL.CHIME2.f[1]);
  // また落ちた
  s.bonk(TL.AGAIN_AT, 0.4);
}
