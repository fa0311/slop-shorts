// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

// はく人。in0〜in1 で歩いてきて、fit で足が靴に入り（キラーン）、out で足を戻して帰る
export const TRY = {
  sis1: { in0: 0.2, in1: 1.0, fit: 2.0, out: 2.9 },
  sis2: { in0: 3.0, in1: 3.8, fit: 4.4, out: 5.0 },
  mom: { in0: 4.95, in1: 5.55, fit: 6.0, out: 6.4 },
  servant: { in0: 6.4, in1: 6.8, fit: 7.2, out: 7.45 },
  man: { in0: 7.25, in1: 7.65, fit: 8.0, out: 8.3 },
  horse: { in0: 8.0, in1: 8.45, fit: 8.8, out: 9.1 },
  personA: { in0: 9.3, in1: 9.3, fit: 13.7, out: 14.0 },
  girl: { in0: 14.15, in1: 14.65, fit: 15.1, out: 15.4 },
  prince: { in0: 17.35, in1: 17.85, fit: 18.4, out: 19.6 },
};

export const T = {
  close0: 1.0, close1: 1.5, close2: 2.1, close3: 2.6, // 1人目の足もとに寄って戻る
  joy0: 2.2, joy1: 3.9,          // 王子が両手を上げて喜ぶ
  freeze: 4.4, q0: 4.65, q1: 5.9, // 王子が止まり、頭の上に「？」
  wide: 9.3, wide1: 12.9,        // 白フラッシュ→カメラが上がって行列を見せる
  cut2: 13.2,                    // 白フラッシュ→広場に戻る（娘の順番）
  oldFront0: 14.3, oldFront1: 14.8, // おばあさんが先頭へ
  pick0: 15.65, pick1: 15.9,     // 娘が靴を拾う
  pass0: 16.1, pass1: 16.35,     // 次の人（おばあさん）に渡す
  girlExit0: 16.5,
  put0: 16.9, put1: 17.25,       // おばあさんが靴を置く
  stand0: 16.95, stand1: 17.3,   // 王子が立つ
  low0: 18.75, low1: 19.15,      // カメラが下から王子を見上げる
  sky0: 18.9, sky1: 19.4,        // 王子が空を見る
  in0: 19.9, in1: 21.6,          // カメラが靴の中へ
  end: DUR,
};

// 上の数字。[時刻, 表示]。6人目（馬）のあとは計算ではなく企画メモの数字を順に出す
export const COUNT = [[0, '0'], [TRY.sis1.fit, '1'], [TRY.sis2.fit, '2'], [TRY.mom.fit, '3'], [TRY.servant.fit, '4'], [TRY.man.fit, '5'], [TRY.horse.fit, '6'],
  [10.2, '100'], [11.2, '3,000'], [12.2, '全国民']];

// キラーン（足が入るたびと、数字が跳ねるたび）。i 番目ほど高い
export const KIRAN = [TRY.sis1.fit, TRY.sis2.fit, TRY.mom.fit, TRY.servant.fit, TRY.man.fit, TRY.horse.fit, 10.2, 11.2, 12.2, TRY.personA.fit, TRY.girl.fit, TRY.prince.fit];
// 「ぴったり」の札
export const STAMPS = [TRY.sis1.fit, TRY.sis2.fit, TRY.mom.fit, TRY.servant.fit, TRY.man.fit, TRY.horse.fit, TRY.personA.fit, TRY.girl.fit, TRY.prince.fit];
