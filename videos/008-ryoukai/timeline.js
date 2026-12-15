// 映像と音の両方が参照する時間割（台本 script.md の時刻をそのまま書く）
export const FPS = 30, DUR = 21.0;

// 台本は 0〜1.7秒だが、題名が29文字あり検査の表示時間（1.74秒）に足りないので、カウンターが出る 1.9秒まで延ばした
export const TITLE = { from: 0, to: 1.9 };
export const HEADER = { from: 1.45, to: 12.6 };

// 5人（並びは台本の表の順。3巡目以降の人の選び方の添字にも使う）
export const PEOPLE = [
  { name: '部長', color: '#e5484d' },
  { name: '田中', color: '#2f7df6' },
  { name: '佐藤', color: '#22b573' },
  { name: '鈴木', color: '#f5b301' },
  { name: '高橋', color: '#9b59b6' },
];
export const BUCHO = 0, TANAKA = 1;
const OTHERS = [2, 3, 4, 0];   // 田中以外の4人（佐藤、鈴木、高橋、部長の順）
export const OK = '了解です';
// (i×7＋3) を5で割った余りの人
const pickPerson = i => (i * 7 + 3) % 5;

// g 巡目の開始時刻（g = 1〜22）と件数 4^(g−1)
export const GEN_T = [1.9, 2.9, 3.9, 4.7, 5.4, 6.0, 6.5, 6.9, 7.3, 7.6, 7.9, 8.2, 8.5, 8.8, 9.1, 9.4, 9.7, 10.2, 10.7, 11.2, 11.7, 12.2];
export const genAt = t => { let g = 0; GEN_T.forEach((s, i) => { if (t >= s) g = i + 1; }); return g; };
export const genCount = g => 4 ** (g - 1);

// 場面
export const SCENE = { A: 0, B: 8.4, C: 9.6, D: 12.6, E: 15.4 };
export const sceneAt = t => (t < SCENE.B ? 'A' : t < SCENE.C ? 'B' : t < SCENE.D ? 'C' : t < SCENE.E ? 'D' : 'E');

// 行が現れる動き（下から 0.15秒で 40px）
export const ROW = { rise: 0.15, lift: 40 };

// 場面A の行：[時刻, 人, 本文]
export const FIRST_MSG = { at: 0.3, text: 'この連絡に返信は不要です' };
export const GEN2 = { at: 2.9, step: 0.12 };
export const GEN3 = { at: 3.9, step: 0.04, n: 16 };
export const ROWS_A = [
  [FIRST_MSG.at, BUCHO, FIRST_MSG.text],
  [GEN_T[0], TANAKA, OK],
  ...OTHERS.map((p, k) => [GEN2.at + GEN2.step * k, p, OK]),
  ...Array.from({ length: GEN3.n }, (_, i) => [GEN3.at + GEN3.step * i, pickPerson(i), OK]),
];
// 4巡目以降：流れた行数 = 22 ＋ 20×(t−4.7) ＋ 6×(t−4.7)²
export const FLOW_A = { at: 4.7, base: 22, v: 20, a: 6, to: SCENE.B };
export const flowA = t => { const x = t - FLOW_A.at; return FLOW_A.base + FLOW_A.v * x + FLOW_A.a * x * x; };
export const flowRateA = t => FLOW_A.v + 2 * FLOW_A.a * (t - FLOW_A.at);
export const STRETCH_RATE = 20;   // 1秒に20行より速いと縦2倍・不透明度0.5
export const BADGE_GEN = 4;       // 赤い丸「99+」が出る巡目
// 画面の揺れ：g≥5 から 2×(g−4) px（上限14）、1秒に12回
export const SHAKE_A = { fromGen: 5, per: 2, max: 14, hz: 12 };

// 場面B（カピバラ）
// 台本は 8.7〜9.5秒だが、合格の条件「9秒の一覧（9.5秒のコマ）で吹き出しが見える」を満たすため、場面Bの終わり 9.6秒まで出す
export const CAPY_BUBBLE = { from: 8.7, to: 9.6 };

// 場面C（サーバー室）
export const FLASH_C = { at: SCENE.C, pre: 0.06, post: 0.35 };
export const LAMP_HZ = 4;
export const RED = { from: 9.6, to: 12.0 };       // 左上のラックから順に赤へ
export const SMOKE = { from: 11.0, gap: 0.3, life: 0.9, rise: 200, r0: 20, r1: 60, a0: 0.5 };
export const RACK_SHAKE = { amp: 3, hz: 12 };

// 場面D（落ちた）
export const FADE_D = { at: SCENE.D, half: 0.15 };
export const ZOOM_D = { from: SCENE.D, to: SCENE.E, scale: 1.04 };

// 場面E（復旧）
export const FADE_E = { at: SCENE.E, half: 0.15 };
export const RECOVERED = { at: 15.8, text: '— 復旧しました —' };
export const BUCHO2 = { at: 16.6, text: '返信は不要と言いました' };
export const TYPING = { from: 17.4, to: 18.6, step: 0.3, x: 120, y: 1290, text: '田中が入力中' };
export const AGAIN = { at: 18.6, rest: 19.2, step: 0.12 };
export const ROWS_E = [
  [RECOVERED.at, -1, RECOVERED.text],          // 人 -1 は中央寄せの灰色の行
  [BUCHO2.at, BUCHO, BUCHO2.text],
  [AGAIN.at, TANAKA, OK],
  ...OTHERS.map((p, k) => [AGAIN.rest + AGAIN.step * k, p, OK]),
];
export const FLOW_E = { at: 19.8, base: 7, v: 20 };
export const flowE = t => FLOW_E.base + FLOW_E.v * (t - FLOW_E.at);
// 流れる行の人（台本に指定がないので 3巡目と同じ式を行番号で続ける）
export const flowPerson = k => pickPerson(k);
export const COUNTER_E = [[AGAIN.at, 1], [AGAIN.rest, 2], [FLOW_E.at, 3]];

// 字幕
export const STAMPS = [[4.7, '全員まじめ', 0.7], [6.0, '仕事にならない', 0.9], [7.3, '通知が鳴りやまない', 1.0], [10.2, '人類1人に2件'], [11.7, '1兆件', 0.8]];
export const NOTE = { text: '※静かになりました', from: 13.3, to: 15.2 };
export const BIG = [[19.5, DUR, OK, 'sad']];
export const COUNTER_COLOR = [[1, '#ffe033'], [9, '#ff4d4f'], [17, '#ffffff']];
export const END_FADE = { at: DUR, half: 0.15 };

// 音
export const DING_F0 = 330;
export const POP_FLOW = { hz: 12, v0: 0.12, v1: 0.3 };
export const NOISE = { spans: [[4.7, 8.4], [9.6, 12.6]], lp: 0.3, v0: 0.03, v1: 0.25 };
export const CAPY_PAD = { f: [262, 330, 392], v: 0.15 };
export const ALARM = { from: 9.6, to: 12.6, step: 0.25, f: [880, 660], v: 0.12 };
export const TROMBONE_AT = 18.7;
