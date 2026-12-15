// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 24.0;
export const T = {
  title: 1.7, header: 1.45, headerEnd: 23.8,
  ballUp: 3.05,                       // A がボールを持って手を上げる
  throw: 5.2, hit: 5.45, ballLand: 6.1,
  hammerIn: 7.6, hammers: [7.75, 8.0, 8.25, 8.5, 8.75], hammerOut: 9.0,
  futon: 10.4, tuck: 10.7, pats: [10.95, 11.25, 11.55], lullaby: 10.7, lullabyEnd: 11.7,
  futonOut: 11.75, slideTo: 12.1, rubs: [12.55, 12.85, 13.15],
  winOpen: 14.15, winOpenTo: 14.45, toss: 14.5, out: 14.95, fallEnd: 15.6,
  wrap: 16.7, wrapTo: 17.6,
  sushi: 18.3,
  lift: 20.75, liftTo: 21.15, walk1: 21.2, walk1To: 21.6, walk2To: 22.4, doorOpen: 21.3, doorClose: 22.45, doorCloseTo: 22.65,
  end: 24.0,
};

// カメラの割り付け。[開始, 終了, 種類]
export const SHOTS = [
  [0, 1.4, 'wide'],
  [1.4, 4.0, 'ball'],
  [4.0, 6.3, 'throw'],
  [6.3, 9.05, 'table'],
  [9.05, 11.75, 'futon'],
  [11.75, 13.4, 'rub'],
  [13.4, 15.6, 'window'],
  [15.6, 17.65, 'carpet'],
  [17.65, 19.05, 'sushi'],
  [19.05, 22.5, 'exit'],
  [22.5, 24.0, 'end'],
];

// せりふ。[開始, 字幕の終了, 話者, 字幕（<b> が黄色）, 読み]
export const LINES = [
  [1.4, 3.05, 'boss', 'この件、だれが<b>ボール</b>持ってる？', 'この件、だれがボール持ってる？'],
  [3.15, 3.95, 'a', '私です', '私です'],
  [4.0, 6.3, 'boss', 'じゃあ、<b>投げて</b>', 'じゃあ、投げて'],
  [6.3, 9.05, 'b', 'この案を、<b>たたき台</b>に', 'この案を、たたき台に'],
  [9.05, 11.75, 'a', '一度、<b>寝かせ</b>ましょう', '一度、寝かせましょう'],
  [11.75, 13.4, 'b', '<b>もんで</b>おきます', 'もんでおきます'],
  [13.4, 15.6, 'boss', '<b>落としどころ</b>は？', '落としどころは？'],
  [15.6, 17.65, 'a', '私が<b>巻き取ります</b>', '私が巻き取ります'],
  [17.65, 19.05, 'b', '<b>握りました</b>', '握りました'],
  [19.05, 22.45, 'boss', 'では、<b>持ち帰って</b>検討します', 'では、持ち帰って検討します'],
  [22.6, 23.8, 'a', '…議事録は？', '議事録は？'],
];
export const VOICES = {
  boss: { voice: 'tsumugi', speed: 1.35 },
  a: { voice: 'zundamon', speed: 1.35 },
  b: { voice: 'metan', speed: 1.35 },
};
