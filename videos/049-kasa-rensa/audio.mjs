import { DUR, T, E } from './timeline.js';
export default function (s) {
  // 雨音（晴れるまで）
  s.noise(0, T.sun + 0.5, 1, () => 0.45, k => 0.16 * Math.min(1, k / 0.3) * (k < T.sun ? 1 : Math.max(0, 1 - (k - T.sun) / 0.5)));
  s.pad(0, T.sun, [196, 233.1, 293.7], 0.025);
  // 持っていくたびにポッ。30本目までは1本ずつ、そのあとは1秒に12回まで
  E.slice(0, 30).forEach((e, i) => s.pop(e, 0.5 + 0.2 * Math.min(1, i / 10)));
  for (let t = E[30]; t < T.n2000; t += 1 / 12) s.pop(t, 0.35);
  // 30本からの引きで上昇音
  s.tone(T.e5, T.n2000 - T.e5, t => 180 * 2 ** ((t - T.e5) / 3), t => 0.05 * Math.min(1, (t - T.e5) / 1.5), 4);
  s.ding(T.n2000, 880, 0.5);
  // 戻る
  s.swish(T.back, 0.6, 0.4);
  s.pop(T.e2001, 0.8);
  s.sadTrombone(T.aFlat, 0.5);
  // 晴れる
  s.jingle(T.hare, 0.6);
  s.pad(T.sun, DUR - T.sun, [261.6, 329.6, 392], 0.03);
}
