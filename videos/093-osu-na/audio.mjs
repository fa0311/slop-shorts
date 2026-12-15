// 093 の音。映像と同じ timeline.js の時刻から作る
import { lerp, clamp, TAU } from '../../lib/util.js';
import { DUR, T, P, R } from './timeline.js';

const SR = 44100;
export default function (s) {
  // 押す音「カチッ」
  const click = (t, v = 0.5) => {
    s.add(t, 0.05, x => v * (Math.sin(TAU * 3100 * x) * Math.exp(-x * 140) + 0.6 * Math.sin(TAU * 1250 * x) * Math.exp(-x * 90)));
    s.noise(t, 0.03, v * 0.8, () => 0.6, x => Math.exp(-x * 160));
  };
  // 1〜20回目：カチッ＋チーン（半音ずつ上がる）＋それぞれの音
  P.forEach((t, i) => { click(t); s.ding(t + 0.01, 330 * 2 ** (i / 12), 0.22); });
  s.pop(P[0], 0.7);                                            // 電球 ポッ
  s.swish(P[1], 0.5, 0.25); [0, 0.05, 0.1].forEach(d => s.pop(P[1] + d, 0.35)); // 紙吹雪
  [0, 0.06, 0.12, 0.18].forEach((d, i) => s.bonk(P[2] + d, 0.25 + 0.03 * i)); // 花
  [0, 0.08, 0.16, 0.24, 0.32].forEach(d => s.pop(P[3] + d, 0.4)); // 風船
  s.swish(P[4], 0.4, 0.35); s.jingle(P[4] + 0.3, 0.12);        // ミラーボール
  s.kick(P[5], 0.6);                                           // 床
  s.noise(P[6], T.stop - P[6], 1, () => 0.35, x => 0.07 * Math.min(1, x * 4)); // 滝（止まる直前まで）
  s.jingle(P[7], 0.18);                                        // 虹
  // 9〜20回目：花火（ドーン）、玉（ポポポ）、上がる音
  [8, 9, 10, 13, 15, 17, 19].forEach(i => { s.boom(P[i], 0.35); s.noise(P[i] + 0.15, 0.6, 0.25, () => 0.6, x => (Math.sin(x * 90) > 0.6 ? 1 : 0.1) * Math.exp(-x * 4)); });
  [11, 13, 14, 15, 16, 17, 18, 19].forEach(i => { for (let k = 0; k < 6; k++) s.pop(P[i] + 0.35 + k * 0.04, 0.18); });
  s.tone(P[7], T.stop - P[7], t => 110 * 4 ** clamp((t - P[7]) / (T.stop - P[7])), t => 0.08 * clamp((t - P[7]) / 0.5), 5);
  s.pad(P[3], T.stop - P[3], [262, 330, 392], 0.025);
  // 21回目：止まる（静かになる）。札が回る
  s.swish(T.flip, 0.45, 0.5); s.ding(T.flipEnd, 1046, 0.3); s.ding(T.flipEnd + 0.02, 1318, 0.2);
  // 連打：カチッ＋ドッ＋音が上がっていく。壁が倒れる
  R.slice(0, -1).forEach((t, i) => { const k = i / (R.length - 1); click(t, 0.4); s.kick(t, 0.5); s.ding(t, 220 * 2 ** (24 * k / 12), 0.12); });
  s.thud(T.wall, 0.4); s.boom(T.wallEnd, 0.9);
  s.tone(T.rapid, T.off - T.rapid, t => 82 * 8 ** clamp((t - T.rapid) / (T.off - T.rapid)), t => lerp(0.05, 0.12, clamp((t - T.rapid) / (T.off - T.rapid))), 6);
  s.noise(T.wallEnd, T.off - T.wallEnd, 1, () => 0.15, x => lerp(0.04, 0.12, clamp(x / (T.off - T.wallEnd))));
  // 最後の1回：カチッ。そのあと何も鳴らない
  for (let i = Math.round(T.off * SR); i < Math.round(T.glow * SR); i++) s.out[i] = 0;
  click(T.off, 0.7);
  // 0.8秒後：ボタンが赤く光る「ぽっ」と低いうなり
  s.pop(T.glow, 0.45);
  s.pad(T.glow, DUR - T.glow, [55, 110, 82.4], 0.05);
}
