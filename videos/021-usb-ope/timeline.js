// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
import { rng } from '../../lib/util.js';

export const FPS = 30, DUR = 22.4;
export const T = {
  title: 1.8, header: 1.5, headerEnd: 22.3,
  open: 1.8,                       // 手術室（白フラッシュ）
  hand: 3.2, handEnd: 4.0,         // 助手が USB を手渡す
  wipe: 4.7, wipeEnd: 5.9,         // 額をふく
  hit1: 8.0,                       // 1回目：当たる
  flip1: 9.7, flip1End: 11.1,      // 1回目のひっくり返し
  hit2: 12.4,                      // 2回目：当たる
  flip2: 15.4, flip2End: 16.9,     // 2回目のひっくり返し
  slide: 18.0, inserted: 18.3,     // 3回目：すっと入る
  up: 19.1, upEnd: 19.6,           // 上を向いて目を閉じる、無影灯が明るくなる
  notify: 20.7,                    // 通知
  flat: 21.2,                      // 心電図が一直線
  cut: 22.3,                       // ぶつっと終わる
};

// カメラの割り付け。[開始, 終了, 種類]
export const SHOTS = [
  [0, 1.8, 'title'],
  [1.8, 3.2, 'wide'],
  [3.2, 6.0, 'pair'],
  [6.0, 8.3, 'insert'],
  [8.3, 9.4, 'face'],
  [9.4, 11.4, 'flip'],
  [11.4, 12.8, 'insert'],
  [12.8, 15.2, 'pair2'],
  [15.2, 17.3, 'flip'],
  [17.3, 18.7, 'insert'],
  [18.7, 20.4, 'up'],
  [20.4, 22.4, 'screen'],
];

// USB の先端が差し込み口からどれだけ手前にあるか（正＝手前、負＝中に入った）。[時刻, 距離]。間は sstep でつなぐ
export const TIP = [
  [6.0, 0.42], [8.0, 0.0], [8.12, 0.035], [9.7, 0.38],       // 1回目：ゆっくり近づいて当たり、はね返る
  [11.1, 0.38], [11.5, 0.34], [12.4, 0.0], [12.52, 0.04], [15.4, 0.38], // 2回目
  [16.9, 0.38], [17.4, 0.34], [18.0, 0.0], [18.3, -0.17],    // 3回目：すっと入る
];
// 端子の向き（回転の角度）。0 と 2π は同じ向き
export const ROLL = [[T.flip1, 0], [T.flip1End, Math.PI], [T.flip2, Math.PI], [T.flip2End, 2 * Math.PI]];

// 吹き出し。[開始, 終了, 文言]
export const DOC = [
  [2.4, 3.6, 'USB'],
  [4.4, 5.5, '汗'],
  [8.4, 9.4, '…裏だ'],
  [14.4, 15.2, 'ばかな…'],
  [18.8, 20.2, '…刺さった'],
];
export const AST = [[12.9, 14.3, '先生、また裏です！']];
export const STAMPS = [[16.2, '最初と同じ向き', 1.4]];
export const NOTICE = 'このデバイスは認識できません';

// 読み上げ。[時刻, 文, 設定]
const DR = { voice: 'zundamon', pitch: -0.08, speed: 1.2 }, AS = { voice: 'metan', speed: 1.3 };
export const VOICE = [
  [0.1, '緊迫、ユーエスビーを挿す手術', AS],   // 1.95秒
  [2.4, 'ユーエスビー', DR],                    // 0.71
  [4.4, 'あせ', DR],                            // 0.38
  [8.4, '裏だ', DR],                            // 0.40
  [12.9, '先生、また裏です！', AS],             // 1.25
  [14.4, 'ばかな', DR],                         // 0.43
  [18.8, '刺さった', DR],                       // 0.53
];

// 心電図。[開始, 心拍数, 乱れ]。乱れ 0 は落ち着き、0.25 は乱れ、0.45 はさらに乱れ
export const ECG = [[0, 72, 0], [T.hit1, 128, 0.25], [T.hit2, 176, 0.45], [T.slide + 0.1, 70, 0], [T.flat, 0, 0]];
export const ecgAt = t => { let s = ECG[0]; for (const e of ECG) if (t >= e[0]) s = e; return s; };
export const ALARM = [T.hit2 + 0.1, T.slide + 0.1];   // 警告音の鳴る間
// 拍の表：[時刻, 大きさ]。rng(21) で間隔と大きさを揺らす
export const BEATS = (() => {
  const r = rng(21), out = [];
  let t = -3;
  while (t < T.flat) {
    const [, bpm, irr] = ecgAt(Math.max(0, t));
    out.push([t, 1 + irr * (r() * 2 - 1) * 1.2]);
    t += 60 / bpm * (1 + irr * (r() * 2 - 1));
  }
  return out;
})();
