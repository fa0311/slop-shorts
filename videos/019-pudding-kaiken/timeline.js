// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
import { rng } from '../../lib/util.js';

export const FPS = 30, DUR = 23.0;
export const T = {
  title: 1.8, header: 1.5, headerEnd: 22.8,
  open: 1.8,          // 会見が始まる（白フラッシュ）
  bow: 5.8, bowDown: 6.4, bowHold: 7.8, bowUp: 8.4,
  telop: 15.2,        // テロップが「3個とも完食」に変わる
  turn: 19.8, runFrom: 20.0, runTo: 21.0,
  cups: 20.8,         // 容器に寄り始める
  end: 23.0,
};
export const BOW_DEG = 80;
export const RUN_X = 7;

// カメラの割り付け。[開始, 終了, 種類, 引数]
export const SHOTS = [
  [0, 1.8, 'title'],
  [1.8, 5.8, 'wide'],
  [5.8, 8.7, 'bow'],
  [8.7, 10.2, 'q', 0], [10.2, 11.5, 'a', 1.9],
  [11.5, 12.7, 'q', 1], [12.7, 13.7, 'a', 1.5],
  [13.7, 15.0, 'q', 2], [15.0, 16.0, 'a', 1.2],
  [16.0, 17.3, 'q', 3], [17.3, 18.2, 'a', 1.2],
  [18.2, 18.9, 'q', 4], [18.9, 19.8, 'a', 0.9],
  [19.8, 20.8, 'run'],
  [20.8, 23.0, 'cups'],
];

// 吹き出し。[開始, 終了, 文言]
export const FATHER = [
  [2.8, 5.8, 'このたびは、冷蔵庫のプリンを、食べてしまい'],
  [6.3, 8.7, 'まことに、申し訳ございませんでした'],
  [10.3, 11.5, '…書いてありました'],
  [12.8, 13.7, '…娘です'],
  [15.1, 16.0, '…3個です'],
  [17.4, 18.2, '…買ってきます'],
  [19.0, 19.9, '…今からです'],
];
export const PRESS = [
  [8.8, 10.2, '名前は書いてありましたか'],
  [11.6, 12.7, '誰の名前ですか'],
  [13.8, 15.0, '何個食べたんですか'],
  [16.1, 17.3, '再発防止策は'],
  [18.3, 18.9, 'いつですか'],
];
export const STAMPS = [[10.4, '名前あり', 1.3]];
export const TELOP = ['冷蔵庫のプリン消失問題　父が会見', '3個とも完食'];

// 読み上げ。[時刻, 文, 設定]
const DAD = { voice: 'zundamon', pitch: -0.08, speed: 1.3 }, REP = { voice: 'metan', speed: 1.4 };
export const VOICE = [
  [0.1, '緊急会見、プリンを食べたのは、私です', REP],
  [2.8, 'このたびは、冷蔵庫のプリンを、食べてしまい', DAD],
  [6.3, 'まことに、申し訳ございませんでした', DAD],
  [8.8, '名前は書いてありましたか', REP], [10.3, '書いてありました', DAD],
  [11.6, '誰の名前ですか', REP], [12.8, '娘です', DAD],
  [13.8, '何個食べたんですか', REP], [15.1, 'さんこです', DAD],
  [16.1, '再発防止策は', REP], [17.4, '買ってきます', DAD],
  [18.3, 'いつですか', REP], [19.0, '今からです', DAD],
];

// フラッシュの表。1秒の回数を時刻で変え、rng(19) で間隔と光るカメラを決める
export const FLASH_LEN = 0.06, FLASH_CAMS = 6;
function flashRate(t) {
  if ((t >= T.bow && t < 8.7) || (t >= 10.3 && t < 11.4)) return 12;
  if (t >= 21.0) return 9;
  return 5;
}
export const FLASHES = (() => {
  const r = rng(19), out = [];
  let t = 0.3;
  while (t < T.headerEnd - 0.1) {
    out.push([t, Math.floor(r() * FLASH_CAMS)]);
    t += Math.max(FLASH_LEN + 0.02, (0.5 + r()) / flashRate(t));
  }
  return out;
})();
