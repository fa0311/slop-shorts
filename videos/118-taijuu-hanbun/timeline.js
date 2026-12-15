// 映像と音の両方が参照する時間割（台本は script.md）
export const FPS = 30, DUR = 24.0;
// 日の始まり（白フラッシュで切り替え、主人公は体重計の上）
export const DAYS = [
  { t: 0.0, pill: '0日', num: '60', unit: 'kg' },
  { t: 2.3, pill: '1日目', num: '30', unit: 'kg', stamp: '目標こえた' },
  { t: 4.4, pill: '3日目', num: '7.5', unit: 'kg', stamp: '猫くらい' },
  { t: 6.4, pill: '5日目', num: '1.9', unit: 'kg' },
  { t: 8.4, pill: '8日目', num: '234', unit: 'g', stamp: 'りんご1個' },
  { t: 10.2, pill: '10日目', num: '59', unit: 'g', stamp: 'たまご1個' },
  { t: 11.9, pill: '15日目', num: '1.8', unit: 'g', stamp: '1円玉2枚' },
  { t: 13.5, pill: '20日目', num: '0.06', unit: 'g', stamp: '米つぶ3つ' },
];
export const BEEP = 0.15;                 // 日の始まりからピッまで
export const beepAt = i => (i === 0 ? 0.35 : DAYS[i].t + BEEP);
// 出来事の時刻（段ごとの効果音もここに合わせる）
export const EV = { bonk: 3.1, hop: 4.85, run: 6.9, fan: 8.75, clip: 11.0, sneeze: 12.6, fluff: 13.95 };
export const JUMP = 2.8, LAND = 3.7, HOP = 0.5, LIFT = [10.6, 11.0], INHALE = 12.35;
export const RISE = 14.05, DARK = [16.5, 17.3];
export const QUIET = 17.4, END = 18.2;     // 静けさ0.8秒のあと落ち
export const ARRIVE = 19.9, STEP = 20.2, FINAL_BEEP = 20.5, GUTS = 20.85, HOLD = 21.1, FADE = 23.5;
export const dayAt = t => { let n = 0; DAYS.forEach((d, i) => { if (t >= d.t) n = i; }); return n; };
