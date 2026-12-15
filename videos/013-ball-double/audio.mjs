// 013 の音。時刻は timeline.js から読む。
import * as TL from './timeline.js';
import { lerp, clamp } from '../../lib/util.js';

export default function (s) {
  // 1〜12回目：先頭が輪に当たる。チーン（ドレミソラを上へ）＋ポッ
  TL.HITS.forEach((t, i) => { s.ding(t, TL.noteHz(i + 1)); s.pop(t); });
  // 2.0〜9.6：ボールどうしの当たり。1秒に4回→15回、音量 0.05→0.2
  const a = TL.HITS[0], b = TL.BREAK, k = t => clamp((t - a) / (b - a));
  for (let t = a; t < b;) { s.pop(t, lerp(0.05, 0.2, k(t))); t += 1 / lerp(4, 15, k(t)); }
  // 9.6：輪が割れる
  s.boom(TL.BREAK);
  // 9.6〜13.6：降ってたまる。雑音（こもり 0.2、音量 0.1→0.3）＋ゴッ（0.15、1秒に8回）
  const rl = TL.GROWS.at(-1) - TL.BREAK;
  s.noise(TL.BREAK, rl, 1, () => 0.2, e => lerp(0.1, 0.3, clamp(e / rl)));
  for (let t = TL.BREAK; t < TL.BREAK + rl; t += 1 / 8) s.thud(t, 0.15);
  // 13〜20回目：チーン（0.15）
  TL.GROWS.forEach((t, i) => s.ding(t, TL.noteHz(TL.HITS.length + i + 1), 0.15));
  // 数字・丸札・見出しが山に当たる
  for (const t of TL.PANEL_HITS) s.thud(t, 0.5);
  // 15.5〜17.5：流れ落ちる
  const dl = TL.DRAIN_END - TL.FLOOR_OFF, dk = t => clamp((t - TL.FLOOR_OFF) / dl);
  s.swish(TL.FLOOR_OFF, 0.5, 0.6);
  s.tone(TL.FLOOR_OFF, dl, t => 440 * (55 / 440) ** dk(t), t => lerp(0.15, 0, dk(t)));
  s.noise(TL.FLOOR_OFF, dl, 1, () => 0.2, e => lerp(0.3, 0, clamp(e / dl)));
  // 赤いボールが跳ねて着く
  s.pop(TL.HOP.at, 0.3); s.pop(TL.HOP.land, 0.15);
  // 「1個」
  s.ding(TL.ONE.from, 261.6, 0.2);
}
