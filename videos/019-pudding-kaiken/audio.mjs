// 019 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T } = TL;

export default function (s) {
  // 会場のざわめき（声があるので小さく）
  s.noise(0, T.headerEnd, 0.04, () => 0.08, () => 1);
  // シャッター音：フラッシュの表の各時刻
  for (const [t] of TL.FLASHES) s.noise(t, 0.05, 0.22, () => 0.6, x => Math.exp(-x * 80));
  s.boom(T.open, 0.5);
  s.swish(T.bow, 0.5);
  s.pop(TL.STAMPS[0][0]);
  s.ding(T.telop, 523, 0.4);
  s.swish(T.turn, 0.5);
  for (let i = 0; T.runFrom + i / 6 < T.runTo; i++) s.kick(T.runFrom + i / 6, 0.35);
  s.boom(T.cups, 0.3);
  // 読み上げ（VOICEVOX:ずんだもん、VOICEVOX:四国めたん）
  for (const [t, text, o] of TL.VOICE) s.say(t, text, o);
}
