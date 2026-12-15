// 映像と音の両方が参照する時間割（台本 script.md の数値をそのまま写す）
export const FPS = 30, DUR = 25.0;
// NADE[n] = n回目になでた時刻（NADE[0] は始まり）
export const NADE = [0, 1.8, 2.9, 3.9, 4.8, 5.6,
  6.4, 7.0, 7.6, 8.2, 8.8,
  10.8, 11.2, 11.6, 12.0, 12.4,
  13.8, 14.15, 14.5, 14.85, 15.2,
  16.2, 16.5, 16.8, 17.1, 17.4, 17.7, 18.0];
export const N_MAX = 27;
// 表の段（効果音を段ごとに1つ鳴らす）
export const STEPS = [1, 3, 5, 10, 15, 20, 27];
// 場面の切り替え
export const CUT = {
  street: 6.4, cross: 10.8, map: 13.8, space: 16.2, quiet: 19.2, fall: 20.0,
  tailIn: 20.0, tailStop: 21.0, eyeOpen: 21.2, pashi: 21.6, twitch: 21.8, round: 22.1, chase: 22.5, ring: 23.2,
};
// 場面Bの出来事
export const EV = { carStop: 8.4, kids: 9.0, train: 11.0, trainStop: 12.0, bow: 12.6 };
// 長さ（cm）= 30 × 2^n
export const lengthCm = n => 30 * 2 ** n;
export function lenParts(n) {
  const cm = lengthCm(n), m = cm / 100, km = m / 1000;
  const one = v => (Math.round(v * 10) / 10).toFixed(1).replace(/\.0$/, '');
  if (cm < 100) return { num: String(cm), unit: 'cm' };
  if (m < 10) return { num: one(m), unit: 'm' };
  if (m < 1000) return { num: String(Math.round(m)), unit: 'm' };
  if (km < 10) return { num: one(km), unit: 'km' };
  if (km < 1e4) return { num: Math.round(km).toLocaleString('en'), unit: 'km' };
  return { num: Math.round(km / 1e4) + '万', unit: 'km' };
}
export const nAt = t => { let n = 0; for (let i = 0; i <= N_MAX; i++) if (t >= NADE[i]) n = i; return n; };
// n が増えるときの「のびー」：0.4秒かけて次の長さへ。戻り値は連続した n
export function nSmooth(t) {
  const n = nAt(t); if (n === 0) return 0;
  const k = Math.min(1, (t - NADE[n]) / 0.4), e = 1 - (1 - k) ** 3;
  return n - 1 + e;
}
export const STAMPS = [[NADE[3], 'ソファより長い', 1.3], [NADE[15], 'となり町', 1.3], [NADE[27], '地球を1周', 1.2]];
export const TITLE = 'もしも猫が<br><b>なでるたびに2倍</b><br>のびたら';
export const HEADER = 'もしも猫がなでるたびに2倍のびたら';
export const BUB_CAT = [[1.95, 2.85, 'ゴロゴロ'], [CUT.pashi, CUT.pashi + 0.6, 'ぱし']];
// ワイプ（ひざの上の猫の顔）を出す時刻
export const WIPE = { from: 4.6, to: CUT.quiet };
