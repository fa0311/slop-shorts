// 035 の音。映像と同じ timeline.js の時刻から作るので、音と動きがずれない。
import { DUR, T, NOTIFS, LATE, DISH_AT } from './timeline.js';

export default function (s) {
  // 店のざわめき（低くこもった雑音）を全編に薄く
  s.noise(0, DUR, 1, () => 0.05, () => 0.05);
  s.pop(0.1, 0.5);
  // 通知：チーンが9回、半音ずつ下がる（880Hz から）
  NOTIFS.forEach((n, i) => s.ding(n.at, 880 * 2 ** (-i / 12), 0.7));
  // 場面転換
  for (const t of [T.s3, T.s4, T.s5, T.s6]) s.swish(t, 0.4, 0.25);
  // 料理が置かれる
  DISH_AT.forEach(t => { s.pop(t + 0.3, 0.5); s.thud(t + 0.35, 0.3); });
  // ジョッキが並ぶ
  for (let i = 0; i < 10; i++) s.pop(T.jugs + 0.08 * i + 0.05, 0.3);
  // ひとりで乾杯：小さなチン
  s.ding(T.kanpai, 1320, 0.25);
  // 21:00 の通知：さらに下がる
  LATE.forEach((n, i) => s.ding(n.at, 880 * 2 ** (-(9 + i) / 12), 0.7));
  s.thud(T.stamp, 0.6);
  // ラストオーダー
  s.pop(T.lastOrder, 0.4); s.pop(T.karaage, 0.4);
  // 障子が開く音
  s.noise(T.shoji, 0.35, 0.5, () => 0.25, x => Math.sin(Math.PI * Math.min(1, x / 0.35)));
  s.thud(T.shoji + 0.32, 0.5);
  // カピバラの足音
  for (let t = T.capyIn; t < T.capyAt; t += 0.125) s.kick(t, 0.2);
  s.thud(T.capySit, 0.4);
  // 2人目：ピロリン
  s.jingle(T.count2, 0.9);
  // 乾杯
  s.ding(T.clink, 1568, 0.8); s.ding(T.clink + 0.02, 2093, 0.5);
  s.pad(T.clink, DUR - T.clink, [261.6, 329.6, 392], 0.04);
}
