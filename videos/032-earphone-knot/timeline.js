// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 22.5;
// n回目（1〜9）にポケットへ入れ始める時刻 IN[n-1] と、下ろす（上げる）のにかかる秒数 D[n-1]
export const IN = [2.0, 3.8, 5.6, 6.8, 7.9, 8.8, 9.6, 11.0, 12.6];
export const D = [0.4, 0.4, 0.35, 0.3, 0.28, 0.25, 0.25, 0.35, 0.4];
// ポケットから出始める時刻（形が変わり、チーンが鳴る）
export const OUT = IN.map((c, i) => c + D[i]);
// 時刻 t までに出てきた回数（0〜9）
export function countAt(t) { let n = 0; for (const o of OUT) if (t >= o) n++; return n; }
export const T = {
  junction: OUT[8],        // 9回目：ジャンクションの場面へ（白フラッシュ）
  pullEnd: OUT[8] + 3.0,   // 引き終わり
  drawer: 18.0,            // 引き出しの場面へ（暗転）
  release: 18.4,           // 手が投げる
  land: 18.9,              // 引き出しに落ちる
  closeA: 19.2, closeB: 19.5,  // 引き出しを閉める
  openA: 20.5, openB: 20.8,    // 1秒後に開ける
};
export const STAMPS = [
  [OUT[0] + D[0] + 0.05, 'まあ分かる', 0.95],
  [OUT[1] + D[1] + 0.05, 'なぜ', 0.95],
  [OUT[6] + D[6] + 0.05, '増えてる', 0.9],
  [OUT[7] + D[7] + 0.05, '毛糸玉', 0.85],
  [T.junction + 1.4, 'ジャンクション', 1.3],
  [T.openB + 0.1, '使わない時はほどける', 1.6],
];
export const NOTE = { text: '※ひもが勝手に絡まることは、\n2007年に実験で確かめられています', from: 15.75, to: 17.98 };
