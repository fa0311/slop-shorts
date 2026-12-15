// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.5;
// B[n] = n回目のはねの時刻（B[0] は使わない）。B[27] は26回目に飛んだ石が戻ってくる時刻（宇宙の線が閉じる）
export const B = [null,
  1.7, 2.9, 4.0, 5.0, 5.9, 6.7, 7.35, // 川
  7.9, 8.4, 8.9,                       // 河口
  10.15, 10.5, 10.85, 11.2,            // 漁船
  12.15, 12.45, 12.75, 13.05,          // くじら
  14.0, 14.25, 14.5, 14.75,            // よその国の浜
  15.75, 16.0, 16.25,                  // 氷の海
  17.3,                                // 宇宙
  18.9];
export const THROW = 1.15;             // 主人公が石を放す
// 場面の切り替え（白フラッシュ）。end は暗転の中心
export const CUT = { mouth: 7.6, boat: 10.0, whale: 12.0, beach: 13.9, ice: 15.6, space: 17.0, end: 19.2 };
// 落ち
export const E = {
  quiet: 19.55,    // ここから 0.8秒の静けさ
  come: 20.35,     // 石が後ろから飛んでくる
  pass: 20.6,      // 2人の間を抜ける
  sink: 20.8,      // 主人公の足もとで沈む
  front: 21.2,     // 正面のカメラに切り替え
  say: 21.4,       // 「…26回」
  sayEnd: 22.7,
  pick: 22.7,      // 友だちがかがむ
  hold: 23.05,     // 石を持つ
  throwT: 23.5,    // 友だちが投げる
};
export const STAMP_LOOP = 18.5; // 宇宙の線がほぼ1周した時刻
// n回目のはねで飛ぶ距離(m) = 2^(n-1)。1回目から n回目までの距離(m) = 2^(n-1) - 1
export const HOP = n => 2 ** (n - 1);
export const SUM = n => 2 ** (n - 1) - 1;
// 何回目まではねたか（t < B[1] は 0）
export function bounceAt(t) { let n = 0; for (let i = 1; i <= 26; i++) if (t >= B[i]) n = i; return n; }
// 数字の札：1000m 未満は m、それ以上は km（切り捨て）。1万以上は「1万6777」の形
export function distLabel(n) {
  const m = HOP(n);
  if (m < 1000) return { num: String(m), unit: 'm' };
  const km = Math.floor(m / 1000);
  return { num: km < 1e4 ? String(km) : Math.floor(km / 1e4) + '万' + String(km % 1e4).padStart(4, '0'), unit: 'km' };
}
