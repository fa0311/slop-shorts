// 映像と音の両方が参照する時間割（台本 script.md の数値をそのまま写す）
export const FPS = 30, DUR = 24.0;
// ST[n] = n駅目に着く時刻
export const ST = [0, 1.8, 3.0, 4.2, 5.3, 6.3, 7.3, 8.2, 9.0, 9.8, 10.6];
export const N_MAX = 10;
export const pct = n => 100 * 2 ** n;
export const nAt = t => { let n = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) n = i; return n; };
// 場面の切り替え
export const CUT = {
  B: 6.3, C: 8.2, D: 10.6, quiet: 13.0, E: 13.8, hit: 14.4, flowEnd: 16.4, nine: 16.6, turn: 17.3,
  F: 18.0, sit: 19.4, close: 19.8, depart: 20.0, gone: 20.8, relax: 20.2, arrive: 21.2, stop: 21.9, open: 22.0,
};
export const TITLE = { from: 0, to: 1.5 };
export const HEADER = { text: '満員電車の客が1駅ごとに2倍', from: 0.3, to: 18.0 };
export const STAMPS = [[1.8, 'いつもの朝', 1.15]];
export const BUB_HERO = [[1.95, 3.0, '降ります…']];
export const BUB_HAND = [[4.35, 5.3, '降ります']];
// ドアの音を鳴らす時刻（各駅、乗る、閉まる、次の駅）
export const DOOR_EXTRA = [18.6, CUT.close, CUT.stop];
// 暗転
export const FADES = [[CUT.E, 0.2], [CUT.F, 0.2], [DUR, 0.15]];
export const FLASHES = [CUT.B, CUT.C, CUT.D];
