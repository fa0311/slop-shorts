// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 27.0;
export const TITLE = [0, 2.0], HEADER = [1.9, DUR];

export const T = {
  drop: 0.5,        // からあげが箸から落ちはじめる（ゆっくり）
  land: 1.9,        // 床にコト。計時が回りだす
  crouch1: 2.3,     // しゃがむ
  pick: 3.4,        // 拾う。計時が止まる（「-.--」）
  mouth: 4.0,       // 口の手前まで運ぶ
  whistle: 4.2,     // ピーーッ
  runIn: 4.3,       // 審判が右から走ってくる
  stop: 5.0,        // 手を前に出して止める
  point: 5.6,       // 床を指さす
  putBack: 6.3,     // 男がからあげを床に戻す（ここで手を離す）
  square: 6.9,      // 審判が両手で四角を描く（〜8.0）
  var: 8.2,         // 別室へ（白フラッシュ）
  zoom: 10.6,       // モニターへ寄る
  angle: 12.0,      // 別の角度のモニターへ
  back: 13.2,       // 食卓に戻る（白フラッシュ）
  ear: 15.8,        // 審判が耳に手を当てる
  nod: 16.2,        // うなずく
  safe: 16.8,       // 両腕を横に広げる。「2.98秒　セーフ」
  reach: 18.8,      // 男がしゃがんで手をのばす
  halt: 23.4,       // 手が止まる。「床の上にあった時間　3分15秒」
  close: 23.6,      // からあげのアップ
  end: DUR,
};

// 計時の札：床に着いてから回り、拾ったら「-.--」で隠す。札そのものは land〜pick+0.8 だけ出す
export const TIMER_RATE = 1.6;
export const BOARD = [T.land - 0.1, T.pick + 0.8];

// 壁の時計（秒）。別室に移ってから判定までの間に 3分12秒 進む
export const JUDGE_SEC = 192;
export function clockSec(t) {
  const base = 19 * 3600 + 2 * 60 + 10;
  if (t < T.var) return base + t;
  if (t < T.safe) return base + T.var + (t - T.var) / (T.safe - T.var) * JUDGE_SEC;
  return base + T.var + JUDGE_SEC + (t - T.safe);
}

// 別室のモニターの計時：2.94〜3.02 を行ったり来たり（コマ送りなので 8段）
export function scrub(t) {
  const u = Math.max(0, t - T.var), p = 1.5;
  const k = (u % p) / p, tri = k < 0.5 ? k * 2 : 2 - k * 2;
  return Math.round(tri * 8) / 8;
}
export const scrubSec = t => 2.94 + 0.08 * scrub(t);

// 実況（VOICEVOX:春日部つむぎ）[開始, 字幕, 読み, 長さ, 設定, 字幕を出さない]
const FAST = { voice: 'tsumugi', speed: 1.4 }, CALM = { voice: 'tsumugi', speed: 1.1, pitch: -0.03 };
export const VOICE = [
  [2.0, '落ちたー！', null, 0.39, FAST],
  [3.5, 'いま拾いました！', null, 0.73, FAST],
  [7.0, 'ここでビデオ判定です', null, 0.99, FAST],
  [17.0, '2.98秒！ セーフ！', 'にーてんきゅうはち秒！セーフ！', 1.6, FAST, true], // 大きな文字と同じなので字幕は出さない
  [19.4, 'なお、判定には<br>3分12秒かかりました', 'なお、判定には、さんぷんじゅうにびょう、かかりました', 3.91, CALM],
];
