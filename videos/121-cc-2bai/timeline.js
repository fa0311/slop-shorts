// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 25.2;
// R[n] = n通目の返信が届く時刻（R[0] は主人公が送る時刻）。CC は 2^n 人
export const R = [1.2,
  2.6, 3.8, 4.6, 5.3, 6.0,          // 1〜5
  6.8, 7.4, 7.9, 8.3, 8.7,          // 6〜10
  9.7, 10.1, 10.5, 10.8, 11.1,      // 11〜15
  11.8, 12.2, 12.5, 12.8, 13.1,     // 16〜20
  13.8, 14.05, 14.3, 14.5, 14.7, 14.9, 15.1, // 21〜27
  15.9, 16.2, 16.5, 16.75, 17.0, 17.2,       // 28〜33
];
// 段（企画メモの表の行）。n = 返信の数
export const STEPS = [0, 1, 5, 10, 15, 20, 27, 33];
export const STAMPS = [[5, '部の全員'], [10, '会社の全員'], [27, '国の全員'], [33, '地球の全員']];
// 場面の切り替え
export const CUT = {
  title: 1.6, counter: 1.6,
  pull: 5.3,          // 主人公の画面から部の全体へ引き始める
  close: R[10],       // 主人公の画面へ戻る（件名がはみ出す）
  boss: R[10] + 0.35, // 社長の「承知しました」
  city: R[15], server: R[20], street: R[27], space: R[33],
  iss: 18.6, issPing: 18.9,
  quiet: 19.9,        // ここから 0.8秒の静けさ
  end: 20.7,          // 落ち：主人公の画面
  bucho: 21.0,        // 部長から1通
  open: 21.9,         // 開く
  zoom: 23.3,         // 宛先へ寄る
  cc: 23.8,           // CC 170億人
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
// 時刻 t までに届いた返信の数（送る前は -1）
export function nAt(t) { let n = -1; for (let i = 0; i < R.length; i++) if (t >= R[i]) n = i; return n; }
// CC の人数の表示。2^n を、企画メモの表の書き方（3万、104万、1億3千万、85億）にそろえて丸める
export function ccText(n) {
  const v = 2 ** n;
  if (v < 1e4) return String(v);
  if (v < 1e8) return Math.floor(v / 1e4) + '万';
  if (v < 1e9) { const oku = Math.floor(v / 1e8), sen = Math.floor((v % 1e8) / 1e7); return oku + '億' + (sen ? sen + '千万' : ''); }
  return Math.floor(v / 1e8) + '億';
}
