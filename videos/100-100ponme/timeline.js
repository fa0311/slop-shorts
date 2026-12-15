// 100 100本目なので100個やる。時刻はここに置き、video.js と audio.mjs の両方から読む。
export const FPS = 30, DUR = 24.0;
export const TITLE = { from: 0, to: 1.2 };
// 数字 n が出る時刻。1〜10 は 0.5秒ごと、11〜50 は 0.2秒ごと、51〜99 は 0.1秒ごと、99 で 0.8秒止まって 100
export const T1 = 0.3;
export const stepAt = n =>
  n <= 10 ? T1 + (n - 1) * 0.5 :
  n <= 50 ? T1 + 4.5 + 0.5 + (n - 11) * 0.2 :
  n <= 99 ? T1 + 4.5 + 0.5 + 39 * 0.2 + 0.2 + (n - 51) * 0.1 :
  stepAt(99) + 0.8;
export const STEPS = Array.from({ length: 100 }, (_, i) => stepAt(i + 1));
export const T100 = stepAt(100);          // 最後の点がはまる（18.9秒）
export const LAST_DROP = 0.15;            // 最後の点が落ちてくる時間
export const LAND0 = T100 + 0.9, LAND1 = T100 + 2.7; // 粒が「101」に積もる時間帯
// 時刻 t に出ている数字（0 はまだ）
export const numAt = t => { let n = 0; for (let i = 0; i < 100; i++) if (t >= STEPS[i]) n = i + 1; return n; };
// 背景の色相：10ごとに 36度回る
export const hueOf = n => (250 + 36 * Math.floor(n / 10)) % 360;
