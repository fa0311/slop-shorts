// 029 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CAM, GOAL_T } = TL;

export default function (s) {
  // 題名
  s.ding(0.1, 523); s.kick(0.1, 0.4);
  // 店のざわめき（声があるので小さめ）。ゴールのあとは静かにする
  s.noise(0, CAM.quiet, 1, () => 0.05, x => 0.05 * (1 - Math.max(0, Math.min(1, (x - (CAM.quiet - 0.6)) / 0.6))));
  // 皿の大写し
  for (const t of TL.FOCUS) s.pop(t, 0.35);
  // 引きの絵
  s.swish(CAM.wide, 0.4);
  // 箸を伸ばしてゴッ
  for (const t of TL.GRAB) { s.swish(t - 0.25, 0.3); s.thud(t, 0.7); }
  // 残る1皿：小さい和音と、客の前を通るたびのチーン（半音ずつ上げる）
  s.pad(15.5, GOAL_T - 15.5, [220, 261.6, 329.6], 0.05);
  [...TL.KAPPA_PASS].sort((a, b) => a - b).forEach((t, i) => s.ding(t, 440 * 2 ** (i / 12), 0.12));
  // ゴール：ピロリンと拍手
  s.jingle(GOAL_T, 0.8);
  for (let t = GOAL_T; t < CAM.quiet - 0.3; t += 0.09) s.pop(t, 0.1);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text] of TL.VOICE) s.say(t, text, TL.VOICE_OPT);
  // ぶつっと終わる
  s.out.fill(0, Math.round(TL.DUR * 44100));
}
