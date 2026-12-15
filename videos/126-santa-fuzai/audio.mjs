// 106 の音。時刻はすべて timeline.js から読む。
import { DUR, T, VOICE } from './timeline.js';

// ピンポーン（高い音のあとに低い音）
const pinpon = (s, t) => { s.ding(t, 880, 0.55); s.ding(t + 0.32, 698, 0.6); };
// カタン（紙が投入口に落ちる）
const katan = (s, t) => { s.pop(t - 0.08, 0.5); s.thud(t, 0.55); };

export default function (s) {
  // 夜：静かな和音、風、そりの鈴
  s.pad(0, T.room, [196, 246.9, 293.7, 392], 0.05);
  s.noise(0, T.room, 1, () => 0.03, x => 0.05);
  for (let i = 0; i < 10; i++) s.ding(0.2 + i * 0.22, i % 2 ? 2637 : 2349, 0.12);
  // 屋根から飛び降りる
  s.swish(T.jump, 0.6, 0.4); s.thud(T.land, 0.8);
  for (let i = 0; i < 3; i++) s.kick(T.walk0 + 0.1 + i * 0.22, 0.25);
  pinpon(s, T.ping1); pinpon(s, T.ping2);
  // ため息
  s.noise(T.sigh, 0.8, 1, () => 0.12, x => 0.35 * Math.sin(Math.PI * Math.min(1, x / 0.8)));
  // 書く音
  s.noise(T.write0, T.write1 - T.write0, 1, () => 0.5, x => 0.12 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 6 * x)));
  katan(s, T.katan1);
  // 不在票に寄る
  s.ding(T.slip, 1047, 0.3);
  // 宅配ボックス
  s.swish(T.bike0, 0.6, 0.4);
  for (const t of [T.gan1, T.gan2]) { s.thud(t, 1.0); s.ding(t, 196, 0.5); s.ding(t, 311, 0.3); }
  katan(s, T.katan2);
  // 置き配OK
  s.thud(T.place1, 0.5); s.pop(T.thumb, 0.7); s.jingle(T.thumb + 0.1, 0.35);
  // 時間指定
  s.pop(T.watch0 + 0.3, 0.5);
  katan(s, T.katan3);
  // 朝：明るい和音と小鳥
  s.pad(T.room, T.day - T.room, [261.6, 329.6, 392, 523.3], 0.05);
  for (const t of [T.room + 0.2, T.room + 0.35, T.room + 1.4, T.room + 1.52]) s.ding(t, 3136, 0.12);
  s.swish(T.slipOut, 0.3, 0.25); s.pop(T.phoneOut + 0.3, 0.5);
  s.add(T.tap, 0.12, x => 0.3 * Math.sin(2 * Math.PI * 2400 * x));
  // 昼：軽い和音、台車の転がる音
  s.pad(T.day, DUR - T.day, [293.7, 370, 440, 587.3], 0.05);
  s.noise(T.day, T.arrive - T.day, 1, () => 0.05, x => 0.25);
  s.noise(T.leave, DUR - T.leave, 1, () => 0.05, x => 0.25 * Math.min(1, x / 0.3));
  pinpon(s, T.ping3);
  s.say(VOICE.t, VOICE.text, { voice: 'hau', v: 1.0 });
  s.swish(T.door0, 0.4, 0.4);
  s.pop(T.hanko, 0.8); s.kick(T.hanko, 0.5);
}
