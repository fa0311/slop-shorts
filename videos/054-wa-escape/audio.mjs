// 054 の音。時刻は timeline.js、輪に当たる時刻・外へ出る時刻は sim.js の物理（映像と同じ計算）から得る。
import { sstep } from '../../lib/util.js';
import * as TL from './timeline.js';
import { simulate } from './sim.js';

const TAU = Math.PI * 2;
// 木琴：低い音ほど少し長く残る
const xylo = (s, t, f, v) => s.add(t, 0.4, x => v * (Math.sin(TAU * f * x) + 0.35 * Math.sin(TAU * 3.93 * f * x) * Math.exp(-x * 45)) * Math.exp(-x * (8 + f / 120)));
// 音の高さ：当たった角度（画面での向き）を、ド・レ・ミ・ソ・ラの2オクターブに割り当てる
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const pitch = th => 523.25 * 2 ** (PENTA[Math.floor(((th + Math.PI) / TAU) * PENTA.length) % PENTA.length] / 12);
const dense = (list, i, w) => { let k = 0; for (let j = i - 1; j >= 0 && list[i][0] - list[j][0] < w; j--) k++; for (let j = i + 1; j < list.length && list[j][0] - list[i][0] < w; j++) k++; return k; };

export default function (s) {
  const sim = simulate();
  // 輪の内側に当たるたびに木琴。重なったら1つずつは小さく
  sim.hits.forEach(([t, th], i) => { const k = dense(sim.hits, i, 0.06); xylo(s, t, pitch(th), 0.2 / Math.sqrt(1 + k / 2)); });
  // 外へ出た：ポン＋高いチーン
  sim.escapes.forEach(([t], i) => { const k = dense(sim.escapes, i, 0.1); s.pop(t, 0.3 / Math.sqrt(1 + k)); if (k < 3) s.ding(t + 0.02, 1568, 0.08); });
  // 輪がふるえる（ゴゴゴ）
  s.noise(TL.SHAKE.from, TL.RELEASE - TL.SHAKE.from, 1, () => 0.03, e => 0.5 * sstep(0, TL.SHAKE.to - TL.SHAKE.from, e) * (0.7 + 0.3 * Math.sin(e * TAU * TL.SHAKE.hz)));
  // 足が生える・よいしょ・置いていく
  s.bonk(TL.LEGS_AT, 0.45); s.pop(TL.LEGS_AT + 0.12, 0.3);
  s.swish(TL.STAND.from, 0.4, 0.3);
  // 歩く足音
  for (let i = 1; i <= TL.WALK.steps; i++) s.kick(TL.WALK.from + (TL.WALK.to - TL.WALK.from) * i / TL.WALK.steps, 0.25);
  // ボールが床に落ちて転がる
  sim.floorHits.forEach(([t, vn], i) => { const k = dense(sim.floorHits, i, 0.05); s.thud(t, Math.min(0.25, vn / 4000) / Math.sqrt(1 + k)); });
  // 大きい輪：足音、跳ぶ、カチッ
  for (let i = 1; i <= TL.BIG_WALK.steps; i++) s.kick(TL.BIG_WALK.from + (TL.BIG_WALK.to - TL.BIG_WALK.from) * i / TL.BIG_WALK.steps, 0.35);
  s.swish(TL.BIG_JUMP.from, 0.5, 0.35);
  for (const dt of [0, 0.035]) s.add(TL.CLICK_AT + dt, 0.06, x => 0.5 * Math.sin(TAU * 2600 * x) * Math.exp(-x * 110));
  s.kick(TL.CLICK_AT, 0.4);
}
