// 010 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { lerp, clamp } from '../../lib/util.js';
import { DUR, COUNT, T } from './timeline.js';

export default function (s) {
  // 秒読み：チーン（880Hz）
  for (const c of COUNT) s.ding(c, 880, 0.25);
  // 緊張の下敷き（0〜11.6秒）。9.2〜10.9秒は止める
  const chord = [55, 82.4, 110];
  s.pad(0, T.hold, chord, 0.1);
  s.pad(T.resume, T.launch - T.resume, chord, 0.1);
  // 電熱線のうなり（4.2〜11.6秒）：120→240Hz、音量 0.03→0.12。9.2〜10.9秒は止める
  const hk = t => clamp((t - T.pad1) / (T.launch - T.pad1));
  s.tone(T.pad1, T.launch - T.pad1, t => 120 * 2 ** hk(t), t => (t >= T.hold && t < T.resume ? 0 : lerp(0.03, 0.12, hk(t))));
  // 整備塔
  s.thud(T.towerFrom);
  // 待って：ボヨン＋警告（440Hz、1秒に3回）
  s.bonk(T.hold);
  for (let t = T.hold; t < T.launch - 1e-6; t += 1 / 3) s.ding(t, 440, 0.15);
  // レバーと打ち上げ
  s.thud(T.launch); s.boom(T.launch);
  // 上昇（11.6〜13.6秒）：雑音 0.4→0.1 と持続音 110→880Hz、0.2→0
  const up = T.top - T.launch;
  s.noise(T.launch, up, 1, () => 0.05, x => lerp(0.4, 0.1, clamp(x / up)));
  s.tone(T.launch, up, t => 110 * 8 ** clamp((t - T.launch) / up), t => lerp(0.2, 0, clamp((t - T.launch) / up)));
  // 最高点、着地
  s.jingle(T.top);
  s.thud(T.land, 0.3);
  // 歓声：ピロリン、拍手（ポッを1秒に10回）、和音
  s.jingle(T.k3);
  for (let i = 0; T.k3 + i / 10 < T.end; i++) s.pop(T.k3 + i / 10, 0.12);
  s.pad(T.k3, T.end - T.k3, [262, 330, 392, 523], 0.12);
  void DUR;
}
