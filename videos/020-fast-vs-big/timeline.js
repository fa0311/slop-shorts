// 020 速くなるボール vs 大きくなるボール。時刻はここに置き、video.js と audio.mjs の両方から読む。
// 赤と青の当たる時刻は sim.js の物理で決まる（video.js と audio.mjs の両方が同じ simulate() を呼ぶ）。
export const FPS = 30, DUR = 22.0;
export const TITLE = { from: 0, to: 1.7 };
export const NUM_FROM = 1.7;      // 赤・青の数字を出す
export const HOLE_FROM = 15.0;    // これ以降に赤が右か下の壁に当たると突き抜ける（穴）
export const BREAK = 15.6;        // ひびが広がりきって箱が割れ、青が落ち始める
export const FALL_G = 3650;       // 青と破片が落ちる重力（px/秒²）。16.5秒までに画面の外へ
export const QUIET = 16.5;        // 静かになる。「緑　何もしない」を出す
export const ZOOM = { from: 16.5, to: 18.8, scale: 3 }; // 緑の隅へ寄る（台本で決めた演出）
export const CROWN = 19.0;        // 王冠が乗る
export const RETURN = { at: 21.2, len: 0.2, y: 700 }; // 帰ってきた赤が右から左へ横切る
export const FADE_AT = 22.0, FADE_HALF = 0.15;

// 緑：箱の左上の隅の近く（96px 四方）を、最初から最後まで同じ速さで跳ねる。時刻 t から直接求める
export const GREEN = { r: 16, zone: 96, vx: 88, vy: 67, x0: 30, y0: 70 };
const tri = (p, L) => { const m = ((p % (2 * L)) + 2 * L) % (2 * L); return m < L ? m : 2 * L - m; };
export const greenOffset = t => ({ x: tri(GREEN.x0 + GREEN.vx * t, GREEN.zone), y: tri(GREEN.y0 + GREEN.vy * t, GREEN.zone) }); // 隅からの距離（0〜zone）
// 緑が壁（見えない区切りを含む）で折り返す時刻
export function greenHits(from, to) {
  const out = [];
  for (const [p0, v] of [[GREEN.x0, GREEN.vx], [GREEN.y0, GREEN.vy]])
    for (let k = Math.ceil((p0 + v * from) / GREEN.zone); ; k++) { const t = (k * GREEN.zone - p0) / v; if (t > to) break; if (t >= from) out.push(t); }
  return out.sort((a, b) => a - b);
}
