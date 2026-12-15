// 映像と音の両方が参照する時間割
export const FPS = 30, DUR = 24.0;
// 段。t = 段の始まり、give = 品物が渡り始める時刻（S からのずれ）
// 金額は 2^(さい−1) 円。表示は企画メモの表の文字のまま
export const STAGES = [
  { age: 1, amt: '1', t: 0.0, give: 0.3 },
  { age: 10, amt: '512', t: 2.6, give: 0 },
  { age: 15, amt: '1万6384', t: 4.5, give: 0 },
  { age: 17, amt: '6万5536', t: 6.2, give: 0, stamp: 'ゲーム機' },
  { age: 22, amt: '209万', t: 7.9, give: 0, stamp: '車' },
  { age: 26, amt: '3355万', t: 9.6, give: 0.3, stamp: '家' },
  { age: 30, amt: '5億3687万', t: 11.3, give: 0, stamp: 'ビル' },
  { age: 40, amt: '5497億', t: 13.0, give: 0.2 },
  { age: 48, amt: '140兆', t: 14.6, give: 0, stamp: '国の1年の予算をこえた' },
];
export const GIVE_LEN = 0.35;   // 品物が手から手へ移る長さ
export const giveAt = i => STAGES[i].t + STAGES[i].give + 0.1;          // 渡り始め
export const landAt = i => giveAt(i) + GIVE_LEN;                        // 手に乗る
export const STAMP_AT = i => STAGES[i].t + 0.45;
export const T = {
  titleTo: 1.3, headerFrom: 1.1, counterFrom: 1.15,
  sign: 9.5, truckFrom: 10.9, truckStop: 11.7, lineFrom: 12.6, lineStop: 13.4, cartsFrom: 14.3, cartsStop: 17.0,
  quiet: 17.2, end: 18.0, lift: 18.5, coinFrom: 19.0, coin: 19.4, smirk: 20.6, freeze: 21.8,
};
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export function stageAt(t) { let n = 0; for (let i = 0; i < STAGES.length; i++) if (t >= STAGES[i].t) n = i; return n; }
