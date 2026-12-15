// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

// 渡し合い。who：渡す人（0=田中さん・左、1=鈴木さん・右）
// pop：物がポッと出る、go：渡し始め、got：受け取った（数字が変わる）、yen：数字、bow：そのあとのおじぎの深さ（度）
export const GIVES = [
  { key: 'mikan', who: 0, pop: 0.40, go: 0.90, got: 1.40, yen: '100', bow: 15 },
  { key: 'apples', who: 1, pop: 2.10, go: 2.40, got: 2.90, yen: '200', bow: 20 },
  { key: 'melon', who: 0, pop: 3.30, go: 3.60, got: 4.10, yen: '400', bow: 25 },
  { key: 'tawara', who: 1, pop: 4.50, go: 4.80, got: 5.30, yen: '800', bow: 30 },
  { key: 'fridge', who: 0, pop: 5.80, go: 6.10, got: 7.00, yen: '10万', bow: 45 },
  { key: 'car', who: 1, pop: 7.50, go: 7.90, got: 8.80, yen: '300万', bow: 60 },
  { key: 'floor2', who: 0, pop: 9.30, go: 9.50, got: 10.60, yen: '5000万', bow: 80 },
];

export const T = {
  title: 1.7,           // 題名が消える（数字はここから）
  bubble0: 0.45, bubble1: 1.9, // 「おすそわけ」
  strain: 6.9,          // 顔がひきつり始める
  pile0: 10.95, pile1: 11.55, // 垣根が物で埋まる
  aerial: 11.7,         // 白フラッシュで上空へ
  agg0: 11.8, agg1: 12.45, aggYen: 12.45, // 車・船・ヘリ・城がならぶ → 10億
  isl0: 12.6, islDown0: 13.6, islDown1: 14.25, // 島をヘリでつり下げて持ってくる → 1000億
  moon: 14.85,          // 白フラッシュで地上へ。鈴木さんが月を引っぱってくる
  moonIn: 16.3,         // 月が止まる
  freeze: 16.1,         // 田中さんが見上げて固まる
  pocket: 17.6, mikanPop: 17.95, mikanGo: 18.15, mikanGot: 18.55, // ポケットからみかん → 100円
  laugh0: 18.7, laugh1: 19.45, // 顔を見合わせて笑う
  walk0: 19.5, door: 20.05, inside0: 20.25, inside1: 20.55, out: 20.75, back: 21.2, // 家へ戻ってりんごを持ってくる
  apples: 21.5,          // りんご2個を差し出す → 200円、田中さんの目が横線
};
export const YEN_AGG = '10億', YEN_ISL = '1000億';
