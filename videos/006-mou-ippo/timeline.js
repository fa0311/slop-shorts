// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 21.0;

export const TITLE = { from: 0, to: 1.7 };
export const HEADER = { from: 1.45, to: 15.6 };

// 「もう一歩奥へ」の時刻。STEP_T[i] が n = i+1。n=12（7.6）以後は 0.4秒ごとに n=26（13.2）まで
export const STEP_T = [1.8, 2.8, 3.6, 4.2, 4.8, 5.3, 5.8, 6.2, 6.6, 7.0, 7.3, 7.6];
while (STEP_T.length < 26) STEP_T.push(+(7.6 + 0.4 * (STEP_T.length - 11)).toFixed(2));
export const N_MAX = 26;

// 乗客は 150×2^n 人。81億人で止める
export const PASSENGERS = { base: 150, cap: 8.1e9, drawCap: 2400 };
export const passengers = n => Math.min(PASSENGERS.base * 2 ** n, PASSENGERS.cap);

// 時刻 t までの「もう一歩奥へ」の回数
export const stepN = t => STEP_T.filter(s => t >= s - 1e-6).length;
// n を小数で連続に補間した値（街の明かりの半径用）
export const stepNCont = t => {
  if (t < STEP_T[0]) return 0;
  for (let i = 0; i < STEP_T.length - 1; i++) if (t < STEP_T[i + 1]) return i + 1 + (t - STEP_T[i]) / (STEP_T[i + 1] - STEP_T[i]);
  return N_MAX;
};

// 場面
export const SCENE = { city: 7.6, earth: 12.4, earthCalm: 13.2, ending: 15.6, doors: 17.0, depart: 18.0, empty: 19.4 };
export const FLASHES = [7.6, 12.4];
export const FADE = { at: 15.6, half: 0.3 };
export const END_FADE = { at: DUR, half: 0.15 };

// 車両
export const CAR = { widthPer: 0.02, widthFrom: 3, widthMax: 1.3, crackFrom: 5, shakeFrom: 6, shakeAmp: 4, shakeHz: 10, fullFrom: 8 };
export const ARM = { swing: 0.2, deg: 20 };
export const ARM_WAVE_END = 15.9;           // 終盤で駅員が腕を振る時刻
export const DEPART = { k: 600 };           // 移動量 = 600×(t−18)²

// 街：明かりの消える半径 = 110×(n−11)
export const CITY = { r: 110, n0: 11, flow: 2000, lines: 12, speed: 0.8 };

// 画面全体の拡大（中心 (540, 960)）。[開始, 終了, 終了時の倍率]
export const ZOOM = { center: [540, 960], spans: [[13.2, 15.6, 1.04], [19.4, DUR, 1.04]] };

// 字幕
export const COUNTER = { from: 1.8, to: 15.6, redFrom: 12 };
export const BUBBLE_STAFF = [[0.9, 1.7, 'もう一歩奥へ'], [2.0, 2.7, 'もう一歩奥へ'], [3.0, 3.5, 'もう一歩奥へ'], [15.9, 16.9, 'もう一歩奥へ'], [17.1, 17.9, '発車します']];
export const BUBBLE_CAR = [[4.8, 5.5, '降ります', [700, 600]], [18.1, 19.0, '降ります…', [760, 600]]];
export const STAMPS = [[1.8, '体がふれ合う', 0.9], [3.6, '呼吸は交代制', 1.0], [5.8, '武道館より多い', 0.75], [6.6, '国立競技場超え', 0.9], [9.2, '東京23区が空'], [10.8, '日本が空'], [13.2, '全人類 乗車']];
export const NOTE = ['※ホームに1人残っています', 14.5, 15.5];
export const BIG = [[19.7, DUR, '乗り遅れた', 'sad']];
export const BOARD_AT = 19.4;

// 音
export const NOISE = { from: 1.8, to: 13.2, lp: 0.1, v0: 0.03, v1: 0.25 };
export const POP_AT = 4.8;
export const JINGLE_AT = 13.2;
export const DEPART_DINGS = { at: 17.0, gap: 0.15, f: [523, 659, 784] };
export const MOTOR = { from: 18.0, to: 19.4, f0: 110, f1: 440, v0: 0.2, v1: 0 };
export const SAD_AT = 19.7;
