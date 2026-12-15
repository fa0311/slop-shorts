// 102 の音。映像と同じ timeline.js の時刻から作る
import * as TL from './timeline.js';
const { R, CUT, DUR, sstep } = { ...TL, sstep: (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); } };
const TAU = Math.PI * 2;

export default function (s) {
  // ピピピ（目覚まし）。n が大きいほど大きく
  const beep = (t0, dur, n) => {
    const v = Math.min(0.16, 0.05 + 0.009 * n), f = 2100;
    s.add(t0, dur, x => v * Math.sign(Math.sin(TAU * f * x)) * 0.5 * (((x / 0.075) | 0) % 2 === 0 ? 1 : 0) * (((x / 0.45) % 1) < 0.62 ? 1 : 0));
  };
  beep(TL.R0, TL.H0 - TL.R0, 0); s.thud(TL.H0, 0.5);
  for (let n = 1; n <= 30; n++) {
    const r0 = R[n - 1];
    if (n <= TL.ROOM_N) { const h = TL.slapT(n); beep(r0, h - r0, n); s.thud(h, 0.5); s.kick(h, 0.25); }
    else if (n < 30) beep(r0, Math.min(0.3, R[n] - r0 - 0.03), n);
    // 丸札が変わる音（半音ずつ上がる）
    s.ding(r0, 330 * 2 ** ((n - 1) / 12), 0.1);
  }
  // 段ごとの効果音：だんだん大きく、低く
  TL.STEPS.forEach(([n, ], i) => {
    if (n === 30) return;
    const t = TL.stepT(n), f = 150 * 0.78 ** i, v = 0.35 + 0.1 * i;
    s.add(t, 1.3, x => v * Math.sin(TAU * (f * x + f * 0.6 / 6 * (1 - Math.exp(-6 * x)))) * Math.exp(-x * 2.8));
    s.noise(t, 0.8, 0.3 + 0.12 * i, () => 0.3 - 0.035 * i, x => Math.exp(-x * 5));
  });
  // 猫、家族の足音、窓ガラス
  s.swish(TL.stepT(3) + 0.5, 0.4, 0.25);
  for (let k = 0; k < 6; k++) s.kick(TL.stepT(6) + 0.04 + k * 0.06, 0.2);
  s.noise(TL.stepT(9), 0.9, 0.5, () => 0.6, x => Math.exp(-x * 4));
  for (let k = 0; k < 10; k++) s.ding(TL.stepT(9) + 0.05 + k * 0.07, 2400 + 500 * Math.sin(k * 3.1), 0.05);
  // 地鳴り（町から先、だんだん大きく）
  s.tone(CUT.town, CUT.end - CUT.town, t => 50 - 12 * sstep(CUT.town, CUT.end, t), t => 0.03 + 0.09 * sstep(CUT.town, CUT.end, t), 5);
  s.noise(CUT.town, CUT.end - CUT.town, 1, () => 0.05, x => 0.1 + 0.3 * sstep(0, CUT.end - CUT.town, x));
  // 30回目：目覚ましが限界まで上がって、ぽん。そのあと無音
  beep(CUT.end, CUT.pop - CUT.end, 30);
  s.tone(CUT.end, CUT.pop - CUT.end, t => 300 * 2 ** (2.5 * (t - CUT.end) / (CUT.pop - CUT.end)), t => 0.03 + 0.08 * sstep(CUT.end, CUT.pop, t), 3);
  s.pop(CUT.pop, 0.6); s.thud(CUT.pop + 0.02, 0.25);
  // 落ち
  s.swish(CUT.reveal + 0.05, 0.25, 0.9);
  s.pad(CUT.reveal + 0.1, DUR - CUT.reveal - 0.1, [196, 246.9, 293.7], 0.018);
  s.pop(CUT.open, 0.5); s.jingle(CUT.sit + 0.1, 0.16);
}
