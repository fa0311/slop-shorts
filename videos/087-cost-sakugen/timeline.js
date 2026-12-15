// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
export const FPS = 30, DUR = 23.0;

// 1回の「抜く」の段取り（開始からの秒）
//   降りる 0〜0.35 → 抜く 0.35〜0.7 → 見せる位置へ 0.7〜1.0 → 見せる 1.0〜1.6 → 山へ 1.6〜1.9 → 手が上がる 1.9〜2.2
export const STEP = { grab: 0.35, out: 0.7, show: 1.0, showEnd: 1.6, place: 1.9, up: 2.2 };

// 期ごと：開始時刻、抜く棒（段、列 0=左 1=中 2=右）、名前、ゆれの大きさ（てっぺんの傾き rad）、戻る速さ
// 第8期は手が止まる時間があるので、段取りを HOLD 秒うしろへずらす
export const HOLD = 1.2;
export const PERIODS = [
  { s: 1.3, lv: 16, col: 0, name: '予備', A: 0, d: 3 },
  { s: 3.3, lv: 12, col: 2, name: '研修', A: 0.012, d: 3.0 },
  { s: 5.2, lv: 10, col: 1, name: '点検', A: 0.018, d: 2.6 },
  { s: 7.1, lv: 6, col: 0, name: '引き継ぎ', A: 0.035, d: 1.6 },
  { s: 9.0, lv: 4, col: 2, name: 'ベテラン', A: 0.06, d: 1.1 },
  { s: 10.9, lv: 0, col: 0, name: 'テスト', A: 0.09, d: 0.8 },
  { s: 12.8, lv: 0, col: 2, name: '安全', A: 0.2, d: 0 }, // 大きくしなって戻る（形は bend の特別扱い）
  { s: 16.2, lv: 0, col: 1, name: '土台', A: 0, d: 3, hold: HOLD },
];
// 期 k（0から）の各段取りの時刻
export function at(k, key) {
  const p = PERIODS[k];
  if (key === 'grab' || key === 's') return p.s + (key === 'grab' ? STEP.grab : 0);
  return p.s + STEP[key] + (p.hold || 0);
}

export const T = {
  title: 1.7, header: 1.45, counter: 1.7,
  // 第7期：しなり（抜き終わりから 1.7秒で戻る）と親指
  bendLen: 1.7, thumb: 15.0, thumbEnd: 16.0,
  // 第8期：指をかけて止まる（静か）
  hush: 16.55, hushEnd: 16.55 + HOLD,
  // 満足して引っこむ → 1秒後に旗が倒れる
  retract: 19.9, retractEnd: 20.4, flag: 21.4, flagEnd: 21.75,
  end: 22.7,
};

// 時刻 t の塔のしなり（てっぺんの横ずれの元になる角度）
export function bend(t) {
  let th = 0;
  PERIODS.forEach((p, k) => {
    const u = t - at(k, 'out'); if (u <= 0 || !p.A) return;
    if (k === 6) { if (u < T.bendLen) th += p.A * Math.sin(Math.PI * u / T.bendLen) ** 1.4 * (1 + 0.08 * Math.sin(2 * Math.PI * 2.2 * u)); return; }
    th += p.A * Math.exp(-p.d * u) * Math.sin(2 * Math.PI * 0.9 * u);
  });
  return th;
}
// t の時点で何期目か（0 = まだ）と削減額（万円）
export const periodAt = t => PERIODS.filter(p => t >= p.s).length;
export const savedAt = t => 100 * PERIODS.filter((p, k) => t >= at(k, 'show')).length;
export const lastDing = t => { let x = -9; PERIODS.forEach((p, k) => { if (t >= at(k, 'show')) x = at(k, 'show'); }); return x; };
