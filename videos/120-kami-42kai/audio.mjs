// 120 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { lerp, sstep } from '../../lib/util.js';
import { DUR, F, CUT, Y, C, nSmooth } from './timeline.js';

export default function (s) {
  // 下敷き（月に届いたあとは無音）
  s.pad(0, F[42], [196, 246.9, 293.7], 0.02);
  // 折るたびにチーン（少しずつ上がる）
  for (let n = 1; n <= 42; n++) s.ding(F[n], 330 * 2 ** ((n - 1) / 24), n <= 13 ? 0.16 : 0.12);
  // 1〜6回：紙をめくる
  for (let n = 1; n <= 6; n++) s.swish(F[n] - 0.2, 0.35, 0.22);
  // 7回：力む → 跳び乗る
  s.tone(Y.strain, Y.jump - Y.strain, t => 70 + 6 * Math.sin(t * 75), t => 0.1 * sstep(Y.strain, Y.strain + 0.2, t), 4);
  for (const n of [7, 8, 9]) s.thud(F[n], 0.45);
  // 10回：2人で着地
  s.thud(F[10], 0.6); s.kick(F[10], 0.5);
  // 11〜13回：車
  s.tone(Y.car[0], Y.car[1] - Y.car[0], t => 55 + 25 * sstep(Y.car[0], Y.car[0] + 0.4, t), t => 0.06 * Math.sin(Math.PI * (t - Y.car[0]) / (Y.car[1] - Y.car[0])), 5);
  for (const n of [11, 12, 13]) { s.thud(F[n], 0.65); s.kick(F[n], 0.55); }
  // 14〜19回：重機
  s.tone(CUT.site, F[19] + 0.5 - CUT.site, t => 42 + 4 * Math.sin(t * 31), t => 0.06 * (1 - sstep(F[19], F[19] + 0.5, t)), 6);
  for (let n = 14; n <= 19; n++) { s.kick(F[n], 0.65); s.thud(F[n], 0.5); }
  // 20回：クレーン
  s.boom(F[20], 0.6);
  // 21〜27回：ヘリの列
  s.noise(CUT.sky, CUT.space - CUT.sky, 1, () => 0.08, x => 0.12 * (0.55 + 0.45 * Math.sin(x * 2 * Math.PI * 14)) * sstep(0, 0.2, x));
  for (let n = 21; n <= 27; n++) s.kick(F[n], 0.75);
  s.swish(F[27] - 0.3, 0.4, 0.8);
  // 28〜30回：ロケット
  s.noise(CUT.space, CUT.moon - CUT.space, 1, () => 0.05, x => 0.22 * sstep(0, 0.3, x) * (1 - sstep(CUT.moon - CUT.space - 0.2, CUT.moon - CUT.space, x)));
  s.boom(F[30], 0.8);
  // 31〜41回：伸びていく
  s.tone(F[30], CUT.moon - F[30], t => 90 * 2 ** ((nSmooth(t) - 30) / 6), t => 0.07 * sstep(F[30], F[31], t), 3);
  // 42回：こつん
  s.thud(F[42], 1.0); s.boom(F[42], 1.1);
  // 教室
  s.pad(CUT.cls, DUR - CUT.cls, [261.6, 329.6, 392], 0.018);
  for (let t = C.write[0]; t < C.write[1]; t += 0.11) s.noise(t, 0.08, 0.12, () => 0.5, x => Math.sin(Math.PI * x / 0.08));
  s.ding(CUT.close, 523.3, 0.12);
}
