// 039 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;
const TAU = Math.PI * 2;

export default function (s) {
  // プ〜ン（高い細い音。近づいたり離れたりする）
  const buzz = (t0, t1, v) => {
    let ph = 0;
    s.add(t0, t1 - t0, x => {
      const f = 620 + 35 * Math.sin(TAU * 6 * x) + 70 * Math.sin(TAU * 0.8 * x);
      ph += TAU * f / 44100;
      const env = Math.min(1, x / 0.25) * Math.min(1, (t1 - t0 - x) / 0.25) * (0.6 + 0.4 * Math.sin(TAU * 0.7 * x));
      return v * env * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph));
    });
  };
  buzz(T.buzz1, T.buzz1End, 0.06);
  buzz(T.buzz2, T.buzz2End, 0.05);
  // 作戦室の低い音（声があるので小さく）
  for (const [a, b] of [[T.ops, T.runway], [T.gasp, T.bed2], [T.flat, T.face]]) s.tone(a, b - a, () => 55, t => 0.03 * Math.min(1, (t - a) / 0.3) * Math.min(1, (b - t) / 0.2), 4);
  // 投入戦力が増える
  TL.FORCE.slice(1).forEach(([t], i) => s.ding(t, 440 * 2 ** (i * 2 / 12), 0.22));
  // 場面の切り替わり
  for (const c of TL.CUTS) if (c !== T.open) s.swish(c - 0.05, 0.12, 0.2);
  // レーダーのピッ
  for (const b of T.beeps) s.add(b, 0.12, x => 0.12 * Math.sin(TAU * 1200 * x) * (1 - x / 0.12));
  // 戦闘機の轟音
  s.noise(T.runway, T.space - T.runway, 1, () => 0.04, x => 0.25 * Math.min(1, x / 0.4) * Math.min(1, (T.space - T.runway - x) / 0.2));
  s.boom(T.jets[0], 0.45);
  for (const j of T.jets) s.tone(j, T.space - j, t => 90 + 40 * (t - j), t => 0.04 * Math.min(1, (t - j) / 0.3) * Math.min(1, (T.space - t) / 0.2), 6);
  // 衛星が向きを変える
  s.tone(T.turn, T.turnEnd - T.turn, t => 300 + 200 * (t - T.turn) / (T.turnEnd - T.turn), () => 0.03, 3);
  // 拡大
  for (const t of [13.6, T.roofGone, T.roofGoneEnd, T.nearHead]) s.swish(t, 0.2, 0.25);
  // 息をのむ（上がる音）
  s.tone(T.gasp, T.clap - T.gasp, t => 110 + 110 * (t - T.gasp) / (T.clap - T.gasp), t => 0.035 * Math.min(1, (t - T.gasp) / 0.3), 5);
  // パン！
  s.boom(T.clap, 0.5); s.thud(T.clap, 0.9); s.noise(T.clap, 0.08, 0.9, () => 0.6, x => Math.exp(-x * 50));
  // 手を開く
  s.swish(T.openHands, 0.12, 0.3);
  // 赤いぷっくり
  s.pop(T.bump, 0.55);
  // 読み上げ（VOICEVOX:春日部つむぎ、VOICEVOX:ずんだもん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
}
