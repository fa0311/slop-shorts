// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 24.6;
export const TITLE = [0, 1.7], HEADER = [1.5, DUR];

// かむ1回ぶん。say：「一口ちょうだい」の声（0.99秒）、bite：口が閉じる瞬間
// 口は bite-0.4 から開き、bite-0.1 で一番大きく、bite で閉じる。wipe：ふき始め（0.55秒ふく）
export const OPEN = 0.4, WIPE = 0.55;
export const BITES = [
  { say: 0.6, bite: 1.7, wipe: 1.85 }, // 1 フォークの先のひとかけら
  { say: 2.5, bite: 3.55, wipe: 3.7 }, // 2 ハンバーグの 1/4
  { say: 4.25, bite: 5.3, wipe: 5.45 }, // 3 半分
  { say: 6.0, bite: 7.05, wipe: 7.2 }, // 4 残り全部と付け合わせ
  { say: 7.75, bite: 8.8, wipe: 8.95 }, // 5 皿ごと
  { say: 9.5, bite: 10.55, wipe: 10.7 }, // 6 テーブルの天板の半分
  { say: 11.25, bite: 12.3, wipe: 12.45 }, // 7 ソファの右半分とドリンクバー
  { say: 13.2, bite: 14.25, wipe: 14.85 }, // 8 店の右半分（外から）
  { say: 15.7, bite: 16.75, wipe: 17.1 }, // 9 街（上空から）
  { say: 17.95, bite: 19.0, wipe: 19.35 }, // 10 街のもう1か所
  { say: 20.3, bite: 21.35, wipe: 22.75 }, // 11 地球（宇宙から）
];
export const B = BITES.map(b => b.bite);

// 場面。in：店の中、shop：店の外、city：上空、space：宇宙の地球、end：宇宙をただよう
// 8〜10口目は、かんだあとに店の中（壁はもうない）へ戻ってふくところを見せる
export const CUTS = [
  [0, 'in'],
  [13.1, 'shop'], [14.85, 'in'],
  [15.6, 'city'], [17.1, 'in'],
  [17.85, 'city'], [19.35, 'in'],
  [20.2, 'space'], [21.9, 'end'],
];
export const FLASHES = [13.1, 15.6, 20.2];
export const SIGN_TILT = [14.3, 14.9];      // 看板がかたむく
// 最後：友人がただよってきて、ふいて、伝票を出す
export const END = { drift0: 21.9, drift1: 22.7, wipe: 22.75, bill: 23.3, say: 23.45, flat: 23.75 };
export const BUBBLE_END = [23.45, DUR, '割り勘ね'];

// 丸札：7口目までは 10g から倍々（i 口目 = 10 × 2^(i-1) g）。8口目からは重さでなく、かじった物の名前
export const SIZES = ['10g', '20g', '40g', '80g', '160g', '320g', '640g', '店ごと', 'ビルごと', '街ごと', '地球ごと'];

export const VOICE_OPT = { voice: 'zundamon-ama', speed: 1.2 };
export const VOICE_TEXT = 'ひとくちちょうだい';
