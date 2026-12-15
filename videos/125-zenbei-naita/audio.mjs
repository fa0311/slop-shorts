// 105 の音。時刻はすべて timeline.js から読む。
import { DUR, CUT, CRY, COUNT, FLOW_GROW, POUR, POOL_STAMP, VOICE, WAILS, SPEED, CUP_FILL } from './timeline.js';

export default function (s) {
  // 場面1：ポスター
  s.boom(0.05, 0.5);
  s.pad(0, CUT.map, [110, 164.8, 220], 0.03);
  // 場面2：地図。泣き声を重ねる
  s.swish(CUT.map, 0.4);
  s.pop(3.4, 0.5);
  s.noise(CRY, CUT.close - CRY, 0.12, () => 0.15, x => Math.min(1, x * 2));
  for (const [t, voice, pitch] of WAILS) s.say(t, 'うえーーーーん', { voice, pitch, speed: 0.85, v: 0.28 });
  // 場面3：カップに落ちる涙
  s.swish(CUT.close, 0.35);
  for (let t = CUT.close + 0.6; t < CUT.flow - 0.1; t += 0.28) s.add(t, 0.08, x => 0.12 * Math.sin(2 * Math.PI * (900 + 1800 * x) * x) * Math.exp(-x * 40));
  s.ding(CUP_FILL[1], 880, 0.35);
  // 場面4：集まる。音が上がっていく
  s.swish(CUT.flow, 0.35);
  s.noise(FLOW_GROW[0], CUT.hype - FLOW_GROW[0], 1, x => 0.08 + 0.05 * x, x => Math.min(0.12, 0.03 + 0.03 * x));
  s.tone(FLOW_GROW[0], CUT.hype - FLOW_GROW[0], t => 180 * 2 ** ((t - FLOW_GROW[0]) / 1.4), t => 0.05 + 0.03 * (t - FLOW_GROW[0]) / 3.8, 4);
  COUNT.forEach(([t], i) => { s.pop(t, 0.5); s.ding(t, 440 * 2 ** (i * 4 / 12), 0.5); });
  // 場面5：あおり。低い音
  s.boom(CUT.hype, 0.9);
  s.noise(CUT.hype, CUT.pool - CUT.hype, 1, () => 0.025, x => 0.25 * Math.min(1, x * 3));
  s.pad(CUT.hype, CUT.pool - CUT.hype, [55, 58.3, 82.4], 0.06);
  // 場面6：プール。注ぐ水、止まってちょろちょろ
  s.jingle(CUT.pool, 0.25);
  s.noise(POUR[0], POUR[1] - POUR[0], 1, () => 0.35, x => 0.16 * Math.min(1, x * 4));
  s.noise(POUR[1], CUT.poster - POUR[1], 1, () => 0.5, x => 0.03 * (0.6 + 0.4 * Math.sin(x * 23)) * (0.7 + 0.3 * Math.sin(x * 7)));
  s.pop(POOL_STAMP, 0.4);
  // 場面7：セミの声（ミーン、ミンミン）
  for (let k = 0; k < 1; k++) {
    const t0 = CUT.kid + 0.05;
    s.add(t0, 1.2, x => 0.05 * Math.min(1, x * 6) * Math.min(1, (1.2 - x) * 5) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 38 * x)) * Math.sin(2 * Math.PI * (4200 + 300 * Math.sin(2 * Math.PI * 2 * x)) * x));
  }
  for (let k = 0; k < 3; k++) {
    const t0 = CUT.kid + 1.3 + k * 0.5;
    s.add(t0, 0.45, x => 0.09 * Math.min(1, x * 8) * Math.min(1, (0.45 - x) * 8) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 40 * x)) * Math.sin(2 * Math.PI * (4400 - 500 * x) * x));
  }
  // 場面8：ポスター
  s.pop(CUT.poster, 0.4);
  s.pad(CUT.poster, DUR - CUT.poster, [110, 164.8, 220], 0.025);
  // 読み上げ
  for (const [t, text] of VOICE) s.say(t, text, { speed: SPEED });
}
