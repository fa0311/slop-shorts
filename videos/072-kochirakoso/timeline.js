// 時刻はすべてここに書き、video.js と audio.mjs の両方から読む（音と動きをずらさないため）
import { sstep, lerp } from '../../lib/util.js';

export const FPS = 30, DUR = 23.0;

// 声（VOICEVOX:春日部つむぎ＝A、VOICEVOX:四国めたん＝B。どちらも speed 1.3）
export const VA = { voice: 'tsumugi', speed: 1.3 }, VB = { voice: 'metan', speed: 1.3 };
export const SORRY = '申し訳ございません', KOCHIRA = 'いえいえ、こちらこそ';
// [開始, 話す人(0=A,1=B), 文言, 声の長さ]。長さは node tools/say.mjs で測った値
export const LINES = [
  [0.80, 0, SORRY, 1.01],
  [1.88, 1, KOCHIRA, 1.31],
  [3.26, 0, SORRY, 1.01],
  [4.34, 1, KOCHIRA, 1.31],
  [5.72, 0, SORRY, 1.01],
  [6.80, 1, KOCHIRA, 1.31],
  [8.18, 0, SORRY, 1.01],
  [9.26, 1, KOCHIRA, 1.31],
  [10.64, 0, SORRY, 1.01],
  [11.72, 1, KOCHIRA, 1.31],
  [13.10, 0, SORRY, 1.01],
  [14.18, 1, KOCHIRA, 1.31],
  // 反対側の砂浜
  [16.25, 0, SORRY, 1.01],
  [17.36, 1, KOCHIRA, 1.31],
  [18.80, 0, 'では、頭をお上げください', 1.53],
  [20.45, 1, 'いえいえ、そちらから', 1.28],
  [21.85, 0, 'いえいえ', 0.32],
];

export const T = {
  title: 1.6, counter: 1.6,
  beach: 15.65,          // 白フラッシュで砂浜へ
  pop0: 15.85, pop1: 16.05, // 頭がぽこっと出る（A、B）
  crab0: 17.4, crab1: 23.0, // カニが右から左へ歩く
};

// 1〜6本目の声（0〜5）はお辞儀の角度、7〜12本目（6〜11）は体ごと下がる
// 角度（度）：A 15、B 30、A 60、B 90、A 113（頭が床につく）、B 135（頭が床に 0.5 めりこむ）
export const BOW = [15, 30, 60, 90, 113, 135];
export const BOW_LEN = 0.4, DIG_LEN = 0.85, DIG_DELAY = 0.1;
export const DIG_THETA = 120;
// 下がりきったときの「頭のいちばん下」の高さ（床の上面が 0）
export const DIG_HEAD = [-4.0, -8.4, -15.5, -22.5, -29.0, -40.0];
// そのときの数字（m）。brief の数字
export const DIG_DEPTH = [20, 300, 5000, 3000e3, 6400e3, 12800e3];

const HIP = 1.1, NECK = 1.45, HR = 0.54;
export const headBottom = (thetaDeg, dy) => dy + HIP + NECK * Math.cos(thetaDeg * Math.PI / 180) - HR;
const dyFor = (thetaDeg, hb) => hb - (HIP + NECK * Math.cos(thetaDeg * Math.PI / 180) - HR);

// 人 p（0=A、1=B）の時刻 t の姿勢 { theta(度), dy(体全体の上下) }
export function pose(p, t) {
  let theta = 0, dy = 0;
  for (let i = 0; i < 6; i++) {
    if (LINES[i][1] !== p) continue;
    const k = sstep(LINES[i][0] + 0.05, LINES[i][0] + 0.05 + BOW_LEN, t);
    theta = lerp(theta, BOW[i], k);
  }
  for (let i = 0; i < 6; i++) {
    const L = LINES[6 + i]; if (L[1] !== p) continue;
    const k = sstep(L[0] + DIG_DELAY, L[0] + DIG_DELAY + DIG_LEN, t);
    if (k <= 0) continue;
    const th = lerp(theta, DIG_THETA, k);
    const startDy = dy, endDy = dyFor(DIG_THETA, DIG_HEAD[i]);
    theta = th; dy = lerp(startDy, endDy, k);
  }
  return { theta, dy };
}

// 床・天井の上面（ここを頭が抜けるとドゴッ）
export const SLABS = [0, -1.8, -5.6, -7.2, -11.2];
// 頭が各板を抜けた時刻（音用）。pose を 1/120 秒ごとに調べて求める
export function breakTimes() {
  const out = [];
  for (const p of [0, 1]) {
    let prev = headBottom(pose(p, 0).theta, pose(p, 0).dy);
    for (let t = 0; t < T.beach; t += 1 / 120) {
      const q = pose(p, t), hb = headBottom(q.theta, q.dy);
      for (const s of SLABS) if (prev > s - 0.25 && hb <= s - 0.25) out.push(t);
      prev = hb;
    }
  }
  return out.sort((a, b) => a - b);
}
