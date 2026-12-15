// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 24.0;

// 場面の切り替わり（部屋 → 玄関と町 → 山 → 海 → 雪山）
export const S = { room: 0, town: 6.2, mount: 11.0, sea: 14.0, peak: 17.0 };

export const T = {
  title: 2.0, header: 1.8,
  feed0: 0.3, feed1: 2.0,          // プリンターが紙を出す
  pull0: 1.7, pull1: 2.6,          // 画面の大写しから主人公へ引く
  stand0: 4.8, stand1: 5.3,        // 部屋で立ち上がる
  beard0: 9.2,                     // ひげが生え始める
  flag: 11.88,                     // 「第2万条で断念」の旗の横を通る
  arrive: 17.6,                    // 紙の終わりに着く
  kneel0: 17.5, kneel1: 17.9,
  top0: 17.7, top1: 18.1,          // 最後の1行の真上へ
  front0: 19.3, front1: 19.7,      // 正面から主人公
  pen0: 19.6, pen1: 20.0,          // ペンを出す
  check: 20.1,                     // 印を付ける（ピロリン）
  ring: 20.6,                      // スマホが鳴る
  phone0: 20.7, phone1: 21.05,     // スマホの大写し
  back0: 22.25, back1: 22.65,      // 引いて空を入れる
  drop0: 22.5, drop1: 23.5,        // 新しい紙が降りてくる
  eyes: 22.7,                      // 目が横線
  fade: 24.0,
};

// 丸札「いま読んでいる所」の「第n条」。[時刻, n]。各数字で 0.6秒止まり、次の数字まで対数で進む
export const KEY = [[2.4, 1], [4.0, 12], [6.7, 340], [9.2, 8000], [12.8, 30000], [15.4, 150000], [17.8, 384400]];
export const HOLD = 0.6;
export function article(t) {
  if (t < KEY[0][0]) return 0;
  let i = 0; for (let k = 0; k < KEY.length; k++) if (t >= KEY[k][0]) i = k;
  const [t0, a] = KEY[i];
  if (i === KEY.length - 1 || t < t0 + HOLD) return a;
  const [t1, b] = KEY[i + 1], u = (t - t0 - HOLD) / (t1 - t0 - HOLD);
  return Math.max(a, Math.min(b - 1, Math.floor(Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * u))));
}
// 「8000」「3万」「38万4400」
export function fmtArt(n) {
  if (n < 1e4) return String(n);
  const man = Math.floor(n / 1e4), r = n % 1e4;
  return man + '万' + (r ? String(r) : '');
}

// 町の車：[出る時刻, 車線の x, 向き(+1 = 手前へ), 色]
export const CARS = [[6.9, 4.3, 1, 0xe5484d], [7.6, -4.6, -1, 0x2f6fe0], [8.5, 4.3, 1, 0xf2c230], [9.3, -4.6, -1, 0xf4f4f4], [10.0, 4.3, 1, 0x1fa36a]];
