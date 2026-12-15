// 059 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { CUT, DUR } = TL;

export default function (s) {
  s.pad(0, DUR, [196, 246.9, 293.7], 0.025);
  // ① 費用の1円玉
  TL.COST.forEach((t, i) => { s.pop(t, 0.5); s.ding(t + 0.02, 2300 + i * 150, 0.18); });
  // 場面転換
  for (const t of TL.FLASHES) s.swish(t, 0.3);
  // ② はかり
  s.ding(TL.SCALE.land, 2600, 0.2); s.thud(TL.SCALE.land, 0.15);
  s.ding(TL.SCALE.settle, 1320, 0.2); s.ding(TL.SCALE.settle + 0.12, 1320, 0.2);
  // ③ 水：ちゃぷ、つついて沈む
  const W = TL.WATER;
  s.add(W.down1, 0.25, x => 0.25 * Math.sin(2 * Math.PI * (600 + 900 * x) * x) * Math.exp(-x * 18));
  s.pop(W.poke1, 0.5);
  s.noise(W.poke1, 0.6, 0.25, x => 0.25 - 0.3 * x, x => Math.min(1, x / 0.03) * Math.exp(-x * 5));
  // ④ じゃらじゃら、止める
  const R = TL.REGI;
  for (let i = 0, t = R.pour0 + 0.2; t < R.pour1; t += 0.03, i++) s.ding(t, 2200 + ((i * 337) % 800), 0.05);
  s.bonk(R.stop0, 0.45);
  // ⑤ 塔が伸びる
  const P = TL.TOWER;
  s.tone(CUT.s5, P.end - CUT.s5 + 0.3, t => 120 * Math.exp(0.65 * Math.min(t - CUT.s5, P.end - CUT.s5)), t => 0.12 * Math.min(1, (t - CUT.s5) / 0.2) * Math.min(1, (P.end + 0.3 - t) / 0.3), 4);
  const tCeil = CUT.s5 + Math.log(P.ceil / P.H0) / P.K, tCloud = CUT.s5 + Math.log(P.cloud / P.H0) / P.K;
  s.boom(tCeil, 0.35); s.thud(tCeil, 0.4); s.swish(tCloud, 0.4, 0.4);
  // ⑥ 落ちて、回って、止まる
  const S = TL.SPIN;
  s.thud(S.land, 0.4); s.ding(S.land, 2500, 0.15);
  // 首振りが π 進むごとにカチ
  for (let k = 1; ; k++) {
    let lo = S.land, hi = S.stop;
    if (TL.spinPsi(hi - 0.001) < k * Math.PI) break;
    for (let j = 0; j < 30; j++) { const m = (lo + hi) / 2; if (TL.spinPsi(m) < k * Math.PI) lo = m; else hi = m; }
    s.ding(hi, 2800, 0.05);
  }
  s.thud(S.stop, 0.45); s.ding(S.stop + 0.01, 2400, 0.15);
  s.jingle(S.stop + 0.4, 0.2);
  // 読み上げ（VOICEVOX:ずんだもん）
  for (const [t, text] of TL.VOICE) s.say(t, text, { speed: TL.VOICE_SPEED });
}
