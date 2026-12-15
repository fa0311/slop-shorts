import { T, DROPS, ACT_AT, CHECK, FLASHES, STAMPS } from './timeline.js';
export default function (s) {
  s.pad(0, T.home, [196, 246.9, 293.7], 0.025);
  // 残量が減る（半音ずつ下がる）
  DROPS.slice(0, 4).forEach(([t], i) => s.ding(t, 880 * 2 ** (-i / 12), 0.12));
  // 警告音（ピピピ）
  for (let i = 0; i < 3; i++) s.tone(T.one + 0.16 * i, 0.1, () => 1760, () => 0.12, 2);
  for (const a of ACT_AT) s.swish(a, 0.25, 0.3);
  for (const c of CHECK) s.bonk(c, 0.35);
  for (const f of FLASHES) s.pop(f, 0.25);
  s.boom(ACT_AT[4], 0.3); s.boom(T.season, 0.3);
  s.ding(STAMPS[1][0], 1046.5, 0.12);
  // カチッ、そして電源が落ちる
  s.kick(T.click, 0.5); s.pop(T.click, 0.4);
  s.tone(T.click + 0.05, 0.5, t => 440 * 2 ** (-2 * (t - T.click - 0.05) / 0.5), t => 0.12 * (1 - (t - T.click - 0.05) / 0.5), 3);
}
