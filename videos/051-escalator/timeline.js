// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.5;

export const T = {
  board: 0.3, boardEnd: 1.1,   // 主人公が乗る
  title: 1.9,                  // 題名が消える
  city: 5.0,                   // 地上・ビル街
  cloud: 9.1,                  // 雲の上
  plane: 10.4, planeEnd: 12.4, // 飛行機が横を通る
  space: 13.6,                 // 宇宙（400km）
  float: 14.0, floatEnd: 14.8, // 全員が少し浮く
  moon: 16.8,                  // 月の横
  gate: 18.9,                  // 頂上の改札が見える
  arrive: 19.7,                // 降り口に着く
  tap: 20.3,                   // IC カードをかざす
  close: 20.45,                // 扉が閉まる
  end: 20.75,                  // 「残高不足」
};

// 人が乗った時刻（n 人目）。n 人乗ると長さは 10m × 1.5^n
const fast = (a, b, k) => Array.from({ length: k }, (_, i) => a + (b - a) * i / (k - 1));
export const RIDE = [
  2.2, 3.0, 3.7, 4.4,                 // 1〜4（地下）
  5.6, 6.4, 7.2, 8.0,                 // 5〜8（ビル街）
  ...fast(8.45, 8.9, 4),              // 9〜12
  9.4, 10.2, 11.0, 11.8, 12.6,        // 13〜17（雲）
  ...fast(12.95, 13.5, 9),            // 18〜26
  ...fast(16.0, 16.7, 17),            // 27〜43
];
export const ridersAt = t => RIDE.filter(x => x <= t).length;
export const lenM = n => 10 * 1.5 ** n;
// 表示用：1000m 未満は m、それ以上は km（10km 未満は小数1桁）
export function lenText(n) {
  const m = lenM(n);
  if (m < 1000) return { v: Math.round(m), unit: 'm' };
  const km = m / 1000;
  return { v: km < 10 ? Math.round(km * 10) / 10 : Math.round(km), unit: 'km' };
}
