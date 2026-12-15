// 042 の音。映像と同じ timeline.js の時刻から作る。
import * as TL from './timeline.js';
const { T, DUR } = TL;

export default function (s) {
  s.pad(0, T.age0, [196, 246.9, 293.7], 0.02);
  // キーを打つ：カタッ
  const clack = (t, v = 0.5) => s.add(t, 0.05, x => v * (Math.sin(2 * Math.PI * 1500 * x) * 0.5 + Math.sin(2 * Math.PI * 2900 * x) * 0.3) * Math.exp(-x * 90));
  for (const [t] of TL.KEYS) clack(t);
  // 30年のあいだの打鍵（1秒に6回）
  for (let t = T.age0; t < T.age1; t += 1 / 6) clack(t, 0.25);
  // 自動で出る git commit
  for (let i = 0; i < TL.GIT.length; i++) clack(T.git0 + i * (T.git1 - T.git0) / TL.GIT.length, 0.3);
  // 失敗：低いブッ
  for (const t of TL.FAILS) s.add(t, 0.28, x => 0.35 * Math.sign(Math.sin(2 * Math.PI * 92 * x)) * Math.min(1, x * 200) * Math.min(1, (0.28 - x) * 40));
  // 数字が変わる
  TL.ELAPSED.forEach(([t], i) => s.ding(t, 440 * 2 ** (i / 12), 0.25));
  // 本のページ
  s.swish(T.book0, 0.3, 0.3); s.swish(T.flip1, 0.25, 0.25); s.swish(T.flip2, 0.25, 0.25);
  // 電源
  s.pop(T.off, 0.5); s.tone(T.off, 0.35, t => 900 - 2000 * (t - T.off), t => 0.06 * (1 - (t - T.off) / 0.35), 3);
  s.pop(T.on, 0.5);
  // 投げる
  s.swish(T.lift0, 0.3, 0.4); s.swish(T.release, 0.6, 0.6); s.thud(T.land, 0.5); s.boom(T.land + 0.05, 0.25);
  s.boom(T.newpc, 0.4);
  // 年を取る
  s.tone(T.age0, T.age1 - T.age0, t => 160 + 220 * (t - T.age0) / (T.age1 - T.age0), () => 0.05, 4);
  s.ding(T.age1, 880, 0.3);
  // :q! と Enter
  s.thud(T.enter, 0.5);
  s.jingle(T.shell + 0.05, 0.35);
  s.sadTrombone(T.dead + 0.1, 0.35);
}
