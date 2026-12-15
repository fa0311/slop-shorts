// 018 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { lerp, clamp, sstep } from '../../lib/util.js';
import { DUR, F, CUT, STRAIN, nSmooth } from './timeline.js';

export default function (s) {
  // 下敷き
  s.pad(0, DUR, [196, 246.9, 293.7], 0.03);
  // 折るたびにチーン（1回ごとに半音上げる）
  for (let n = 1; n <= 42; n++) s.ding(F[n], 220 * 2 ** ((n - 1) / 12), n <= 7 ? 0.22 : 0.16);
  // 紙をめくる
  for (let n = 1; n <= 6; n++) s.swish(F[n] + 0.02, 0.45, 0.25);
  // 力む
  s.tone(STRAIN, CUT.room - STRAIN, t => 70 + 6 * Math.sin(t * 75), t => 0.12 * sstep(STRAIN, STRAIN + 0.2, t), 4);
  // 勝手に折れる
  s.bonk(CUT.room, 0.5);
  // 伸びる柱（回数に合わせて上がる）
  s.tone(CUT.room, CUT.solar - CUT.room, t => 60 * 2 ** (nSmooth(t) / 12), t => lerp(0.03, 0.09, clamp((t - CUT.room) / 8)) * (1 - sstep(CUT.solar - 0.2, CUT.solar, t)), 4);
  // 場面転換
  s.boom(CUT.city, 0.7); s.boom(CUT.earth, 0.7); s.boom(CUT.solar, 0.9); s.boom(CUT.cosmos, 1.1);
  // 月に刺さる
  s.thud(CUT.moon, 0.6); s.kick(CUT.moon, 0.5);
  // 数字が高速で回る
  s.tone(CUT.solar, CUT.cosmos - CUT.solar, t => 200 * 2 ** (3 * (t - CUT.solar) / (CUT.cosmos - CUT.solar)), t => 0.1 * sstep(CUT.solar, CUT.solar + 0.3, t), 3);
  for (let n = 43; n <= 102; n++) s.pop(F[n], 0.18);
  // 太陽
  s.boom(CUT.sun, 0.8);
  // 最後の宇宙
  s.pad(CUT.cosmos, DUR - CUT.cosmos, [130.8, 196, 261.6, 329.6], 0.03);
}
