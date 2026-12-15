import { DUR, CYCLES, T, CLAP_LEN, BOSS_HZ } from './timeline.js';
import { rng } from '../../lib/util.js';

export default function (s) {
  s.pad(0, T.night, [196, 246.9, 293.7], 0.018);
  s.pad(T.night + 0.3, DUR - T.night - 0.3, [130.8, 164.8, 196], 0.02);

  // 拍手：短い雑音の粒をばらばらの時刻に置く
  const r = rng(104);
  const clap = (t0, len, n, v) => {
    for (let i = 0; i < n; i++) {
      const t = t0 + r() * len;
      s.noise(t, 0.05, v * (0.6 + 0.4 * r()), () => 0.45 + 0.2 * r(), x => Math.exp(-x * 70));
    }
  };
  // しゃべる（小さな pop を 0.12秒おき）
  const talk = (a, b, v = 0.06) => { for (let t = a; t < b - 0.05; t += 0.12) s.pop(t, v); };

  CYCLES.forEach((c, i) => {
    talk(c.talk[0], c.talk[1]);
    s.pop(c.aha[0], 0.4);
    s.ding(c.green, [880, 988, 1175][i], 0.22);
    // 足音（脚1往復で2歩）
    const hz = BOSS_HZ[i];
    for (let t = c.walk[0]; t < c.walk[1]; t += 0.5 / hz) s.thud(t, 0.12);
    for (let t = c.leave[0]; t < c.leave[1]; t += 0.5 / (hz * 1.3)) s.thud(t, 0.1);
    s.thud(c.place, 0.35);
    clap(c.place + 0.1, CLAP_LEN[i], 26 + 8 * i, 0.35);
    if (c.rank === 'bucho') s.boom(c.place - 0.05, 0.35);
  });

  s.swish(T.cto - 0.15, 0.4, 0.25);
  s.jingle(T.cto + 0.1, 0.2);
  clap(T.cto + 0.1, CLAP_LEN[3], 70, 0.4);

  s.swish(T.queue - 0.15, 0.35, 0.25);
  talk(T.qTalk[0], T.qTalk[1]);
  s.pop(T.qAha[0], 0.4);
  s.ding(T.qAha[0] + 0.1, 1318, 0.18);
  for (let t = T.qLeave[0]; t < T.qLeave[1]; t += 0.28) s.thud(t, 0.08);

  talk(T.nightBubble[0], T.nightBubble[0] + 1.2, 0.04);
}
