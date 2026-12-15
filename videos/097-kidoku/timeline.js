// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.6;
export const TITLE = [0, 1.8], HEADER = [1.55, DUR];

export const T = {
  band: 1.6,          // 中継の帯が出る
  read: 2.0,          // 既読がつく（経過 0:00）
  dots1: 8.7,         // 入力中の「…」が出る（1:07）。心拍が跳ねる・画面がゆれる
  gone1: 10.0,        // 「…」が消える（1:20）
  flick: [14.2, 14.7, 15.2, 15.7], // 出る・消える・出る・消える（2:02〜2:17）
  dots3: 17.9,        // 「…」が長く続く（2:39〜）。声なし
  reply: 20.0,        // 「だれ？」が届く（3:00）。時計が止まる
  flat: 22.4,         // 心拍が平らになる
  end: DUR,
};

// 経過時間：実際の1秒で10秒進む。返信が届いた所で止まる
export const elapsed = t => Math.max(0, Math.min(t, T.reply) - T.read) * 10;
export const fmtClock = s => { const k = Math.floor(s); return `${Math.floor(k / 60)}:${String(k % 60).padStart(2, '0')}`; };

// 「…」が見えているか
export function dotsOn(t) {
  if (t >= T.dots1 && t < T.gone1) return true;
  const f = T.flick;
  if ((t >= f[0] && t < f[1]) || (t >= f[2] && t < f[3])) return true;
  return t >= T.dots3 && t < T.reply;
}
// 「…」が出た時刻の一覧（出る音と、出た瞬間の跳ね）
export const DOTS_IN = [T.dots1, T.flick[0], T.flick[2], T.dots3];
export const DOTS_OUT = [T.gone1, T.flick[1], T.flick[3], T.reply];

// 心拍数：[時刻, 毎分の拍] を直線でつなぐ。flat 以降は拍なし
const BPM = [[0, 72], [T.read, 96], [T.dots1 - 0.01, 108], [T.dots1, 150], [T.gone1, 128], [T.flick[0], 140], [T.dots3, 160], [T.reply, 185], [T.flat, 185]];
export function bpm(t) {
  if (t <= BPM[0][0]) return BPM[0][1];
  for (let i = 1; i < BPM.length; i++) if (t < BPM[i][0]) { const [a, va] = BPM[i - 1], [b, vb] = BPM[i]; return va + (vb - va) * (t - a) / (b - a); }
  return BPM[BPM.length - 1][1];
}
// 拍の時刻を先に計算しておく（絵と音で同じ物を使う）。[時刻, 大きさ]
export const BEATS = (() => {
  const out = []; let ph = 0, t = -3; const dt = 0.001;
  for (; t < T.flat; t += dt) { ph += bpm(Math.max(0, t)) / 60 * dt; if (ph >= 1) { ph -= 1; out.push([+t.toFixed(3), 1]); } }
  // 「…」が出た直後の1拍は跳ねる
  const j = out.findIndex(([b]) => b >= T.dots1); if (j >= 0) out[j][1] = 1.9;
  return out;
})();

// 声：[開始, 話者, 字幕, 読み, 長さ]
export const VOICE_OPT = { jk: { voice: 'metan', speed: 1.4 }, ks: { voice: 'tsumugi', speed: 1.25 } };
export const VOICE = [
  [2.1, 'jk', 'ついた！既読がつきました！', null, 1.34],
  [3.55, 'ks', '読みましたね', null, 0.62],
  [4.7, 'jk', '動きません！', null, 0.5],
  [5.3, 'ks', '考えてますね。<br>いい意味か悪い意味かは、<br>分かりません', '考えてますね。いい意味か悪い意味かは、分かりません', 3.31],
  [8.75, 'jk', '来た来た来た！', 'きたきたきた！', 0.52],
  [10.05, 'jk', '消えたあ！', null, 0.39],
  [10.55, 'ks', '書いて、消しましたね。<br>長文です。<br>長文を消しました', '書いて、消しましたね。長文です。長文を消しました', 3.54],
  [14.2, 'jk', '出る！消える！<br>出る！消える！', '出る！消える！出る！消える！', 1.97],
  [16.25, 'ks', '下書きが3回目です', '下書きが、さんかいめです', 1.55],
  [21.0, 'ks', '…登録されて<br>ませんでしたね', '登録されてませんでしたね', 1.25],
];
