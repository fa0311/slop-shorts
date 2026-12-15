// 023 の音。時刻は timeline.js から読む。
import { DUR, CUT, T, gridAt } from './timeline.js';
const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

export default function (s) {
  // 「ふぁ〜」：下がる持続音 0.9秒
  const fua = (t, v = 0.07, f0 = 330) => s.tone(t, 0.9, x => f0 * (1 - 0.48 * sm(t, t + 0.9, x)), x => v * Math.sin(Math.PI * sm(t, t + 0.9, x)), 4);
  // 下敷き
  s.pad(0, CUT.sleep, [196, 246.9, 293.7], 0.02);
  // 会議室
  [...T.table, T.presenter].forEach((t, i) => { fua(t, 0.08, 300 + 12 * i); s.pop(t, 0.35); });
  s.thud(T.drop + 0.3, 0.5);
  for (let k = 0; k < 2; k++) s.ding(T.camZoom + 0.1 + k * 0.33, 880, 0.06);
  // 場面転換
  for (const c of [CUT.online, CUT.city, CUT.earth, CUT.station]) s.swish(c - 0.1, 0.5, 0.25);
  // オンライン会議：枠ごとのポッ、代表のふぁ〜
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const t = gridAt(c, r); s.pop(t, 0.25); if ((r + c) % 3 === 0) fua(t, 0.05, 360 + 20 * (r + c)); }
  // 街：ざわめきと、波のふぁ〜
  s.noise(CUT.city, CUT.earth - CUT.city, 1, () => 0.08, x => 0.12 * (1 - 0.6 * sm(3.2, 4.0, x + CUT.city)));
  fua(T.screen, 0.1, 280);
  for (let k = 0; k < 9; k++) fua(T.crowd0 + k * 0.27, 0.05, 300 + 25 * k);
  // 地球：上がる波の音と81億
  s.noise(T.wave0, T.wave1 - T.wave0, 1, x => 0.03 + 0.2 * (x / 2.3), x => 0.25 * Math.sin(Math.PI * x / 2.3));
  s.tone(T.wave0, T.all - T.wave0, t => 160 * 2 ** ((t - T.wave0) / (T.all - T.wave0) * 2), t => 0.06 * sm(T.wave0, T.all, t), 3);
  s.boom(T.all, 0.9);
  // 宇宙
  s.pad(CUT.station, CUT.sleep - CUT.station, [130.8, 196, 261.6], 0.02);
  fua(T.astro, 0.09, 260);
  s.ding(17.4, 660, 0.12);
  // 寝ている会議室：寝息だけ
  s.noise(CUT.sleep, DUR - CUT.sleep, 1, () => 0.03, x => 0.06 * (0.5 + 0.5 * Math.sin(Math.PI * 2 * 0.35 * x)));
  s.ding(19.0, 523, 0.1);
  // 猫のあくび（高め）
  fua(T.cat, 0.09, 620);
  // 右端の1人：最後のあくびと「1」。音も 22.0秒で切れる
  fua(T.last, 0.1, 300); s.pop(T.last, 0.45);
}
