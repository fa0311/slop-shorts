// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

// 本は8冊。i 冊目に当たる時刻 = BOOK0 + 0.18 × i
export const NB = 8, BOOK0 = 3.55, BOOK_DT = 0.18;
export const BOOK = Array.from({ length: NB }, (_, i) => BOOK0 + BOOK_DT * i);

// 車：机の上を 0.7m/s で 1.73 → 2.65（机の端）。落ちるのに 0.375秒
export const CAR_V = 0.7, CAR_X0 = 1.73, DESK_END = 2.65, FALL = 0.375;
const CAR = BOOK[NB - 1] + 0.25;
const EDGE = CAR + (DESK_END - CAR_X0) / CAR_V;
const LAND = EDGE + FALL;
// ピンポン玉：0.7秒飛んでふちに当たり、0.55秒はねてコップに入る
const RIM = LAND + 0.7, IN = RIM + 0.55;
// コップが 0.45秒で傾き、ひもがゆるむ。振り子は 0.62秒で壁のスイッチへ
const RELEASE = IN + 0.45, HIT = RELEASE + 0.62;

export const T = {
  pull: 2.0,          // 手順1：ひもを引く
  marble: 2.2,        // ビー玉が転がり出す
  ramp: 2.8,          // 手順2：定規の坂へ
  rampEnd: 3.3,       // 坂の下（机の上）
  book0: BOOK0,       // 手順3：1冊目に当たる
  car: CAR,           // 手順4：最後の本が車を押す
  edge: EDGE, land: LAND, // 机から落ちる／シーソーに乗る（手順5）
  rim: RIM, in: IN,   // ふちで1回はねる／コップに入る（手順6）
  release: RELEASE,   // 振り子が振れ始める
  hit: HIT,           // 手順7：右のスイッチが押される
  fan: HIT + 1.5,     // 扇風機が回り始める
  wind: HIT + 2.0,    // 風で物が飛び始める
  zero: HIT + 2.6,    // 手順が 0 に戻る
  up: 13.3,           // 人物が布団から出る（0.9秒）
  walk0: 14.2,        // 歩き出す（1.6m/s）
  press: 18.3,        // 手で左のスイッチを押す
  dark: 18.35,        // 部屋が暗くなる
};

// 丸札「手順」の数字が変わる時刻
export const STEPS = [[T.pull, 1], [T.ramp, 2], [T.book0, 3], [T.car, 4], [T.land, 5], [T.in, 6], [T.hit, 7], [T.zero, 0]];
export const stepAt = t => { let s = null; for (const x of STEPS) if (t >= x[0]) s = x; return s; };
