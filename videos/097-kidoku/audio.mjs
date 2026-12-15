// 097 の音。時刻はすべて timeline.js から読む。
import * as TL from './timeline.js';
const { T, DUR } = TL;

// ドクン：低い打撃を2つ（ドッ・クン）
const beat = (s, t, v) => {
  for (const [dt, f, k] of [[0, 62, 1], [0.13, 52, 0.6]]) s.add(t + dt, 0.18, x => v * k * Math.sin(2 * Math.PI * f * x * (1 - x * 1.2)) * Math.exp(-x * 22) * Math.min(1, x / 0.004));
};

export default function (s) {
  const talking = t => TL.VOICE.some(([a, , , , d]) => t >= a && t < a + d);
  const half = t => (talking(t) ? 0.5 : 1);
  // 中継の場内のざわめき。長い「…」に入ったら消える
  s.noise(0, T.dots3 + 0.3, 1, () => 0.07, x => 0.06 * half(x) * Math.min(1, x / 0.5) * (1 - Math.max(0, x - T.dots3) / 0.3));
  // 番組の始まり
  s.ding(0.15, 880, 0.25); s.ding(0.35, 1175, 0.25);
  // 既読：ポッ、場内がわく
  s.pop(T.read, 0.5); s.ding(T.read + 0.02, 1320, 0.2);
  s.noise(T.read, 1.4, 1, () => 0.12, x => 0.2 * Math.sin(Math.PI * x / 1.4));
  // 「…」が出る・消える
  TL.DOTS_IN.forEach((t, i) => { s.pop(t, 0.45); if (i === 0) { s.boom(t, 0.35); s.noise(t, 1.2, 1, () => 0.14, x => 0.25 * Math.sin(Math.PI * x / 1.2)); } });
  TL.DOTS_OUT.slice(0, 3).forEach(t => s.swish(t, 0.3, 0.25));
  // 心拍：長い「…」の間だけ大きく
  for (const [b, a] of TL.BEATS) {
    if (b < 0) continue;
    const v = b >= T.dots3 && b < T.reply ? 0.75 : b >= T.reply ? 0.5 : 0.28 * half(b);
    beat(s, b, v * Math.min(a, 1.4));
  }
  // 返信が届く
  s.ding(T.reply, 1046, 0.35); s.ding(T.reply + 0.12, 1568, 0.35);
  // 心電図の「ピー」
  s.add(T.flat, DUR - T.flat, x => 0.1 * Math.sin(2 * Math.PI * 1000 * x) * Math.min(1, x / 0.02));
  // 実況（VOICEVOX:四国めたん）と解説（VOICEVOX:春日部つむぎ）
  for (const [t, who, text, read] of TL.VOICE) s.say(t, read ?? text.replace(/<br>/g, ''), TL.VOICE_OPT[who]);
}
