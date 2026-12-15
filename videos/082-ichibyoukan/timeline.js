// 082 1秒間に世界で起きていること。時刻と寸法はここに置き、video.js・audio.mjs・sim.js から読む。
export const FPS = 30, DUR = 22.0;
export const TITLE = { from: 0, to: 1.4 };
export const COUNTER_FROM = 1.45;
// 拍：k 秒目の玉は BEAT(k) に落ち始める（1秒目 = 0.5秒）
export const BEAT = k => 0.5 + (k - 1);
export const LAST_BEAT = 20;
export const SPREAD = 0.85;          // 1拍ぶんの玉を出す時間
export const G = 5000;               // 落ちる加速度（px/秒²）

// 管（ワールド座標。カメラ倍率 1 のとき画面と同じ）
export const D = 11;                 // 玉の直径
export const PER_ROW = 16, ROWS = 100, CAP = PER_ROW * ROWS; // 1本に 1600個（メールが 4拍でいっぱい）
export const ROW_H = D * 0.866;
export const CELL = 208, LEFT = 20;  // 管1本ぶんの幅
export const IN_W = PER_ROW * D + D / 2 + 1; // 管の内側の幅
export const TOP = 455, BOT = 1420;  // 管の口と底（内側）
export const SPAWN_Y = TOP - 90;     // 玉が出る高さ
export const LABEL = { y: 1432, h: 218 };
export const tubeX = k => LEFT + k * CELL + (CELL - IN_W) / 2; // 内側の左端

// 1秒に落ちる玉の数。from は出てくる拍
export const TUBES = [
  { name: ['生まれる', '赤ちゃん'], num: '約4人', unit: null, color: '#ff4fa3', n: 4, from: 1, to: 19 },
  { name: ['落ちる', '雷'], num: '約45回', unit: null, color: '#ffd51a', n: 45, from: 1, to: 20 },
  { name: ['売れる', 'スマホ'], num: '約40台', unit: null, color: '#2fd3ff', n: 40, from: 1, to: 20 },
  { name: ['Google', 'で検索'], num: '約10万回', unit: '1000回', color: '#2ee06a', n: 100, from: 3, to: 20 },
  { name: ['送られる', 'メール'], num: '約400万通', unit: '1万通', color: '#f4f6ff', n: 400, from: 6, to: 20 },
];
export const APPEAR = 0.35;          // 管が下から伸びて出る時間

// カメラ（z：倍率、c：画面の中心 (540, 1060) に来るワールドの点）
export const SC = { x: 540, y: 1060 };
export const CAMS = {
  three: { z: 1.636, c: [332, 1650 - 640 / 1.636] },
  four: { z: 1.244, c: [436, 1650 - 640 / 1.244] },
  all: { z: 1.0, c: [540, 1060] },
  baby: { z: 3.2, c: [124, 1460 - 90 / 3.2] },
  top: { z: 4.0, c: [540, 400 + 500 / 4.0] },
};
// [時刻, 状態]。次の行の時刻までに、なめらかに移る
export const CAM_KEYS = [
  [0, 'three'], [BEAT(3), 'three'], [BEAT(3) + 0.55, 'four'],
  [BEAT(6), 'four'], [BEAT(6) + 0.55, 'all'],
  [BEAT(15) - 0.45, 'all'], [BEAT(15) + 0.05, 'baby'],
  [BEAT(18) - 0.15, 'baby'], [BEAT(18) + 0.45, 'all'],
  [BEAT(20) - 0.25, 'all'], [BEAT(20) + 0.3, 'top'],
];

// あふれた白い玉（管の後ろの床）。[時刻, 上の端の y]
export const FLOOR_KEYS = [[BEAT(10) + 0.15, 1940], [BEAT(15), 960], [BEAT(18), 720], [BEAT(20), 600]];
// 最後に前を埋める白い玉
export const WAVE = { from: BEAT(18) + 0.4, to: BEAT(20) - 0.1, top: 400 };
// 最後の桃色の 4個
export const PINK = { drop: [0, 0.25, 0.5, 0.75].map(x => BEAT(20) + x), fromY: 180 };
export const END_FADE = DUR;
