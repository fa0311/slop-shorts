// 映像と音の両方が参照する時間割（台本は script.md）
import { clamp, sstep } from '../../lib/util.js';
export const FPS = 30, DUR = 25.6;
// ボタンを押す時刻（段の番号 → 秒）
export const P = { 3: 2.0, 4: 4.2, 5: 6.4, 6: 8.5, 7: 10.5, 8: 12.4, 9: 14.2, 10: 17.3, 11: 19.0 };
export const STEPS = [3, 4, 5, 6, 7, 8, 9, 10, 11];
export const LAG = 0.35;                 // 押してから出来事が始まるまで
export const STRETCH = [16.1, 16.6];     // 指がのびる
export const FREEZE = [17.6, 18.6];      // 1秒止まる
export const SLIDE = [18.6, 18.85];      // 指がまっ赤なボタンへ動く
export const WHITE = P[11], SCENE = WHITE + 0.3, END = WHITE + 0.8; // まっ白（0.3秒で落ちの場面に替え、0.6秒で引く）、無音0.8秒のあと落ちの音
export const ICE_OFF = P[4] + LAG + 0.1;
export const ICE_PASS = 22.4;
export const BUBBLES = [[2.8, 3.7, '…ぬるい']];
export const BUBBLE_END = [21.2, 23.2, '…ちょうどいい'];
export const LABELS = ['切', '弱', '中', '強', 'もっと強', '台風', 'たつまき', '家が飛ぶ', 'ジェット', '自転', '押すな', ''];
export const NAMES = { 3: '強', 4: 'もっと強', 5: '台風', 6: 'たつまき', 7: '家が飛ぶ', 8: 'ジェット', 9: '自転', 10: '押すな' };

// 止まっている1秒を抜いた「世界の時刻」
export function te(t) { return t < FREEZE[0] ? t : t < FREEZE[1] ? FREEZE[0] : t - (FREEZE[1] - FREEZE[0]); }
// 世界の時刻での押した時刻
export const PE = Object.fromEntries(STEPS.map(n => [n, te(P[n])]));
// いまの段（3段を押す前は 2＝中）。押した瞬間に切り替わる
export function levelAt(t) { let n = 2; for (const k of STEPS) if (t >= P[k]) n = k; return n; }
// 出来事の進み具合（段 n の出来事が始まってからの秒、世界の時刻で）
export const since = (n, t) => te(t) - (PE[n] + LAG);
// 羽根の回転数（回）。中＝2回転/秒、1段ごとに2倍。世界の時刻で積分
export function fanRev(t) {
  const x = te(t); let rev = 0, prev = 0, sp = 2;
  for (const n of STEPS) { const p = PE[n]; if (x < p) break; rev += sp * (p - prev); prev = p; sp *= 2; }
  return rev + sp * (x - prev);
}
// ボタンの列への寄り（0＝引き、1＝寄り）
export function zoomK(t) {
  let k = 0;
  for (const n of STEPS) {
    if (n === 11) continue;
    const p = P[n], kin = sstep(p - 0.5, p - 0.15, t), kout = n === 10 ? 0 : sstep(p + 0.35, p + 0.8, t);
    k = Math.max(k, kin * (1 - kout));
  }
  return clamp(k);
}
// 寄るボタンの番号（小数：10→11 へ動く）
export function zoomTarget(t) {
  if (t >= SLIDE[0] - 0.05) return 10 + sstep(SLIDE[0], SLIDE[1] + 0.05, t);
  for (const n of STEPS) if (t < P[n] + 0.9) return n;
  return 11;
}
// 家の移動：走った距離（地面が流れる量）と高さ
export function houseRun(t) { const x = since(7, t); return x <= 0 ? 0 : x < 1.2 ? 22 * x * x : 31.7 + 52.8 * (x - 1.2) + 40 * (x - 1.2) ** 2; }
export function houseUp(t) { const x = since(8, t); return x <= 0 ? 0 : x < 1.2 ? 12 * x * x : 17.3 + 28.8 * (x - 1.2); }
// 自転：太陽の角度（2回転/秒）と、めくれた日数
export const SPIN = 2;
export function sunAngle(t) { const x = since(9, t); return Math.PI / 2 + 0.6 - (x > 0 ? x * SPIN * Math.PI * 2 : 0); }
export function daysPassed(t) { const x = since(9, t); return x <= 0 ? 0 : Math.floor(x * SPIN + 0.1); }
