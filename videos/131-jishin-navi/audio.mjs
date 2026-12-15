// 111 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { DUR, CUT, DRIVE } = TL;

export default function (s) {
  // エンジン（声があるので小さく）
  s.tone(0, CUT.field, () => 62, t => (t < DRIVE.stop ? 0.05 : 0.035), 4);
  s.ding(0.1, 880, 0.3);
  // 案内の「ポーン」とせりふ
  for (const [at, , , say] of TL.LINES) { s.ding(at - 0.28, 1175, 0.16); s.say(at, say, TL.VOICE); }
  // 曲がる、止まる
  s.swish(DRIVE.arc1, 0.2, 0.5); s.swish(DRIVE.uturn, 0.2, 0.6); s.swish(DRIVE.arc2, 0.2, 0.5);
  s.thud(DRIVE.stop - 0.1, 0.25);
  // クラクション「プッ」
  for (const h of TL.HONK) s.add(h, 0.22, x => 0.22 * Math.min(1, x / 0.01) * Math.min(1, (0.22 - x) / 0.03) * (Math.sign(Math.sin(2 * Math.PI * 415 * x)) * 0.5 + Math.sign(Math.sin(2 * Math.PI * 523 * x)) * 0.5));
  // 場面転換
  for (const f of TL.FLASHES) s.swish(f - 0.1, 0.32, 0.3);
  // 走る風、波、吹雪
  s.noise(CUT.field, CUT.beach - CUT.field, 1, () => 0.05, x => 0.06 * Math.min(1, x / 0.3));
  s.noise(CUT.beach, CUT.snow - CUT.beach, 1, () => 0.08, x => 0.05 + 0.04 * (0.5 + 0.5 * Math.sin(x * 1.4)));
  s.noise(CUT.snow, CUT.inside - CUT.snow, 1, () => 0.12, x => 0.08 + 0.03 * Math.sin(x * 2.3));
  s.noise(CUT.inside, DUR - CUT.inside, 1, () => 0.04, () => 0.04);
  // スマホの画面がつく、カーナビが消える
  s.pop(TL.PHONE.on, 0.5);
  s.tone(TL.NAV_OFF[0], 0.5, t => 520 - 700 * (t - TL.NAV_OFF[0]), t => 0.08 * (1 - (t - TL.NAV_OFF[0]) / 0.5), 2);
}
